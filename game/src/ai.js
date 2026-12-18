// Lanternfall Duel — opponent brains.
// The engine (main.js) owns the rules; this module only *scores* choices.
// Each guild has a personality weight set, and skill 0/1/2 (Casual / Duelist /
// Lantern Master) controls how much noise and foresight the scoring gets:
// casual AIs pick near-randomly among decent plays and never plan lethal,
// masters value card advantage, protect their board and always take lethal.

export const PERSONALITIES = {
  ember: { face: 1.6, trade: 0.6, burn: 1.7, develop: 0.9, heroPower: 1.3, note: 'races your hero and burns blockers' },
  tide:  { face: 0.7, trade: 1.5, burn: 0.8, develop: 1.1, heroPower: 1.5, note: 'freezes threats and out-draws you' },
  thorn: { face: 0.8, trade: 1.4, burn: 0.6, develop: 1.4, heroPower: 1.4, note: 'walls up, poisons, and outlasts' },
  star:  { face: 1.1, trade: 1.0, burn: 1.2, develop: 1.2, heroPower: 1.6, note: 'chains discounts into combo turns' },
  neutral: { face: 1.0, trade: 1.0, burn: 1.0, develop: 1.0, heroPower: 1.0, note: 'plays fair, honest market cards' },
};

export function personalityOf(guildId) {
  return PERSONALITIES[guildId] || PERSONALITIES.neutral;
}

// Rough board value of a minion: stats, keywords, and remaining health.
export function minionValue(m) {
  let v = m.atk * 1.15 + m.hp * 0.95;
  if (m.kw.includes('Guard')) v += 1.2;
  if (m.kw.includes('Venom')) v += 1.6;
  if (m.kw.includes('Ward') && m.wardUp) v += 1.4;
  if (m.kw.includes('Swift')) v += 0.7;
  if (m.kw.includes('Drain')) v += 0.8;
  if (m.frozen) v -= 1.5;
  return v;
}

export function boardValue(board) {
  return board.reduce((sum, m) => sum + minionValue(m), 0);
}

// Score playing `card` right now. `view` is a plain snapshot the engine
// passes in: { mana, handSize, myBoard, foeBoard, foeHp, myHp, discount }.
export function scoreCardPlay(card, view, guildId, skill, rng) {
  const p = personalityOf(guildId);
  let score = card.cost * 1.05; // spending mana efficiently is generally good
  if (card.type === 'minion') {
    score += (card.atk + card.hp) * 0.42 * p.develop;
    if (card.kw.includes('Guard') && view.myHp <= 14) score += 2.2;
    if (card.kw.includes('Swift')) score += view.foeBoard.some((m) => m.kw.includes('Guard')) ? 0.2 : 1.1 * p.face;
    if (view.myBoard.length >= 5) score -= 50; // no room
  } else {
    score += spellValue(card, view, p);
  }
  if (card.fx === 'draw' || card.fx === 'discountDraw' || card.fx === 'drawDiscount') {
    score += view.handSize <= 3 ? 1.8 : 0.6;
  }
  if (skill === 0) score += rng() * 4 - 1.5;       // casual: wobbly
  else if (skill === 1) score += rng() * 1.2;      // duelist: slight variety
  else score += rng() * 0.25;                      // master: near-optimal
  return score;
}

function spellValue(card, view, p) {
  const foe = view.foeBoard;
  switch (card.fx) {
    case 'damage':
      // Burn is precious: masters hold it for lethal or fat targets.
      if (view.foeHp <= card.n) return 30;
      return (foe.some((m) => m.hp <= card.n && m.atk >= 3) ? 3.4 : 1.4) * p.burn;
    case 'damageAllEnemyMinions':
    case 'damageAllEnemies': {
      const kills = foe.filter((m) => m.hp <= card.n && !(m.kw.includes('Ward') && m.wardUp)).length;
      return 1 + kills * 2.6 + foe.length * 0.5;
    }
    case 'freezeAll': return foe.length >= 2 ? 3.6 : 0.8;
    case 'freezeDamage': return foe.length ? 2.4 : -6;
    case 'destroy': return foe.some((m) => m.hp <= (card.n2 || 4) && m.atk >= 3) ? 4.2 : 0.4;
    case 'draw': return 2.2;
    case 'heal': return view.myHp <= 16 ? 3 : 0.6;
    case 'feast': return view.myHp <= 18 ? 4 : 2.4;
    case 'armor': case 'armorBuff': return 2.4;
    case 'discount': case 'discountDraw': case 'discountAll': return view.handSize >= 3 ? 2.6 : 1;
    case 'manaDraw': return 2.8;
    case 'damageDraw': return foe.length ? 3 : -4;
    case 'damageTwice': return view.foeHp <= card.n ? 30 : 3.2 * p.burn;
    default: return 1.6;
  }
}

