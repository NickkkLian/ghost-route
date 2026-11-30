import { test } from 'node:test';
import assert from 'node:assert';
import { addHold, removeHold, replaceHold, serialise, parse, setHoldTag, HOLD_TAGS } from '../src/lib/holds.js';
import fc from 'fast-check';

test('addHold adds a hold to the list', () => {
  const list = [];
  const hold = {
    id: 1,
    colour: 'yellow',
    seed: { x: 0.5, y: 0.5 },
    outline: [{ x: 0.4, y: 0.4 }, { x: 0.6, y: 0.6 }]
  };
  
  const result = addHold(list, hold);
  
  assert.strictEqual(result.length, 1);
  assert.deepStrictEqual(result[0], hold);
});

test('removeHold removes a hold by id', () => {
  const list = [
    { id: 1, colour: 'yellow' },
    { id: 2, colour: 'blue' },
    { id: 3, colour: 'red' }
  ];
  
  const result = removeHold(list, 2);
  
  assert.strictEqual(result.length, 2);
  assert.strictEqual(result[0].id, 1);
  assert.strictEqual(result[1].id, 3);
});

test('replaceHold replaces a hold by id', () => {
  const list = [
    { id: 1, colour: 'yellow', seed: { x: 0.5, y: 0.5 } },
    { id: 2, colour: 'blue', seed: { x: 0.3, y: 0.3 } }
  ];
  
  const patch = { seed: { x: 0.6, y: 0.6 } };
  const result = replaceHold(list, 1, patch);
  
  assert.strictEqual(result.length, 2);
  assert.strictEqual(result[0].id, 1);
  assert.strictEqual(result[0].colour, 'yellow');
  assert.deepStrictEqual(result[0].seed, { x: 0.6, y: 0.6 });
  assert.strictEqual(result[1].id, 2);
});

test('serialise and parse roundtrip', () => {
  const list = [
    {
      id: 1,
      colour: 'yellow',
      seed: { x: 0.5, y: 0.5 },
      tolerance: 30,
      outline: [{ x: 0.4, y: 0.4 }, { x: 0.6, y: 0.6 }],
      area: 100,
      bbox: { x0: 0.4, y0: 0.4, x1: 0.6, y1: 0.6 },
      sampledColour: '#ffcc00'
    },
    {
      id: 2,
      colour: 'blue',
      seed: { x: 0.3, y: 0.3 },
      tolerance: 25,
      outline: [{ x: 0.2, y: 0.2 }, { x: 0.4, y: 0.4 }],
      area: 80,
      bbox: { x0: 0.2, y0: 0.2, x1: 0.4, y1: 0.4 },
      sampledColour: '#0066ff'
    }
  ];
  
  const json = serialise(list);
  const parsed = parse(json);
  
  assert.strictEqual(parsed.length, 2);
  assert.deepStrictEqual(parsed[0], list[0]);
  assert.deepStrictEqual(parsed[1], list[1]);
});

test('parse returns empty list on bad input', () => {
  const result1 = parse('not json');
  assert.deepStrictEqual(result1, []);
  
  const result2 = parse('{"not": "a list"}');
  assert.deepStrictEqual(result2, []);
  
  const result3 = parse('[1, 2, 3]');
  assert.deepStrictEqual(result3, []);
});

