import sharp from 'sharp';

/**
 * ImageCleaner port adapter: turns a generated page into pure black lines on white.
 *
 *   clean(imageBytes) -> Uint8Array   // grayscale PNG, same size as the input
 *
 * 1. Gray level of each pixel (same formula as Pillow's convert('L')).
 * 2. Darker than `threshold` becomes black, everything else white.
 * 3. `hollow`: a black pixel whose whole hollow x hollow neighbourhood is black is inside a
 *    solid area, not on a line, so it turns white. Solid areas keep only their outline;
 *    lines thinner than `hollow` stay as they are. 0 turns this off.
 * 4. `lineWidth`: when the page's typical line is thinner than this, all lines grow evenly to
 *    reach it, by at most MAX_GROWTH px. Lines are never made thinner. 0 turns this off.
 *
 * Defaults are the settings approved in the experiments (threshold 100, hollow 13).
 * It cannot fix drawing mistakes such as wrong people, actions or extra hands.
 */
export function createSharpImageCleaner({ threshold = 100, hollow = 13, lineWidth = 0 } = {}) {
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 255) {
    throw new Error('ImageCleaner threshold must be a whole number from 1 to 255.');
  }
  if (hollow !== 0 && (!Number.isInteger(hollow) || hollow < 3 || hollow % 2 === 0)) {
    throw new Error('ImageCleaner hollow must be 0 or an odd number from 3.');
  }
  if (!Number.isFinite(lineWidth) || lineWidth < 0) {
    throw new Error('ImageCleaner lineWidth must be 0 or a positive number.');
  }

  return {
    async clean(imageBytes) {
      if (!imageBytes || imageBytes.byteLength === 0) {
        throw new Error('ImageCleaner received empty image bytes.');
      }

      let decoded;
      try {
        decoded = await sharp(imageBytes)
          .flatten({ background: '#ffffff' })
          .toColourspace('srgb')
          .raw()
          .toBuffer({ resolveWithObject: true });
      } catch (error) {
        throw new Error(`ImageCleaner could not read the image: ${error.message}`);
      }

      const { data, info } = decoded;
      const { width, height, channels } = info;
      const page = new Uint8Array(width * height);
      for (let i = 0; i < page.length; i++) {
        const p = i * channels;
        const gray = (data[p] * 19595 + data[p + 1] * 38470 + data[p + 2] * 7471 + 0x8000) >> 16;
        page[i] = gray < threshold ? 0 : 255;
      }

      const hollowed = hollow ? emptySolidAreas(page, width, height, hollow) : page;
      const lines = lineWidth ? thickenLines(hollowed, width, height, lineWidth) : hollowed;
      return sharp(lines, { raw: { width, height, channels: 1 } }).toColourspace('b-w').png().toBuffer();
    },
  };
}

const MAX_GROWTH = 3; // px; more would fill in eyes and other small details
const MAX_LINE = 30; // wider dark runs are shapes or follow the line's length, not its width
const SAMPLE_STEP = 3;

/** Median line thickness: the shorter of the two dark runs through sampled line pixels. */
function typicalLineWidth(page, width, height) {
  const run = (start, step, steps) => {
    let n = 0;
    for (let i = start + step; n < Math.min(steps, MAX_LINE) && page[i] === 0; i += step) n++;
    return n;
  };
  const widths = [];
  for (let y = 0; y < height; y++) {
    // Shifted on every row, so thin straight lines are never skipped.
    for (let x = y % SAMPLE_STEP; x < width; x += SAMPLE_STEP) {
      const i = y * width + x;
      if (page[i] !== 0) continue;
      const across = 1 + run(i, -1, x) + run(i, 1, width - 1 - x);
      const down = 1 + run(i, -width, y) + run(i, width, height - 1 - y);
      const thinnest = Math.min(across, down);
      if (thinnest < MAX_LINE) widths.push(thinnest);
    }
  }
  widths.sort((a, b) => a - b);
  return widths.length ? widths[Math.floor((widths.length - 1) / 2)] : null;
}

/** Draws every line pixel with a round brush, which makes lines exactly `growth` px thicker. */
function thickenLines(page, width, height, target) {
  const current = typicalLineWidth(page, width, height);
  const growth = current === null ? 0 : Math.min(Math.round(target - current), MAX_GROWTH);
  if (growth <= 0) return page;

  const middle = growth / 2;
  const brush = [];
  for (let dy = 0; dy <= growth; dy++) {
    for (let dx = 0; dx <= growth; dx++) {
      if (Math.hypot(dx - middle, dy - middle) <= middle + 0.25) brush.push([dx - Math.floor(middle), dy - Math.floor(middle)]);
    }
  }

  const out = new Uint8Array(page);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (page[y * width + x] !== 0) continue;
      for (const [dx, dy] of brush) {
        const px = x + dx;
        const py = y + dy;
        if (px >= 0 && py >= 0 && px < width && py < height) out[py * width + px] = 0;
      }
    }
  }
  return out;
}

// Brightest value in each size x size window, edges repeated (Pillow's MaxFilter).
// Done as a row pass then a column pass, which gives the same result for a square window.
function maxFilter(pixels, width, height, size) {
  const r = (size - 1) / 2;
  const rows = new Uint8Array(pixels.length);
  const out = new Uint8Array(pixels.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let max = 0;
      for (let k = Math.max(0, x - r); k <= Math.min(width - 1, x + r); k++) max = Math.max(max, pixels[y * width + k]);
      rows[y * width + x] = max;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let max = 0;
      for (let k = Math.max(0, y - r); k <= Math.min(height - 1, y + r); k++) max = Math.max(max, rows[k * width + x]);
      out[y * width + x] = max;
    }
  }
  return out;
}

function emptySolidAreas(page, width, height, size) {
  const inside = maxFilter(page, width, height, size); // 0 only where the whole window is black
  return page.map((value, i) => (inside[i] === 0 ? 255 : value));
}
