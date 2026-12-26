import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateSky, createAtmosphere } from '../src/scripts/atmosphere.js';

test('sky radiance and transmission stay bounded through twilight', () => {
  for (const elevation of [-1,-.08,-.02,0,.04,.5,1]) {
    for (const amount of [0,1,2]) {
      const { skyTable, solarTransmission } = calculateSky(elevation,amount);
      assert.equal(skyTable.length,72*3);
      assert.ok(skyTable.every(v => Number.isFinite(v) && v >= 0));
      assert.ok(solarTransmission.every(v => v >= 0 && v <= 1));
      if (!amount || elevation === -1) assert.ok(skyTable.every(v => v === 0));
    }
  }
});

test('higher orders add blue skylight and low sunlight reddens', () => {
  const noon = calculateSky(1,1);
  const dusk = calculateSky(.03,1);
  const diffuse = noon.skyTable.slice(144);
  assert.ok(diffuse[2] > diffuse[0] && diffuse[0] > 0);
  assert.ok(dusk.solarTransmission[0] > dusk.solarTransmission[2]);
  assert.ok(dusk.solarTransmission[0] < noon.solarTransmission[0]);
});

test('the sky table is reused until elevation or density changes', () => {
  const lookup = createAtmosphere();
  const initial = lookup(.5,1);
  assert.equal(lookup(.5,1),initial);
  assert.notEqual(lookup(.5,2),initial);
  assert.notDeepEqual(lookup(.3,1),initial);
});
