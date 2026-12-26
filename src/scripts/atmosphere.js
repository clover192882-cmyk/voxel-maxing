// Heights and path lengths in km. Tabulate radiance by view elevation,
// leaving the angle to the sun for the fragment shader.
const radius = 6371;
const edges = [0, .25, .5, 1, 1.5, 2, 3, 4, 5, 7, 9, 12, 16, 21, 28, 36, 48, 64];
const count = edges.length - 1;
const bins = 24;
const rayleigh = [.0058, .0135, .0331];
const ozone = [.00065, .00188, .000085];
const heights = edges.slice(1).map((h, i) => (h + edges[i])/2);

function extinctionAt(h, channel) {
  const molecular = rayleigh[channel] * Math.exp(-h/8);
  const haze = .0042 * Math.exp(-h/1.2);
  const absorption = ozone[channel] * Math.max(0, 1 - Math.abs(h-25)/15);
  return molecular + haze*1.12 + absorption;
}

// Spherical solar paths handle long, red sunsets and the planet's twilight shadow.
function sunlight(h, mu, channel, amount) {
  const r = radius+h;
  const b = r*mu;
  const tangent = r*r - b*b;
  // Fade the solar disk across the local horizon of each altitude layer.
  const horizon = -Math.sqrt(1 - (radius/r)**2);
  const visible = Math.min(1, Math.max(0, .5 + (mu-horizon)/.0093));
  if (!visible) return 0;
  const length = Math.sqrt((radius+64)**2 - tangent) - b;
  let depth = 0;
  for (let i = 0; i < 32; i++) {
    const lo = length*(i/32)**2, hi = length*((i+1)/32)**2;
    const altitude = Math.sqrt(tangent + (b+(lo+hi)/2)**2) - radius;
    depth += extinctionAt(Math.max(0,altitude),channel)*(hi-lo);
  }
  return visible*visible*(3-2*visible)*Math.exp(-amount*depth);
}

// Integrate the previous scattering order along three directions in each
// hemisphere. The angular mean becomes the diffuse source for the next order.
function scatter(source, optical, albedo) {
  const next = new Float64Array(count);
  for (const mu of [.1127, .5, .8873]) {
    const weight = mu === .5 ? 4/18 : 2.5/18;
    for (const step of [-1, 1]) {
      let incoming = 0;
      for (let j = 0; j < count; j++) {
        const i = step > 0 ? j : count-1-j;
        const half = Math.exp(-.5*optical[i]/mu);
        const center = incoming*half + source[i]*(1-half);
        next[i] += center*weight*albedo[i];
        incoming = center*half + source[i]*(1-half);
      }
    }
  }
  return next;
}

function distance(h, mu) {
  return Math.sqrt((radius*mu)**2 + h*(2*radius+h)) - radius*mu;
}

const paths = Array.from({ length: bins }, (_, j) => {
  const mu = (j/(bins-1))**2;
  return heights.map((_,i) => distance(edges[i+1],mu) - distance(edges[i],mu));
});

export function calculateSky(elevation, amount) {
  const skyTable = new Float32Array(bins*9);
  const solarTransmission = [0,0,0];
  for (let c = 0; c < 3; c++) {
    solarTransmission[c] = sunlight(0,elevation,c,amount);
    const extinction = heights.map(h => extinctionAt(h,c));
    const optical = extinction.map((k,i) => amount*k*(edges[i+1]-edges[i]));
    const beam = heights.map(h => sunlight(h,elevation,c,amount));
    const air = heights.map((h,i) => rayleigh[c]*Math.exp(-h/8)/extinction[i]);
    const mist = heights.map((h,i) => .0042*Math.exp(-h/1.2)/extinction[i]);
    const albedo = air.map((k,i) => k+mist[i]);
    let source = albedo.map((k,i) => k*beam[i]);
    const diffuse = new Float64Array(count);
    for (let order = 2; order <= 5; order++) {
      source = scatter(source,optical,albedo);
      for (let i = 0; i < count; i++) diffuse[i] += source[i];
    }

    // Three rows store single Rayleigh, single Mie and higher orders.
    for (let j = 0; j < bins; j++) {
      let transmission = 1;
      const index = j*3+c;
      for (let i = 0; i < count; i++) {
        const through = Math.exp(-amount*extinction[i]*paths[j][i]);
        const weight = transmission*(1-through);
        skyTable[index] += weight*air[i]*beam[i];
        skyTable[index+bins*3] += weight*mist[i]*beam[i];
        skyTable[index+bins*6] += weight*diffuse[i];
        transmission *= through;
      }
    }
  }
  return { skyTable, solarTransmission };
}

export function createAtmosphere() {
  let lastSun, lastAmount, cached;
  return (elevation, amount) => {
    if (elevation !== lastSun || amount !== lastAmount) {
      cached = calculateSky(elevation,amount);
      lastSun = elevation;
      lastAmount = amount;
    }
    return cached;
  };
}
