import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeBeta, gapWords, swingSentence, holdTimeRows } from '../src/lib/beta.js';
import fc from 'fast-check';

const square = (id, x, y) => ({ id, outline: [{ x, y }, { x: x + 0.05, y }, { x: x + 0.05, y: y + 0.03 }, { x, y: y + 0.03 }] });
const holds = [square(1, 0.3, 0.6), square(2, 0.5, 0.5), square(3, 0.7, 0.4)];
const centre = (id) => [holds[id - 1].outline[0].x + 0.02, holds[id - 1].outline[0].y + 0.01];
// a track that puts the right wrist on each hold for 0.75 s at the given start times
const track = (visits) => {
  const frames = [];
  for (let i = 0; i < 160; i++) {
    const t = i * 0.125;
    const p = Array.from({ length: 12 }, () => [0.05, 0.95, 1]);
    for (const [id, at] of visits) if (t >= at && t < at + 0.75) p[5] = [...centre(id), 0.9];
    frames.push({ t, p });
  }
  return frames;
};
const opts = { aspect: 1, yourStart: 0, ghostStart: 0, fell: false };

test('computeBeta: holds are numbered in the order you first reached them', () => {
  const b = computeBeta({ main: track([[3, 1], [1, 4], [2, 8]]), ghost: null }, holds, opts);
  assert.deepEqual([...b.reachOrder], [[3, 1], [1, 2], [2, 3]]);
  assert.deepEqual(b.rows.map((r) => r.words), ['Right hand to hold 1', 'Right hand to hold 2', 'Right hand to hold 3']);
});

test('computeBeta: a hold you never reached is numbered after the others', () => {
  const b = computeBeta({ main: track([[2, 1]]), ghost: null }, holds, opts);
  assert.equal(b.reachOrder.get(2), 1);
  assert.equal(b.reachOrder.size, 3);
});

test('computeBeta: only holds the lists mention are numbered on the picture', () => {
  const b = computeBeta({ main: track([[3, 1], [1, 4]]), ghost: null }, holds, opts);
  assert.deepEqual([...b.numbered].sort(), [1, 3]);
  assert.ok(![...b.numbered].some((id) => b.reachOrder.get(id) > b.rows.length), 'every numbered hold has a number the moves list uses');
});

test('computeBeta: gaps against the ghost, and time on each hold', () => {
  const b = computeBeta({ main: track([[1, 1], [2, 5]]), ghost: track([[1, 2], [2, 4]]) }, holds, opts);
  assert.equal(b.rows[0].gap, 1);
  assert.equal(b.rows[1].gap, -1);
  assert.equal(b.hesitation.you.get(1), 0.75);
  assert.equal(b.hesitation.ghost.get(2), 0.75);
});

test('computeBeta: moves before the start marker are left out', () => {
  const b = computeBeta({ main: track([[1, 0.5], [2, 6]]), ghost: null }, holds, { ...opts, yourStart: 3 });
  assert.equal(b.rows.length, 1);
  assert.equal(b.rows[0].holdId, 2);
});

test('computeBeta: no poses gives no moves', () => {
  const b = computeBeta({ main: [], ghost: [] }, holds, opts);
  assert.equal(b.rows.length, 0);
  assert.equal(b.swing, null);
});

test('gapWords: plain words for every state', () => {
  assert.deepEqual(gapWords({ state: 'gap', gap: 3.44 }), { text: '+3.4 s', kind: 'you' });
  assert.deepEqual(gapWords({ state: 'gap', gap: -1.2 }), { text: '−1.2 s', kind: 'ghost' });
  assert.equal(gapWords({ state: 'level', gap: 0 }).text, 'level');
  assert.equal(gapWords({ state: 'fell', gap: null }).text, 'fell');
  assert.equal(gapWords({ state: 'none', gap: null }).text, 'no ghost');
  assert.equal(gapWords({ state: 'solo', gap: null }).text, '');
});

test('swingSentence: who gained and on which move', () => {
  assert.equal(swingSentence({ index: 3, change: 3.4 }), 'Your ghost lost 3.4 s on move 4.');
  assert.equal(swingSentence({ index: 1, change: -1.2 }), 'You lost 1.2 s on move 2.');
  assert.equal(swingSentence({ index: 1, change: 0.1 }), '');
  assert.equal(swingSentence(null), '');
});

test('computeBeta: the marked move is the largest loss, not the biggest gain', () => {
  // you reach hold 1 earlier (+1), hold 2 later (-2): the loss is on move 2
  const b = computeBeta({ main: track([[1, 1], [2, 8]]), ghost: track([[1, 2], [2, 4]]) }, holds, opts);
  assert.equal(b.swing.index, 1);
  assert.ok(b.swing.change < 0);
  assert.equal(swingSentence(b.swing), 'You lost 5.0 s on move 2.');
});

test('computeBeta: no move after the ghost fell, so none can feed the gaps or the sentence', () => {
  const ghost = track([[1, 2], [2, 4], [3, 9]]);
  const b = computeBeta({ main: track([[1, 1], [2, 5], [3, 7]]), ghost }, holds, { ...opts, fell: true, ghostFell: 6 });
  assert.deepEqual(b.ghostMoves.map((m) => m.holdId), [1, 2]);
  const last = b.rows[2];
  assert.equal(last.gap, null);
  assert.equal(last.state, 'fell');
});

