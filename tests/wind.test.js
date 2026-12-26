import test from 'node:test';
import assert from 'node:assert/strict';
import { createWind } from '../src/scripts/wind.js';

test('calm wind and paused frames freeze the wind field', () => {
  const wind = createWind();
  const settings = { windSpeed: 2, windDirection: 35 };
  const moving = wind(.05, settings);
  assert.equal(moving.clock, .1);
  assert.deepEqual(wind(0, settings), moving);
  assert.deepEqual(wind(.1, { ...settings, windSpeed: 0 }), moving);
});

test('turning the wind preserves accumulated cloud displacement', () => {
  const wind = createWind();
  wind(.1, { windSpeed: 1, windDirection: 0 });
  const turn = wind(.1, { windSpeed: 2, windDirection: 90 });
  assert.ok(Math.abs(turn.windTravel[0] - .1) < 1e-10);
  assert.equal(turn.windTravel[1], .2);
});
