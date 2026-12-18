// Lanternfall Duel — the night-market ladder, achievements and save data.
// Progression is deliberately simple and readable: beat a stall keeper to
// unlock the next one plus a named card, and every stat the achievements
// watch is a plain counter in the save object.

export const LADDER = [
  { id: 'lad1', name: 'Old Fen, Dumpling King', guild: 'neutral', hp: 24, skill: 0,
    title: 'Stall 1 · Soup Row', rewardCard: 'n11', coins: 60,
    intro: 'Win a bowl, win a duel. House rules.',
    taunt: 'Steam in your eyes, friend. Happens to everyone.',
    defeatLine: 'Bah! Take the dragon lantern. It eats too much anyway.' },
  { id: 'lad2', name: 'Pip the Spark Runner', guild: 'ember', hp: 26, skill: 0,
    title: 'Stall 2 · Firecracker Alley', rewardCard: 'e08', coins: 80,
    intro: 'Catch me and I will sit still for a duel. Maybe.',
    taunt: 'Too slow! The whole alley saw that.',
    defeatLine: 'Fine, fine — the Phoenix Kite is yours. Do not crash it.' },
  { id: 'lad3', name: 'Widow An, Net Mender', guild: 'tide', hp: 28, skill: 1,
    title: 'Stall 3 · Canal Steps', rewardCard: 't08', coins: 100,
    intro: 'The river gives back everything, eventually. Even losers.',
    taunt: 'The current takes the impatient first.',
    defeatLine: 'Hm. The Leviathan likes you. That is rare, and expensive.' },
  { id: 'lad4', name: 'Brother Moss', guild: 'thorn', hp: 30, skill: 1,
    title: 'Stall 4 · Herb Garden Gate', rewardCard: 'h07', coins: 120,
    intro: 'Sit. Breathe. Then try to move my hedge.',
    taunt: 'Roots win. They always have.',
    defeatLine: 'The Elder Treant bows to you. I did not teach it that.' },
  { id: 'lad5', name: 'The Comet Twins', guild: 'star', hp: 30, skill: 1,
    title: 'Stall 5 · Rooftop Observatory', rewardCard: 's07', coins: 140,
    intro: 'We already read how this ends. Twice.',
    taunt: 'The stars filed your defeat under “expected”.',
    defeatLine: 'The Oracle insists on following you now. Good luck.' },
  { id: 'lad6', name: 'Captain Yara, Night Watch', guild: 'neutral', hp: 33, skill: 2,
    title: 'Stall 6 · Lantern Gate', rewardCard: 'n13', coins: 170,
    intro: 'Curfew duel. Loser walks home in the dark.',
    taunt: 'Gate stays shut. So does your luck.',
    defeatLine: 'Feast is on the Watch tonight. You earned the table.' },
  { id: 'lad7', name: 'Sister Cinder Herself', guild: 'ember', hp: 35, skill: 2,
    title: 'Stall 7 · The Burning Stage', rewardCard: 'e09', coins: 220,
    intro: 'You play with my guild’s fire. Show me you deserve it.',
    taunt: 'Ashes. I expected a longer show.',
    defeatLine: 'Take my stage name, little flame. Burn brighter.' },
  { id: 'lad8', name: 'The Lantern Keeper', guild: 'star', hp: 38, skill: 2,
    title: 'Stall 8 · The First Lantern', rewardCard: 'n14', coins: 400,
    intro: 'One duel before dawn. The market itself is watching.',
    taunt: 'Dawn comes. The lanterns go out. So do you.',
    defeatLine: 'The First Lantern chooses you. Light the way home.' },
];

export const DIFFICULTIES = [
  { id: 0, name: 'Casual', blurb: 'AI plays loose, skips lethal math', aiHpBonus: -4, aiSkill: 0 },
  { id: 1, name: 'Duelist', blurb: 'AI trades well and hunts your hero', aiHpBonus: 0, aiSkill: 1 },
  { id: 2, name: 'Lantern Master', blurb: 'AI plans two turns and never wastes burn', aiHpBonus: 4, aiSkill: 2 },
];

