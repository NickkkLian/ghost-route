import { test } from 'node:test';
import assert from 'node:assert';
import { growRegion } from '../src/lib/region.js';
import fc from 'fast-check';

/**
 * Helper: create a solid-color image
 */
function makeImage(width, height, r, g, b) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4 + 0] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}

/**
 * Helper: set a pixel
 */
function setPixel(img, x, y, r, g, b) {
  const idx = (y * img.width + x) * 4;
  img.data[idx + 0] = r;
  img.data[idx + 1] = g;
  img.data[idx + 2] = b;
  img.data[idx + 3] = 255;
}

test('growRegion finds solid square exactly', () => {
  // 10x10 image, red square at (2,2) to (5,5), 4x4 = 16 pixels
  const img = makeImage(10, 10, 100, 100, 100);
  for (let y = 2; y <= 5; y++) {
    for (let x = 2; x <= 5; x++) {
      setPixel(img, x, y, 200, 50, 50);
    }
  }
  
  const result = growRegion(img, 3, 3, { tolerance: 50, maxRadius: 50 });
  
  assert.strictEqual(result.area, 16, 'area should be 16 pixels');
  assert.strictEqual(result.bbox.x0, 2);
  assert.strictEqual(result.bbox.y0, 2);
  assert.strictEqual(result.bbox.x1, 5);
  assert.strictEqual(result.bbox.y1, 5);
});

test('growRegion stops at maxRadius', () => {
  // Large solid area but small maxRadius
  const img = makeImage(50, 50, 200, 50, 50);
  
  const result = growRegion(img, 25, 25, { tolerance: 50, maxRadius: 5 });
  
  // Should find only pixels within radius 5 of seed
  assert.ok(result.area > 0, 'should find some pixels');
  assert.ok(result.area < 50 * 50, 'should not find the whole image');
  assert.ok(result.bbox.x1 - result.bbox.x0 <= 10, 'bbox width should be <= maxRadius*2');
  assert.ok(result.bbox.y1 - result.bbox.y0 <= 10, 'bbox height should be <= maxRadius*2');
});

test('growRegion with tolerance 0 gives only identical pixels', () => {
  // 10x10, seed color exactly (200,50,50), one neighbor (200,50,51)
  const img = makeImage(10, 10, 100, 100, 100);
  setPixel(img, 5, 5, 200, 50, 50); // seed
  setPixel(img, 6, 5, 200, 50, 51); // slightly different
  
  const result = growRegion(img, 5, 5, { tolerance: 0, maxRadius: 50 });
  
  assert.strictEqual(result.area, 1, 'should find only the seed pixel');
});

test('growRegion with seed outside image returns empty', () => {
  const img = makeImage(10, 10, 200, 50, 50);
  
  const result = growRegion(img, 20, 20, { tolerance: 50, maxRadius: 50 });
  
  assert.strictEqual(result.area, 0);
  assert.strictEqual(result.mask.length, 0);
});

test('growRegion finds noisy square', () => {
  // 10x10, square at (3,3) to (6,6) with some noise
  const img = makeImage(10, 10, 100, 100, 100);
  for (let y = 3; y <= 6; y++) {
    for (let x = 3; x <= 6; x++) {
      const noise = (x + y) % 10;
      setPixel(img, x, y, 200 + noise, 50 + noise, 50 + noise);
    }
  }
  
  const result = growRegion(img, 4, 4, { tolerance: 20, maxRadius: 50 });
  
  assert.strictEqual(result.area, 16, 'should find all 16 pixels despite noise');
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 100, seed: 7113 };
/** A small picture painted from three colours: the hold's, a near shade of it, and the wall's. */
const PALETTE = [[230, 200, 20], [220, 190, 30], [120, 120, 120]];
const pictureArb = fc
  .record({ width: fc.integer({ min: 4, max: 30 }), height: fc.integer({ min: 4, max: 30 }) })
  .chain(({ width, height }) => fc.record({ width: fc.constant(width), height: fc.constant(height), px: fc.array(fc.integer({ min: 0, max: 2 }), { minLength: width * height, maxLength: width * height }) }))
  .map(({ width, height, px }) => {
    const data = new Uint8ClampedArray(width * height * 4);
    px.forEach((c, i) => data.set([...PALETTE[c], 255], i * 4));
    return { data, width, height };
  });

test('R-P0-2.2 property: the region never reaches past the largest hold size from the tap, and its box and area match its mask', () => {
  fc.assert(fc.property(pictureArb, fc.nat(), fc.nat(), fc.integer({ min: 0, max: 80 }), fc.integer({ min: 1, max: 12 }), (img, a, b, tolerance, maxRadius) => {
    const sx = a % img.width;
    const sy = b % img.height;
    const r = growRegion(img, sx, sy, { tolerance, maxRadius });
    let area = 0;
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
      if (!r.mask[y * img.width + x]) continue;
      area++;
      // closing and opening the mask may round a corner by one pixel, never more
      assert.ok(Math.hypot(x - sx, y - sy) <= maxRadius + 1.5, `pixel (${x}, ${y}) is ${Math.hypot(x - sx, y - sy)} from the tap`);
      assert.ok(x >= r.bbox.x0 && x <= r.bbox.x1 && y >= r.bbox.y0 && y <= r.bbox.y1);
    }
    assert.equal(r.area, area);
  }), RUNS);
});

test('R-P0-2.5 property: a tap outside the picture finds nothing', () => {
  fc.assert(fc.property(pictureArb, fc.integer({ min: -50, max: 80 }), fc.integer({ min: -50, max: 80 }), (img, x, y) => {
    fc.pre(x < 0 || y < 0 || x >= img.width || y >= img.height);
    assert.equal(growRegion(img, x, y, { tolerance: 30, maxRadius: 10 }).area, 0);
  }), RUNS);
});
