import { test } from 'node:test';
import assert from 'node:assert';
import { growRegion } from '../src/lib/region.js';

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
