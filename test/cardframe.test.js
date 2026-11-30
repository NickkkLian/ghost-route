import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeCrop, pickStrobeTimes, MIN_CROP, placeLabels } from '../src/lib/cardframe.js';
import fc from 'fast-check';

const box = (x0, y0, x1, y1) => ({ outline: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });
const opts = { cardW: 1080, cardH: 1920, aspect: 1280 / 720 };

test('routeCrop: frames the route, with the card\'s shape, inside the frame', () => {
  const c = routeCrop([box(0.5, 0.24, 0.7, 0.42)], [], opts);
  assert.ok(c.w >= MIN_CROP && c.w < 1);
  assert.ok(Math.abs(c.h / c.w - (1920 / 1080) / (1280 / 720)) < 1e-9);
  assert.ok(c.x >= 0 && c.x + c.w <= 1 && c.y >= 0 && c.y + c.h <= 1);
  assert.ok(c.x < 0.5 && c.x + c.w > 0.7 && c.y < 0.24 && c.y + c.h > 0.42, 'the whole route is inside');
});

test('routeCrop: a route as wide as the frame shows the whole frame; no route shows the top', () => {
  assert.equal(routeCrop([box(0, 0.1, 1, 0.9)], [], opts).w, 1);
  assert.equal(routeCrop([], [], opts).y, 0);
});

test('routeCrop: where the climber went widens the crop', () => {
  const small = routeCrop([box(0.5, 0.3, 0.6, 0.4)], [], opts);
  const wide = routeCrop([box(0.5, 0.3, 0.6, 0.4)], [{ cx: 0.0, cy: 0.35 }], opts);
  assert.ok(wide.w > small.w);
});

