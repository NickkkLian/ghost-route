import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import {
  LADDER,
  RECIPES,
  MAX_STEP,
  ladderNote,
  touchVoices,
  overtakeSweep,
  holdFoundNotes,
  touchList,
  holdHeights,
  roomToneLevel,
  cuesBetween,
  topTouchTime,
} from '../src/lib/soundcues.js';

const path = [{ t: 0, height: 0 }, { t: 10, height: 1 }];
const playing = (you, ghost, extra = {}) => ({ playing: true, you, ghost, leader: 'level', fallen: false, lightsOut: false, ...extra });

// ---- the note ladder (R-P2-1.2) ----

test('the ladder is A minor pentatonic from 220 Hz, index round(height * 7)', () => {
  assert.deepEqual(LADDER, [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33]);
  assert.equal(ladderNote(0), 220);
  assert.equal(ladderNote(1), 587.33);
  assert.equal(ladderNote(0.5), LADDER[Math.round(3.5)]);
  assert.equal(ladderNote(0.2), LADDER[1]);
});

test('a height outside 0..1 is held at the ends of the ladder', () => {
  assert.equal(ladderNote(-0.4), 220);
  assert.equal(ladderNote(1.7), 587.33);
});

test('a height that is not a number gives no note', () => {
  assert.equal(ladderNote(NaN), null);
  assert.equal(ladderNote(undefined), null);
  assert.equal(ladderNote('high'), null);
});

// ---- the touches (R-P2-1.2, R-P2-1.3) ----

test('your touch is a bell at the note x 2 (gain 0.18) and x 5.52 (gain 0.05), 900 ms decay', () => {
  const v = touchVoices(0, 'you');
  assert.deepEqual(v.voices, [
    { type: 'sine', freq: 440, gain: 0.18 },
    { type: 'sine', freq: 220 * 5.52, gain: 0.05 },
  ]);
  assert.equal(v.attack, 0.004);
  assert.equal(v.decay, 0.9);
  assert.equal(v.lowpass, null);
  assert.equal(v.delay, null);
});

test('the ghost touch is the note itself at gain 0.08, low-pass 1200 Hz, 90 ms delay with 0.3 feedback', () => {
  const v = touchVoices(1, 'ghost');
  assert.deepEqual(v.voices, [{ type: 'sine', freq: 587.33, gain: 0.08 }]);
  assert.equal(v.lowpass, 1200);
  assert.deepEqual(v.delay, { time: 0.09, feedback: 0.3 });
  assert.equal(v.decay, 0.9);
});

test('a touch by nobody or at no height gives no sound', () => {
  assert.equal(touchVoices(0.5, 'friend'), null);
  assert.equal(touchVoices(NaN, 'you'), null);
});

// ---- the overtake (R-P2-1.4) ----

test('taking the lead sweeps up 300 -> 2400 Hz at peak 0.22; the ghost sweeps down at 0.16', () => {
  assert.deepEqual(overtakeSweep('you'), { from: 300, to: 2400, peak: 0.22, q: 1.2, sweep: 0.35, rise: 0.12, fall: 0.38, length: 0.6 });
  assert.deepEqual(overtakeSweep('ghost'), { from: 2400, to: 300, peak: 0.16, q: 1.2, sweep: 0.35, rise: 0.12, fall: 0.38, length: 0.6 });
});

test('an overtake by nobody gives no sweep', () => {
  assert.equal(overtakeSweep('level'), null);
  assert.equal(overtakeSweep(undefined), null);
});

// ---- the fixed recipes (R-P2-1.1, 1.5, 1.6, 1.8, 1.9) ----

