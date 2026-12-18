// Lanternfall Duel — Night Market Card Battle.
// State machine, battle rules, AI turn driver, screens and input.
// Data lives in cards.js / campaign.js, scoring in ai.js, markup in
// render.js, sound in audio.js; this file wires them into a playable game.
//
// Screens: title -> battle -> victory | defeat, with collection /
// achievements / help / settings as overlays. `?shot=title|battle|victory|
// defeat&seed=N` loads a deterministic preset scene (used for screenshots
// and smoke tests); normal play never depends on it.

import {
  CARDS, CARD_BY_ID, COLLECTIBLE, GUILDS, KEYWORDS, LOCKED_AT_START,
  buildDeckIds, buildAiDeckIds, guildCards,
} from './cards.js';
import {
  LADDER, DIFFICULTIES, loadSave, persistSave,
  achievementProgress, claimNewAchievements,
} from './campaign.js';
import { sfx, setAudioSettings, startAmbience } from './audio.js';
import {
  scoreCardPlay, chooseEffectTarget, chooseAttack, wantsHeroPower, thinkingLine,
} from './ai.js';
import {
  esc, handCardHtml, minionHtml, emptySlotHtml, heroHtml, cardBackHtml,
  logHtml, floatersHtml, progressBar, statTile, howToPlayHtml, manaPips,
} from './render.js';

// ---------------------------------------------------------------- utilities
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = (parseInt(params.get('seed') || '20261218', 10) >>> 0) || 1;
function rng() { // mulberry32: tiny, fast, seedable for preset scenes
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
function shuffled(ids) {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, save.animations ? ms : Math.min(ms, 90)));
let uidCounter = 1;
const nextUid = () => uidCounter++;

// ---------------------------------------------------------------- save / UI
const save = loadSave();
if (SHOT) { // preset scenes show a mid-progress profile, never persisted
  Object.assign(save, { wins: 7, losses: 3, coins: 640, ladderCleared: 3,
    cardsPlayed: 132, spellsCast: 41, minionsSummoned: 88, damageDealt: 412,
    heroPowers: 24, unlocked: ['n11', 'e08', 't08'] });
}
setAudioSettings({ volume: save.volume, muted: save.muted });
document.body.classList.toggle('no-anim', !save.animations);

function unlockedSet() {
  const set = new Set(COLLECTIBLE.map((c) => c.id));
  for (const id of LOCKED_AT_START) if (!save.unlocked.includes(id)) set.delete(id);
  return set;
}

const ui = {
  screen: 'title',        // title | battle | victory | defeat
  modal: null,            // collection | achievements | help | settings | pause
  collectionFilter: 'all',
  battle: null,
  result: null,
  selected: null,         // { kind:'hand'|'minion'|'power', index?, uid? }
  floaters: [],
  battleToken: 0,         // invalidates async AI loops when leaving a duel
  lastHitUid: 0,
};

const app = document.getElementById('app');
const statusEl = document.getElementById('status');
function announce(text) { statusEl.textContent = text; }
function persist() { if (!SHOT) persistSave(save); }

// ---------------------------------------------------------------- battle setup
function newSide(guildId, name, hp, deckIds) {
  return {
    guild: guildId, name, hp, maxHp: hp, armor: 0,
    mana: 0, maxMana: 0, turnsTaken: 0, fatigue: 0,
    deck: shuffled(deckIds), hand: [], board: [], grave: 0,
    powerUsed: false, discount: 0, discountAll: 0,
  };
}

function makeHandCard(defId) { return { uid: nextUid(), def: CARD_BY_ID[defId], fresh: true }; }

function makeMinion(def) {
  return {
    uid: nextUid(), id: def.id, name: def.name, guild: def.guild, glyph: def.glyph,
    atk: def.atk, hp: def.hp, maxHp: def.hp, kw: [...def.kw],
    canAttack: def.kw.includes('Swift'), frozen: false,
    wardUp: def.kw.includes('Ward'), fresh: true,
  };
}

function startBattle({ foeGuild, foeName, foeSubtitle, foeHp, skill, ladderIndex = null, demo = false }) {
  const playerGuild = demo ? pick(['ember', 'tide', 'thorn', 'star']) : save.guild;
  const playerDeck = demo ? buildAiDeckIds(playerGuild) : buildDeckIds(playerGuild, unlockedSet());
  const battle = {
    player: newSide(playerGuild, demo ? GUILDS[playerGuild].hero : 'You', 30, playerDeck),
    enemy: newSide(foeGuild, foeName, foeHp, buildAiDeckIds(foeGuild)),
    turn: 'player', round: 1, over: false, busy: false, demo,
    skill, ladderIndex, foeSubtitle, log: [], prompt: '',
    stats: { cardsPlayed: 0, damage: 0, minions: 0, spells: 0, turns: 0 },
  };
  ui.battle = battle;
  ui.screen = 'battle';
  ui.modal = null;
  ui.selected = null;
  ui.battleToken++;
  drawCards('player', 4, true);
  drawCards('enemy', 5, true); // second player compensation
  log('system', demo
    ? `Demo duel: ${GUILDS[playerGuild].name} vs ${GUILDS[foeGuild].name}. Sit back and watch.`
    : `${foeName} lights their lantern. ${ladderIndex != null ? LADDER[ladderIndex].intro : 'A quick duel under the stalls!'}`);
  beginTurn('player');
  announce(`Duel started against ${foeName}. Your turn.`);
  render();
  if (demo) runDemoLoop(ui.battleToken);
}

function startLadderDuel() {
  const idx = Math.min(save.ladderCleared, LADDER.length - 1);
  const foe = LADDER[idx];
  const diff = DIFFICULTIES[save.difficulty];
  startBattle({
    foeGuild: foe.guild, foeName: foe.name, foeSubtitle: foe.title,
    foeHp: Math.max(18, foe.hp + diff.aiHpBonus),
    skill: Math.max(foe.skill, diff.aiSkill), ladderIndex: idx,
  });
}

function startQuickDuel() {
  const guilds = ['ember', 'tide', 'thorn', 'star'];
  const foeGuild = pick(guilds);
  const diff = DIFFICULTIES[save.difficulty];
  startBattle({
    foeGuild, foeName: GUILDS[foeGuild].hero, foeSubtitle: 'Quick duel · ' + diff.name,
    foeHp: 30 + diff.aiHpBonus, skill: diff.aiSkill,
  });
}

// ---------------------------------------------------------------- core rules
function log(kind, text) {
  const b = ui.battle; if (!b) return;
  b.log.push({ kind, text });
  if (b.log.length > 60) b.log.splice(0, b.log.length - 60);
}

function addFloater(text, kind, x, y) {
  const f = { text, kind, x, y, id: nextUid() };
  ui.floaters.push(f);
  setTimeout(() => { ui.floaters = ui.floaters.filter((o) => o.id !== f.id); renderFloaters(); }, 1550);
  renderFloaters();
}
function renderFloaters() {
  const layer = document.getElementById('floaters');
  if (layer) layer.innerHTML = floatersHtml(ui.floaters);
}
// Rough screen anchors (% of viewport) so numbers pop near the action.
const ANCHOR = { enemyHero: [24, 13], playerHero: [24, 86], enemyBoard: [50, 30], playerBoard: [50, 62] };

function effCost(side, def) {
  return Math.max(0, def.cost - side.discount - side.discountAll);
}

function drawCards(sideKey, count, silent = false) {
  const b = ui.battle; const side = b[sideKey];
  for (let i = 0; i < count; i++) {
    if (side.deck.length === 0) {
      side.fatigue++;
      log('damage', `${side.name} has no cards left — fatigue bites for ${side.fatigue}!`);
      damageHero(sideKey, side.fatigue, null);
      continue;
    }
    const card = makeHandCard(side.deck.pop());
    if (side.hand.length >= 10) {
      side.grave++;
      log('system', `${side.name}'s hand is full — ${card.def.name} burns away.`);
    } else {
      side.hand.push(card);
      if (!silent && sideKey === 'player') sfx.draw();
    }
  }
}

function damageHero(sideKey, amount, sourceKey) {
  const b = ui.battle; if (!b || amount <= 0) return;
  const side = b[sideKey];
  const absorbed = Math.min(side.armor, amount);
  side.armor -= absorbed;
  const dealt = amount - absorbed;
  side.hp -= dealt;
  if (sourceKey === 'player' && sideKey === 'enemy') {
    b.stats.damage += amount; save.damageDealt += amount;
  }
  const [x, y] = ANCHOR[sideKey === 'enemy' ? 'enemyHero' : 'playerHero'];
  addFloater(absorbed && !dealt ? `🛡 -${absorbed}` : `-${amount}`, 'damage', x + rng() * 4 - 2, y);
  if (dealt > 0) sfx.hurt();
  checkEnd();
}

