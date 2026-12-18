// Lanternfall Duel v2 — Night Market Card Battle.
// Engine, AI driver, screens and input. Data: cards.js / campaign.js.
// Scoring: ai.js. Markup helpers + background: render.js. Sound: audio.js.
// Modes: 12-stall Ladder, Quick Duel, Endless Arena, Daily Challenge, Draft.
// Screenshot staging: ?shot=title|battle|victory|defeat|collection|draft|pack

import { CARDS, CARD_BY_ID, GUILDS, GUILD_ORDER, KEYWORDS, buildDeckIds } from './cards.js';
import { LADDER, DIFFICULTIES, ACHIEVEMENTS, MECHANIC_LABEL, PACK_COST, defaultSave, levelOf } from './campaign.js';
import { choosePlay, chooseAttackTarget, chooseEffectTarget, shouldUsePower } from './ai.js';
import { cardHtml, minionHtml, heroHtml, manaHtml, kwChips, esc, startBackground } from './render.js';
import { sfx, setMuted, startAmbience } from './audio.js';

const $app = document.getElementById('app');
const $status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';
const SAVE_KEY = 'lanternfall-duel-v2-save';

// ---------------- utilities ----------------
let uidCounter = 1;
const nextUid = () => uidCounter++;
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function shuffled(list, rand) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// ---------------- save / profile ----------------
let save = defaultSave();
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = { ...defaultSave(), ...JSON.parse(raw) };
} catch { /* private mode etc. — play with defaults */ }
if (!Object.keys(save.collection).length) {
  for (const c of CARDS) if (c.rarity === 'common') save.collection[c.id] = 1;
}
function persist() {
  if (SHOT) return; // screenshot staging never writes the real save
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}
const collectionSize = () => Object.keys(save.collection).filter((id) => CARD_BY_ID[id]).length;
function statValue(stat) {
  if (stat === 'collectionSize') return collectionSize();
  if (stat === 'level') return levelOf(save.xp).level;
  return save[stat] || 0;
}
const achievementsDone = () => ACHIEVEMENTS.filter((a) => statValue(a.stat) >= a.goal).length;

// ---------------- UI state ----------------
const ui = {
  screen: 'title', // title | battle | collection | achievements | how | draft | pack
  filterGuild: 'all',
  filterRarity: 'all',
  draft: null, // { options:[ids], picks:[ids], rand }
  pack: null, // { options:[ids], revealed:[bool], chosen:idx|null }
  notice: '',
};
let B = null; // active battle
let battleSeq = 0;
setMuted(save.muted);

// ---------------- battle construction ----------------
function makeSide({ key, name, glyph, guild, hp, deckIds, mechanic = 'none' }) {
  return {
    key, name, glyph, guild, hp, maxHp: hp, armor: 0,
    mana: 0, maxMana: 0, deck: [...deckIds], hand: [], board: [],
    fatigue: 0, discount: 0, powerUsed: false, cardsPlayedTurn: 0, mechanic,
  };
}
function handInst(cardId, opts = {}) {
  return { uid: nextUid(), cardId, costOverride: opts.costOverride ?? null, noEcho: !!opts.noEcho };
}
function makeMinion(card) {
  return {
    uid: nextUid(), cardId: card.id, name: card.name, guild: card.guild,
    glyph: card.glyph, rarity: card.rarity,
    atk: card.atk, hp: card.hp, maxHp: card.hp, baseAtk: card.atk, baseHp: card.hp,
    kw: [...card.kw], shield: card.kw.includes('shield'), frozen: false,
    ready: card.kw.includes('rush'), reborn: false, enrageBonus: 0,
  };
}
function makeToken(name, glyph, guild, atk, hp, kw = []) {
  return {
    uid: nextUid(), cardId: 'token', name, guild, glyph, rarity: 'common',
    atk, hp, maxHp: hp, baseAtk: atk, baseHp: hp, kw: [...kw],
    shield: kw.includes('shield'), frozen: false, ready: kw.includes('rush'),
    reborn: false, enrageBonus: 0,
  };
}

function startBattle(cfg) {
  const rand = cfg.rand || Math.random;
  const playerGuild = cfg.playerGuild || save.guild;
  const playerDeck = cfg.playerDeck || buildDeckIds(playerGuild, rand);
  const enemyDeck = cfg.enemyDeck || buildDeckIds(cfg.enemyGuild === 'neutral' ? pick(GUILD_ORDER, rand) : cfg.enemyGuild, rand);
  B = {
    seq: ++battleSeq,
    mode: cfg.mode, title: cfg.title, subtitle: cfg.subtitle || '',
    skill: cfg.skill ?? 1, rand, turn: 'player', turnCount: 1,
    over: false, result: null, rewards: null, bossIndex: cfg.bossIndex ?? null,
    log: [], selected: null, hint: '', floaters: [], banner: null,
    freshUids: [], lungingUid: null, shake: false, aiBusy: false,
    player: makeSide({
      key: 'player', name: GUILDS[playerGuild].hero, glyph: GUILDS[playerGuild].icon,
      guild: playerGuild, hp: cfg.playerHp || 30, deckIds: shuffled(playerDeck, rand),
    }),
    enemy: makeSide({
      key: 'enemy', name: cfg.enemyName, glyph: cfg.enemyGlyph || GUILDS[cfg.enemyGuild].icon,
      guild: cfg.enemyGuild, hp: cfg.enemyHp || 30, deckIds: shuffled(enemyDeck, rand),
      mechanic: cfg.mechanic || 'none',
    }),
  };
  if (B.enemy.mechanic === 'armored') B.enemy.armor = 6;
  drawCards(B.player, 4, true);
  drawCards(B.enemy, 4, true);
  B.player.maxMana = 1; B.player.mana = 1;
  logLine(`${B.enemy.name} takes the stall opposite you. ${MECHANIC_LABEL[B.enemy.mechanic] || 'A fair duel, lanterns lit.'}`, 'big');
  logLine('Your turn — play cards, attack with glowing minions, then End Turn.', 'good');
  ui.screen = 'battle';
  showBanner('YOUR TURN', false);
  render();
}
const foeOf = (side) => (side.key === 'player' ? B.enemy : B.player);
const sideByKey = (key) => (key === 'player' ? B.player : B.enemy);

function logLine(text, kind = '') {
  if (!B) return;
  B.log.push({ text, kind });
  if (B.log.length > 60) B.log.shift();
}
function announce(text) { if ($status) $status.textContent = text; }
function floater(text, kind, x, y, isStatic = false) {
  if (!B) return;
  const id = nextUid();
  B.floaters.push({ id, text, kind, x, y, static: isStatic });
  if (!isStatic) {
    setTimeout(() => {
      if (B) { B.floaters = B.floaters.filter((f) => f.id !== id); if (ui.screen === 'battle') render(); }
    }, 1200);
  }
}
function boardFloater(side, index, text, kind) {
  const x = 50 + (index - 2) * 9 + (B.rand() * 4 - 2);
  floater(text, kind, clamp(x, 18, 72), side.key === 'enemy' ? 31 : 57);
}
function heroFloater(side, text, kind) {
  floater(text, kind, 24, side.key === 'enemy' ? 11 : 73);
}
function showBanner(text, enemy) {
  if (!B || SHOT) return;
  B.banner = { text, enemy };
  setTimeout(() => { if (B && B.banner && B.banner.text === text) { B.banner = null; render(); } }, 1500);
}
function markFresh(uid) {
  B.freshUids = [uid];
  setTimeout(() => { if (B) { B.freshUids = []; if (ui.screen === 'battle' && !B.aiBusy) render(); } }, 520);
}

// ---------------- core rules ----------------
function drawCards(side, n, silent = false) {
  for (let i = 0; i < n; i++) {
    if (!side.deck.length) {
      side.fatigue += 1;
      logLine(`${side.name} is out of cards — fatigue ${side.fatigue}!`, 'bad');
      damageHero(side, side.fatigue, { source: foeOf(side) });
      continue;
    }
    const id = side.deck.pop();
    if (side.hand.length >= 10) {
      logLine(`${side.name}'s hand is full — ${CARD_BY_ID[id].name} burns away.`, 'bad');
      continue;
    }
    side.hand.push(handInst(id));
    if (!silent && side.key === 'player') sfx('draw');
  }
}

function syncEnrage() {
  if (!B || B.enemy.mechanic !== 'enrage') return;
  const active = B.enemy.hp <= B.enemy.maxHp / 2 && B.enemy.hp > 0;
  for (const m of B.enemy.board) {
    const want = active ? 1 : 0;
    if (m.enrageBonus !== want) { m.atk += want - m.enrageBonus; m.enrageBonus = want; }
  }
}

function damageHero(side, amount, opts = {}) {
  if (!B || B.over || amount <= 0) return 0;
  if (opts.spell && side.key === 'enemy' && side.mechanic === 'spellward') {
    logLine(`Spellward! ${side.name} shrugs off the spell damage.`, 'bad');
    heroFloater(side, 'IMMUNE', 'info');
    return 0;
  }
  let remaining = amount;
  if (!opts.pierce && side.armor > 0) {
    const absorbed = Math.min(side.armor, remaining);
    side.armor -= absorbed;
    remaining -= absorbed;
  }
  side.hp -= remaining;
  heroFloater(side, `-${amount}`, 'dmg');
  if (side.key === 'enemy' && opts.source && opts.source.key === 'player') {
    save.heroDamage += amount;
    if (opts.pierce) save.pierceDamage += amount;
  }
  if (amount >= 5) { B.shake = true; setTimeout(() => { if (B) B.shake = false; }, 420); }
  sfx('hit');
  syncEnrage();
  checkEnd();
  return amount;
}

function healHero(side, amount) {
  const healed = Math.min(amount, side.maxHp - side.hp);
  if (healed > 0) { side.hp += healed; heroFloater(side, `+${healed}`, 'heal'); sfx('heal'); }
  return healed;
}