test('pickStrobeTimes: six to eight separate positions, far enough apart, in time order', () => {
  const samples = Array.from({ length: 100 }, (_, i) => ({ t: i * 0.2, cx: 0.5, cy: 0.6 - i * 0.003 }));
  const times = pickStrobeTimes(samples, 0, 19.8, 1.78);
  assert.ok(times.length >= 6 && times.length <= 8, `got ${times.length}`);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('pickStrobeTimes: a climber who hardly moves still gives positions, and none outside the climb', () => {
  const samples = Array.from({ length: 30 }, (_, i) => ({ t: i * 0.2, cx: 0.5, cy: 0.5 - i * 0.0005 }));
  const times = pickStrobeTimes(samples, 1, 4, 1.78);
  assert.ok(times.length >= 1 && times.every((t) => t >= 1 && t <= 4));
  assert.deepEqual(pickStrobeTimes([], 0, 5, 1.78), []);
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 200, seed: 7110 };
const frac = fc.double({ min: 0, max: 1, noNaN: true });
const holdBoxArb = fc.tuple(frac, frac, fc.double({ min: 0, max: 0.2, noNaN: true }), fc.double({ min: 0, max: 0.2, noNaN: true }))
  .map(([x, y, w, h]) => box(Math.min(x, 1 - w), Math.min(y, 1 - h), Math.min(x, 1 - w) + w, Math.min(y, 1 - h) + h));
const climbedArb = fc.array(fc.record({ cx: frac, cy: fc.double({ min: 0.1, max: 0.9, noNaN: true }) }), { maxLength: 10 });
const cardArb = fc.record({ cardW: fc.integer({ min: 300, max: 2000 }), cardH: fc.integer({ min: 300, max: 2000 }), aspect: fc.double({ min: 0.4, max: 2.5, noNaN: true }) });

test('R-P1-4.2 property: the card crop stays inside the frame, has the card\'s shape, and holds the route when it fits', () => {
  fc.assert(fc.property(fc.array(holdBoxArb, { maxLength: 8 }), climbedArb, cardArb, (hs, climbed, card) => {
    const c = routeCrop(hs, climbed, card);
    const e = 1e-9;
    assert.ok(c.x >= -e && c.y >= -e && c.x + c.w <= 1 + e && c.y + c.h <= 1 + e, JSON.stringify(c));
    assert.ok(Math.abs(c.h / c.w - card.cardH / card.cardW / card.aspect) <= 1e-9);
    const pts = [...hs.flatMap((h) => h.outline), ...climbed.flatMap((p) => [{ x: p.cx, y: p.cy - 0.1 }, { x: p.cx, y: p.cy + 0.1 }])];
    if (pts.length === 0) return;
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    if (Math.max(...xs) - Math.min(...xs) <= c.w && Math.max(...ys) - Math.min(...ys) <= c.h) {
      for (const p of pts) assert.ok(p.x >= c.x - e && p.x <= c.x + c.w + e && p.y >= c.y - e && p.y <= c.y + c.h + e, `point ${JSON.stringify(p)} outside ${JSON.stringify(c)}`);
    }
  }), RUNS);
});

test('R-P1-4.2 regression: with no route the crop of a wide frame on a tall card kept the frame\'s full width and lost the card\'s shape', () => {
  // found by the property above: no holds, no climb, a square card over a frame 2.5 times wider than tall
  const c = routeCrop([], [], { cardW: 300, cardH: 300, aspect: 0.4 });
  assert.ok(Math.abs(c.h / c.w - 2.5) < 1e-9, `crop ${JSON.stringify(c)}`);
  assert.ok(c.x >= 0 && c.x + c.w <= 1 && c.y === 0 && c.h <= 1);
});

test('R-P1-6.2 property: the strobe takes at most eight moments, in time order, all inside the climb', () => {
  const samplesArb = fc.array(fc.option(fc.record({ cx: frac, cy: frac }), { nil: null, freq: 6 }), { maxLength: 200 })
    .map((list) => list.map((s, i) => ({ t: i * 0.125, cx: s ? s.cx : null, cy: s ? s.cy : null })));
  fc.assert(fc.property(samplesArb, fc.double({ min: 0, max: 10, noNaN: true }), fc.double({ min: 0, max: 30, noNaN: true }), (samples, from, length) => {
    const to = from + length;
    const times = pickStrobeTimes(samples, from, to, 16 / 9);
    assert.ok(times.length <= 8);
    const seen = samples.filter((s) => s.cx !== null && s.t >= from && s.t <= to);
    assert.equal(times.length > 0, seen.length > 0);
    times.forEach((t, i) => {
      assert.ok(seen.some((s) => s.t === t), `${t} is not a sample with a body`);
      if (i > 0) assert.ok(t > times[i - 1]);
    });
  }), RUNS);
});

// ---- where the hold labels go on the card (R-P2-3.1) ----

const bounds = { x0: 0, y0: 0, x1: 1080, y1: 1080 };
const item = (x0, y0, x1, y1, w = 40, h = 40) => ({ box: { x0, y0, x1, y1 }, w, h });
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('placeLabels: a label sits just above the hold, at its left edge', () => {
  const [p] = placeLabels([item(500, 500, 560, 540)], bounds);
  assert.deepEqual(p, { x: 500, y: 452 });
});

test('placeLabels: a hold at the top edge gets its label beside it, inside the card', () => {
  const [p] = placeLabels([item(100, 0, 160, 30)], bounds);
  assert.ok(p.y >= 0 && p.x >= 0 && p.x + 40 <= 1080);
  assert.ok(!(p.x < 160 && p.x + 40 > 100 && p.y < 30 && p.y + 40 > 0), 'it does not cover the hold');
});

test('placeLabels: two holds side by side do not get labels on top of each other', () => {
  const placed = placeLabels([item(500, 500, 540, 530), item(520, 505, 560, 535)], bounds);
  const r = placed.map((p) => ({ ...p, w: 40, h: 40 }));
  assert.ok(!overlap(r[0], r[1]));
});

test('placeLabels: no holds give no labels; a label wider than the card is pinned to its left edge', () => {
  assert.deepEqual(placeLabels([], bounds), []);
  const [p] = placeLabels([item(10, 500, 50, 540, 2000, 40)], bounds);
  assert.equal(p.x, 0);
});

const labelItemArb = fc.record({
  x: fc.integer({ min: 0, max: 1000 }), y: fc.integer({ min: 0, max: 1000 }),
  bw: fc.integer({ min: 4, max: 80 }), bh: fc.integer({ min: 4, max: 80 }),
  w: fc.integer({ min: 30, max: 220 }), h: fc.integer({ min: 30, max: 44 }),
}).map((r) => item(r.x, r.y, Math.min(1080, r.x + r.bw), Math.min(1080, r.y + r.bh), r.w, r.h));

test('R-P2-3.1 property: every label lies inside the card, one per hold', () => {
  fc.assert(fc.property(fc.array(labelItemArb, { maxLength: 14 }), (items) => {
    const placed = placeLabels(items, bounds);
    assert.equal(placed.length, items.length);
    placed.forEach((p, i) => {
      assert.ok(p.x >= 0 && p.y >= 0 && p.x + items[i].w <= 1080 && p.y + items[i].h <= 1080, JSON.stringify({ p, it: items[i] }));
    });
  }), RUNS);
});

test('R-P2-3.1 property: holds far apart never get overlapping labels', () => {
  // holds on a 300 px grid with labels up to 220 x 44: there is always room beside each
  fc.assert(fc.property(fc.uniqueArray(fc.tuple(fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 2 })), { selector: (c) => c.join(), maxLength: 9 }), fc.integer({ min: 30, max: 220 }), (cells, w) => {
    const items = cells.map(([cx, cy]) => item(120 + cx * 300, 120 + cy * 300, 180 + cx * 300, 170 + cy * 300, w, 40));
    const r = placeLabels(items, bounds).map((p) => ({ ...p, w, h: 40 }));
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) assert.ok(!overlap(r[i], r[j]), JSON.stringify([r[i], r[j]]));
  }), RUNS);
});
