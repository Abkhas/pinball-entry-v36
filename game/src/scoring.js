// The score. Every shot pays its base value times the table's multiplier, so the same bumper is
// worth twice as much at 100% as at 40%. Score is also the only money there is: a repair is paid
// out of it, and what the repair buys is a better multiplier on everything that comes after.

import { DAMAGE, JACKPOT } from './config.js';

export function createScoring({ damage }) {
  const state = {
    score: 0,
    shots: 0,
    best: 0,
    jackpotArmed: false,
    jackpots: 0,
    popups: [],
    log: [],
  };

  function pushPopup(text, kind = 'score') {
    state.popups.push({ text, kind, life: 1, x: 0, y: 0 });
    if (state.popups.length > 14) state.popups.shift();
  }

  function add(base, label = '') {
    const mult = damage.mult();
    const gained = Math.round(base * mult);
    state.score += gained;
    state.shots += 1;
    if (label) pushPopup(`${label} ${gained.toLocaleString('en-US')}`, 'score');
    return gained;
  }

  /** Try to pay for something. Score is the wallet; spending it lowers the headline number. */
  function spend(amount) {
    if (amount <= 0) return true;
    if (state.score < amount) return false;
    state.score -= amount;
    pushPopup(`-${amount.toLocaleString('en-US')}`, 'spend');
    return true;
  }

  function armJackpot() {
    if (state.jackpotArmed) return false;
    state.jackpotArmed = true;
    pushPopup('JACKPOT ARMED', 'jackpot');
    return true;
  }

  function collectJackpot() {
    if (!state.jackpotArmed) return 0;
    state.jackpotArmed = false;
    state.jackpots += 1;
    const gained = add(JACKPOT.points, 'JACKPOT');
    pushPopup('JACKPOT', 'jackpot');
    return gained;
  }

  function update(dt) {
    for (const p of state.popups) {
      p.life -= dt * 0.9;
      p.y -= dt * 46;
    }
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  /** What the next ball could be worth at best: the ceiling the table's condition allows. */
  function ceilingMult() {
    return DAMAGE.multiplier(damage.condition);
  }

  return { state, add, spend, armJackpot, collectJackpot, update, pushPopup, ceilingMult, damage };
}
