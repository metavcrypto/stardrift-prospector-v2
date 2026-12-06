// Bootstrap: canvas, fixed-step simulation, URL parameters (seed and the
// reproducible screenshot modes) and the render loop. The only DOM file.

import { createInput } from './input.js';
import { createGame, updateGame, drawGame, setupShotState } from './game.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

// ?seed=<text|number> picks the sector; ?shot=<mode> scripts a capture.
const params = new URLSearchParams(location.search);
const seedText = params.get('seed') ?? 'stardrift';
const seed = /^\d+$/.test(seedText) ? Number(seedText) >>> 0 : hashSeed(seedText);

const game = createGame(seed);
window.__sd = game;      // handle for headless inspection
window.__input = input;  // lets a test drive the same intents the keys set

const shotMode = params.get('shot');
if (shotMode) {
  setupShotState(game, shotMode);
}

let viewW = 0;
let viewH = 0;
function resize() {
  viewW = canvas.width = window.innerWidth;
  viewH = canvas.height = window.innerHeight;
}
resize();
window.addEventListener('resize', resize);

const STEP = 1 / 120;
let accumulator = 0;
let last = performance.now();

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!game.frozen) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      updateGame(game, input, STEP, viewW, viewH);
      accumulator -= STEP;
    }
  }
  drawGame(ctx, game, input, viewW, viewH);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