// Pick a target for a targeted effect from candidate descriptors the engine
// supplies: [{ kind:'hero'|'minion', side:'me'|'foe', ref, hp, atk, kw }].
// Returns the chosen candidate or null.
export function chooseEffectTarget(card, candidates, view, guildId, skill, rng) {
  if (!candidates.length) return null;
  const p = personalityOf(guildId);
  const scored = candidates.map((c) => {
    let s = rng() * (skill === 0 ? 2.5 : 0.4);
    if (card.fx === 'damage' || card.fx === 'damageTwice') {
      if (c.kind === 'hero' && c.side === 'foe') {
        s += view.foeHp <= card.n ? 100 : 2.2 * p.face * p.burn;
        if (skill === 0 && view.foeHp > card.n) s -= 1; // casuals waste less burn face
      } else if (c.kind === 'minion') {
        s += c.hp <= card.n ? 3 + c.atk * 0.8 : c.atk * 0.5;
        if (c.kw?.includes('Venom')) s += 1.5;
        if (c.kw?.includes('Guard')) s += 1.2;
      }
    } else if (card.fx === 'freezeDamage' || card.fx === 'damageDraw') {
      s += c.atk * 1.2 + (c.hp <= card.n ? 2 : 0);
    } else if (card.fx === 'destroy') {
      s += c.hp <= (card.n2 || 4) ? 3 + c.atk : -5;
    } else if (card.fx === 'armorBuff') {
      s += c.atk + c.hp * 0.4 + (c.kw?.includes('Guard') ? 2 : 0);
    } else if (card.fx === 'heal') {
      s += c.kind === 'hero' ? 3 : 0;
    }
    return { c, s };
  }).sort((a, b) => b.s - a.s);
  return scored[0].c;
}

// Decide one attack for `attacker` against legal targets (engine enforces
// Guard). Returns a candidate or null to hold the attack.
export function chooseAttack(attacker, targets, view, guildId, skill, rng) {
  if (!targets.length || attacker.atk <= 0) return null;
  const p = personalityOf(guildId);
  const readyDamage = view.myReadyDamage ?? attacker.atk;
  // Lethal check: masters and duelists always take it; casuals sometimes miss.
  const hero = targets.find((t) => t.kind === 'hero');
  if (hero && skill >= 1 && readyDamage >= view.foeHp + (view.foeArmor || 0)) return hero;

  const scored = targets.map((t) => {
    let s = rng() * (skill === 0 ? 3 : skill === 1 ? 1 : 0.3);
    if (t.kind === 'hero') {
      s += attacker.atk * 0.85 * p.face;
      if (view.foeBoard.length === 0) s += 1.5;
      if (view.myHp <= 10 && skill >= 1) s -= 1.2; // race less when dying
    } else {
      const kills = attacker.atk >= t.hp || attacker.kw.includes('Venom');
      const dies = t.atk >= attacker.hp || t.kw.includes('Venom');
      if (kills && !dies) s += 4.5 * p.trade;                    // free trade
      else if (kills && dies) s += (t.atk - attacker.atk) * 0.7 * p.trade + 1.2;
      else if (!kills && dies) s -= 3.5;                          // suicide, avoid
      else s += 0.6;
      if (t.kw.includes('Venom') && kills) s += 2;
      if (t.kw.includes('Guard')) s += 0.8;
      if (attacker.kw.includes('Venom') && t.hp >= 5) s += 2.4;  // venom eats giants
      if (attacker.kw.includes('Drain') && view.myHp <= 16) s += 1.4;
    }
    return { t, s };
  }).sort((a, b) => b.s - a.s);
  // Holding a 1-attack minion back is occasionally right for masters.
  if (skill === 2 && scored[0].s < -2) return null;
  return scored[0].t;
}

// Should the AI spend 2 mana on its hero power before/after playing cards?
export function wantsHeroPower(guildId, view, skill, rng) {
  if (view.mana < 2 || view.powerUsed) return false;
  const p = personalityOf(guildId);
  let urge = p.heroPower;
  if (guildId === 'ember' && view.foeHp <= 2 && skill >= 1) urge += 10; // lethal ping
  if (guildId === 'tide' && view.handSize >= 8) urge -= 1.5;            // avoid overdraw
  if (guildId === 'star' && view.handSize === 0) urge -= 3;             // nothing to discount
  if (guildId === 'thorn' && view.myHp > 24 && view.myBoard.length === 0) urge -= 0.8;
  if (skill === 0) urge += rng() * 1.6 - 0.9;
  return urge > 1.15;
}

// One-line flavour the UI shows while the AI thinks, by guild.
export function thinkingLine(guildId, rng) {
  const lines = {
    ember: ['stoking the coals…', 'counting fuses…', 'smelling smoke…'],
    tide: ['reading the current…', 'mending nets…', 'waiting for the tide…'],
    thorn: ['listening to roots…', 'pruning carefully…', 'brewing something green…'],
    star: ['consulting the chart…', 'aligning planets…', 'juggling moons…'],
    neutral: ['counting coins…', 'checking the ledger…', 'haggling with fate…'],
  };
  const pool = lines[guildId] || lines.neutral;
  return pool[Math.floor(rng() * pool.length)];
}
