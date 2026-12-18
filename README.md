# 🏮 Lanternfall Duel — Night Market Card Battle

![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/k1ubbh0ppers/lanternfall-duel-card-game/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/k1ubbh0ppers/lanternfall-duel-card-game/reward.svg)

A complete turn-based card battler set in a midnight night market, built for
the [make.fun "best card game" bounty](https://make.fun/c/best-card-game-20261218-0000).
Pick one of four guilds, climb an eight-stall ladder of market duelists,
unlock all 50 cards, and light the First Lantern before dawn.

Pure static site: no build step, no network requests, no external fonts,
images or audio files. Open `game/index.html` in any desktop browser, or
serve the folder:

```sh
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080
```

## The four guilds

| Guild | Style | Hero power (2 mana) |
| --- | --- | --- |
| ♨ **Ember** | Direct damage & rush | Kindle Spark — deal 2 damage to any target |
| ≈ **Tide** | Draw & freeze control | Cold Current — draw a card, Freeze the strongest enemy minion |
| ❧ **Thorn** | Armor, venom & growth | Barkskin Rite — gain 3 Armor, a friendly minion gains +1/+1 |
| ★ **Star** | Combos & cost discounts | Falling Star — your next card this turn costs 2 less |

Plus 14 neutral night-market hires anyone can draft into their 30-card deck.

## What's inside

- **50 collectible cards** — minions and spells across common / rare / epic /
  legend rarities, each with readable cost, attack, health and rules text.
- **Six keywords, double-coded** (coloured shape + word): ◆ Guard, » Swift,
  ☠ Venom, ◎ Ward, ✦ Surge, ♥ Drain — plus Freeze, Armor and fatigue.
- **Turn-based duels vs AI** with guild personalities (Ember races face,
  Tide freezes and out-draws, Thorn walls up, Star chains discounts) and
  three difficulties: Casual, Duelist, Lantern Master.
- **8-stall ladder**: Old Fen the Dumpling King → … → The Lantern Keeper.
  Each win unlocks the next stall and a named card.
- **Collection screen** (all 50 cards, locked silhouettes), **12
  achievements**, coin purse, win/loss record and lifetime stats, all saved
  in `localStorage`.
- **Full table UI**: opponent hand backs, both boards (5 slots a side),
  mana crystals, deck/grave counts, battle log, damage floaters, card
  flip/slide/hit animations, victory and defeat screens with rewards.
- **Synthesized sound**: WebAudio card plays, attacks, spells, freeze,
  victory/defeat stingers and a pentatonic market ambience — zero audio
  files, with volume/mute/animation settings.
- **Demo mode**: watch an AI-vs-AI exhibition duel from the title screen.

## How to play

1. **Play cards** — click a glowing card (or press `1`–`9`). Targeted
   spells and Surge effects then ask you to click a target.
2. **Attack** — click a ready minion (green ring), then an enemy. ◆ Guard
   minions must be attacked first.
3. **Hero power** — 2 mana, once per turn (`H`).
4. **End turn** — `Space` or the big button. Mana grows by 1 each round,
   up to 10. `Esc` pauses or cancels a selection.

Win by dropping the rival hero to 0 Health. Run out of deck and fatigue
bites harder with every draw.

## Layout

```
game/index.html     page shell + all CSS
game/src/cards.js   guilds, keywords, the 50-card pool, deck building
game/src/campaign.js ladder opponents, achievements, save data
game/src/ai.js      opponent scoring, personalities, difficulty brains
game/src/render.js  card / minion / hero / log HTML builders
game/src/audio.js   WebAudio synthesized effects and ambience
game/src/main.js    state machine, battle rules, screens, input, backdrop
main.ts             packages game/ + screenshots/ into dossier.json
screenshots/        title, mid-duel, victory and defeat renders
```

Deterministic preset scenes for screenshots and smoke tests:
`game/index.html?shot=title|battle|victory|defeat&seed=1`.

## Packaging check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/game, out/screenshots and out/dossier.json
```
