import test from 'node:test';
import assert from 'node:assert/strict';
import { dilate, fillRegion, growInto, lineMaskFrom, regionForTap } from '../src/components/illustrate/pageFill.js';

const W = 40;
const H = 30;
const at = (x, y) => y * W + x;

/** A 1-px square outline from (10,8) to (29,21), optionally with a gap in the right wall. */
function squarePage({ gap = 0 } = {}) {
  const mask = new Uint8Array(W * H);
  for (let x = 10; x <= 29; x++) {
    mask[at(x, 8)] = 1;
    mask[at(x, 21)] = 1;
  }
  for (let y = 8; y <= 21; y++) {
    mask[at(10, y)] = 1;
    if (!(gap && y >= 13 && y < 13 + gap)) mask[at(29, y)] = 1;
  }
  return mask;
}

const count = (region) => region.reduce((n, v) => n + v, 0);

test('lineMaskFrom: dark pixels are lines, light and transparent pixels are not', () => {
  const rgba = new Uint8ClampedArray([
    0, 0, 0, 255, // black
    90, 90, 90, 255, // dark gray
    200, 200, 200, 255, // light gray
    0, 0, 0, 0, // transparent
  ]);
  assert.deepEqual([...lineMaskFrom(rgba, 4, 1)], [1, 1, 0, 0]);
});

test('fillRegion: fills the inside of a closed shape and nothing outside', () => {
  const lines = squarePage();
  const inside = fillRegion(lines, W, H, 20, 15);
  assert.equal(inside[at(20, 15)], 1);
  assert.equal(inside[at(11, 9)], 1);
  assert.equal(inside[at(5, 5)], 0, 'outside stays empty');
  assert.equal(inside[at(10, 15)], 0, 'lines are never filled');
  assert.equal(count(inside), 18 * 12);

  const outside = fillRegion(lines, W, H, 2, 2);
  assert.equal(outside[at(20, 15)], 0, 'the inside is not entered from outside');
  assert.equal(count(outside), W * H - count(inside) - count(lines));
});

test('regionForTap: seals small gaps so the color does not leak out', () => {
  const lines = squarePage({ gap: 3 });
  assert.equal(fillRegion(lines, W, H, 20, 15)[at(2, 2)], 1, 'without sealing it leaks');

  const region = regionForTap(lines, dilate(lines, W, H, 2), W, H, 20, 15, { grow: 3 });
  assert.equal(region[at(20, 15)], 1);
  assert.equal(region[at(2, 2)], 0, 'sealed: the outside stays empty');
  assert.equal(region[at(11, 15)], 1, 'grown back to the line, no white rim along the edge');
  assert.equal(region[at(10, 15)], 0, 'never paints over the line itself');
});

test('regionForTap: a tap on a line snaps to the nearest open area; nothing open returns null', () => {
  const lines = squarePage();
  const barrier = dilate(lines, W, H, 2);
  const region = regionForTap(lines, barrier, W, H, 10, 15, { grow: 3 });
  assert.ok(region, 'snapped to an open area');

  const allLines = new Uint8Array(W * H).fill(1);
  assert.equal(regionForTap(allLines, allLines, W, H, 20, 15), null);
  assert.equal(regionForTap(lines, barrier, W, H, -5, 400), null, 'taps outside the page are ignored');
});

test('growInto: stops at lines, so color never crosses into the next shape', () => {
  // Two areas split by a 1-px vertical line at x = 20.
  const lines = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) lines[at(20, y)] = 1;
  const left = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x <= 16; x++) left[at(x, y)] = 1;

  const grown = growInto(left, lines, W, H, 5);
  assert.equal(grown[at(19, 10)], 1, 'reaches the line');
  assert.equal(grown[at(20, 10)], 0, 'does not paint the line');
  assert.equal(grown[at(21, 10)], 0, 'does not cross it');
});
