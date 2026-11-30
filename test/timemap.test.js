import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ghostTimeAt } from '../src/lib/timemap.js';
import fc from 'fast-check';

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

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 200, seed: 7102 };
const caseArb = fc
  .record({
    mainStart: fc.double({ min: 0, max: 30, noNaN: true }),
    ghostDuration: fc.double({ min: 0.5, max: 60, noNaN: true }),
    ghostStartShare: fc.double({ min: 0, max: 1, noNaN: true }),
    speedRatio: fc.double({ min: 0.25, max: 4, noNaN: true }),
    mainTime: fc.double({ min: 0, max: 90, noNaN: true }),
    holdLast: fc.boolean(),
    showBeforeStart: fc.boolean(),
  })
  .map(({ ghostStartShare, ...p }) => ({ ...p, ghostStart: ghostStartShare * p.ghostDuration }));

test('R-P0-4.5 property: during the race the ghost is at ghostStart + (mainTime - mainStart) * speedRatio', () => {
  fc.assert(fc.property(caseArb, (p) => {
    const want = p.ghostStart + (p.mainTime - p.mainStart) * p.speedRatio;
    fc.pre(p.mainTime >= p.mainStart && want < p.ghostDuration);
    const r = ghostTimeAt(p);
    assert.equal(r.time, want);
    assert.equal(r.visible, true);
  }), RUNS);
});

test('R-P0-4.5 property: the ghost time stays inside the ghost clip', () => {
  fc.assert(fc.property(caseArb, (p) => {
    const r = ghostTimeAt(p);
    assert.ok(r.time >= 0 && r.time <= p.ghostDuration, `time ${r.time} outside 0..${p.ghostDuration}`);
  }), RUNS);
});

test('R-P0-4.5 property: once the race starts, later main time never moves the ghost back', () => {
  fc.assert(fc.property(caseArb, fc.double({ min: 0, max: 30, noNaN: true }), (p, later) => {
    fc.pre(p.mainTime >= p.mainStart);
    const a = ghostTimeAt(p).time;
    const b = ghostTimeAt({ ...p, mainTime: p.mainTime + later }).time;
    assert.ok(b >= a, `${b} < ${a}`);
  }), RUNS);
});

test('R-P0-4.6 property: before your start marker the ghost waits at its own start, shown only when asked', () => {
  fc.assert(fc.property(caseArb, (p) => {
    fc.pre(p.mainTime < p.mainStart);
    const r = ghostTimeAt(p);
    assert.equal(r.time, p.ghostStart);
    assert.equal(r.visible, p.showBeforeStart);
  }), RUNS);
});

test('R-P0-4.7 property: after the ghost clip ends it holds its last frame, kept only when asked', () => {
  fc.assert(fc.property(caseArb, (p) => {
    fc.pre(p.mainTime >= p.mainStart && p.ghostStart + (p.mainTime - p.mainStart) * p.speedRatio >= p.ghostDuration);
    const r = ghostTimeAt(p);
    assert.equal(r.time, p.ghostDuration);
    assert.equal(r.visible, p.holdLast);
  }), RUNS);
});
