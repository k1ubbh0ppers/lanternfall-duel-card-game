// Lanternfall Duel v2 — ladder, modes data, achievements, save shape.

export const DIFFICULTIES = [
  { id: 'casual', name: 'Casual', skill: 0, blurb: 'Friendly stalls, forgiving plays.' },
  { id: 'duelist', name: 'Duelist', skill: 1, blurb: 'Trades well, hunts lethal.' },
  { id: 'master', name: 'Lantern Master', skill: 2, blurb: 'Plans combos, punishes greed.' },
];

// mechanic: none | summoner (token each turn) | spellward (hero immune to
// spell/hero-power damage) | enrage (+1 Attack to minions while boss < half)
// | armored (starts with armor, gains 1/turn) | greedy (draws extra card)
// | mirror (copies your hero power guild) | feast (heals 2 each turn)
export const LADDER = [
  { id: 'stall-01', name: 'Pip the Dumpling Kid', title: 'Stall 1 · Dumpling Row', guild: 'neutral', hp: 24, skill: 0, mechanic: 'none', reward: 60, glyph: '🥟', taunt: 'First bowl is free. The duel is not.' },
  { id: 'stall-02', name: 'Sera of the Kilns', title: 'Stall 2 · Ember Kilns', guild: 'ember', hp: 28, skill: 0, mechanic: 'none', reward: 70, glyph: '♨', taunt: 'Mind the sparks, challenger.' },
  { id: 'stall-03', name: 'Milo the Ferryman', title: 'Stall 3 · Canal Steps', guild: 'tide', hp: 30, skill: 1, mechanic: 'greedy', reward: 80, glyph: '≈', taunt: 'The river always collects its fare.' },
  { id: 'stall-04', name: 'Old Bramble', title: 'Stall 4 · Hedge Maze', guild: 'thorn', hp: 32, skill: 1, mechanic: 'armored', reward: 90, glyph: '❧', taunt: 'Push through the hedge, if you can.' },
  { id: 'stall-05', name: 'Vega the Astrologer', title: 'Stall 5 · Star Terrace', guild: 'star', hp: 32, skill: 1, mechanic: 'none', reward: 100, glyph: '★', taunt: 'I already read how this ends.' },
  { id: 'stall-06', name: 'Lunette, Veiled Broker', title: 'Stall 6 · Moon Arcade', guild: 'moon', hp: 34, skill: 1, mechanic: 'feast', reward: 110, glyph: '☾', taunt: 'Everything returns. Even you.' },
  { id: 'stall-07', name: 'Captain Cinder', title: 'Stall 7 · Firework Barge', guild: 'ember', hp: 36, skill: 2, mechanic: 'enrage', reward: 130, glyph: '🎆', taunt: 'Light the fuse and hold on!' },
  { id: 'stall-08', name: 'The Drowned Choir', title: 'Stall 8 · Flooded Chapel', guild: 'tide', hp: 38, skill: 2, mechanic: 'summoner', reward: 140, glyph: '🌊', taunt: 'We sing. The water rises.' },
  { id: 'stall-09', name: 'Venom Matriarch', title: 'Stall 9 · Silk Greenhouse', guild: 'thorn', hp: 40, skill: 2, mechanic: 'spellward', reward: 160, glyph: '🕷', taunt: 'Your spells slide off my silk.' },
  { id: 'stall-10', name: 'The Comet Twins', title: 'Stall 10 · Rooftop Circus', guild: 'star', hp: 40, skill: 2, mechanic: 'greedy', reward: 180, glyph: '☄', taunt: 'Two of us. One of you. Do the math.' },
  { id: 'stall-11', name: 'The Veiled Queen', title: 'Stall 11 · Eclipse Court', guild: 'moon', hp: 44, skill: 2, mechanic: 'summoner', reward: 220, glyph: '👑', taunt: 'Kneel, or be returned to the dark.' },
  { id: 'stall-12', name: 'Keeper of the First Lantern', title: 'Final Stall · Dawn Gate', guild: 'neutral', hp: 50, skill: 2, mechanic: 'enrage', reward: 350, glyph: '🏮', taunt: 'Light it yourself, if your hands stop shaking.' },
];

export const MECHANIC_LABEL = {
  none: '', summoner: 'Summons a 2/2 Lantern Wisp every turn',
  spellward: 'Boss hero is immune to spell damage', enrage: 'Enrage: minions +1 Attack below half Health',
  armored: 'Starts armored, gains Armor each turn', greedy: 'Draws an extra card each turn',
  feast: 'Restores 2 Health each turn', mirror: 'Mirrors your guild',
};

