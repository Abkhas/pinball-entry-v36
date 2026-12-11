import { createGame } from '../game/src/game.js';
import { tick } from '../game/src/shots.js';
const game = createGame({ seed: 1 });
const ctl = { left: 0, right: 0 };
for (let i = 0; i < 600; i += 1) {
  if (game.state.phase === 'ballEnd') { game.press('next'); continue; }
  tick(game, ctl);
  if (i > 400 && game.state.phase === 'play') {
    const b = game.ball;
    console.log(i, b.x.toFixed(1), b.y.toFixed(1), b.vx.toFixed(1), b.vy.toFixed(1), 'held', b.held, 'stuck', game.state.stuckFor.toFixed(2));
  }
}
