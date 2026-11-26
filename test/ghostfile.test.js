import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serialiseGhost, parseGhost, GHOST_FILE_VERSION } from '../src/lib/ghostfile.js';

const joint = (x, y) => [x, y, 0.9];
const frame = (t) => ({ t, p: Array.from({ length: 12 }, (_, i) => joint(0.4 + i / 100, 0.3 + t / 10)) });
const data = {
  track: [frame(0), frame(0.125), frame(0.25)],
  holds: [{ id: 1, colour: 'yellow', bbox: { x0: 0, y0: 0, x1: 1, y1: 1 }, seed: { x: 1, y: 1 }, outline: [{ x: 0.5, y: 0.4 }, { x: 0.6, y: 0.4 }, { x: 0.6, y: 0.45 }] }],
  start: 3.4,
  duration: 23.6,
  aspect: 16 / 9,
  fall: { x: 0.6, y: 0.2, time: 12.5 },
};

test('serialise then parse returns the same data', () => {
  const back = parseGhost(serialiseGhost(data, new Date('2026-11-26T12:00:00Z')));
  assert.equal(back.made, '2026-11-26');
  assert.equal(back.start, 3.4);
  assert.equal(back.duration, 23.6);
  assert.deepEqual(back.track, data.track);
  assert.deepEqual(back.holds[0].outline, data.holds[0].outline);
  assert.equal(back.holds[0].colour, 'yellow');
  assert.deepEqual(back.fall, data.fall);
});

test('the file has no video pixels, no file name and no extra fields from the holds', () => {
  const text = serialiseGhost({ ...data, fileName: 'climb-now.mp4' });
  assert.ok(!text.includes('climb-now'));
  assert.ok(!text.includes('data:'));
  const keys = Object.keys(JSON.parse(text)).sort();
  assert.deepEqual(keys, ['aspect', 'duration', 'fall', 'holds', 'made', 'pose', 'start', 'step', 'version']);
  assert.deepEqual(Object.keys(JSON.parse(text).holds[0]).sort(), ['colour', 'id', 'outline']);
});

test('a file of an old or unknown version is refused', () => {
  const d = JSON.parse(serialiseGhost(data));
  d.version = 'ghost-route-ghost/0';
  assert.equal(parseGhost(JSON.stringify(d)), null);
  assert.equal(GHOST_FILE_VERSION, 'ghost-route-ghost/1');
});

test('text that is not a ghost file is refused', () => {
  assert.equal(parseGhost('not json'), null);
  assert.equal(parseGhost('{}'), null);
  assert.equal(parseGhost('null'), null);
  const d = JSON.parse(serialiseGhost(data));
  d.pose[1].p = d.pose[1].p.slice(1);
  assert.equal(parseGhost(JSON.stringify(d)), null);
});
