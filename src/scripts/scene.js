export const width = 64;
export const height = 32;
export const voxels = new Uint8Array(width * width * height);
export const river = z => 32 + 7 * Math.sin(z * .105) + 2 * Math.sin(z * .24);
export const materials = ['Grass', 'Dirt', 'Stone', 'Wood', 'Leaves', 'Sand', 'Metal'];
export const inside = (x, y, z) =>
  x >= 0 && x < width && z >= 0 && z < width && y >= 0 && y < height;

function index(x, y, z) {
  // Horizontal slices are contiguous in the renderer's 3D texture.
  return x + width * (z + width * y);
}

export function block(x, y, z) {
  return inside(x, y, z) ? voxels[index(x, y, z)] : 0;
}

function set(x, y, z, material) {
  if (inside(x, y, z)) voxels[index(x, y, z)] = material;
}

export function terrain(x, z) {
  const distance = Math.abs(x - river(z));
  if (distance < 5) return Math.floor(1.6 + distance * .3);
  if (distance < 9) return Math.floor(3.4 + (distance - 5) * .9);
  const hills = 2.5 * Math.sin(x * .17) + 2 * Math.cos(z * .19) + 1.8 * Math.sin((x + z) * .13);
  return Math.floor(Math.max(5, 7 + hills));
}

function tree(x, y, z) {
  for (let i = 1; i <= 5; i++) set(x, y + i, z, 4);
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      for (let k = -2; k <= 2; k++) {
        if (Math.abs(i) + Math.abs(j) + Math.abs(k) >= 5) continue;
        if (!block(x + i, y + 5 + j, z + k)) set(x + i, y + 5 + j, z + k, 5);
      }
    }
  }
}

export function generateWorld() {
  voxels.fill(0);
  for (let x = 0; x < width; x++) {
    for (let z = 0; z < width; z++) {
      const top = terrain(x, z);
      for (let y = 0; y <= top; y++) {
        const surface = top < 5 ? 6 : 1;
        set(x, y, z, y === top ? surface : y > top - 3 ? 2 : 3);
      }
      const seed = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
      if (seed - Math.floor(seed) > .97 && Math.abs(x - river(z)) > 10 && Math.hypot(x - 24, z - 30) > 5) {
        tree(x, top, z);
      }
    }
  }
}

// Material zero mines the first solid cell. Building targets the previous empty one.
export function editBlock(origin, direction, material) {
  let previous;
  for (let t = 0; t < 9; t += .06) {
    const cell = origin.map((v, i) => Math.floor(v + direction[i] * t));
    if (!block(...cell)) {
      previous = cell;
      continue;
    }
    const target = material ? previous : cell;
    if (!target || !inside(...target)) return false;
    const [x, y, z] = target;
    if (material && Math.hypot(x + .5 - origin[0], y + 1.2 - origin[1], z + .5 - origin[2]) <= 1.5) return false;
    set(...target, material);
    return true;
  }
  return false;
}
