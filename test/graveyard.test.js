import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import {
  GRAVEYARD_KEY, GRAVEYARD_VERSION, MAX_ATTEMPTS, MAX_CHARS,
  makeAttempt, highestMoment, addAttempt, serialiseGraveyard, parseGraveyard, attemptGhost,
} from '../src/lib/graveyard.js';
import { serialiseGhost, parseGhost } from '../src/lib/ghostfile.js';

// 12 joints as [x, y, visibility]; hips are joints 6 and 7
const body = (hipY, vis = 0.9) => Array.from({ length: 12 }, (_, i) => [0.5, i === 6 || i === 7 ? hipY : 0.3, vis]);
const ghostText = (frames, extra = {}) => serialiseGhost({
  track: frames,
  holds: [{ id: 1, colour: 'yellow', outline: [{ x: 0.4, y: 0.3 }, { x: 0.5, y: 0.3 }, { x: 0.5, y: 0.35 }] }],
  start: 1.2,
  duration: 20,
  aspect: 16 / 9,
  fall: null,
  ...extra,
}, new Date('2026-11-26T12:00:00Z'));
const climb = [{ t: 0, p: body(0.8) }, { t: 0.5, p: body(0.5) }, { t: 1, p: body(0.2) }, { t: 1.5, p: body(0.6) }];
const when = new Date(2026, 10, 26, 14, 5);

test('makeAttempt keeps the date, the result, the high point and the ghost file', () => {
  const a = makeAttempt({ ghostText: ghostText(climb), when, sent: false, high: 0.6449 });
  assert.equal(a.when, '2026-11-26 14:05');
  assert.equal(a.sent, false);
  assert.equal(a.high, 0.64);
  assert.equal(a.thumbT, 1);
  assert.equal(a.ghost.version, 'ghost-route-ghost/1');
  assert.equal(a.ghost.pose.length, 4);
});

test('makeAttempt refuses a ghost file that cannot be read or a high point that is not a number', () => {
  assert.equal(makeAttempt({ ghostText: 'not json', when, sent: true, high: 1 }), null);
  assert.equal(makeAttempt({ ghostText: ghostText(climb), when, sent: true, high: Number.NaN }), null);
  assert.equal(makeAttempt({ ghostText: ghostText(climb), when: new Date('nope'), sent: true, high: 1 }), null);
  assert.equal(makeAttempt(null), null);
});

test('makeAttempt clamps the high point to the climb (0 to 1)', () => {
  assert.equal(makeAttempt({ ghostText: ghostText(climb), when, sent: true, high: 1.3 }).high, 1);
  assert.equal(makeAttempt({ ghostText: ghostText(climb), when, sent: false, high: -0.2 }).high, 0);
});

test('highestMoment is the time the hips were highest (smallest y)', () => {
  assert.equal(highestMoment(climb), 1);
});

test('highestMoment of an empty track, or one where the hips are never seen, is null', () => {
  assert.equal(highestMoment([]), null);
  assert.equal(highestMoment([{ t: 0, p: body(0.2, 0.1) }]), null);
  assert.equal(highestMoment(null), null);
});

test('addAttempt puts the newest first and gives it a new id', () => {
  const a = makeAttempt({ ghostText: ghostText(climb), when, sent: false, high: 0.5 });
  const b = makeAttempt({ ghostText: ghostText(climb), when, sent: true, high: 1 });
  const one = addAttempt([], a);
  const two = addAttempt(one.list, b);
  assert.equal(one.kept, true);
  assert.equal(two.kept, true);
  assert.deepEqual(two.list.map((x) => x.sent), [true, false]);
  assert.deepEqual(two.list.map((x) => x.id), [2, 1]);
});

test('addAttempt drops the oldest attempt past the most attempts kept', () => {
  let list = [];
  for (let i = 0; i < MAX_ATTEMPTS + 3; i++) list = addAttempt(list, makeAttempt({ ghostText: ghostText(climb), when, sent: false, high: i / 100 })).list;
  assert.equal(list.length, MAX_ATTEMPTS);
  assert.equal(list[0].high, (MAX_ATTEMPTS + 2) / 100);
  assert.equal(list[list.length - 1].high, 3 / 100);
});

test('addAttempt drops the oldest attempts until the store is under its size limit', () => {
  const a = makeAttempt({ ghostText: ghostText(climb), when, sent: false, high: 0.5 });
  const size = serialiseGraveyard([{ ...a, id: 1 }]).length;
  let list = [];
  for (let i = 0; i < 5; i++) list = addAttempt(list, a, { maxChars: size * 2 + 20 }).list;
  assert.equal(list.length, 2);
  assert.ok(serialiseGraveyard(list).length <= size * 2 + 20);
});

test('addAttempt keeps nothing new when one attempt alone is over the size limit', () => {
  const a = makeAttempt({ ghostText: ghostText(climb), when, sent: false, high: 0.5 });
  const before = addAttempt([], a).list;
  const out = addAttempt(before, a, { maxChars: 100 });
  assert.equal(out.kept, false);
  assert.deepEqual(out.list, before);
});

