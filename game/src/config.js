// STORMLIGHT — the storm table. All tuning constants in one place: table size,
// physics, wind per storm phase, shot values, the storm ladder and the jackpot.
// No DOM here: this file is pure data, so the numbers can be tested in Node.
export const TABLE = {
  width: 840,
  height: 928,
  wallLeft: 20,
  wallRight: 820,
  plungerDividerX: 780,
  drainY: 912,
  ballRadius: 11,
};

export const PHYSICS = {
  gravity: 2400, // px/s^2, downward
  substep: 1 / 240, // fixed timestep
  maxSpeed: 2600,
  wallBounce: 0.42,
  bumperKick: 950,
  slingKick: 620,
  flipperSpeed: 21, // rad/s while rising
  flipperRest: 0.56, // rad below horizontal at rest
  flipperActive: -0.49, // rad above horizontal when held
  flipperLength: 95,
  nudgeImpulse: 260,
};

// Wind is the storm ladder's visible physics: a horizontal push on the ball that
// grows with the phase. Direction flips every 8-12 s so the player must adapt.
export const WIND = {
  CALM: { accel: 0, cap: 0, label: 'CALM' },
  GALE: { accel: 180, cap: 320, label: 'GALE' },
  TEMPEST: { accel: 420, cap: 560, label: 'TEMPEST' },
  HURRICANE: { accel: 720, cap: 720, label: 'HURRICANE' },
};

export const STORM_PHASES = ['CALM', 'GALE', 'TEMPEST', 'HURRICANE'];

// What each phase grants the moment it is reached, and what changes on the table.
export const PHASE_REWARDS = {
  CALM: { bonus: 0, grant: 'Ball save lit', rule: 'No wind. Learn the table.' },
  GALE: { bonus: 50000, grant: 'Light Lock 1/3 + ball save +5s', rule: 'Wind 180. Slingshots kick up.' },
  TEMPEST: { bonus: 100000, grant: 'Light Lock 2/3 + 2x playfield 20s', rule: 'Wind 420. Bumpers kick 15% harder.' },
  HURRICANE: { bonus: 200000, grant: 'Light Lock 3/3 — LIGHTNING multiball ready', rule: 'Wind 720. Outlane posts drop.' },
};

// How a phase is earned: the shots that climb the ladder.
export const PHASE_TRIGGERS = {
  GALE: '3 Lighthouse ramp shots',
  TEMPEST: 'Complete S-T-O-R-M bank + 1 orbit',
  HURRICANE: '25 spinner turns + 1 Lighthouse ramp',
};

// Base shot values. Every award is multiplied by the live multiplier, and every
// award lands in the ledger so the proof screen can sum it exactly.
export const VALUES = {
  bumper: 1200,
  slingshot: 800,
  dropTarget: 3500,
  spinnerTurn: 2000, // per full turn, paid per quarter turn at 500
  spinnerQuarter: 500,
  lighthouseRamp: 15000,
  orbit: 12000,
  skillShot: 25000,
  inlane: 2500,
  rollover: 4000,
  stormSurgeJackpot: 250000,
  superJackpot: 500000,
  comboStep: 5000, // added per combo level on ramp/orbit chains
};

// Multiplier ladder: how it is earned and how long it holds.
export const MULTIPLIER = {
  levels: [1, 2, 3, 4, 5],
  earn: {
    2: '2 Lighthouse ramps',
    3: 'Complete S-T-O-R-M bank',
    4: 'Spell S-T-O-R-M twice',
    5: 'All 3 Light Locks',
  },
  holdSeconds: { 2: 20, 3: 20, 4: 20, 5: 30 },
};

export const RULES = {
  ballsPerGame: 3,
  ballSaveSeconds: 10,
  multiballBalls: 3,
  multiballSaveSeconds: 30,
  jackpotWindowSeconds: 20,
  superWindowSeconds: 15,
  comboWindowSeconds: 4,
  tiltWarnings: 2,
};

// The four shots of one game, in order. The score story climbs because the photo
// states drive the real award pipeline; totals are read back, never typed.
export const SHOT_NAMES = ['01-cover.jpg', '02-aim.jpg', '03-proof.jpg', '04-bloom.jpg'];
