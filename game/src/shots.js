// The camera crew: it plays the real machine, with real physics, until the table is in the state a
// shot is meant to show, then stops. Nothing here fakes a condition or paints a number by hand; the
// only liberty is that the frames are simulated as fast as the CPU allows instead of at 60 Hz.
//
// ?shot=cover   pristine table, ball in flight, before the first hit lands
// ?shot=mid     a jammed ramp, a dead bumper, a live service slip
// ?shot=report  the bill between balls
// ?shot=rules   the card that explains the machine

import { BALLS } from './config.js';

const DT = 1 / 60;
const FLIP_HOLD = 9;

function inRange(v, lo, hi) {
  return v >= lo && v <= hi;
}

const FLIPPER_LINE = 142;

// A tiny deterministic sequence, so a staged shot is reproducible from its seed.
let luck = 12345;
function chance() {
  luck = (luck * 1103515245 + 12345) % 2147483648;
  return luck / 2147483648;
}

/** Where the falling ball will cross the flipper line, and how long until it gets there. */
function intercept(ball) {
  if (ball.vy > -40 || ball.y < FLIPPER_LINE) return null;
  const t = (ball.y - FLIPPER_LINE) / -ball.vy;
  if (!(t >= 0) || t > 1.4) return null;
  return { x: ball.x + ball.vx * t, t };
}

/**
 * A competent player: it reads where the ball will come down, flips that side early enough to
 * complete the stroke, and misses the occasional save. The misses are the point - a player who
 * never drops a ball would never show you the bill between balls.
 */
function driveFlips(game, ctl) {
  const ball = game.ball;
  if (!ball) return;
  const hit = intercept(ball);
  const live = hit && Math.abs(hit.x) > 12 && Math.abs(hit.x) < 205 && hit.t < 0.12;
  const onFlipper = ball.y < 168 && ball.y > 96 && Math.abs(ball.x) > 12 && Math.abs(ball.x) < 205;
  if (!live && !onFlipper) return;
  // Which side the ball is coming to.
  const x = live ? hit.x : ball.x;
  // A save it is about to make completes; every so often the hand is late and the ball drops.
  if (ctl.left === 0 && ctl.right === 0) {
    ctl.saves += 1;
    ctl.miss = ctl.saves % ctl.missEvery === 0;
  }
  if (ctl.miss) return;
  if (x < 0) ctl.left = FLIP_HOLD;
  else ctl.right = FLIP_HOLD;
}

export function tick(game, ctl) {
  if (ctl.missEvery === undefined) {
    ctl.saves = 0;
    ctl.miss = false;
    // 5 to 9 saves before the one that gets away; shorter balls make the bill easier to reach.
    ctl.missEvery = 5 + Math.floor(chance() * 5);
  }
  if (game.state.phase === 'attract') game.press('start');
  else if (game.state.phase === 'launch') {
    if (game.state.autoLaunch > 0.35) game.press('launch');
    ctl.saves = 0;
    ctl.miss = false;
    ctl.missEvery = 5 + Math.floor(chance() * 5);
  } else if (game.state.phase === 'play') {
    driveFlips(game, ctl);
  }
  const input = { left: ctl.left > 0, right: ctl.right > 0, launch: false };
  ctl.left = Math.max(0, ctl.left - 1);
  ctl.right = Math.max(0, ctl.right - 1);
  game.update(DT, input);
}

function deadBumpers(game) {
  return game.damage.deadParts().filter((k) => k.startsWith('bumper')).length;
}

export function createDirector({ make, shot, maxFrames = 260000 }) {
  let seed = 1;
  let game = make(seed);
  let ctl = { left: 0, right: 0 };
  let frames = 0;
  let ballFrames = 0;
  let done = false;
  let note = 'running';

  function reset(why) {
    note = why;
    seed += 1;
    game = make(seed);
    ctl = { left: 0, right: 0 };
    ballFrames = 0;
  }

  function wanted() {
    const b = game.ball;
    const s = game.state;
    const speed = b ? Math.hypot(b.vx, b.vy) : 0;
    switch (shot) {
      case 'cover':
        return s.phase === 'play' && game.score > 0 && game.condition > 99 && b.y > 430 && speed > 320;
      case 'mid': {
        if (s.phase !== 'play' || !b) return false;
        const jam = game.ramps.jammedCount() > 0;
        const dead = deadBumpers(game) > 0;
        // The ball has to be on the half of the table the service slip does not cover.
        if (!(jam && dead && game.mult === 1.2 && b.y > 210 && b.x < 20 && speed > 90)) return false;
        // The player has the service slip open: that is the repair prompt this shot is about.
        game.press('menu');
        return true;
      }
      case 'report':
        return s.phase === 'ballEnd' && s.report && s.report.lines.length >= 3 && game.condition < 76;
      case 'rules':
        return s.phase === 'play' && inRange(game.condition, 58, 80) && b.y > 150 && speed > 60;
      default:
        return true;
    }
  }

  function afterBall() {
    // Between balls the machine offers its three rows; a real player pays for a patch when the
    // table is worth less than half and keeps going. That is the same decision the report shows.
    const s = game.state;
    if (s.phase === 'ballEnd') {
      const patch = s.menu && s.menu.rows.find((r) => r.action === 'patch');
      if (patch && game.score >= patch.price && game.condition < 46) {
        const row = s.menu.rows.findIndex((r) => r.action === 'patch');
        game.press(`row${row + 1}`);
      }
      game.press('next');
    } else if (s.phase === 'gameOver') {
      reset('game over');
    }
  }

  function run() {
    for (let i = 0; i < maxFrames && !done; i += 1) {
      frames += 1;
      if (game.state.phase === 'play') ballFrames += 1;
      if (wanted()) {
        done = true;
        break;
      }
      if (game.state.phase === 'ballEnd' || game.state.phase === 'gameOver') {
        afterBall();
        continue;
      }
      tick(game, ctl);
    }
    if (!done) note = 'ran out of frames';
    return {
      game,
      done,
      info: {
        shot,
        seed,
        frames,
        ballFrames,
        note,
        condition: game.condition,
        mult: game.mult,
        score: game.score,
        dead: game.damage.deadParts(),
        jams: game.ramps.jammedCount(),
        ball: game.state.ballNumber,
        phase: game.state.phase,
      },
    };
  }

  // The cover and the rules card need the machine itself, not a hunt for a rare state.
  if (shot === 'cover' || shot === 'rules' || !shot) {
    reset('staged');
    maxFrames = shot === 'rules' ? 90000 : 4000;
    if (!shot) maxFrames = 1;
  }

  return { run };
}