function damageMinion(owner, minion, amount, opts = {}) {
  if (amount <= 0 || minion.hp <= 0) return;
  const idx = owner.board.indexOf(minion);
  if (minion.shield) {
    minion.shield = false;
    boardFloater(owner, Math.max(0, idx), 'SHIELD!', 'info');
    logLine(`${minion.name}'s Shield pops, unharmed.`);
    sfx('shield');
    if (opts.venom) { /* venom does not pierce a shield */ }
    return;
  }
  minion.hp -= amount;
  boardFloater(owner, Math.max(0, idx), `-${amount}`, 'dmg');
  if (opts.venom && minion.hp > 0) {
    minion.hp = 0;
    logLine(`Venom! ${minion.name} collapses.`, 'big');
  }
  if (opts.chill && minion.hp > 0) { minion.frozen = true; minion.ready = false; sfx('freeze'); }
  if (opts.drainOwner) healHero(opts.drainOwner, amount);
  sfx('hit');
  sweepDeaths();
}

function sweepDeaths() {
  if (!B) return;
  for (const side of [B.player, B.enemy]) {
    for (let i = side.board.length - 1; i >= 0; i--) {
      const m = side.board[i];
      if (m.hp > 0) continue;
      if (m.kw.includes('rebirth') && !m.reborn) {
        m.reborn = true;
        m.hp = 1; m.maxHp = Math.max(m.maxHp, 1);
        m.shield = false; m.frozen = false; m.ready = false;
        logLine(`☾ Rebirth! ${m.name} returns with 1 Health.`, 'big');
        boardFloater(side, i, 'REBIRTH!', 'buff');
        if (side.key === 'player') save.rebirths += 1;
        sfx('rebirth');
      } else {
        side.board.splice(i, 1);
        logLine(`${m.name} is destroyed.`);
        sfx('death');
      }
    }
  }
  syncEnrage();
}

function summon(side, minion) {
  if (side.board.length >= 7) { logLine(`${side.name}'s board is full — no room to summon.`); return null; }
  side.board.push(minion);
  markFresh(minion.uid);
  syncEnrage();
  return minion;
}

function effectiveCost(side, inst) {
  const card = CARD_BY_ID[inst.cardId];
  const base = inst.costOverride != null ? inst.costOverride : card.cost;
  return Math.max(0, base - (side.discount || 0));
}
function needsTarget(card, side, foe) {
  if (!card || card.fx === 'none') return false;
  switch (card.target) {
    case 'any': return true;
    case 'enemyMinion': return foe.board.length > 0;
    case 'friendlyMinion': return side.board.length > 0;
    case 'friendlyAny': return true;
    default: return false;
  }
}
function canPlay(side, foe, inst) {
  const card = CARD_BY_ID[inst.cardId];
  if (!card || effectiveCost(side, inst) > side.mana) return false;
  if (card.type === 'minion' && side.board.length >= 7) return false;
  if (card.type === 'spell' && card.target === 'friendlyMinion' && !side.board.length) return false;
  if (card.type === 'spell' && card.target === 'enemyMinion' && !foe.board.length) return false;
  return true;
}

// target: { kind:'hero'|'minion', sideKey, uid? }
function resolveTargetObj(target) {
  if (!target) return null;
  const side = sideByKey(target.sideKey);
  if (target.kind === 'hero') return { side, hero: true };
  const minion = side.board.find((m) => m.uid === target.uid);
  return minion ? { side, minion } : null;
}

function resolveEffect(caster, foe, card, target, comboActive) {
  const t = resolveTargetObj(target);
  const boost = comboActive && card.kw.includes('combo') ? 2 : 0;
  const dmgOpts = { spell: card.type === 'spell', source: caster };
  switch (card.fx) {
    case 'none': break;
    case 'dmg': {
      const amount = card.n + boost;
      if (t && t.hero) damageHero(t.side, amount, dmgOpts);
      else if (t) damageMinion(t.side, t.minion, amount);
      break;
    }
    case 'dmgAllEnemy':
      [...foe.board].forEach((m) => damageMinion(foe, m, card.n));
      break;
    case 'dmgAll':
      [...foe.board].forEach((m) => damageMinion(foe, m, card.n));
      [...caster.board].forEach((m) => damageMinion(caster, m, card.n));
      break;
    case 'draw': drawCards(caster, card.n + (boost ? 1 : 0)); break;
    case 'heal':
      if (t && t.hero) healHero(t.side, card.n);
      else if (t) { t.minion.hp = Math.min(t.minion.maxHp, t.minion.hp + card.n); boardFloater(t.side, t.side.board.indexOf(t.minion), `+${card.n}`, 'heal'); }
      break;
    case 'healHeroDraw':
      healHero(caster, card.n);
      if (card.n2) drawCards(caster, card.n2);
      break;
    case 'armor':
      caster.armor += card.n;
      heroFloater(caster, `🛡+${card.n}`, 'buff');
      break;
    case 'buff':
      if (t && t.minion) {
        t.minion.atk += card.n; t.minion.hp += card.n2; t.minion.maxHp += card.n2;
        if (card.id === 'moon-veil') t.minion.shield = true;
        boardFloater(t.side, t.side.board.indexOf(t.minion), `+${card.n}/+${card.n2}`, 'buff');
        sfx('heal');
      }
      break;
    case 'buffAll':
      caster.board.forEach((m) => { m.atk += card.n; });
      logLine(`${caster.name}'s whole board surges +${card.n} Attack.`, 'big');
      break;
    case 'buffAllFull':
      caster.board.forEach((m) => {
        m.atk += card.n; m.hp += card.n2; m.maxHp += card.n2;
        if (card.id === 'star-alignment') m.shield = true;
      });
      logLine(`${caster.name}'s board grows +${card.n}/+${card.n2}.`, 'big');
      sfx('heal');
      break;
    case 'shieldAll':
      caster.board.forEach((m) => {
        m.shield = true; m.atk += card.n; m.hp += card.n2; m.maxHp += card.n2;
      });
      logLine(`Moonlight shields ${caster.name}'s board.`, 'big');
      sfx('shield');
      break;
    case 'freeze':
      if (t && t.minion) {
        t.minion.frozen = true; t.minion.ready = false;
        boardFloater(t.side, t.side.board.indexOf(t.minion), '❄ FROZEN', 'info');
        sfx('freeze');
        if (card.n) damageMinion(t.side, t.minion, card.n);
      }
      break;
    case 'freezeAll':
      foe.board.forEach((m) => { m.frozen = true; m.ready = false; });
      logLine(`${foe.name}'s board freezes solid!`, 'big');
      sfx('freeze');
      if (card.n) [...foe.board].forEach((m) => damageMinion(foe, m, card.n));
      break;
    case 'bounce':
      if (t && t.minion) {
        const idx = t.side.board.indexOf(t.minion);
        t.side.board.splice(idx, 1);
        if (t.minion.cardId !== 'token' && t.side.hand.length < 10) {
          t.side.hand.push(handInst(t.minion.cardId));
        }
        logLine(`${t.minion.name} is sent back to hand.`);
        sfx('echo');
      }
      break;
    case 'bounceOwn': {
      const others = caster.board.filter((m) => m.cardId !== card.id || caster.board.length > 1);
      const candidates = caster.board.slice(0, -1); // everyone except the just-played dancer
      const pool = candidates.length ? candidates : others;
      if (pool.length) {
        const m = [...pool].sort((a, b) => a.atk + a.hp - (b.atk + b.hp))[0];
        caster.board.splice(caster.board.indexOf(m), 1);
        if (m.cardId !== 'token' && caster.hand.length < 10) caster.hand.push(handInst(m.cardId));
        logLine(`${m.name} slips home to hand.`);
      }
      break;
    }
    case 'destroy':
      if (t && t.minion) {
        t.minion.shield = false; t.minion.hp = 0;
        logLine(`${t.minion.name} is destroyed outright!`, 'big');
        sweepDeaths();
      }
      break;
    case 'silenceAll':
      foe.board.forEach((m) => {
        m.kw = []; m.shield = false; m.frozen = false;
        m.atk = m.baseAtk; m.maxHp = m.baseHp; m.hp = Math.min(m.hp, m.maxHp);
        m.enrageBonus = 0;
      });
      logLine(`Eclipse! ${foe.name}'s minions are silenced.`, 'big');
      sfx('spell');
      break;
    case 'summon': {
      const kw = card.id === 'thorn-queen' ? ['venom'] : [];
      const names = { tide: ['Sailor', '⛵'], star: ['Twin Spark', '✦'], thorn: ['Venomling', '🕷'] };
      const [nm, gl] = names[card.guild] || ['Lantern Wisp', '🏮'];
      summon(caster, makeToken(nm, gl, card.guild, card.n, card.n2, kw));
      break;
    }
    case 'mana':
      caster.mana = Math.min(10, caster.mana + card.n);
      heroFloater(caster, `+${card.n} MANA`, 'buff');
      sfx('coin');
      break;
    case 'discount':
      caster.discount += card.n;
      heroFloater(caster, `-${card.n} COST`, 'buff');
      sfx('coin');
      break;
    default: break;
  }
  // printed riders that ride along with the main effect
  if (card.id === 'ember-feast' || card.id === 'tide-frost' || card.id === 'moon-return' || card.id === 'neu-firework' || card.id === 'neu-festival') drawCards(caster, 1);
  if (card.id === 'moon-fall') caster.armor += 4;
  if (card.id === 'moon-oracle') caster.armor += 3;
  if (card.id === 'thorn-bloom') caster.armor += 4;
  sweepDeaths();
  checkEnd();
}

