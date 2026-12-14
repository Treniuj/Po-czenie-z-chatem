import test from 'node:test';
import assert from 'node:assert/strict';
import { getCropSourceRect } from '../lib/image-crop.mjs';

test('landscape crop moves from left edge to right edge', () => {
  const left = getCropSourceRect(1600, 900, 1200, 900, 1, 0, 50);
  const right = getCropSourceRect(1600, 900, 1200, 900, 1, 100, 50);
  assert.deepEqual(left, { sx: 0, sy: 0, sw: 1200, sh: 900 });
  assert.equal(right.sx, 400);
  assert.equal(right.sy, 0);
});

test('portrait crop moves vertically and keeps the full width', () => {
  const top = getCropSourceRect(900, 1600, 1200, 900, 1, 50, 0);
  const bottom = getCropSourceRect(900, 1600, 1200, 900, 1, 50, 100);
  assert.equal(top.sx, 0);
  assert.equal(top.sy, 0);
  assert.equal(top.sw, 900);
  assert.ok(Math.abs(bottom.sy - 925) < 1e-9);
});

test('zoom increases available crop movement', () => {
  const normal = getCropSourceRect(1600, 900, 1200, 900, 1, 50, 50);
  const zoomed = getCropSourceRect(1600, 900, 1200, 900, 2, 50, 50);
  assert.equal(normal.sx, 200);
  assert.equal(zoomed.sx, 500);
  assert.equal(zoomed.sw, 600);
  assert.equal(zoomed.sh, 450);
});

test('crop positions are clamped to image boundaries', () => {
  const a = getCropSourceRect(1600, 900, 1200, 900, 1, -30, 140);
  const b = getCropSourceRect(1600, 900, 1200, 900, 1, 0, 100);
  assert.deepEqual(a, b);
});

test('invalid image dimensions are rejected', () => {
  assert.throws(() => getCropSourceRect(0, 900, 1200, 900), RangeError);
});
