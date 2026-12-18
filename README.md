# 🏮 Lanternfall Duel — Night Market Card Battle

![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/k1ubbh0ppers/lanternfall-duel-card-game/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/k1ubbh0ppers/lanternfall-duel-card-game/reward.svg)

A complete turn-based card battler set in a midnight night market, built for
the [make.fun "best card game" bounty](https://make.fun/c/best-card-game-20261218-0000).
Pick one of **five guilds**, climb a **twelve-stall ladder** of market
duelists with boss mechanics, open packs, complete a **90-card collection**,
and light the First Lantern before dawn.

Pure static site: no build step, no network requests, no external fonts,
images or audio files. Open `game/index.html` in any desktop browser, or
serve the folder:

```sh
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080
```

## What's new in v2

- **Fifth guild — ☾ Moon**: silver-blue shield / rebirth / return control,
  led by Lunette, the Veiled Broker.
- **90 cards** (15 per guild + 15 neutral market hires), up from 50.
- **Four new keywords**, all fully implemented in the engine:
  **Echo ◎** (a cheaper copy returns to hand), **Combo ✦** (bonus when it is
  not your first card this turn), **Pierce ➤** (excess combat damage spears
  the hero, ignoring Armor), **Rebirth ☾** (revives once at 1 Health) —
  alongside Rush, Guard, Shield, Drain, Venom and Chill. Keywords are
  double-coded with a coloured shape chip plus the word, so the board reads
  clearly in thumbnails and for colour-blind players.
- **12-stall ladder** (was 8) with boss mechanics: per-turn summoners,
  spellward (hero immune to spell damage), enrage below half Health,
  armored, greedy draw and feast healing.
- **Three new modes**: **Endless Arena** (win streaks vs ever-stronger
  rivals, scaling rewards), **Daily Challenge** (date-seeded boss, 150 gold),
  and **Draft** (pick 1 of 3 twelve times; each pick enters your deck twice).
- **Progression**: gold, XP and duelist levels, card packs (reveal 3, keep 1),
  a filterable collection page (guild × rarity), and **22 achievements**.
- **Battle feel**: fan-spread hand with hover zoom, fly-in and slam-in card
  animations, attack lunges, screen shake, big damage floaters, a combo
  counter, turn banners, rising lanterns on victory, a greyed board on
  defeat, visible enemy hand backs, and synthesized WebAudio effects plus
  ambient market plucks (mutable).
- **Poster title screen**: five guild cards with hero powers, six mode
  entrances, a live stats strip and the full ladder path at a glance.

## The five guilds

| Guild | Style | Hero power (2 mana) |
| --- | --- | --- |
| ♨ **Ember** | Direct damage, Rush, Pierce | Kindle Spark — deal 2 damage to any target |
| ≈ **Tide** | Card draw, Freeze, bounce | Cold Current — draw a card, Freeze the strongest enemy minion |
| ❧ **Thorn** | Armor, Venom, growth | Barkskin Rite — gain 3 Armor, a friendly minion gains +1/+1 |
| ★ **Star** | Combo, discounts, Echo | Falling Star — your next card this turn costs 2 less |
| ☾ **Moon** | Shield, Rebirth, return | Moonveil — a friendly minion gains Shield and +0/+2 |

Plus 15 neutral night-market hires anyone can draft into their 30-card deck.

## How to play

- Heroes start at 30 Health (bosses have more). Reduce the rival to 0.
- Gain a Mana crystal each turn (up to 10) and draw a card.
- Click a glowing card to play it; targeted cards ask for a highlighted
  target next. Green-ringed minions can attack — click one, then its victim.
  Guard minions must be attacked first. Esc cancels a selection, **E** ends
  the turn.
- Win duels for gold and XP, spend gold on packs, clear stalls to unlock
  signature cards, and chase achievements.

## Structure

- `game/index.html` — page shell and all CSS (poster title, battle table,
  cards, overlays, animations).
- `game/src/cards.js` — 90 cards, 5 guilds + neutrals, keyword definitions,
  deck builder. Cards are plain data (`fx`/`n`/`n2`/`target`).
- `game/src/campaign.js` — 12-stall ladder with boss mechanics, difficulties,
  22 achievements, save shape, level curve.
- `game/src/main.js` — engine (Echo/Combo/Pierce/Rebirth, fatigue, armor,
  freeze, boss mechanics), AI turn driver, all screens and input, plus
  screenshot staging.
- `game/src/ai.js` — opponent scoring: guild personalities, trade/face
  evaluation, lethal checks, three skill levels.
- `game/src/render.js` — card/minion/hero HTML builders and the animated
  lantern-market canvas background.
- `game/src/audio.js` — synthesized WebAudio effects and ambience.

Progress (gold, XP, collection, ladder, achievements) is saved in
`localStorage`; nothing leaves the browser.

## Screenshot staging

Deterministic scenes for captures, e.g. at 1280×680:

- `game/index.html?shot=title` — poster title with rich profile stats
- `game/index.html?shot=battle` — mid-duel: 5v5 board, 6-card fan hand,
  combo ×3, selected attacker, Guard targets highlighted
- `game/index.html?shot=victory` — victory overlay with rising lanterns
- `game/index.html?shot=defeat` — greyed board, defeat overlay
- `game/index.html?shot=collection` — full 90-card collection grid
- `game/index.html?shot=draft` / `?shot=pack` — draft picks / pack reveal

Staged scenes never write to the real save.