function playCard(side, foe, handIdx, target) {
  const inst = side.hand[handIdx];
  if (!inst || B.over) return false;
  const card = CARD_BY_ID[inst.cardId];
  if (!canPlay(side, foe, inst)) return false;
  const comboActive = side.cardsPlayedTurn > 0;
  side.mana -= effectiveCost(side, inst);
  side.discount = 0;
  side.hand.splice(handIdx, 1);
  side.cardsPlayedTurn += 1;
  if (side.key === 'player') {
    save.cardsPlayed += 1;
    save.bestCombo = Math.max(save.bestCombo, side.cardsPlayedTurn);
    if (side.cardsPlayedTurn >= 3) sfx('combo');
  }
  logLine(`${side.key === 'player' ? 'You play' : `${side.name} plays`} ${card.glyph} ${card.name}${comboActive && card.kw.includes('combo') ? ' — COMBO!' : ''}.`,
    side.key === 'player' ? 'good' : 'bad');

  if (card.type === 'minion') {
    const m = makeMinion(card);
    if (comboActive && card.kw.includes('combo')) {
      m.atk += 2; m.hp += 2; m.maxHp += 2;
      boardFloater(side, side.board.length, 'COMBO +2/+2', 'buff');
    }
    summon(side, m);
    sfx('play');
    // targeted Surge with no friendly target chosen: buff itself
    let surgeTarget = target;
    if (!surgeTarget && card.target === 'friendlyMinion' && card.fx !== 'none') {
      surgeTarget = { kind: 'minion', sideKey: side.key, uid: m.uid };
    }
    if (card.fx !== 'none') resolveEffect(side, foe, card, surgeTarget, comboActive);
  } else {
    sfx('spell');
    resolveEffect(side, foe, card, target, comboActive);
  }

  if (card.kw.includes('echo') && !inst.noEcho && side.hand.length < 10) {
    const echoCost = Math.max(0, card.cost - 2);
    side.hand.push(handInst(card.id, { costOverride: echoCost, noEcho: true }));
    logLine(`◎ Echo: a ${echoCost}-mana copy of ${card.name} returns to hand.`, 'big');
    if (side.key === 'player') save.echoes += 1;
    sfx('echo');
  }
  sweepDeaths();
  checkEnd();
  return true;
}

function legalAttackTargets(side, foe) {
  const guards = foe.board.filter((m) => m.kw.includes('guard'));
  return guards.length ? guards : foe.board;
}

function attack(side, foe, attackerUid, target) {
  const attacker = side.board.find((m) => m.uid === attackerUid);
  if (!attacker || !attacker.ready || attacker.frozen || attacker.atk <= 0 || B.over) return false;
  const guards = foe.board.filter((m) => m.kw.includes('guard'));
  B.lungingUid = attackerUid;
  setTimeout(() => { if (B) B.lungingUid = null; }, 360);
  sfx('attack');

  if (target.kind === 'hero') {
    if (guards.length) { logLine('Guard minions block the way!', 'bad'); return false; }
    attacker.ready = false;
    logLine(`${attacker.name} strikes ${foe.name} for ${attacker.atk}!`, side.key === 'player' ? 'good' : 'bad');
    damageHero(foe, attacker.atk, { source: side, pierce: attacker.kw.includes('pierce') });
    if (attacker.kw.includes('drain')) healHero(side, attacker.atk);
    return true;
  }
  const defender = foe.board.find((m) => m.uid === target.uid);
  if (!defender) return false;
  if (guards.length && !defender.kw.includes('guard')) { logLine('You must attack a Guard first!', 'bad'); return false; }
  attacker.ready = false;
  const atkDmg = attacker.atk;
  const defDmg = defender.atk;
  const defHpBefore = defender.hp;
  const hadShield = defender.shield;
  logLine(`${attacker.name} (${atkDmg}) crashes into ${defender.name} (${defDmg}).`);
  damageMinion(foe, defender, atkDmg, {
    venom: attacker.kw.includes('venom'),
    chill: attacker.kw.includes('chill'),
    drainOwner: attacker.kw.includes('drain') ? side : null,
  });
  // Pierce: overflow past the defender's health spears the hero, ignoring Armor
  if (attacker.kw.includes('pierce') && !hadShield && atkDmg > defHpBefore) {
    const overflow = atkDmg - defHpBefore;
    logLine(`➤ Pierce! ${overflow} damage spears through to ${foe.name}.`, 'big');
    damageHero(foe, overflow, { source: side, pierce: true });
  }
  if (defender.hp > 0 || foe.board.includes(defender)) {
    damageMinion(side, attacker, defDmg, {
      venom: defender.kw.includes('venom'),
      chill: defender.kw.includes('chill'),
      drainOwner: defender.kw.includes('drain') ? foe : null,
    });
  } else if (defDmg > 0) {
    // defender died but still dealt its damage back (simultaneous combat)
    damageMinion(side, attacker, defDmg, {
      venom: defender.kw.includes('venom'),
      chill: defender.kw.includes('chill'),
      drainOwner: defender.kw.includes('drain') ? foe : null,
    });
  }
  sweepDeaths();
  checkEnd();
  return true;
}

function useHeroPower(side, foe, target) {
  const power = GUILDS[side.guild].power;
  if (side.powerUsed || side.mana < power.cost || B.over) return false;
  side.mana -= power.cost;
  side.powerUsed = true;
  logLine(`${side.name} uses ${power.name}.`, side.key === 'player' ? 'good' : 'bad');
  sfx('spell');
  switch (side.guild) {
    case 'ember': {
      const t = resolveTargetObj(target) || { side: foe, hero: true };
      if (t.hero) damageHero(t.side, 2, { spell: true, source: side });
      else damageMinion(t.side, t.minion, 2);
      break;
    }
    case 'tide': {
      drawCards(side, 1);
      const strongest = [...foe.board].sort((a, b) => b.atk - a.atk)[0];
      if (strongest) { strongest.frozen = true; strongest.ready = false; logLine(`${strongest.name} is frozen by the Cold Current.`); sfx('freeze'); }
      break;
    }
    case 'thorn': {
      side.armor += 3;
      heroFloater(side, '🛡+3', 'buff');
      const m = [...side.board].sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp))[0];
      if (m) { m.atk += 1; m.hp += 1; m.maxHp += 1; }
      break;
    }
    case 'star':
      side.discount += 2;
      heroFloater(side, '-2 COST', 'buff');
      sfx('coin');
      break;
    case 'moon': {
      const m = [...side.board].sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp))[0];
      if (m) {
        m.shield = true; m.hp += 2; m.maxHp += 2;
        boardFloater(side, side.board.indexOf(m), '◆ SHIELD +0/+2', 'buff');
        sfx('shield');
      } else {
        side.armor += 2;
        heroFloater(side, '🛡+2', 'buff');
      }
      break;
    }
    default:
      side.armor += 2;
      break;
  }
  checkEnd();
  return true;
}

function beginTurn(side) {
  const foe = foeOf(side);
  side.maxMana = Math.min(10, side.maxMana + 1);
  side.mana = side.maxMana;
  side.powerUsed = false;
  side.discount = 0;
  side.cardsPlayedTurn = 0;
  for (const m of side.board) {
    if (m.frozen) { m.frozen = false; m.ready = false; }
    else m.ready = true;
  }
  drawCards(side, 1);
  if (side.key === 'enemy') {
    switch (side.mechanic) {
      case 'summoner': {
        const wisp = summon(side, makeToken('Lantern Wisp', '🏮', side.guild, 2, 2));
        if (wisp) logLine(`${side.name} summons a Lantern Wisp.`, 'bad');
        break;
      }
      case 'armored': side.armor += 1; break;
      case 'greedy': drawCards(side, 1); logLine(`${side.name} draws greedily.`, 'bad'); break;
      case 'feast': healHero(side, 2); break;
      default: break;
    }
  }
  syncEnrage();
  void foe;
}

function checkEnd() {
  if (!B || B.over) return;
  if (B.enemy.hp <= 0 && B.player.hp > 0) finishBattle(true);
  else if (B.player.hp <= 0) finishBattle(false);
}

function finishBattle(won) {
  if (B.over) return;
  B.over = true;
  B.result = won ? 'victory' : 'defeat';
  B.selected = null;
  const rewards = { gold: 0, xp: 0, notes: [] };
  if (won) {
    save.wins += 1;
    let gold = 40; let xp = 45;
    if (B.mode === 'ladder' && B.bossIndex != null) {
      const boss = LADDER[B.bossIndex];
      gold = boss.reward; xp = 60 + B.bossIndex * 8;
      if (B.bossIndex === save.ladderCleared) {
        save.ladderCleared += 1;
        rewards.notes.push(`Stall ${B.bossIndex + 1} cleared — ${save.ladderCleared}/12`);
        // unlock a signature card from the boss's guild
        const pool = CARDS.filter((c) => c.guild === boss.guild && !save.collection[c.id]);
        if (pool.length) {
          const prize = pool.sort((a, b) => b.cost - a.cost)[0];
          save.collection[prize.id] = 1;
          rewards.notes.push(`Unlocked ${prize.glyph} ${prize.name}`);
        }
      }
    } else if (B.mode === 'endless') {
      save.endlessStreak += 1;
      save.endlessBest = Math.max(save.endlessBest, save.endlessStreak);
      gold = 35 + save.endlessStreak * 15;
      xp = 40 + save.endlessStreak * 10;
      rewards.notes.push(`Endless streak: ${save.endlessStreak} (best ${save.endlessBest})`);
    } else if (B.mode === 'daily') {
      const today = new Date().toISOString().slice(0, 10);
      if (save.lastDailyWin !== today) { save.dailyWins += 1; save.lastDailyWin = today; }
      gold = 150; xp = 90;
      rewards.notes.push('Daily Challenge complete');
    } else if (B.mode === 'draft') {
      save.draftWins += 1;
      gold = 90; xp = 70;
      rewards.notes.push('Draft deck triumphs');
    }
    rewards.gold = gold; rewards.xp = xp;
    save.gold += gold;
    save.xp += xp;
    sfx('victory');
    logLine('🏮 Victory! The lanterns flare gold.', 'big');
  } else {
    save.losses += 1;
    rewards.xp = 15;
    save.xp += 15;
    if (B.mode === 'endless') {
      rewards.notes.push(`Streak ended at ${save.endlessStreak} (best ${save.endlessBest})`);
      save.endlessStreak = 0;
    }
    sfx('defeat');
    logLine('The lanterns dim… but the market opens again tomorrow.', 'bad');
  }
  B.rewards = rewards;
  persist();
  announce(won ? 'Victory!' : 'Defeat.');
  render();
}

