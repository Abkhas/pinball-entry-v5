// STORMLIGHT scoring: every point in the game passes through award(), so the
// score, the ledger and the proof screen can never disagree. A ledger entry
// groups identical awards (same label, same unit, same multiplier); the proof
// screen lists count x unit x multiplier = total for each, then sums them.
import { VALUES, PHASE_REWARDS, MULTIPLIER, RULES } from './config.js';

// Add base to the score and to the ledger. Returns the points.
// Entries group per ball, so a ball's proof never borrows another ball's lines.
export function award(state, label, count, base) {
  const mult = state.multiplier || 1;
  const total = base * count * mult;
  state.score += total;
  const found = state.ledger.find((e) => e.label === label && e.unit === base && e.mult === mult && e.ball === state.ballNumber);
  if (found) {
    found.count += count;
    found.total += total;
  } else {
    state.ledger.push({ label, count, unit: base, mult, total, ball: state.ballNumber });
  }
  return total;
}

// A flat award: phase bonuses, ball bonuses and jackpots are never multiplied.
// They land in the ledger at face value so the proof screen sums them plainly.
export function awardFlat(state, label, count, base) {
  const total = base * count;
  state.score += total;
  const found = state.ledger.find((e) => e.label === label && e.unit === base && e.mult === 1 && e.ball === state.ballNumber);
  if (found) {
    found.count += count;
    found.total += total;
  } else {
    state.ledger.push({ label, count, unit: base, mult: 1, total, ball: state.ballNumber });
  }
  return total;
}

// A phase bonus is a ledger line of its own, so the proof screen shows it.
export function awardPhaseBonus(state, phase) {
  const reward = PHASE_REWARDS[phase];
  if (!reward || reward.bonus <= 0) return 0;
  return awardFlat(state, `Storm phase — ${phase}`, 1, reward.bonus);
}

// Sum of the current ball's ledger lines (from ballLedgerStart to the end).
export function ballTotal(state) {
  let total = 0;
  for (let i = state.ballLedgerStart; i < state.ledger.length; i += 1) total += state.ledger[i].total;
  return total;
}

export function resetBallLedger(state) {
  state.ballLedgerStart = state.ledger.length;
}

// Raise the multiplier when its condition is met; the timer is the window it holds.
export function raiseMultiplier(state, level) {
  if (level <= state.multiplier) return false;
  state.multiplier = level;
  state.multiplierTimer = MULTIPLIER.holdSeconds[level] || 20;
  return true;
}

export function tickMultiplier(state, dt) {
  if (state.multiplierTimer > 0) {
    state.multiplierTimer -= dt;
    if (state.multiplierTimer <= 0) {
      state.multiplier = 1;
      state.multiplierTimer = 0;
    }
  }
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }
}

// A ramp or orbit inside the combo window extends the chain; the chain pays.
export function comboAward(state, label, base) {
  state.combo += 1;
  state.comboTimer = RULES.comboWindowSeconds;
  const total = award(state, label, 1, base);
  if (state.combo >= 2) award(state, 'Combo', 1, VALUES.comboStep * (state.combo - 1));
  return total;
}
