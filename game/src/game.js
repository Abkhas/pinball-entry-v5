// STORMLIGHT game loop: one fixed substep moves the storm, the flippers, every
// ball and every sensor. Scoring always goes through award(), so the ledger,
// the score and the proof screen stay one truth. Pure logic over the state
// object — the renderer only paints what is here.
import { PHYSICS, VALUES, RULES, TABLE } from './config.js';
import { buildTable, isDrained } from './table.js';
import { applyForces, collideSegment, collideCircle, collideBox, collideFlipper, insideSensor, closestOnSegment } from './physics.js';
import { award, comboAward, tickMultiplier, resetBallLedger, raiseMultiplier } from './scoring.js';
import { updateWind, checkPhaseAdvance, onRampShot, onBankComplete, onMultiballShot, startMultiball } from './storm.js';
import { buildProof, createBall, serveBall, reserveBall } from './state.js';

export function createEngine(state) {
  const table = buildTable();
  const engine = { state, table, flash: { bumpers: [0, 0, 0], slings: [0, 0], ramp: 0, jackpot: 0 } };
  return engine;
}

function flipperState(engine, side) {
  const table = engine.table;
  const fl = table.flippers[side];
  const st = engine.state.flippers[side];
  const target = st.pressed ? fl.active : fl.rest;
  const prev = st.angle;
  const maxStep = PHYSICS.flipperSpeed * PHYSICS.substep;
  let next = prev + Math.max(-maxStep, Math.min(maxStep, target - prev));
  // Right flipper angles run mirrored (pi - angle).
  if (side === 'right') {
    const targetR = st.pressed ? fl.active : fl.rest;
    const step = Math.max(-maxStep, Math.min(maxStep, targetR - prev));
    next = prev + step;
  }
  st.angle = next;
  st.angularVel = (next - prev) / PHYSICS.substep;
  return { fl, st };
}

function launchBall(state, power) {
  const ball = state.balls[0];
  if (!ball) return;
  ball.vy = -(900 + power * 1600);
  ball.vx = 0;
  state.launchPower = power;
  state.skillAwarded = false;
  state.plunger.charging = false;
}

