import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultLine } from '../src/lib/cardtext.js';
import fc from 'fast-check';

const base = { yourTime: 22.4, ghostTime: 29.5, ghostReached: true, colour: 'yellow', hasGhost: true };

test('resultLine: beating the ghost says by how much', () => {
  assert.equal(resultLine(base), 'Beat my ghost by 7.1 s');
});

test('resultLine: a ghost that is still ahead', () => {
  assert.equal(resultLine({ ...base, ghostTime: 20.1 }), 'My ghost is still 2.3 s ahead');
});

test('resultLine: within 0.15 s is level', () => {
  assert.equal(resultLine({ ...base, ghostTime: 22.5 }), 'Level with my ghost');
});

test('resultLine: a ghost that never got as high is not given a time', () => {
  assert.equal(resultLine({ ...base, ghostReached: false, ghostTime: null }), 'I climbed higher than my ghost');
});

test('resultLine: one clip names the route colour and the time', () => {
  assert.equal(resultLine({ ...base, hasGhost: false }), 'Yellow route in 22.4 s');
});

test('resultLine: a ghost that fell is beaten, even if it got near the top first', () => {
  assert.equal(resultLine({ ...base, ghostTime: 20.1, ghostFell: true }), 'Beat my ghost: it fell before the top');
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 200, seed: 7111 };
const timeArb = fc.double({ min: 0, max: 300, noNaN: true });

test('R-P1-4.5 property: the result line names who won and by the gap in tenths, level within 0.15 s', () => {
  fc.assert(fc.property(timeArb, timeArb, (yourTime, ghostTime) => {
    const line = resultLine({ yourTime, ghostTime, ghostReached: true, colour: 'yellow', hasGhost: true });
    const gap = ghostTime - yourTime;
    if (gap > 0.15) assert.equal(line, `Beat my ghost by ${gap.toFixed(1)} s`);
    else if (gap < -0.15) assert.equal(line, `My ghost is still ${(-gap).toFixed(1)} s ahead`);
    else assert.equal(line, 'Level with my ghost');
  }), RUNS);
});

test('R-P1-4.5 property: with one clip the line names the route colour and your time, and never mentions a ghost', () => {
  fc.assert(fc.property(timeArb, fc.constantFrom('yellow', 'red', 'blue', 'green', 'white', 'purple'), (yourTime, colour) => {
    const line = resultLine({ yourTime, ghostTime: null, ghostReached: false, colour, hasGhost: false });
    assert.equal(line, `${colour[0].toUpperCase()}${colour.slice(1)} route in ${yourTime.toFixed(1)} s`);
    assert.ok(!/ghost/i.test(line));
  }), RUNS);
});