function healHero(sideKey, amount) {
  const side = ui.battle[sideKey];
  const healed = Math.min(amount, side.maxHp - side.hp);
  side.hp += healed;
  if (healed > 0) {
    const [x, y] = ANCHOR[sideKey === 'enemy' ? 'enemyHero' : 'playerHero'];
    addFloater(`+${healed}`, 'heal', x, y);
    sfx.heal();
  }
  return healed;
}

function damageMinion(ownerKey, minion, amount, sourceKey) {
  if (amount <= 0 || minion.hp <= 0) return;
  if (minion.wardUp) {
    minion.wardUp = false;
    log('system', `${minion.name}'s Ward shatters — no damage taken.`);
    addFloater('◎ WARD', 'info', ...(ownerKey === 'enemy' ? ANCHOR.enemyBoard : ANCHOR.playerBoard));
    return;
  }
  minion.hp -= amount;
  ui.lastHitUid = minion.uid;
  if (sourceKey === 'player' && ownerKey === 'enemy') {
    ui.battle.stats.damage += amount; save.damageDealt += amount;
  }
  const [x, y] = ownerKey === 'enemy' ? ANCHOR.enemyBoard : ANCHOR.playerBoard;
  addFloater(`-${amount}`, 'damage', x + rng() * 16 - 8, y + rng() * 4 - 2);
  sfx.hurt();
}

function sweepDeaths() {
  const b = ui.battle;
  for (const key of ['player', 'enemy']) {
    const side = b[key];
    const dead = side.board.filter((m) => m.hp <= 0);
    for (const m of dead) {
      log('death', `${m.name} is snuffed out.`);
      sfx.death();
      side.grave++;
    }
    side.board = side.board.filter((m) => m.hp > 0);
  }
}

function freezeMinion(minion) {
  minion.frozen = true;
  minion.canAttack = false;
  log('system', `${minion.name} is Frozen solid.`);
  sfx.freeze();
}

function summonToken(sideKey, tokenId, count) {
  const side = ui.battle[sideKey];
  let made = 0;
  for (let i = 0; i < count && side.board.length < 5; i++) {
    side.board.push(makeMinion(CARD_BY_ID[tokenId]));
    made++;
  }
  if (made) {
    log('play', `${side.name} summons ${made} × ${CARD_BY_ID[tokenId].name}.`);
    if (sideKey === 'player') { save.minionsSummoned += made; ui.battle.stats.minions += made; }
    sfx.summon();
  }
  return made;
}

// Legal targets for an effect, as descriptors shared by UI and AI.
function effectTargets(sideKey, def) {
  const b = ui.battle;
  const foeKey = sideKey === 'player' ? 'enemy' : 'player';
  const minionTargets = (key) => b[key].board.map((m) => ({
    kind: 'minion', side: key, ref: m, uid: m.uid, hp: m.hp, atk: m.atk, kw: m.kw,
  }));
  switch (def.target) {
    case 'any': return [
      { kind: 'hero', side: foeKey, hp: b[foeKey].hp, atk: 0, kw: [] },
      { kind: 'hero', side: sideKey, hp: b[sideKey].hp, atk: 0, kw: [] },
      ...minionTargets(foeKey), ...minionTargets(sideKey),
    ];
    case 'enemyMinion': return minionTargets(foeKey);
    case 'friendlyMinion': return minionTargets(sideKey);
    default: return [];
  }
}
const TARGETED = ['any', 'enemyMinion', 'friendlyMinion'];

// Resolve a spell or Surge effect. `target` is a descriptor or null.
function resolveEffect(sideKey, def, target) {
  const b = ui.battle;
  const side = b[sideKey];
  const foeKey = sideKey === 'player' ? 'enemy' : 'player';
  const foe = b[foeKey];
  const hitTarget = (amount) => {
    if (!target) return;
    if (target.kind === 'hero') damageHero(target.side, amount, sideKey);
    else damageMinion(target.side, target.ref, amount, sideKey);
  };
  switch (def.fx) {
    case 'none': break;
    case 'damage': hitTarget(def.n); sfx.spell(); break;
    case 'damageTwice':
      hitTarget(def.n);
      if (target?.kind === 'minion' && target.ref.hp > 0) hitTarget(def.n);
      sfx.spell(); break;
    case 'damageAllEnemyMinions':
      for (const m of [...foe.board]) damageMinion(foeKey, m, def.n, sideKey);
      sfx.spell(); break;
    case 'damageAllEnemies':
      for (const m of [...foe.board]) damageMinion(foeKey, m, def.n, sideKey);
      damageHero(foeKey, def.n, sideKey); sfx.spell(); break;
    case 'freezeDamage': hitTarget(def.n); if (target?.ref?.hp > 0) freezeMinion(target.ref); break;
    case 'freezeAll': for (const m of foe.board) freezeMinion(m); break;
    case 'destroy':
      if (target?.ref && target.ref.hp <= (def.n2 || 4)) {
        target.ref.hp = 0; ui.lastHitUid = target.ref.uid;
        log('death', `${target.ref.name} withers away.`);
      } else if (target?.ref) log('system', `${target.ref.name} is too sturdy to wither.`);
      sfx.spell(); break;
    case 'draw': drawCards(sideKey, def.n); break;
    case 'drawFreeze':
      drawCards(sideKey, def.n);
      for (const m of foe.board) freezeMinion(m);
      break;
    case 'heal': healHero(sideKey, def.n); break;
    case 'armor': side.armor += def.n; log('system', `${side.name} gains ${def.n} Armor.`); sfx.armor(); break;
    case 'armorBuff':
      if (target?.ref) {
        target.ref.atk += def.n2; target.ref.hp += def.n2; target.ref.maxHp += def.n2;
        log('play', `${target.ref.name} grows +${def.n2}/+${def.n2}.`);
      }
      side.armor += def.n; sfx.armor(); break;
    case 'buff':
      if (target?.ref) { target.ref.atk += def.n; target.ref.hp += def.n2; target.ref.maxHp += def.n2; }
      break;
    case 'summon': summonToken(sideKey, def.guild === 'thorn' ? 'tok_spore' : 'tok_shade', def.n); break;
    case 'discount': side.discount += def.n; log('system', `${side.name}'s next card costs ${def.n} less.`); break;
    case 'discountDraw': drawCards(sideKey, 1); side.discount += def.n; break;
    case 'drawDiscount': drawCards(sideKey, def.n); side.discount += def.n2 || 2; break;
    case 'discountAll': side.discountAll += def.n; log('system', `${side.name}'s cards cost ${def.n} less this turn.`); break;
    case 'manaDraw': side.mana = Math.min(10, side.mana + def.n); drawCards(sideKey, 1); break;
    case 'damageDraw': hitTarget(def.n); drawCards(sideKey, 1); sfx.spell(); break;
    case 'feast': healHero(sideKey, def.n); drawCards(sideKey, 2); break;
    default: break;
  }
  sweepDeaths();
}

function canPlay(sideKey, handIndex) {
  const b = ui.battle; const side = b[sideKey];
  const card = side.hand[handIndex];
  if (!card || b.over || b.turn !== sideKey) return false;
  if (effCost(side, card.def) > side.mana) return false;
  if (card.def.type === 'minion' && side.board.length >= 5) return false;
  if (card.def.type === 'spell' && TARGETED.includes(card.def.target)
      && effectTargets(sideKey, card.def).length === 0) return false;
  if (card.def.fx === 'destroy' && !side.board.length && !b[sideKey === 'player' ? 'enemy' : 'player'].board.length) return false;
  return true;
}

// Play a hand card. Returns true when it resolved (target already chosen).
function playCard(sideKey, handIndex, target = null) {
  const b = ui.battle; const side = b[sideKey];
  const card = side.hand[handIndex];
  if (!card || !canPlay(sideKey, handIndex)) { sfx.error(); return false; }
  const def = card.def;
  side.mana -= effCost(side, def);
  side.discount = 0; // one-shot discount is spent by any card
  side.hand.splice(handIndex, 1);
  side.grave += def.type === 'spell' ? 1 : 0;
  if (sideKey === 'player' && !b.demo) {
    save.cardsPlayed++; b.stats.cardsPlayed++;
    if (def.type === 'spell') { save.spellsCast++; b.stats.spells++; }
  }
  if (def.type === 'minion') {
    const minion = makeMinion(def);
    side.board.push(minion);
    log('play', `${side.name} plays ${def.name} (${def.atk}/${def.hp}).`);
    if (sideKey === 'player' && !b.demo) { save.minionsSummoned++; b.stats.minions++; }
    sfx.summon();
    if (def.fx !== 'none') resolveEffect(sideKey, def, target);
  } else {
    log('play', `${side.name} casts ${def.name}.`);
    sfx.spell();
    resolveEffect(sideKey, def, target);
  }
  sweepDeaths();
  checkEnd();
  return true;
}

