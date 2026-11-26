import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMoves, matchMoves, moveWords, biggestSwing, biggestLoss, climbEnd, dropGlitches } from '../src/lib/moves.js';

const square = (id, x, y) => ({ id, outline: [{ x, y }, { x: x + 0.05, y }, { x: x + 0.05, y: y + 0.03 }, { x, y: y + 0.03 }] });
const holds = [square(1, 0.3, 0.6), square(2, 0.5, 0.5), square(3, 0.7, 0.4)];

// a track: the right wrist (joint 5) at the given places, one frame every 0.125 s
const frames = (wristAt, step = 0.125) => wristAt.map(([x, y], i) => {
  const p = Array.from({ length: 12 }, () => [0.05, 0.95, 1]);
  if (x !== null) p[5] = [x, y, 0.9];
  return { t: i * step, p };
});
const rest = (n) => Array.from({ length: n }, () => [null, null]);
const at = (h, n) => Array.from({ length: n }, () => [h.x, h.y]);
const on = (id, n) => at({ x: holds[id - 1].outline[0].x + 0.02, y: holds[id - 1].outline[0].y + 0.01 }, n);

test('buildMoves: a hand that stays on a hold is one move', () => {
  const { moves, contacts } = buildMoves(frames([...rest(2), ...on(1, 6), ...rest(2)]), holds, { aspect: 1 });
  assert.equal(moves.length, 1);
  assert.equal(moves[0].limb, 'rh');
  assert.equal(moves[0].holdId, 1);
  assert.equal(moves[0].time, 0.25);
  assert.equal(contacts.length, 1);
  assert.ok(Math.abs(contacts[0].end - contacts[0].start - 0.75) < 1e-9);
});

test('buildMoves: a hand passing by quickly is not a move', () => {
  const { moves } = buildMoves(frames([...rest(2), ...on(1, 1), ...rest(4)]), holds, { aspect: 1 });
  assert.equal(moves.length, 0);
});

test('buildMoves: a hand going from hold to hold gives a move for each, in time order and numbered', () => {
  const { moves } = buildMoves(frames([...on(1, 4), ...rest(1), ...on(2, 4), ...rest(1), ...on(3, 4)]), holds, { aspect: 1 });
  assert.deepEqual(moves.map((m) => [m.id, m.holdId]), [[1, 1], [2, 2], [3, 3]]);
  assert.ok(moves[0].time < moves[1].time && moves[1].time < moves[2].time);
});

test('buildMoves: one lost frame in the middle of a stay does not split it', () => {
  const { moves } = buildMoves(frames([...on(2, 3), ...rest(1), ...on(2, 3)]), holds, { aspect: 1 });
  assert.equal(moves.length, 1);
});

test('buildMoves: no holds or no frames give no moves', () => {
  assert.equal(buildMoves([], holds, { aspect: 1 }).moves.length, 0);
  assert.equal(buildMoves(frames(on(1, 6)), [], { aspect: 1 }).moves.length, 0);
});

test('moveWords: says the limb and the hold in plain words', () => {
  assert.equal(moveWords({ limb: 'rh', holdNumber: 4 }), 'Right hand to hold 4');
  assert.equal(moveWords({ limb: 'lf', holdNumber: 1 }), 'Left foot to hold 1');
});

test('matchMoves: gap is how much sooner you got there (positive = you were faster)', () => {
  const yours = [{ id: 1, limb: 'rh', holdId: 1, time: 1 }, { id: 2, limb: 'rh', holdId: 2, time: 3 }];
  const ghost = [{ id: 1, limb: 'lh', holdId: 1, time: 1.5 }, { id: 2, limb: 'rh', holdId: 2, time: 2 }];
  const r = matchMoves(yours, ghost, { yourStart: 0, ghostStart: 0, fell: false });
  assert.equal(r[0].gap, 0.5);
  assert.equal(r[1].gap, -1);
});

test('matchMoves: times count from each climb\'s own start marker', () => {
  const yours = [{ id: 1, limb: 'rh', holdId: 1, time: 4 }];
  const ghost = [{ id: 1, limb: 'rh', holdId: 1, time: 3 }];
  const r = matchMoves(yours, ghost, { yourStart: 3, ghostStart: 1, fell: false });
  assert.equal(r[0].yourTime, 1);
  assert.equal(r[0].ghostTime, 2);
  assert.equal(r[0].gap, 1);
});

test('matchMoves: a hold the ghost never reached says "fell" once, then "no ghost"', () => {
  const yours = [{ id: 1, limb: 'rh', holdId: 1, time: 1 }, { id: 2, limb: 'rh', holdId: 2, time: 2 }, { id: 3, limb: 'rh', holdId: 3, time: 3 }];
  const ghost = [{ id: 1, limb: 'rh', holdId: 1, time: 2 }];
  const r = matchMoves(yours, ghost, { yourStart: 0, ghostStart: 0, fell: true });
  assert.deepEqual(r.map((m) => m.state), ['gap', 'fell', 'none']);
  const noFall = matchMoves(yours, ghost, { yourStart: 0, ghostStart: 0, fell: false });
  assert.deepEqual(noFall.map((m) => m.state), ['gap', 'none', 'none']);
});

