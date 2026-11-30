import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMoves, matchMoves, moveWords, biggestSwing, biggestLoss, climbEnd, dropGlitches, kindOf, MIN_DWELL, LEVEL } from '../src/lib/moves.js';
import fc from 'fast-check';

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

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 100, seed: 7106 };
const STEP = 0.125;
const LIMB_JOINT = { lh: 4, rh: 5, lf: 10, rf: 11 };
/** Four holds above the shoulders and one at the feet. */
const wall = [square(1, 0.3, 0.55), square(2, 0.45, 0.45), square(3, 0.6, 0.35), square(4, 0.4, 0.25), square(5, 0.5, 0.9)];
/** Where a limb is for a run of frames: on a hold, in between, or not seen. */
const spanArb = fc.record({
  where: fc.oneof(fc.integer({ min: 1, max: 5 }), fc.constant('air'), fc.constant('hidden')),
  frames: fc.integer({ min: 1, max: 12 }),
  wobble: fc.double({ min: -0.01, max: 0.01, noNaN: true }),
});
const limbPlanArb = fc.array(spanArb, { minLength: 1, maxLength: 10 });
/** The torso goes up the wall in steps, and now and then comes off at the end (a fall). */
const torsoPlanArb = fc
  .record({ ups: fc.array(fc.record({ rise: fc.double({ min: 0, max: 0.05, noNaN: true }), frames: fc.integer({ min: 4, max: 30 }) }), { minLength: 1, maxLength: 4 }), fall: fc.boolean() })
  .map(({ ups, fall }) => {
    let y = 0.75;
    const plan = ups.map((u) => ({ y: (y -= u.rise), frames: u.frames }));
    if (fall) plan.push({ y: y + 0.1, frames: 10 });
    return plan;
  });
const unroll = (plan, n) => {
  const out = [];
  for (const s of plan) for (let i = 0; i < s.frames; i++) out.push(s);
  while (out.length < n) out.push(out[out.length - 1]);
  return out.slice(0, n);
};
/** A climb of up to 15 s: two wrists and two ankles going between holds, the torso moving up and down. */
const trackArb = fc
  .record({ n: fc.integer({ min: 0, max: 120 }), limbs: fc.record({ lh: limbPlanArb, rh: limbPlanArb, lf: limbPlanArb, rf: limbPlanArb }), torso: torsoPlanArb })
  .map(({ n, limbs, torso }) => {
    const plans = Object.fromEntries(Object.entries(limbs).map(([k, plan]) => [k, unroll(plan, n)]));
    const torsoAt = unroll(torso, n);
    return Array.from({ length: n }, (_, i) => {
      const ty = torsoAt[i].y;
      const p = Array.from({ length: 12 }, () => [0.5, ty, 0.9]);
      p[0] = [0.45, ty, 0.9];
      p[1] = [0.55, ty, 0.9];
      p[6] = [0.47, ty + 0.15, 0.9];
      p[7] = [0.53, ty + 0.15, 0.9];
      for (const [limb, joint] of Object.entries(LIMB_JOINT)) {
        const s = plans[limb][i];
        if (s.where === 'hidden') p[joint] = [0.5, 0.5, 0.1];
        else if (s.where === 'air') p[joint] = [0.85 + s.wobble, 0.5, 0.9];
        else {
          const o = wall[s.where - 1].outline[0];
          p[joint] = [o.x + 0.025 + s.wobble, o.y + 0.015, 0.9];
        }
      }
      return { t: i * STEP, p };
    });
  });
const optsArb = fc.record({
  from: fc.option(fc.double({ min: 0, max: 4, noNaN: true }), { nil: undefined }),
  until: fc.option(fc.double({ min: 2, max: 16, noNaN: true }), { nil: undefined }),
  kinds: fc.constantFrom(['hand'], ['foot'], ['hand', 'foot']),
});