function legalAttackTargets(sideKey) {
  const foeKey = sideKey === 'player' ? 'enemy' : 'player';
  const foe = ui.battle[foeKey];
  const guards = foe.board.filter((m) => m.kw.includes('Guard'));
  const minions = (guards.length ? guards : foe.board).map((m) => ({
    kind: 'minion', side: foeKey, ref: m, uid: m.uid, hp: m.hp, atk: m.atk, kw: m.kw,
  }));
  return guards.length ? minions : [...minions, { kind: 'hero', side: foeKey, hp: foe.hp, atk: 0, kw: [] }];
}

function attack(sideKey, attackerUid, target) {
  const b = ui.battle; const side = b[sideKey];
  const foeKey = sideKey === 'player' ? 'enemy' : 'player';
  const attacker = side.board.find((m) => m.uid === attackerUid);
  if (!attacker || !attacker.canAttack || attacker.atk <= 0 || b.over) return false;
  const legal = legalAttackTargets(sideKey);
  const isLegal = legal.some((t) => t.kind === target.kind
    && (t.kind === 'hero' || t.uid === target.uid));
  if (!isLegal) {
    log('system', 'A ◆ Guard minion blocks the way!');
    sfx.error();
    return false;
  }
  attacker.canAttack = false;
  sfx.attack();
  if (target.kind === 'hero') {
    log('damage', `${attacker.name} strikes ${b[foeKey].name} for ${attacker.atk}.`);
    damageHero(foeKey, attacker.atk, sideKey);
    if (attacker.kw.includes('Drain')) healHero(sideKey, attacker.atk);
  } else {
    const defender = target.ref;
    log('damage', `${attacker.name} (${attacker.atk}/${attacker.hp}) attacks ${defender.name} (${defender.atk}/${defender.hp}).`);
    const atkDamage = attacker.atk;
    const defDamage = defender.atk;
    damageMinion(foeKey, defender, atkDamage, sideKey);
    damageMinion(sideKey, attacker, defDamage, foeKey);
    if (attacker.kw.includes('Venom') && atkDamage > 0 && defender.hp > 0 && !defender.wardUp) {
      defender.hp = 0; log('death', `☠ Venom finishes ${defender.name}.`);
    }
    if (defender.kw.includes('Venom') && defDamage > 0 && attacker.hp > 0 && !attacker.wardUp) {
      attacker.hp = 0; log('death', `☠ Venom finishes ${attacker.name}.`);
    }
    if (attacker.kw.includes('Drain') && atkDamage > 0) healHero(sideKey, atkDamage);
  }
  sweepDeaths();
  checkEnd();
  return true;
}

function useHeroPower(sideKey, target = null) {
  const b = ui.battle; const side = b[sideKey];
  const guild = GUILDS[side.guild];
  if (b.over || b.turn !== sideKey || side.powerUsed || side.mana < guild.powerCost) {
    sfx.error(); return false;
  }
  const foeKey = sideKey === 'player' ? 'enemy' : 'player';
  side.mana -= guild.powerCost;
  side.powerUsed = true;
  if (sideKey === 'player' && !b.demo) save.heroPowers++;
  log('play', `${side.name} uses ${guild.powerName}.`);
  sfx.heroPower();
  switch (guild.powerKind) {
    case 'damage':
      if (target?.kind === 'hero') damageHero(target.side, 2, sideKey);
      else if (target?.ref) damageMinion(target.side, target.ref, 2, sideKey);
      break;
    case 'tide': {
      drawCards(sideKey, 1);
      const strongest = [...b[foeKey].board].sort((a, c) => c.atk - a.atk)[0];
      if (strongest) freezeMinion(strongest);
      break;
    }
    case 'thorn': {
      side.armor += 3; sfx.armor();
      const ally = [...side.board].sort((a, c) => (c.atk + c.hp) - (a.atk + a.hp))[0];
      if (ally) { ally.atk += 1; ally.hp += 1; ally.maxHp += 1; log('play', `${ally.name} grows +1/+1.`); }
      break;
    }
    case 'discount': side.discount += 2; break;
    default: break;
  }
  sweepDeaths();
  checkEnd();
  return true;
}

function beginTurn(sideKey) {
  const b = ui.battle; const side = b[sideKey];
  b.turn = sideKey;
  side.turnsTaken++;
  side.maxMana = Math.min(10, side.turnsTaken);
  side.mana = side.maxMana;
  side.powerUsed = false;
  side.discount = 0;
  side.discountAll = 0;
  for (const m of side.board) {
    m.fresh = false;
    m.canAttack = !m.frozen && m.atk > 0;
  }
  for (const c of side.hand) c.fresh = false;
  if (side.turnsTaken > 1 || sideKey === 'enemy') drawCards(sideKey, 1);
  if (sideKey === 'player') {
    b.round = side.turnsTaken;
    b.stats.turns = side.turnsTaken;
    b.prompt = '';
    sfx.turn();
    announce(`Your turn. ${side.mana} mana.`);
  }
}

function endTurn(sideKey) {
  const b = ui.battle;
  if (b.over || b.turn !== sideKey) return;
  // Frozen minions thaw at the end of their owner's turn.
  for (const m of b[sideKey].board) m.frozen = false;
  ui.selected = null;
  const next = sideKey === 'player' ? 'enemy' : 'player';
  log('system', sideKey === 'player' ? '— Rival turn —' : '— Your turn —');
  beginTurn(next);
  render();
  if (!b.over && next === 'enemy' && !b.demo) runAiTurn('enemy', ui.battleToken);
}

function checkEnd() {
  const b = ui.battle;
  if (!b || b.over) return;
  if (b.enemy.hp <= 0 || b.player.hp <= 0) {
    b.over = true;
    const won = b.enemy.hp <= 0 && b.player.hp > 0;
    setTimeout(() => finishBattle(won), save.animations ? 900 : 60);
    render();
  }
}

function finishBattle(won) {
  const b = ui.battle;
  if (!b || ui.screen !== 'battle') return;
  const result = {
    won, demo: b.demo, ladderIndex: b.ladderIndex,
    coins: 0, unlockedCard: null, newAchievements: [],
    foeName: b.enemy.name, foeGuild: b.enemy.guild,
    stats: { ...b.stats, playerHp: Math.max(0, b.player.hp), enemyHp: Math.max(0, b.enemy.hp) },
  };
  if (!b.demo) {
    if (won) {
      save.wins++;
      if (b.player.hp >= b.player.maxHp) save.perfectWins++;
      if (b.player.hp <= 5) save.comebackWins++;
      result.coins = b.ladderIndex != null ? LADDER[b.ladderIndex].coins : 40 + save.difficulty * 25;
      if (b.ladderIndex != null && b.ladderIndex >= save.ladderCleared) {
        save.ladderCleared = Math.min(LADDER.length, b.ladderIndex + 1);
        const rewardId = LADDER[b.ladderIndex].rewardCard;
        if (!save.unlocked.includes(rewardId)) {
          save.unlocked.push(rewardId);
          result.unlockedCard = CARD_BY_ID[rewardId];
        }
      }
    } else {
      save.losses++;
      result.coins = 15; // consolation coins keep the market kind
    }
    save.coins += result.coins;
    result.newAchievements = claimNewAchievements(save, unlockedSet().size);
    persist();
  }
  ui.result = result;
  ui.screen = won ? 'victory' : 'defeat';
  ui.selected = null;
  if (won) { sfx.victory(); if (result.unlockedCard) setTimeout(() => sfx.unlock(), 500); }
  else sfx.defeat();
  announce(won ? 'Victory!' : 'Defeat.');
  render();
}

function concede() {
  const b = ui.battle;
  if (!b || b.over) return;
  b.over = true;
  log('system', 'You lower your lantern and concede.');
  finishBattle(false);
}

// ---------------------------------------------------------------- AI driver
function aiView(sideKey) {
  const b = ui.battle;
  const foeKey = sideKey === 'player' ? 'enemy' : 'player';
  const side = b[sideKey]; const foe = b[foeKey];
  return {
    mana: side.mana, handSize: side.hand.length,
    myBoard: side.board, foeBoard: foe.board,
    foeHp: foe.hp, foeArmor: foe.armor, myHp: side.hp,
    powerUsed: side.powerUsed,
    myReadyDamage: side.board.filter((m) => m.canAttack).reduce((s, m) => s + m.atk, 0),
  };
}

