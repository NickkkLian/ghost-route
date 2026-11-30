import { test } from 'node:test';
import assert from 'node:assert';
import { findColourClusters } from '../src/lib/colour-cluster.js';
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
 * Helper: set a rectangular region
 */
function setRect(img, x0, y0, x1, y1, r, g, b) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = (y * img.width + x) * 4;
      img.data[idx + 0] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
    }
  }
}

/**
 * Helper: RGB to hex string
 */
function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}

test('findColourClusters finds 3 red blobs', () => {
  // 50x50 image with 3 separate red blobs on gray background
  const img = makeImage(50, 50, 100, 100, 100);
  
  // Blob 1: (5,5) to (10,10)
  setRect(img, 5, 5, 10, 10, 200, 50, 50);
  
  // Blob 2: (20,5) to (25,10)
  setRect(img, 20, 5, 25, 10, 200, 50, 50);
  
  // Blob 3: (5,25) to (10,30)
  setRect(img, 5, 25, 10, 30, 200, 50, 50);
  
  const targetColour = rgbToHex(200, 50, 50);
  const clusters = findColourClusters(img, targetColour, {
    tolerance: 30,
    minArea: 10,
    maxRadius: 50
  });
  
  assert.strictEqual(clusters.length, 3, 'should find 3 clusters');
  
  // Each cluster should have reasonable area
  for (const cluster of clusters) {
    assert.ok(cluster.area >= 10, 'cluster area should be at least minArea');
    assert.ok(cluster.bbox, 'cluster should have bbox');
    assert.ok(cluster.mask, 'cluster should have mask');
  }
});

test('findColourClusters ignores tiny blobs', () => {
  // 50x50 image with one large blob and several tiny ones
  const img = makeImage(50, 50, 100, 100, 100);
  
  // Large blob: (10,10) to (20,20)
  setRect(img, 10, 10, 20, 20, 200, 50, 50);
  
  // Tiny blobs (2x2 each, area 4)
  setRect(img, 5, 5, 6, 6, 200, 50, 50);
  setRect(img, 30, 30, 31, 31, 200, 50, 50);
  
  const targetColour = rgbToHex(200, 50, 50);
  const clusters = findColourClusters(img, targetColour, {
    tolerance: 30,
    minArea: 10,
    maxRadius: 50
  });
  
  // Should find only the large blob
  assert.strictEqual(clusters.length, 1, 'should ignore tiny blobs');
  assert.ok(clusters[0].area >= 100, 'found cluster should be the large one');
});

test('findColourClusters returns at most 20 largest', () => {
  // Create 25 blobs of varying sizes
  const img = makeImage(100, 100, 100, 100, 100);
  
  for (let i = 0; i < 25; i++) {
    const x = (i % 5) * 20;
    const y = Math.floor(i / 5) * 20;
    const size = 3 + i % 5; // sizes 3 to 7
    setRect(img, x, y, x + size, y + size, 200, 50, 50);
  }
  
  const targetColour = rgbToHex(200, 50, 50);
  const clusters = findColourClusters(img, targetColour, {
    tolerance: 30,
    minArea: 5,
    maxRadius: 50
  });
  
  assert.ok(clusters.length <= 20, 'should return at most 20 clusters');
  
  // Should be sorted by area descending
  for (let i = 1; i < clusters.length; i++) {
    assert.ok(clusters[i - 1].area >= clusters[i].area, 'clusters should be sorted by area');
  }
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 100, seed: 7115 };
const PALETTE = [[230, 200, 20], [225, 195, 25], [120, 120, 120], [30, 60, 200]];
const pictureArb = fc
  .record({ width: fc.integer({ min: 4, max: 40 }), height: fc.integer({ min: 4, max: 40 }) })
  .chain(({ width, height }) => fc.record({ width: fc.constant(width), height: fc.constant(height), px: fc.array(fc.integer({ min: 0, max: 3 }), { minLength: width * height, maxLength: width * height }) }))
  .map(({ width, height, px }) => {
    const data = new Uint8ClampedArray(width * height * 4);
    px.forEach((c, i) => data.set([...PALETTE[c], 255], i * 4));
    return { data, width, height };
  });
const clusterOptsArb = fc.record({ tolerance: fc.integer({ min: 0, max: 60 }), minArea: fc.integer({ min: 1, max: 30 }), maxRadius: fc.integer({ min: 1, max: 25 }) });
const weighted = (data, i, [r, g, b]) => Math.sqrt(2 * (data[i] - r) ** 2 + 4 * (data[i + 1] - g) ** 2 + 3 * (data[i + 2] - b) ** 2) / 3;

test('R-P0-2.1 property: at most 20 holds, largest first, each big enough, of the tapped colour, and inside its own box', () => {
  fc.assert(fc.property(pictureArb, clusterOptsArb, (img, o) => {
    const target = [230, 200, 20];
    const found = findColourClusters(img, '#e6c814', o);
    assert.ok(found.length <= 20);
    found.forEach((c, k) => {
      if (k > 0) assert.ok(c.area <= found[k - 1].area);
      assert.ok(c.area >= o.minArea);
      let n = 0;
      for (let i = 0; i < c.mask.length; i++) {
        if (!c.mask[i]) continue;
        n++;
        const x = i % img.width;
        const y = (i - x) / img.width;
        assert.ok(weighted(img.data, i * 4, target) <= o.tolerance);
        assert.ok(x >= c.bbox.x0 && x <= c.bbox.x1 && y >= c.bbox.y0 && y <= c.bbox.y1, `pixel (${x}, ${y}) outside the box ${JSON.stringify(c.bbox)}`);
      }
      assert.equal(n, c.area);
    });
  }), RUNS);
});

test('R-P0-2.1 regression: a colour patch cut off at the size limit kept pixels outside its own box', () => {
  // found by the property above: a 6 by 6 patch of the hold colour, size limit 1 pixel
  const img = makeImage(6, 6, 230, 200, 20);
  const [c] = findColourClusters(img, '#e6c814', { tolerance: 0, minArea: 1, maxRadius: 1 });
  for (let i = 0; i < c.mask.length; i++) {
    if (!c.mask[i]) continue;
    const x = i % 6;
    const y = (i - x) / 6;
    assert.ok(x >= c.bbox.x0 && x <= c.bbox.x1 && y >= c.bbox.y0 && y <= c.bbox.y1, `pixel (${x}, ${y}) outside the box ${JSON.stringify(c.bbox)}`);
  }
});

test('R-P0-2.1 property: two holds found never share a pixel', () => {
  fc.assert(fc.property(pictureArb, clusterOptsArb, (img, o) => {
    const found = findColourClusters(img, '#e6c814', o);
    const owner = new Int32Array(img.width * img.height).fill(-1);
    found.forEach((c, k) => {
      for (let i = 0; i < c.mask.length; i++) if (c.mask[i]) {
        assert.equal(owner[i], -1, `pixel ${i} is in holds ${owner[i]} and ${k}`);
        owner[i] = k;
      }
    });
  }), RUNS);
});
