// The machine, assembled: one table, one ball, three of everything else. This file owns the state
// machine (attract, launch, play, the bill between balls, game over) and the order of operations in
// a physics step. It also builds the ball's bill, which is the report the player reads between
// balls: what the ball cost, line by line, and what the next one is worth because of it.

import { BALLS, PHYSICS, SLINGSHOTS, RAMPS, DAMAGE, TABLE, RIVAL } from './config.js';
import { createTable } from './table.js';
import { createDamage, PART_NAMES } from './damage.js';
import { createFlippers } from './flippers.js';
import { createBumpers } from './bumpers.js';
import { createTargets } from './targets.js';
import { createRamps } from './ramps.js';
import { createOrbits } from './orbits.js';
import { createScoring } from './scoring.js';
import { createBall, integrate, collideSegments, collidePosts, clampToTable } from './physics.js';
import { makeRandom } from './random.js';

const CATEGORY_ROWS = [
  { key: 'flipper', plural: 'FLIPPER HITS' },
  { key: 'bumper', plural: 'BUMPER HITS' },
  { key: 'ramp', plural: 'RAMP SHOTS' },
  { key: 'orbit', plural: 'ORBIT SWEEPS' },
  { key: 'sling', plural: 'SLINGSHOTS' },
  { key: 'target', plural: 'TARGET HITS' },
  { key: 'lane', plural: 'LANE ROLLOVERS' },
  { key: 'drain', plural: 'DRAINS' },
];

