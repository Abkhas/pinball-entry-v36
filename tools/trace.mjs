import { createGame } from '../game/src/game.js';
const g = createGame({ seed: 1 });
g.press('start');
for (let i = 0; i < 300; i += 1) {
  if (g.state.phase === 'launch' && g.state.autoLaunch > 0.35) g.press('launch');
  g.update(1 / 60, { left: false, right: false, launch: false });
  if (i % 6 === 0) {
    const b = g.ball;
    console.log(i, g.state.phase, b.x.toFixed(1), b.y.toFixed(1), b.vx.toFixed(0), b.vy.toFixed(0), g.condition.toFixed(1));
  }
  if (g.state.phase === 'ballEnd') { console.log('BALL END at', i, g.state.report?.lines); break; }
}
