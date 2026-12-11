// Two wire ramps. A shot up the mouth is captured and the ball rides a raised rail over the top of
// the playfield, then drops out at the far end. A worn ramp jams: the mouth becomes a closed gate
// that throws the ball back, and it does not pay. The mouth is drawn with a hazard board when shut.

import { RAMPS } from './config.js';
import { distanceToSegment } from './vec.js';

function buildPath(def) {
  const cum = [0];
  let total = 0;
  for (let i = 1; i < def.path.length; i += 1) {
    total += Math.hypot(def.path[i].x - def.path[i - 1].x, def.path[i].y - def.path[i - 1].y);
    cum.push(total);
  }
  return { cum, total };
}

/** Height of the rail above the surface at a point along it: flat 44 high, tapering at the ends. */
function railHeight(progress) {
  const rise = Math.min(1, progress * 6) * Math.min(1, (1 - progress) * 5);
  return 16 + 40 * rise;
}

export function createRamps({ damage }) {
  const ramps = RAMPS.defs.map((def, index) => {
    const { cum, total } = buildPath(def);
    return {
      ...def,
      index,
      key: `ramp${index}`,
      cum,
      total,
      riding: false,
      progress: 0,
      flash: 0,
      jamFlash: 0,
      hits: 0,
    };
  });

  function pointAt(ramp, progress) {
    const d = progress * ramp.total;
    let i = 1;
    while (i < ramp.cum.length - 1 && ramp.cum[i] < d) i += 1;
    const a = ramp.path[i - 1];
    const b = ramp.path[i];
    const segLen = ramp.cum[i] - ramp.cum[i - 1] || 1;
    const t = (d - ramp.cum[i - 1]) / segLen;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      height: railHeight(progress),
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }

  /** The raised rail as plain 3D segments, for the painter. */
  function railPoints(ramp, steps = 26) {
    const out = [];
    for (let i = 0; i <= steps; i += 1) {
      const p = pointAt(ramp, i / steps);
      out.push({ x: p.x, y: p.y, z: p.height });
    }
    return out;
  }

  function update(dt) {
    for (const r of ramps) {
      r.flash = Math.max(0, r.flash - dt * 2.5);
      r.jamFlash = Math.max(0, r.jamFlash - dt * 1.4);
    }
  }

  /** Try to swallow the ball at a ramp mouth. Returns what happened, or null if no mouth. */
  function tryCapture(ball) {
    for (const ramp of ramps) {
      const d = Math.hypot(ball.x - ramp.mouth.x, ball.y - ramp.mouth.y);
      if (d > RAMPS.mouthRadius + ball.r) continue;
      const jammed = damage.isBroken(ramp.key);
      if (jammed) {
        // Closed gate: throw the ball back down the way it came.
        const nx = (ball.x - ramp.mouth.x) / (d || 1);
        const ny = (ball.y - ramp.mouth.y) / (d || 1);
        ball.x = ramp.mouth.x + nx * (RAMPS.mouthRadius + ball.r + 1);
        ball.y = ramp.mouth.y + ny * (RAMPS.mouthRadius + ball.r + 1);
        const speed = Math.hypot(ball.vx, ball.vy);
        ball.vx = nx * speed * 0.45;
        ball.vy = -Math.abs(ny * speed * 0.5) - 120;
        ramp.jamFlash = 1;
        ramp.hits += 1;
        return { jammed: true, index: ramp.index, key: ramp.key };
      }
      if (ball.vy < 40) continue; // Entering from above: the mouth is a scoop, not a funnel.
      ramp.riding = true;
      ramp.progress = 0;
      ramp.flash = 1;
      ramp.hits += 1;
      ball.held = true;
      return { captured: true, index: ramp.index, key: ramp.key, jackpot: false };
    }
    return null;
  }

  /** Advance a riding ball along its rail; returns an exit record on the frame it leaves. */
  function ride(dt) {
    for (const ramp of ramps) {
      if (!ramp.riding) continue;
      ramp.progress += (RAMPS.speed * dt) / ramp.total;
      if (ramp.progress < 1) continue;
      ramp.riding = false;
      ramp.progress = 0;
      return { exited: true, index: ramp.index, exit: ramp.exit };
    }
    return null;
  }

  function ballOn(ramp) {
    const p = pointAt(ramp, ramp.progress);
    return { x: p.x, y: p.y, z: p.height, angle: p.angle, index: ramp.index };
  }

  function jammedCount() {
    return ramps.filter((r) => damage.isBroken(r.key)).length;
  }

  /** For the painter: is any part of the mouth inside this rect? */
  function mouthNear(p, radius = 60) {
    return ramps.map((r) => ({ ramp: r, d: distanceToSegment(p, r.mouth, r.mouth) })).filter((x) => x.d < radius);
  }

  return { ramps, update, tryCapture, ride, ballOn, railPoints, pointAt, jammedCount, mouthNear };
}
