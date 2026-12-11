// The two orbit switches at the top of the side lanes, and the three rollover lanes under the arc.
// Sweeping an orbit or rolling a lane all the way over both count and both scuff the table, but a
// lane that has been lit stays lit until all three are lit, which buys a repair discount.

import { ORBITS, TOP_LANES } from './config.js';

export function createOrbits({ damage }) {
  const switches = ORBITS.seats.map((seat, index) => ({
    ...seat,
    index,
    cooldown: 0,
    flash: 0,
    sweeps: 0,
  }));
  const lanes = TOP_LANES.xs.map((x, index) => ({ x, y: TOP_LANES.y, index, lit: false, flash: 0, cooldown: 0 }));
  const state = { laneComplete: false, coupons: 0 };

  function update(dt) {
    for (const s of switches) {
      s.cooldown = Math.max(0, s.cooldown - dt);
      s.flash = Math.max(0, s.flash - dt * 2);
    }
    for (const l of lanes) {
      l.flash = Math.max(0, l.flash - dt * 2);
      l.cooldown = Math.max(0, l.cooldown - dt);
    }
  }

  /** Orbit switches: a zone at the top of each side lane, with a re-arm time. */
  function touchOrbits(ball) {
    for (const s of switches) {
      if (s.cooldown > 0) continue;
      const dx = ball.x - s.x;
      const dy = ball.y - s.y;
      if (Math.hypot(dx, dy) > 42) continue;
      s.cooldown = ORBITS.cooldown;
      s.flash = 1;
      s.sweeps += 1;
      damage.onOrbit();
      return { kind: 'orbit', index: s.index, points: ORBITS.points };
    }
    return null;
  }

  /** Top lanes: a rollover in each of the three lanes under the arc. */
  function touchLanes(ball) {
    for (const l of lanes) {
      if (Math.abs(ball.x - l.x) > 46) continue;
      if (Math.abs(ball.y - l.y) > 30) continue;
      if (l.cooldown > 0) continue;
      l.cooldown = 0.8;
      l.flash = 1;
      const first = !l.lit;
      if (first) {
        l.lit = true;
        damage.onLane();
        const all = lanes.every((x) => x.lit);
        if (all) {
          state.laneComplete = true;
          const granted = damage.grantCoupon();
          for (const x of lanes) x.lit = false;
          return { kind: 'lane', index: l.index, points: TOP_LANES.points, coupon: granted };
        }
        return { kind: 'lane', index: l.index, points: TOP_LANES.points, coupon: false };
      }
    }
    return null;
  }

  function resetLanes() {
    for (const l of lanes) l.lit = false;
  }

  return { switches, lanes, state, update, touchOrbits, touchLanes, resetLanes };
}
