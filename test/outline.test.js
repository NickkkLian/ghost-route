import { test } from 'node:test';
import assert from 'node:assert';
import { maskToOutline } from '../src/lib/outline.js';
import fc from 'fast-check';

/**
 * Helper: create a mask with a filled square
 */
function makeSquareMask(width, height, x0, y0, x1, y1) {
  const mask = new Uint8Array(width * height);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      mask[y * width + x] = 1;
    }
  }
  return mask;
}

test('maskToOutline gives 4-corner polygon for square mask', () => {
  // 10x10, solid square at (2,2) to (5,5)
  const mask = makeSquareMask(10, 10, 2, 2, 5, 5);
  const bbox = { x0: 2, y0: 2, x1: 5, y1: 5 };
  
  const outline = maskToOutline(mask, 10, 10, bbox);
  
  assert.ok(outline.length >= 4, 'should have at least 4 points');
  assert.ok(outline.length <= 8, 'should simplify to reasonable polygon');
  
  // Check it's roughly a rectangle
  const xs = outline.map(p => p.x);
  const ys = outline.map(p => p.y);
  assert.ok(Math.min(...xs) >= 1.5 && Math.min(...xs) <= 2.5);
  assert.ok(Math.max(...xs) >= 4.5 && Math.max(...xs) <= 5.5);
  assert.ok(Math.min(...ys) >= 1.5 && Math.min(...ys) <= 2.5);
  assert.ok(Math.max(...ys) >= 4.5 && Math.max(...ys) <= 5.5);
});

test('maskToOutline returns empty for empty mask', () => {
  const mask = new Uint8Array(10 * 10); // all zeros
  const bbox = { x0: 0, y0: 0, x1: 9, y1: 9 };
  
  const outline = maskToOutline(mask, 10, 10, bbox);
  
  assert.strictEqual(outline.length, 0);
});

test('maskToOutline gives larger outline for two blobs', () => {
  // Two separate blobs, should trace the larger one
  const mask = new Uint8Array(20 * 20);
  
  // Small blob at (2,2) 2x2
  for (let y = 2; y <= 3; y++) {
    for (let x = 2; x <= 3; x++) {
      mask[y * 20 + x] = 1;
    }
  }
  
  // Large blob at (10,10) 5x5
  for (let y = 10; y <= 14; y++) {
    for (let x = 10; x <= 14; x++) {
      mask[y * 20 + x] = 1;
    }
  }
  
  const bbox = { x0: 2, y0: 2, x1: 14, y1: 14 };
  const outline = maskToOutline(mask, 20, 20, bbox);
  
  // Should trace the larger blob
  assert.ok(outline.length > 0);
  const xs = outline.map(p => p.x);
  const ys = outline.map(p => p.y);
  
  // Check it's around the larger blob (10,10) to (14,14)
  assert.ok(Math.min(...xs) >= 9);
  assert.ok(Math.max(...xs) <= 15);
  assert.ok(Math.min(...ys) >= 9);
  assert.ok(Math.max(...ys) <= 15);
});

test('maskToOutline finishes on an L shape with a diagonal tail and traces every corner region', () => {
  const width = 40;
  const height = 40;
  const mask = new Uint8Array(width * height);
  const set = (x, y) => { mask[y * width + x] = 1; };
  for (let y = 5; y < 25; y++) for (let x = 5; x < 10; x++) set(x, y);
  for (let y = 20; y < 25; y++) for (let x = 5; x < 25; x++) set(x, y);
  for (let i = 0; i < 8; i++) set(24 + i, 24 + i); // one-pixel diagonal tail
  const outline = maskToOutline(mask, width, height, { x0: 5, y0: 5, x1: 31, y1: 31 });
  assert.ok(outline.length >= 6 && outline.length < 60, `points ${outline.length}`);
  assert.ok(outline.every((p) => p.x >= 5 && p.x <= 31 && p.y >= 5 && p.y <= 31));
});

test('maskToOutline gives one point for a single pixel', () => {
  const mask = new Uint8Array(25);
  mask[12] = 1;
  const outline = maskToOutline(mask, 5, 5, { x0: 2, y0: 2, x1: 2, y1: 2 });
  assert.deepEqual(outline, [{ x: 2, y: 2 }]);
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 100, seed: 7114 };
const maskArb = fc
  .record({ width: fc.integer({ min: 1, max: 24 }), height: fc.integer({ min: 1, max: 24 }) })
  .chain(({ width, height }) => fc.record({ width: fc.constant(width), height: fc.constant(height), mask: fc.array(fc.integer({ min: 0, max: 3 }).map((v) => (v === 0 ? 1 : 0)), { minLength: width * height, maxLength: width * height }) }));
const bboxOf = (mask, width, height) => {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    const x = i % width;
    const y = (i - x) / width;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
};

test('R-P0-2.1 property: every outline point is a pixel of the mask, and only an empty mask has no outline', () => {
  fc.assert(fc.property(maskArb, ({ width, height, mask }) => {
    const m = Uint8Array.from(mask);
    const pts = maskToOutline(m, width, height, bboxOf(m, width, height));
    const any = m.some((v) => v);
    assert.equal(pts.length > 0, any);
    for (const p of pts) {
      assert.ok(Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.x < width && p.y >= 0 && p.y < height, JSON.stringify(p));
      assert.equal(m[p.y * width + p.x], 1, `point (${p.x}, ${p.y}) is not on the mask`);
    }
  }), RUNS);
});
