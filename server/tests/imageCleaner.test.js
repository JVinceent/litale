import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';

import { createSharpImageCleaner } from '../src/adapters/outbound/doria/sharpImageCleaner.js';

const W = 40;
const H = 30;

// Test page, gray levels 0-255: white paper, a solid 20x20 black square, a 2px black line,
// a dark gray patch (should become line) and a light gray patch (should become paper).
function testPage() {
  const pixels = new Uint8Array(W * H).fill(255);
  const fill = (x0, y0, w, h, value) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) pixels[y * W + x] = value;
  };
  fill(2, 2, 20, 20, 0); // solid square
  fill(26, 2, 2, 20, 0); // thin line
  fill(30, 2, 3, 3, 60); // dark gray
  fill(30, 10, 3, 3, 180); // light gray
  return pixels;
}

const toRgbJpegLikeInput = (gray) =>
  sharp(Buffer.from(gray), { raw: { width: W, height: H, channels: 1 } }).toColourspace('srgb').png().toBuffer();

async function readGray(bytes) {
  const { data, info } = await sharp(bytes).greyscale().raw().toBuffer({ resolveWithObject: true });
  return { at: (x, y) => data[y * info.width + x], info };
}

test('ImageCleaner: black lines on white, solid areas emptied, same size PNG', async () => {
  const cleaner = createSharpImageCleaner({ hollow: 5 });
  const result = await cleaner.clean(await toRgbJpegLikeInput(testPage()));

  assert.ok(result instanceof Uint8Array);
  const page = await readGray(result);
  assert.deepEqual([page.info.width, page.info.height, page.info.channels], [W, H, 1]);
  const meta = await sharp(result).metadata();
  assert.deepEqual([meta.format, meta.channels], ['png', 1]);

  assert.equal(page.at(12, 12), 255, 'inside of the solid square is emptied');
  assert.equal(page.at(2, 12), 0, 'edge of the solid square stays as its outline');
  assert.equal(page.at(26, 12), 0, 'thin line is kept');
  assert.equal(page.at(31, 3), 0, 'dark gray becomes line');
  assert.equal(page.at(31, 11), 255, 'light gray becomes paper');
  assert.equal(page.at(36, 25), 255, 'paper stays white');
});

test('ImageCleaner: hollow 0 keeps solid areas; bad input and options are rejected', async () => {
  const solid = await readGray(await createSharpImageCleaner({ hollow: 0 }).clean(await toRgbJpegLikeInput(testPage())));
  assert.equal(solid.at(12, 12), 0);

  const cleaner = createSharpImageCleaner();
  await assert.rejects(cleaner.clean(new Uint8Array()), /empty image/);
  await assert.rejects(cleaner.clean(new TextEncoder().encode('FAKE_JPG:1:prompt')), /could not read the image/);
  assert.throws(() => createSharpImageCleaner({ threshold: 0 }), /threshold/);
  assert.throws(() => createSharpImageCleaner({ hollow: 4 }), /hollow/);
});

test('ImageCleaner: lineWidth thickens thin lines to the target and leaves thicker ones alone', async () => {
  const page = (lineWidth) => {
    const pixels = Buffer.alloc(120 * 90, 255);
    for (let y = 10; y < 80; y++) for (let x = 50; x < 50 + lineWidth; x++) pixels[y * 120 + x] = 0;
    return sharp(pixels, { raw: { width: 120, height: 90, channels: 1 } }).png().toBuffer();
  };
  const widthOf = async (bytes) => {
    const { at } = await readGray(bytes);
    return Array.from({ length: 120 }, (_, x) => at(x, 45)).filter((v) => v === 0).length;
  };
  const cleaner = createSharpImageCleaner({ lineWidth: 7 });

  assert.equal(await widthOf(await cleaner.clean(await page(6))), 7);
  assert.equal(await widthOf(await cleaner.clean(await page(5))), 7);
  assert.equal(await widthOf(await cleaner.clean(await page(8))), 8, 'lines are never made thinner');
  assert.equal(await widthOf(await cleaner.clean(await page(1))), 4, 'growth is limited, so details do not fill in');
  assert.equal(await widthOf(await createSharpImageCleaner().clean(await page(6))), 6, 'off by default');

  const result = await cleaner.clean(await page(6));
  const { data, info } = await sharp(result).greyscale().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height], [120, 90]);
  assert.ok(data.every((v) => v === 0 || v === 255), 'still only black and white');

  const blank = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#fff' } }).png().toBuffer();
  assert.equal((await readGray(await cleaner.clean(blank))).at(10, 10), 255);
  assert.throws(() => createSharpImageCleaner({ lineWidth: -1 }), /lineWidth/);
});