test('the recipes carry the numbers of DESIGN-DIRECTION section 6', () => {
  assert.deepEqual(RECIPES.master, { gain: 0.8 });
  assert.deepEqual(RECIPES.compressor, { threshold: -18, ratio: 4, attack: 0.005, release: 0.25 });
  assert.deepEqual(RECIPES.room.sines, [55, 55.6]);
  assert.equal(RECIPES.room.triangle, 110);
  assert.equal(RECIPES.room.lowpass, 220);
  assert.equal(RECIPES.room.gain, 0.1);
  assert.deepEqual(RECIPES.room.drift, { low: 180, high: 260, rate: 0.08 });
  assert.deepEqual(RECIPES.room.noise, { bandpass: 900, q: 0.5, gain: 0.015 });
  assert.deepEqual(RECIPES.fall.glide, { from: 220, to: 55, seconds: 0.7, gain: 0.2, fade: 0.9 });
  assert.deepEqual(RECIPES.fall.landing, { at: 0.65, lowpass: 120, gain: 0.25, decay: 0.08 });
  assert.deepEqual(RECIPES.lights.noise, { from: 2000, to: 200, seconds: 0.6, gain: 0.12 });
  assert.deepEqual(RECIPES.lights.thump, { from: 80, to: 40, seconds: 0.5, gain: 0.18 });
  assert.deepEqual(RECIPES.holdFound, { type: 'triangle', freq: 1320, attack: 0.003, decay: 0.06, gain: 0.1 });
  assert.deepEqual(RECIPES.top, { freqs: [440, 659.25, 880], gain: 0.1, attack: 0.01, decay: 1.6 });
});

// ---- hold found (R-P2-1.7) ----

test('a whole colour plays its ladder notes lowest first, 35 ms apart', () => {
  const notes = holdFoundNotes([1, 0, 0.5]);
  assert.deepEqual(notes, [
    { at: 0, freq: 220 },
    { at: 0.035, freq: LADDER[4] },
    { at: 0.07, freq: 587.33 },
  ]);
});

test('at most 12 notes are played', () => {
  assert.equal(holdFoundNotes(Array.from({ length: 30 }, (_, i) => i / 30)).length, 12);
});

test('no heights, or none that are numbers, play no notes', () => {
  assert.deepEqual(holdFoundNotes([]), []);
  assert.deepEqual(holdFoundNotes([NaN, null]), []);
  assert.deepEqual(holdFoundNotes(null), []);
});

test('a hold\'s height is its middle between the start and the top of the route, or up the picture with no race', () => {
  const holds = [{ bbox: { y0: 0.7, y1: 0.9 } }, { bbox: { y0: 0.1, y1: 0.3 } }];
  const hs = holdHeights(holds, { low: 0.8, high: 0.2 });
  assert.ok(Math.abs(hs[0]) < 1e-9 && Math.abs(hs[1] - 1) < 1e-9);
  const flat = holdHeights(holds, null);
  assert.ok(Math.abs(flat[0] - 0.2) < 1e-9 && Math.abs(flat[1] - 0.8) < 1e-9);
});

test('holds without a box, or no holds, give no heights', () => {
  assert.deepEqual(holdHeights([{ id: 1 }], null), []);
  assert.deepEqual(holdHeights(null, null), []);
});

// ---- the touch list from the contacts ----

test('your touches are the first hand on each hold, timed from the start marker, with the height there', () => {
  const contacts = [
    { limb: 'rh', holdId: 1, start: 3, end: 4 },
    { limb: 'lh', holdId: 2, start: 5, end: 6 },
    { limb: 'rh', holdId: 1, start: 7, end: 8 },
    { limb: 'lf', holdId: 3, start: 7.5, end: 8 },
  ];
  assert.deepEqual(touchList(contacts, 2, path, { firstOnly: true }), [{ t: 1, height: 0.1 }, { t: 3, height: 0.3 }]);
  assert.equal(touchList(contacts, 2, path).length, 3);
});

test('no contacts give no touches', () => {
  assert.deepEqual(touchList([], 0, path), []);
  assert.deepEqual(touchList(null, 0, path), []);
});

// ---- the top (R-P2-1.8) ----

const route3 = [
  { id: 1, bbox: { y0: 0.8, y1: 0.9 } },
  { id: 2, bbox: { y0: 0.5, y1: 0.6 } },
  { id: 3, bbox: { y0: 0.1, y1: 0.2 } },
];

test('the top is the first hand to reach the highest hold, timed from the start marker', () => {
  const contacts = [
    { limb: 'rh', holdId: 2, start: 4 },
    { limb: 'lf', holdId: 3, start: 5 },
    { limb: 'lh', holdId: 3, start: 9 },
    { limb: 'rh', holdId: 3, start: 7 },
  ];
  assert.equal(topTouchTime(contacts, 2, route3), 5);
});