async function runAiTurn(seq) {
  B.aiBusy = true;
  render();
  await sleep(750);
  if (!B || B.seq !== seq || B.over) return;
  const me = B.enemy; const foe = B.player;
  const tried = new Set();
  // hero power first for discount/draw guilds, later for damage guilds
  if ((me.guild === 'star' || me.guild === 'tide') && shouldUsePower(me, foe, B.skill, B.rand)) {
    useHeroPower(me, foe, null);
    render(); await sleep(620);
    if (!B || B.seq !== seq || B.over) return;
  }
  for (let guard = 0; guard < 14; guard++) {
    const idx = choosePlay(me.hand, me, foe, B.skill, B.rand, me.cardsPlayedTurn > 0, tried);
    if (idx < 0) break;
    const inst = me.hand[idx];
    const card = CARD_BY_ID[inst.cardId];
    let target = null;
    if (needsTarget(card, me, foe)) {
      const chosen = chooseEffectTarget(card, me, foe, B.skill, B.rand);
      if (chosen) {
        target = {
          kind: chosen.kind,
          sideKey: chosen.owner === 'me' ? 'enemy' : 'player',
          uid: chosen.uid,
        };
      } else if (card.type === 'spell' && card.target !== 'friendlyAny') {
        tried.add(inst.uid);
        continue;
      }
    }
    if (!playCard(me, foe, idx, target)) { tried.add(inst.uid); continue; }
    render();
    await sleep(680);
    if (!B || B.seq !== seq || B.over) return;
  }
  if (shouldUsePower(me, foe, B.skill, B.rand)) {
    let target = null;
    if (me.guild === 'ember') {
      const killable = [...foe.board].filter((m) => m.hp <= 2 && !m.shield)
        .sort((a, b) => b.atk - a.atk)[0];
      target = killable
        ? { kind: 'minion', sideKey: 'player', uid: killable.uid }
        : { kind: 'hero', sideKey: 'player' };
    }
    useHeroPower(me, foe, target);
    render(); await sleep(620);
    if (!B || B.seq !== seq || B.over) return;
  }
  for (let guard = 0; guard < 10; guard++) {
    const attacker = me.board.find((m) => m.ready && !m.frozen && m.atk > 0);
    if (!attacker) break;
    const chosen = chooseAttackTarget(attacker, me, foe, B.skill, B.rand);
    const target = chosen.kind === 'hero'
      ? { kind: 'hero', sideKey: 'player' }
      : { kind: 'minion', sideKey: 'player', uid: chosen.uid };
    if (!attack(me, foe, attacker.uid, target)) { attacker.ready = false; }
    render();
    await sleep(660);
    if (!B || B.seq !== seq || B.over) return;
  }
  B.aiBusy = false;
  B.turn = 'player';
  B.turnCount += 1;
  beginTurn(B.player);
  if (B.over) { render(); return; }
  logLine(`— Turn ${B.turnCount}: your move. —`, 'big');
  showBanner('YOUR TURN', false);
  sfx('turn');
  render();
}

function endPlayerTurn() {
  if (!B || B.over || B.turn !== 'player' || B.aiBusy) return;
  B.selected = null;
  B.hint = '';
  B.turn = 'enemy';
  beginTurn(B.enemy);
  logLine(`— ${B.enemy.name}'s turn. —`, 'bad');
  showBanner('ENEMY TURN', true);
  render();
  if (!B.over) runAiTurn(B.seq);
}

// ---------------- screens ----------------
function statsStripHtml() {
  const lv = levelOf(save.xp);
  const chips = [
    ['⭐', `Lv ${lv.level}`, 'Duelist level', `<span class="progress xp-bar"><span class="progress-fill" style="width:${Math.round(lv.into / lv.span * 100)}%"></span><span class="progress-text">${lv.into}/${lv.span} XP</span></span>`],
    ['🪙', save.gold, 'Gold', ''],
    ['🏮', `${save.ladderCleared}/12`, 'Stalls cleared', ''],
    ['🏆', save.wins, 'Duels won', ''],
    ['🃏', `${collectionSize()}/90`, 'Cards collected', ''],
    ['♾', save.endlessBest, 'Best endless streak', ''],
  ];
  return `<div class="stats-strip">${chips.map(([ic, v, l, extra]) => `
    <div class="stat-chip"><span class="ic">${ic}</span><span>
      <span class="v">${v}</span><br><span class="l">${l}</span>${extra}
    </span></div>`).join('')}</div>`;
}

function guildRowHtml() {
  return `<div class="guild-row">${GUILD_ORDER.map((id) => {
    const g = GUILDS[id];
    const selected = save.guild === id;
    return `<button class="guild-card ${selected ? 'selected' : ''}" data-act="select-guild" data-guild="${id}"
        style="--g1:${g.colors[0]};--g2:${g.colors[1]};--deep:${g.deep}"
        aria-pressed="${selected}" aria-label="Play as ${g.name}">
      <span class="g-check">✓ CHOSEN</span>
      ${id === 'moon' ? '<span class="new-tag">✦ NEW GUILD</span>' : ''}
      <span class="g-icon">${g.icon}</span>
      <span class="g-name">${g.name}</span>
      <span class="g-hero">${esc(g.hero)}</span>
      <span class="g-tag">“${esc(g.tagline)}”</span>
      <span class="g-style">${esc(g.style)}</span>
      <span class="g-power"><b>${g.icon} ${esc(g.power.name)} · ${g.power.cost} mana</b><br>${esc(g.power.text)}</span>
    </button>`;
  }).join('')}</div>`;
}

function ladderStripHtml() {
  return `<div class="ladder-strip"><span class="ls-label">🏮 Ladder</span>${LADDER.map((boss, i) => {
    const state = i < save.ladderCleared ? 'cleared' : i === save.ladderCleared ? 'current' : 'locked';
    const clickable = i <= save.ladderCleared;
    return `<button class="ladder-node ${state}" ${clickable ? `data-act="ladder-node" data-idx="${i}"` : 'disabled'}
        title="${esc(boss.title)} — ${esc(boss.name)} (${boss.hp} HP)${MECHANIC_LABEL[boss.mechanic] ? ` · ${MECHANIC_LABEL[boss.mechanic]}` : ''}">
      <span class="dot">${state === 'cleared' ? '✓' : boss.glyph}</span>
      <span class="n-name">${i + 1}. ${GUILDS[boss.guild].name}</span>
    </button>`;
  }).join('')}</div>`;
}

function titleHtml() {
  const nextBoss = LADDER[Math.min(save.ladderCleared, LADDER.length - 1)];
  const ladderDone = save.ladderCleared >= LADDER.length;
  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const modes = [
    ['mode-ladder', '🏮', ladderDone ? 'Ladder Rematch' : `Ladder · Stall ${save.ladderCleared + 1}`,
      ladderDone ? 'All 12 stalls cleared. Run it again!' : `Face ${nextBoss.name} (${nextBoss.hp} HP)`, 'hero-mode'],
    ['mode-quick', '⚔', 'Quick Duel', 'Random rival, instant action', ''],
    ['mode-endless', '♾', 'Endless Arena', `Streak ${save.endlessStreak} · rivals grow stronger`, ''],
    ['mode-daily', '📅', 'Daily Challenge', `${today} · seeded boss, 150 gold`, ''],
    ['mode-draft', '🎲', 'Draft Mode', 'Pick 12 cards ×2, build on the fly', ''],
    ['open-pack', '🎁', 'Card Pack', `${PACK_COST} gold · reveal 3, keep 1`, ''],
  ];
  return `<section class="title-screen">
    <header class="poster-head">
      <div>
        <h1 class="game-title">LANTERNFALL <span class="duel">DUEL</span></h1>
        <p class="game-subtitle">A midnight night-market card battle — <b>5 guilds</b>, <b>90 cards</b>,
          <b>12 stalls</b> to dawn. Light the First Lantern.</p>
      </div>
      ${statsStripHtml()}
    </header>
    <div class="section-label">Choose your guild</div>
    ${guildRowHtml()}
    <div class="section-label">Choose your duel</div>
    <div class="mode-row">${modes.map(([act, ic, name, desc, cls]) => `
      <button class="mode-btn ${cls}" data-act="${act}">
        <span class="m-ic">${ic}</span><span class="m-name">${name}</span>
        <span class="m-desc">${esc(desc)}</span>
      </button>`).join('')}</div>
    ${ladderStripHtml()}
    <footer class="title-foot">
      <button class="btn small" data-act="open-collection">🃏 Collection ${collectionSize()}/90</button>
      <button class="btn small" data-act="open-achievements">🏅 Achievements ${achievementsDone()}/${ACHIEVEMENTS.length}</button>
      <button class="btn small" data-act="open-how">📖 How to Play</button>
      <span class="seg" role="group" aria-label="Difficulty">${DIFFICULTIES.map((d) =>
        `<button data-act="set-difficulty" data-id="${d.id}" class="${save.difficulty === d.id ? 'on' : ''}" title="${esc(d.blurb)}">${d.name}</button>`).join('')}</span>
      <button class="btn small" data-act="toggle-mute">${save.muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
      <span class="spacer"></span>
      <span class="foot-note">${ui.notice ? esc(ui.notice) : 'Echo ◎ · Combo ✦ · Pierce ➤ · Rebirth ☾ — new in v2 · Static page, no network, progress saved locally.'}</span>
    </footer>
  </section>`;
}