// One full AI turn, paced so a human can follow every play. The token check
// after each await abandons the loop if the player left the duel.
async function runAiTurn(sideKey, token) {
  const b = ui.battle;
  const side = b[sideKey];
  const foeKey = sideKey === 'player' ? 'enemy' : 'player';
  b.busy = true;
  b.prompt = `${side.name} is ${thinkingLine(side.guild, rng)}`;
  render();
  await sleep(750);
  const alive = () => ui.battleToken === token && ui.battle === b && !b.over;

  // Hero power first for discount/draw guilds, later for the rest.
  const powerFirst = side.guild === 'star' || side.guild === 'tide';
  const tryPower = async () => {
    if (!alive() || side.powerUsed) return;
    if (!wantsHeroPower(side.guild, aiView(sideKey), b.skill, rng)) return;
    let target = null;
    if (GUILDS[side.guild].powerKind === 'damage') {
      const fake = { fx: 'damage', n: 2, target: 'any' };
      target = chooseEffectTarget(fake, effectTargets(sideKey, fake), aiView(sideKey), side.guild, b.skill, rng);
    }
    if (useHeroPower(sideKey, target)) { render(); await sleep(650); }
  };
  if (powerFirst) await tryPower();

  // Play cards: always take the best-scoring affordable play, re-scoring
  // after each one because the board (and discounts) keep changing.
  for (let guard = 0; guard < 12 && alive(); guard++) {
    let best = null;
    side.hand.forEach((card, index) => {
      if (!canPlay(sideKey, index)) return;
      const score = scoreCardPlay(card.def, aiView(sideKey), side.guild, b.skill, rng);
      if (!best || score > best.score) best = { index, score, def: card.def };
    });
    if (!best || best.score < 0.9) break;
    let target = null;
    if (TARGETED.includes(best.def.target)) {
      target = chooseEffectTarget(best.def, effectTargets(sideKey, best.def), aiView(sideKey), side.guild, b.skill, rng);
      if (!target && best.def.type === 'spell') break;
    }
    if (!playCard(sideKey, best.index, target)) break;
    render();
    await sleep(720);
  }

  if (!powerFirst) await tryPower();

  // Attacks: each ready minion picks its fight with fresh board knowledge.
  for (const minion of [...side.board]) {
    if (!alive()) break;
    if (!side.board.includes(minion) || !minion.canAttack || minion.atk <= 0) continue;
    const target = chooseAttack(minion, legalAttackTargets(sideKey), aiView(sideKey), side.guild, b.skill, rng);
    if (!target) continue;
    attack(sideKey, minion.uid, target);
    render();
    await sleep(680);
  }

  b.busy = false;
  b.prompt = '';
  if (alive() && b.turn === sideKey) endTurn(sideKey);
  else render();
}

// Demo mode: both heroes are AI-driven (a watchable exhibition duel, and a
// handy full-rules smoke test). Capped so it always terminates.
async function runDemoLoop(token) {
  const b = ui.battle;
  for (let round = 0; round < 40 && ui.battleToken === token && !b.over; round++) {
    await runAiTurn(b.turn, token);
    await sleep(500);
  }
  if (!b.over && ui.battleToken === token) {
    b.over = true;
    finishBattle(b.player.hp >= b.enemy.hp);
  }
}

// ---------------------------------------------------------------- rendering
function render() {
  let html = '';
  if (ui.screen === 'title') html = titleHtml();
  else if (ui.screen === 'battle') html = battleHtml();
  else if (ui.screen === 'victory' || ui.screen === 'defeat') html = endHtml();
  html += modalHtml();
  html += '<div class="floater-layer" id="floaters">' + floatersHtml(ui.floaters) + '</div>';
  app.innerHTML = html;
}

function signatureCard(guildId) {
  const cards = guildCards(guildId);
  return cards.find((c) => c.rarity === 'legend') || cards[cards.length - 1];
}

function titleHtml() {
  const unlocked = unlockedSet();
  const nextIdx = Math.min(save.ladderCleared, LADDER.length - 1);
  const foe = LADDER[nextIdx];
  const clearedAll = save.ladderCleared >= LADDER.length;
  const guildCardsHtml = ['ember', 'tide', 'thorn', 'star'].map((gid) => {
    const g = GUILDS[gid];
    const sig = signatureCard(gid);
    const chosen = save.guild === gid;
    return `<button type="button" class="guild-card ${chosen ? 'chosen' : ''}"
        style="--gc:${g.color};--gd:${g.deep};--glow:${g.glow}" data-act="guild" data-id="${gid}"
        aria-pressed="${chosen}" aria-label="Play ${esc(g.name)}: ${esc(g.style)}">
      ${chosen ? '<span class="chosen-tag">YOUR GUILD</span>' : ''}
      <div class="guild-glyph">${g.glyph}</div>
      <div class="guild-name">${esc(g.name)}</div>
      <div class="guild-hero">${esc(g.hero)} · 30-card deck</div>
      <span class="guild-style">${esc(g.style)}</span>
      <p class="guild-tag">${esc(g.tagline)}</p>
      <div class="guild-power"><b>${g.glyph} ${esc(g.powerName)} (${g.powerCost})</b> — ${esc(g.powerText)}</div>
      <div class="guild-sig">Signature: <b>${esc(sig.name)}</b> · ${sig.cost} mana${sig.type === 'minion' ? ` · ${sig.atk}/${sig.hp}` : ' · spell'} · ${sig.rarity}</div>
    </button>`;
  }).join('');
  const dots = LADDER.map((l, i) => {
    const cls = i < save.ladderCleared ? 'done' : i === nextIdx && !clearedAll ? 'next' : '';
    const mark = i < save.ladderCleared ? '🏮' : String(i + 1);
    return `<i class="${cls}" title="${esc(l.title)} — ${esc(l.name)}">${mark}</i>`;
  }).join('');
  const diffSeg = DIFFICULTIES.map((d) =>
    `<button type="button" class="${save.difficulty === d.id ? 'on' : ''}" data-act="difficulty" data-id="${d.id}"
      title="${esc(d.blurb)}">${esc(d.name)}</button>`).join('');
  return `<div class="title-wrap">
    <header class="title-head">
      <div>
        <h1 class="game-title">🏮 Lanternfall Duel</h1>
        <p class="game-subtitle">Night Market Card Battle — <b>4 guilds · ${COLLECTIBLE.length} cards · 8-stall ladder</b> · out-duel the market before dawn</p>
      </div>
      <div class="title-stats">
        ${statTile('Wins', save.wins, '🏆')}
        ${statTile('Coins', save.coins, '🪙')}
        ${statTile('Cards', `${unlocked.size}/${COLLECTIBLE.length}`, '🃏')}
        ${statTile('Ladder', `${save.ladderCleared}/8`, '🏮')}
      </div>
    </header>
    <section class="guild-row" aria-label="Choose your guild">${guildCardsHtml}</section>
    <section class="title-bottom">
      <div class="panel title-panel">
        <h3>🏮 Night Market Ladder</h3>
        <div class="ladder-dots">${dots}</div>
        <div class="next-foe">${clearedAll
          ? '<b>The market is yours.</b> Replay the Lantern Keeper any time, or chase achievements.'
          : `Next stall: <b>${esc(foe.name)}</b> (${esc(foe.title)})<br>
             <span style="color:var(--ink-dim)">“${esc(foe.intro)}” Win to unlock <b style="color:var(--gold)">${esc(CARD_BY_ID[foe.rewardCard].name)}</b> + ${foe.coins} coins.</span>`}
        </div>
        ${progressBar(unlocked.size, COLLECTIBLE.length, 'Collection')}
      </div>
      <div class="panel title-panel start-col">
        <div class="seg" role="group" aria-label="Difficulty">${diffSeg}</div>
        <button type="button" class="btn primary" data-act="start-ladder">⚔ Start Ladder Duel</button>
        <button type="button" class="btn" data-act="start-quick">🎲 Quick Duel vs random guild</button>
        <div class="btn-row">
          <button type="button" class="btn small" data-act="open" data-id="collection">🃏 Collection</button>
          <button type="button" class="btn small" data-act="open" data-id="achievements">🏅 Achievements</button>
          <button type="button" class="btn small" data-act="open" data-id="help">❓ How to Play</button>
          <button type="button" class="btn small" data-act="demo">👀 Watch Demo</button>
          <button type="button" class="btn small" data-act="open" data-id="settings">⚙ Settings</button>
        </div>
        <div class="keys-hint"><kbd>1</kbd>–<kbd>9</kbd> play card · <kbd>Space</kbd> end turn · <kbd>H</kbd> hero power · <kbd>Esc</kbd> pause</div>
      </div>
      <div class="panel title-panel">
        <h3>✦ How a duel works</h3>
        ${howToPlayHtml()}
      </div>
    </section>
  </div>`;
}

