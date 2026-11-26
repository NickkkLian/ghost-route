import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultLine } from '../src/lib/cardtext.js';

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
