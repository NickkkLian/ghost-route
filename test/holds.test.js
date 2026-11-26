import { test } from 'node:test';
import assert from 'node:assert';
import { addHold, removeHold, replaceHold, serialise, parse } from '../src/lib/holds.js';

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