function selectionTargets() {
  // returns { enemyMinions:Set uid, ownMinions:Set uid, enemyHero:bool, ownHero:bool }
  const out = { enemyMinions: new Set(), ownMinions: new Set(), enemyHero: false, ownHero: false };
  if (!B || !B.selected || B.over) return out;
  const sel = B.selected;
  if (sel.type === 'attacker') {
    legalAttackTargets(B.player, B.enemy).forEach((m) => out.enemyMinions.add(m.uid));
    if (!B.enemy.board.some((m) => m.kw.includes('guard'))) out.enemyHero = true;
  } else if (sel.type === 'power') {
    B.enemy.board.forEach((m) => out.enemyMinions.add(m.uid));
    B.player.board.forEach((m) => out.ownMinions.add(m.uid));
    out.enemyHero = true; out.ownHero = true;
  } else if (sel.type === 'hand') {
    const inst = B.player.hand[sel.idx];
    if (!inst) return out;
    const card = CARD_BY_ID[inst.cardId];
    if (card.target === 'any') {
      B.enemy.board.forEach((m) => out.enemyMinions.add(m.uid));
      B.player.board.forEach((m) => out.ownMinions.add(m.uid));
      out.enemyHero = true; out.ownHero = true;
    } else if (card.target === 'enemyMinion') {
      B.enemy.board.forEach((m) => out.enemyMinions.add(m.uid));
    } else if (card.target === 'friendlyMinion') {
      B.player.board.forEach((m) => out.ownMinions.add(m.uid));
    } else if (card.target === 'friendlyAny') {
      B.player.board.forEach((m) => out.ownMinions.add(m.uid));
      out.ownHero = true;
    }
  }
  return out;
}

function boardHtml(side, targets) {
  const isEnemy = side.key === 'enemy';
  if (!side.board.length) {
    return `<div class="board ${isEnemy ? 'enemy-board' : ''}"><span class="board-empty">${isEnemy ? '— enemy board is empty —' : '— your board: play a minion —'}</span></div>`;
  }
  return `<div class="board ${isEnemy ? 'enemy-board' : ''}">${side.board.map((m) => {
    const targetable = isEnemy ? targets.enemyMinions.has(m.uid) : targets.ownMinions.has(m.uid);
    const ready = !isEnemy && B.turn === 'player' && !B.over && m.ready && !m.frozen && m.atk > 0;
    return minionHtml(m, {
      button: true,
      ready,
      targetable,
      selected: B.selected && B.selected.type === 'attacker' && B.selected.uid === m.uid,
      fresh: B.freshUids.includes(m.uid),
      lunging: B.lungingUid === m.uid,
      enemy: isEnemy,
      attrs: `data-act="board-minion" data-side="${side.key}" data-uid="${m.uid}"`,
    });
  }).join('')}</div>`;
}

function handHtml() {
  const hand = B.player.hand;
  const n = hand.length;
  if (!n) return '<div class="hand"><span class="board-empty">— hand empty —</span></div>';
  return `<div class="hand">${hand.map((inst, i) => {
    const card = CARD_BY_ID[inst.cardId];
    const playable = B.turn === 'player' && !B.over && !B.aiBusy && canPlay(B.player, B.enemy, inst);
    const mid = (n - 1) / 2;
    return cardHtml(card, {
      button: true,
      playable,
      dim: B.turn === 'player' && !playable,
      selected: B.selected && B.selected.type === 'hand' && B.selected.idx === i,
      costOverride: inst.costOverride != null ? inst.costOverride : Math.max(0, card.cost - B.player.discount),
      rotate: (i - mid) * 3.6,
      lift: Math.abs(i - mid) * 5,
      z: i + 1,
      attrs: `data-act="hand-card" data-idx="${i}"`,
    });
  }).join('')}</div>`;
}

function resultOverlayHtml() {
  if (!B.over) return '';
  const won = B.result === 'victory';
  const r = B.rewards || { gold: 0, xp: 0, notes: [] };
  const lanterns = won ? Array.from({ length: 16 }, (_, i) => {
    const left = (i * 61) % 96 + 2;
    const delay = (i % 7) * 0.45;
    const dur = 5.5 + (i % 5) * 0.9;
    const size = 30 + (i % 4) * 9;
    return `<span class="rising-lantern" style="left:${left}%;animation-delay:${delay}s;animation-duration:${dur}s;font-size:${size}px">🏮</span>`;
  }).join('') : '';
  let primary = '';
  if (won && B.mode === 'ladder' && save.ladderCleared < LADDER.length) {
    primary = `<button class="btn primary" data-act="mode-ladder">🏮 Next Stall ${save.ladderCleared + 1}</button>`;
  } else if (won && B.mode === 'endless') {
    primary = `<button class="btn primary" data-act="mode-endless">♾ Next Rival (streak ${save.endlessStreak})</button>`;
  } else if (B.mode === 'draft') {
    primary = `<button class="btn primary" data-act="mode-draft">🎲 Draft Again</button>`;
  } else {
    primary = `<button class="btn primary" data-act="mode-quick">⚔ Quick Duel</button>`;
  }
  return `${lanterns}<div class="overlay ${won ? '' : 'defeat'}">
    <div class="panel result-panel ${won ? '' : 'defeat'}">
      <div class="r-glyph">${won ? '🏮' : '🌧'}</div>
      <h2>${won ? 'VICTORY!' : 'DEFEAT'}</h2>
      <p class="r-sub">${won
        ? `${esc(B.enemy.name)} bows out. The market roars your name.`
        : `${esc(B.enemy.name)} keeps the stall… this time.`}</p>
      <div class="reward-row">
        ${r.gold ? `<span class="reward-chip">🪙 <span class="rv">+${r.gold}</span> gold</span>` : ''}
        <span class="reward-chip">⭐ <span class="rv">+${r.xp}</span> XP</span>
        <span class="reward-chip">🏮 <span class="rv">${save.ladderCleared}/12</span> stalls</span>
        ${r.notes.map((note) => `<span class="reward-chip">✦ ${esc(note)}</span>`).join('')}
      </div>
      <div class="result-actions">
        ${primary}
        <button class="btn" data-act="open-pack">🎁 Open a Pack (${PACK_COST}🪙)</button>
        <button class="btn" data-act="back-title">🏠 Market Square</button>
      </div>
    </div>
  </div>`;
}

function battleHtml() {
  const targets = selectionTargets();
  const p = B.player; const e = B.enemy;
  const power = GUILDS[p.guild].power;
  const powerReady = B.turn === 'player' && !B.over && !p.powerUsed && p.mana >= power.cost;
  const combo = p.cardsPlayedTurn;
  const hint = B.hint || (B.selected
    ? 'Choose a highlighted target — Esc to cancel.'
    : B.turn === 'player' && !B.over
      ? 'Click a glowing card to play it · click a green-ringed minion to attack.'
      : '');
  return `<section class="battle-screen ${B.shake ? 'shake' : ''}">
    <div class="battle-main ${B.over && B.result === 'defeat' ? 'greyed' : ''}">
      <div class="hero-row">
        ${heroHtml(e, {
          button: true, glyph: e.glyph, targetable: targets.enemyHero,
          active: B.turn === 'enemy' && !B.over,
          sub: `${B.title} · deck ${e.deck.length}`,
          attrs: 'data-act="hero-target" data-side="enemy"',
        })}
        <div class="hand-backs" title="Enemy hand: ${e.hand.length} cards">
          ${e.hand.map(() => '<span class="card-back">🏮</span>').join('')}
        </div>
        <span class="row-spacer"></span>
        <div class="deck-pile"><span class="pile">🂠</span><span>Enemy deck ${e.deck.length}</span></div>
      </div>
      ${boardHtml(e, targets)}
      <div class="center-bar">
        <span class="turn-pill ${B.turn === 'player' && !B.over ? 'yours' : ''}">
          ${B.over ? (B.result === 'victory' ? '🏮 Victory' : '🌧 Defeat') : B.turn === 'player' ? `▶ Your turn · Round ${B.turnCount}` : `… ${esc(e.name)} is thinking`}
        </span>
        <span class="combo-meter ${combo >= 2 ? 'hot' : ''}" title="Cards played this turn — Combo cards trigger after the first">
          ✦ COMBO <span class="combo-count">×${combo}</span>
        </span>
        ${manaHtml(p)}
        <span class="hint-line">${esc(hint)}</span>
        <button class="btn primary end-turn" data-act="end-turn" ${B.turn !== 'player' || B.over || B.aiBusy ? 'disabled' : ''}>
          End Turn ⏭</button>
      </div>
      ${boardHtml(p, targets)}
      <div class="hero-row">
        ${heroHtml(p, {
          button: true, glyph: p.glyph, targetable: targets.ownHero,
          active: B.turn === 'player' && !B.over,
          sub: `Level ${levelOf(save.xp).level} · 🪙 ${save.gold}`,
          attrs: 'data-act="hero-target" data-side="player"',
        })}
        <button class="power-btn" data-act="hero-power" ${powerReady ? '' : 'disabled'}
            style="--g1:${GUILDS[p.guild].colors[0]};--g2:${GUILDS[p.guild].colors[1]}"
            title="${esc(power.text)}">
          <span class="p-ic">${GUILDS[p.guild].icon}</span>
          <span><span class="p-name">${esc(power.name)}</span><br>
          <span class="p-cost">${p.powerUsed ? 'Used this turn' : `Hero power · ${power.cost} mana`}</span></span>
        </button>
        <span class="row-spacer"></span>
        <div class="deck-pile"><span class="pile">🂠</span><span>Your deck ${p.deck.length}</span></div>
      </div>
      ${handHtml()}
    </div>
    <aside class="panel side-panel">
      <h3>${esc(B.title)}</h3>
      <div class="side-mode">${e.glyph} ${esc(e.name)}</div>
      ${MECHANIC_LABEL[e.mechanic] ? `<div class="side-mechanic">⚠ Boss mechanic: ${MECHANIC_LABEL[e.mechanic]}</div>` : ''}
      <div class="side-mechanic" style="background:rgba(46,230,200,.1);border-color:rgba(46,230,200,.4);color:#c8fff4">
        ${GUILDS[p.guild].icon} Your power — <b>${esc(power.name)}</b>: ${esc(power.text)}
      </div>
      <h3>Battle log</h3>
      <div class="battle-log" id="battle-log">
        ${B.log.map((l) => `<div class="log-line ${l.kind}">${esc(l.text)}</div>`).join('')}
      </div>
      <div class="side-actions">
        <button class="btn small" data-act="toggle-mute">${save.muted ? '🔇' : '🔊'} Sound</button>
        <button class="btn small" data-act="concede" ${B.over ? 'disabled' : ''}>🏳 Concede</button>
        <button class="btn small" data-act="back-title">🏠 Square</button>
      </div>
    </aside>
    ${B.banner ? `<div class="turn-banner ${B.banner.enemy ? 'enemy' : ''}">${esc(B.banner.text)}</div>` : ''}
    ${B.floaters.map((f) => `<span class="floater ${f.kind}" style="left:${f.x}%;top:${f.y}%${f.static ? ';animation:none;opacity:1' : ''}">${esc(f.text)}</span>`).join('')}
    ${resultOverlayHtml()}
  </section>`;
}

