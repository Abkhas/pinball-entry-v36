// The two flippers. They are capsules that sweep an arc; the ball is kicked by the surface moving
// under it, not by a flat impulse, so a hit near the tip is lively and a hit near the pivot is soft.
// A worn flipper sweeps slower, and a broken one barely sweeps at all.

import { FLIPPERS, DEG, PHYSICS } from './config.js';

const { length, radius } = FLIPPERS;

function capsuleHit(ball, pivot, angle) {
  const tip = { x: pivot.x + Math.cos(angle) * length, y: pivot.y + Math.sin(angle) * length };
  const abx = tip.x - pivot.x;
  const aby = tip.y - pivot.y;
  const l2 = abx * abx + aby * aby;
  let t = ((ball.x - pivot.x) * abx + (ball.y - pivot.y) * aby) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const c = { x: pivot.x + abx * t, y: pivot.y + aby * t };
  let nx = ball.x - c.x;
  let ny = ball.y - c.y;
  const d = Math.hypot(nx, ny);
  const reach = radius + ball.r;
  if (d >= reach) return null;
  if (d < 1e-6) {
    nx = -aby;
    ny = abx;
    const l = Math.hypot(nx, ny);
    nx /= l;
    ny /= l;
  } else {
    nx /= d;
    ny /= d;
  }
  return { nx, ny, d, reach, t, c };
}

export function createFlippers() {
  const left = {
    side: -1,
    pivot: FLIPPERS.leftPivot,
    angle: FLIPPERS.restAngle,
    target: FLIPPERS.restAngle,
    omega: 0,
    power: 1,
    glow: 0,
  };
  const right = {
    side: 1,
    pivot: FLIPPERS.rightPivot,
    angle: Math.PI - FLIPPERS.restAngle,
    target: Math.PI - FLIPPERS.restAngle,
    omega: 0,
    power: 1,
    glow: 0,
  };

  function setPower(side, power) {
    (side < 0 ? left : right).power = power;
  }

  /** Advance both flippers one physics step. `held` is {left, right} booleans. */
  function step(dt, held) {
    for (const f of [left, right]) {
      const rest = f.side < 0 ? FLIPPERS.restAngle : Math.PI - FLIPPERS.restAngle;
      const up = f.side < 0 ? FLIPPERS.upAngle : Math.PI - FLIPPERS.upAngle;
      f.target = held[f.side < 0 ? 'left' : 'right'] ? up : rest;
      const up2 = f.target > f.angle;
      // Speed is measured in the direction of travel, so the mirror does not change the feel.
      const base = up2 ? FLIPPERS.upSpeed : FLIPPERS.downSpeed;
      const speed = up2 ? base * f.power : base;
      const delta = f.target - f.angle;
      const maxStep = speed * dt;
      const move = Math.abs(delta) < maxStep ? delta : Math.sign(delta) * maxStep;
      f.angle += move;
      f.omega = move / dt;
      f.glow = Math.max(0, f.glow - dt * 4);
    }
  }

  /** Ball against flipper: position push-out, then a kick from the moving surface. */
  function collide(ball, side, dt = PHYSICS.step) {
    const f = side < 0 ? left : right;
    const hit = capsuleHit(ball, f.pivot, f.angle);
    if (!hit) return null;
    const { nx, ny, d, reach, c } = hit;
    ball.x = c.x + nx * reach;
    ball.y = c.y + ny * reach;
    const rx = c.x - f.pivot.x;
    const ry = c.y - f.pivot.y;
    // Surface velocity at the contact point: omega x r, in 2D.
    const sx = -f.omega * ry;
    const sy = f.omega * rx;
    const rvx = ball.vx - sx;
    const rvy = ball.vy - sy;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return null;
    const bounce = -(1 + FLIPPERS.restitution) * vn;
    ball.vx += nx * bounce;
    ball.vy += ny * bounce;
    // A slow ball lying on the flipper should slide toward the tip, not sit there.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 160) {
      const tx = Math.cos(f.angle);
      const ty = Math.sin(f.angle);
      const dv = 520 * dt;
      ball.vx += tx * dv;
      ball.vy += ty * dv;
    }
    if (speed > FLIPPERS.maxKick) {
      const k = FLIPPERS.maxKick / speed;
      ball.vx *= k;
      ball.vy *= k;
    }
    f.glow = 1;
    return { side, impact: Math.abs(vn), speed: Math.hypot(ball.vx, ball.vy), at: c };
  }

  function tipOf(side) {
    const f = side < 0 ? left : right;
    return {
      x: f.pivot.x + Math.cos(f.angle) * length,
      y: f.pivot.y + Math.sin(f.angle) * length,
    };
  }

  /** Where a flipper's capsule ends are, for the painter and for aiming the autopilot. */
  function pose(side) {
    const f = side < 0 ? left : right;
    return { pivot: f.pivot, angle: f.angle, tip: tipOf(side), glow: f.glow, power: f.power };
  }

  return { left, right, step, collide, pose, setPower, length, radius };
}
