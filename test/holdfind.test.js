import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findHoldsAtTap, sampleColour, colourName } from '../src/lib/holdfind.js';
import fc from 'fast-check';

/** A grey wall with filled rectangles of a colour. */
function wall(width, height, blocks, wallRgb = [120, 120, 120]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data.set([...wallRgb, 255], i * 4);
  }
  for (const { x0, y0, x1, y1, rgb } of blocks) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data.set([...rgb, 255], (y * width + x) * 4);
  }
  return { data, width, height };
}

const yellow = [230, 200, 20];

test('findHoldsAtTap: one tap on a yellow hold finds all three yellow holds, ids count up', () => {
  const img = wall(100, 100, [
    { x0: 10, y0: 10, x1: 20, y1: 20, rgb: yellow },
    { x0: 50, y0: 30, x1: 60, y1: 40, rgb: yellow },
    { x0: 30, y0: 70, x1: 40, y1: 80, rgb: yellow },
    { x0: 70, y0: 70, x1: 80, y1: 80, rgb: [20, 60, 220] },
  ]);
  const r = findHoldsAtTap(img, 0.15, 0.15, 30, 5);
  assert.equal(r.colour, 'yellow');
  assert.equal(r.holds.length, 3);
  assert.deepEqual(r.holds.map((h) => h.id), [5, 6, 7]);
  assert.ok(r.holds.every((h) => h.outline.every((p) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)));
});

test('findHoldsAtTap: a tap on a one-pixel speck is too small', () => {
  const img = wall(60, 60, [{ x0: 30, y0: 30, x1: 31, y1: 31, rgb: [255, 0, 0] }]);
  assert.deepEqual(findHoldsAtTap(img, 30.5 / 60, 30.5 / 60, 10, 1), { error: 'tooSmall' });
});

test('findHoldsAtTap: a tap outside the picture is refused', () => {
  const img = wall(20, 20, []);
  assert.deepEqual(findHoldsAtTap(img, 1.5, 0.5, 30, 1), { error: 'tooSmall' });
});

test('sampleColour averages the 3x3 block and colourName gives plain names', () => {
  const img = wall(5, 5, [{ x0: 0, y0: 0, x1: 5, y1: 5, rgb: [10, 20, 30] }]);
  assert.equal(sampleColour(img, 2, 2), '#0a141e');
  assert.equal(colourName('#e6c814'), 'yellow');
  assert.equal(colourName('#2040dc'), 'blue');
  assert.equal(colourName('#f0f0f0'), 'white');
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 100, seed: 7112 };
const rgbArb = fc.tuple(fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }));
const NAMES = ['white', 'black', 'grey', 'yellow', 'orange', 'red', 'teal', 'green', 'purple', 'blue', 'mixed'];
const hex = ([r, g, b]) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;

test('R-P0-2.1 property: the colour sampled from a plain patch is that colour, as #rrggbb', () => {
  fc.assert(fc.property(rgbArb, fc.integer({ min: 0, max: 11 }), fc.integer({ min: 0, max: 11 }), (rgb, x, y) => {
    const img = wall(12, 12, [], rgb);
    const c = sampleColour(img, x, y);
    assert.match(c, /^#[0-9a-f]{6}$/);
    assert.equal(c, hex(rgb));
  }), RUNS);
});

test('R-P0-2.1 property: every colour gets one of the plain colour names', () => {
  fc.assert(fc.property(rgbArb, (rgb) => {
    assert.ok(NAMES.includes(colourName(hex(rgb))), hex(rgb));
  }), RUNS);
});

test('R-P0-2.1 property: a tap finds holds with ids counting up from the first id and outlines inside the frame, or says why not', () => {
  const blockArb = fc.record({ x0: fc.integer({ min: 0, max: 30 }), y0: fc.integer({ min: 0, max: 30 }), w: fc.integer({ min: 1, max: 10 }), h: fc.integer({ min: 1, max: 10 }) });
  fc.assert(fc.property(fc.array(blockArb, { maxLength: 5 }), fc.double({ min: 0, max: 0.999, noNaN: true }), fc.double({ min: 0, max: 0.999, noNaN: true }), fc.integer({ min: 0, max: 100 }), fc.integer({ min: 1, max: 50 }), (blocks, fx, fy, tolerance, firstId) => {
    const img = wall(40, 40, blocks.map((b) => ({ x0: b.x0, y0: b.y0, x1: b.x0 + b.w, y1: b.y0 + b.h, rgb: yellow })));
    const r = findHoldsAtTap(img, fx, fy, tolerance, firstId);
    if (r.error) return assert.ok(r.error === 'tooSmall' || r.error === 'noOutline');
    r.holds.forEach((h, i) => {
      assert.equal(h.id, firstId + i);
      assert.equal(h.colour, r.colour);
      for (const p of h.outline) assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1);
    });
  }), RUNS);
});
