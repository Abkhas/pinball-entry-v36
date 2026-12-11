// The target bank: four drop targets facing the flippers, plus six standup targets on the flanks.
// Dropped targets stay down until the jackpot is collected; a standup comes right back, and the
// table remembers every hit.

import { DROP_TARGETS, STANDUPS } from './config.js';
import { resolveCirclePoint } from './vec.js';

const scratch = { x: 0, y: 0 };

export function createTargets({ damage }) {
  const drops = DROP_TARGETS.xs.map((x, index) => ({
    x,
    y: DROP_TARGETS.y,
    index,
    down: false,
    flash: 0,
  }));
  const standups = STANDUPS.seats.map((seat, index) => ({
    ...seat,
    r: STANDUPS.radius,
    index,
    flash: 0,
  }));

  function update(dt) {
    for (const d of drops) d.flash = Math.max(0, d.flash - dt * 3);
    for (const s of standups) s.flash = Math.max(0, s.flash - dt * 3);
  }

  function collide(ball, onScore) {
    for (const d of drops) {
      if (d.down) continue;
      const reach = DROP_TARGETS.halfWidth + ball.r;
      if (Math.abs(ball.x - d.x) > reach || Math.abs(ball.y - d.y) > ball.r + 16) continue;
      // The face is a flat plate: bounce off the side the ball came from.
      const fromBelow = ball.y < d.y;
      ball.y = d.y + (fromBelow ? -(ball.r + 16) : ball.r + 16);
      ball.vy *= -0.62;
      ball.vx *= 0.86;
      d.down = true;
      d.flash = 1;
      damage.onTarget();
      onScore(DROP_TARGETS.points, 'DROP TARGET');
      return { kind: 'drop', index: d.index, allDown: drops.every((t) => t.down) };
    }
    for (const s of standups) {
      const reach = s.r + ball.r;
      const dx = ball.x - s.x;
      const dy = ball.y - s.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > reach * reach) continue;
      // Only a ball moving *into* the post counts as a hit. A ball resting against it sits exactly
      // at contact distance, and without this it would re-score every physics step for ever.
      const d = Math.sqrt(d2) || 1;
      const approaching = ball.vx * (dx / d) + ball.vy * (dy / d) < -8;
      // Resolve against a scratch velocity pair: the resolver writes into it, and the ball keeps
      // its own velocity in vx/vy, so passing the ball twice would clobber its position.
      scratch.x = ball.vx;
      scratch.y = ball.vy;
      const n = resolveCirclePoint(ball, scratch, s, reach, 0.75);
      ball.vx = scratch.x;
      ball.vy = scratch.y;
      if (!n || !approaching) continue;
      s.flash = 1;
      damage.onTarget();
      onScore(STANDUPS.points, 'STANDUP');
      return { kind: 'standup', index: s.index };
    }
    return null;
  }

  function resetBank() {
    for (const d of drops) d.down = false;
  }

  function allDown() {
    return drops.every((d) => d.down);
  }

  return { drops, standups, update, collide, resetBank, allDown };
}
