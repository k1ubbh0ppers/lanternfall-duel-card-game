// Lanternfall Duel v2 — opponent brains.
// The engine owns the rules; this module only scores choices. Skill 0/1/2
// (Casual / Duelist / Lantern Master) controls noise and foresight: casual
// duelists play near-randomly and never plan lethal, masters trade precisely,
// hold removal for big threats and always take lethal when it is there.

import { CARD_BY_ID } from './cards.js';

export const PERSONALITIES = {
  ember: { face: 1.5, trade: 0.6, greed: 0.7 },   // goes face, burns things
  tide: { face: 0.7, trade: 1.1, greed: 1.4 },    // value and control
  thorn: { face: 0.8, trade: 1.3, greed: 0.9 },   // walls up, grinds
  star: { face: 1.1, trade: 0.9, greed: 1.2 },    // tempo combos
  moon: { face: 0.6, trade: 1.2, greed: 1.0 },    // patient, shielded
  neutral: { face: 1.0, trade: 1.0, greed: 1.0 },
};

function minionValue(m) {
  let v = m.atk * 1.15 + m.hp * 0.9;
  if (m.kw.includes('guard')) v += 2.2;
  if (m.kw.includes('shield')) v += 1.8;
  if (m.kw.includes('venom')) v += 2.6;
  if (m.kw.includes('drain')) v += 1.4;
  if (m.kw.includes('rebirth') && !m.reborn) v += 2.4;
  if (m.kw.includes('pierce')) v += 1.2;
  if (m.frozen) v -= 1.6;
  return v;
}

export function boardValue(board) {
  return board.reduce((sum, m) => sum + minionValue(m), 0);
}

function spellScore(card, me, foe, pers) {
  const enemyBoard = boardValue(foe.board);
  switch (card.fx) {
    case 'dmg': {
      const best = foe.board.reduce((b, m) => (m.hp <= card.n ? Math.max(b, minionValue(m)) : b), 0);
      const face = foe.hp + foe.armor <= card.n ? 999 : card.n * pers.face;
      return Math.max(best * 1.1, face);
    }
    case 'dmgAllEnemy': return foe.board.length * card.n * 1.5 + (foe.board.length >= 3 ? 4 : 0);
    case 'dmgAll': return foe.board.length * card.n * 1.4 - me.board.length * card.n * 0.9;
    case 'draw': return card.n * 2.6 * pers.greed;
    case 'heal': case 'healHeroDraw': return Math.max(0, (me.maxHp - me.hp)) * 0.45 + 1;
    case 'armor': return card.n * 0.8;
    case 'buff': case 'buffAll': case 'buffAllFull': case 'shieldAll':
      return me.board.length ? 2 + me.board.length * 1.6 : -5;
    case 'freeze': case 'freezeAll': return enemyBoard * 0.35 + foe.board.length * 1.2;
    case 'bounce': return foe.board.length ? Math.max(...foe.board.map(minionValue)) * 0.85 : -5;
    case 'destroy': return foe.board.length ? Math.max(...foe.board.map(minionValue)) : -5;
    case 'silenceAll': return foe.board.reduce((s, m) => s + (m.kw.length * 1.3), 0);
    case 'summon': return card.n * 1.1 + card.n2 * 0.9;
    case 'mana': case 'discount': return 1.6;
    default: return 1;
  }
}

function cardScore(inst, me, foe, pers, comboReady) {
  const card = CARD_BY_ID[inst.cardId];
  if (!card) return -99;
  let score;
  if (card.type === 'minion') {
    if (me.board.length >= 7) return -99;
    score = card.atk * 1.15 + card.hp * 0.9 + card.kw.length * 1.5;
    if (card.fx !== 'none') score += spellScore(card, me, foe, pers) * 0.55;
    if (card.kw.includes('combo') && comboReady) score += 3.4;
    if (card.kw.includes('echo')) score += 1.8;
  } else {
    score = spellScore(card, me, foe, pers);
    if (card.kw.includes('combo') && comboReady) score += 2;
  }
  // prefer spending mana efficiently, but don't dump removal on empty boards
  score += card.cost * 0.55;
  return score;
}

// Pick the next card to play from `hand`, or -1 to stop playing cards.
export function choosePlay(hand, me, foe, skill, rand, comboReady, excludeUids) {
  const pers = PERSONALITIES[me.guild] || PERSONALITIES.neutral;
  let bestIdx = -1;
  let bestScore = 0.4; // threshold: don't play junk for nothing
  hand.forEach((inst, idx) => {
    if (excludeUids && excludeUids.has(inst.uid)) return;
    const card = CARD_BY_ID[inst.cardId];
    if (!card) return;
    const cost = inst.costOverride != null ? inst.costOverride : card.cost;
    const effCost = Math.max(0, cost - (me.discount || 0));
    if (effCost > me.mana) return;
    // masters hold big removal until it is worth it
    if (skill >= 2 && (card.fx === 'destroy' || card.fx === 'dmgAllEnemy') && foe.board.length === 0) return;
    if (skill >= 1 && card.fx === 'dmgAll' && me.board.length > foe.board.length + 1) return;
    let score = cardScore(inst, me, foe, pers, comboReady);
    const noise = skill === 0 ? rand() * 6 : skill === 1 ? rand() * 2.2 : rand() * 0.7;
    score += noise;
    if (score > bestScore) { bestScore = score; bestIdx = idx; }
  });
  return bestIdx;
}