// Each achievement watches one counter (or a derived value) in the save.
export const ACHIEVEMENTS = [
  { id: 'first-win', name: 'First Lantern Lit', glyph: '🏮', goal: 1, stat: 'wins',
    blurb: 'Win your first duel.' },
  { id: 'five-wins', name: 'Market Regular', glyph: '🥟', goal: 5, stat: 'wins',
    blurb: 'Win 5 duels.' },
  { id: 'ladder-half', name: 'Halfway to Dawn', glyph: '☾', goal: 4, stat: 'ladderCleared',
    blurb: 'Clear 4 ladder stalls.' },
  { id: 'ladder-full', name: 'Keeper of the First Lantern', glyph: '☀', goal: 8, stat: 'ladderCleared',
    blurb: 'Clear all 8 ladder stalls.' },
  { id: 'card-slinger', name: 'Card Slinger', glyph: '🃏', goal: 100, stat: 'cardsPlayed',
    blurb: 'Play 100 cards.' },
  { id: 'spellweaver', name: 'Spellweaver', glyph: '✦', goal: 40, stat: 'spellsCast',
    blurb: 'Cast 40 spells.' },
  { id: 'army', name: 'Raise the Stalls', glyph: '♟', goal: 60, stat: 'minionsSummoned',
    blurb: 'Summon 60 minions.' },
  { id: 'heavy-hitter', name: 'Heavy Hitter', glyph: '✸', goal: 300, stat: 'damageDealt',
    blurb: 'Deal 300 damage in total.' },
  { id: 'perfect', name: 'Untouched', glyph: '◎', goal: 1, stat: 'perfectWins',
    blurb: 'Win a duel at full Health.' },
  { id: 'comeback', name: 'Last Ember', glyph: '♨', goal: 1, stat: 'comebackWins',
    blurb: 'Win a duel with 5 or less Health left.' },
  { id: 'collector', name: 'Full Collection', glyph: '★', goal: 50, stat: 'unlockedCount',
    blurb: 'Unlock all 50 collectible cards.' },
  { id: 'hero-power', name: 'Guild Oath', glyph: '◆', goal: 30, stat: 'heroPowers',
    blurb: 'Use your hero power 30 times.' },
];

const SAVE_KEY = 'lanternfall-duel-save-v1';

export function freshSave() {
  return {
    wins: 0, losses: 0, coins: 0, cardsPlayed: 0, spellsCast: 0,
    minionsSummoned: 0, damageDealt: 0, heroPowers: 0,
    perfectWins: 0, comebackWins: 0,
    ladderCleared: 0, unlocked: [], achievements: [],
    guild: 'ember', difficulty: 1, volume: 0.7, muted: false, animations: true,
  };
}

// localStorage can throw (private mode, file:// quirks); the game must still
// run, so every access is wrapped and falls back to an in-memory save.
let memorySave = null;
export function loadSave() {
  if (memorySave) return memorySave;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    memorySave = raw ? { ...freshSave(), ...JSON.parse(raw) } : freshSave();
  } catch {
    memorySave = freshSave();
  }
  return memorySave;
}

export function persistSave(save) {
  memorySave = save;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* keep playing */ }
}

export function achievementProgress(save, unlockedCount) {
  const stats = { ...save, unlockedCount };
  return ACHIEVEMENTS.map((a) => ({
    ...a,
    value: Math.min(stats[a.stat] ?? 0, a.goal),
    done: (stats[a.stat] ?? 0) >= a.goal,
  }));
}

// Returns the achievements that flipped to done since the last check and
// records them on the save so each one only celebrates once.
export function claimNewAchievements(save, unlockedCount) {
  const fresh = achievementProgress(save, unlockedCount)
    .filter((a) => a.done && !save.achievements.includes(a.id));
  for (const a of fresh) save.achievements.push(a.id);
  return fresh;
}
