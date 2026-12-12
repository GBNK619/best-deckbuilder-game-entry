# best-deckbuilder-game-entry

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/GBNK619/best-deckbuilder-game-entry/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/GBNK619/best-deckbuilder-game-entry/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

# Ember Ledger

**36 cards · 12 floors · 10 foes · 8 relics.** A seeded roguelike deckbuilder in vanilla
JavaScript. You are the Ledgerkeeper, climbing a vault of banked embers one written debt at a
time. Draft your deck fight by fight, read each foe's honest intent badge, and settle the
account with **THE AUDITOR** on floor 12.

## Features

- **Seeded runs** — the same seed always deals the same map, foes, drafts and shops
  (mulberry32 RNG). The seed is shown on screen and editable on the title screen.
- **Branching 12-floor map** — battle, elite, rest, shop and event rooms, ending in a boss
  room. Pick your path after every room; the map is also one keypress away mid-fight.
- **Real deckbuilder combat** — 3 Energy per turn, a fanned hand of 5, draw / discard /
  exhaust piles, Block, and a combat log.
- **36 distinct cards** across Attack / Skill / Power and common / uncommon / rare, costs
  0–3, every one with an upgraded (+) version. You start with 10 cards including the
  signature *Ledgerkeeper's Brand*.
- **10 foes** drawn as inline SVG, 1–3 per fight, each with a big **intent badge**
  (attack / defend / buff / debuff / poison / heal) that honestly shows its next move.
  Enemy HP and damage scale as you climb; elites drop relics; the boss gains Strength
  at half health.
- **Statuses** — Vulnerable, Weak, Strength, Poison, Block, Thorns and Regeneration,
  with hover tooltips.
- **Drafting** — after each won fight choose 1 of 3 cards (or skip), collect gold, and
  sometimes claim a relic or potion. **8 passive relics** with real effects and
  **4 usable potions**.
- **Rooms with decisions** — rest sites (heal *or* upgrade a card), shops (buy cards,
  relics and potions, or pay to remove a card), and 3 event rooms with 3 choices each.
- **Win and lose screens** with full run stats, final deck list, seed and score; restart
  the same seed or roll a new one.
- **Synthesized sound** — WebAudio blips for cards, hits, blocks, drafts, victory and
  defeat. No audio files, mutable, starts only after your first click.
- **No external assets at all** — no fonts, images or network requests. Works offline.

## How to play

- **Click a card** to play it. Targeted cards highlight valid foes — then **click a foe**.
  Single-foe fights auto-target. Unplayable cards dim when you lack Energy.
- Keys **1–9** play the matching card, **E** or **Space** ends your turn, **M** toggles
  the map, **?** opens help, **Esc** cancels targeting.
- Read the intent badges: if a foe will hit for 14, that is exactly what it will do.
  Spend Block, Weak and Vulnerable accordingly.
- Draft lean: skipping a card is often stronger than taking one. Remove your weakest
  cards at shops when you can afford it.

## How to run

Open `game/index.html` in a browser, or serve the folder with any static server, e.g.
`npx serve game` (some browsers only load ES modules over http, so serving is the
reliable route). To build the make.fun dossier instead:

```sh
MAKEFUN_OUTPUT_DIR=./out node main.ts
```

Seeded runs and screenshot poses are URL-driven and fully deterministic:

- `game/index.html?seed=7` — title screen with seed 7
- `?shot=start&seed=7` — cover: title over a live floor-5 board
- `?shot=play&seed=7` — mid-combat with statuses, relics and a rare card in hand
- `?shot=return&seed=7` — vault map with a 3-card draft
- `?shot=end&seed=7` — victory screen with stats and final deck

## Tech notes

Vanilla HTML/CSS/ES modules, zero dependencies. `game/src/data.js` holds all cards, foes,
relics, potions and events; `game/src/audio.js` synthesizes every sound effect;
`game/src/main.js` is the engine (seeded RNG, map generation, combat, rooms, rendering).
Creatures and the map are inline SVG; cards and layout are DOM for crisp text at 1280×800.

MIT licensed — see [LICENSE](LICENSE).

<sub>Entered on [make.fun](https://make.fun/?ref=7f0qee22&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
