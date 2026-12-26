// The low three bits hold the material ID (0–7). In air, the high five
// bits hold the side length minus one of the largest aligned empty cube.
// Flattening the hierarchy keeps traversal to one texture fetch per step.
export function encodeOccupancy(voxels, width, height, output = new Uint8Array(voxels.length)) {
  const plane = width * width;
  output.set(voxels);

  function visit(base, side) {
    if (side === 1) return;
    for (let y = 0; y < side; y++) {
      for (let z = 0; z < side; z++) {
        const row = base + y*plane + z*width;
        for (let x = row; x < row + side; x++) {
          if (!voxels[x]) continue;
          // Any occupied child prevents skipping the parent.
          const half = side / 2;
          if (half > 1) {
            for (let i = 0; i < 8; i++) {
              const offset = (i & 1) + ((i >> 1) & 1)*width + (i >> 2)*plane;
              visit(base + half*offset, half);
            }
          }
          return;
        }
      }
    }
    const mask = (side - 1) << 3;
    for (let y = 0; y < side; y++) {
      for (let z = 0; z < side; z++) {
        const row = base + y*plane + z*width;
        output.fill(mask, row, row + side);
      }
    }
  }

  let side = 32;
  while (width % side || height % side) side /= 2;
  for (let y = 0; y < height; y += side) {
    for (let z = 0; z < width; z += side) {
      for (let x = 0; x < width; x += side) visit(x + z*width + y*plane, side);
    }
  }
  return output;
}
