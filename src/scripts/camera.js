import { state } from './state.js';
import { clamp } from './utils.js';
import { block, river, width } from './scene.js';

const { camera, keys } = state;

export function basis() {
  const s = Math.sin(camera.yaw), c = Math.cos(camera.yaw);
  const p = Math.sin(camera.pitch), q = Math.cos(camera.pitch);
  return { fw: [s*q, p, c*q], rt: [-c, 0, s], up: [-s*p, q, -c*p] };
}

export function look(dx, dy, sensitivity) {
  camera.yaw -= dx * sensitivity;
  camera.pitch = clamp(camera.pitch - dy * sensitivity, -1.5, 1.5);
}

function free([x, y, z]) {
  for (const dx of [-.23, .23]) {
    for (const dz of [-.23, .23]) {
      for (const dy of [-1.62, -.8, .12]) {
        if (block(Math.floor(x + dx), Math.floor(y + dy), Math.floor(z + dz))) return false;
      }
    }
  }
  return true;
}

function move(axis, distance) {
  const next = camera.position.slice();
  const value = next[axis] + distance;
  next[axis] = axis === 1 ? clamp(value, 1.7, 200) : clamp(value, .3, width - .3);
  if (!free(next)) return false;
  camera.position[axis] = next[axis];
  return true;
}

function step(dt) {
  const { position: pos, velocity: vel, yaw } = camera;
  camera.jumpDelay = Math.max(0, camera.jumpDelay - dt);
  const forward = keys.has('w') - keys.has('s');
  const right = keys.has('d') - keys.has('a');
  const speed = (state.fly ? 15 : 4.5) * (keys.has('shift') ? 1.7 : 1);
  const stride = speed / Math.max(1, Math.hypot(forward, right));
  const acceleration = 1 - Math.exp(-dt * 12);
  const grounded = !free([pos[0], pos[1] - .08, pos[2]]);
  const s = Math.sin(yaw), c = Math.cos(yaw);
  vel[0] += ((s * forward - c * right) * stride - vel[0]) * acceleration;
  vel[2] += ((c * forward + s * right) * stride - vel[2]) * acceleration;
  if (state.fly) {
    vel[1] += ((keys.has(' ') - keys.has('c')) * speed - vel[1]) * acceleration;
  } else if (grounded && vel[1] <= 0) {
    vel[1] = keys.has(' ') ? 7.2 : 0;
  } else vel[1] -= 19 * dt;

  for (const axis of [0, 2]) {
    if (move(axis, vel[axis] * dt) || !grounded || state.fly || !state.autoJump || camera.jumpDelay) continue;
    const next = pos.slice();
    next[axis] += Math.sign(vel[axis]) * .35;
    next[1] += 1.05;
    if (free(next) && free([pos[0], pos[1] + 1.05, pos[2]])) {
      vel[1] = 7.2;
      camera.jumpDelay = .3;
    }
  }
  if (!move(1, vel[1] * dt)) vel[1] = 0;
  if (!state.fly && Math.abs(pos[0] - river(pos[2])) < 6 && pos[1] < 6.05 && free([pos[0], 6.05, pos[2]])) {
    pos[1] = 6.05;
    vel[1] = keys.has(' ') ? 4 : 0;
  }
}

export function updateCamera(seconds) {
  for (let t = Math.min(seconds, .12); t > 0; t -= .01) step(Math.min(t, .01));
}
