import './styles/canvas.css';
import './styles/menu.css';
import { state } from './scripts/state.js';
import { generateWorld } from './scripts/scene.js';
import { updateCamera } from './scripts/camera.js';
import { createRenderer } from './scripts/renderer.js';
import { bindInput } from './scripts/input.js';
import { createMenu } from './scripts/menu.js';

function start() {
  generateWorld();
  const canvas = document.querySelector('#view');
  const renderer = createRenderer(canvas);
  const menu = createMenu(canvas);
  bindInput(canvas, menu, renderer.upload);
  let last = performance.now();
  function frame(now) {
    const elapsed = now - last;
    last = now;
    if (!state.paused) {
      updateCamera(elapsed / 1000);
      const cfg = state.graphics;
      if (state.cycle) cfg.hour = (cfg.hour + Math.min(elapsed / 1000, .1) * cfg.cycleSpeed) % 24;
    }
    menu.update(renderer.render(now, elapsed), now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

try {
  start();
} catch (error) {
  const alert = document.querySelector('#error');
  alert.hidden = false;
  alert.textContent = error.message;
  console.error(error);
}
