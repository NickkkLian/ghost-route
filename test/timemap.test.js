import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ghostTimeAt } from '../src/lib/timemap.js';

test('ghostTimeAt: at start, ghost is at its start marker', () => {
  const result = ghostTimeAt({
    mainTime: 1.2,
    mainStart: 1.2,
    ghostStart: 0.8,
    speedRatio: 1,
    ghostDuration: 10,
    holdLast: false,
    showBeforeStart: false
  });
  assert.equal(result.time, 0.8);
  assert.equal(result.visible, true);
});

test('ghostTimeAt: at middle, ghost advances by elapsed time × speedRatio', () => {
  const result = ghostTimeAt({
    mainTime: 5.2,
    mainStart: 1.2,
    ghostStart: 0.8,
    speedRatio: 1,
    ghostDuration: 10,
    holdLast: false,
    showBeforeStart: false
  });
  // elapsed = 5.2 - 1.2 = 4.0
  // ghost time = 0.8 + 4.0 * 1 = 4.8
  assert.equal(result.time, 4.8);
  assert.equal(result.visible, true);
});

test('ghostTimeAt: before main start, ghost hidden by default', () => {
  const result = ghostTimeAt({
    mainTime: 0.5,
    mainStart: 1.2,
    ghostStart: 0.8,
    speedRatio: 1,
    ghostDuration: 10,
    holdLast: false,
    showBeforeStart: false
  });
  assert.equal(result.time, 0.8);
  assert.equal(result.visible, false);
});

test('ghostTimeAt: before main start, ghost visible when showBeforeStart is true', () => {
  const result = ghostTimeAt({
    mainTime: 0.5,
    mainStart: 1.2,
    ghostStart: 0.8,
    speedRatio: 1,
    ghostDuration: 10,
    holdLast: false,
    showBeforeStart: true
  });
  assert.equal(result.time, 0.8);
  assert.equal(result.visible, true);
});

test('ghostTimeAt: after ghost end, holds last frame when holdLast is true', () => {
  const result = ghostTimeAt({
    mainTime: 10.0,
    mainStart: 1.2,
    ghostStart: 0.8,
    speedRatio: 1,
    ghostDuration: 5.0,
    holdLast: true,
    showBeforeStart: false
  });
  // elapsed = 10.0 - 1.2 = 8.8
  // ghost time would be 0.8 + 8.8 = 9.6, but duration is 5.0
  assert.equal(result.time, 5.0);
  assert.equal(result.visible, true);
});

test('ghostTimeAt: after ghost end, fades when holdLast is false', () => {
  const result = ghostTimeAt({
    mainTime: 10.0,
    mainStart: 1.2,
    ghostStart: 0.8,
    speedRatio: 1,
    ghostDuration: 5.0,
    holdLast: false,
    showBeforeStart: false
  });
  assert.equal(result.time, 5.0);
  // visible should be false when fading after end
  assert.equal(result.visible, false);
});

test('ghostTimeAt: speed ratio 2 means ghost plays twice as fast', () => {
  const result = ghostTimeAt({
    mainTime: 3.2,
    mainStart: 1.2,
    ghostStart: 0.8,
    speedRatio: 2,
    ghostDuration: 10,
    holdLast: false,
    showBeforeStart: false
  });
  // elapsed = 3.2 - 1.2 = 2.0
  // ghost time = 0.8 + 2.0 * 2 = 4.8
  assert.equal(result.time, 4.8);
  assert.equal(result.visible, true);
});

test('ghostTimeAt: ghost time clamped to [0, ghostDuration]', () => {
  const result = ghostTimeAt({
    mainTime: 100.0,
    mainStart: 1.2,
    ghostStart: 0.8,
    speedRatio: 1,
    ghostDuration: 5.0,
    holdLast: true,
    showBeforeStart: false
  });
  assert.equal(result.time, 5.0);
  assert.ok(result.time >= 0 && result.time <= 5.0);
});

test('ghostTimeAt: negative elapsed time clamps ghost to start', () => {
  const result = ghostTimeAt({
    mainTime: 0.5,
    mainStart: 1.2,
    ghostStart: 0.8,
    speedRatio: 1,
    ghostDuration: 10,
    holdLast: false,
    showBeforeStart: true
  });
  assert.equal(result.time, 0.8);
  assert.ok(result.time >= 0);
});
