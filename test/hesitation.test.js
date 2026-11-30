import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeHesitation } from '../src/lib/hesitation.js';
import fc from 'fast-check';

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

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 200, seed: 7104 };
const contactArb = fc
  .record({ holdId: fc.integer({ min: 1, max: 6 }), start: fc.double({ min: 0, max: 30, noNaN: true }), length: fc.double({ min: 0, max: 5, noNaN: true }) })
  .map(({ holdId, start, length }) => ({ holdId, start, end: start + length }));
const near = (a, b) => Math.abs(a - b) <= 1e-9;

test('R-P1-2.8 property: time on a hold is at least its longest stay and at most the sum of its stays and its whole span', () => {
  fc.assert(fc.property(fc.array(contactArb, { maxLength: 30 }), (contacts) => {
    const out = computeHesitation(contacts);
    assert.deepEqual([...out.keys()].sort(), [...new Set(contacts.map((c) => c.holdId))].sort());
    for (const [id, seconds] of out) {
      const mine = contacts.filter((c) => c.holdId === id);
      const lengths = mine.map((c) => c.end - c.start);
      const span = Math.max(...mine.map((c) => c.end)) - Math.min(...mine.map((c) => c.start));
      assert.ok(seconds >= Math.max(...lengths) - 1e-9, `hold ${id}: ${seconds} under the longest stay`);
      assert.ok(seconds <= lengths.reduce((s, v) => s + v, 0) + 1e-9, `hold ${id}: ${seconds} over the sum`);
      assert.ok(seconds <= span + 1e-9, `hold ${id}: ${seconds} over the span ${span}`);
    }
  }), RUNS);
});

test('R-P1-2.8 property: the order of the contacts does not change the time on each hold', () => {
  fc.assert(fc.property(fc.array(contactArb, { maxLength: 30 }).chain((c) => fc.tuple(fc.constant(c), fc.shuffledSubarray(c, { minLength: c.length, maxLength: c.length }))), ([contacts, shuffled]) => {
    const a = computeHesitation(contacts);
    const b = computeHesitation(shuffled);
    for (const [id, s] of a) assert.ok(near(s, b.get(id)), `hold ${id}: ${s} vs ${b.get(id)}`);
  }), RUNS);
});

test('R-P1-2.8 property: a stay on another hold does not change the time on this one', () => {
  fc.assert(fc.property(fc.array(contactArb, { maxLength: 30 }), contactArb, (contacts, extra) => {
    const other = { ...extra, holdId: 99 };
    const a = computeHesitation(contacts);
    const b = computeHesitation([...contacts, other]);
    for (const [id, s] of a) assert.equal(b.get(id), s);
    assert.ok(near(b.get(99), other.end - other.start));
  }), RUNS);
});

test('R-P1-2.8 property: a hand and a foot on a hold at once count the time once', () => {
  fc.assert(fc.property(fc.array(contactArb, { maxLength: 20 }), (contacts) => {
    const a = computeHesitation(contacts);
    const b = computeHesitation([...contacts, ...contacts]);
    for (const [id, s] of a) assert.ok(near(s, b.get(id)));
  }), RUNS);
});