export function stepGame(engine, input, dt) {
  const state = engine.state;
  const table = engine.table;
  state.time += dt;
  updateWind(state, dt);
  tickMultiplier(state, dt);
  if (state.ballSave.timer > 0) state.ballSave.timer -= dt;
  if (state.ballSave.timer <= 0) state.ballSave.active = false;
  if (state.multiball.timer > 0) state.multiball.timer -= dt;
  for (const s of table.sensors) if (s.cooldown > 0) s.cooldown -= dt;
  for (let i = 0; i < 3; i += 1) if (engine.flash.bumpers[i] > 0) engine.flash.bumpers[i] -= dt;
  if (engine.flash.ramp > 0) engine.flash.ramp -= dt;
  if (engine.flash.jackpot > 0) engine.flash.jackpot -= dt;
  state.beamAngle += dt * 0.35;
  // The windmill keeps spinning between hits, slowing down.
  table.spinner.angle += table.spinner.speed * dt;
  table.spinner.speed *= 0.995;
  if (state.tilt.timer > 0) {
    state.tilt.timer -= dt;
    if (state.tilt.timer <= 0) state.tilt.tilted = false;
  }

  // Flippers follow the input unless the table is tilted.
  const left = flipperState(engine, 'left');
  const right = flipperState(engine, 'right');
  if (!state.tilt.tilted) {
    state.flippers.left.pressed = !!input.left;
    state.flippers.right.pressed = !!input.right;
  } else {
    state.flippers.left.pressed = false;
    state.flippers.right.pressed = false;
  }

  // Plunger: hold to charge, release to launch.
  if (input.plunger && state.balls.length === 1 && state.balls[0] && state.balls[0].y > TABLE.height - 200) {
    state.plunger.charging = true;
    // Clamp, never wrap: a held plunger sits at full power, it does not cycle
    // back to a weak launch (a wrap made a 0.9 s hold fire at power 0.26).
    state.plunger.power = Math.min(1, state.plunger.power + dt * 1.4);
  } else if (state.plunger.charging) {
    launchBall(state, state.plunger.power);
  }

  // Nudge: one impulse, with a tilt for abuse.
  if (input.nudge) {
    for (const ball of state.balls) {
      if (!ball.active) continue;
      ball.vx += input.nudge.x * PHYSICS.nudgeImpulse;
      ball.vy += input.nudge.y * PHYSICS.nudgeImpulse;
    }
    state.tilt.warnings += 1;
    if (state.tilt.warnings > RULES.tiltWarnings) {
      state.tilt.tilted = true;
      state.tilt.timer = 3;
      state.tilt.warnings = 0;
    }
    input.nudge = null;
  }

  const wind = state.wind.accel;
  const windDir = state.wind.dir;
  for (const ball of state.balls) {
    if (!ball.active) continue;
    applyForces(ball, dt, wind, windDir);
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.shift();

    for (const wall of table.walls) {
      // The one-way gate only exists for a descending ball; a launch passes it.
      if (wall.kind === 'gate' && ball.vy <= 0) continue;
      // The dome bleeds energy so an orbit drops into the playfield after a lap
      // instead of circling forever; the ramp rail is soft for the same reason.
      const restitution = wall.kind === 'ramp' || wall.kind === 'dome' ? 0.25 : PHYSICS.wallBounce;
      const hit = collideSegment(ball, wall, restitution);
      if (hit > 0 && wall.kind === 'dome') {
        // Rolling around the dome is frictionless in the model, so bleed the
        // tangential speed on contact: the ball drops into the playfield.
        const dx = wall.x2 - wall.x1;
        const dy = wall.y2 - wall.y1;
        const len = Math.hypot(dx, dy) || 1;
        const tx = -dy / len;
        const ty = dx / len;
        const vt = ball.vx * tx + ball.vy * ty;
        ball.vx -= 0.1 * vt * tx;
        ball.vy -= 0.1 * vt * ty;
      }
      if (hit > 0 && (wall.kind === 'sling-left' || wall.kind === 'sling-right')) {
        const idx = wall.kind === 'sling-left' ? 0 : 1;
        if (engine.flash.slings[idx] <= 0) {
          engine.flash.slings[idx] = 0.2;
          const dir = wall.kind === 'sling-left' ? 1 : -1;
          ball.vx += dir * PHYSICS.slingKick;
          ball.vy -= PHYSICS.slingKick * 0.6;
          award(state, 'Slingshot', 1, VALUES.slingshot);
          state.stats.slings += 1;
        }
      }
    }

    for (let i = 0; i < table.bumpers.length; i += 1) {
      const b = table.bumpers[i];
      if (engine.flash.bumpers[i] <= 0 && collideCircle(ball, b, 0.9)) {
        engine.flash.bumpers[i] = 0.15;
        const dx = ball.x - b.x;
        const dy = ball.y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        ball.vx += (dx / d) * PHYSICS.bumperKick * (state.phaseIndex >= 2 ? 1.15 : 1);
        ball.vy += (dy / d) * PHYSICS.bumperKick * (state.phaseIndex >= 2 ? 1.15 : 1);
        award(state, 'Lightning bumper', 1, VALUES.bumper);
        state.stats.bumpers += 1;
      }
    }

    for (let i = 0; i < table.targets.length; i += 1) {
      const t = table.targets[i];
      if (t.down) continue;
      const face = collideBox(ball, t);
      if (face) {
        t.down = true;
        state.targets.storm[i] = true;
        award(state, 'Storm target', 1, VALUES.dropTarget);
        state.stats.targets += 1;
        if (state.targets.storm.every(Boolean)) onBankComplete(state);
      }
    }

    // Windmill spinner: a rotating bar the ball spins up. The bar is a capsule
    // (a thin bar is nearly unhittable), so the ball has a real target. A hit
    // off the spinner's centre applies torque; each quarter turn pays.
    const sp = table.spinner;
    const dirX = Math.cos(sp.angle);
    const dirY = Math.sin(sp.angle);
    const tipX = sp.x + dirX * (sp.length / 2);
    const tipY = sp.y + dirY * (sp.length / 2);
    const baseX = sp.x - dirX * (sp.length / 2);
    const baseY = sp.y - dirY * (sp.length / 2);
    const c = closestOnSegment(ball.x, ball.y, baseX, baseY, tipX, tipY);
    const sdx = ball.x - c.x;
    const sdy = ball.y - c.y;
    const sdist = Math.hypot(sdx, sdy);
    if (sdist < ball.radius + 14 && sdist > 0) {
      const nx = sdx / sdist;
      const ny = sdy / sdist;
      ball.x += nx * (ball.radius + 14 - sdist);
      ball.y += ny * (ball.radius + 14 - sdist);
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= 1.3 * vn * nx;
        ball.vy -= 1.3 * vn * ny;
        // Torque: the contact point's offset from the hub, crossed with the
        // ball's velocity, spins the mill. A dead-centre hit spins nothing.
        const rx = c.x - sp.x;
        const ry = c.y - sp.y;
        sp.speed += (rx * ball.vy - ry * ball.vx) * 0.00012;
        sp.speed = Math.max(-9, Math.min(9, sp.speed));
        const before = Math.floor(sp.angle / (Math.PI / 2));
        sp.angle += sp.speed * 0.12;
        const after = Math.floor(sp.angle / (Math.PI / 2));
        if (after !== before) {
          award(state, 'Windmill spinner', 1, VALUES.spinnerQuarter);
          state.spinner.turns += 0.25;
          state.phaseProgress.spinnerTurns = state.spinner.turns;
        }
      }
    }

    // Flippers.
    collideFlipper(ball, left.fl.pivot, state.flippers.left.angle, left.fl.length, state.flippers.left.angularVel || 0);
    collideFlipper(ball, right.fl.pivot, state.flippers.right.angle, right.fl.length, state.flippers.right.angularVel || 0);

    // Sensors.
    for (const s of table.sensors) {
      if (s.cooldown > 0) continue;
      if (!insideSensor(ball, s)) continue;
      s.cooldown = 1.2;
      handleSensor(engine, s.id, ball);
    }

    // Drain.
    if (isDrained(ball)) {
      ball.active = false;
      onBallDrained(engine, ball);
    }
  }

  state.balls = state.balls.filter((b) => b.active);
  if (state.multiball.active && state.balls.length === 1) {
    state.multiball.active = false;
    state.jackpotLit = false;
  }
}

