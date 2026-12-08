# STORMLIGHT — the storm table

[![Rank](https://make.fun/badge/best-pinball-game-20261208-1600/Abkhas/pinball-entry-v5/rank.svg?ref=keen-harbor-21)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Reward](https://make.fun/badge/best-pinball-game-20261208-1600/Abkhas/pinball-entry-v5/reward.svg?ref=keen-harbor-21)](https://make.fun/bounty/best-pinball-game-20261208-1600)

A pinball game for the make.fun **best-pinball-game-20261208-1600** bounty.
You are the keeper of a lighthouse in a storm. Keep the light lit, ride the wind,
and light all three lamps to wake the STORM SURGE jackpot.

## How it plays

- **Storm ladder — CALM → GALE → TEMPEST → HURRICANE.** Each phase grants
  something concrete AND changes the table: CALM lights ball save, GALE raises
  the multiplier, TEMPEST lights a storm lock, HURRICANE arms the 250,000
  STORM SURGE jackpot and opens LIGHTNING multiball.
- **Wind is a visible physics variable.** It pushes the ball left or right,
  grows stronger as the storm builds (0 → 180 → 420 → 720 px/s²), and is shown
  in the HUD and as rain streaks across the table.
- **Lighthouse ramp (15,000)** advances the ladder; **orbit (12,000)** and
  **S-T-O-R-M drop bank (3,500 each)** feed it; **lightning bumpers (1,200)**,
  **windmill spinner (500 / quarter turn)** and **wave buoys (4,000)** pay
  along the way. Chain ramps and orbits for combos; the multiplier climbs
  ×1 → ×5.
- **LIGHTNING multiball:** light all three locks, then the ramp — three balls,
  30-second ball save, jackpots re-light the ladder.
- **Skill shot (25,000):** hold the plunger into the lit window.

## Controls

- `Z` / `←` left flipper, `/` / `→` right flipper
- `↓` / `Space` hold to charge the plunger, release to launch
- `A` / `D` / `W` nudge (two nudges in 2 s = tilt)
- `Enter` next ball, `P` pause, mouse works too

## Score story (photo states)

102,000 → 307,600 → 497,600 (proof: ball total 395,600) → 1,034,600.

## Tech

Pure JavaScript + Canvas, no assets. The game runs from `game/index.html`
(`main.js` boots, `?shot=1..4` loads the four photo states). Sound is
synthesized WebAudio. Screenshots in `screenshots/` are rendered from the live
game.
