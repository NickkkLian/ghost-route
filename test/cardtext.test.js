import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultLine, holdLabels, tagWord } from '../src/lib/cardtext.js';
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

// ---- numbered beta and type tags on the card (R-P2-3.1, R-P2-3.3) ----

const numbering = { reachOrder: new Map([[7, 1], [3, 2], [5, 3]]), numbered: new Set([7, 3]) };

test('holdLabels: holds you reached carry their reach number, and a tag when one was chosen', () => {
  const holds = [{ id: 3, tag: 'crimp' }, { id: 5 }, { id: 7 }];
  assert.deepEqual(holdLabels(holds, numbering), [
    { id: 3, number: 2, tag: 'crimp' },
    { id: 7, number: 1, tag: null },
  ]);
});

test('holdLabels: with no move data only tagged holds get a label, without a number', () => {
  assert.deepEqual(holdLabels([{ id: 1, tag: 'jug' }, { id: 2 }], null), [{ id: 1, number: null, tag: 'jug' }]);
});

test('holdLabels: an unknown tag and an empty list give nothing', () => {
  assert.deepEqual(holdLabels([{ id: 1, tag: 'banana' }], null), []);
  assert.deepEqual(holdLabels([], numbering), []);
  assert.deepEqual(holdLabels(null, numbering), []);
});

test('tagWord: the tag in sentence case, nothing for an unknown one', () => {
  assert.equal(tagWord('sloper'), 'Sloper');
  assert.equal(tagWord('foot'), 'Foot');
  assert.equal(tagWord('banana'), '');
  assert.equal(tagWord(null), '');
});

const labelHoldsArb = fc.uniqueArray(
  fc.record({ id: fc.integer({ min: 1, max: 60 }), tag: fc.option(fc.constantFrom('jug', 'crimp', 'sloper', 'pinch', 'foot', 'banana'), { nil: undefined }) }),
  { selector: (h) => h.id, maxLength: 15 },
);

test('R-P2-3.1 property: card numbers are the reach order, each number once, only on holds that were reached', () => {
  fc.assert(fc.property(labelHoldsArb, fc.nat(), (holds, cut) => {
    const order = new Map(holds.map((h, i) => [h.id, holds.length - i]));
    const numbered = new Set(holds.filter((_, i) => i % (1 + (cut % 3)) === 0).map((h) => h.id));
    const labels = holdLabels(holds, { reachOrder: order, numbered });
    const numbers = labels.map((l) => l.number).filter((n) => n !== null);
    assert.equal(new Set(numbers).size, numbers.length);
    for (const l of labels) {
      if (l.number !== null) assert.ok(numbered.has(l.id) && l.number === order.get(l.id));
      else assert.ok(!numbered.has(l.id));
      assert.ok(l.number !== null || l.tag !== null, 'no empty label');
    }
    assert.equal(numbers.length, holds.filter((h) => numbered.has(h.id)).length);
  }), RUNS);
});

test('R-P2-3.3 property: every hold with a known tag shows that tag on the card, and no other tag appears', () => {
  fc.assert(fc.property(labelHoldsArb, (holds) => {
    const labels = holdLabels(holds, null);
    const tagged = holds.filter((h) => ['jug', 'crimp', 'sloper', 'pinch', 'foot'].includes(h.tag));
    assert.deepEqual(labels.map((l) => [l.id, l.tag]), tagged.map((h) => [h.id, h.tag]));
  }), RUNS);
});
