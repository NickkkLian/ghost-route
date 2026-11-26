import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanFigure, maskCentroid, bodyTop } from '../src/lib/figureblob.js';
import { heightPath } from '../src/lib/race.js';

/** Build a mask with filled rectangles. */
function maskWith(width, height, rects) {
  const m = new Uint8Array(width * height);
  for (const [x0, y0, x1, y1] of rects) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m[y * width + x] = 255;
  }
  return m;
}

test('cleanFigure: a speck is dropped and the big blob is kept', () => {
  const m = maskWith(40, 40, [[10, 10, 20, 30], [35, 2, 37, 4]]);
  const r = cleanFigure(m, 40, 40, 20);
  assert.equal(r.mask[3 * 40 + 36], 0);
  assert.equal(r.mask[20 * 40 + 15], 255);
  assert.equal(r.area, 200 / 1600);
});

test('cleanFigure: top is the highest row of the largest blob, not of a smaller one', () => {
  const m = maskWith(40, 40, [[10, 12, 20, 32], [30, 2, 36, 8]]);
  const r = cleanFigure(m, 40, 40, 20);
  assert.equal(r.top.y, 12 / 40);
  assert.ok(Math.abs(r.top.x - 15 / 40) < 0.02);
});

test('cleanFigure: an empty mask gives no top', () => {
  const r = cleanFigure(new Uint8Array(100), 10, 10, 5);
  assert.equal(r.top, null);
  assert.equal(r.area, 0);
});

test('cleanFigure: blobs touching diagonally count as one', () => {
  const m = maskWith(20, 20, [[2, 2, 6, 6], [6, 6, 10, 10]]);
  const r = cleanFigure(m, 20, 20, 30);
  assert.equal(r.mask[3 * 20 + 3], 255);
  assert.equal(r.mask[8 * 20 + 8], 255);
});

test('maskCentroid: the middle of a rectangle, as fractions of the frame', () => {
  const m = maskWith(40, 40, [[10, 10, 20, 30]]);
  const c = maskCentroid(m, 40, 40);
  assert.ok(Math.abs(c.x - 15 / 40) < 1e-9 && Math.abs(c.y - 20 / 40) < 1e-9);
});

test('maskCentroid: an empty mask has no centre', () => {
  assert.equal(maskCentroid(new Uint8Array(100), 10, 10), null);
});

test('cleanFigure: a stray patch much smaller than the climber is dropped, a second real part is kept', async () => {
  const { cleanFigure } = await import('../src/lib/figureblob.js');
  const w = 40;
  const h = 40;
  const mask = new Uint8Array(w * h);
  const fill = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) mask[y * w + x] = 255; };
  fill(2, 2, 22, 32); // the climber: 600 pixels
  fill(30, 30, 35, 35); // a patch of 25 pixels: 4% of the climber
  fill(26, 2, 38, 12); // a second part of 120 pixels: 20%
  const r = cleanFigure(mask, w, h, 10);
  assert.equal(r.mask[32 * w + 32], 0, 'the stray patch is gone');
  assert.equal(r.mask[5 * w + 30], 255, 'a part that is a fifth of the climber stays');
});

// the climber's body: a head and shoulders block with an arm stretched up from it
const bodyAndArm = () => maskWith(60, 100, [[20, 40, 40, 90], [24, 30, 36, 40], [34, 10, 37, 40]]);

test('cleanFigure: an arm reaching up is the highest point but not the top of the body', () => {
  const r = cleanFigure(bodyAndArm(), 60, 100, 20);
  assert.equal(r.top.y, 10 / 100); // the hand
  assert.equal(r.bodyTop.y, 30 / 100); // the head
  assert.ok(Math.abs(r.bodyTop.x - 30 / 60) < 0.02);
});

test('bodyTop: without an arm it is the highest row', () => {
  const r = cleanFigure(maskWith(60, 100, [[20, 40, 40, 90], [24, 30, 36, 40]]), 60, 100, 20);
  assert.equal(r.bodyTop.y, r.top.y);
});

test('bodyTop: an empty mask and a thin sliver', () => {
  assert.equal(cleanFigure(new Uint8Array(100), 10, 10, 5).bodyTop, null);
  assert.equal(bodyTop(maskWith(20, 40, [[10, 5, 12, 35]]), 20, 40).y, 5 / 40);
});

test('the height trace does not jump when a hand reaches up (the demo ghost at 0:05 and the demo climb at 0:06)', () => {
  const wall = JSON.parse(readFileSync(new URL('../samples/demo-wall.json', import.meta.url), 'utf8'));
  const demo = JSON.parse(readFileSync(new URL('../samples/demo-holds.json', import.meta.url), 'utf8'));
  for (const [key, start] of [['main', demo.mainStart], ['ghost', demo.ghostStart]]) {
    const samples = wall[key].samples.map((s) => ({ t: s.t - start, y: s.y }));
    const path = heightPath(samples, 0.22, 0.06);
    for (let i = 1; i < path.length; i++) {
      // a climber covers at most about a fifth of the route's height in 0.2 s; the arm used to add 0.43 in one step
      assert.ok(Math.abs(path[i].height - path[i - 1].height) < 0.2, `${key}: height jumps ${(path[i].height - path[i - 1].height).toFixed(2)} at ${path[i].t.toFixed(1)} s`);
    }
  }
});