test('addAttempt refuses a missing attempt and leaves the list as it was', () => {
  const out = addAttempt([], null);
  assert.equal(out.kept, false);
  assert.deepEqual(out.list, []);
});

test('the store format: a version and the attempts, with no file name or video pixels', () => {
  const a = makeAttempt({ ghostText: ghostText(climb), when, sent: true, high: 1 });
  const text = serialiseGraveyard(addAttempt([], a).list);
  const d = JSON.parse(text);
  assert.equal(GRAVEYARD_KEY, 'ghost-route:graveyard');
  assert.equal(d.version, GRAVEYARD_VERSION);
  assert.deepEqual(Object.keys(d.attempts[0]).sort(), ['ghost', 'high', 'id', 'sent', 'thumbT', 'when']);
  assert.ok(!text.includes('.mp4'));
  assert.ok(!text.includes('data:'));
  assert.ok(MAX_CHARS <= 2_000_000);
});

test('parseGraveyard reads the list back', () => {
  const list = addAttempt([], makeAttempt({ ghostText: ghostText(climb), when, sent: true, high: 1 })).list;
  assert.deepEqual(parseGraveyard(serialiseGraveyard(list)), list);
});

test('parseGraveyard gives an empty list for nothing stored, garbage, or another version', () => {
  assert.deepEqual(parseGraveyard(null), []);
  assert.deepEqual(parseGraveyard(''), []);
  assert.deepEqual(parseGraveyard('not json'), []);
  assert.deepEqual(parseGraveyard('{"version":"ghost-route-graveyard/0","attempts":[]}'), []);
  assert.deepEqual(parseGraveyard('[1,2]'), []);
});

test('parseGraveyard drops a broken attempt and keeps the others', () => {
  const a = makeAttempt({ ghostText: ghostText(climb), when, sent: true, high: 1 });
  const list = addAttempt(addAttempt([], a).list, a).list;
  const d = JSON.parse(serialiseGraveyard(list));
  d.attempts[0].ghost.pose[0].p.pop();
  const back = parseGraveyard(JSON.stringify(d));
  assert.equal(back.length, 1);
  assert.equal(back[0].id, 1);
});

