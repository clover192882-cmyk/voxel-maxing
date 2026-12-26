// Four blocks per repeat, with an extra layer for the cut ends of logs.
export const size = 128;
export const layers = 8;
const tau = 2 * Math.PI;
const wrap = x => x & (size - 1);
const smooth = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

function random(x, y, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed * 7919;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 - .5;
}

// All cell sizes divide the tile, including elongated bark and sand features.
function field(x, y, dx, dy, seed) {
  const u = x / dx, v = y / dy;
  const i = Math.floor(u), j = Math.floor(v);
  const a = smooth(u - i), b = smooth(v - j);
  const sample = (s, t) => random(s & (size / dx - 1), t & (size / dy - 1), seed);
  return mix(mix(sample(i,j), sample(i+1,j), a), mix(sample(i,j+1), sample(i+1,j+1), a), b);
}

function pattern(layer, x, y) {
  const fine = random(x, y, layer);
  const patch = field(x, y, 16, 16, layer + 11);
  const fleck = field(x, y, 4, 4, layer + 31);
  const u = x % 32, v = y % 32;
  // Brightness, relief and warm/cool color shift.
  switch (layer) {
    case 0: { // Grass tufts
      const blades = field(x + Math.round(2*fleck), y, 1, 4, 7);
      const growth = .7*patch + .48*fleck + .55*blades;
      return [growth + fine*.18, blades*.5 + fleck*.42, patch + blades*.4];
    }
    case 1: { // Soil with embedded gravel
      const pebble = field(x, y, 2, 2, 8) > .29 ? .39 : 0;
      return [.49*patch + .68*fleck + .32*fine + pebble, fleck + pebble + .2*fine, patch - pebble];
    }
    case 2: { // Stone strata with narrow mineral seams
      const strata = field(x, y + patch*12, 16, 4, 9);
      const vein = Math.max(0, 1 - 19*Math.abs(patch + .35*fleck - .14));
      return [.48*strata + .29*patch + .22*fleck + .13*fine + .23*vein, strata*.55 + fleck*.32 + vein*.18, strata*.45];
    }
    case 3: { // Bark
      const ridge = field(x + 3*patch + fleck, y, 2, 16, 10);
      const groove = ridge < -.22 ? -.27 : 0;
      return [ridge + groove + .23*fine + .3*patch, ridge + groove, ridge*.6];
    }
    case 4: { // Overlapping leaf clusters
      const leaf = field(x + Math.round(patch*4), y, 4, 2, 28);
      const edge = leaf < -.12 ? -.23 : .08;
      return [.8*patch + .58*leaf + edge + .19*fine, leaf + edge, patch + .6*leaf];
    }
    case 5: { // Wind ripples and granular sand
      const ridge = Math.sin(tau*(y/16 + x/64 + .55*patch));
      return [.085*ridge + .19*fine + .17*fleck + .23*patch, .32*ridge + .12*fine, patch*.5];
    }
    case 6: { // Brushed metal with rolled edges
      const brush = field(x, y, 16, 1, 12);
      const edge = Math.min(u, v, 31-u, 31-v) === 0 ? -.19 : 0;
      return [.28*brush + edge + .06*fine, .08*brush + edge, -.08];
    }
    default: { // End grain
      const radius = Math.hypot(u-15.5, v-15.5) + .9*fleck;
      const ring = Math.sin(radius*1.93);
      return [.18 + .18*ring + .13*fine, .15*ring, .3];
    }
  }
}

export function makeTextures() {
  const heights = new Uint8ClampedArray(size * size * layers);
  const pixels = new Uint8ClampedArray(size * size * layers * 4);
  const relief = new Float32Array(size * size);
  const at = (x, y) => relief[wrap(y)*size + wrap(x)];
  for (let layer = 0; layer < layers; layer++) {
    const start = layer * size * size;
    for (let i = 0; i < relief.length; i++) {
      const [light, height, tint] = pattern(layer, i % size, Math.floor(i / size));
      relief[i] = height;
      heights[start+i] = 128 + 160*height;
      pixels[4*(start+i)+2] = 128 + 140*light;
      pixels[4*(start+i)+3] = 128 + 155*tint;
    }
    // Bake gradients from the same relief used by the parallax pass.
    for (let i = 0; i < relief.length; i++) {
      const x = i % size, y = Math.floor(i / size);
      pixels[4*(start+i)] = 128 + 122*(at(x+1,y)-at(x-1,y));
      pixels[4*(start+i)+1] = 128 + 122*(at(x,y+1)-at(x,y-1));
    }
  }
  return { pixels: new Uint8Array(pixels.buffer), heights: new Uint8Array(heights.buffer) };
}