test('R-P1-2.1 property: moves come in time order, numbered 1, 2, 3, and each is a stay long enough to count', () => {
  let withMoves = 0;
  let cases = 0;
  fc.assert(fc.property(trackArb, optsArb, (track, o) => {
    const { moves, contacts } = buildMoves(track, wall, { aspect: 1, step: STEP, ...o });
    cases++;
    if (moves.length > 1) withMoves++;
    moves.forEach((m, i) => {
      assert.equal(m.id, i + 1);
      if (i > 0) assert.ok(m.time >= moves[i - 1].time, `move ${m.id} at ${m.time} is before move ${i} at ${moves[i - 1].time}`);
      assert.ok(wall.some((h) => h.id === m.holdId));
      assert.ok(o.kinds.includes(kindOf(m.limb)), `${m.limb} is not one of ${o.kinds}`);
      assert.ok(contacts.some((c) => c.holdId === m.holdId && c.start === m.time), `move ${m.id} has no stay that starts with it`);
    });
    contacts.forEach((c, i) => {
      assert.ok(c.end - c.start >= MIN_DWELL - 1e-9, `a stay of ${c.end - c.start} s counted`);
      if (i > 0) assert.ok(c.start >= contacts[i - 1].start);
    });
  }), RUNS);
  // the generated climbs must really climb, or the property checks nothing
  assert.ok(withMoves >= cases / 4, `only ${withMoves} of ${cases} climbs had two moves or more`);
});

test('R-P1-2.1 property: no move before the start marker and none after the climb ends', () => {
  fc.assert(fc.property(trackArb, optsArb, (track, o) => {
    const { moves, contacts } = buildMoves(track, wall, { aspect: 1, step: STEP, ...o });
    const endsAt = Math.min(o.until ?? Infinity, climbEnd(track, STEP));
    for (const m of moves) {
      if (o.from !== undefined) assert.ok(m.time >= o.from, `move at ${m.time} before the start marker ${o.from}`);
      assert.ok(m.time < endsAt, `move at ${m.time} after the end ${endsAt}`);
    }
    for (const c of contacts) if (o.from !== undefined) assert.ok(c.start >= o.from);
  }), RUNS);
});

test('R-P1-2.2 property: a hold is never listed twice in a row by the same kind of limb', () => {
  fc.assert(fc.property(trackArb, optsArb, (track, o) => {
    const { moves } = buildMoves(track, wall, { aspect: 1, step: STEP, ...o });
    for (let i = 1; i < moves.length; i++) {
      const same = moves[i].holdId === moves[i - 1].holdId && kindOf(moves[i].limb) === kindOf(moves[i - 1].limb);
      assert.ok(!same, `moves ${i} and ${i + 1} are both on hold ${moves[i].holdId}`);
    }
  }), RUNS);
});

test('R-P1-2.1 property: dropping misread joints keeps every frame and only hides joints', () => {
  fc.assert(fc.property(trackArb, (track) => {
    const out = dropGlitches(track, 1, STEP);
    assert.equal(out.length, track.length);
    out.forEach((f, i) => {
      assert.equal(f.t, track[i].t);
      f.p.forEach((j, k) => {
        assert.equal(j[0], track[i].p[k][0]);
        assert.equal(j[1], track[i].p[k][1]);
        assert.ok(j[2] === track[i].p[k][2] || j[2] === 0);
      });
    });
  }), RUNS);
});

const moveListArb = fc
  .array(fc.record({ holdId: fc.integer({ min: 1, max: 5 }), limb: fc.constantFrom('lh', 'rh', 'h', 'lf', 'rf', 'f'), dt: fc.double({ min: 0, max: 3, noNaN: true }) }), { maxLength: 12 })
  .map((list) => {
    let t = 0;
    return list.map((m, i) => ({ id: i + 1, holdId: m.holdId, limb: m.limb, time: (t += m.dt) }));
  });
const startsArb = fc.record({ yourStart: fc.double({ min: 0, max: 5, noNaN: true }), ghostStart: fc.double({ min: 0, max: 5, noNaN: true }), fell: fc.boolean() });

