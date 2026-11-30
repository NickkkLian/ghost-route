import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hintStep, hintsDone, HINTS_KEY, HINTS_DONE } from '../src/lib/hints.js';
import fc from 'fast-check';

const fresh = { done: false, ownVideo: true, holds: 0, ghost: false, played: false };

test('hintStep: your own video with no holds asks for a tap (step 1)', () => {
  assert.equal(hintStep(fresh), 1);
});

test('hintStep: the first hold moves on to the earlier attempt (step 2)', () => {
  assert.equal(hintStep({ ...fresh, holds: 1 }), 2);
});

test('hintStep: holds and a ghost leave only Play (step 3)', () => {
  assert.equal(hintStep({ ...fresh, holds: 4, ghost: true }), 3);
});

test('hintStep: a ghost loaded before any hold still asks for the holds first', () => {
  assert.equal(hintStep({ ...fresh, ghost: true }), 1);
});

test('hintStep: nothing once played, dismissed, or on the demo', () => {
  assert.equal(hintStep({ ...fresh, played: true }), null);
  assert.equal(hintStep({ ...fresh, done: true }), null);
  assert.equal(hintStep({ ...fresh, ownVideo: false }), null);
});

test('hintStep: bad input shows no hint', () => {
  assert.equal(hintStep(null), null);
  assert.equal(hintStep(undefined), null);
  assert.equal(hintStep({ ...fresh, holds: -2 }), 1);
  assert.equal(hintStep({ ...fresh, holds: Number.NaN }), 1);
});

test('hintsDone: only the stored word for done counts', () => {
  assert.equal(HINTS_KEY, 'ghost-route:hints');
  assert.equal(hintsDone(HINTS_DONE), true);
  assert.equal(hintsDone(null), false);
  assert.equal(hintsDone(''), false);
  assert.equal(hintsDone('maybe'), false);
  assert.equal(hintsDone(42), false);
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 300, seed: 7121 };
const stateArb = fc.record({
  done: fc.boolean(),
  ownVideo: fc.boolean(),
  holds: fc.integer({ min: 0, max: 40 }),
  ghost: fc.boolean(),
  played: fc.boolean(),
});

test('R-P2-2.2 property: a hint is one of the three steps or none, and none without your own video', () => {
  fc.assert(fc.property(stateArb, (s) => {
    const step = hintStep(s);
    assert.ok(step === null || step === 1 || step === 2 || step === 3);
    if (!s.ownVideo) assert.equal(step, null);
  }), RUNS);
});

test('R-P2-2.5 property: once playback has started or the hints were dismissed, no hint shows again', () => {
  fc.assert(fc.property(stateArb, (s) => {
    if (s.played || s.done) assert.equal(hintStep(s), null);
  }), RUNS);
});

test('R-P2-2.3 property: adding holds or loading a ghost never sends the hints back a step', () => {
  fc.assert(fc.property(stateArb, fc.integer({ min: 0, max: 10 }), fc.boolean(), (s, more, ghost) => {
    const before = hintStep(s);
    const after = hintStep({ ...s, holds: s.holds + more, ghost: s.ghost || ghost });
    if (before !== null && after !== null) assert.ok(after >= before);
  }), RUNS);
});

test('R-P2-2.4 property: step 3 shows only with at least one hold and a ghost', () => {
  fc.assert(fc.property(stateArb, (s) => {
    if (hintStep(s) === 3) assert.ok(s.holds > 0 && s.ghost);
    if (hintStep(s) === 2) assert.ok(s.holds > 0 && !s.ghost);
  }), RUNS);
});
