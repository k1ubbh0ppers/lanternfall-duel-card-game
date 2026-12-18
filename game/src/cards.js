// Lanternfall Duel v2 — card pool.
// Plain data only. The engine reads fx / n / n2 / target to resolve spells and
// Surge (battlecry) effects, so new cards rarely need new engine code.

export const KEYWORDS = {
  rush:    { label: 'Rush',    shape: '»', color: '#ffb347', help: 'Can attack the turn it is played.' },
  guard:   { label: 'Guard',   shape: '⬢', color: '#8df35a', help: 'Enemies must attack Guard minions first.' },
  shield:  { label: 'Shield',  shape: '◆', color: '#ffe9a8', help: 'Ignores the first damage it takes.' },
  drain:   { label: 'Drain',   shape: '●', color: '#ff5da2', help: 'Damage it deals heals your hero.' },
  venom:   { label: 'Venom',   shape: '▲', color: '#b6f34d', help: 'Destroys any minion it damages.' },
  chill:   { label: 'Chill',   shape: '✳', color: '#7fe7ff', help: 'Freezes minions it damages.' },
  echo:    { label: 'Echo',    shape: '◎', color: '#c9b8ff', help: 'When played, add a cheaper copy to your hand.' },
  combo:   { label: 'Combo',   shape: '✦', color: '#ffd166', help: 'Stronger if you played another card this turn.' },
  pierce:  { label: 'Pierce',  shape: '➤', color: '#ff8a5c', help: 'Excess combat damage hits the enemy hero and ignores Armor.' },
  rebirth: { label: 'Rebirth', shape: '☾', color: '#a8c8ff', help: 'Returns to life once with 1 Health.' },
};

export const GUILDS = {
  ember: {
    id: 'ember', name: 'Ember', icon: '♨', hero: 'Sera of the Kilns',
    tagline: 'Burn first, bargain later.',
    style: 'Direct damage · Rush · Pierce',
    colors: ['#ff9a3c', '#c33d1e'], deep: '#4a1608',
    power: { name: 'Kindle Spark', cost: 2, text: 'Deal 2 damage to any target.', target: 'any' },
    stats: { atk: 5, ctl: 2, late: 3 },
  },
  tide: {
    id: 'tide', name: 'Tide', icon: '≈', hero: 'Milo the Ferryman',
    tagline: 'The river always collects.',
    style: 'Card draw · Freeze · Bounce',
    colors: ['#2ee6c8', '#1466a8'], deep: '#06283d',
    power: { name: 'Cold Current', cost: 2, text: 'Draw a card. Freeze the strongest enemy minion.', target: 'none' },
    stats: { atk: 2, ctl: 5, late: 4 },
  },
  thorn: {
    id: 'thorn', name: 'Thorn', icon: '❧', hero: 'Old Bramble',
    tagline: 'Every hedge hides a knife.',
    style: 'Armor · Venom · Growth',
    colors: ['#9be15d', '#2e7d32'], deep: '#122b10',
    power: { name: 'Barkskin Rite', cost: 2, text: 'Gain 3 Armor. A friendly minion gains +1/+1.', target: 'none' },
    stats: { atk: 3, ctl: 3, late: 5 },
  },
  star: {
    id: 'star', name: 'Star', icon: '★', hero: 'Vega the Astrologer',
    tagline: 'Luck, but scheduled.',
    style: 'Combo · Discounts · Echo',
    colors: ['#ffd166', '#7b4fd0'], deep: '#241047',
    power: { name: 'Falling Star', cost: 2, text: 'Your next card this turn costs 2 less.', target: 'none' },
    stats: { atk: 4, ctl: 3, late: 3 },
  },
  moon: {
    id: 'moon', name: 'Moon', icon: '☾', hero: 'Lunette, Veiled Broker',
    tagline: 'What the moon returns, keep.',
    style: 'Shield · Rebirth · Return',
    colors: ['#cfe4ff', '#5a6fd6'], deep: '#141c44',
    power: { name: 'Moonveil', cost: 2, text: 'Give a friendly minion Shield and +0/+2. (No minion: gain 2 Armor.)', target: 'none' },
    stats: { atk: 2, ctl: 4, late: 5 },
  },
  neutral: {
    id: 'neutral', name: 'Market', icon: '🏮', hero: '—',
    tagline: 'Anyone can hire the stalls.',
    style: 'Flexible hires for every deck',
    colors: ['#f4c95d', '#8a6a2f'], deep: '#33270e',
    power: { name: '—', cost: 0, text: '', target: 'none' },
    stats: { atk: 3, ctl: 3, late: 3 },
  },
};

