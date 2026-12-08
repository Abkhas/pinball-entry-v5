// STORMLIGHT boot and the one loop: input is read every frame, the world
// advances in fixed 1/240 s substeps, and the renderer paints what is there.
// ?shot=1..4 loads a frozen frame of one game (a demo moment built by the
// game's own state factory), paints it twice and sets window.__shotReady for
// a screenshot. ?seed=N fixes the live game's random stream.
import { PHYSICS } from './config.js';
import { createGame, createPhotoState, serveBall } from './state.js';
import { createEngine, stepGame, nextBall } from './game.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const MAX_FRAME = 0.25; // a longer stall (a hidden tab) is dropped, not replayed

const params = new URLSearchParams(window.location.search);
const shot = Number(params.get('shot') || 0);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();

function describe(state) {
  return `STORMLIGHT pinball. Score ${state.score}. Ball ${state.ballNumber} of 3. Storm ${state.phaseIndex + 1} of 4.`;
}

function runShot(n) {
  const state = createPhotoState(n, 20261209);
  const engine = createEngine(state);
  const renderer = createRenderer(canvas);
  let painted = 0;
  function paint() {
    renderer.draw(state, engine.table, engine.flash);
    status.textContent = describe(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const state = createGame(seed);
  const engine = createEngine(state);
  // Debug handle for playtests: the live state, read-only from the outside.
  window.__game = state;
  const renderer = createRenderer(canvas);
  const input = { left: false, right: false, plunger: false, nudge: null };
  let paused = false;
  let last = performance.now();
  let accumulator = 0;

  const keys = createInput(canvas, {
    onFlipper(side, down) {
      audio.unlock();
      input[side] = down;
      if (down) audio.flipper();
    },
    onPlunger(down) {
      audio.unlock();
      input.plunger = down;
    },
    onNudge(vec) {
      audio.unlock();
      input.nudge = vec;
    },
    onConfirm() {
      audio.unlock();
      if (state.screen === 'title') {
        serveBall(state);
      } else if (state.screen === 'proof') {
        nextBall(state);
      } else if (state.screen === 'gameover') {
        window.location.reload();
      }
    },
    onPause() {
      paused = !paused;
    },
  });
  void keys;

  function frame(now) {
    requestAnimationFrame(frame);
    if (paused) {
      last = now;
      return;
    }
    let elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= PHYSICS.substep && guard < 200) {
      const frameInput = { left: input.left, right: input.right, plunger: input.plunger, nudge: input.nudge };
      input.nudge = null;
      if (state.screen === 'play') stepGame(engine, frameInput, PHYSICS.substep);
      accumulator -= PHYSICS.substep;
      guard += 1;
    }
    renderer.draw(state, engine.table, engine.flash);
    status.textContent = describe(state);
  }
  requestAnimationFrame(frame);
}

if (shot >= 1 && shot <= 4) runShot(shot);
else runGame();
