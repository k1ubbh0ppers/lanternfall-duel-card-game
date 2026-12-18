// Lanternfall Duel — card pool, guilds and keyword definitions.
// Every card is plain data. The battle engine in main.js reads `fx` (effect
// kind), `n` (amount), `n2` (secondary amount) and `target` to resolve spells
// and Surge (battlecry) effects, so adding a card never needs new engine code
// unless it introduces a brand-new effect kind.

export const KEYWORDS = {
  Guard:  { shape: '◆', color: '#ffd166', blurb: 'Enemies must attack this first.' },
  Swift:  { shape: '»', color: '#7bf1d3', blurb: 'Can attack the turn it is played.' },
  Venom:  { shape: '☠', color: '#b8f35a', blurb: 'Destroys any minion it damages.' },
  Ward:   { shape: '◎', color: '#9fd8ff', blurb: 'Ignores the first damage it takes.' },
  Surge:  { shape: '✦', color: '#ff9de2', blurb: 'Triggers an effect when played.' },
  Drain:  { shape: '♥', color: '#ff8fa3', blurb: 'Heals your hero for damage dealt.' },
};

export const GUILDS = {
  ember: {
    id: 'ember', name: 'Ember Guild', short: 'Ember', glyph: '♨',
    color: '#ff6b4a', deep: '#7a2413', glow: 'rgba(255,107,74,.55)',
    style: 'Direct damage & rush', tagline: 'Burn the stalls down before the lanterns cool.',
    hero: 'Sister Cinder', powerName: 'Kindle Spark',
    powerText: 'Deal 2 damage to any target.',
    powerCost: 2, powerKind: 'damage',
  },
  tide: {
    id: 'tide', name: 'Tide Guild', short: 'Tide', glyph: '≈',
    color: '#38c8e8', deep: '#0d4a63', glow: 'rgba(56,200,232,.55)',
    style: 'Draw & freeze control', tagline: 'The river under the market always collects its debts.',
    hero: 'Ferryman Luo', powerName: 'Cold Current',
    powerText: 'Draw a card. Freeze the strongest enemy minion.',
    powerCost: 2, powerKind: 'tide',
  },
  thorn: {
    id: 'thorn', name: 'Thorn Guild', short: 'Thorn', glyph: '❧',
    color: '#7ed957', deep: '#245c1c', glow: 'rgba(126,217,87,.5)',
    style: 'Armor, venom & growth', tagline: 'Every hedge in the night market hides a patient knife.',
    hero: 'Auntie Bramble', powerName: 'Barkskin Rite',
    powerText: 'Gain 3 Armor. A friendly minion gains +1/+1.',
    powerCost: 2, powerKind: 'thorn',
  },
  star: {
    id: 'star', name: 'Star Guild', short: 'Star', glyph: '★',
    color: '#c792ff', deep: '#47236e', glow: 'rgba(199,146,255,.55)',
    style: 'Combos & cost discounts', tagline: 'Read the sky, rig the game, collect before dawn.',
    hero: 'Madame Comet', powerName: 'Falling Star',
    powerText: 'Your next card this turn costs 2 less.',
    powerCost: 2, powerKind: 'discount',
  },
  neutral: {
    id: 'neutral', name: 'Night Market', short: 'Market', glyph: '☾',
    color: '#f4c95d', deep: '#6e5212', glow: 'rgba(244,201,93,.5)',
    style: 'Everyone for hire', tagline: 'Coin talks louder than guild oaths.',
    hero: 'The Market', powerName: '—', powerText: '', powerCost: 0, powerKind: 'none',
  },
};

// Card fields: id, name, guild, cost, type ('minion'|'spell'), atk, hp,
// rarity ('common'|'rare'|'epic'|'legend'), kw (keywords), glyph (card art),
// fx/n/n2/target (effect), text (rules text shown on the card).
// target: 'any' | 'enemyMinion' | 'friendlyMinion' | 'allEnemies' |
//         'allEnemyMinions' | 'self' | 'none'
const C = (id, name, guild, cost, type, atk, hp, rarity, kw, glyph, fx, n, target, text, n2 = 0) =>
  ({ id, name, guild, cost, type, atk, hp, rarity, kw, glyph, fx, n, n2, target, text });