export const GUILD_ORDER = ['ember', 'tide', 'thorn', 'star', 'moon'];

// minion helper: id, name, guild, cost, atk, hp, rarity, keywords, glyph,
//                surge fx, n, n2, target, text
const M = (id, name, guild, cost, atk, hp, rarity, kw, glyph, fx, n, n2, target, text) =>
  ({ id, name, guild, cost, type: 'minion', atk, hp, rarity, kw, glyph, fx, n, n2, target, text });
// spell helper: id, name, guild, cost, rarity, glyph, fx, n, n2, target, text
const S = (id, name, guild, cost, rarity, glyph, fx, n, n2, target, text) =>
  ({ id, name, guild, cost, type: 'spell', atk: 0, hp: 0, rarity, kw: [], glyph, fx, n, n2, target, text });

export const CARDS = [
  // ---------------- EMBER — fire, rush, pierce ----------------
  M('ember-imp', 'Cinder Imp', 'ember', 1, 2, 1, 'common', ['rush'], '🔥', 'none', 0, 0, 'none', 'Rush.'),
  M('ember-cook', 'Skewer Cook', 'ember', 2, 3, 2, 'common', [], '🍢', 'dmg', 1, 0, 'any', 'Surge: deal 1 damage.'),
  M('ember-hound', 'Coal Hound', 'ember', 2, 2, 3, 'common', ['pierce'], '🐕', 'none', 0, 0, 'none', 'Pierce.'),
  M('ember-dancer', 'Flame Dancer', 'ember', 3, 4, 3, 'rare', ['rush', 'combo'], '💃', 'none', 0, 0, 'none', 'Rush. Combo: +2/+2.'),
  M('ember-smith', 'Kiln Smith', 'ember', 3, 3, 4, 'common', [], '🔨', 'buff', 1, 1, 'friendlyMinion', 'Surge: give a friendly minion +1/+1.'),
  M('ember-lancer', 'Ash Lancer', 'ember', 4, 5, 3, 'rare', ['pierce'], '🗡', 'none', 0, 0, 'none', 'Pierce.'),
  M('ember-witch', 'Pepper Witch', 'ember', 4, 3, 5, 'rare', [], '🌶', 'dmg', 2, 0, 'any', 'Surge: deal 2 damage.'),
  M('ember-golem', 'Furnace Golem', 'ember', 5, 5, 6, 'rare', ['guard'], '🗿', 'none', 0, 0, 'none', 'Guard.'),
  M('ember-phoenix', 'Market Phoenix', 'ember', 6, 6, 5, 'epic', ['rebirth', 'rush'], '🦅', 'dmgAllEnemy', 1, 0, 'none', 'Rush. Rebirth. Surge: deal 1 to all enemy minions.'),
  M('ember-dragon', 'Lantern Dragon', 'ember', 8, 8, 8, 'legendary', ['pierce', 'guard'], '🐉', 'dmg', 3, 0, 'any', 'Guard. Pierce. Surge: deal 3 damage.'),
  S('ember-spark', 'Kindled Spark', 'ember', 1, 'common', '✨', 'dmg', 2, 0, 'any', 'Deal 2 damage.'),
  S('ember-oil', 'Hot Oil', 'ember', 2, 'common', '🫗', 'dmg', 3, 0, 'enemyMinion', 'Deal 3 damage to a minion.'),
  S('ember-fan', 'Bellows Fan', 'ember', 3, 'rare', '🪭', 'buffAll', 2, 0, 'none', 'Your minions gain +2 Attack this game.'),
  S('ember-rain', 'Ember Rain', 'ember', 4, 'rare', '🌧', 'dmgAllEnemy', 2, 0, 'none', 'Deal 2 damage to all enemy minions.'),
  S('ember-feast', 'Inferno Feast', 'ember', 6, 'epic', '🍲', 'dmgAll', 3, 0, 'none', 'Deal 3 damage to ALL minions. Draw a card.'),

  // ---------------- TIDE — draw, freeze, bounce ----------------
  M('tide-sprite', 'Puddle Sprite', 'tide', 1, 1, 2, 'common', ['echo'], '💧', 'none', 0, 0, 'none', 'Echo.'),
  M('tide-fisher', 'Net Fisher', 'tide', 2, 2, 3, 'common', [], '🎣', 'draw', 1, 0, 'none', 'Surge: draw a card.'),
  M('tide-crab', 'Ledger Crab', 'tide', 2, 1, 4, 'common', ['guard'], '🦀', 'none', 0, 0, 'none', 'Guard.'),
  M('tide-singer', 'Fog Singer', 'tide', 3, 3, 3, 'rare', ['chill'], '🎤', 'freeze', 0, 0, 'enemyMinion', 'Chill. Surge: Freeze a minion.'),
  M('tide-boat', 'Paper Boat Crew', 'tide', 3, 2, 4, 'common', [], '⛵', 'summon', 2, 2, 'none', 'Surge: summon a 2/2 Sailor.'),
  M('tide-eel', 'Glass Eel', 'tide', 4, 4, 4, 'rare', ['chill', 'drain'], '🐍', 'none', 0, 0, 'none', 'Chill. Drain.'),
  M('tide-oracle', 'Tide Oracle', 'tide', 4, 3, 5, 'rare', [], '🔮', 'draw', 2, 0, 'none', 'Surge: draw 2 cards.'),
  M('tide-turtle', 'Harbor Turtle', 'tide', 5, 3, 8, 'rare', ['guard', 'shield'], '🐢', 'none', 0, 0, 'none', 'Guard. Shield.'),
  M('tide-serpent', 'Monsoon Serpent', 'tide', 6, 6, 6, 'epic', ['chill'], '🌊', 'freezeAll', 1, 0, 'none', 'Chill. Surge: Freeze all enemy minions, deal 1 to them.'),
  M('tide-leviathan', 'First Ferryman', 'tide', 8, 7, 9, 'legendary', ['guard'], '🚣', 'bounce', 0, 0, 'enemyMinion', 'Guard. Surge: return an enemy minion to hand.'),
  S('tide-splash', 'Cold Splash', 'tide', 1, 'common', '💦', 'freeze', 1, 0, 'enemyMinion', 'Freeze a minion and deal 1 damage to it.'),
  S('tide-ledger', 'Smuggled Ledger', 'tide', 2, 'common', '📒', 'draw', 2, 0, 'none', 'Draw 2 cards.'),
  S('tide-undertow', 'Undertow', 'tide', 3, 'rare', '🌀', 'bounce', 0, 0, 'enemyMinion', 'Return an enemy minion to its owner\'s hand.'),
  S('tide-frost', 'Frost Market', 'tide', 4, 'rare', '❄', 'freezeAll', 0, 0, 'none', 'Freeze all enemy minions. Draw a card.'),
  S('tide-tsunami', 'Night Tsunami', 'tide', 7, 'epic', '🌊', 'dmgAllEnemy', 4, 0, 'none', 'Deal 4 damage to all enemy minions.'),

  // ---------------- THORN — armor, venom, growth ----------------
  M('thorn-sprout', 'Alley Sprout', 'thorn', 1, 1, 3, 'common', ['guard'], '🌱', 'none', 0, 0, 'none', 'Guard.'),
  M('thorn-rat', 'Bramble Rat', 'thorn', 2, 2, 2, 'common', ['venom'], '🐀', 'none', 0, 0, 'none', 'Venom.'),
  M('thorn-herbalist', 'Night Herbalist', 'thorn', 2, 2, 3, 'common', [], '🌿', 'heal', 3, 0, 'friendlyAny', 'Surge: restore 3 Health.'),
  M('thorn-boar', 'Hedge Boar', 'thorn', 3, 3, 5, 'common', ['guard'], '🐗', 'none', 0, 0, 'none', 'Guard.'),
  M('thorn-spider', 'Silk Spider', 'thorn', 3, 2, 4, 'rare', ['venom', 'drain'], '🕷', 'none', 0, 0, 'none', 'Venom. Drain.'),
  M('thorn-gardener', 'Rooftop Gardener', 'thorn', 4, 4, 5, 'rare', [], '🪴', 'buff', 2, 2, 'friendlyMinion', 'Surge: give a friendly minion +2/+2.'),
  M('thorn-wolf', 'Thorn Wolf', 'thorn', 4, 5, 4, 'rare', ['rush'], '🐺', 'none', 0, 0, 'none', 'Rush.'),
  M('thorn-treant', 'Stall Treant', 'thorn', 5, 4, 8, 'rare', ['guard', 'rebirth'], '🌳', 'armor', 3, 0, 'none', 'Guard. Rebirth. Surge: gain 3 Armor.'),
  M('thorn-queen', 'Venom Matriarch', 'thorn', 6, 5, 7, 'epic', ['venom'], '👸', 'summon', 2, 3, 'none', 'Venom. Surge: summon a 2/3 Venomling with Venom.'),
  M('thorn-ancient', 'The Old Hedge', 'thorn', 8, 7, 10, 'legendary', ['guard', 'drain'], '🌲', 'armor', 6, 0, 'none', 'Guard. Drain. Surge: gain 6 Armor.'),
  S('thorn-bark', 'Bark Plating', 'thorn', 1, 'common', '🪵', 'armor', 4, 0, 'none', 'Gain 4 Armor.'),
  S('thorn-growth', 'Wild Growth', 'thorn', 2, 'common', '🌿', 'buff', 2, 3, 'friendlyMinion', 'Give a minion +2/+3.'),
  S('thorn-spores', 'Sleep Spores', 'thorn', 3, 'rare', '🍄', 'freezeAll', 1, 0, 'none', 'Freeze all enemy minions and deal 1 to them.'),
  S('thorn-venom', 'Concentrated Venom', 'thorn', 4, 'rare', '🧪', 'destroy', 0, 0, 'enemyMinion', 'Destroy an enemy minion.'),
  S('thorn-bloom', 'Midnight Bloom', 'thorn', 5, 'epic', '🌸', 'buffAllFull', 2, 2, 'none', 'Your minions gain +2/+2. Gain 4 Armor.'),

  // ---------------- STAR — combo, discounts, echo ----------------
  M('star-moth', 'Comet Moth', 'star', 1, 2, 1, 'common', ['echo'], '🦋', 'none', 0, 0, 'none', 'Echo.'),
  M('star-juggler', 'Lantern Juggler', 'star', 2, 3, 2, 'common', ['combo'], '🤹', 'none', 0, 0, 'none', 'Combo: +2/+2.'),
  M('star-reader', 'Palm Reader', 'star', 2, 2, 3, 'common', [], '🖐', 'draw', 1, 0, 'none', 'Surge: draw a card.'),
  M('star-acrobat', 'Roof Acrobat', 'star', 3, 4, 2, 'rare', ['rush', 'echo'], '🎪', 'none', 0, 0, 'none', 'Rush. Echo.'),
  M('star-broker', 'Wish Broker', 'star', 3, 3, 4, 'rare', [], '🎫', 'discount', 2, 0, 'none', 'Surge: your next card costs 2 less.'),
  M('star-knight', 'Meteor Knight', 'star', 4, 5, 4, 'rare', ['shield', 'combo'], '♞', 'none', 0, 0, 'none', 'Shield. Combo: +2/+2.'),
  M('star-twins', 'Twin Sparks', 'star', 4, 3, 3, 'rare', [], '👯', 'summon', 3, 3, 'none', 'Surge: summon a 3/3 Twin.'),
  M('star-sphinx', 'Riddle Sphinx', 'star', 5, 5, 6, 'epic', ['guard'], '🦁', 'draw', 1, 0, 'none', 'Guard. Surge: draw a card.'),
  M('star-comet', 'Living Comet', 'star', 6, 7, 5, 'epic', ['rush', 'pierce'], '☄', 'none', 0, 0, 'none', 'Rush. Pierce.'),
  M('star-vega', 'Vega Unbound', 'star', 8, 8, 7, 'legendary', ['echo', 'shield'], '🌟', 'discount', 4, 0, 'none', 'Echo. Shield. Surge: your next card costs 4 less.'),
  S('star-lucky', 'Lucky Coin Trick', 'star', 0, 'common', '🪙', 'mana', 1, 0, 'none', 'Gain 1 Mana this turn.'),
  S('star-shooting', 'Shooting Star', 'star', 2, 'common', '🌠', 'dmg', 3, 0, 'any', 'Deal 3 damage. Combo: deal 5 instead.'),
  S('star-fortune', 'Fortune Telling', 'star', 3, 'rare', '🃏', 'draw', 2, 0, 'none', 'Draw 2 cards. Combo: draw 3 instead.'),
  S('star-alignment', 'Star Alignment', 'star', 4, 'rare', '✨', 'buffAllFull', 1, 2, 'none', 'Your minions gain +1/+2 and Shield.'),
  S('star-supernova', 'Pocket Supernova', 'star', 7, 'epic', '💥', 'dmgAll', 4, 0, 'none', 'Deal 4 damage to ALL minions.'),

  // ---------------- MOON — shield, rebirth, return (NEW in v2) ----------------
  M('moon-acolyte', 'Veiled Acolyte', 'moon', 1, 1, 3, 'common', ['shield'], '🌙', 'none', 0, 0, 'none', 'Shield.'),
  M('moon-cat', 'Rooftop Cat', 'moon', 2, 3, 2, 'common', ['rebirth'], '🐈', 'none', 0, 0, 'none', 'Rebirth.'),
  M('moon-moth', 'Moon Moth', 'moon', 2, 2, 3, 'common', ['echo', 'drain'], '🦋', 'none', 0, 0, 'none', 'Echo. Drain.'),
  M('moon-warden', 'Gate Warden', 'moon', 3, 2, 6, 'common', ['guard', 'shield'], '🛡', 'none', 0, 0, 'none', 'Guard. Shield.'),
  M('moon-mirror', 'Mirror Dancer', 'moon', 3, 3, 4, 'rare', ['combo'], '🪞', 'bounceOwn', 0, 0, 'none', 'Combo: +2/+2. Surge: return your cheapest other minion to hand.'),
  M('moon-priestess', 'Tide Priestess', 'moon', 4, 3, 6, 'rare', [], '🕯', 'shieldAll', 0, 2, 'none', 'Surge: your minions gain Shield and +0/+2.'),
  M('moon-wolf', 'Silver Wolf', 'moon', 4, 5, 4, 'rare', ['rush', 'drain'], '🐺', 'none', 0, 0, 'none', 'Rush. Drain.'),
  M('moon-golem', 'Moonstone Golem', 'moon', 5, 4, 7, 'rare', ['guard', 'rebirth'], '💎', 'none', 0, 0, 'none', 'Guard. Rebirth.'),
  M('moon-oracle', 'Eclipse Oracle', 'moon', 6, 5, 7, 'epic', ['shield'], '🌑', 'draw', 2, 0, 'none', 'Shield. Surge: draw 2 cards, gain 3 Armor.'),
  M('moon-queen', 'The Veiled Queen', 'moon', 8, 7, 8, 'legendary', ['rebirth', 'shield', 'drain'], '👑', 'shieldAll', 1, 1, 'none', 'Shield. Drain. Rebirth. Surge: your minions gain +1/+1 and Shield.'),
  S('moon-veil', 'Moonveil Charm', 'moon', 1, 'common', '🧿', 'buff', 0, 3, 'friendlyMinion', 'Give a minion +0/+3 and Shield.'),
  S('moon-return', 'Called Home', 'moon', 2, 'common', '🏠', 'bounce', 0, 0, 'enemyMinion', 'Return an enemy minion to hand. Draw a card.'),
  S('moon-eclipse', 'Brief Eclipse', 'moon', 3, 'rare', '🌘', 'silenceAll', 0, 0, 'none', 'Silence all enemy minions (remove keywords and buffs).'),
  S('moon-blessing', 'Lunar Blessing', 'moon', 4, 'rare', '🌕', 'healHeroDraw', 6, 1, 'none', 'Restore 6 Health to your hero. Draw a card.'),
  S('moon-fall', 'Moonfall', 'moon', 6, 'epic', '🌠', 'dmgAllEnemy', 3, 0, 'none', 'Deal 3 damage to all enemy minions. Gain 4 Armor.'),

  // ---------------- NEUTRAL market hires ----------------
  M('neu-runner', 'Errand Runner', 'neutral', 1, 2, 2, 'common', [], '🏃', 'none', 0, 0, 'none', 'Quick feet, quicker prices.'),
  M('neu-vendor', 'Dumpling Vendor', 'neutral', 2, 2, 4, 'common', [], '🥟', 'heal', 2, 0, 'friendlyAny', 'Surge: restore 2 Health.'),
  M('neu-guard', 'Stall Guard', 'neutral', 2, 2, 4, 'common', ['guard'], '💂', 'none', 0, 0, 'none', 'Guard.'),
  M('neu-thief', 'Pickpocket', 'neutral', 2, 3, 2, 'common', ['combo'], '🕵', 'none', 0, 0, 'none', 'Combo: +2/+2.'),
  M('neu-bard', 'Busking Bard', 'neutral', 3, 3, 4, 'common', [], '🎻', 'draw', 1, 0, 'none', 'Surge: draw a card.'),
  M('neu-blacksmith', 'Itinerant Smith', 'neutral', 3, 4, 3, 'rare', [], '⚒', 'buff', 1, 2, 'friendlyMinion', 'Surge: give a friendly minion +1/+2.'),
  M('neu-gambler', 'Dice Gambler', 'neutral', 3, 5, 2, 'rare', ['rush'], '🎲', 'none', 0, 0, 'none', 'Rush.'),
  M('neu-medic', 'Lantern Medic', 'neutral', 4, 3, 6, 'rare', ['drain'], '🩺', 'heal', 4, 0, 'friendlyAny', 'Drain. Surge: restore 4 Health.'),
  M('neu-ogre', 'Market Ogre', 'neutral', 5, 6, 6, 'common', [], '👹', 'none', 0, 0, 'none', 'Pays in full. Eventually.'),
  M('neu-assassin', 'Rooftop Assassin', 'neutral', 5, 4, 4, 'epic', ['venom', 'rush'], '🥷', 'none', 0, 0, 'none', 'Rush. Venom.'),
  M('neu-giant', 'Paper Giant', 'neutral', 6, 7, 7, 'rare', ['guard'], '🎎', 'none', 0, 0, 'none', 'Guard.'),
  M('neu-keeper', 'First Lantern Keeper', 'neutral', 7, 6, 9, 'legendary', ['guard', 'shield'], '🏮', 'armor', 5, 0, 'none', 'Guard. Shield. Surge: gain 5 Armor.'),
  S('neu-snack', 'Midnight Snack', 'neutral', 1, 'common', '🍜', 'healHeroDraw', 4, 0, 'none', 'Restore 4 Health to your hero.'),
  S('neu-firework', 'Pocket Firework', 'neutral', 2, 'common', '🎆', 'dmg', 2, 0, 'any', 'Deal 2 damage. Draw a card.'),
  S('neu-festival', 'Festival Surge', 'neutral', 4, 'rare', '🎏', 'buffAllFull', 1, 1, 'none', 'Your minions gain +1/+1. Draw a card.'),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const RARITY_ORDER = { common: 0, rare: 1, epic: 2, legendary: 3 };
export const RARITY_LABEL = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };

// Deck recipe: every guild card twice-ish, padded with neutrals to 30.
// Weighted so cheap cards show up early and legendaries stay special.
export function buildDeckIds(guildId, rand) {
  const own = CARDS.filter((c) => c.guild === guildId);
  const neutral = CARDS.filter((c) => c.guild === 'neutral');
  const bag = [];
  for (const c of own) {
    bag.push(c.id);
    if (c.rarity === 'common' || c.rarity === 'rare') bag.push(c.id);
  }
  for (const c of neutral) {
    bag.push(c.id);
    if (c.rarity === 'common') bag.push(c.id);
  }
  // shuffle with supplied rand, then take a curve-friendly 30
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  const deck = [];
  const cheap = bag.filter((id) => CARD_BY_ID[id].cost <= 3);
  const rest = bag.filter((id) => CARD_BY_ID[id].cost > 3);
  deck.push(...cheap.slice(0, 14), ...rest.slice(0, 16));
  while (deck.length < 30) deck.push(bag[deck.length % bag.length]);
  return deck.slice(0, 30);
}
