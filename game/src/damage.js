// The machine's memory. Every hard event leaves wear on the part that took it and takes condition
// off the table. Condition never comes back on its own: not between balls, not after a drain. Only
// a paid repair moves it, and the repair is paid for out of the score it is protecting.

import { DAMAGE, REPAIRS } from './config.js';

export const PART_NAMES = {
  flipperL: 'LEFT FLIPPER',
  flipperR: 'RIGHT FLIPPER',
  'bumper0': 'BUMPER 1',
  'bumper1': 'BUMPER 2',
  'bumper2': 'BUMPER 3',
  'ramp0': 'LEFT RAMP',
  'ramp1': 'RIGHT RAMP',
};

export function createDamage() {
  const state = {
    condition: DAMAGE.ceiling,
    parts: {
      flipperL: { wear: 0, broken: false, kind: 'flipper' },
      flipperR: { wear: 0, broken: false, kind: 'flipper' },
      bumper0: { wear: 0, broken: false, kind: 'bumper' },
      bumper1: { wear: 0, broken: false, kind: 'bumper' },
      bumper2: { wear: 0, broken: false, kind: 'bumper' },
      ramp0: { wear: 0, broken: false, kind: 'ramp' },
      ramp1: { wear: 0, broken: false, kind: 'ramp' },
    },
    coupon: false,
    /** What the current ball has cost, line by line. Reset when the next ball is launched. */
    ball: freshBall(),
    /** Every ball's bill, for the report at the end. */
    history: [],
    repairs: 0,
    spent: 0,
  };

  function freshBall() {
    return {
      flipperHits: 0,
      bumperHits: 0,
      rampShots: 0,
      orbitSweeps: 0,
      targetHits: 0,
      slingHits: 0,
      laneHits: 0,
      drains: 0,
      lost: 0,
      byCategory: {},
      broke: [],
      patch: 0,
      repaired: [],
    };
  }

  function mult() {
    return DAMAGE.multiplier(state.condition);
  }

  /** The highest multiplier the table can still reach: its condition right now. */
  function ceiling() {
    return mult();
  }

  function take(amount, category = 'other') {
    const before = state.condition;
    state.condition = Math.max(DAMAGE.floor, state.condition - amount);
    const lost = before - state.condition;
    state.ball.lost += lost;
    state.ball.byCategory[category] = (state.ball.byCategory[category] || 0) + lost;
    return lost;
  }

  /** Wear a part and break it if it is used up. Returns true on the hit that broke it. */
  function wearPart(partKey, amount) {
    const part = state.parts[partKey];
    if (!part) return false;
    if (part.broken) return false;
    part.wear = Math.min(DAMAGE.breakAt, part.wear + amount);
    if (part.wear >= DAMAGE.breakAt) {
      part.broken = true;
      if (!state.ball.broke.includes(partKey)) state.ball.broke.push(partKey);
      return true;
    }
    return false;
  }

  /** A flipper shot: the flipper takes the worst of it. */
  function onFlipper(side) {
    state.ball.flipperHits += 1;
    const key = side < 0 ? 'flipperL' : 'flipperR';
    const broke = wearPart(key, DAMAGE.flipperWear);
    take(DAMAGE.flipperShot, 'flipper');
    return { broke, key };
  }

  /** A bumper hit, scored or not. */
  function onBumper(index) {
    state.ball.bumperHits += 1;
    const key = `bumper${index}`;
    const broke = wearPart(key, DAMAGE.bumperWear);
    take(DAMAGE.bumper, 'bumper');
    return { broke, key };
  }

  function onRamp(index) {
    state.ball.rampShots += 1;
    const key = `ramp${index}`;
    const broke = wearPart(key, DAMAGE.rampWear);
    take(DAMAGE.ramp, 'ramp');
    return { broke, key };
  }

  function onSling() {
    state.ball.slingHits += 1;
    take(DAMAGE.sling, 'sling');
  }

  function onTarget() {
    state.ball.targetHits += 1;
    take(DAMAGE.target, 'target');
  }

  function onOrbit() {
    state.ball.orbitSweeps += 1;
    take(DAMAGE.orbit, 'orbit');
  }

  function onLane() {
    state.ball.laneHits += 1;
    take(DAMAGE.lane, 'lane');
  }

  function onNudge() {
    take(DAMAGE.nudge, 'nudge');
  }

  /** The one that really costs: the ball is gone and the table goes with it. */
  function onDrain() {
    state.ball.drains += 1;
    take(DAMAGE.drain, 'drain');
  }

  function deadParts() {
    return Object.keys(state.parts).filter((k) => state.parts[k].broken);
  }

  function isBroken(partKey) {
    return Boolean(state.parts[partKey] && state.parts[partKey].broken);
  }

  function isWeak(partKey) {
    const part = state.parts[partKey];
    if (!part) return false;
    return part.broken ? 0.42 : part.wear >= 70 ? 0.62 : 1;
  }

  /** The part the machine would fix first: the worst wear among the broken, then the worn. */
  function worstPart() {
    let best = null;
    for (const [key, part] of Object.entries(state.parts)) {
      const score = (part.broken ? 1000 : 0) + part.wear;
      if (part.wear < 30 && !part.broken) continue;
      if (!best || score > best.score) best = { key, part, score };
    }
    return best;
  }

  function priceOf(entry) {
    const base = entry.price;
    return Math.round(state.coupon ? base * (1 - 0.25) : base);
  }

  /** The three rows of the service menu. Row 1 is whatever is most urgent right now. */
  function serviceRows() {
    const worst = worstPart();
    const rows = [];
    if (worst) {
      const def = REPAIRS.find((r) => r.restores === worst.part.kind);
      rows.push({
        key: worst.key,
        action: 'repair',
        label: def.label,
        part: PART_NAMES[worst.key],
        price: priceOf(def),
        condition: def.condition,
        restores: def.restores,
        urgent: worst.part.broken,
        wear: worst.part.wear,
      });
    }
    const patch = REPAIRS.find((r) => r.key === 'patch');
    rows.push({
      key: 'patch',
      action: 'patch',
      label: patch.label,
      part: 'WHOLE TABLE',
      price: priceOf(patch),
      condition: patch.condition,
      restores: 'table',
      urgent: state.condition < 50,
      wear: 0,
    });
    rows.push({
      key: 'ride',
      action: 'ride',
      label: 'RIDE IT OUT',
      part: 'NO REPAIRS',
      price: 0,
      condition: 0,
      restores: 'none',
      safe: true,
      wear: 0,
    });
    return rows;
  }

  /**
   * Pay for a row. Returns a receipt for the log and the HUD, or {refused} if the score cannot
   * cover it. Riding it out always succeeds and always costs nothing.
   */
  function apply(row, wallet) {
    if (!row || row.action === 'ride') {
      return { ok: true, kind: 'ride', price: 0, condition: 0, text: 'RIDE IT OUT: NO REPAIRS, NO COST' };
    }
    if (wallet < row.price) {
      return { ok: false, kind: 'refused', price: row.price, text: 'NOT ENOUGH SCORE' };
    }
    const before = state.condition;
    state.condition = Math.min(DAMAGE.ceiling, state.condition + row.condition);
    state.repairs += 1;
    state.spent += row.price;
    state.ball.repaired.push(row.label);
    state.ball.patch += row.condition;
    if (row.action === 'repair') {
      const part = state.parts[row.key];
      if (part) {
        part.broken = false;
        part.wear = DAMAGE.repairWear;
      }
    }
    if (state.coupon) state.coupon = false;
    const gained = state.condition - before;
    return {
      ok: true,
      kind: row.action,
      price: row.price,
      condition: gained,
      text: `${row.label}: -${row.price.toLocaleString('en-US')} SCORE, +${gained}% TABLE`,
    };
  }

  /** Close the ball's bill and file it. */
  function closeBall(ballNumber) {
    const row = { ...state.ball, ballNumber, condition: state.condition, mult: mult() };
    state.history.push(row);
    state.ball = freshBall();
    return row;
  }

  function grantCoupon() {
    if (state.coupon) return false;
    state.coupon = true;
    return true;
  }

  return {
    state,
    mult,
    ceiling,
    take,
    onFlipper,
    onBumper,
    onRamp,
    onSling,
    onTarget,
    onOrbit,
    onLane,
    onNudge,
    onDrain,
    isBroken,
    isWeak,
    worstPart,
    deadParts,
    serviceRows,
    apply,
    closeBall,
    grantCoupon,
    get condition() {
      return state.condition;
    },
  };
}
