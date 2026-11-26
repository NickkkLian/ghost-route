import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeCrop, pickStrobeTimes, MIN_CROP } from '../src/lib/cardframe.js';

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
