import { createDirector } from '../game/src/shots.js';
import { createGame } from '../game/src/game.js';

const shots = process.argv.slice(2);
for (const shot of shots.length ? shots : ['cover', 'mid', 'report', 'rules']) {
  const t0 = Date.now();
  const d = createDirector({ make: (seed) => createGame({ seed }), shot });
  const r = d.run();
  console.log(shot, JSON.stringify(r.info), 'ms', Date.now() - t0);
}
