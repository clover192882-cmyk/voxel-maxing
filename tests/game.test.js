import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, groups, presets } from '../src/scripts/config.js';
import { generateWorld, terrain, editBlock, block, width, voxels } from '../src/scripts/scene.js';
import { sunDirection } from '../src/scripts/utils.js';
import { state } from '../src/scripts/state.js';
import { basis, updateCamera, look } from '../src/scripts/camera.js';

test('the starting preset and settings agree with the sliders', () => {
  for (const group of Object.values(groups)) {
    for (const [key, [, min, max, step, initial]] of Object.entries(group)) {
      for (const value of [initial, ...Object.values(presets).map(p => p[key] ?? initial)]) {
        const ticks = (value - min) / step;
        assert.ok(value >= min && value <= max && Math.abs(Math.round(ticks) - ticks) < 1e-6, key);
      }
    }
  }
  for (const [key, value] of Object.entries(presets.Low)) assert.equal(defaults[key], value);
});

test('mining and placing modify one voxel and regeneration resets the world', () => {
  generateWorld();
  const top = terrain(24, 30);
  const before = voxels.slice();
  const origin = [24.5, top + 4, 30.5], down = [0,-1,0];
  assert.ok(editBlock(origin, down, 0));
  assert.equal(block(24, top, 30), 0);
  assert.ok(editBlock(origin, down, 7));
  assert.equal(block(24, top, 30), 7);
  assert.equal(block(-1, top, 30), 0);
  assert.equal(block(width, top, 30), 0);
  generateWorld();
  assert.deepEqual(voxels, before);
});

test('camera axes stay perpendicular and movement respects the world bounds', () => {
  generateWorld();
  look(83, -55, .0025);
  const { fw, rt, up } = basis();
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v*b[i], 0);
  for (const axis of [fw, rt, up]) assert.ok(Math.abs(dot(axis,axis)-1) < 1e-6);
  assert.ok(Math.abs(dot(fw,rt)) + Math.abs(dot(fw,up)) < 1e-6);
  state.fly = true;
  state.keys.add(' ');
  const initial = state.camera.position[1];
  for (let i = 0; i < 10; i++) updateCamera(.1);
  assert.ok(state.camera.position[1] > initial);
  state.keys.clear();
  state.keys.add('w');
  for (let i = 0; i < 120; i++) updateCamera(.1);
  assert.ok(state.camera.position[0] < width && state.camera.position[2] < width);
});

test('the sun stays normalized through sunrise, noon and night', () => {
  for (const hour of [0, 6, 12, 18, 24]) {
    const sun = sunDirection({ ...defaults, hour });
    assert.ok(Math.abs(Math.hypot(...sun)-1) < 1e-6);
    if (hour === 12) assert.ok(sun[1] > .99);
    if (hour === 0) assert.ok(sun[1] < -.99);
  }
});