function pageHeadHtml(title, sub) {
  return `<header class="page-head">
    <button class="btn" data-act="back-title">← Market Square</button>
    <div><h2>${title}</h2><div class="sub">${sub}</div></div>
    <span class="row-spacer"></span>
    <span class="stat-chip"><span class="ic">🪙</span><span><span class="v">${save.gold}</span><br><span class="l">Gold</span></span></span>
    <span class="stat-chip"><span class="ic">⭐</span><span><span class="v">Lv ${levelOf(save.xp).level}</span><br><span class="l">${save.xp} XP</span></span></span>
  </header>`;
}

function collectionHtml() {
  const guildOrder = { ember: 0, tide: 1, thorn: 2, star: 3, moon: 4, neutral: 5 };
  const cards = CARDS
    .filter((c) => ui.filterGuild === 'all' || c.guild === ui.filterGuild)
    .filter((c) => ui.filterRarity === 'all' || c.rarity === ui.filterRarity)
    .sort((a, b) => guildOrder[a.guild] - guildOrder[b.guild] || a.cost - b.cost || a.name.localeCompare(b.name));
  const guildChips = [['all', '🌈 All guilds'], ...GUILD_ORDER.map((id) => [id, `${GUILDS[id].icon} ${GUILDS[id].name}`]), ['neutral', '🏮 Market']];
  const rarityChips = [['all', 'All rarities'], ['common', 'Common'], ['rare', '🔵 Rare'], ['epic', '🟣 Epic'], ['legendary', '🟡 Legendary']];
  return `<section class="page">
    ${pageHeadHtml('🃏 Card Collection', `${collectionSize()} of 90 cards collected · open packs and clear stalls to unlock the rest`)}
    <div class="filter-row">
      ${guildChips.map(([id, label]) => `<button class="chip ${ui.filterGuild === id ? 'on' : ''}" data-act="filter-guild" data-id="${id}">${label}</button>`).join('')}
      <span class="row-spacer"></span>
      ${rarityChips.map(([id, label]) => `<button class="chip ${ui.filterRarity === id ? 'on' : ''}" data-act="filter-rarity" data-id="${id}">${label}</button>`).join('')}
      <button class="btn small primary" data-act="open-pack">🎁 Pack · ${PACK_COST}🪙</button>
    </div>
    <div class="scroll-area"><div class="collection-grid">
      ${cards.map((c) => cardHtml(c, {
        locked: !save.collection[c.id],
        copies: save.collection[c.id] || null,
      })).join('') || '<p class="board-empty">No cards match those filters.</p>'}
    </div></div>
  </section>`;
}

function achievementsHtml() {
  return `<section class="page">
    ${pageHeadHtml('🏅 Achievements', `${achievementsDone()} of ${ACHIEVEMENTS.length} earned — the market remembers everything`)}
    <div class="scroll-area"><div class="achieve-grid">
      ${ACHIEVEMENTS.map((a) => {
        const value = statValue(a.stat);
        const done = value >= a.goal;
        const pct = Math.min(100, Math.round(value / a.goal * 100));
        return `<div class="panel achieve-card ${done ? 'done' : ''}">
          <span class="a-ic">${done ? a.icon : '🔒'}</span>
          <span style="flex:1">
            <span class="a-name">${esc(a.name)} ${done ? '✓' : ''}</span>
            <div class="a-desc">${esc(a.desc)}</div>
            <span class="progress"><span class="progress-fill" style="width:${pct}%"></span>
            <span class="progress-text">${Math.min(value, a.goal)} / ${a.goal}</span></span>
          </span>
        </div>`;
      }).join('')}
    </div></div>
  </section>`;
}

function howHtml() {
  const kwLegend = Object.values(KEYWORDS).map((k) =>
    `<span class="kw-chip" style="--kw:${k.color}" title="${esc(k.help)}">${k.shape} ${k.label}</span>`).join('');
  return `<section class="page">
    ${pageHeadHtml('📖 How to Play', 'Five guilds, ninety cards, twelve stalls — and one First Lantern')}
    <div class="scroll-area"><div class="how-grid">
      <div class="panel how-card"><h3>⚔ The duel</h3><ul>
        <li>Each hero starts with 30 Health (bosses have more). Reduce the rival to 0.</li>
        <li>You gain a Mana crystal every turn (up to 10) and draw a card.</li>
        <li>Click a glowing card to play it. Targeted cards then ask you to click a highlighted target.</li>
        <li>Minions can attack the turn after they arrive — unless they have <b>Rush »</b>. Green-ringed minions are ready: click one, then click its victim.</li>
        <li>Your hero power costs 2 mana, once per turn. Armor 🛡 absorbs damage before Health.</li>
      </ul></div>
      <div class="panel how-card"><h3>✦ Keywords (shape + colour coded)</h3>
        <div class="kw-legend">${kwLegend}</div>
        <ul style="margin-top:10px">
          <li><b>Echo ◎</b> returns a cheaper copy to hand. <b>Combo ✦</b> triggers if it is not your first card this turn.</li>
          <li><b>Pierce ➤</b> spills excess combat damage onto the hero, ignoring Armor. <b>Rebirth ☾</b> revives once at 1 Health.</li>
          <li><b>Guard ⬢</b> must be attacked first. <b>Shield ◆</b> ignores one hit. <b>Venom ▲</b> kills what it touches.</li>
        </ul></div>
      <div class="panel how-card"><h3>🏮 Modes</h3><ul>
        <li><b>Ladder</b> — 12 stall keepers with boss mechanics: summoners, spellward, enrage and more.</li>
        <li><b>Endless Arena</b> — win streaks against ever-stronger rivals; rewards scale with the streak.</li>
        <li><b>Daily Challenge</b> — one seeded boss per day, 150 gold for the win.</li>
        <li><b>Draft</b> — pick 1 of 3, twelve times; each pick enters your deck twice.</li>
        <li><b>Card Packs</b> — 100 gold, reveal 3 cards, keep 1 for your collection.</li>
      </ul></div>
      <div class="panel how-card"><h3>☾ The five guilds</h3><ul>
        ${GUILD_ORDER.map((id) => `<li>${GUILDS[id].icon} <b>${GUILDS[id].name}</b> — ${esc(GUILDS[id].style)}. Power: ${esc(GUILDS[id].power.name)}.</li>`).join('')}
        <li>🏮 <b>Market</b> neutrals hire into every deck.</li>
      </ul></div>
    </div></div>
  </section>`;
}

function draftHtml() {
  const d = ui.draft;
  if (!d) return titleHtml();
  return `<section class="page">
    ${pageHeadHtml('🎲 Draft Mode', `Pick ${d.picks.length + 1} of 12 — every pick enters your deck twice (24 cards)`)}
    <div class="draft-stage">
      <div class="section-label" style="width:min(920px,100%)">Choose one card for your ${GUILDS[save.guild].name} deck</div>
      <div class="draft-picks">
        ${d.options.map((id, i) => cardHtml(CARD_BY_ID[id], {
          button: true, playable: true, attrs: `data-act="draft-pick" data-idx="${i}"`,
        })).join('')}
      </div>
      <div class="picked-strip">
        ${d.picks.length
          ? d.picks.map((id) => `<span class="picked-chip">${CARD_BY_ID[id].glyph} ${esc(CARD_BY_ID[id].name)} ×2</span>`).join('')
          : '<span class="picked-chip">No picks yet — trust the lanterns.</span>'}
      </div>
    </div>
  </section>`;
}