test('parse handles null and undefined', () => {
  const result1 = parse(null);
  assert.deepStrictEqual(result1, []);
  
  const result2 = parse(undefined);
  assert.deepStrictEqual(result2, []);
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 150, seed: 7107 };
const frac = fc.double({ min: 0, max: 1, noNaN: true });
const holdListArb = fc.uniqueArray(
  fc.record({
    id: fc.integer({ min: 1, max: 500 }),
    colour: fc.constantFrom('yellow', 'red', 'blue'),
    tolerance: fc.integer({ min: 0, max: 100 }),
    seed: fc.record({ x: frac, y: frac }, { noNullPrototype: true }),
    outline: fc.array(fc.record({ x: frac, y: frac }, { noNullPrototype: true }), { minLength: 3, maxLength: 8 }),
  }, { noNullPrototype: true }),
  { selector: (h) => h.id, maxLength: 12 },
);

test('R-P0-2.7 property: a saved hold list reads back exactly', () => {
  fc.assert(fc.property(holdListArb, (list) => {
    assert.deepStrictEqual(parse(serialise(list)), list);
  }), RUNS);
});

test('R-P0-2.7 property: text that is not a hold list reads back as no holds, without throwing', () => {
  fc.assert(fc.property(fc.oneof(fc.string(), fc.json()), (text) => {
    const r = parse(text);
    assert.ok(Array.isArray(r));
    for (const h of r) assert.ok(typeof h.id === 'number' && typeof h.colour === 'string');
  }), RUNS);
});

test('R-P0-2.4 property: removing a hold takes out that hold only and keeps the others in order', () => {
  fc.assert(fc.property(holdListArb, fc.nat(), (list, pick) => {
    fc.pre(list.length > 0);
    const id = list[pick % list.length].id;
    const out = removeHold(list, id);
    assert.deepStrictEqual(out, list.filter((h) => h.id !== id));
    assert.equal(out.length, list.length - 1);
    assert.deepStrictEqual(removeHold(addHold(list, { id: 9999, colour: 'red' }), 9999), list);
  }), RUNS);
});

test('R-P0-2.11 property: redoing a hold changes that hold only and keeps its id and place', () => {
  fc.assert(fc.property(holdListArb, fc.nat(), fc.record({ x: frac, y: frac }), (list, pick, seed) => {
    fc.pre(list.length > 0);
    const i = pick % list.length;
    const out = replaceHold(list, list[i].id, { seed });
    assert.equal(out.length, list.length);
    out.forEach((h, k) => {
      if (k === i) assert.deepStrictEqual(h, { ...list[i], seed });
      else assert.equal(h, list[k]);
    });
  }), RUNS);
});

// ---- type tags (R-P2-3.2) ----

test('setHoldTag gives one hold a type tag and leaves the others alone', () => {
  const list = [{ id: 1, colour: 'yellow' }, { id: 2, colour: 'yellow' }];
  const out = setHoldTag(list, 2, 'crimp');
  assert.deepStrictEqual(out, [{ id: 1, colour: 'yellow' }, { id: 2, colour: 'yellow', tag: 'crimp' }]);
  assert.deepStrictEqual(list[1], { id: 2, colour: 'yellow' }, 'the old list is not changed');
});

test('setHoldTag with null takes the tag off', () => {
  const out = setHoldTag([{ id: 1, colour: 'red', tag: 'jug' }], 1, null);
  assert.deepStrictEqual(out, [{ id: 1, colour: 'red' }]);
});

test('setHoldTag refuses a word that is not a tag, and an unknown hold', () => {
  const list = [{ id: 1, colour: 'red', tag: 'jug' }];
  assert.equal(setHoldTag(list, 1, 'banana'), list);
  assert.equal(setHoldTag(list, 1, 3), list);
  assert.equal(setHoldTag(list, 99, 'crimp'), list);
  assert.deepStrictEqual(HOLD_TAGS, ['jug', 'crimp', 'sloper', 'pinch', 'foot']);
});

test('parse keeps a known tag and drops an unknown one', () => {
  const text = JSON.stringify([{ id: 1, colour: 'red', tag: 'pinch' }, { id: 2, colour: 'red', tag: 'banana' }]);
  assert.deepStrictEqual(parse(text), [{ id: 1, colour: 'red', tag: 'pinch' }, { id: 2, colour: 'red' }]);
});

test('R-P2-3.2 property: a tagged hold list reads back with its tags, and only the chosen hold changes', () => {
  fc.assert(fc.property(holdListArb, fc.nat(), fc.constantFrom(...HOLD_TAGS, null), (list, pick, tag) => {
    fc.pre(list.length > 0);
    const i = pick % list.length;
    const out = setHoldTag(list, list[i].id, tag);
    assert.equal(out.length, list.length);
    out.forEach((h, k) => {
      if (k !== i) assert.equal(h, list[k]);
      else assert.equal(h.tag, tag === null ? undefined : tag);
    });
    assert.deepStrictEqual(parse(serialise(out)), out);
  }), RUNS);
});

test('R-P2-3.2 property: any word that is not a tag leaves the list as it was', () => {
  fc.assert(fc.property(holdListArb, fc.nat(), fc.string(), (list, pick, word) => {
    fc.pre(list.length > 0 && !HOLD_TAGS.includes(word));
    assert.equal(setHoldTag(list, list[pick % list.length].id, word), list);
  }), RUNS);
});
