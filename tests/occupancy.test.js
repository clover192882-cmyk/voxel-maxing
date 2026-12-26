import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeOccupancy } from '../src/scripts/occupancy.js';
import { generateWorld, voxels, width, height, materials } from '../src/scripts/scene.js';

const index = ([x,y,z]) => x + width*(z + width*y);

test('placing and removing a block splits and rejoins empty regions', () => {
  assert.ok(materials.length <= 7, 'packed material IDs require three bits');
  const data = new Uint8Array(voxels.length);
  const encoded = encodeOccupancy(data,width,height);
  assert.ok(encoded.every(v => v === 31*8));
  data[0] = 5;
  encodeOccupancy(data,width,height,encoded);
  assert.equal(encoded[0],5);
  assert.equal(encoded[1],0);
  for (const side of [2,4,8,16,32]) assert.equal(encoded[side],(side-1)*8);
  data[0] = 0;
  encodeOccupancy(data,width,height,encoded);
  assert.ok(encoded.every(v => v === 31*8));
});

// Compare the shader's skip calculations against single-cell DDA using the
// same tie order. Stop at the first material, including cutout foliage.
function cast(data, origin, ray, limit) {
  const cell = origin.map(Math.floor);
  const step = ray.map(Math.sign);
  const delta = ray.map(v => 1 / Math.max(Math.abs(v),1e-7));
  const next = delta.map((d,i) => d*(.5 + step[i]*(.5-origin[i]+cell[i])));
  let t = 0, face = -1, reads = 0;
  while (t <= limit && cell.every((v,i) => v >= 0 && v < (i === 1 ? height : width))) {
    const entry = data[index(cell)];
    reads++;
    if (entry & 7) return { hit: [index(cell), entry & 7, face], t, reads };
    const mask = entry >> 3;
    if (mask) {
      const remaining = cell.map((v,i) => step[i] > 0 ? mask-(v&mask) : v&mask);
      const leave = Math.min(...next.map((v,i) => v + remaining[i]*delta[i]));
      if (leave > limit) break;
      for (let i = 0; i < 3; i++) {
        const skip = Math.max(0,Math.min(remaining[i],Math.ceil((leave-next[i])/delta[i]-1e-5)));
        cell[i] += step[i]*skip;
        next[i] += delta[i]*skip;
      }
    }
    face = next[0] < next[1] ? 0 : 1;
    if (next[2] < next[face]) face = 2;
    t = next[face];
    next[face] += delta[face];
    cell[face] += step[face];
  }
  return { hit: null, t: limit, reads };
}

test('hierarchy preserves hits, distances and faces while reducing voxel reads', () => {
  generateWorld();
  const encoded = encodeOccupancy(voxels,width,height);
  assert.ok(encoded.every((value,i) => (value & 7) === voxels[i]));
  let seed = 11, plain = 0, fast = 0;
  const random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296;
  function check(origin, ray, limit) {
    const a = cast(voxels,origin,ray,limit);
    const b = cast(encoded,origin,ray,limit);
    assert.deepEqual(b.hit,a.hit);
    assert.ok(Math.abs(a.t-b.t) < 1e-7);
    plain += a.reads;
    fast += b.reads;
  }
  for (const x of [-1,0,1]) for (const y of [-1,0,1]) for (const z of [-1,0,1]) {
    if (x || y || z) check([32,16,32],[x,y,z],98);
  }
  for (let i = 0; i < 10000; i++) {
    const origin = [random()*width,random()*height,random()*width];
    const ray = [random()-.5,random()-.5,random()-.5];
    const length = Math.hypot(...ray);
    check(origin,ray.map(v => v/length),i%2 ? 8 : 98);
  }
  assert.ok(fast < plain);
  console.log('Voxel reads:',plain,'plain,',fast,'hierarchical');
});