function packHtml() {
  const pack = ui.pack;
  let stage = '';
  if (!pack) {
    stage = `<div class="pack-stage">
      <div class="pack-slot" style="width:190px;height:272px">
        <button class="pack-back" data-act="pack-open" aria-label="Open a card pack">🏮</button>
      </div>
      <p class="game-subtitle">Reveal <b>3 cards</b>, keep <b>1</b> for your collection. Duplicates still count as copies.</p>
      <button class="btn primary" data-act="pack-open" ${save.gold < PACK_COST ? 'disabled' : ''}>
        🎁 Open Pack · ${PACK_COST} gold (you have ${save.gold})</button>
      ${save.gold < PACK_COST ? '<p class="foot-note">Win duels to earn more gold.</p>' : ''}
    </div>`;
  } else {
    const allRevealed = pack.revealed.every(Boolean);
    stage = `<div class="pack-stage">
      <div class="section-label" style="width:min(920px,100%)">${pack.chosen != null
        ? 'Added to your collection!'
        : allRevealed ? 'Choose one card to keep' : 'Tap each card to reveal it'}</div>
      <div class="pack-cards">
        ${pack.options.map((id, i) => {
          const card = CARD_BY_ID[id];
          const slotCls = pack.chosen === i ? 'chosen' : pack.chosen != null ? 'not-chosen' : '';
          return `<div class="pack-slot ${pack.revealed[i] ? 'revealed' : ''} ${slotCls}">
            ${pack.revealed[i]
              ? cardHtml(card, {
                  button: pack.chosen == null, playable: pack.chosen == null,
                  copies: save.collection[id] || null,
                  attrs: `data-act="pack-choose" data-idx="${i}"`,
                })
              : `<button class="pack-back" data-act="pack-reveal" data-idx="${i}" aria-label="Reveal card ${i + 1}">🏮</button>`}
          </div>`;
        }).join('')}
      </div>
      <div style="display:flex;gap:11px">
        ${pack.chosen != null ? `<button class="btn primary" data-act="pack-open" ${save.gold < PACK_COST ? 'disabled' : ''}>🎁 Open Another · ${PACK_COST}🪙</button>
        <button class="btn" data-act="open-collection">🃏 View Collection</button>` : ''}
        <button class="btn" data-act="back-title">🏠 Market Square</button>
      </div>
    </div>`;
  }
  return `<section class="page">
    ${pageHeadHtml('🎁 Card Packs', `${collectionSize()}/90 collected · rarer cards glow brighter`)}
    ${stage}
  </section>`;
}

function render() {
  let html = '';
  switch (ui.screen) {
    case 'battle': html = B ? battleHtml() : titleHtml(); break;
    case 'collection': html = collectionHtml(); break;
    case 'achievements': html = achievementsHtml(); break;
    case 'how': html = howHtml(); break;
    case 'draft': html = draftHtml(); break;
    case 'pack': html = packHtml(); break;
    default: html = titleHtml();
  }
  $app.innerHTML = html;
  const logEl = document.getElementById('battle-log');
  if (logEl) logEl.scrollTop = logEl.scrollHeight;
}

// ---------------- mode starters ----------------
const difficultySkill = () => (DIFFICULTIES.find((d) => d.id === save.difficulty) || DIFFICULTIES[1]).skill;

function startLadder(idx) {
  const boss = LADDER[clamp(idx, 0, LADDER.length - 1)];
  startBattle({
    mode: 'ladder', bossIndex: LADDER.indexOf(boss),
    title: boss.title, subtitle: boss.taunt,
    enemyName: boss.name, enemyGlyph: boss.glyph, enemyGuild: boss.guild,
    enemyHp: boss.hp, skill: boss.skill, mechanic: boss.mechanic,
  });
  logLine(`“${boss.taunt}”`, 'big');
  render();
}
function startQuick() {
  const guild = pick(GUILD_ORDER.filter((g) => g !== save.guild), Math.random);
  startBattle({
    mode: 'quick', title: 'Quick Duel',
    enemyName: GUILDS[guild].hero, enemyGlyph: GUILDS[guild].icon, enemyGuild: guild,
    enemyHp: 30, skill: difficultySkill(),
  });
}
function startEndless() {
  const streak = save.endlessStreak;
  const guild = pick(GUILD_ORDER, Math.random);
  const mechanics = ['none', 'armored', 'greedy', 'feast', 'summoner', 'enrage', 'spellward'];
  startBattle({
    mode: 'endless', title: `Endless Arena · Streak ${streak}`,
    enemyName: `${GUILDS[guild].hero} (Arena ${streak + 1})`,
    enemyGlyph: GUILDS[guild].icon, enemyGuild: guild,
    enemyHp: 30 + streak * 3,
    skill: Math.min(2, difficultySkill() + (streak >= 3 ? 1 : 0)),
    mechanic: streak >= 2 ? mechanics[streak % mechanics.length] : 'none',
  });
}
function startDaily() {
  const today = new Date().toISOString().slice(0, 10);
  const rand = mulberry32(hashSeed(`lanternfall-daily-${today}`));
  const boss = LADDER[Math.floor(rand() * LADDER.length)];
  startBattle({
    mode: 'daily', title: `Daily Challenge · ${today}`,
    enemyName: boss.name, enemyGlyph: boss.glyph, enemyGuild: boss.guild,
    enemyHp: boss.hp + 4, skill: Math.max(1, boss.skill), mechanic: boss.mechanic,
    rand,
  });
  logLine(`Daily seed ${today}: ${boss.name} guards today's 150 gold.`, 'big');
  render();
}

function weightedCardId(pool, rand) {
  const weights = { common: 52, rare: 31, epic: 12, legendary: 5 };
  let total = 0;
  for (const c of pool) total += weights[c.rarity];
  let roll = rand() * total;
  for (const c of pool) { roll -= weights[c.rarity]; if (roll <= 0) return c.id; }
  return pool[pool.length - 1].id;
}
function draftOptions(rand) {
  const pool = CARDS.filter((c) => c.guild === save.guild || c.guild === 'neutral' || rand() < 0.18);
  const options = [];
  while (options.length < 3) {
    const id = weightedCardId(pool, rand);
    if (!options.includes(id)) options.push(id);
  }
  return options;
}
function startDraft() {
  const rand = Math.random;
  ui.draft = { options: draftOptions(rand), picks: [], rand };
  ui.screen = 'draft';
  sfx('draw');
  render();
}
function finishDraft() {
  const deck = ui.draft.picks.flatMap((id) => [id, id]);
  ui.draft = null;
  const guild = pick(GUILD_ORDER, Math.random);
  startBattle({
    mode: 'draft', title: 'Draft Duel',
    enemyName: GUILDS[guild].hero, enemyGlyph: GUILDS[guild].icon, enemyGuild: guild,
    enemyHp: 30, skill: difficultySkill(), playerDeck: deck,
  });
  logLine('Your drafted 24-card deck takes the stall. Good luck!', 'big');
  render();
}
function openPack() {
  if (save.gold < PACK_COST) { sfx('error'); ui.notice = 'Not enough gold — win a duel first!'; return false; }
  save.gold -= PACK_COST;
  save.packsOpened += 1;
  const options = [];
  while (options.length < 3) {
    const id = weightedCardId(CARDS, Math.random);
    if (!options.includes(id)) options.push(id);
  }
  ui.pack = { options, revealed: [false, false, false], chosen: null };
  persist();
  sfx('pack');
  return true;
}

// ---------------- input ----------------
function resolveSelection(target) {
  const sel = B.selected;
  if (!sel) return;
  B.selected = null;
  B.hint = '';
  if (sel.type === 'hand') playCard(B.player, B.enemy, sel.idx, target);
  else if (sel.type === 'attacker') attack(B.player, B.enemy, sel.uid, target);
  else if (sel.type === 'power') useHeroPower(B.player, B.enemy, target);
  persist();
  render();
}

function onHandCard(idx) {
  if (!B || B.turn !== 'player' || B.over || B.aiBusy) return;
  const inst = B.player.hand[idx];
  if (!inst) return;
  const card = CARD_BY_ID[inst.cardId];
  if (B.selected && B.selected.type === 'hand' && B.selected.idx === idx) {
    // second click: minions may enter without a Surge target; spells cancel
    B.selected = null;
    if (card.type === 'minion') { playCard(B.player, B.enemy, idx, null); persist(); }
    render();
    return;
  }
  if (!canPlay(B.player, B.enemy, inst)) {
    sfx('error');
    B.hint = effectiveCost(B.player, inst) > B.player.mana
      ? `Need ${effectiveCost(B.player, inst)} mana for ${card.name} — you have ${B.player.mana}.`
      : `${card.name} cannot be played right now.`;
    render();
    return;
  }
  if (needsTarget(card, B.player, B.enemy)) {
    B.selected = { type: 'hand', idx };
    B.hint = card.type === 'minion'
      ? `Choose a Surge target for ${card.name} (click the card again to play without one).`
      : `Choose a target for ${card.name}.`;
    sfx('click');
    render();
  } else {
    playCard(B.player, B.enemy, idx, null);
    persist();
    render();
  }
}

function onBoardMinion(sideKey, uid) {
  if (!B || B.turn !== 'player' || B.over || B.aiBusy) return;
  const targets = selectionTargets();
  const inTargets = sideKey === 'enemy' ? targets.enemyMinions.has(uid) : targets.ownMinions.has(uid);
  if (B.selected && inTargets) {
    resolveSelection({ kind: 'minion', sideKey, uid });
    return;
  }
  if (sideKey === 'player') {
    const m = B.player.board.find((x) => x.uid === uid);
    if (m && m.ready && !m.frozen && m.atk > 0) {
      B.selected = B.selected && B.selected.type === 'attacker' && B.selected.uid === uid
        ? null : { type: 'attacker', uid };
      B.hint = B.selected
        ? `${m.name} ready — click ${B.enemy.board.some((x) => x.kw.includes('guard')) ? 'a Guard' : 'an enemy minion or the enemy hero'} to attack.`
        : '';
      sfx('click');
      render();
    } else if (m) {
      B.hint = m.frozen ? `${m.name} is frozen this turn.` : `${m.name} cannot attack yet${m.kw.includes('rush') ? '' : ' — Rush minions can'}.`;
      render();
    }
  }
}