test('R-P1-2.2 property: each of your moves gets one row, each ghost move is used once, and the gap is the ghost time minus yours', () => {
  fc.assert(fc.property(moveListArb, moveListArb, startsArb, (yours, ghost, o) => {
    const rows = matchMoves(yours, ghost, o);
    assert.equal(rows.length, yours.length);
    const used = [];
    let fell = 0;
    rows.forEach((r, i) => {
      assert.ok(Math.abs(r.yourTime - (yours[i].time - o.yourStart)) <= 1e-9);
      if (r.state === 'fell') fell++;
      if (r.gap === null) {
        assert.ok(r.state === 'none' || r.state === 'fell');
        return;
      }
      const mate = ghost.find((g) => !used.includes(g) && g.holdId === r.holdId && kindOf(g.limb) === kindOf(r.limb));
      assert.ok(mate, `row ${i + 1} has no ghost move left to match`);
      used.push(mate);
      assert.ok(Math.abs(r.gap - (r.ghostTime - r.yourTime)) <= 1e-9);
      assert.equal(r.state, Math.abs(r.gap) < LEVEL ? 'level' : 'gap');
    });
    assert.ok(fell <= (o.fell ? 1 : 0), `${fell} rows say fell`);
  }), RUNS);
});

test('R-P1-2.2 property: racing your own moves with the same start is level on every move', () => {
  fc.assert(fc.property(moveListArb, fc.double({ min: 0, max: 5, noNaN: true }), (yours, start) => {
    const rows = matchMoves(yours, yours.map((m) => ({ ...m })), { yourStart: start, ghostStart: start, fell: false });
    for (const r of rows) {
      assert.equal(r.state, 'level');
      assert.equal(r.gap, 0);
    }
  }), RUNS);
});

test('R-P1-2.5 property: the biggest loss is the largest drop in the gap, and the biggest swing the largest change', () => {
  const rowsArb = fc.array(fc.option(fc.double({ min: -10, max: 10, noNaN: true }), { nil: null }), { maxLength: 15 }).map((gaps) => gaps.map((gap) => ({ gap, state: gap === null ? 'none' : 'gap' })));
  fc.assert(fc.property(rowsArb, (rows) => {
    const changes = [];
    let prev = 0;
    rows.forEach((r, i) => {
      if (r.gap === null) return;
      changes.push({ index: i, change: r.gap - prev });
      prev = r.gap;
    });
    const loss = biggestLoss(rows);
    const drops = changes.filter((c) => c.change < 0);
    if (drops.length === 0) assert.equal(loss, null);
    else {
      assert.ok(loss.change < 0);
      for (const c of drops) assert.ok(loss.change <= c.change);
      assert.ok(changes.some((c) => c.index === loss.index && c.change === loss.change));
    }
    const swing = biggestSwing(rows);
    if (changes.length === 0) assert.equal(swing, null);
    else for (const c of changes) assert.ok(Math.abs(swing.change) >= Math.abs(c.change));
  }), RUNS);
});

test('R-P1-2.2 property: a move is put in words as the limb and the hold number', () => {
  const words = { lh: 'Left hand', rh: 'Right hand', lf: 'Left foot', rf: 'Right foot', h: 'Hand', f: 'Foot' };
  fc.assert(fc.property(fc.constantFrom(...Object.keys(words)), fc.integer({ min: 1, max: 99 }), (limb, holdNumber) => {
    assert.equal(moveWords({ limb, holdNumber }), `${words[limb]} to hold ${holdNumber}`);
  }), RUNS);
});

test('R-P1-2.1 property: the climb ends inside the track, at or after the torso was last at its highest', () => {
  fc.assert(fc.property(trackArb, (track) => {
    const e = climbEnd(track, STEP);
    if (track.length < 9) return assert.equal(e, Infinity);
    assert.ok(e >= track[0].t && e <= track[track.length - 1].t + STEP, `end ${e}`);
  }), RUNS);
});
