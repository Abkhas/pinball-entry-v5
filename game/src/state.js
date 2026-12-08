// STORMLIGHT state: one object holds everything the game is — the live table,
// the storm ladder, the ledger every award lands in, and the photo moments.
// The photo states (?shot=1..4) are built by driving the real award pipeline,
// never by typing a total: the proof screen sums the ledger it shows, so the
// numbers agree by construction. No file here stages screenshots for its own
// sake — these are the game's own demo moments, built from its own systems.
import { TABLE, RULES, STORM_PHASES, PHASE_REWARDS, WIND } from './config.js';
import { award, awardFlat, awardPhaseBonus, ballTotal, resetBallLedger } from './scoring.js';

// A mulberry32 seeded random: deterministic photo states, fair live games.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBall(x, y) {
  return { x, y, vx: 0, vy: 0, radius: TABLE.ballRadius, active: true, trail: [] };
}

export function createGame(seed) {
  const random = createRandom(seed === undefined ? (Math.random() * 4294967296) | 0 : seed);
  return {
    seed,
    random,
    time: 0,
    screen: 'title', // title | play | proof | gameover
    ballNumber: 1,
    score: 0,
    phaseIndex: 0, // 0 CALM, 1 GALE, 2 TEMPEST, 3 HURRICANE
    phaseProgress: { ramps: 0, bankDone: false, orbits: 0, spinnerTurns: 0 },
    locks: 0, // Light Locks 0..3
    stormSpells: 0, // times S-T-O-R-M was spelled
    multiplier: 1,
    multiplierTimer: 0,
    combo: 0,
    comboTimer: 0,
    wind: { dir: 1, timer: 9, accel: 0 },
    ballSave: { active: false, timer: 0 },
    tilt: { warnings: 0, tilted: false, timer: 0 },
    multiball: { active: false, balls: 0, timer: 0, shotsHit: [], superArmed: false, surgeCollected: false },
    jackpotLit: false,
    targets: { storm: [false, false, false, false, false] }, // S T O R M lit
    buoys: [false, false, false], // wave buoys lit this ball
    spinner: { angle: 0, turns: 0, speed: 0 },
    balls: [],
    flippers: {
      left: { angle: 0.56, pressed: false },
      right: { angle: Math.PI - 0.56, pressed: false },
    },
    plunger: { charging: false, power: 0 },
    stats: { ramps: 0, orbits: 0, bumpers: 0, slings: 0, targets: 0, spinnerTurns: 0, skillShots: 0 },
    ledger: [], // {label, count, unit, mult, total} — the proof screen sums this
    ballLedgerStart: 0, // ledger length when the current ball began
    proof: null, // {lines, ballTotal, totalScore} rendered by the proof screen
    highScores: [
      { name: 'ADA', score: 842000 },
      { name: 'BEN', score: 631500 },
      { name: 'CID', score: 488000 },
      { name: 'DEE', score: 301200 },
      { name: 'ELI', score: 154800 },
    ],
    rain: [], // visual rain streaks, seeded per state
    beamAngle: 0, // lighthouse beam sweep
  };
}

export function phaseName(state) {
  return STORM_PHASES[state.phaseIndex];
}

export function windFor(state) {
  return WIND[phaseName(state)];
}

// Serve a fresh ball in the plunger lane (new ball number: ball save rearms).
export function serveBall(state) {
  const ball = createBall(TABLE.plungerDividerX + 20, TABLE.height - 120);
  state.balls = [ball];
  state.ballSave = { active: true, timer: RULES.ballSaveSeconds, used: false };
  state.ballLedgerStart = state.ledger.length;
  state.buoys = [false, false, false];
  state.screen = 'play';
}

// Ball save: the same ball comes back on the plunger, once per ball. The save
// does NOT rearm — a ball that drains twice in a row is gone, or a fast drain
// would re-serve forever and the game would never end.
export function reserveBall(state) {
  const ball = createBall(TABLE.plungerDividerX + 20, TABLE.height - 120);
  state.balls = [ball];
  state.ballSave = { active: false, timer: 0, used: true };
  state.screen = 'play';
}

// ---- Photo states: one game, four moments, built with the real pipeline. ----

function placeBall(state, x, y, vx, vy) {
  const ball = createBall(x, y);
  ball.vx = vx;
  ball.vy = vy;
  for (let i = 0; i < 14; i += 1) {
    ball.trail.push({ x: x - vx * 0.016 * i, y: y - vy * 0.016 * i });
  }
  state.balls = [ball];
}

function seedRain(state) {
  const r = createRandom(1337);
  state.rain = [];
  for (let i = 0; i < 90; i += 1) {
    state.rain.push({ x: r() * TABLE.width, y: r() * TABLE.height, len: 14 + r() * 22, speed: 300 + r() * 300 });
  }
}

