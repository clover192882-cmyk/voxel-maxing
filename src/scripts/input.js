import { state } from './state.js';
import { basis, look } from './camera.js';
import { editBlock, materials } from './scene.js';

const aliases = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', Control: 'c' };
const keyOf = event => aliases[event.key] ?? event.key.toLowerCase();

export function bindInput(canvas, menu, upload) {
  const { keys, camera } = state;
  const fly = document.querySelector('#fly');
  function toggleFlight() {
    state.fly = !state.fly;
    camera.velocity[1] = 0;
    fly.textContent = state.fly ? 'Land' : 'Fly';
  }
  function edit(build) {
    if (editBlock(camera.position, basis().fw, build ? state.material : 0)) upload();
  }

  fly.onclick = toggleFlight;
  document.querySelector('#mine').onclick = () => edit(false);
  document.querySelector('#build').onclick = () => edit(true);
  window.addEventListener('keydown', event => {
    if (state.paused || event.altKey || event.metaKey) return;
    const key = keyOf(event);
    if (key === 'escape') {
      event.preventDefault();
      if (!event.repeat) menu.open();
      return;
    }
    if ([' ', 'w', 'a', 's', 'd', 'c', 'shift'].includes(key)) {
      if (key === ' ' && event.target.matches('button:focus-visible')) return;
      event.preventDefault();
      keys.add(key);
    }
    if (event.repeat || event.ctrlKey) return;
    if (key === 'f') toggleFlight();
    if (key === 'e' || key === 'q') edit(key === 'q');
    if (+key >= 1 && +key <= materials.length) menu.selectMaterial(+key);
  });
  window.addEventListener('keyup', event => keys.delete(keyOf(event)));
  window.addEventListener('blur', () => keys.clear());

  let locked = false, drag;
  document.addEventListener('pointerlockchange', () => {
    if (locked && !document.pointerLockElement && !state.paused) menu.open();
    locked = document.pointerLockElement === canvas;
    drag = null;
  });
  document.addEventListener('mousemove', event => {
    if (locked && !state.paused) look(event.movementX, event.movementY, .0025);
  });
  canvas.oncontextmenu = event => event.preventDefault();
  canvas.onpointerdown = event => {
    if (state.paused) return;
    canvas.focus();
    if (locked) {
      if (event.button === 0 || event.button === 2) edit(event.button === 2);
      return;
    }
    drag = event;
    canvas.setPointerCapture(event.pointerId);
    if (event.pointerType === 'mouse' && !document.body.classList.contains('mobile')) {
      canvas.requestPointerLock?.()?.catch(() => { /* Drag remains available. */ });
    }
  };
  canvas.onpointermove = event => {
    if (state.paused || event.pointerId !== drag?.pointerId) return;
    look(event.clientX - drag.clientX, event.clientY - drag.clientY, .006);
    drag = event;
  };
  canvas.onlostpointercapture = () => { drag = null; };
  for (const button of document.querySelectorAll('[data-key]')) {
    button.onpointerdown = event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      keys.add(button.dataset.key);
    };
    button.onlostpointercapture = () => keys.delete(button.dataset.key);
  }
}