test('matchMoves: a move within 0.15 s is level', () => {
  const r = matchMoves([{ id: 1, limb: 'rh', holdId: 1, time: 1 }], [{ id: 1, limb: 'rh', holdId: 1, time: 1.1 }], { yourStart: 0, ghostStart: 0, fell: false });
  assert.equal(r[0].state, 'level');
});

test('biggestSwing: the move where the gap changed most from the move before', () => {
  const rows = [{ state: 'gap', gap: 0.5 }, { state: 'gap', gap: 0.7 }, { state: 'gap', gap: 3.4 }, { state: 'gap', gap: 3.0 }];
  const s = biggestSwing(rows);
  assert.equal(s.index, 2);
  assert.ok(Math.abs(s.change - 2.7) < 1e-9);
});

test('biggestSwing: nothing to compare gives null', () => {
  assert.equal(biggestSwing([{ state: 'none', gap: null }]), null);
  assert.equal(biggestSwing([]), null);
});

// frames with a torso: shoulders at shoulderY, hips 0.1 lower, the right wrist given per frame
const withTorso = (rows, shoulderYAt = () => 0.55) => rows.map(([x, y, wristSide], i) => {
  const t = i * 0.125;
  const sy = shoulderYAt(t);
  const p = Array.from({ length: 12 }, () => [0.05, 0.95, 1]);
  p[0] = [0.4, sy, 1]; p[1] = [0.5, sy, 1]; p[6] = [0.4, sy + 0.1, 1]; p[7] = [0.5, sy + 0.1, 1];
  if (x !== null) p[wristSide === 'l' ? 4 : 5] = [x, y, 0.9];
  return { t, p };
});
const onHold = (id) => [holds[id - 1].outline[0].x + 0.02, holds[id - 1].outline[0].y + 0.01];

test('buildMoves: nothing after the climber came down (torso dropped for good) is a move', () => {
  // up to y 0.30 over 4 s, then down to 0.50 by 8 s; a hand sits on hold 1 during the descent
  const y = (t) => (t < 4 ? 0.5 - 0.05 * t : t < 5 ? 0.3 : 0.3 + 0.07 * (t - 5));
  const rows = Array.from({ length: 80 }, (_, i) => {
    const t = i * 0.125;
    const wrist = t >= 1 && t < 3 ? onHold(3) : t >= 6 && t < 7 ? onHold(1) : [null, null];
    return [...wrist, 'r'];
  });
  const { moves } = buildMoves(withTorso(rows, y), holds, { aspect: 1 });
  assert.deepEqual(moves.map((m) => m.holdId), [3]);
});

test('buildMoves: a hand far below the shoulders is not reaching a hold (crouching)', () => {
  const low = [holds[0].outline[0].x + 0.02, holds[0].outline[0].y + 0.01]; // hold 1 at y 0.6, shoulders at y 0.3
  const rows = Array.from({ length: 16 }, () => [...low, 'r']);
  assert.equal(buildMoves(withTorso(rows, () => 0.3), holds, { aspect: 1 }).moves.length, 0);
  assert.equal(buildMoves(withTorso(rows, () => 0.55), holds, { aspect: 1 }).moves.length, 1);
});

test('buildMoves: the same hold taken again straight after itself is one move', () => {
  const rows = [...Array(4).fill([...onHold(2), 'r']), ...Array(8).fill([null, null, 'r']), ...Array(4).fill([...onHold(2), 'r']), ...Array(8).fill([null, null, 'r']), ...Array(4).fill([...onHold(3), 'r'])];
  const { moves, contacts } = buildMoves(withTorso(rows), holds, { aspect: 1 });
  assert.deepEqual(moves.map((m) => m.holdId), [2, 3]);
  assert.equal(contacts.length, 3, 'the stays stay separate for the time on each hold');
});

test('buildMoves: left or right only when the frames on the hold agree, otherwise "hand"', () => {
  const agree = Array(6).fill([...onHold(2), 'l']);
  assert.equal(buildMoves(withTorso(agree), holds, { aspect: 1 }).moves[0].limb, 'lh');
  const mixed = [...Array(3).fill([...onHold(2), 'l']), ...Array(3).fill([...onHold(2), 'r'])];
  const m = buildMoves(withTorso(mixed), holds, { aspect: 1 }).moves[0];
  assert.equal(m.limb, 'h');
  assert.equal(moveWords({ limb: m.limb, holdNumber: 2 }), 'Hand to hold 2');
});