test('computeBeta: a hold taken again later is not named like the first time', () => {
  const b = computeBeta({ main: track([[1, 1], [2, 3], [1, 5], [2, 7], [1, 9]]), ghost: null }, holds, opts);
  assert.deepEqual(b.rows.map((r) => r.words), ['Right hand to hold 1', 'Right hand to hold 2', 'Right hand to hold 1 again', 'Right hand to hold 2 again', 'Right hand to hold 1 for the 3rd time']);
  assert.equal(new Set(b.rows.map((r) => r.words)).size, b.rows.length);
});

test('holdTimeRows: the holds you stayed on in the order of their numbers, you beside your ghost', () => {
  const beta = {
    hesitation: { you: new Map([[7, 2.5], [3, 5], [9, 0]]), ghost: new Map([[3, 4.5]]) },
    reachOrder: new Map([[3, 1], [7, 2], [9, 3]]),
  };
  assert.deepEqual(holdTimeRows(beta, true), [{ number: 1, you: 5, ghost: 4.5 }, { number: 2, you: 2.5, ghost: 0 }]);
  assert.deepEqual(holdTimeRows(beta, false).map((r) => r.ghost), [null, null], 'no ghost, no ghost time');
  assert.deepEqual(holdTimeRows({ hesitation: { you: new Map(), ghost: new Map() }, reachOrder: new Map() }, true), []);
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 100, seed: 7109 };
const visitsArb = fc.array(fc.tuple(fc.integer({ min: 1, max: 3 }), fc.integer({ min: 0, max: 18 }).map((s) => s)), { maxLength: 8 });
const betaOptsArb = fc.record({ yourStart: fc.double({ min: 0, max: 6, noNaN: true }), ghostStart: fc.double({ min: 0, max: 6, noNaN: true }), fell: fc.boolean() });

test('R-P0-2.6 property: holds are numbered 1 to n, the ones you reached first in the order you reached them', () => {
  fc.assert(fc.property(visitsArb, visitsArb, betaOptsArb, (mine, theirs, o) => {
    const b = computeBeta({ main: track(mine), ghost: track(theirs) }, holds, { aspect: 1, ...o });
    assert.deepEqual([...b.reachOrder.values()].sort((x, y) => x - y), holds.map((_, i) => i + 1));
    const firsts = [...new Set(b.yourMoves.map((m) => m.holdId))];
    firsts.forEach((id, i) => assert.equal(b.reachOrder.get(id), i + 1));
  }), RUNS);
});

test('R-P1-2.2 property: one row per move, in time order, none long before the start marker, each named by its hold number', () => {
  fc.assert(fc.property(visitsArb, fc.option(visitsArb, { nil: null }), betaOptsArb, (mine, theirs, o) => {
    const b = computeBeta({ main: track(mine), ghost: theirs && track(theirs) }, holds, { aspect: 1, ...o });
    assert.equal(b.rows.length, b.yourMoves.length);
    b.rows.forEach((r, i) => {
      assert.equal(r.id, i + 1);
      if (i > 0) assert.ok(r.yourTime >= b.rows[i - 1].yourTime);
      assert.ok(r.time >= o.yourStart - 0.25 - 1e-9, `move at ${r.time} before the start ${o.yourStart}`);
      assert.ok(r.words.includes(`hold ${b.reachOrder.get(r.holdId)}`), r.words);
      if (theirs === null) assert.equal(r.state, 'solo');
    });
    for (const m of b.ghostMoves) assert.ok(m.time >= o.ghostStart - 0.25 - 1e-9);
  }), RUNS);
});

test('R-P1-2.2 property: the gap words carry the sign and the colour of whoever was faster', () => {
  fc.assert(fc.property(fc.double({ min: -60, max: 60, noNaN: true }), (gap) => {
    fc.pre(Math.abs(gap) >= 0.15);
    const w = gapWords({ state: 'gap', gap });
    assert.equal(w.kind, gap > 0 ? 'you' : 'ghost');
    assert.equal(w.text, `${gap > 0 ? '+' : '−'}${Math.abs(gap).toFixed(1)} s`);
  }), RUNS);
});

test('R-P1-2.9 property: the time-on-hold rows follow the hold numbers and list only holds you stayed on', () => {
  fc.assert(fc.property(visitsArb, visitsArb, betaOptsArb, fc.boolean(), (mine, theirs, o, hasGhost) => {
    const b = computeBeta({ main: track(mine), ghost: track(theirs) }, holds, { aspect: 1, ...o });
    const rows = holdTimeRows(b, hasGhost);
    rows.forEach((r, i) => {
      assert.ok(r.you > 0);
      if (i > 0) assert.ok(r.number > rows[i - 1].number);
      if (!hasGhost) assert.equal(r.ghost, null);
      else assert.ok(r.ghost >= 0);
    });
  }), RUNS);
});

test('R-P1-2.5 property: the swing sentence names who gained, the seconds in tenths and the move number, and stays quiet under 0.3 s', () => {
  fc.assert(fc.property(fc.double({ min: -30, max: 30, noNaN: true }), fc.nat(40), (change, index) => {
    const s = swingSentence({ index, change });
    if (Math.abs(change) < 0.3) return assert.equal(s, '');
    const who = change > 0 ? 'Your ghost lost' : 'You lost';
    assert.equal(s, `${who} ${Math.abs(change).toFixed(1)} s on move ${index + 1}.`);
  }), RUNS);
  assert.equal(swingSentence(null), '');
});
