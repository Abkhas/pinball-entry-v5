// STORMLIGHT table geometry: every wall, bumper, target, spinner, gate and lane
// as data. Physics collides against it; the renderer draws it. One source of
// truth, so the picture and the play can never disagree.
import { TABLE } from './config.js';

function seg(x1, y1, x2, y2, kind) {
  return { x1, y1, x2, y2, kind: kind || 'wall' };
}

// The dome over the table: an ellipse arc from the left wall, over the top, to
// the right wall. Segmented finely so the ball rolls around it smoothly.
function domeSegments(cx, cy, rx, ry, steps) {
  const out = [];
  for (let i = 0; i < steps; i += 1) {
    const a1 = Math.PI + (Math.PI * i) / steps;
    const a2 = Math.PI + (Math.PI * (i + 1)) / steps;
    out.push(seg(cx + Math.cos(a1) * rx, cy + Math.sin(a1) * ry, cx + Math.cos(a2) * rx, cy + Math.sin(a2) * ry, 'dome'));
  }
  return out;
}

export function buildTable() {
  const walls = [];
  // Dome: (20,280) over (420,40) to (820,280).
  walls.push(...domeSegments(420, 280, 400, 240, 24));
  // Side walls run all the way down to the drain line: below y=840 a ball must
  // only be able to drain or meet a flipper, never slip out sideways.
  walls.push(seg(20, 280, 20, 900, 'wall'));
  walls.push(seg(820, 280, 820, 900, 'wall'));
  // Plunger lane divider: the lane is x 780..820, separated from the playfield
  // along its whole length down to the floor — a ball in the right inlane or
  // outlane must stay in play (or drain), never slip sideways into the lane.
  walls.push(seg(780, 280, 780, 895, 'lane'));
  // One-way gate at the lane's top: a launched ball (moving up) passes through,
  // but a ball coming down the right side is bounced left into the playfield
  // instead of dropping back down the lane to the plunger. Without it the
  // orbit returns to the plunger and the ball never reaches the mid-table.
  walls.push(seg(780, 230, 815, 190, 'gate'));
  // Plunger floor: the served ball rests here until it is launched.
  walls.push(seg(778, 895, 822, 895, 'wall'));
  // Lighthouse ramp channel: an inner wall from the ramp mouth (720,600) up and
  // around the top. The ball climbs the channel between this wall and the dome,
  // rounds the top and drops back into play at the left of the arc.
  walls.push(seg(690, 620, 690, 260, 'ramp'));
  walls.push(seg(690, 260, 660, 205, 'ramp'));
  walls.push(seg(660, 205, 600, 165, 'ramp'));
  walls.push(seg(600, 165, 520, 142, 'ramp'));
  walls.push(seg(520, 142, 420, 140, 'ramp'));
  // The channel curves down on the left and drops the ball onto the bumper
  // field instead of handing it back to the dome: the orbit feeds the middle.
  walls.push(seg(420, 140, 330, 240, 'ramp'));
  // Left deflector: a ball sliding down the left wall is sent right, into the
  // bumpers, instead of straight to the outlane. The outlane itself (x < 100)
  // still drains — the deflector only catches balls right of it.
  walls.push(seg(100, 420, 210, 350, 'guide'));
  // Slingshots: triangular kickers above the flippers.
  walls.push(seg(150, 690, 285, 780, 'sling-left'));
  walls.push(seg(150, 690, 150, 790, 'wall'));
  walls.push(seg(150, 790, 285, 780, 'wall'));
  walls.push(seg(690, 690, 555, 780, 'sling-right'));
  walls.push(seg(690, 690, 690, 790, 'wall'));
  walls.push(seg(690, 790, 555, 780, 'wall'));
  // Inlane / outlane dividers and guides.
  walls.push(seg(115, 760, 115, 860, 'lane'));
  walls.push(seg(725, 760, 725, 860, 'lane'));
  walls.push(seg(210, 760, 280, 830, 'guide'));
  walls.push(seg(280, 830, 300, 860, 'guide'));
  walls.push(seg(630, 760, 560, 830, 'guide'));
  walls.push(seg(560, 830, 540, 860, 'guide'));

  const bumpers = [
    { x: 300, y: 300, r: 30, name: 'Rod A' },
    { x: 440, y: 245, r: 30, name: 'Rod B' },
    { x: 580, y: 300, r: 30, name: 'Rod C' },
  ];

  // The cloud bank: five drop targets spelling S-T-O-R-M.
  const targets = [];
  const letters = ['S', 'T', 'O', 'R', 'M'];
  for (let i = 0; i < 5; i += 1) {
    targets.push({ x: 216 + i * 64, y: 430, w: 52, h: 26, letter: letters[i], down: false });
  }

  const spinner = { x: 580, y: 520, length: 100, angle: 0, speed: 0 };

  // Wave buoys: three round rollovers across the mid-table, so the band between
  // the S-T-O-R-M bank and the slingshots is lit targets, not empty dark water.
  const buoys = [
    { x: 250, y: 600, r: 22 },
    { x: 420, y: 600, r: 22 },
    { x: 590, y: 600, r: 22 },
  ];

  // Sensors: circles the ball passes through. Each has an id the game logic
  // listens for, a cooldown so one pass fires once, and a label for the HUD.
  const sensors = [
    { id: 'ramp', x: 720, y: 600, r: 30, label: 'LIGHTHOUSE RAMP 15,000', cooldown: 0 },
    { id: 'orbitL', x: 95, y: 150, r: 26, label: 'LEFT ORBIT 12,000', cooldown: 0 },
    { id: 'orbitR', x: 745, y: 150, r: 26, label: 'RIGHT ORBIT 12,000', cooldown: 0 },
    { id: 'roll1', x: 330, y: 260, r: 20, label: 'ROLLOVER 4,000', cooldown: 0 },
    { id: 'roll2', x: 200, y: 95, r: 20, label: 'ROLLOVER 4,000', cooldown: 0 },
    { id: 'roll3', x: 640, y: 95, r: 20, label: 'ROLLOVER 4,000', cooldown: 0 },
    { id: 'inlaneL', x: 165, y: 800, r: 22, label: 'INLANE 2,500', cooldown: 0 },
    { id: 'inlaneR', x: 678, y: 800, r: 22, label: 'INLANE 2,500', cooldown: 0 },
    { id: 'skill', x: 800, y: 170, r: 26, label: 'SKILL SHOT 25,000', cooldown: 0 },
    { id: 'buoy1', x: 250, y: 600, r: 22, label: 'WAVE BUOY 4,000', cooldown: 0 },
    { id: 'buoy2', x: 420, y: 600, r: 22, label: 'WAVE BUOY 4,000', cooldown: 0 },
    { id: 'buoy3', x: 590, y: 600, r: 22, label: 'WAVE BUOY 4,000', cooldown: 0 },
  ];

  const flippers = {
    left: { pivot: { x: 300, y: 860 }, length: 95, rest: 0.56, active: -0.49 },
    right: { pivot: { x: 540, y: 860 }, length: 95, rest: Math.PI - 0.56, active: Math.PI + 0.49 },
  };

  return { walls, bumpers, targets, spinner, buoys, sensors, flippers };
}

// The drain: anything past this line is gone (centre gap or an outlane).
export function isDrained(ball) {
  return ball.y > TABLE.drainY;
}