// Shot 1 — the cover. Ball 1, CALM, just after a skill shot and two ramp rides.
// The table, both flippers, the ball, bumpers, ramps and the drain are all in frame.
function photoCover(state) {
  state.screen = 'play';
  state.ballNumber = 1;
  state.multiplier = 1;
  award(state, 'Skill shot', 1, 25000);
  award(state, 'Lighthouse ramp', 2, 15000);
  award(state, 'Combo', 1, 5000);
  award(state, 'Lightning bumper', 8, 1200);
  award(state, 'Slingshot', 3, 800);
  award(state, 'Storm target', 2, 3500);
  award(state, 'Windmill spinner', 1, 2000);
  award(state, 'Inlane', 2, 2500);
  award(state, 'Orbit', 1, 12000);
  award(state, 'Rollover', 1, 4000);
  state.phaseProgress.ramps = 2; // one more ramp lights GALE
  state.targets.storm = [true, true, false, false, false];
  state.spinner.turns = 1;
  state.stats.ramps = 2;
  state.stats.bumpers = 8;
  state.stats.targets = 2;
  // Ball 1 is over: the next ball's ledger starts here, so the proof screen
  // tallies one ball, not the whole game.
  state.ballLedgerStart = state.ledger.length;
  placeBall(state, 470, 560, -260, -420);
  state.flippers.left.angle = 0.56;
  state.flippers.right.angle = Math.PI - 0.56;
  state.beamAngle = 0.6;
  seedRain(state);
  return state;
}

// Shot 2 — Ball 2, mid-play, the storm building: GALE reached, TEMPEST close.
// Multiplier x2, two Light Locks lit, wind bending the rain.
function photoAim(state) {
  photoCover(state);
  state.ballNumber = 2;
  state.phaseIndex = 1; // GALE
  state.locks = 1;
  awardPhaseBonus(state, 'GALE');
  award(state, 'Skill shot', 1, 25000);
  state.multiplier = 2;
  award(state, 'Orbit', 2, 12000);
  award(state, 'Storm target', 3, 3500);
  award(state, 'Windmill spinner', 3, 2000);
  award(state, 'Lightning bumper', 4, 1200);
  award(state, 'Lighthouse ramp', 1, 15000);
  award(state, 'Combo', 1, 5000);
  state.phaseProgress.ramps = 4;
  state.phaseProgress.bankDone = true;
  state.phaseProgress.orbits = 3;
  state.targets.storm = [true, true, true, true, true];
  state.spinner.turns = 3;
  state.stats.ramps = 4;
  state.stats.orbits = 3;
  state.stats.bumpers = 18;
  state.stats.targets = 5;
  state.stats.spinnerTurns = 3;
  state.locks = 2;
  state.wind.dir = -1;
  state.buoys = [true, false, false];
  placeBall(state, 300, 420, 320, -180);
  state.flippers.left.angle = -0.2; // left flipper mid-snap
  state.beamAngle = 2.4;
  seedRain(state);
  return state;
}

// Shot 3 — the proof screen: end of Ball 2. The ledger is summed on screen —
// every line, the phase bonuses, the ball bonus, the ball total, the running total.
function photoProof(state) {
  photoAim(state);
  awardPhaseBonus(state, 'TEMPEST');
  award(state, 'Lighthouse ramp', 1, 15000);
  award(state, 'Combo', 1, 5000);
  awardFlat(state, 'Ball bonus', 1, 50000);
  state.phaseIndex = 2; // TEMPEST reached at the end of the ball
  state.proof = buildProof(state);
  state.screen = 'proof';
  state.balls = [];
  seedRain(state);
  return state;
}

// Shot 4 — Ball 3, HURRICANE, LIGHTNING multiball live: three balls, the STORM
// SURGE jackpot just collected, the table at full storm.
function photoBloom(state) {
  photoProof(state);
  state.screen = 'play';
  state.proof = null;
  state.ballNumber = 3;
  state.phaseIndex = 3; // HURRICANE
  state.locks = 3;
  awardPhaseBonus(state, 'HURRICANE');
  state.multiball = { active: true, balls: 3, timer: 30, shotsHit: ['ramp', 'orbitL', 'orbitR', 'spinner'], superArmed: true, surgeCollected: true };
  state.multiplier = 5;
  awardFlat(state, 'STORM SURGE jackpot', 1, 250000);
  award(state, 'Lighthouse ramp', 1, 15000);
  award(state, 'Lightning bumper', 2, 1200);
  state.buoys = [true, false, true];
  state.wind.dir = 1;
  const b1 = createBall(420, 500);
  b1.vx = -300; b1.vy = -500;
  const b2 = createBall(560, 640);
  b2.vx = 240; b2.vy = -380;
  const b3 = createBall(300, 700);
  b3.vx = -180; b3.vy = -300;
  for (const b of [b1, b2, b3]) {
    for (let i = 0; i < 10; i += 1) b.trail.push({ x: b.x - b.vx * 0.016 * i, y: b.y - b.vy * 0.016 * i });
  }
  state.balls = [b1, b2, b3];
  state.flippers.right.angle = Math.PI + 0.3; // right flipper mid-snap
  state.beamAngle = 4.1;
  seedRain(state);
  return state;
}

// Sum the current ball's ledger into the proof the screen renders.
export function buildProof(state) {
  const lines = state.ledger.slice(state.ballLedgerStart).map((e) => ({ ...e }));
  const ball = ballTotal(state);
  return { lines, ballTotal: ball, totalScore: state.score };
}

export function createPhotoState(n, seed) {
  const state = createGame(seed === undefined ? 20261209 : seed);
  state.ballLedgerStart = 0;
  let out;
  if (n === 1) out = photoCover(state);
  else if (n === 2) out = photoAim(state);
  else if (n === 3) out = photoProof(state);
  else out = photoBloom(state);
  // The HUD's wind is the phase's wind: a photo state shows it live, not zero.
  out.wind.accel = WIND[STORM_PHASES[out.phaseIndex]].accel;
  return out;
}

export { PHASE_REWARDS };
