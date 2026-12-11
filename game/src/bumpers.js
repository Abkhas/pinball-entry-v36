// Three pop bumpers. A live bumper throws the ball back out and pays; a broken one is still solid
// steel but gives nothing, and you can see the difference in the dark cap.

import { BUMPERS } from './config.js';
import { resolveCirclePoint } from './vec.js';

// The resolver writes into a velocity pair, and the ball keeps its velocity in vx/vy: hand it a
// scratch pair so a bounce never overwrites the ball's position by mistake.
const scratch = { x: 0, y: 0 };

export function createBumpers({ damage }) {
  const list = BUMPERS.seats.map((seat, index) => ({
    ...seat,
    index,
    key: `bumper${index}`,
    flash: 0,
    hits: 0,
  }));

  function update(dt) {
    for (const b of list) b.flash = Math.max(0, b.flash - dt * 2.4);
  }

  /** Contact with the ball; returns a hit description when a live bumper fires. */
  function collide(ball) {
    for (const b of list) {
      const reach = BUMPERS.radius + ball.r;
      const dx = ball.x - b.x;
      const dy = ball.y - b.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > reach * reach) continue;
      // A ball resting on the skirt is already at contact distance; only count real approaches so
      // the bumper cannot fire on the same contact step after step.
      const d = Math.sqrt(d2) || 1;
      const approaching = ball.vx * (dx / d) + ball.vy * (dy / d) < -8;
      const broken = damage.isBroken(b.key);
      scratch.x = ball.vx;
      scratch.y = ball.vy;
      const n = resolveCirclePoint(ball, scratch, b, reach, broken ? 0.4 : BUMPERS.restitution);
      ball.vx = scratch.x;
      ball.vy = scratch.y;
      if (!n || !approaching) continue;
      b.hits += 1;
      if (broken) {
        b.flash = Math.max(b.flash, 0.12);
        return { broken: true, index: b.index, points: 0 };
      }
      ball.vx += n.x * BUMPERS.kick;
      ball.vy += n.y * BUMPERS.kick;
      b.flash = 1;
      const res = damage.onBumper(b.index);
      return { broken: res.broke, index: b.index, points: BUMPERS.points };
    }
    return null;
  }

  return { list, update, collide };
}