function onHeroTarget(sideKey) {
  if (!B || B.turn !== 'player' || B.over || B.aiBusy) return;
  const targets = selectionTargets();
  if (B.selected && ((sideKey === 'enemy' && targets.enemyHero) || (sideKey === 'player' && targets.ownHero))) {
    resolveSelection({ kind: 'hero', sideKey });
  } else if (B.selected && B.selected.type === 'attacker' && sideKey === 'enemy') {
    B.hint = 'Guard minions block the way — attack a Guard first!';
    sfx('error');
    render();
  }
}

let ambienceStarted = false;
$app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-act]');
  if (!ambienceStarted) { ambienceStarted = true; startAmbience(); }
  if (!el || el.disabled) return;
  const act = el.dataset.act;
  ui.notice = '';
  switch (act) {
    case 'select-guild':
      save.guild = el.dataset.guild; persist(); sfx('click'); render(); break;
    case 'set-difficulty':
      save.difficulty = el.dataset.id; persist(); sfx('click'); render(); break;
    case 'toggle-mute':
      save.muted = !save.muted; setMuted(save.muted); persist(); render(); break;
    case 'mode-ladder': sfx('play'); startLadder(Math.min(save.ladderCleared, LADDER.length - 1)); break;
    case 'ladder-node': sfx('play'); startLadder(Number(el.dataset.idx)); break;
    case 'mode-quick': sfx('play'); startQuick(); break;
    case 'mode-endless': sfx('play'); startEndless(); break;
    case 'mode-daily': sfx('play'); startDaily(); break;
    case 'mode-draft': startDraft(); break;
    case 'open-collection': ui.screen = 'collection'; sfx('click'); render(); break;
    case 'open-achievements': ui.screen = 'achievements'; sfx('click'); render(); break;
    case 'open-how': ui.screen = 'how'; sfx('click'); render(); break;
    case 'open-pack': ui.pack = null; ui.screen = 'pack'; sfx('click'); render(); break;
    case 'back-title':
      battleSeq += 1; B = null; ui.screen = 'title'; sfx('click'); render(); break;
    case 'filter-guild': ui.filterGuild = el.dataset.id; sfx('click'); render(); break;
    case 'filter-rarity': ui.filterRarity = el.dataset.id; sfx('click'); render(); break;
    case 'draft-pick': {
      const d = ui.draft;
      if (!d) break;
      d.picks.push(d.options[Number(el.dataset.idx)]);
      sfx('play');
      if (d.picks.length >= 12) finishDraft();
      else { d.options = draftOptions(d.rand); render(); }
      break;
    }
    case 'pack-open':
      if (openPack()) { ui.screen = 'pack'; render(); } else render();
      break;
    case 'pack-reveal':
      if (ui.pack) { ui.pack.revealed[Number(el.dataset.idx)] = true; sfx('draw'); render(); }
      break;
    case 'pack-choose': {
      const pack = ui.pack;
      if (!pack || pack.chosen != null || !pack.revealed.every(Boolean)) break;
      const idx = Number(el.dataset.idx);
      pack.chosen = idx;
      const id = pack.options[idx];
      save.collection[id] = (save.collection[id] || 0) + 1;
      persist();
      sfx('coin');
      announce(`${CARD_BY_ID[id].name} added to your collection.`);
      render();
      break;
    }
    case 'hand-card': onHandCard(Number(el.dataset.idx)); break;
    case 'board-minion': onBoardMinion(el.dataset.side, Number(el.dataset.uid)); break;
    case 'hero-target': onHeroTarget(el.dataset.side); break;
    case 'hero-power': {
      if (!B || B.turn !== 'player' || B.over || B.aiBusy) break;
      if (B.player.guild === 'ember') {
        B.selected = B.selected && B.selected.type === 'power' ? null : { type: 'power' };
        B.hint = B.selected ? 'Kindle Spark: choose any target for 2 damage.' : '';
        sfx('click'); render();
      } else {
        useHeroPower(B.player, B.enemy, null);
        persist(); render();
      }
      break;
    }
    case 'end-turn': sfx('turn'); endPlayerTurn(); break;
    case 'concede':
      if (B && !B.over) { logLine('You concede the stall.', 'bad'); finishBattle(false); }
      break;
    default: break;
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && B && B.selected) { B.selected = null; B.hint = ''; render(); }
  if ((event.key === 'e' || event.key === 'E') && ui.screen === 'battle') endPlayerTurn();
});

// ---------------- screenshot staging (?shot=...) ----------------
function stageRichSave(ladderCleared) {
  save.gold = 1280;
  save.xp = 1500; // level 6
  save.wins = 47; save.losses = 19;
  save.ladderCleared = ladderCleared;
  save.endlessBest = 6; save.endlessStreak = 3;
  save.heroDamage = 640; save.cardsPlayed = 412; save.bestCombo = 7;
  save.echoes = 14; save.rebirths = 6; save.pierceDamage = 38;
  save.packsOpened = 9; save.dailyWins = 3; save.draftWins = 2;
  save.guild = 'star';
  save.collection = {};
  for (const c of CARDS) save.collection[c.id] = c.rarity === 'legendary' ? 1 : 2;
}
function stagedMinion(id, tweak = {}) {
  const m = makeMinion(CARD_BY_ID[id]);
  Object.assign(m, tweak);
  return m;
}
function stageBattle(result) {
  stageRichSave(result === 'victory' ? 11 : 10);
  const rand = mulberry32(20261218);
  startBattle({
    mode: 'ladder', bossIndex: 10, title: 'Stall 11 · Eclipse Court',
    enemyName: 'The Veiled Queen', enemyGlyph: '👑', enemyGuild: 'moon',
    enemyHp: 44, skill: 2, mechanic: 'summoner', playerGuild: 'star', rand,
  });
  const p = B.player; const e = B.enemy;
  p.hp = result === 'defeat' ? 0 : 21; p.armor = 4;
  p.mana = 7; p.maxMana = 9; p.cardsPlayedTurn = 3; p.powerUsed = false;
  e.hp = result === 'victory' ? 0 : 17; e.armor = 2;
  e.mana = 5; e.maxMana = 9;
  B.turnCount = 9;
  p.board = [
    stagedMinion('star-knight', { ready: true, shield: true }),
    stagedMinion('ember-dancer', { ready: true, atk: 6, hp: 4, maxHp: 5 }),
    stagedMinion('thorn-treant', { ready: false, hp: 6 }),
    stagedMinion('moon-warden', { ready: false, shield: true }),
    stagedMinion('neu-assassin', { ready: true }),
  ];
  e.board = [
    stagedMinion('moon-golem', { hp: 5 }),
    stagedMinion('moon-wolf', { hp: 3 }),
    stagedMinion('tide-serpent', { frozen: true, hp: 4 }),
    stagedMinion('ember-phoenix', { hp: 3 }),
    stagedMinion('star-sphinx', { hp: 5 }),
  ];
  p.hand = ['star-shooting', 'ember-rain', 'tide-oracle', 'star-acrobat', 'neu-firework', 'moon-queen']
    .map((id) => handInst(id));
  e.hand = ['moon-veil', 'moon-cat', 'moon-moth', 'neu-runner', 'moon-return'].map((id) => handInst(id));
  p.deck = p.deck.slice(0, 14);
  e.deck = e.deck.slice(0, 12);
  B.log = [
    { text: '☾ The Veiled Queen summons a Lantern Wisp.', kind: 'bad' },
    { text: 'You play 🤹 Lantern Juggler — COMBO!', kind: 'good' },
    { text: '◎ Echo: a 1-mana copy of Comet Moth returns to hand.', kind: 'big' },
    { text: 'Meteor Knight crashes into Moonstone Golem (4).', kind: '' },
    { text: '➤ Pierce! 2 damage spears through to The Veiled Queen.', kind: 'big' },
    { text: '— Turn 9: your move. Combo ×3 and counting. —', kind: 'big' },
  ];
  B.hint = 'Combo ×3! Shooting Star now deals 5 — or send Meteor Knight into a Guard.';
  B.selected = { type: 'attacker', uid: p.board[0].uid };
  B.floaters = [
    { id: nextUid(), text: '-4', kind: 'dmg', x: 38, y: 30, static: true },
    { id: nextUid(), text: 'COMBO +2/+2', kind: 'buff', x: 58, y: 55, static: true },
  ];
  if (result) {
    B.over = true;
    B.result = result;
    B.selected = null;
    B.floaters = [];
    B.hint = '';
    B.rewards = result === 'victory'
      ? { gold: 220, xp: 148, notes: ['Stall 11 cleared — 11/12', 'Unlocked 👑 The Veiled Queen'] }
      : { gold: 0, xp: 15, notes: [] };
  }
  render();
}
function stageShot() {
  if (!SHOT) return false;
  if (SHOT === 'title') { stageRichSave(7); ui.screen = 'title'; render(); return true; }
  if (SHOT === 'collection') { stageRichSave(7); ui.screen = 'collection'; render(); return true; }
  if (SHOT === 'achievements') { stageRichSave(7); ui.screen = 'achievements'; render(); return true; }
  if (SHOT === 'draft') {
    stageRichSave(7);
    ui.draft = {
      options: ['moon-queen', 'star-comet', 'tide-leviathan'],
      picks: ['star-juggler', 'star-acrobat', 'neu-thief', 'star-broker', 'ember-dancer'],
      rand: Math.random,
    };
    ui.screen = 'draft'; render(); return true;
  }
  if (SHOT === 'pack') {
    stageRichSave(7);
    ui.pack = { options: ['ember-dragon', 'moon-oracle', 'star-twins'], revealed: [true, true, true], chosen: null };
    ui.screen = 'pack'; render(); return true;
  }
  if (SHOT === 'battle' || SHOT === 'victory' || SHOT === 'defeat') {
    stageBattle(SHOT === 'battle' ? null : SHOT);
    return true;
  }
  return false;
}

// ---------------- init ----------------
startBackground(document.getElementById('bg'));
if (!stageShot()) render();
announce('Lanternfall Duel loaded. Choose a guild and a duel mode.');