export function createGame({ seed = 0x5eed1 } = {}) {
  const table = createTable();
  const random = makeRandom(seed);
  const flippers = createFlippers();

  let damage;
  let bumpers;
  let targets;
  let ramps;
  let orbits;
  let scorer;
  let ball;

  const state = {
    phase: 'attract',
    ballNumber: 1,
    ballsLeft: BALLS,
    menu: null,
    menuOpenedAt: 0,
    bill: null,
    report: null,
    gameOver: false,
    launchCharge: 0,
    autoLaunch: 0,
    nudgeCooldown: 0,
    stuckFor: 0,
    quietFor: 0,
    quietScore: 0,
    time: 0,
    tilt: 0,
    message: null,
    messageUntil: 0,
    lastEvent: null,
  };

  function reset() {
    damage = createDamage();
    bumpers = createBumpers({ damage });
    targets = createTargets({ damage });
    ramps = createRamps({ damage });
    orbits = createOrbits({ damage });
    scorer = createScoring({ damage });
    state.phase = 'attract';
    state.ballNumber = 1;
    state.ballsLeft = BALLS;
    state.menu = null;
    state.bill = null;
    state.report = null;
    state.gameOver = false;
    state.time = 0;
    state.message = null;
    state.tilt = 0;
    ball = createBall(TABLE.launchX, TABLE.launchY);
    ball.held = true;
  }

  function say(text, seconds = 2.4) {
    state.message = text;
    state.messageUntil = state.time + seconds;
  }

  function newGame() {
    reset();
    startBall();
  }

  function startBall() {
    ball = createBall(TABLE.launchX, TABLE.launchY);
    ball.held = true;
    state.phase = 'launch';
    state.launchCharge = 0;
    state.autoLaunch = 0;
    state.ballsLeft = BALLS - state.ballNumber + 1;
    state.menu = null;
    state.stuckFor = 0;
    state.quietFor = 0;
    state.quietScore = scorer.state.score;
    say(`BALL ${state.ballNumber} · TABLE ${Math.round(damage.condition)}%`, 2.2);
  }

  function launch(power = 1) {
    ball.held = false;
    const p = Math.max(0.55, Math.min(1, power));
    ball.vx = -12 + random.range(-8, 8);
    ball.vy = TABLE.launchSpeed * p;
    state.phase = 'play';
    state.launchCharge = 0;
  }

  /** The bill for the ball that just ended, as the lines the report screen prints. */
  function buildReport(bill) {
    const lines = [];
    for (const row of CATEGORY_ROWS) {
      const lost = bill.byCategory[row.key] || 0;
      if (lost <= 0.0001) continue;
      const n = (count, one, many) => `${count} ${count === 1 ? one : many}`;
      let label = row.plural;
      if (row.key === 'flipper') label = n(bill.flipperHits, 'FLIPPER SHOT', 'FLIPPER SHOTS');
      if (row.key === 'bumper') {
        const dead = damage.deadParts().filter((k) => k.startsWith('bumper')).length;
        label = n(bill.bumperHits, 'BUMPER HIT', 'BUMPER HITS');
        if (dead) label += `, ${dead} DEAD`;
      }
      if (row.key === 'ramp') label = n(bill.rampShots, 'RAMP SHOT', 'RAMP SHOTS');
      if (row.key === 'drain') label = `${n(bill.drains, 'DRAIN', 'DRAINS')} @ -${DAMAGE.drain}%`;
      if (row.key === 'orbit') label = n(bill.orbitSweeps, 'ORBIT SWEEP', 'ORBIT SWEEPS');
      if (row.key === 'target') label = n(bill.targetHits, 'TARGET HIT', 'TARGET HITS');
      if (row.key === 'sling') label = n(bill.slingHits, 'SLINGSHOT', 'SLINGSHOTS');
      if (row.key === 'lane') label = n(bill.laneHits, 'LANE ROLLOVER', 'LANE ROLLOVERS');
      lines.push({ label, lost, value: `-${lost.toFixed(1)}%` });
    }
    const total = bill.lost + (bill.patch || 0);
    return {
      ballNumber: bill.ballNumber,
      lines,
      lost: bill.lost,
      patch: bill.patch || 0,
      net: bill.lost - (bill.patch || 0),
      table: damage.condition,
      ceiling: damage.mult(),
      repaired: bill.repaired,
    };
  }

  function endBall() {
    damage.onDrain();
    ball.held = true;
    state.phase = 'ballEnd';
    const bill = damage.closeBall(state.ballNumber);
    state.bill = bill;
    state.report = buildReport(bill);
    state.menu = { rows: damage.serviceRows(), openedAt: state.time, context: 'report' };
    scorer.pushPopup('BALL END', 'bad');
  }

  function nextBall() {
    if (state.ballNumber >= BALLS) {
      state.phase = 'gameOver';
      state.gameOver = true;
      state.menu = null;
      return;
    }
    state.ballNumber += 1;
    startBall();
  }

  function openMenu() {
    if (state.phase !== 'play' || state.menu) return;
    state.menu = { rows: damage.serviceRows(), openedAt: state.time, context: 'live' };
  }

  function closeMenu() {
    state.menu = null;
  }

  function buy(index) {
    if (!state.menu) return null;
    const row = state.menu.rows[index];
    if (!row) return null;
    const receipt = damage.apply(row, scorer.state.score);
    if (!receipt.ok) {
      say('NOT ENOUGH SCORE TO PAY FOR THAT', 1.8);
      return receipt;
    }
    if (receipt.price > 0) scorer.spend(receipt.price);
    scorer.pushPopup(receipt.text, receipt.kind === 'ride' ? 'muted' : 'spend');
    // Repairing resets the rows: the most urgent part may have changed.
    state.menu = { ...state.menu, rows: damage.serviceRows() };
    if (state.phase === 'ballEnd' && state.report) {
      state.report = { ...state.report, table: damage.condition, ceiling: damage.mult(), repaired: [...state.report.repaired, ...(receipt.kind !== 'ride' ? [receipt.text] : [])] };
    }
    return receipt;
  }

  function nudge() {
    if (state.nudgeCooldown > 0 || state.phase !== 'play') return;
    state.nudgeCooldown = 1.4;
    ball.vx += random.sign() * 90;
    ball.vy += 130;
    state.tilt = Math.min(1, state.tilt + 0.34);
    damage.onNudge();
    say('NUDGE · -1.5% TABLE · TILT RISING', 1.6);
  }

  /** One 1/960 s step of the machine's life. */
  function substep(dt, held) {
    state.time += dt;
    flippers.setPower(-1, damage.isWeak('flipperL'));
    flippers.setPower(1, damage.isWeak('flipperR'));
    flippers.step(dt, held);

    if (state.phase === 'launch') {
      state.autoLaunch += dt;
      if (state.autoLaunch > 1.1) launch(1);
      else ball.y = TABLE.launchY + Math.sin(state.time * 22) * 1.5;
      return;
    }
    if (state.phase !== 'play') return;

    const riding = ramps.ride(dt);
    if (riding) {
      ball.held = false;
      ball.x = riding.exit.x;
      ball.y = riding.exit.y;
      ball.vx = riding.exit.vx;
      ball.vy = riding.exit.vy;
      damage.onRamp(riding.index);
      scorer.add(RAMPS.points, 'RAMP');
      if (targets.allDown()) {
        scorer.collectJackpot();
        targets.resetBank();
      }
      return;
    }

    // A ball riding a ramp is carried by the rail; no gravity, no walls.
    const onRamp = ramps.ramps.find((r) => r.riding);
    if (onRamp) {
      const p = ramps.ballOn(onRamp);
      ball.x = p.x;
      ball.y = p.y;
      ball.held = true;
      return;
    }

    integrate(ball, dt);
    clampToTable(ball, table.width);

    collideSegments(ball, table.segments);

    const posts = collidePosts(ball, table.posts);
    for (const p of posts) {
      if (p.tag !== 'sling') continue;
      const speed = Math.hypot(ball.vx, ball.vy);
      ball.vx += p.normal.x * SLINGSHOTS.kick;
      ball.vy += p.normal.y * SLINGSHOTS.kick;
      if (speed > 40) {
        damage.onSling();
        scorer.add(SLINGSHOTS.points, 'SLING');
      }
    }

    const b = bumpers.collide(ball);
    if (b) {
      if (b.broken) say('BUMPER IS DEAD', 1.2);
      else scorer.add(b.points, 'BUMPER');
      state.lastEvent = { kind: 'bumper', ...b, time: state.time };
    }

    const t = targets.collide(ball, (base, label) => scorer.add(base, label));
    if (t) {
      state.lastEvent = { kind: 'target', ...t, time: state.time };
      if (t.allDown) scorer.armJackpot();
    }

    const cap = ramps.tryCapture(ball);
    if (cap) {
      if (cap.jammed) {
        say('RAMP IS JAMMED · SHOT REFUSED', 1.6);
        state.lastEvent = { kind: 'jam', ...cap, time: state.time };
      } else {
        state.lastEvent = { kind: 'ramp', ...cap, time: state.time };
      }
      return;
    }

    const o = orbits.touchOrbits(ball);
    if (o) {
      scorer.add(o.points, 'ORBIT');
      state.lastEvent = { kind: 'orbit', ...o, time: state.time };
    }
    const l = orbits.touchLanes(ball);
    if (l) {
      scorer.add(l.points, 'LANE');
      if (l.coupon) say('ALL THREE LANES · SERVICE COUPON 25% OFF', 2.6);
      state.lastEvent = { kind: 'lane', ...l, time: state.time };
    }

    for (const side of [-1, 1]) {
      const hit = flippers.collide(ball, side, dt);
      if (hit && hit.impact > 90) {
        const res = damage.onFlipper(side);
        if (res.broke) say(`${PART_NAMES[res.key]} IS SLOWING`, 1.8);
        state.lastEvent = { kind: 'flipper', side, ...hit, time: state.time };
      }
    }

    // Stuck ball: a slow ball in a corner gets a nudge from the machine, not from the player.
    const speed = Math.hypot(ball.vx, ball.vy);
    state.stuckFor = speed < 14 ? state.stuckFor + dt : 0;
    if (state.stuckFor > 4) {
      ball.vx += random.range(-220, 220);
      ball.vy += 180;
      state.stuckFor = 0;
    }

    // Ball search. A fast ball can rattle in a closed corner for ever without ever going slow, so
    // the machine counts quiet time, not speed: no points for ten seconds and the table starts
    // pulling the ball downhill; thirty and the search ends the ball the way a real machine does.
    if (scorer.state.score !== state.quietScore) {
      state.quietScore = scorer.state.score;
      state.quietFor = 0;
    } else {
      state.quietFor += dt;
    }
    if (state.quietFor > 10) {
      const pull = Math.min(3, (state.quietFor - 10) / 4);
      ball.vy -= 520 * pull * dt;
    }
    if (state.quietFor > 30) {
      state.quietFor = 0;
      say('BALL SEARCH: NO PLAY · BALL LOST', 2.4);
      endBall();
      return;
    }

    if (ball.y < table.drainY) endBall();
  }

  function update(dt, input) {
    const held = {
      left: Boolean(input && input.left),
      right: Boolean(input && input.right),
      launch: Boolean(input && input.launch),
    };
    const steps = PHYSICS.substeps;
    const sub = dt / steps;
    for (let i = 0; i < steps; i += 1) substep(sub, held);

    bumpers.update(dt);
    targets.update(dt);
    ramps.update(dt);
    orbits.update(dt);
    scorer.update(dt);
    state.nudgeCooldown = Math.max(0, state.nudgeCooldown - dt);
    state.tilt = Math.max(0, state.tilt - dt * 0.08);
    if (state.phase === 'launch' && held.launch) {
      state.launchCharge = Math.min(1, state.launchCharge + dt * 2.2);
    }
    if (state.message && state.time > state.messageUntil) state.message = null;
  }

  function press(key) {
    switch (key) {
      case 'launch':
        // A full plunge: the ball has to clear the lane's deflector at y=618 or it drops
        // straight back down the shooter lane and out. The spring either fires or it doesn't.
        if (state.phase === 'launch') launch(1);
        break;
      case 'menu':
        if (state.menu && state.menu.context === 'live') closeMenu();
        else openMenu();
        break;
      case 'nudge':
        nudge();
        break;
      case 'next':
        if (state.phase === 'ballEnd') nextBall();
        else if (state.phase === 'attract') newGame();
        else if (state.phase === 'gameOver') newGame();
        break;
      case 'start':
        if (state.phase === 'attract' || state.phase === 'gameOver') newGame();
        break;
      case 'row1':
        if (state.menu) buy(0);
        break;
      case 'row2':
        if (state.menu) buy(1);
        break;
      case 'row3':
        if (state.menu) buy(2);
        break;
      default:
        break;
    }
  }

  reset();

  return {
    state,
    table,
    flippers,
    random,
    get ball() {
      return ball;
    },
    get damage() {
      return damage;
    },
    get bumpers() {
      return bumpers;
    },
    get targets() {
      return targets;
    },
    get ramps() {
      return ramps;
    },
    get orbits() {
      return orbits;
    },
    get scorer() {
      return scorer;
    },
    get score() {
      return scorer.state.score;
    },
    get condition() {
      return damage.condition;
    },
    get mult() {
      return damage.mult();
    },
    get rival() {
      return RIVAL;
    },
    update,
    press,
    newGame,
    nextBall,
    openMenu,
    closeMenu,
    buy,
    launch,
    buildReport,
    reset,
  };
}