function handleSensor(engine, id, ball) {
  const state = engine.state;
  if (id === 'ramp') {
    engine.flash.ramp = 0.4;
    const kind = onRampShot(state);
    if (kind === 'multiball') {
      spawnMultiballBalls(state);
    } else {
      comboAward(state, 'Lighthouse ramp', VALUES.lighthouseRamp);
      if (state.multiball.active) onMultiballShot(state, 'ramp');
      // Two ramps light the x2 window.
      if (state.multiplier === 1 && state.stats.ramps >= 2) raiseMultiplier(state, 2);
    }
    checkPhaseAdvance(state);
    return;
  }
  if (id === 'orbitL' || id === 'orbitR') {
    state.phaseProgress.orbits += 1;
    comboAward(state, 'Orbit', VALUES.orbit);
    state.stats.orbits += 1;
    if (state.multiball.active) onMultiballShot(state, id);
    checkPhaseAdvance(state);
    return;
  }
  if (id === 'roll1' || id === 'roll2' || id === 'roll3') {
    award(state, 'Rollover', 1, VALUES.rollover);
    return;
  }
  if (id === 'inlaneL' || id === 'inlaneR') {
    award(state, 'Inlane', 1, VALUES.inlane);
    return;
  }
  if (id === 'buoy1' || id === 'buoy2' || id === 'buoy3') {
    const idx = Number(id.slice(4)) - 1;
    state.buoys[idx] = true;
    award(state, 'Wave buoy', 1, VALUES.rollover);
    return;
  }
  if (id === 'skill') {
    if (!state.skillAwarded && state.launchPower !== undefined && state.launchPower >= 0.55 && state.launchPower <= 0.78) {
      state.skillAwarded = true;
      award(state, 'Skill shot', 1, VALUES.skillShot);
      state.stats.skillShots += 1;
    }
  }
}

function spawnMultiballBalls(state) {
  const b2 = createBall(420, 260);
  b2.vx = -320; b2.vy = 240;
  const b3 = createBall(500, 200);
  b3.vx = 300; b3.vy = 200;
  state.balls.push(b2, b3);
}

function onBallDrained(engine, ball) {
  const state = engine.state;
  if (state.ballSave.active && !state.ballSave.used) {
    // Ball save, once per ball: the same ball comes back on the plunger.
    state.ballSave.used = true;
    reserveBall(state);
    return;
  }
  if (state.multiball.active) return; // other balls are still live
  if (state.ballNumber < RULES.ballsPerGame) {
    state.proof = buildProof(state);
    state.screen = 'proof';
    state.proofNext = state.ballNumber + 1;
    return;
  }
  state.proof = buildProof(state);
  state.screen = 'gameover';
}

// Continue after the proof screen: serve the next ball.
export function nextBall(state) {
  state.ballNumber = state.proofNext || state.ballNumber + 1;
  state.proof = null;
  state.proofNext = null;
  resetBallLedger(state);
  serveBall(state);
}