test('attemptGhost gives the ghost file to race, and null for a broken attempt', () => {
  const a = makeAttempt({ ghostText: ghostText(climb), when, sent: true, high: 1 });
  const g = attemptGhost(a);
  assert.equal(g.start, 1.2);
  assert.equal(g.track.length, 4);
  assert.equal(attemptGhost({ ...a, ghost: { version: 'x' } }), null);
  assert.equal(attemptGhost(null), null);
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 100, seed: 5207 };
const frac = fc.double({ min: 0, max: 1, noNaN: true });
const jointArb = fc.tuple(frac, frac, frac).map(([x, y, v]) => [x, y, v]);
const frameArb = fc.record({ t: fc.double({ min: 0, max: 90, noNaN: true }), p: fc.array(jointArb, { minLength: 12, maxLength: 12 }) }, { noNullPrototype: true });
const trackArb = fc.array(frameArb, { maxLength: 20 });
const whenArb = fc.date({ min: new Date(2000, 0, 1), max: new Date(2099, 11, 31), noInvalidDate: true });
const attemptArb = fc.record({ track: trackArb, when: whenArb, sent: fc.boolean(), high: fc.double({ min: -1, max: 2, noNaN: true }) })
  .map(({ track, when: w, sent, high }) => makeAttempt({ ghostText: ghostText(track), when: w, sent, high }));

test('R-P2-5.1 property: the graveyard read back from the store is the list that was stored', () => {
  fc.assert(fc.property(fc.array(attemptArb, { maxLength: 6 }), (attempts) => {
    let list = [];
    for (const a of attempts) list = addAttempt(list, a).list;
    assert.deepEqual(parseGraveyard(serialiseGraveyard(list)), list);
    assert.equal(serialiseGraveyard(parseGraveyard(serialiseGraveyard(list))), serialiseGraveyard(list));
  }), RUNS);
});

test('R-P2-5.1 property: the store never passes its size limit or count, and what is kept is the newest, newest first', () => {
  const limitArb = fc.integer({ min: 200, max: 20000 });
  fc.assert(fc.property(fc.array(attemptArb, { minLength: 1, maxLength: 8 }), limitArb, fc.integer({ min: 1, max: 5 }), (attempts, maxChars, maxAttempts) => {
    let list = [];
    const added = [];
    for (const a of attempts) {
      const out = addAttempt(list, a, { maxChars, maxAttempts });
      if (out.kept) added.push(out.list[0].id);
      else assert.deepEqual(out.list, list);
      list = out.list;
      assert.ok(list.length <= maxAttempts);
      assert.ok(list.length === 0 || serialiseGraveyard(list).length <= maxChars);
    }
    // the survivors are the last ones kept, newest first, ids never reused
    assert.deepEqual(list.map((x) => x.id), added.slice(-list.length).reverse().slice(0, list.length));
    assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  }), RUNS);
});

test('R-P2-5.1 property: the thumbnail moment is when the hips were highest', () => {
  fc.assert(fc.property(trackArb, (track) => {
    const t = highestMoment(track);
    const hipY = (f) => {
      const hips = [f.p[6], f.p[7]].filter((j) => j[2] >= 0.5);
      return hips.length ? hips.reduce((s, j) => s + j[1], 0) / hips.length : null;
    };
    const seen = track.map((f) => ({ t: f.t, y: hipY(f) })).filter((s) => s.y !== null);
    if (seen.length === 0) return assert.equal(t, null);
    const best = Math.min(...seen.map((s) => s.y));
    assert.ok(seen.some((s) => s.t === t && s.y === best));
  }), RUNS);
});

test('R-P2-5.4 property: the store never holds a file name, video pixels or a field it does not know', () => {
  const nameArb = fc.stringMatching(/^[a-z]{6,12}$/).map((s) => `clip-${s}.mp4`);
  fc.assert(fc.property(trackArb, nameArb, whenArb, (track, fileName, w) => {
    const text = ghostText(track, { fileName, frame: 'data:image/jpeg;base64,AAAA' });
    const holds = JSON.parse(text);
    holds.fileName = fileName;
    holds.thumb = 'data:image/jpeg;base64,AAAA';
    const a = makeAttempt({ ghostText: JSON.stringify(holds), when: w, sent: true, high: 1 });
    const stored = serialiseGraveyard(addAttempt([], { ...a, fileName, picture: 'data:image/png;base64,AAAA' }).list);
    assert.ok(!stored.includes(fileName));
    assert.ok(!stored.includes('data:'));
    const d = JSON.parse(stored);
    assert.deepEqual(Object.keys(d).sort(), ['attempts', 'version']);
    assert.deepEqual(Object.keys(d.attempts[0]).sort(), ['ghost', 'high', 'id', 'sent', 'thumbT', 'when']);
    assert.deepEqual(Object.keys(d.attempts[0].ghost).sort(), ['aspect', 'duration', 'fall', 'holds', 'made', 'pose', 'start', 'step', 'version']);
  }), RUNS);
});

test('R-P2-5.3 property: any text in the store that is not a graveyard reads as an empty list, without throwing', () => {
  fc.assert(fc.property(fc.oneof(fc.string(), fc.json()), (text) => {
    assert.deepEqual(parseGraveyard(text), []);
  }), RUNS);
});

test('R-P2-5.1 property: an attempt keeps its high point clamped to 0..1 in hundredths, its local date and time, and sent as a yes or no', () => {
  const highArb = fc.oneof(fc.double({ min: -5, max: 5, noNaN: true }), fc.constantFrom(Number.NaN, Infinity, -Infinity));
  const p = (n) => String(n).padStart(2, '0');
  fc.assert(fc.property(trackArb, whenArb, fc.anything(), highArb, (track, w, sent, high) => {
    const a = makeAttempt({ ghostText: ghostText(track), when: w, sent, high });
    if (!Number.isFinite(high)) return assert.equal(a, null);
    assert.ok(a.high >= 0 && a.high <= 1);
    assert.equal(a.high, Math.round(Math.min(1, Math.max(0, high)) * 100) / 100);
    assert.match(a.when, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    assert.equal(a.when, `${w.getFullYear()}-${p(w.getMonth() + 1)}-${p(w.getDate())} ${p(w.getHours())}:${p(w.getMinutes())}`);
    assert.equal(a.sent, Boolean(sent));
    assert.equal(a.id, 0);
  }), RUNS);
});

test('R-P2-5.3 property: picking an attempt races the ghost file that was kept, read as the ghost file itself reads', () => {
  fc.assert(fc.property(trackArb, whenArb, fc.double({ min: 0, max: 30, noNaN: true }), (track, w, start) => {
    const text = ghostText(track, { start });
    const a = makeAttempt({ ghostText: text, when: w, sent: false, high: 0.5 });
    const stored = parseGraveyard(serialiseGraveyard(addAttempt([], a).list))[0];
    assert.deepEqual(attemptGhost(stored), parseGhost(text));
    assert.deepEqual(attemptGhost(a), parseGhost(text));
  }), RUNS);
});

test('R-P2-5.3 property: an attempt with a missing or broken ghost file gives no ghost, without throwing', () => {
  const brokenArb = fc.oneof(fc.anything(), fc.record({ ghost: fc.anything() }), fc.record({ ghost: fc.json().map((j) => JSON.parse(j)) }));
  fc.assert(fc.property(brokenArb, (a) => {
    assert.equal(attemptGhost(a), null);
  }), RUNS);
});
