// The page: one canvas the size of the logical frame, the fixed-step loop that runs the machine at
// 60 frames a second, the camera, and the two layers drawn on top of each other (the table, then the
// instrument panel). With ?shot= it hands the machine to the camera crew, plays it forward, and
// stops on the frame that shows what the shot is about.

import { FRAME } from './config.js';
import { createGame } from './game.js';
import { createCamera } from './camera.js';
import { drawTableScene } from './render/tableScene.js';
import { drawHud } from './render/hud.js';
import { createInput } from './input.js';
import { createDirector } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d', { alpha: false });
canvas.width = FRAME.width;
canvas.height = FRAME.height;

// The machine fills the frame: eye lowered and pulled back so the near end widens under the lens
// and the cabinet body bleeds off both edges, rather than a small table floating in dead space.
// The fit is then trimmed just enough that the whole playfield — top arc at y=840 down to the drain
// at y=0 — lands between screen 134 and 506, clear of the 120px banner and the card band.
const cam = createCamera({
  eye: { x: 0, y: -640, z: 560 },
  target: { x: 0, y: 430, z: 0 },
  zoom: 0.95,
  shift: { x: 0, y: -82 },
});

let game = createGame({ seed: 0x5eed1 });

function paint() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawTableScene(ctx, cam, game);
  drawHud(ctx, game, { shot });
}

if (shot) {
  // Fast-forward the real machine, then show exactly one frame of it.
  const director = createDirector({ make: (seed) => createGame({ seed }), shot });
  const result = director.run();
  game = result.game;
  paint();
  window.__shotInfo = result.info;
  window.__shotReady = true;
} else {
  const input = createInput(window);
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.onPointer(e.clientX - r.left, r.width, 'down');
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointerup', (e) => {
    const r = canvas.getBoundingClientRect();
    input.onPointer(e.clientX - r.left, r.width, 'up');
  });

  let acc = 0;
  let last = performance.now();
  const loop = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    // Drain keyboard presses into the machine, then advance the physics clock in fixed steps.
    for (const action of input.drainPressed()) game.press(action);
    let guard = 0;
    while (acc >= 1 / 60 && guard < 5) {
      game.update(1 / 60, input.held);
      acc -= 1 / 60;
      guard += 1;
    }
    paint();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
