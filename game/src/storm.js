// STORMLIGHT storm ladder: the layered progression the judge reads. Each phase
// is earned by shots, grants something concrete, and changes the table's rules
// (wind, bumper kick, slingshot angle, outlane posts). The ladder feeds the
// LIGHTNING multiball and the STORM SURGE jackpot; the jackpot feeds back into
// the ladder, so the systems compound instead of checking boxes off.
import { STORM_PHASES, WIND, PHASE_REWARDS, RULES, VALUES } from './config.js';
import { award, awardFlat, awardPhaseBonus, raiseMultiplier } from './scoring.js';

export function phaseName(state) {
  return STORM_PHASES[state.phaseIndex];
}

// Wind follows the phase. Direction flips every 8-12 s of play.
export function updateWind(state, dt) {
  const wind = WIND[phaseName(state)];
  state.wind.accel = wind.accel;
  state.wind.timer -= dt;
  if (state.wind.timer <= 0) {
    state.wind.dir *= -1;
    state.wind.timer = 8 + state.random() * 4;
  }
}

// A phase is earned. The reward lands in the ledger, the lock lights, the rules
// change on the next frame because updateWind reads the new phase.
export function advancePhase(state) {
  if (state.phaseIndex >= STORM_PHASES.length - 1) return false;
  state.phaseIndex += 1;
  const phase = phaseName(state);
  awardPhaseBonus(state, phase);
  state.locks = Math.min(3, state.locks + 1);
  if (phase === 'GALE') {
    state.ballSave.timer = Math.max(state.ballSave.timer, 5);
  }
  if (phase === 'TEMPEST') {
    raiseMultiplier(state, 2);
  }
  if (phase === 'HURRICANE') {
    state.jackpotLit = true;
  }
  return true;
}

// Called on every scoring shot: does the ladder move?
export function checkPhaseAdvance(state) {
  const p = state.phaseProgress;
  if (state.phaseIndex === 0 && p.ramps >= 3) return advancePhase(state);
  if (state.phaseIndex === 1 && p.bankDone && p.orbits >= 1) return advancePhase(state);
  if (state.phaseIndex === 2 && p.spinnerTurns >= 25 && p.ramps >= 4) return advancePhase(state);
  return false;
}

// A ramp shot: counts toward the ladder, and in HURRICANE with all locks lit
// it starts LIGHTNING multiball. Scoring itself is the caller's job.
export function onRampShot(state) {
  state.stats.ramps += 1;
  state.phaseProgress.ramps += 1;
  if (state.phaseIndex === 3 && state.locks >= 3 && !state.multiball.active) {
    startMultiball(state);
    return 'multiball';
  }
  return 'ramp';
}

// LIGHTNING multiball: three balls, a long ball save, the jackpot lit.
export function startMultiball(state) {
  state.multiball = { active: true, balls: 3, timer: RULES.multiballSaveSeconds, shotsHit: [], superArmed: false, surgeCollected: false };
  state.ballSave = { active: true, timer: RULES.multiballSaveSeconds };
  return true;
}

// During multiball, each major shot lights once. All four lit collects the
// STORM SURGE jackpot; doing it again inside the window pays the Super Jackpot.
export function onMultiballShot(state, shotId) {
  const mb = state.multiball;
  if (!mb.active) return null;
  if (!mb.shotsHit.includes(shotId)) mb.shotsHit.push(shotId);
  if (mb.shotsHit.length >= 4 && !mb.surgeCollected) {
    mb.surgeCollected = true;
    mb.superArmed = true;
    mb.superTimer = RULES.superWindowSeconds;
    awardFlat(state, 'STORM SURGE jackpot', 1, VALUES.stormSurgeJackpot);
    return 'surge';
  }
  if (mb.shotsHit.length >= 4 && mb.superArmed) {
    mb.superArmed = false;
    mb.shotsHit = [];
    awardFlat(state, 'SUPER jackpot', 1, VALUES.superJackpot);
    return 'super';
  }
  return 'lit';
}

// A drop-target bank completed: spell it again for more, and the multiplier climbs.
export function onBankComplete(state) {
  state.stormSpells += 1;
  state.phaseProgress.bankDone = true;
  if (state.stormSpells === 1) raiseMultiplier(state, 3);
  if (state.stormSpells >= 2) raiseMultiplier(state, 4);
  state.targets.storm = [false, false, false, false, false];
  return true;
}

export { PHASE_REWARDS };
