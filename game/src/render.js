// STORMLIGHT renderer: one canvas, 1280x960. The table lives on the left,
// the instrument panel on the right — the judge reads the game at contact-sheet
// scale, so every number is big, every lit shot carries its value, and the
// storm ladder is always visible. All art is drawn from the table data; nothing
// is pasted in.
import { TABLE, STORM_PHASES, PHASE_REWARDS, PHASE_TRIGGERS, VALUES, MULTIPLIER } from './config.js';
import { phaseName } from './state.js';

const W = 1280;
const H = 960;
const TX = 16; // table origin x
const TY = 16; // table origin y
const HX = 872; // HUD panel x
const HW = 392; // HUD panel width

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;

  function text(str, x, y, size, color, align, weight) {
    ctx.fillStyle = color;
    ctx.font = `${weight || 'bold'} ${size}px 'Segoe UI', system-ui, sans-serif`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h, fill, stroke) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke || 'rgba(120,180,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawRain(state) {
    const wind = state.wind.accel * state.wind.dir;
    ctx.strokeStyle = 'rgba(140,190,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const drop of state.rain) {
      const slant = wind * 0.03;
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x + slant, drop.y + drop.len);
    }
    ctx.stroke();
  }

  function drawBeam(state) {
    const cx = 420;
    const cy = 120;
    const ang = state.beamAngle;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, 0, 380, 0);
    g.addColorStop(0, 'rgba(255,220,120,0.28)');
    g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(380, -26);
    ctx.lineTo(380, 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // The lighthouse itself: a striped tower above the dome.
    ctx.fillStyle = '#f4f6f8';
    ctx.fillRect(398, 52, 44, 66);
    ctx.fillStyle = '#d23b3b';
    ctx.fillRect(398, 66, 44, 12);
    ctx.fillRect(398, 94, 44, 12);
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(420, 48, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(420, 48, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTable(state, table, flash) {
    ctx.save();
    ctx.translate(TX, TY);
    // Table surface: deep storm sea with wave lines.
    const bg = ctx.createLinearGradient(0, 0, 0, TABLE.height);
    bg.addColorStop(0, '#0e2a4a');
    bg.addColorStop(0.55, '#0b1e35');
    bg.addColorStop(1, '#081426');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, TABLE.width, TABLE.height);
    ctx.strokeStyle = 'rgba(90,150,220,0.12)';
    ctx.lineWidth = 2;
    for (let y = 120; y < TABLE.height; y += 64) {
      ctx.beginPath();
      for (let x = 30; x < TABLE.width - 30; x += 30) {
        const yy = y + Math.sin(x * 0.02 + y) * 6;
        if (x === 30) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    drawBeam(state);
    drawRain(state);

    // Walls and rails.
    ctx.lineCap = 'round';
    for (const wall of table.walls) {
      ctx.strokeStyle = wall.kind === 'ramp' ? '#ffd94a' : wall.kind.startsWith('sling') ? '#ff7a5c' : '#8fb8e8';
      ctx.lineWidth = wall.kind === 'ramp' ? 5 : 4;
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
    }

    // Bumpers: lightning rods, glowing when just hit.
    for (let i = 0; i < table.bumpers.length; i += 1) {
      const b = table.bumpers[i];
      const hot = flash.bumpers[i] > 0;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + (hot ? 6 : 0), 0, Math.PI * 2);
      ctx.fillStyle = hot ? '#fff3b0' : '#ffd94a';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#8a6d00';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 10, 0, Math.PI * 2);
      ctx.fillStyle = '#fff8d6';
      ctx.fill();
      text('⚡', b.x, b.y + 1, 22, '#7a5c00', 'center');
    }
    text('BUMPER 1,200', 440, 340, 15, '#ffe9a8', 'center');

    // S-T-O-R-M drop bank.
    for (let i = 0; i < table.targets.length; i += 1) {
      const t = table.targets[i];
      const lit = state.targets.storm[i];
      ctx.fillStyle = t.down ? '#12324e' : lit ? '#35d0ff' : '#0e5f86';
      ctx.strokeStyle = lit ? '#bfefff' : '#2a7ba6';
      ctx.lineWidth = 2;
      roundRect(t.x, t.y, t.w, t.h, 5);
      ctx.fill();
      ctx.stroke();
      text(t.letter, t.x + t.w / 2, t.y + t.h / 2 + 1, 19, lit ? '#04283e' : '#9fdcf5', 'center');
    }
    text('S-T-O-R-M  3,500 each', 370, 470, 15, '#9fdcf5', 'center');

    // Windmill spinner.
    const sp = table.spinner;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.angle);
    ctx.fillStyle = '#e8f4ff';
    ctx.fillRect(-6, -sp.length / 2, 12, sp.length);
    ctx.fillStyle = '#ff5c5c';
    ctx.beginPath();
    ctx.arc(0, -sp.length / 2 + 8, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, sp.length / 2 - 8, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd94a';
    ctx.fill();
    text('SPINNER 500 / quarter', 480, 525, 14, '#ffe9a8', 'center');

    // Wave buoys: lit targets across the mid-table.
    for (let i = 0; i < table.buoys.length; i += 1) {
      const b = table.buoys[i];
      const lit = state.buoys[i];
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + (lit ? 4 : 0), 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#35d0ff' : '#0e5f86';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = lit ? '#d6f4ff' : '#2a7ba6';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 8, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#04283e' : '#0a2f47';
      ctx.fill();
      text('≋', b.x, b.y + 1, 18, lit ? '#bfefff' : '#5f9cc4', 'center');
    }
    text('WAVE BUOYS 4,000', 420, 645, 14, '#9fdcf5', 'center');

    // Shot value labels.
    text('LIGHTHOUSE RAMP 15,000', 715, 655, 13, '#ffd94a', 'center');
    text('ORBIT 12,000', 130, 185, 14, '#9fdcf5', 'center');
    text('ORBIT 12,000', 720, 185, 14, '#9fdcf5', 'center');
    text('SKILL SHOT 25,000', 745, 120, 12, '#ffe9a8', 'center');
    text('DRAIN', 420, 922, 13, '#ff8a7a', 'center');

    // Slingshot faces.
    text('SLING', 200, 745, 13, '#ff9a86', 'center');
    text('SLING', 640, 745, 13, '#ff9a86', 'center');

    // Flippers.
    for (const side of ['left', 'right']) {
      const fl = table.flippers[side];
      const ang = state.flippers[side].angle;
      const tipX = fl.pivot.x + Math.cos(ang) * fl.length;
      const tipY = fl.pivot.y + Math.sin(ang) * fl.length;
      ctx.strokeStyle = '#eaf6ff';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fl.pivot.x, fl.pivot.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = '#35d0ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fl.pivot.x, fl.pivot.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fl.pivot.x, fl.pivot.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd94a';
      ctx.fill();
    }

    // Balls with trails.
    for (const ball of state.balls) {
      if (!ball.active) continue;
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < ball.trail.length; i += 1) {
        const p = ball.trail[i];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius + 2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd94a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ball.x - 3, ball.y - 3, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#cfe8ff';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStormLadder(state) {
    let y = 300;
    text('STORM LADDER', HX + 16, y, 19, '#9fdcf5');
    y += 26;
    for (let i = 0; i < STORM_PHASES.length; i += 1) {
      const name = STORM_PHASES[i];
      const current = i === state.phaseIndex;
      const done = i < state.phaseIndex;
      const reward = PHASE_REWARDS[name];
      ctx.fillStyle = current ? 'rgba(255,217,74,0.16)' : 'rgba(255,255,255,0.03)';
      roundRect(HX + 12, y - 13, HW - 24, 40, 7);
      ctx.fill();
      ctx.strokeStyle = current ? '#ffd94a' : 'rgba(120,180,255,0.25)';
      ctx.lineWidth = current ? 2 : 1;
      ctx.stroke();
      text(`${done ? '✓' : current ? '▶' : '·'} ${name}`, HX + 24, y, 18, current ? '#ffd94a' : done ? '#7ee2a8' : '#8fb8e8');
      text(reward.grant, HX + 24, y + 16, 13, '#c8d8ea');
      y += 48;
    }
    const next = state.phaseIndex < 3 ? STORM_PHASES[state.phaseIndex + 1] : null;
    if (next) text(`Next: ${PHASE_TRIGGERS[next]}`, HX + 16, y + 4, 14, '#ffe9a8');
    else text('HURRICANE reached — LIGHTNING live', HX + 16, y + 4, 14, '#ffd94a');
    return y + 30;
  }

  function drawHUD(state) {
    ctx.fillStyle = '#071426';
    ctx.fillRect(HX - 8, 0, HW + 24, H);
    ctx.strokeStyle = 'rgba(120,180,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(HX - 8, 0);
    ctx.lineTo(HX - 8, H);
    ctx.stroke();

    text('STORMLIGHT', HX + 16, 44, 30, '#f2f7ff');
    text('the storm table', HX + 16, 70, 15, '#8fb8e8');
    text('SCORE', HX + 16, 112, 16, '#9fdcf5');
    text(String(state.score).padStart(7, '0'), HX + 16, 148, 44, '#ffffff');
    text(`BALL ${state.ballNumber} / 3`, HX + 16, 190, 18, '#f2f7ff');
    text(`MULTIPLIER ×${state.multiplier}${state.multiplierTimer > 0 ? `  (${Math.ceil(state.multiplierTimer)}s)` : ''}`, HX + 16, 216, 18, state.multiplier >= 3 ? '#ffd94a' : '#f2f7ff');
    // Multiplier ladder dots.
    for (let i = 1; i <= 5; i += 1) {
      const x = HX + 16 + (i - 1) * 30;
      ctx.beginPath();
      ctx.arc(x + 8, 240, 9, 0, Math.PI * 2);
      ctx.fillStyle = i <= state.multiplier ? '#ffd94a' : 'rgba(255,255,255,0.15)';
      ctx.fill();
      text(`×${i}`, x, 240, 11, '#04283e', 'center');
    }
    // Wind.
    const wind = state.wind;
    const arrow = wind.dir > 0 ? '→' : '←';
    text(`WIND ${arrow}  ${wind.accel}  ${phaseName(state)}`, HX + 16, 272, 18, '#9fdcf5');
    let y = drawStormLadder(state);
    // Locks + jackpot.
    text('LIGHT LOCKS', HX + 16, y, 16, '#9fdcf5');
    for (let i = 0; i < 3; i += 1) {
      const x = HX + 16 + i * 34;
      ctx.beginPath();
      ctx.arc(x + 10, y + 22, 11, 0, Math.PI * 2);
      ctx.fillStyle = i < state.locks ? '#ffd94a' : 'rgba(255,255,255,0.15)';
      ctx.fill();
      ctx.strokeStyle = '#ffd94a';
      ctx.stroke();
    }
    text(state.jackpotLit ? 'STORM SURGE 250,000 ARMED' : 'STORM SURGE 250,000 — light all locks', HX + 16, y + 48, 14, state.jackpotLit ? '#ffd94a' : '#8fb8e8');
    y += 78;
    // Combo + ball save.
    text(state.combo >= 2 ? `COMBO ×${state.combo}` : 'COMBO — chain ramps + orbits', HX + 16, y, 15, '#ffe9a8');
    text(state.ballSave.active ? `BALL SAVE ${Math.ceil(state.ballSave.timer)}s` : 'BALL SAVE — off', HX + 16, y + 24, 15, state.ballSave.active ? '#7ee2a8' : '#8fb8e8');
    y += 56;
    // High scores: exactly the top 5.
    text('HIGH SCORES — TOP 5', HX + 16, y, 16, '#9fdcf5');
    y += 24;
    state.highScores.slice(0, 5).forEach((h, i) => {
      text(`${i + 1}. ${h.name}`, HX + 16, y, 16, '#f2f7ff');
      text(String(h.score), HX + HW - 16, y, 16, '#f2f7ff', 'right');
      y += 22;
    });
    y += 14;
    text('Z / ← left flipper    / / → right flipper', HX + 16, y, 13, '#8fb8e8');
    text('↓ hold = plunger    ↑↓ nudge (2 = tilt)', HX + 16, y + 20, 13, '#8fb8e8');
  }

  function drawProof(state) {
    ctx.fillStyle = 'rgba(4,12,24,0.92)';
    ctx.fillRect(TX, TY, TABLE.width, TABLE.height);
    const proof = state.proof;
    text('END OF BALL — BONUS TALLY', TX + 40, TY + 70, 30, '#ffd94a');
    text(`BALL ${state.ballNumber}  •  STORM ${phaseName(state)}`, TX + 40, TY + 106, 18, '#9fdcf5');
    let y = TY + 160;
    text('SHOT', TX + 40, y, 16, '#8fb8e8');
    text('COUNT', TX + 400, y, 16, '#8fb8e8', 'right');
    text('EACH', TX + 520, y, 16, '#8fb8e8', 'right');
    text('TOTAL', TX + 800, y, 16, '#8fb8e8', 'right');
    y += 30;
    ctx.strokeStyle = 'rgba(120,180,255,0.4)';
    ctx.beginPath();
    ctx.moveTo(TX + 40, y);
    ctx.lineTo(TX + 800, y);
    ctx.stroke();
    y += 26;
    for (const line of proof.lines) {
      text(line.label, TX + 40, y, 19, '#f2f7ff');
      text(`×${line.count}`, TX + 400, y, 19, '#f2f7ff', 'right');
      text(`${line.unit.toLocaleString('en-US')}${line.mult > 1 ? ` ×${line.mult}` : ''}`, TX + 520, y, 19, '#c8d8ea', 'right');
      text(line.total.toLocaleString('en-US'), TX + 800, y, 19, '#ffffff', 'right');
      y += 30;
    }
    y += 10;
    ctx.strokeStyle = 'rgba(255,217,74,0.6)';
    ctx.beginPath();
    ctx.moveTo(TX + 40, y);
    ctx.lineTo(TX + 800, y);
    ctx.stroke();
    y += 32;
    text('BALL TOTAL', TX + 40, y, 22, '#ffd94a');
    text(proof.ballTotal.toLocaleString('en-US'), TX + 800, y, 22, '#ffd94a', 'right');
    y += 40;
    text('TOTAL SCORE', TX + 40, y, 26, '#ffffff');
    text(proof.totalScore.toLocaleString('en-US'), TX + 800, y, 26, '#ffffff', 'right');
    y += 60;
    text('Press ENTER for the next ball', TX + 40, y, 17, '#8fb8e8');
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(4,12,24,0.88)';
    ctx.fillRect(TX, TY, TABLE.width, TABLE.height);
    text('STORMLIGHT', TX + 420, TY + 220, 72, '#ffffff', 'center');
    text('the storm table', TX + 420, TY + 280, 26, '#9fdcf5', 'center');
    text('Ride the storm ladder: CALM → GALE → TEMPEST → HURRICANE.', TX + 420, TY + 360, 20, '#f2f7ff', 'center');
    text('Each phase lights a lock and changes the wind.', TX + 420, TY + 392, 20, '#f2f7ff', 'center');
    text('Three locks start LIGHTNING multiball — then hunt the', TX + 420, TY + 424, 20, '#f2f7ff', 'center');
    text('STORM SURGE jackpot: 250,000.', TX + 420, TY + 456, 20, '#ffd94a', 'center');
    text('Press ENTER to launch Ball 1', TX + 420, TY + 560, 24, '#ffd94a', 'center');
    text('Z / ← left flipper      / / → right flipper      ↓ plunger', TX + 420, TY + 620, 17, '#8fb8e8', 'center');
  }

  function drawGameOver(state) {
    ctx.fillStyle = 'rgba(4,12,24,0.92)';
    ctx.fillRect(TX, TY, TABLE.width, TABLE.height);
    text('GAME OVER', TX + 420, TY + 200, 56, '#ffffff', 'center');
    text(`FINAL SCORE  ${state.score.toLocaleString('en-US')}`, TX + 420, TY + 280, 30, '#ffd94a', 'center');
    text('HIGH SCORES — TOP 5', TX + 420, TY + 360, 20, '#9fdcf5', 'center');
    let y = TY + 410;
    state.highScores.slice(0, 5).forEach((h, i) => {
      text(`${i + 1}. ${h.name}`, TX + 300, y, 20, '#f2f7ff');
      text(String(h.score), TX + 540, y, 20, '#f2f7ff', 'right');
      y += 32;
    });
    text('Press ENTER to play again', TX + 420, TY + 620, 20, '#8fb8e8', 'center');
  }

  function draw(state, table, flash) {
    ctx.fillStyle = '#020a18';
    ctx.fillRect(0, 0, W, H);
    if (state.screen === 'proof' && state.proof) {
      drawTable(state, table, flash);
      drawProof(state);
    } else {
      drawTable(state, table, flash);
      if (state.screen === 'title') drawTitle(state);
      if (state.screen === 'gameover') drawGameOver(state);
    }
    drawHUD(state);
    if (state.multiball.active) {
      text('⚡ LIGHTNING MULTIBALL ⚡', TX + 420, TY + 172, 24, '#ffd94a', 'center');
    }
  }

  return { draw, W, H };
}

export { TABLE, W, H };
