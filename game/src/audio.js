// STORMLIGHT audio: tiny WebAudio synth, no files. The context is created on
// the first user gesture; photo states never make a sound. Every call is a
// no-op until the context exists, so the game never breaks on a silent page.
export function createAudio() {
  let ctx = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain) {
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type || 'square';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.05, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Audio is decoration; a failure never stops the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    flipper() {
      tone(220, 0.06, 'square', 0.04);
    },
    bumper() {
      tone(880, 0.09, 'sine', 0.07);
    },
    ramp() {
      tone(523, 0.08, 'triangle', 0.06);
      setTimeout(() => tone(784, 0.1, 'triangle', 0.06), 70);
    },
    jackpot() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.07), i * 90));
    },
    drain() {
      tone(160, 0.3, 'sawtooth', 0.05);
    },
  };
}
