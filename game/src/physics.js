// STORMLIGHT physics: fixed-timestep sub-stepped integration, circle ball against
// wall segments, bumper circles, drop-target boxes, a spinning bar and rotating
// flipper capsules. Pure functions, no DOM — the table is data passed in, so the
// whole table can be drop-tested in Node.
import { PHYSICS } from './config.js';

// One substep of gravity + wind on a ball. Wind pushes horizontally; its cap keeps
// the ball controllable even in HURRICANE.
export function applyForces(ball, dt, windAccel, windDir) {
  ball.vy += PHYSICS.gravity * dt;
  if (windAccel !== 0) {
    ball.vx += windAccel * windDir * dt;
    const cap = 720;
    if (ball.vx > cap) ball.vx = cap;
    if (ball.vx < -cap) ball.vx = -cap;
  }
  ball.vx *= 0.9995;
  ball.vy *= 0.9995;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > PHYSICS.maxSpeed) {
    ball.vx = (ball.vx / speed) * PHYSICS.maxSpeed;
    ball.vy = (ball.vy / speed) * PHYSICS.maxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
}

// Closest point on segment (x1,y1)-(x2,y2) to (px,py).
export function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

// Circle ball vs wall segment. Returns the penetration depth resolved (0 = no hit).
export function collideSegment(ball, seg, restitution) {
  const c = closestOnSegment(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
  const dx = ball.x - c.x;
  const dy = ball.y - c.y;
  const dist = Math.hypot(dx, dy);
  const min = ball.radius;
  if (dist >= min || dist === 0) return 0;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x += nx * (min - dist);
  ball.y += ny * (min - dist);
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
  }
  return min - dist;
}

// Circle ball vs bumper circle. Returns true on a hit.
export function collideCircle(ball, circle, restitution) {
  const dx = ball.x - circle.x;
  const dy = ball.y - circle.y;
  const dist = Math.hypot(dx, dy);
  const min = ball.radius + circle.r;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x += nx * (min - dist);
  ball.y += ny * (min - dist);
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
  }
  return true;
}

// Circle ball vs an axis-aligned box (drop target). Returns the face hit or null.
export function collideBox(ball, box) {
  const cx = Math.max(box.x, Math.min(ball.x, box.x + box.w));
  const cy = Math.max(box.y, Math.min(ball.y, box.y + box.h));
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const dist = Math.hypot(dx, dy);
  if (dist >= ball.radius || dist === 0) return null;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x += nx * (ball.radius - dist);
  ball.y += ny * (ball.radius - dist);
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= 1.42 * vn * nx;
    ball.vy -= 1.42 * vn * ny;
  }
  return Math.abs(nx) > Math.abs(ny) ? 'side' : 'top';
}

// Flipper: a capsule from a pivot, length L, angle a. The tip moves with angular
// velocity w, so a rising flipper throws the ball: the contact point's surface
// velocity is added to the ball. Returns true on a hit.
export function collideFlipper(ball, pivot, angle, length, angularVel) {
  const tipX = pivot.x + Math.cos(angle) * length;
  const tipY = pivot.y + Math.sin(angle) * length;
  const c = closestOnSegment(ball.x, ball.y, pivot.x, pivot.y, tipX, tipY);
  const dx = ball.x - c.x;
  const dy = ball.y - c.y;
  const dist = Math.hypot(dx, dy);
  const min = ball.radius + 9; // flipper capsule radius 9
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x += nx * (min - dist);
  ball.y += ny * (min - dist);
  // Surface velocity at the contact point from the flipper's rotation.
  const rx = c.x - pivot.x;
  const ry = c.y - pivot.y;
  const svx = -angularVel * ry;
  const svy = angularVel * rx;
  const rvx = ball.vx - svx;
  const rvy = ball.vy - svy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    ball.vx -= 1.15 * vn * nx;
    ball.vy -= 1.15 * vn * ny;
    // A rising flipper adds its own upward throw at the tip.
    if (angularVel !== 0) {
      ball.vy -= Math.abs(angularVel) * 6 * (c.t > 0.5 ? 1 : 0.4);
    }
  }
  return true;
}

// A sensor circle: true while the ball is inside it (gates, ramp mouths, lanes).
export function insideSensor(ball, sensor) {
  const dx = ball.x - sensor.x;
  const dy = ball.y - sensor.y;
  return dx * dx + dy * dy < (sensor.r + ball.radius) * (sensor.r + ball.radius);
}
