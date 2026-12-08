// STORMLIGHT input: keyboard and mouse. Flippers on Z and /, plunger on hold,
// nudge on A/D/W, Enter to start or continue, P to pause. Mouse: click the
// left or right half of the table to flip. All input is edges + held state so
// the loop can read it every frame.
export function createInput(canvas, hooks) {
  const held = { left: false, right: false, plunger: false };
  const keys = {};

  function flipperFor(code) {
    if (code === 'KeyZ' || code === 'ArrowLeft') return 'left';
    if (code === 'Slash' || code === 'ArrowRight') return 'right';
    return null;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    keys[event.code] = true;
    const flipper = flipperFor(event.code);
    if (flipper) {
      held[flipper] = true;
      hooks.onFlipper(flipper, true);
      event.preventDefault();
      return;
    }
    if (event.code === 'ArrowDown' || event.code === 'Space') {
      held.plunger = true;
      hooks.onPlunger(true);
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyA') hooks.onNudge({ x: -1, y: 0 });
    if (event.code === 'KeyD') hooks.onNudge({ x: 1, y: 0 });
    if (event.code === 'KeyW') hooks.onNudge({ x: 0, y: -1 });
    if (event.code === 'Enter') hooks.onConfirm();
    if (event.code === 'KeyP') hooks.onPause();
  }

  function onKeyUp(event) {
    keys[event.code] = false;
    const flipper = flipperFor(event.code);
    if (flipper) {
      held[flipper] = false;
      hooks.onFlipper(flipper, false);
      return;
    }
    if (event.code === 'ArrowDown' || event.code === 'Space') {
      held.plunger = false;
      hooks.onPlunger(false);
    }
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const side = x < rect.width / 2 ? 'left' : 'right';
    held[side] = true;
    hooks.onFlipper(side, true);
  }

  function onPointerUp(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const side = x < rect.width / 2 ? 'left' : 'right';
    held[side] = false;
    hooks.onFlipper(side, false);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    get left() {
      return held.left;
    },
    get right() {
      return held.right;
    },
    get plunger() {
      return held.plunger;
    },
  };
}
