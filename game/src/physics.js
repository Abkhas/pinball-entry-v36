// Ball motion and the static world: gravity, drag, the speed cap, and collisions with the walls,
// posts and lane rails. Features the ball can trigger (bumpers, targets, ramps) live in their own
// files; this one only knows how to move a circle and bounce it off fixed steel.

import { PHYSICS } from './config.js';
import { resolveCircleSegment, resolveCirclePoint, norm } from './vec.js';

export function createBall(x, y) {
  return { x, y, vx: 0, vy: 0, r: PHYSICS.ballRadius, held: true };
}

export function integrate(ball, dt) {
  if (ball.held) return;
  ball.vy -= PHYSICS.gravity * dt;
  const drag = Math.max(0, 1 - PHYSICS.drag * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > PHYSICS.maxSpeed) {
    const k = PHYSICS.maxSpeed / speed;
    ball.vx *= k;
    ball.vy *= k;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
}

// The collision helpers want position and velocity as two separate {x, y} pairs, and the ball keeps
// its velocity in vx/vy. One scratch pair is reused so a bounce costs no allocation.
const scratch = { x: 0, y: 0 };

function bounce(ball, resolve, ...rest) {
  scratch.x = ball.vx;
  scratch.y = ball.vy;
  const n = resolve(ball, scratch, ...rest);
  ball.vx = scratch.x;
  ball.vy = scratch.y;
  return n;
}

/**
 * Bounce the ball off every wall segment it is inside. Returns the tags it touched, so the game
 * can fire the slingshots and the ramp scoops without this file knowing what they are.
 */
export function collideSegments(ball, segments) {
  const touched = [];
  for (const s of segments) {
    const n = bounce(ball, resolveCircleSegment, s.a, s.b, ball.r, PHYSICS.wallBounce, PHYSICS.wallGrip);
    if (n) touched.push({ tag: s.tag, normal: n, segment: s, ...(s.sling !== undefined ? { sling: s.sling } : {}) });
  }
  return touched;
}

export function collidePosts(ball, posts) {
  const touched = [];
  for (const p of posts) {
    const n = bounce(ball, resolveCirclePoint, p, ball.r + p.r, 0.5);
    if (n) touched.push({ tag: p.tag, post: p, normal: n });
  }
  return touched;
}

/** Keep a ball that clipped a corner inside the table rather than outside the art. */
export function clampToTable(ball, halfWidth) {
  if (ball.x < -halfWidth + ball.r) {
    ball.x = -halfWidth + ball.r;
    if (ball.vx < 0) ball.vx *= -0.3;
  }
  if (ball.x > halfWidth - ball.r) {
    ball.x = halfWidth - ball.r;
    if (ball.vx > 0) ball.vx *= -0.3;
  }
}

export { norm };