test('buildMoves: a stay under way at the start marker counts from the marker; earlier ones are dropped', () => {
  const rows = [...Array(8).fill([...onHold(1), 'r']), ...Array(4).fill([null, null, 'r']), ...Array(8).fill([...onHold(2), 'r'])];
  const { moves } = buildMoves(withTorso(rows), holds, { aspect: 1, from: 0.5 });
  assert.deepEqual(moves.map((m) => [m.holdId, m.time]), [[1, 0.5], [2, 1.5]]);
  const later = buildMoves(withTorso(rows), holds, { aspect: 1, from: 1.2 });
  assert.deepEqual(later.moves.map((m) => m.holdId), [2]);
});

test('buildMoves: until stops the list where the ghost fell', () => {
  const rows = [...Array(6).fill([...onHold(1), 'r']), ...Array(6).fill([...onHold(2), 'r'])];
  assert.deepEqual(buildMoves(withTorso(rows), holds, { aspect: 1, until: 0.75 }).moves.map((m) => m.holdId), [1]);
});

test('climbEnd: where the torso has dropped for good', () => {
  const rows = Array.from({ length: 80 }, () => [null, null, 'r']);
  const y = (t) => (t < 4 ? 0.5 - 0.05 * t : t < 5 ? 0.3 : 0.3 + 0.07 * (t - 5));
  const end = climbEnd(withTorso(rows, y));
  assert.ok(end > 5 && end < 5.6, `ended at ${end}`);
  assert.equal(climbEnd([]), Infinity);
});

test('biggestLoss: the move where you lost most time; null when you never lost any', () => {
  const rows = [{ gap: 1, state: 'gap' }, { gap: 0.2, state: 'gap' }, { gap: null, state: 'none' }, { gap: -2, state: 'gap' }, { gap: -2.1, state: 'gap' }];
  assert.deepEqual(biggestLoss(rows), { index: 3, change: -2.2 });
  assert.equal(biggestLoss([{ gap: 1, state: 'gap' }, { gap: 3, state: 'gap' }]), null);
  assert.equal(biggestLoss([]), null);
});

// both wrists per frame: [x, y] on a hold, 'gone' for not seen at all, 'away' for seen far from every hold
const bothWrists = (rows) => rows.map((r, i) => {
  const p = Array.from({ length: 12 }, () => [0.05, 0.95, 1]);
  if (r === 'gone') { p[4] = [0, 0, 0]; p[5] = [0, 0, 0]; } else if (r !== 'away') p[5] = [r[0], r[1], 0.9];
  return { t: i * 0.125, p };
});

test('buildMoves: a hand out of sight for seconds has not let go: the stay goes on and is not taken again', () => {
  const rows = [...Array(4).fill(onHold(2)), ...Array(16).fill('gone'), ...Array(4).fill(onHold(2))];
  const { moves, contacts } = buildMoves(bothWrists(rows), holds, { aspect: 1 });
  assert.deepEqual(moves.map((m) => m.holdId), [2]);
  assert.equal(contacts.length, 1, 'one stay, not two');
});

test('buildMoves: both hands seen away from the hold for a while end the stay where it was last seen', () => {
  const rows = [...Array(4).fill(onHold(2)), ...Array(12).fill('away'), ...Array(4).fill(onHold(3))];
  const { moves, contacts } = buildMoves(bothWrists(rows), holds, { aspect: 1 });
  assert.deepEqual(moves.map((m) => m.holdId), [2, 3]);
  assert.ok(contacts[0].end <= 0.5 + 1e-9, `the stay on hold 2 ended at ${contacts[0].end}`);
});

test('dropGlitches: a wrist that jumps away for a frame or two and is back where it was was misread', () => {
  const rows = [...Array(6).fill(onHold(1)), ...Array(2).fill(onHold(3)), ...Array(6).fill(onHold(1))];
  const { moves } = buildMoves(bothWrists(rows), holds, { aspect: 1 });
  assert.deepEqual(moves.map((m) => m.holdId), [1], 'no move to hold 3');
  const kept = dropGlitches(bothWrists(rows), 1);
  assert.equal(kept[6].p[5][2], 0, 'the misread frames are set to not seen');
  assert.equal(kept[5].p[5][2], 0.9, 'the ones around it are kept');
});

test('dropGlitches: a wrist that jumps and stays there is a real move', () => {
  const rows = [...Array(6).fill(onHold(1)), ...Array(6).fill(onHold(3))];
  assert.deepEqual(buildMoves(bothWrists(rows), holds, { aspect: 1 }).moves.map((m) => m.holdId), [1, 3]);
  const short = [...Array(6).fill(onHold(1)), ...Array(2).fill(onHold(3))]; // a jump that never comes back is not undone
  assert.equal(dropGlitches(bothWrists(short), 1)[6].p[5][2], 0.9);
});