test('a climb that never puts a hand on the highest hold has no top', () => {
  const halfway = [{ limb: 'rh', holdId: 1, start: 1 }, { limb: 'lh', holdId: 2, start: 3 }, { limb: 'rf', holdId: 3, start: 4 }];
  assert.equal(topTouchTime(halfway, 0, route3), null);
  assert.equal(topTouchTime(null, 0, route3), null);
  assert.equal(topTouchTime(halfway, 0, []), null);
  assert.equal(topTouchTime(halfway, 0, null), null);
});

// ---- room tone (R-P2-1.1) ----

test('room tone fades in to 0.10 over 2.5 s while playing and out over 1.2 s on pause, with noise only in Lights out', () => {
  assert.deepEqual(roomToneLevel(true, false), { gain: 0.1, seconds: 2.5, noise: 0 });
  assert.deepEqual(roomToneLevel(true, true), { gain: 0.1, seconds: 2.5, noise: 0.015 });
  assert.deepEqual(roomToneLevel(false, true), { gain: 0, seconds: 1.2, noise: 0 });
});

// ---- which event plays which sound ----

test('a hand crossing into a hold while playing rings that climber\'s bell at its height', () => {
  const route = { touches: { you: [{ t: 2, height: 0.4 }], ghost: [{ t: 2.05, height: 0.4 }] }, topTime: null };
  assert.deepEqual(cuesBetween(playing(1.95, 1.95), playing(2.1, 2.1), route), [
    { cue: 'touch', who: 'you', height: 0.4 },
    { cue: 'touch', who: 'ghost', height: 0.4 },
  ]);
});

test('the leader changing to you or the ghost plays the overtake for them', () => {
  const route = { touches: { you: [], ghost: [] }, topTime: null };
  assert.deepEqual(cuesBetween(playing(1, 1, { leader: 'ghost' }), playing(1.1, 1.1, { leader: 'you' }), route), [{ cue: 'overtake', who: 'you' }]);
  assert.deepEqual(cuesBetween(playing(1, 1, { leader: 'level' }), playing(1.1, 1.1, { leader: 'ghost' }), route), [{ cue: 'overtake', who: 'ghost' }]);
  assert.deepEqual(cuesBetween(playing(1, 1, { leader: 'you' }), playing(1.1, 1.1, { leader: 'level' }), route), []);
  assert.deepEqual(cuesBetween(playing(1, 1, { leader: 'fell' }), playing(1.1, 1.1, { leader: 'you' }), route), []);
});

test('the ghost falling plays the fall; reaching the top plays the chord; Lights going out plays the breaker', () => {
  const route = { touches: { you: [], ghost: [] }, topTime: 8 };
  assert.deepEqual(cuesBetween(playing(5, 5), playing(5.1, 5.1, { fallen: true }), route), [{ cue: 'fall' }]);
  assert.deepEqual(cuesBetween(playing(7.95, 5), playing(8.05, 5), route), [{ cue: 'top' }]);
  const paused = { ...playing(3, 3), playing: false };
  assert.deepEqual(cuesBetween(paused, { ...paused, lightsOut: true }, route), [{ cue: 'lights' }]);
  assert.deepEqual(cuesBetween({ ...paused, lightsOut: true }, paused, route), []);
});

test('nothing but the breaker sounds while paused, on the first frame, or across a jump', () => {
  const route = { touches: { you: [{ t: 2, height: 0.4 }], ghost: [{ t: 2, height: 0.4 }] }, topTime: 2 };
  assert.deepEqual(cuesBetween(null, playing(2.1, 2.1), route), []);
  assert.deepEqual(cuesBetween({ ...playing(1.9, 1.9), playing: false }, { ...playing(2.1, 2.1), playing: false }, route), []);
  assert.deepEqual(cuesBetween(playing(0, 0), playing(MAX_STEP + 2, MAX_STEP + 2), route), []);
  assert.deepEqual(cuesBetween(playing(3, 3), playing(1.9, 1.9), route), []);
});

