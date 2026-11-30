import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serialiseGhost, parseGhost, GHOST_FILE_VERSION } from '../src/lib/ghostfile.js';
import fc from 'fast-check';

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

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 100, seed: 7101 };
const frac = fc.double({ min: 0, max: 1, noNaN: true });
const secs = fc.double({ min: 0, max: 120, noNaN: true });
const jointArb = fc.tuple(frac, frac, frac).map(([x, y, v]) => [x, y, v]);
const frameArb = fc.record({ t: secs, p: fc.array(jointArb, { minLength: 12, maxLength: 12 }) }, { noNullPrototype: true });
const holdArb = fc.record({
  id: fc.integer({ min: 1, max: 999 }),
  colour: fc.constantFrom('yellow', 'red', 'blue', 'green', 'white'),
  outline: fc.array(fc.record({ x: frac, y: frac }), { minLength: 3, maxLength: 12 }),
});
const ghostArb = fc.record({
  track: fc.array(frameArb, { maxLength: 30 }),
  holds: fc.array(holdArb, { maxLength: 8 }),
  start: secs,
  duration: secs,
  step: fc.double({ min: 0.01, max: 1, noNaN: true }),
  aspect: fc.double({ min: 0.3, max: 3, noNaN: true }),
  fall: fc.option(fc.record({ x: frac, y: frac, time: secs }, { noNullPrototype: true }), { nil: null }),
});
const dayArb = fc.date({ min: new Date('2000-01-01T00:00:00Z'), max: new Date('2099-12-31T23:59:59Z'), noInvalidDate: true });

test('R-P1-7.1 property: round trip keeps every pose sample, the start marker, the timings and every hold', () => {
  fc.assert(fc.property(ghostArb, dayArb, (data, day) => {
    const back = parseGhost(serialiseGhost(data, day));
    assert.notEqual(back, null);
    assert.deepEqual(back.track, data.track);
    assert.equal(back.start, data.start);
    assert.equal(back.duration, data.duration);
    assert.equal(back.step, data.step);
    assert.equal(back.aspect, data.aspect);
    assert.deepEqual(back.fall, data.fall);
    assert.equal(back.made, day.toISOString().slice(0, 10));
    assert.equal(back.holds.length, data.holds.length);
    back.holds.forEach((h, i) => {
      assert.equal(h.id, data.holds[i].id);
      assert.equal(h.colour, data.holds[i].colour);
      assert.equal(h.outline.length, data.holds[i].outline.length);
      h.outline.forEach((p, k) => {
        assert.ok(Math.abs(p.x - data.holds[i].outline[k].x) <= 5e-5);
        assert.ok(Math.abs(p.y - data.holds[i].outline[k].y) <= 5e-5);
      });
    });
  }), RUNS);
});

test('R-P1-7.1 property: a file read back and written again is the same text', () => {
  fc.assert(fc.property(ghostArb, dayArb, (data, day) => {
    const once = serialiseGhost(data, day);
    assert.equal(serialiseGhost(parseGhost(once), day), once);
  }), RUNS);
});

test('R-P1-7.2 property: the file never carries the video file name, pixels or extra hold fields', () => {
  const nameArb = fc.stringMatching(/^[a-z]{6,12}$/).map((s) => `clip-${s}.mp4`);
  fc.assert(fc.property(ghostArb, nameArb, (data, fileName) => {
    const holds = data.holds.map((h) => ({ ...h, fileName, sampledColour: '#ffcc00', mask: [1, 2, 3], frame: 'data:image/png;base64,AAAA' }));
    const text = serialiseGhost({ ...data, holds, fileName, frame: 'data:image/png;base64,AAAA' });
    assert.ok(!text.includes(fileName));
    assert.ok(!text.includes('data:'));
    const d = JSON.parse(text);
    assert.deepEqual(Object.keys(d).sort(), ['aspect', 'duration', 'fall', 'holds', 'made', 'pose', 'start', 'step', 'version']);
    for (const h of d.holds) assert.deepEqual(Object.keys(h).sort(), ['colour', 'id', 'outline']);
    for (const f of d.pose) assert.deepEqual(Object.keys(f).sort(), ['p', 't']);
  }), RUNS);
});

test('R-P1-7.4 property: any text that is not a ghost file is refused without throwing', () => {
  fc.assert(fc.property(fc.oneof(fc.string(), fc.json()), (text) => {
    assert.equal(parseGhost(text), null);
  }), RUNS);
});

test('R-P1-7.4 property: a ghost file with one broken pose frame is refused', () => {
  const breakArb = fc.constantFrom('drop joint', 'short joint', 'text time', 'null frame');
  fc.assert(fc.property(ghostArb.filter((d) => d.track.length > 0), fc.nat(), breakArb, (data, pick, how) => {
    const d = JSON.parse(serialiseGhost(data));
    const i = pick % d.pose.length;
    if (how === 'drop joint') d.pose[i].p.pop();
    if (how === 'short joint') d.pose[i].p[0] = [0.5, 0.5];
    if (how === 'text time') d.pose[i].t = '1.5';
    if (how === 'null frame') d.pose[i] = null;
    assert.equal(parseGhost(JSON.stringify(d)), null);
  }), RUNS);
});