function battleHtml() {
  const b = ui.battle;
  const p = b.player; const e = b.enemy;
  const myTurn = b.turn === 'player' && !b.over && !b.busy && !b.demo;
  const sel = ui.selected;
  // What is currently targetable, given the selection?
  let targetableMinions = new Set();
  let targetableHeroes = new Set();
  if (myTurn && sel?.kind === 'hand') {
    const card = p.hand[sel.index];
    if (card) for (const t of effectTargets('player', card.def)) {
      if (t.kind === 'minion') targetableMinions.add(t.uid); else targetableHeroes.add(t.side);
    }
  } else if (myTurn && sel?.kind === 'power') {
    const fake = { fx: 'damage', target: 'any' };
    for (const t of effectTargets('player', fake)) {
      if (t.kind === 'minion') targetableMinions.add(t.uid); else targetableHeroes.add(t.side);
    }
  } else if (myTurn && sel?.kind === 'minion') {
    for (const t of legalAttackTargets('player')) {
      if (t.kind === 'minion') targetableMinions.add(t.uid); else targetableHeroes.add(t.side);
    }
  }
  const boardRow = (side, sideKey, label) => {
    const minions = side.board.map((m, i) => minionHtml(m, {
      side: sideKey, index: i,
      ready: sideKey === 'player' && myTurn && m.canAttack && m.atk > 0,
      selected: sel?.kind === 'minion' && sel.uid === m.uid,
      targetable: targetableMinions.has(m.uid),
      hit: ui.lastHitUid === m.uid, fresh: m.fresh,
    })).join('');
    const empties = Array.from({ length: Math.max(0, 5 - side.board.length) },
      () => emptySlotHtml('·')).join('');
    return `<div class="board-row ${sideKey === 'enemy' ? 'foe' : ''}">
      <span class="board-label">${label}</span>${minions}${empties}</div>`;
  };
  const handCls = p.hand.length > 8 ? 'hand crowded' : p.hand.length > 6 ? 'hand many' : 'hand';
  const handHtml = p.hand.map((card, i) => handCardHtml(card.def, {
    index: i, hotkey: i < 9 ? i + 1 : '',
    playable: myTurn && canPlay('player', i),
    selected: sel?.kind === 'hand' && sel.index === i,
    costOverride: effCost(p, card.def), fresh: card.fresh,
  })).join('') || '<div class="prompt-line">Your hand is empty — hero power and minions must carry you.</div>';
  const guild = GUILDS[p.guild];
  const powerDisabled = !myTurn || p.powerUsed || p.mana < guild.powerCost;
  const prompt = b.over ? 'The duel is decided…'
    : b.demo ? '👀 Demo duel — AI vs AI. Press Esc to leave.'
    : b.prompt ? `💭 ${esc(b.prompt)}`
    : sel?.kind === 'hand' ? `Choose a target for <b>${esc(p.hand[sel.index]?.def.name || '')}</b> — or click the card again to cancel.`
    : sel?.kind === 'minion' ? 'Choose who to attack. ◆ Guard minions must be attacked first.'
    : sel?.kind === 'power' ? `Choose a target for <b>${esc(guild.powerName)}</b> (2 damage).`
    : myTurn ? 'Your move: play a glowing card, attack with a green-ringed minion, or end the turn.'
    : 'Rival is thinking…';
  return `<div class="battle">
    <div class="table">
      <div class="hero-bar">
        ${heroHtml(e, { sideKey: 'enemy', name: e.name, subtitle: b.foeSubtitle, targetable: targetableHeroes.has('enemy') })}
        ${cardBackHtml(e.guild, e.hand.length)}
        <div class="pile-counts">
          <span class="pile">Deck<b>${e.deck.length}</b></span>
          <span class="pile">Grave<b>${e.grave}</b></span>
          <span class="pile">Mana<b>${e.mana}/${e.maxMana}</b></span>
        </div>
      </div>
      ${boardRow(e, 'enemy', 'Rival board')}
      <div class="mid-strip">
        <span class="turn-banner">${b.demo ? '👀 Demo' : b.turn === 'player' ? '☀ Your turn' : '☾ Rival turn'} · Round ${b.round}</span>
        <span class="prompt-line">${prompt}</span>
        <span class="mana-box"><span class="mana-num">◆ ${p.mana}/${p.maxMana}</span>${manaPips(p.mana, p.maxMana)}</span>
      </div>
      ${boardRow(p, 'player', 'Your board')}
      <div class="hero-bar">
        ${heroHtml(p, { sideKey: 'player', name: b.demo ? p.name : 'You · ' + guild.hero, subtitle: guild.name, targetable: targetableHeroes.has('player') })}
        <div class="pile-counts">
          <span class="pile">Deck<b>${p.deck.length}</b></span>
          <span class="pile">Grave<b>${p.grave}</b></span>
          ${p.discount || p.discountAll ? `<span class="pile">Discount<b>-${p.discount + p.discountAll}</b></span>` : ''}
        </div>
      </div>
      <div class="${handCls}" aria-label="Your hand">${handHtml}</div>
    </div>
    <aside class="side-col">
      ${logHtml(b.log)}
      <button type="button" class="power-btn ${sel?.kind === 'power' ? 'armed' : ''}"
          style="--gc:${guild.color};--gd:${guild.deep};--glow:${guild.glow}"
          data-act="power" ${powerDisabled ? 'disabled' : ''}
          aria-label="Hero power ${esc(guild.powerName)}: ${esc(guild.powerText)}">
        <span class="power-head"><span>${guild.glyph} ${esc(guild.powerName)}</span>
        <span class="power-cost">${guild.powerCost}</span></span>
        <span class="power-text">${esc(guild.powerText)}${p.powerUsed ? ' (used this turn)' : ' · once per turn · H'}</span>
      </button>
      <button type="button" class="btn primary end-turn" data-act="end-turn" ${myTurn ? '' : 'disabled'}>
        ${b.turn === 'player' ? 'End Turn ⏭' : 'Rival Turn…'}</button>
      <div class="side-row">
        <button type="button" class="btn small" data-act="open" data-id="pause">⏸ Pause</button>
        <button type="button" class="btn small" data-act="mute">${save.muted ? '🔇 Unmute' : '🔊 Mute'}</button>
      </div>
    </aside>
  </div>`;
}

function endHtml() {
  const r = ui.result;
  const unlocked = unlockedSet();
  const foe = r.ladderIndex != null ? LADDER[r.ladderIndex] : null;
  const achieveHtml = r.newAchievements.length
    ? `<div class="reward-box"><h4>🏅 Achievement${r.newAchievements.length > 1 ? 's' : ''} unlocked</h4>
        <div class="achieve-list">${r.newAchievements.map((a) =>
          `<div class="achieve-item"><span class="glyph">${a.glyph}</span>
            <span><b>${esc(a.name)}</b><span>${esc(a.blurb)}</span></span></div>`).join('')}</div></div>`
    : '';
  const rewardHtml = r.won ? `
      <div class="reward-box"><h4>🪙 Coins won</h4>
        <div class="coin-pile">🪙✨🪙</div><div class="coin-amount">+${r.coins}</div>
        <div style="color:var(--ink-dim);font-size:13px">Purse: ${save.coins} coins</div></div>
      ${r.unlockedCard ? `<div class="reward-box"><h4>✦ New card unlocked</h4>
        ${handCardHtml(r.unlockedCard, { act: 'noop', playable: true })}</div>` : ''}
      ${achieveHtml}`
    : `
      <div class="reward-box"><h4>🪙 Consolation</h4>
        <div class="coin-pile">🪙</div><div class="coin-amount">+${r.coins}</div>
        <div style="color:var(--ink-dim);font-size:13px">The market respects a good fight.</div></div>
      ${achieveHtml}
      <div class="reward-box"><h4>📈 Still to earn</h4>
        <div class="achieve-list">
          <div class="achieve-item"><span class="glyph">🏮</span>
            <span><b>${foe ? esc(CARD_BY_ID[foe.rewardCard].name) : 'Ladder reward'}</b>
            <span>Beat ${esc(r.foeName)} to unlock this card${foe ? ` + ${foe.coins} coins` : ''}.</span></span></div>
          <div class="achieve-item"><span class="glyph">🥟</span>
            <span><b>Market Regular</b><span>${Math.min(save.wins, 5)}/5 wins toward the achievement.</span></span></div>
        </div></div>`;
  return `<div class="overlay"><div class="panel sheet" role="dialog" aria-label="${r.won ? 'Victory' : 'Defeat'}">
    <h2 class="end-title ${r.won ? 'victory' : 'defeat'}">${r.won ? '🏮 VICTORY' : '☾ DEFEAT'}</h2>
    <p class="end-quote">${foe ? `“${esc(r.won ? foe.defeatLine : foe.taunt)}” — ${esc(foe.name)}`
      : r.won ? `“The lanterns bow to you tonight.” — ${esc(r.foeName)}`
      : `“Come back when the lanterns forgive you.” — ${esc(r.foeName)}`}</p>
    <p class="end-sub">${r.demo ? 'The demo duel ends. Pick a guild and light your own lantern.'
      : r.won ? `You out-dueled <b>${esc(r.foeName)}</b> with ${r.stats.playerHp} Health to spare in ${r.stats.turns} turns.`
      : `<b>${esc(r.foeName)}</b> keeps the stall tonight. Adjust your guild, watch their Guard and burn, and run it back.`}</p>
    <div class="reward-row">${rewardHtml}</div>
    <div class="stats-row">
      ${statTile('Turns', r.stats.turns, '⏳')}
      ${statTile('Cards played', r.stats.cardsPlayed, '🃏')}
      ${statTile('Damage dealt', r.stats.damage, '✸')}
      ${statTile('Minions', r.stats.minions, '♟')}
      ${statTile('Spells', r.stats.spells, '✦')}
      ${statTile('Record', `${save.wins}W–${save.losses}L`, '🏆')}
    </div>
    <div class="progress-stack">
      ${progressBar(unlocked.size, COLLECTIBLE.length, 'Collection')}
      ${progressBar(save.ladderCleared, LADDER.length, 'Ladder stalls cleared')}
    </div>
    <p style="color:var(--ink-dim);font-size:13.5px;margin:12px 0 0">
      ${r.won ? 'Tip: unlocked cards join your deck automatically — two copies of every guild card you own.'
        : 'Tip: ◆ Guard walls, ◎ Ward and Freeze stall rush decks; burn spells finish heroes through armor-free turns.'}
    </p>
    <div class="end-actions">
      ${r.won && !r.demo && save.ladderCleared < LADDER.length
        ? '<button type="button" class="btn primary" data-act="start-ladder">⚔ Next Stall</button>' : ''}
      ${!r.won && !r.demo ? '<button type="button" class="btn primary" data-act="rematch">↻ Rematch</button>' : ''}
      <button type="button" class="btn" data-act="start-quick">🎲 Quick Duel</button>
      <button type="button" class="btn" data-act="open" data-id="collection">🃏 Collection</button>
      <button type="button" class="btn" data-act="open" data-id="achievements">🏅 Achievements</button>
      <button type="button" class="btn" data-act="to-title">🏮 Title Screen</button>
    </div>
  </div></div>`;
}