export const ACHIEVEMENTS = [
  { id: 'first-win', name: 'First Lantern Lit', desc: 'Win any duel.', stat: 'wins', goal: 1, icon: '🏮' },
  { id: 'wins-10', name: 'Market Regular', desc: 'Win 10 duels.', stat: 'wins', goal: 10, icon: '🎪' },
  { id: 'wins-30', name: 'Night Market Legend', desc: 'Win 30 duels.', stat: 'wins', goal: 30, icon: '🌟' },
  { id: 'ladder-4', name: 'Four Stalls Down', desc: 'Clear ladder stall 4.', stat: 'ladderCleared', goal: 4, icon: '🥟' },
  { id: 'ladder-8', name: 'Deep Market', desc: 'Clear ladder stall 8.', stat: 'ladderCleared', goal: 8, icon: '🌊' },
  { id: 'ladder-12', name: 'Dawn Gate Open', desc: 'Beat the First Lantern Keeper.', stat: 'ladderCleared', goal: 12, icon: '🌅' },
  { id: 'dmg-100', name: 'Heavy Hitter', desc: 'Deal 100 damage to enemy heroes.', stat: 'heroDamage', goal: 100, icon: '💥' },
  { id: 'dmg-500', name: 'Demolition Crew', desc: 'Deal 500 damage to enemy heroes.', stat: 'heroDamage', goal: 500, icon: '🧨' },
  { id: 'cards-100', name: 'Card Slinger', desc: 'Play 100 cards.', stat: 'cardsPlayed', goal: 100, icon: '🃏' },
  { id: 'cards-400', name: 'Sleeve Wizard', desc: 'Play 400 cards.', stat: 'cardsPlayed', goal: 400, icon: '🎩' },
  { id: 'combo-5', name: 'Combo Cook', desc: 'Play 5 cards in a single turn.', stat: 'bestCombo', goal: 5, icon: '✦' },
  { id: 'combo-8', name: 'Festival Frenzy', desc: 'Play 8 cards in a single turn.', stat: 'bestCombo', goal: 8, icon: '🎏' },
  { id: 'echo-10', name: 'Echo Chamber', desc: 'Trigger Echo 10 times.', stat: 'echoes', goal: 10, icon: '◎' },
  { id: 'rebirth-5', name: 'Nine Lives', desc: 'Trigger Rebirth 5 times.', stat: 'rebirths', goal: 5, icon: '☾' },
  { id: 'pierce-30', name: 'Through the Stall', desc: 'Deal 30 Pierce damage to heroes.', stat: 'pierceDamage', goal: 30, icon: '➤' },
  { id: 'packs-5', name: 'Pack Rat', desc: 'Open 5 card packs.', stat: 'packsOpened', goal: 5, icon: '🎁' },
  { id: 'collect-45', name: 'Half the Market', desc: 'Collect 45 different cards.', stat: 'collectionSize', goal: 45, icon: '📒' },
  { id: 'collect-90', name: 'Complete Collection', desc: 'Collect all 90 cards.', stat: 'collectionSize', goal: 90, icon: '👑' },
  { id: 'endless-5', name: 'Endless Appetite', desc: 'Win 5 Endless Arena duels in a row.', stat: 'endlessBest', goal: 5, icon: '♾' },
  { id: 'daily-3', name: 'Daily Devotee', desc: 'Win 3 Daily Challenges.', stat: 'dailyWins', goal: 3, icon: '📅' },
  { id: 'draft-1', name: 'Draft Debut', desc: 'Win a duel with a drafted deck.', stat: 'draftWins', goal: 1, icon: '🎲' },
  { id: 'level-5', name: 'Seasoned Duelist', desc: 'Reach level 5.', stat: 'level', goal: 5, icon: '⭐' },
];

export function defaultSave() {
  return {
    gold: 240, xp: 0, wins: 0, losses: 0, ladderCleared: 0,
    heroDamage: 0, cardsPlayed: 0, bestCombo: 0, echoes: 0, rebirths: 0,
    pierceDamage: 0, packsOpened: 0, endlessBest: 0, endlessStreak: 0,
    dailyWins: 0, draftWins: 0, lastDailyWin: '',
    collection: {}, // cardId -> copies owned
    guild: 'ember', difficulty: 'duelist', muted: false,
  };
}

export function levelOf(xp) {
  // level n needs 100 * n*(n-1)/2 cumulative xp (gentle curve)
  let lvl = 1;
  while (100 * lvl * (lvl + 1) / 2 <= xp) lvl++;
  const floor = 100 * (lvl - 1) * lvl / 2;
  const ceil = 100 * lvl * (lvl + 1) / 2;
  return { level: lvl, into: xp - floor, span: ceil - floor };
}

export const PACK_COST = 100;
