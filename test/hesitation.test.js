import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeHesitation } from '../src/lib/hesitation.js';

test('three visits to one hold totalling 2.1 s give 2.1 for that hold', () => {
  const contacts = [
    { limb: 'rh', holdId: 4, start: 3, end: 3.7 },
    { limb: 'rh', holdId: 4, start: 5, end: 5.7 },
    { limb: 'lh', holdId: 4, start: 8, end: 8.7 },
  ];
  const h = computeHesitation(contacts);
  assert.ok(Math.abs(h.get(4) - 2.1) < 1e-9);
  assert.equal(h.size, 1);
});

test('two limbs on one hold at once are not counted twice', () => {
  const h = computeHesitation([
    { limb: 'rh', holdId: 2, start: 1, end: 3 },
    { limb: 'lf', holdId: 2, start: 2, end: 4 },
  ]);
  assert.ok(Math.abs(h.get(2) - 3) < 1e-9);
});

test('each hold keeps its own total', () => {
  const h = computeHesitation([
    { limb: 'rh', holdId: 1, start: 0, end: 1 },
    { limb: 'lh', holdId: 2, start: 1, end: 3.5 },
  ]);
  assert.equal(h.get(1), 1);
  assert.equal(h.get(2), 2.5);
});

test('no contacts give an empty result', () => {
  assert.equal(computeHesitation([]).size, 0);
});