function modalHtml() {
  if (!ui.modal) return '';
  const close = '<button type="button" class="btn small" data-act="close-modal">✕ Close</button>';
  if (ui.modal === 'collection') {
    const unlocked = unlockedSet();
    const filters = ['all', 'ember', 'tide', 'thorn', 'star', 'neutral'];
    const cards = COLLECTIBLE
      .filter((c) => ui.collectionFilter === 'all' || c.guild === ui.collectionFilter)
      .sort((a, b) => a.guild.localeCompare(b.guild) || a.cost - b.cost)
      .map((c) => handCardHtml(c, { act: 'noop', locked: !unlocked.has(c.id), playable: unlocked.has(c.id) }))
      .join('');
    return `<div class="overlay"><div class="panel sheet" role="dialog" aria-label="Card collection">
      <div class="modal-head"><div><h2>🃏 Collection</h2>
        <div class="sub">${unlocked.size} of ${COLLECTIBLE.length} cards unlocked · clear ladder stalls to reveal the rest · your deck uses 2 copies of each unlocked guild card plus market hires</div></div>${close}</div>
      <div class="filter-row">${filters.map((f) =>
        `<button type="button" class="btn small" data-act="collection-filter" data-id="${f}"
          style="${ui.collectionFilter === f ? 'border-color:var(--gold);color:var(--gold)' : ''}">
          ${f === 'all' ? 'All guilds' : `${GUILDS[f].glyph} ${GUILDS[f].name}`}</button>`).join('')}</div>
      <div class="collection-grid">${cards}</div>
    </div></div>`;
  }
  if (ui.modal === 'achievements') {
    const rows = achievementProgress(save, unlockedSet().size).map((a) => `
      <div class="achieve-item ${a.done ? '' : 'locked'}"><span class="glyph">${a.glyph}</span>
        <span style="flex:1"><b>${esc(a.name)} ${a.done ? '✓' : ''}</b><span>${esc(a.blurb)}</span>
        ${progressBar(a.value, a.goal, a.name)}</span></div>`).join('');
    return `<div class="overlay"><div class="panel sheet" role="dialog" aria-label="Achievements">
      <div class="modal-head"><div><h2>🏅 Achievements</h2>
        <div class="sub">${save.achievements.length} earned · record ${save.wins}W–${save.losses}L · ${save.coins} coins</div></div>${close}</div>
      <div class="achieve-grid">${rows}</div>
    </div></div>`;
  }
  if (ui.modal === 'help') {
    const kwRows = Object.entries(KEYWORDS).map(([name, def]) =>
      `<div class="achieve-item"><span class="glyph" style="color:${def.color}">${def.shape}</span>
        <span><b>${name}</b><span>${esc(def.blurb)}</span></span></div>`).join('');
    return `<div class="overlay"><div class="panel sheet" role="dialog" aria-label="How to play">
      <div class="modal-head"><div><h2>❓ How to Play</h2>
        <div class="sub">Drop the rival hero from 30 to 0 Health. Mana grows each round; hands refill one card per turn.</div></div>${close}</div>
      ${howToPlayHtml()}
      <h3 style="text-align:left;color:var(--gold)">Keywords (shape + colour + word)</h3>
      <div class="achieve-grid">${kwRows}</div>
      <p style="color:var(--ink-dim);text-align:left">Guilds: ♨ Ember burns face · ≈ Tide draws and freezes ·
      ❧ Thorn armours and poisons · ★ Star discounts combo turns. Difficulty changes AI brains and rival Health;
      ladder stalls unlock named cards. Progress saves automatically on this device.</p>
    </div></div>`;
  }
  if (ui.modal === 'settings' || ui.modal === 'pause') {
    const inBattle = ui.screen === 'battle' && ui.battle && !ui.battle.over;
    return `<div class="overlay"><div class="panel sheet" style="width:min(560px,96vw)" role="dialog" aria-label="Settings">
      <div class="modal-head"><div><h2>${ui.modal === 'pause' ? '⏸ Paused' : '⚙ Settings'}</h2>
        <div class="sub">Sound is synthesized live — no audio files.</div></div>${close}</div>
      <div class="settings-grid">
        <label>🔊 Volume <input type="range" id="volume" min="0" max="100" value="${Math.round(save.volume * 100)}"></label>
        <label>🔇 Mute <button type="button" class="toggle ${save.muted ? 'on' : ''}" data-act="mute" aria-pressed="${save.muted}"></button></label>
        <label>✨ Animations <button type="button" class="toggle ${save.animations ? 'on' : ''}" data-act="toggle-anim" aria-pressed="${save.animations}"></button></label>
      </div>
      <div class="end-actions">
        ${inBattle ? '<button type="button" class="btn primary" data-act="close-modal">▶ Resume Duel</button>' : ''}
        ${inBattle && !ui.battle.demo ? '<button type="button" class="btn" data-act="concede">🏳 Concede</button>' : ''}
        <button type="button" class="btn" data-act="to-title">🏮 Title Screen</button>
      </div>
      <p class="keys-hint"><kbd>1</kbd>–<kbd>9</kbd> play card · <kbd>Space</kbd> end turn · <kbd>H</kbd> hero power · <kbd>Esc</kbd> pause / cancel</p>
    </div></div>`;
  }
  return '';
}

// ---------------------------------------------------------------- input
function playerCanAct() {
  const b = ui.battle;
  return ui.screen === 'battle' && b && !b.over && !b.busy && !b.demo
    && b.turn === 'player' && !ui.modal;
}

