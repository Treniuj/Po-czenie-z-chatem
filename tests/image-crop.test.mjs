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

test('preview follows horizontal position for landscape images', async () => {
  const { getCropPreviewStyle } = await import('../lib/image-crop.mjs');
  const left = getCropPreviewStyle(1600, 900, 1, 0, 50);
  const right = getCropPreviewStyle(1600, 900, 1, 100, 50);
  assert.equal(left['--crop-left'], '0%');
  assert.ok(Math.abs(parseFloat(right['--crop-left']) + 33.3333333333) < 1e-8);
  assert.ok(Math.abs(parseFloat(right['--crop-height']) - 100) < 1e-8);
});

test('preview follows vertical position for portrait images', async () => {
  const { getCropPreviewStyle } = await import('../lib/image-crop.mjs');
  const top = getCropPreviewStyle(900, 1600, 1, 50, 0);
  const bottom = getCropPreviewStyle(900, 1600, 1, 50, 100);
  assert.equal(top['--crop-top'], '0%');
  assert.ok(Math.abs(parseFloat(bottom['--crop-top']) + 137.037037037) < 1e-8);
});

test('preview dimensions grow proportionally with zoom', async () => {
  const { getCropPreviewStyle } = await import('../lib/image-crop.mjs');
  const normal = getCropPreviewStyle(900, 1600, 1, 50, 50);
  const zoomed = getCropPreviewStyle(900, 1600, 2, 50, 50);
  assert.equal(normal['--crop-width'], '100%');
  assert.ok(Math.abs(parseFloat(zoomed['--crop-height']) - 474.074074074) < 1e-8);
});