test('a missing route still gives the fall and the breaker', () => {
  assert.deepEqual(cuesBetween(playing(1, 1), playing(1.1, 1.1, { fallen: true, lightsOut: true }), null), [{ cue: 'lights' }, { cue: 'fall' }]);
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 200, seed: 6106 };
const height = fc.double({ min: -0.5, max: 1.5, noNaN: true });

test('R-P2-1.2 property: every height gives a ladder note, and a higher hold never sounds lower', () => {
  fc.assert(fc.property(height, height, (a, b) => {
    const [lo, hi] = a <= b ? [a, b] : [b, a];
    assert.ok(LADDER.includes(ladderNote(lo)));
    assert.ok(ladderNote(lo) <= ladderNote(hi));
  }), RUNS);
});

test('R-P2-1.3 property: the ghost\'s bell is one octave under yours at every height', () => {
  fc.assert(fc.property(height, (h) => {
    const you = touchVoices(h, 'you').voices[0].freq;
    const ghost = touchVoices(h, 'ghost').voices[0].freq;
    assert.equal(you, ghost * 2);
  }), RUNS);
});

test('R-P2-1.7 property: hold-found notes are at most 12, 35 ms apart, and never fall in pitch', () => {
  fc.assert(fc.property(fc.array(fc.oneof(height, fc.constant(NaN)), { maxLength: 40 }), (hs) => {
    const notes = holdFoundNotes(hs);
    assert.equal(notes.length, Math.min(12, hs.filter(Number.isFinite).length));
    notes.forEach((n, i) => {
      assert.ok(Math.abs(n.at - i * 0.035) < 1e-9);
      if (i > 0) assert.ok(n.freq >= notes[i - 1].freq);
    });
  }), RUNS);
});

test('R-P2-1.2 property: playing through in small steps rings each touch exactly once', () => {
  const touch = fc.record({ t: fc.double({ min: 0.01, max: 20, noNaN: true }), height: fc.double({ min: 0, max: 1, noNaN: true }) });
  const steps = fc.array(fc.double({ min: 0.001, max: MAX_STEP, noNaN: true }), { minLength: 1, maxLength: 120 });
  fc.assert(fc.property(fc.array(touch, { maxLength: 10 }), fc.array(touch, { maxLength: 10 }), steps, (you, ghost, dts) => {
    const route = { touches: { you, ghost }, topTime: null };
    let prev = playing(0, 0);
    const heard = { you: 0, ghost: 0 };
    for (const dt of dts) {
      const next = playing(prev.you + dt, prev.ghost + dt);
      for (const c of cuesBetween(prev, next, route)) heard[c.who]++;
      prev = next;
    }
    const end = prev.you;
    assert.equal(heard.you, you.filter((x) => x.t <= end).length);
    assert.equal(heard.ghost, ghost.filter((x) => x.t <= prev.ghost).length);
  }), RUNS);
});

test('R-P2-1.4 property: an overtake plays exactly when the lead passes to you or the ghost, for whoever took it', () => {
  const kind = fc.constantFrom('you', 'ghost', 'level', 'fell', null);
  fc.assert(fc.property(kind, kind, fc.boolean(), (a, b, isPlaying) => {
    const route = { touches: { you: [], ghost: [] }, topTime: null };
    const prev = { ...playing(1, 1, { leader: a }), playing: isPlaying };
    const next = { ...playing(1.05, 1.05, { leader: b }), playing: isPlaying };
    const cues = cuesBetween(prev, next, route).filter((c) => c.cue === 'overtake');
    const expected = isPlaying && a !== b && (b === 'you' || b === 'ghost') && a !== 'fell' && a !== null;
    assert.equal(cues.length, expected ? 1 : 0);
    if (expected) assert.equal(cues[0].who, b);
  }), RUNS);
});

const limb = fc.constantFrom('lh', 'rh', 'h', 'lf', 'rf', 'f');
const contact = fc.record({ limb, holdId: fc.integer({ min: 1, max: 6 }), start: fc.double({ min: 0, max: 30, noNaN: true }) });
const box = fc.tuple(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }))
  .map(([a, b]) => ({ y0: Math.min(a, b), y1: Math.max(a, b) }));

test('R-P2-1.4 property: only you or the ghost get a sweep, mirrored in pitch, that fits inside the 0.6 s burst', () => {
  fc.assert(fc.property(fc.oneof(fc.constantFrom('you', 'ghost'), fc.string(), fc.constant(null)), (who) => {
    const s = overtakeSweep(who);
    if (who !== 'you' && who !== 'ghost') return assert.equal(s, null);
    const other = overtakeSweep(who === 'you' ? 'ghost' : 'you');
    assert.equal(s.from, other.to);
    assert.equal(s.to, other.from);
    assert.equal(who === 'you', s.to > s.from);
    assert.equal(s.length, 0.6);
    assert.ok(s.sweep <= s.length && s.rise + s.fall <= s.length + 1e-9);
    assert.ok(s.peak > 0 && s.peak <= 0.22);
  }), RUNS);
});