// A click on a hero/minion either completes a pending targeted play or
// selects one of the player's ready minions as the attacker.
function handleTargetClick(kind, sideKey, index) {
  if (!playerCanAct()) return;
  const b = ui.battle;
  const sel = ui.selected;
  const clickedMinion = kind === 'minion' ? b[sideKey].board[index] : null;
  const descriptor = kind === 'hero'
    ? { kind: 'hero', side: sideKey, hp: b[sideKey].hp, atk: 0, kw: [] }
    : clickedMinion && { kind: 'minion', side: sideKey, ref: clickedMinion, uid: clickedMinion.uid, hp: clickedMinion.hp, atk: clickedMinion.atk, kw: clickedMinion.kw };
  if (!descriptor) return;

  if (sel?.kind === 'hand') {
    const card = b.player.hand[sel.index];
    const legal = card && effectTargets('player', card.def)
      .some((t) => t.kind === descriptor.kind && (t.kind === 'hero' ? t.side === descriptor.side : t.uid === descriptor.uid));
    if (legal && playCard('player', sel.index, descriptor)) ui.selected = null;
    else { sfx.error(); }
    render(); return;
  }
  if (sel?.kind === 'power') {
    if (useHeroPower('player', descriptor)) ui.selected = null;
    render(); return;
  }
  if (sel?.kind === 'minion') {
    if (sideKey === 'player' && clickedMinion?.uid === sel.uid) { ui.selected = null; render(); return; }
    if (sideKey === 'enemy' && attack('player', sel.uid, descriptor)) ui.selected = null;
    render(); return;
  }
  if (sideKey === 'player' && clickedMinion) {
    if (clickedMinion.canAttack && clickedMinion.atk > 0) {
      ui.selected = { kind: 'minion', uid: clickedMinion.uid };
      sfx.click();
    } else {
      b.prompt = clickedMinion.frozen
        ? `❄ ${clickedMinion.name} is Frozen and misses this turn.`
        : `${clickedMinion.name} cannot attack yet — minions wait a turn unless they have » Swift.`;
      sfx.error();
    }
    render();
  }
}

function handleHandClick(index) {
  if (!playerCanAct()) return;
  const b = ui.battle;
  const card = b.player.hand[index];
  if (!card) return;
  if (ui.selected?.kind === 'hand' && ui.selected.index === index) {
    ui.selected = null; render(); return;
  }
  if (!canPlay('player', index)) {
    b.prompt = effCost(b.player, card.def) > b.player.mana
      ? `${card.def.name} costs ${effCost(b.player, card.def)} mana — you have ${b.player.mana}.`
      : card.def.type === 'minion' && b.player.board.length >= 5
        ? 'Your board is full (5 minions). Trade some away first.'
        : `${card.def.name} has no legal target right now.`;
    sfx.error(); render(); return;
  }
  const needsTarget = TARGETED.includes(card.def.target)
    && effectTargets('player', card.def).length > 0;
  if (needsTarget) {
    ui.selected = { kind: 'hand', index };
    sfx.click(); render();
  } else if (playCard('player', index, null)) {
    ui.selected = null; render();
  }
}

function handlePowerClick() {
  if (!playerCanAct()) return;
  const guild = GUILDS[ui.battle.player.guild];
  if (guild.powerKind === 'damage') {
    ui.selected = ui.selected?.kind === 'power' ? null : { kind: 'power' };
    sfx.click(); render();
  } else if (useHeroPower('player', null)) {
    ui.selected = null; render();
  }
}

app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-act]');
  startAmbience(); // first gesture unlocks WebAudio
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  switch (act) {
    case 'guild': save.guild = id; persist(); sfx.click(); render(); break;
    case 'difficulty': save.difficulty = Number(id); persist(); sfx.click(); render(); break;
    case 'start-ladder': ui.modal = null; sfx.play(); startLadderDuel(); break;
    case 'start-quick': ui.modal = null; sfx.play(); startQuickDuel(); break;
    case 'demo':
      ui.modal = null;
      startBattle({ foeGuild: pick(['ember', 'tide', 'thorn', 'star']),
        foeName: 'Demo Rival', foeSubtitle: 'Exhibition duel', foeHp: 30, skill: 1, demo: true });
      break;
    case 'rematch': {
      const idx = ui.result?.ladderIndex;
      ui.modal = null;
      if (idx != null) startLadderDuel(); else startQuickDuel();
      break;
    }
    case 'to-title':
      ui.battleToken++; ui.battle = null; ui.result = null;
      ui.screen = 'title'; ui.modal = null; ui.selected = null;
      sfx.click(); render(); break;
    case 'open': ui.modal = id; sfx.click(); render(); break;
    case 'close-modal': ui.modal = null; sfx.click(); render(); break;
    case 'collection-filter': ui.collectionFilter = id; sfx.click(); render(); break;
    case 'hand': handleHandClick(Number(el.dataset.i)); break;
    case 'minion': handleTargetClick('minion', el.dataset.side, Number(el.dataset.i)); break;
    case 'hero': handleTargetClick('hero', el.dataset.side, 0); break;
    case 'power': handlePowerClick(); break;
    case 'end-turn': if (playerCanAct()) { sfx.click(); endTurn('player'); } break;
    case 'concede': ui.modal = null; concede(); break;
    case 'mute':
      save.muted = !save.muted;
      setAudioSettings({ muted: save.muted, volume: save.volume });
      persist(); render(); break;
    case 'toggle-anim':
      save.animations = !save.animations;
      document.body.classList.toggle('no-anim', !save.animations);
      persist(); render(); break;
    case 'noop': break;
    default: break;
  }
});

app.addEventListener('input', (event) => {
  if (event.target.id === 'volume') {
    save.volume = Number(event.target.value) / 100;
    setAudioSettings({ volume: save.volume, muted: save.muted });
    persist();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (ui.modal) { ui.modal = null; render(); }
    else if (ui.selected) { ui.selected = null; render(); }
    else if (ui.screen === 'battle') { ui.modal = 'pause'; render(); }
    return;
  }
  if (ui.modal) return;
  if (ui.screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault(); startAmbience(); startLadderDuel(); return;
  }
  if (!playerCanAct()) return;
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault(); endTurn('player');
  } else if (event.key >= '1' && event.key <= '9') {
    handleHandClick(Number(event.key) - 1);
  } else if (event.key.toLowerCase() === 'h') {
    handlePowerClick();
  }
});