// Choose a target for a targeted effect. Returns {kind:'hero'} |
// {kind:'minion', uid} | null. `side` is 'enemy' (foe of caster) etc. is
// resolved by caller passing the candidate lists it wants considered.
export function chooseEffectTarget(card, me, foe, skill, rand) {
  const guardsFirst = false; // spells ignore Guard
  void guardsFirst;
  if (card.target === 'enemyMinion') {
    if (!foe.board.length) return null;
    const sorted = [...foe.board].sort((a, b) => minionValue(b) - minionValue(a));
    // prefer a clean kill on the biggest threat
    const killable = sorted.find((m) => card.fx !== 'dmg' || m.hp <= card.n || m.shield === false && m.hp <= card.n);
    const pick = skill === 0 ? sorted[Math.floor(rand() * sorted.length)] : (killable || sorted[0]);
    return { kind: 'minion', uid: pick.uid, owner: 'foe' };
  }
  if (card.target === 'friendlyMinion') {
    if (!me.board.length) return null;
    const sorted = [...me.board].sort((a, b) => minionValue(b) - minionValue(a));
    return { kind: 'minion', uid: sorted[0].uid, owner: 'me' };
  }
  if (card.target === 'friendlyAny') {
    if (me.hp <= me.maxHp - 4 || !me.board.length) return { kind: 'hero', owner: 'me' };
    const hurt = [...me.board].filter((m) => m.hp < m.maxHp).sort((a, b) => a.hp - b.hp)[0];
    return hurt ? { kind: 'minion', uid: hurt.uid, owner: 'me' } : { kind: 'hero', owner: 'me' };
  }
  if (card.target === 'any') {
    if (card.fx === 'dmg' && skill >= 1 && foe.hp + foe.armor <= card.n) return { kind: 'hero', owner: 'foe' };
    const pers = PERSONALITIES[me.guild] || PERSONALITIES.neutral;
    const killable = [...foe.board].filter((m) => m.hp <= card.n && !m.shield)
      .sort((a, b) => minionValue(b) - minionValue(a))[0];
    if (killable && (skill >= 1 || rand() < 0.7)) return { kind: 'minion', uid: killable.uid, owner: 'foe' };
    if (pers.face > 1.2 || foe.board.length === 0) return { kind: 'hero', owner: 'foe' };
    const biggest = [...foe.board].sort((a, b) => minionValue(b) - minionValue(a))[0];
    return biggest ? { kind: 'minion', uid: biggest.uid, owner: 'foe' } : { kind: 'hero', owner: 'foe' };
  }
  return null;
}

// Choose where an attacker swings. Guard rule enforced here and in engine.
export function chooseAttackTarget(attacker, me, foe, skill, rand) {
  const guards = foe.board.filter((m) => m.kw.includes('guard'));
  const legal = guards.length ? guards : foe.board;
  const pers = PERSONALITIES[me.guild] || PERSONALITIES.neutral;

  // lethal check (masters and duelists)
  if (!guards.length && skill >= 1) {
    const totalReady = me.board.filter((m) => m.ready && !m.frozen)
      .reduce((s, m) => s + m.atk, 0);
    if (totalReady >= foe.hp + foe.armor) return { kind: 'hero' };
  }
  if (!legal.length) return { kind: 'hero' };

  // score each trade
  let best = null;
  let bestScore = -Infinity;
  for (const target of legal) {
    const kills = attacker.atk >= target.hp && !target.shield;
    const dies = target.atk >= attacker.hp && !attacker.shield;
    let score = minionValue(target) * (kills ? 1.15 : 0.45) * pers.trade;
    if (dies) score -= minionValue(attacker) * 0.85;
    if (attacker.kw.includes('venom')) score += minionValue(target) * 0.8;
    if (attacker.kw.includes('pierce') && kills) score += (attacker.atk - target.hp) * 1.2;
    if (target.kw.includes('guard')) score += 1.5;
    score += skill === 0 ? rand() * 5 : rand() * 1.2;
    if (score > bestScore) { bestScore = score; best = target; }
  }
  const faceScore = guards.length ? -Infinity
    : attacker.atk * pers.face + (foe.hp <= 12 ? 3.5 : 0) + (skill === 0 ? rand() * 4 : 0);
  if (faceScore > bestScore) return { kind: 'hero' };
  return { kind: 'minion', uid: best.uid };
}

export function shouldUsePower(me, foe, skill, rand) {
  if (me.powerUsed || me.mana < 2) return false;
  if (skill === 0) return rand() < 0.55;
  switch (me.guild) {
    case 'ember': return true;
    case 'tide': return me.hand.length <= 8;
    case 'thorn': return true;
    case 'star': return me.hand.some((inst) => {
      const c = CARD_BY_ID[inst.cardId];
      return c && c.cost >= 3 && c.cost - 2 <= me.mana - 2;
    }) || me.mana >= 6;
    case 'moon': return me.board.length > 0 || me.hp < me.maxHp - 6;
    default: return true;
  }
}
