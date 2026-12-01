/**
 * Tap-to-fill for generated coloring pages (black lines on white). Pure functions over
 * typed arrays, no DOM, so they run in tests and in the browser alike.
 *
 * A mask is a Uint8Array of width × height with 1 for "set" pixels.
 */

/** 1 where a pixel is dark enough to be a line (same luma as the backend image cleaner). */
export function lineMaskFrom(rgba, width, height, threshold = 128) {
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) {
    const o = i * 4;
    if (rgba[o + 3] < 128) continue; // transparent counts as paper
    const luma = (rgba[o] * 19595 + rgba[o + 1] * 38470 + rgba[o + 2] * 7471 + 0x8000) >> 16;
    if (luma < threshold) mask[i] = 1;
  }
  return mask;
}

/** Grows set pixels by `radius` in every direction (square window, separable). */
export function dilate(mask, width, height, radius) {
  if (radius <= 0) return new Uint8Array(mask);
  const across = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let inWindow = 0;
    for (let x = 0; x < Math.min(radius, width); x++) inWindow += mask[row + x];
    for (let x = 0; x < width; x++) {
      if (x + radius < width) inWindow += mask[row + x + radius];
      if (x - radius - 1 >= 0) inWindow -= mask[row + x - radius - 1];
      across[row + x] = inWindow > 0 ? 1 : 0;
    }
  }
  const out = new Uint8Array(mask.length);
  for (let x = 0; x < width; x++) {
    let inWindow = 0;
    for (let y = 0; y < Math.min(radius, height); y++) inWindow += across[y * width + x];
    for (let y = 0; y < height; y++) {
      if (y + radius < height) inWindow += across[(y + radius) * width + x];
      if (y - radius - 1 >= 0) inWindow -= across[(y - radius - 1) * width + x];
      out[y * width + x] = inWindow > 0 ? 1 : 0;
    }
  }
  return out;
}

/** Scanline flood fill (4-connected) over pixels where `barrier` is 0, from (x, y). */
export function fillRegion(barrier, width, height, x, y) {
  const region = new Uint8Array(barrier.length);
  const start = y * width + x;
  if (barrier[start]) return region;
  const stack = [start];
  while (stack.length) {
    const seed = stack.pop();
    if (region[seed]) continue;
    const row = Math.floor(seed / width) * width;
    let left = seed;
    while (left > row && !barrier[left - 1] && !region[left - 1]) left--;
    let right = seed;
    while (right < row + width - 1 && !barrier[right + 1] && !region[right + 1]) right++;
    for (let i = left; i <= right; i++) {
      region[i] = 1;
      const up = i - width;
      const down = i + width;
      if (up >= 0 && !barrier[up] && !region[up]) stack.push(up);
      if (down < barrier.length && !barrier[down] && !region[down]) stack.push(down);
    }
  }
  return region;
}

/**
 * Grows a filled area up to `steps` pixels through non-line pixels only (4-connected), so the
 * color reaches the lines without a white rim but can never pass through a line.
 */
export function growInto(region, lineMask, width, height, steps) {
  const out = new Uint8Array(region);
  let frontier = [];
  for (let i = 0; i < out.length; i++) if (out[i]) frontier.push(i);
  for (let s = 0; s < steps && frontier.length; s++) {
    const next = [];
    for (const i of frontier) {
      const x = i % width;
      const neighbours = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width];
      for (const n of neighbours) {
        if (n >= 0 && n < out.length && !out[n] && !lineMask[n]) {
          out[n] = 1;
          next.push(n);
        }
      }
    }
    frontier = next;
  }
  return out;
}

/** The nearest pixel to (x, y) that is open in `barrier`, within `radius`; -1 if none. */
function nearestOpen(barrier, width, height, x, y, radius) {
  let best = -1;
  let bestDistance = Infinity;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance && !barrier[ny * width + nx]) {
        best = ny * width + nx;
        bestDistance = distance;
      }
    }
  }
  return best;
}

/**
 * The area a tap at (x, y) colors: flood fill on the sealed lines (`barrier`, the lines grown a
 * little so small gaps do not leak), then grown back toward the real lines. A tap on a line
 * uses the nearest open pixel. Returns null when there is nothing to fill.
 */
export function regionForTap(lineMask, barrier, width, height, x, y, { grow = 4, snapRadius = 8 } = {}) {
  const px = Math.round(x);
  const py = Math.round(y);
  if (px < 0 || py < 0 || px >= width || py >= height) return null;
  const seed = nearestOpen(barrier, width, height, px, py, snapRadius);
  if (seed < 0) return null;
  const region = fillRegion(barrier, width, height, seed % width, Math.floor(seed / width));
  return growInto(region, lineMask, width, height, grow);
}