test('R-P2-1.7 property: one height per boxed hold, the start row at 0, the top row at 1, higher up never lower', () => {
  const range = fc.tuple(fc.double({ min: 0.5, max: 1, noNaN: true }), fc.double({ min: 0, max: 0.49, noNaN: true })).map(([low, high]) => ({ low, high }));
  fc.assert(fc.property(fc.array(fc.oneof(box.map((bbox) => ({ bbox })), fc.constant({})), { maxLength: 15 }), range, (holds, r) => {
    const hs = holdHeights(holds, r);
    const boxed = holds.filter((h) => h.bbox);
    assert.equal(hs.length, boxed.length);
    boxed.forEach((a, i) => boxed.forEach((b, j) => {
      const ya = a.bbox.y0 + a.bbox.y1;
      const yb = b.bbox.y0 + b.bbox.y1;
      if (ya < yb) assert.ok(hs[i] >= hs[j] - 1e-9);
    }));
    const [atStart, atTop] = holdHeights([{ bbox: { y0: r.low, y1: r.low } }, { bbox: { y0: r.high, y1: r.high } }], r);
    assert.ok(Math.abs(atStart) < 1e-9 && Math.abs(atTop - 1) < 1e-9);
  }), RUNS);
});

test('R-P2-1.2 property: touches are hands only, in time order, from the start marker, at most one per hold with firstOnly', () => {
  fc.assert(fc.property(fc.array(contact, { maxLength: 25 }), fc.double({ min: 0, max: 5, noNaN: true }), (contacts, start) => {
    const hands = contacts.filter((c) => ['lh', 'rh', 'h'].includes(c.limb));
    const all = touchList(contacts, start, path);
    assert.equal(all.length, hands.length);
    all.forEach((x, i) => {
      if (i > 0) assert.ok(x.t >= all[i - 1].t);
      assert.ok(x.height >= 0 && x.height <= 1);
    });
    assert.deepEqual(all.map((x) => x.t), hands.map((c) => c.start - start).sort((a, b) => a - b));
    const first = touchList(contacts, start, path, { firstOnly: true });
    assert.equal(first.length, new Set(hands.map((c) => c.holdId)).size);
  }), RUNS);
});

test('R-P2-1.1 property: room tone is silent when paused, and the hiss only plays in Lights out, under the tone', () => {
  fc.assert(fc.property(fc.boolean(), fc.boolean(), (isPlaying, lightsOut) => {
    const r = roomToneLevel(isPlaying, lightsOut);
    assert.equal(r.gain, isPlaying ? 0.1 : 0);
    assert.equal(r.noise > 0, isPlaying && lightsOut);
    assert.ok(r.noise <= r.gain && r.seconds > 0);
  }), RUNS);
});

test('R-P2-1.8 property: the top is the earliest hand on the highest hold, whatever order the contacts come in', () => {
  const holds = fc.uniqueArray(fc.integer({ min: 1, max: 6 }), { minLength: 1, maxLength: 6 })
    .chain((ids) => fc.tuple(...ids.map((id) => box.map((bbox) => ({ id, bbox })))));
  fc.assert(fc.property(holds, fc.array(contact, { maxLength: 25 }), fc.double({ min: 0, max: 5, noNaN: true }), (hs, contacts, start) => {
    const topY = Math.min(...hs.map((h) => h.bbox.y0 + h.bbox.y1));
    const topIds = new Set(hs.filter((h) => h.bbox.y0 + h.bbox.y1 === topY).map((h) => h.id));
    const onTop = contacts.filter((c) => topIds.has(c.holdId) && ['lh', 'rh', 'h'].includes(c.limb));
    const t = topTouchTime(contacts, start, hs);
    if (onTop.length === 0) assert.equal(t, null);
    else assert.equal(t, Math.min(...onTop.map((c) => c.start)) - start);
    assert.equal(topTouchTime([...contacts].reverse(), start, hs), t);
  }), RUNS);
});