export const CARDS = [
  // ---- Ember: burn and rush -------------------------------------------------
  C('e01', 'Spark Pup', 'ember', 1, 'minion', 2, 1, 'common', ['Swift'], '♨', 'none', 0, 'none', 'Swift. A coal with opinions.'),
  C('e02', 'Lantern Arsonist', 'ember', 2, 'minion', 3, 2, 'common', [], '✹', 'none', 0, 'none', 'He calls it redecorating.'),
  C('e03', 'Cinder Volley', 'ember', 2, 'spell', 0, 0, 'common', [], '✸', 'damage', 3, 'any', 'Deal 3 damage to any target.'),
  C('e04', 'Forge Hound', 'ember', 3, 'minion', 4, 3, 'common', [], '♞', 'none', 0, 'none', 'Forged, not born. Still wants treats.'),
  C('e05', 'Ember Dancer', 'ember', 3, 'minion', 3, 3, 'rare', ['Swift', 'Drain'], '♀', 'none', 0, 'none', 'Swift. Drain. Her fans are not decorative.'),
  C('e06', 'Skyfire Mortar', 'ember', 4, 'spell', 0, 0, 'rare', [], '☄', 'damageAllEnemyMinions', 2, 'allEnemyMinions', 'Deal 2 damage to all enemy minions.'),
  C('e07', 'Coal Baron', 'ember', 5, 'minion', 5, 5, 'rare', ['Surge'], '♚', 'damage', 2, 'any', 'Surge: deal 2 damage to any target.'),
  C('e08', 'Phoenix Kite', 'ember', 6, 'minion', 6, 4, 'epic', ['Swift', 'Ward'], '🪁', 'none', 0, 'none', 'Swift. Ward. It burns beautifully, twice.'),
  C('e09', 'Sister Cinder, Ablaze', 'ember', 8, 'minion', 8, 8, 'legend', ['Surge'], '♛', 'damageAllEnemies', 3, 'allEnemies', 'Surge: deal 3 damage to all enemies.'),

  // ---- Tide: draw and freeze ------------------------------------------------
  C('t01', 'Puddle Sprite', 'tide', 1, 'minion', 1, 3, 'common', [], '💧', 'none', 0, 'none', 'Small pond, big attitude.'),
  C('t02', 'Ferryman’s Oar', 'tide', 2, 'spell', 0, 0, 'common', [], '≈', 'draw', 2, 'self', 'Draw 2 cards.'),
  C('t03', 'Frost Net', 'tide', 2, 'spell', 0, 0, 'common', [], '❄', 'freezeDamage', 1, 'enemyMinion', 'Freeze an enemy minion and deal 1 damage to it.'),
  C('t04', 'River Guardian', 'tide', 3, 'minion', 2, 6, 'common', ['Guard'], '♜', 'none', 0, 'none', 'Guard. The toll is patience.'),
  C('t05', 'Mist Reader', 'tide', 3, 'minion', 2, 4, 'rare', ['Surge'], '☁', 'draw', 1, 'self', 'Surge: draw a card.'),
  C('t06', 'Glacier Bell', 'tide', 4, 'minion', 3, 6, 'rare', ['Guard', 'Ward'], '🔔', 'none', 0, 'none', 'Guard. Ward. It rings once, slowly.'),
  C('t07', 'Undertow', 'tide', 4, 'spell', 0, 0, 'rare', [], '🌀', 'freezeAll', 0, 'allEnemyMinions', 'Freeze all enemy minions.'),
  C('t08', 'Tidal Leviathan', 'tide', 7, 'minion', 7, 9, 'epic', ['Guard'], '🐋', 'none', 0, 'none', 'Guard. The market built around it. Twice.'),
  C('t09', 'Ferryman Luo, Final Crossing', 'tide', 8, 'minion', 6, 10, 'legend', ['Surge'], '⛵', 'drawFreeze', 2, 'self', 'Surge: draw 2 cards and Freeze all enemy minions.'),

  // ---- Thorn: armor, venom, growth ------------------------------------------
  C('h01', 'Thorn Imp', 'thorn', 1, 'minion', 1, 2, 'common', ['Venom'], '☠', 'none', 0, 'none', 'Venom. Mind the handshake.'),
  C('h02', 'Bramble Wall', 'thorn', 2, 'minion', 0, 6, 'common', ['Guard'], '❧', 'none', 0, 'none', 'Guard. Gardening as warfare.'),
  C('h03', 'Barkskin Brew', 'thorn', 2, 'spell', 0, 0, 'common', [], '🍵', 'armorBuff', 4, 'friendlyMinion', 'Give a friendly minion +2/+2. Gain 4 Armor.', 2),
  C('h04', 'Venom Archer', 'thorn', 3, 'minion', 3, 3, 'common', ['Venom'], '➶', 'none', 0, 'none', 'Venom. One scratch is a whole story.'),
  C('h05', 'Moss Golem', 'thorn', 4, 'minion', 3, 7, 'rare', ['Guard'], '🗿', 'none', 0, 'none', 'Guard. It naps through sieges.'),
  C('h06', 'Nightshade Kiss', 'thorn', 3, 'spell', 0, 0, 'rare', [], '🌸', 'destroy', 0, 'enemyMinion', 'Destroy an enemy minion with 4 or less Health.', 4),
  C('h07', 'Elder Treant', 'thorn', 6, 'minion', 5, 9, 'epic', ['Guard', 'Surge'], '🌳', 'armor', 5, 'self', 'Guard. Surge: gain 5 Armor.'),
  C('h08', 'Spore Mother', 'thorn', 5, 'minion', 4, 6, 'rare', ['Surge'], '🍄', 'summon', 2, 'self', 'Surge: summon two 1/1 Spore Sprites.'),
  C('h09', 'Auntie Bramble, Rootbound', 'thorn', 8, 'minion', 7, 12, 'legend', ['Guard', 'Venom'], '♟', 'none', 0, 'none', 'Guard. Venom. The hedge remembers everything.'),

  // ---- Star: combos and discounts -------------------------------------------
  C('s01', 'Comet Chaser', 'star', 1, 'minion', 2, 2, 'common', [], '☄', 'none', 0, 'none', 'Fast feet, faster wishes.'),
  C('s02', 'Star Chart', 'star', 1, 'spell', 0, 0, 'common', [], '✧', 'discountDraw', 2, 'self', 'Draw a card. Your next card costs 2 less.'),
  C('s03', 'Moon Juggler', 'star', 2, 'minion', 3, 2, 'common', ['Surge'], '☾', 'discount', 1, 'self', 'Surge: your next card costs 1 less.'),
  C('s04', 'Astral Duelist', 'star', 3, 'minion', 4, 3, 'common', ['Ward'], '⚔', 'none', 0, 'none', 'Ward. She fences with falling light.'),
  C('s05', 'Gravity Well', 'star', 3, 'spell', 0, 0, 'rare', [], '◉', 'damageDraw', 2, 'enemyMinion', 'Deal 2 damage to an enemy minion. Draw a card.'),
  C('s06', 'Twin Meteors', 'star', 4, 'spell', 0, 0, 'rare', [], '✦', 'damageTwice', 3, 'any', 'Deal 3 damage to any target, twice if it is a minion.'),
  C('s07', 'Oracle of Eclipses', 'star', 5, 'minion', 4, 6, 'epic', ['Surge'], '☀', 'drawDiscount', 2, 'self', 'Surge: draw 2 cards. Your next card costs 2 less.', 2),
  C('s08', 'Void Dancer', 'star', 5, 'minion', 6, 4, 'rare', ['Swift'], '✵', 'none', 0, 'none', 'Swift. The steps between stars are hers.'),
  C('s09', 'Madame Comet, Unbound', 'star', 9, 'minion', 9, 9, 'legend', ['Surge', 'Ward'], '★', 'discountAll', 3, 'self', 'Ward. Surge: your cards cost 3 less this turn.'),

  // ---- Neutral night-market hires -------------------------------------------
  C('n01', 'Paper Lantern', 'neutral', 1, 'minion', 1, 1, 'common', ['Surge'], '🏮', 'draw', 1, 'self', 'Surge: draw a card.'),
  C('n02', 'Dumpling Vendor', 'neutral', 2, 'minion', 2, 3, 'common', ['Surge'], '🥟', 'heal', 3, 'self', 'Surge: restore 3 Health to your hero.'),
  C('n03', 'Stall Bouncer', 'neutral', 2, 'minion', 2, 4, 'common', ['Guard'], '♜', 'none', 0, 'none', 'Guard. No haggling past this point.'),
  C('n04', 'Firecracker Kid', 'neutral', 2, 'minion', 3, 1, 'common', ['Swift'], '🧨', 'none', 0, 'none', 'Swift. Supervision sold separately.'),
  C('n05', 'Fortune Teller', 'neutral', 3, 'minion', 2, 4, 'common', ['Surge'], '🔮', 'draw', 1, 'self', 'Surge: draw a card. She saw that coming.'),
  C('n06', 'Shadow Puppeteer', 'neutral', 3, 'minion', 3, 4, 'rare', ['Surge'], '🎭', 'summon', 1, 'self', 'Surge: summon a 1/1 Paper Shade.'),
  C('n07', 'Golden Abacus', 'neutral', 3, 'spell', 0, 0, 'rare', [], '🧮', 'manaDraw', 1, 'self', 'Gain 1 Mana this turn. Draw a card.'),
  C('n08', 'Night Watch Captain', 'neutral', 4, 'minion', 4, 5, 'common', ['Guard'], '🛡', 'none', 0, 'none', 'Guard. Curfew is a suggestion he enforces.'),
  C('n09', 'Rooftop Runner', 'neutral', 4, 'minion', 5, 3, 'rare', ['Swift'], '🐈', 'none', 0, 'none', 'Swift. Nine lives, all borrowed.'),
  C('n10', 'Alchemist’s Flask', 'neutral', 4, 'spell', 0, 0, 'rare', [], '⚗', 'damage', 5, 'enemyMinion', 'Deal 5 damage to an enemy minion.'),
  C('n11', 'Festival Dragon', 'neutral', 6, 'minion', 6, 7, 'epic', ['Surge'], '🐉', 'damageAllEnemyMinions', 1, 'allEnemyMinions', 'Surge: deal 1 damage to all enemy minions.'),
  C('n12', 'Lantern Golem', 'neutral', 5, 'minion', 5, 6, 'common', ['Ward'], '🏮', 'none', 0, 'none', 'Ward. Lit from within, stubborn throughout.'),
  C('n13', 'Midnight Feast', 'neutral', 5, 'spell', 0, 0, 'epic', [], '🍜', 'feast', 4, 'self', 'Restore 4 Health. Draw 2 cards.'),
  C('n14', 'The First Lantern', 'neutral', 10, 'minion', 10, 10, 'legend', ['Guard', 'Ward'], '☀', 'none', 0, 'none', 'Guard. Ward. Every other light is an echo.'),

  // Token cards (summoned, never in decks or the collection count below).
  C('tok_spore', 'Spore Sprite', 'thorn', 1, 'minion', 1, 1, 'common', ['Venom'], '🍄', 'none', 0, 'none', 'Venom.'),
  C('tok_shade', 'Paper Shade', 'neutral', 1, 'minion', 1, 1, 'common', ['Swift'], '🎭', 'none', 0, 'none', 'Swift.'),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const COLLECTIBLE = CARDS.filter((c) => !c.id.startsWith('tok_'));
export const RARITY_COLOR = { common: '#cfd6e4', rare: '#4db2ff', epic: '#c792ff', legend: '#ffb347' };
export const RARITY_GEM = { common: '●', rare: '◆', epic: '✦', legend: '★' };

// Cards that start locked and are earned on the ladder (see campaign.js).
export const LOCKED_AT_START = ['e08', 'e09', 't08', 't09', 'h07', 'h09', 's07', 's09', 'n11', 'n13', 'n14'];

export function guildCards(guildId) {
  return COLLECTIBLE.filter((c) => c.guild === guildId);
}

// Build a 30-card deck: two copies of every unlocked guild card, then neutral
// hires (two copies each, cheapest first) until full; if unlocks are thin,
// pad with extra copies of the cheapest commons so a deck always exists.
export function buildDeckIds(guildId, unlocked) {
  const ids = [];
  const add = (id, copies) => { for (let i = 0; i < copies && ids.length < 30; i++) ids.push(id); };
  for (const c of guildCards(guildId)) if (unlocked.has(c.id)) add(c.id, 2);
  const neutrals = guildCards('neutral').filter((c) => unlocked.has(c.id)).sort((a, b) => a.cost - b.cost);
  for (const c of neutrals) add(c.id, 2);
  const filler = [...guildCards(guildId), ...neutrals]
    .filter((c) => unlocked.has(c.id) && c.rarity === 'common')
    .sort((a, b) => a.cost - b.cost);
  let i = 0;
  while (ids.length < 30 && filler.length) { ids.push(filler[i % filler.length].id); i++; }
  return ids.slice(0, 30);
}

// A full-strength AI deck ignores the player's unlocks: the whole guild plus
// neutrals, trimmed to 30 by dropping the priciest duplicates.
export function buildAiDeckIds(guildId) {
  const all = new Set(COLLECTIBLE.map((c) => c.id));
  return buildDeckIds(guildId, all);
}
