# Ember Ledger — design & strategy note

## Cover-first rationale

The first screenshot is the pitch, so the title screen is not an empty menu: the wordmark
sits over a live floor-5 combat board — three foes with intent badges, a fanned hand of
five readable cards including a rare, the big Energy orb, HP/Block counters, draw and
discard counts, the 12-floor mini-map and the combat log. A judge scanning a contact sheet
can see the genre, the density and the scope in one frame, and the same board is what the
player actually plays on after pressing Begin. Type is deliberately oversized (74px title,
17px intent badges, 30px resource counters) and contrast is high (parchment on soot,
ember orange accents) so every number survives being shrunk to thumbnail size.

## Countable scope (all verifiable in `game/src/data.js`)

- **36 cards** — 18 common, 12 uncommon, 6 rare; Attack/Skill/Power; costs 0–3; each has
  an upgraded (+) version defined beside the base card.
- **12 floors** — branching node map (battle / elite / rest / shop / event), boss on floor 12.
- **10 foes** — 3 tier-1, 4 tier-2, 2 elites, 1 boss, each an inline-SVG creature with a
  fixed intent cycle.
- **8 relics**, **4 potions**, **3 event rooms** with 3 choices each.

The cover line ("36 CARDS · 12 FLOORS · 10 FOES · 8 RELICS") is copied from these counts,
not rounded up.

## Mechanics

- Seeded runs via mulberry32: map layout, room types, encounters, draft offers, shop stock
  and event choice all draw from one RNG stream, so a seed fully determines a run's offers.
  The seed is displayed in the top bar and editable on the title screen.
- Combat: 3 Energy, draw 5, Block that fades each turn, draw/discard/exhaust piles with
  reshuffle, targeted cards with foe highlighting, keyboard play (1–9, E/Space, M, ?).
- Honest intents: the badge above each foe is computed from the same intent object the
  enemy phase executes, including Strength/Weak/Vulnerable adjustments to the number shown.
- Statuses: Vulnerable (+50% taken), Weak (−25% dealt), Strength, Poison (ticks at the
  start of the victim's turn), Block, Thorns, Regeneration.
- Progression: draft 1 of 3 after each fight (or skip), gold, relic/potion offers, elites
  guarantee a relic offer, rest = heal or upgrade, shop = buy or remove a card, events are
  small gambles. Enemy HP and intent damage scale with floor; the boss gains +2 Strength
  below half health.
- End states: victory and defeat screens with stats (floors, fights, kills, cards played,
  damage dealt, turns, gold, deck size), final deck list, relics, seed and score.
- Sound is synthesized WebAudio (no files), created lazily on first user gesture, mutable.

## Determinism and screenshot poses

`?shot=start|play|return|end&seed=N` constructs fixed, static-stable scenes (cover over a
live board, mid-combat, map + draft, victory) from the same rendering code as real play —
no pose-only mock markup. Poses render immediately on load with no animation dependency.

## What was verified, and how

The builder authored the game with file tools only and did not execute it; no test results
are claimed here. Verification is the director's headless screenshot pass over the four
poses in `shots.json` at 1280×800, plus the kit check. Known risks the director should
look at first: hand fan overlap at exactly 1280×800, right-panel mini-map + log fitting
the cover board height, and card text fitting the 152×204 card frame for the longest
descriptions (Blazing Arc, Pyre Nova).

## Validation

Validated by director 2026-12-12: dossier builds locally
(`MAKEFUN_OUTPUT_DIR=<tmp> node main.ts` writes dossier.json, 768,008
bytes); 4 screenshots rendered headlessly at 1280x800, each under
256 KiB (133,022 / 130,513 / 106,959 / 132,395 bytes), poses
start/play/return/end at seed 7, all visually inspected. One cover
defect found and fixed (combat log clipped in the cover's right panel;
the log now shows only in combat). JS syntax checked with
`node --check` on all three modules. Balance beyond the screenshot
poses is untested by full playthrough.