// ---------------------------------------------------------------- backdrop
// Indigo night sky, a moon, stall silhouettes and drifting paper lanterns in
// magenta / teal / gold, drawn once per frame on a single canvas behind DOM.
const bg = document.getElementById('bg');
const bgCtx = bg.getContext('2d');
let lanterns = [];
let stars = [];
function sizeBackdrop() {
  bg.width = window.innerWidth;
  bg.height = window.innerHeight;
  const hues = ['#ff5da2', '#2ee6c8', '#ffb347', '#c792ff', '#ff8a5c'];
  lanterns = Array.from({ length: 26 }, (_, i) => ({
    x: rng() * bg.width, y: rng() * bg.height * 0.85,
    r: 9 + rng() * 20, hue: hues[i % hues.length],
    speed: 4 + rng() * 10, sway: rng() * Math.PI * 2, depth: 0.35 + rng() * 0.65,
  }));
  stars = Array.from({ length: 150 }, () => ({
    x: rng() * bg.width, y: rng() * bg.height * 0.7, r: rng() * 1.5 + 0.4, tw: rng() * Math.PI * 2,
  }));
}
function drawBackdrop(now) {
  const { width: w, height: h } = bg;
  const sky = bgCtx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0d0a2e'); sky.addColorStop(0.55, '#1d1450'); sky.addColorStop(1, '#33134d');
  bgCtx.fillStyle = sky; bgCtx.fillRect(0, 0, w, h);
  for (const s of stars) {
    bgCtx.globalAlpha = 0.45 + 0.4 * Math.sin(now / 900 + s.tw);
    bgCtx.fillStyle = '#fff6d8';
    bgCtx.beginPath(); bgCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2); bgCtx.fill();
  }
  bgCtx.globalAlpha = 1;
  // Moon with a soft halo, top right.
  const mx = w - 130, my = 92;
  const halo = bgCtx.createRadialGradient(mx, my, 10, mx, my, 130);
  halo.addColorStop(0, 'rgba(255,240,200,.5)'); halo.addColorStop(1, 'rgba(255,240,200,0)');
  bgCtx.fillStyle = halo; bgCtx.fillRect(mx - 140, my - 140, 280, 280);
  bgCtx.fillStyle = '#fdf3d0';
  bgCtx.beginPath(); bgCtx.arc(mx, my, 38, 0, Math.PI * 2); bgCtx.fill();
  bgCtx.fillStyle = '#1d1450';
  bgCtx.beginPath(); bgCtx.arc(mx - 17, my - 9, 33, 0, Math.PI * 2); bgCtx.fill();
  // Distant rooftops, then nearer market stalls with awnings.
  bgCtx.fillStyle = 'rgba(16,11,44,.92)';
  for (let x = -20, i = 0; x < w + 40; x += 118, i++) {
    const roofY = h - 150 - ((i * 53) % 60);
    bgCtx.beginPath();
    bgCtx.moveTo(x, h); bgCtx.lineTo(x, roofY + 34); bgCtx.lineTo(x + 59, roofY);
    bgCtx.lineTo(x + 118, roofY + 34); bgCtx.lineTo(x + 118, h); bgCtx.closePath(); bgCtx.fill();
  }
  bgCtx.fillStyle = 'rgba(10,7,32,.96)';
  for (let x = -30, i = 0; x < w + 60; x += 168, i++) {
    const top = h - 84 - ((i * 37) % 26);
    bgCtx.fillRect(x + 14, top + 22, 140, h - top);
    bgCtx.beginPath(); // scalloped awning
    bgCtx.moveTo(x, top + 26);
    for (let sIdx = 0; sIdx < 6; sIdx++) {
      bgCtx.arc(x + 14 + sIdx * 28, top + 26, 14, Math.PI, 0, true);
    }
    bgCtx.lineTo(x + 168, top + 4); bgCtx.lineTo(x, top + 4); bgCtx.closePath(); bgCtx.fill();
    // Warm stall windows.
    bgCtx.fillStyle = 'rgba(255,190,90,.34)';
    bgCtx.fillRect(x + 34, top + 44, 34, 26);
    bgCtx.fillRect(x + 96, top + 44, 34, 26);
    bgCtx.fillStyle = 'rgba(10,7,32,.96)';
  }
  // String lights sagging between stalls.
  bgCtx.strokeStyle = 'rgba(246,236,215,.22)'; bgCtx.lineWidth = 1.4;
  for (let row = 0; row < 2; row++) {
    const yBase = 58 + row * 64;
    bgCtx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const y = yBase + Math.sin((x / w) * Math.PI * 3 + row) * 15 + 15;
      if (x === 0) bgCtx.moveTo(x, y); else bgCtx.lineTo(x, y);
    }
    bgCtx.stroke();
    for (let x = 24; x < w; x += 52) {
      const y = yBase + Math.sin((x / w) * Math.PI * 3 + row) * 15 + 22;
      const glow = bgCtx.createRadialGradient(x, y, 1, x, y, 15);
      glow.addColorStop(0, 'rgba(255,205,110,.95)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
      bgCtx.fillStyle = glow;
      bgCtx.beginPath(); bgCtx.arc(x, y, 15, 0, Math.PI * 2); bgCtx.fill();
    }
  }
  // Drifting paper lanterns.
  for (const l of lanterns) {
    if (save.animations) {
      l.y -= l.speed * 0.016 * l.depth;
      l.x += Math.sin(now / 1600 + l.sway) * 0.35;
      if (l.y < -40) { l.y = h + 40; l.x = rng() * w; }
    }
    const glow = bgCtx.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.r * 3.1);
    glow.addColorStop(0, l.hue + 'cc'); glow.addColorStop(0.35, l.hue + '44'); glow.addColorStop(1, l.hue + '00');
    bgCtx.globalAlpha = 0.5 + l.depth * 0.5;
    bgCtx.fillStyle = glow;
    bgCtx.beginPath(); bgCtx.arc(l.x, l.y, l.r * 3.1, 0, Math.PI * 2); bgCtx.fill();
    bgCtx.fillStyle = l.hue;
    bgCtx.beginPath(); bgCtx.ellipse(l.x, l.y, l.r * 0.78, l.r, 0, 0, Math.PI * 2); bgCtx.fill();
    bgCtx.strokeStyle = 'rgba(0,0,0,.35)'; bgCtx.lineWidth = 1;
    for (const f of [-0.45, 0, 0.45]) {
      bgCtx.beginPath();
      bgCtx.ellipse(l.x + f * l.r * 0.6, l.y, l.r * 0.3, l.r * 0.96, 0, 0, Math.PI * 2);
      bgCtx.stroke();
    }
    bgCtx.fillStyle = '#fff3c4';
    bgCtx.beginPath(); bgCtx.ellipse(l.x, l.y + l.r * 0.25, l.r * 0.34, l.r * 0.42, 0, 0, Math.PI * 2); bgCtx.fill();
    bgCtx.globalAlpha = 1;
  }
  requestAnimationFrame(drawBackdrop);
}
window.addEventListener('resize', sizeBackdrop);
sizeBackdrop();
requestAnimationFrame(drawBackdrop);

// ---------------------------------------------------------------- preset scenes
// Deterministic boards for screenshots / smoke tests (?shot=...). These use
// the real renderers and rules objects, only the setup is staged.
function stageMinion(defId, overrides = {}) {
  const m = makeMinion(CARD_BY_ID[defId]);
  Object.assign(m, { fresh: false, canAttack: true }, overrides);
  return m;
}
function stageBattle() {
  const battle = {
    player: newSide('ember', 'You', 30, buildAiDeckIds('ember')),
    enemy: newSide('tide', 'Widow An, Net Mender', 28, buildAiDeckIds('tide')),
    turn: 'player', round: 7, over: false, busy: false, demo: false,
    skill: 1, ladderIndex: 2, foeSubtitle: 'Stall 3 · Canal Steps',
    log: [], prompt: '', stats: { cardsPlayed: 9, damage: 14, minions: 6, spells: 3, turns: 7 },
  };
  ui.battle = battle;
  const p = battle.player; const e = battle.enemy;
  Object.assign(p, { hp: 24, armor: 3, mana: 6, maxMana: 7, turnsTaken: 7, grave: 6 });
  Object.assign(e, { hp: 19, armor: 0, mana: 2, maxMana: 6, turnsTaken: 6, grave: 8 });
  p.deck = p.deck.slice(0, 17); e.deck = e.deck.slice(0, 15);
  e.hand = ['t02', 't03', 't05', 'n07'].map(makeHandCard);
  e.board = [
    stageMinion('t04', { hp: 4, maxHp: 6 }),
    stageMinion('t06', { hp: 6, maxHp: 6 }),
    stageMinion('n05', { hp: 2, maxHp: 4, frozen: false }),
    stageMinion('t01', { hp: 3, maxHp: 3 }),
  ];
  p.board = [
    stageMinion('e04', { hp: 2, maxHp: 3 }),
    stageMinion('n08', { hp: 5, maxHp: 5 }),
    stageMinion('e05', { hp: 3, maxHp: 3 }),
    stageMinion('n03', { hp: 3, maxHp: 4, canAttack: false }),
  ];
  p.hand = ['e03', 'e07', 'n10', 'e06', 's02'].map((id) => {
    const c = makeHandCard(id); c.fresh = false; return c;
  });
  // s02 is a Star card; swap for an Ember-legal hand in the staged scene.
  p.hand[4] = makeHandCard('n01'); p.hand[4].fresh = false;
  battle.log = [
    { kind: 'system', text: 'Widow An lights their lantern. The river gives back everything…' },
    { kind: 'play', text: 'Widow An, Net Mender plays Glacier Bell (3/6).' },
    { kind: 'damage', text: 'Forge Hound (4/3) attacks River Guardian (2/6).' },
    { kind: 'play', text: 'You cast Cinder Volley.' },
    { kind: 'damage', text: 'Ember Dancer strikes Widow An, Net Mender for 3.' },
    { kind: 'heal', text: 'Drain restores 3 Health to you.' },
    { kind: 'system', text: '— Your turn —' },
    { kind: 'play', text: 'You draw Phoenix Kite.' },
  ];
  ui.selected = { kind: 'hand', index: 0 }; // Cinder Volley awaiting a target
  ui.screen = 'battle';
  ui.floaters = [{ text: '-3', kind: 'damage', x: 63, y: 27, id: nextUid() },
    { text: '+3', kind: 'heal', x: 30, y: 84, id: nextUid() }];
}
function stageResult(won) {
  stageBattle();
  ui.selected = null; ui.floaters = [];
  ui.result = {
    won, demo: false, ladderIndex: won ? 1 : 2,
    coins: won ? 80 : 15,
    unlockedCard: won ? CARD_BY_ID.e08 : null,
    newAchievements: won
      ? [{ id: 'five-wins', name: 'Market Regular', glyph: '🥟', blurb: 'Win 5 duels.' }]
      : [],
    foeName: won ? 'Pip the Spark Runner' : 'Widow An, Net Mender',
    foeGuild: won ? 'ember' : 'tide',
    stats: { cardsPlayed: 14, damage: 31, minions: 9, spells: 5, turns: 9,
      playerHp: won ? 17 : 0, enemyHp: won ? 0 : 11 },
  };
  ui.screen = won ? 'victory' : 'defeat';
}

if (SHOT === 'battle') stageBattle();
else if (SHOT === 'victory') stageResult(true);
else if (SHOT === 'defeat') stageResult(false);
else if (params.get('demo')) {
  // Deep link straight into the exhibition duel (same as Watch Demo).
  startBattle({ foeGuild: 'tide', foeName: 'Demo Rival', foeSubtitle: 'Exhibition duel',
    foeHp: 30, skill: 1, demo: true });
}
render();
announce('Lanternfall Duel. Choose a guild and start the ladder duel.');
