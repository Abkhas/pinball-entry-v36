// Play one game with the autopilot and report where the ball spends its time.
import { createGame } from '../game/src/game.js';
import { tick } from '../game/src/shots.js';

const game = createGame({ seed: Number(process.argv[2] || 1) });
const ctl = { left: 0, right: 0 };
const bins = new Map();
let drains = 0;
for (let i = 0; i < 40000; i += 1) {
  if (game.state.phase === 'ballEnd') {
    drains += 1;
    console.log('DRAIN', drains, 'at frame', i, 'ball', game.state.ballNumber, 'cond', game.condition.toFixed(1), 'score', game.score);
    if (game.state.ballNumber >= 3) break;
    game.press('next');
    continue;
  }
  tick(game, ctl);
  if (i % 5 === 0 && game.state.phase === 'play') {
    const b = game.ball;
    const key = `${Math.round(b.x / 50) * 50},${Math.round(b.y / 50) * 50}`;
    bins.set(key, (bins.get(key) || 0) + 1);
  }
}
const top = [...bins.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
console.log('phase', game.state.phase, 'score', game.score, 'cond', game.condition.toFixed(1), 'balls', game.state.ballNumber, 'drains', drains);
console.log('hot cells', top.map(([k, v]) => `${k}:${v}`).join('  '));
