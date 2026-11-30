import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeGap, heightAt, timeAtHeight, heightPath, detectStart, finishedResult, climbFinished } from '../src/lib/race.js';
import { resultLine } from '../src/lib/cardtext.js';
import fc from 'fast-check';

// a climber who rises evenly from 0 to 1 in 10 s
const line = (seconds) => Array.from({ length: 11 }, (_, i) => ({ t: (i * seconds) / 10, height: i / 10 }));

test('computeGap: you ahead gives a positive gap', () => {
  // you take 10 s for the climb, the ghost takes 14 s: at 5 s you are at 0.5, the ghost got there at 7 s
  const r = computeGap(line(10), line(14), 5);
  assert.equal(r.leader, 'you');
  assert.ok(Math.abs(r.gap - 2) < 0.01, `gap ${r.gap}`);
});

test('computeGap: ghost ahead gives a negative gap', () => {
  const r = computeGap(line(14), line(10), 7);
  assert.equal(r.leader, 'ghost');
  assert.ok(Math.abs(r.gap + 2) < 0.01, `gap ${r.gap}`);
});

test('computeGap: within 0.15 s is level', () => {
  const r = computeGap(line(10), line(10.2), 5);
  assert.equal(r.leader, 'level');
  assert.ok(Math.abs(r.gap) < 0.15);
});

test('computeGap: a ghost that never got as high leaves you ahead', () => {
  const short = [{ t: 0, height: 0 }, { t: 4, height: 0.3 }];
  const r = computeGap(line(10), short, 6);
  assert.equal(r.leader, 'you');
  assert.equal(r.ghostNeverGotThere, true);
  assert.ok(r.gap > 0);
});

test('computeGap: empty paths do not throw', () => {
  const r = computeGap([], [], 3);
  assert.equal(r.yourHeight, 0);
});

test('heightAt and timeAtHeight interpolate', () => {
  assert.ok(Math.abs(heightAt(line(10), 2.5) - 0.25) < 1e-9);
  assert.equal(heightAt(line(10), -1), 0);
  assert.equal(heightAt(line(10), 99), 1);
  assert.ok(Math.abs(timeAtHeight(line(10), 0.55) - 5.5) < 1e-9);
  assert.equal(timeAtHeight(line(10), 1.5), null);
});

test('heightPath maps y to 0..1, clamps, fills gaps and drops times before the start', () => {
  const samples = [
    { t: -1, y: 0.5 }, { t: 0, y: 0.5 }, { t: 1, y: 0.3 }, { t: 2, y: null }, { t: 3, y: 0.1 }, { t: 4, y: 0.0 },
  ];
  const p = heightPath(samples, 0.5, 0.1, 0.01);
  assert.equal(p[0].t, 0);
  assert.equal(p[0].height, 0);
  assert.ok(Math.abs(p[1].height - 0.5) < 1e-9);
  assert.ok(Math.abs(p[2].height - 0.5) < 1e-9, 'a missing sample carries the last one');
  assert.equal(p[3].height, 1);
  assert.equal(p[4].height, 1, 'above the highest point is clamped to 1');
});

test('detectStart finds the first time the highest point leaves where it started', () => {
  const samples = [];
  for (let i = 0; i < 40; i++) samples.push({ t: i * 0.2, y: i * 0.2 < 3 ? 0.4 : 0.4 - (i * 0.2 - 3) * 0.05 });
  const start = detectStart(samples);
  assert.ok(start >= 2.8 && start <= 3.4, `start ${start}`);
});

test('detectStart gives 0 when nothing moves or there is too little data', () => {
  assert.equal(detectStart(Array.from({ length: 20 }, (_, i) => ({ t: i * 0.2, y: 0.4 }))), 0);
  assert.equal(detectStart([]), 0);
});

test('computeGap: the gap does not grow while you wait at the top', () => {
  // you reach the top at 10 s, the ghost at 14 s; at 12 s and at 30 s you are still 4 s ahead
  const mine = [...line(10), { t: 40, height: 1 }];
  assert.ok(Math.abs(computeGap(mine, line(14), 12).gap - 4) < 0.01);
  assert.ok(Math.abs(computeGap(mine, line(14), 30).gap - 4) < 0.01);
});

// you rise evenly to the top in 10 s, then sag to 0.9 by 12 s, where your clip ends;
// the ghost rises evenly to the top in 9 s
const sagging = [...line(10), { t: 11, height: 0.95 }, { t: 12, height: 0.9 }];

test('finishedResult: the race is decided at your high point', () => {
  const r = finishedResult(sagging, line(9));
  assert.ok(near(r.yourTime, 9.8) && near(r.ghostTime, 8.82));
  assert.ok(near(r.gap, -0.98));
  assert.equal(r.leader, 'ghost');
  assert.equal(r.ghostReached, true);
});

test('finishedResult: a ghost that never got that high leaves you ahead; no climb gives null', () => {
  const r = finishedResult(line(10), line(10).slice(0, 6));
  assert.equal(r.ghostReached, false);
  assert.equal(r.ghostTime, null);
  assert.equal(r.leader, 'you');
  assert.equal(finishedResult([], line(9)), null);
});

test('climbFinished: true from 0.2 s before your clip ends, false before and for no climb', () => {
  assert.equal(climbFinished(sagging, 11.9), true);
  assert.equal(climbFinished(sagging, 11.7), false);
  assert.equal(climbFinished([], 5), false);
});

test('R-P1-4.5 regression: at the end of the climb the chip gap is the card gap, not the gap where you sag at the end', () => {
  // the demo race ended on "1.3 s behind" in the chip while the card said "My ghost is still 1.1 s ahead"
  const live = computeGap(sagging, line(9), 12);
  const card = finishedResult(sagging, line(9));
  assert.ok(near(live.gap, -0.98), `live gap at the end was ${live.gap}`);
  assert.equal(live.leader, 'ghost');
  assert.equal(resultLine({ ...card, colour: 'yellow', hasGhost: true }), `My ghost is still ${Math.abs(live.gap).toFixed(1)} s ahead`);
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 150, seed: 7103 };
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
/** A height path: times rising from t0 in steps of 0.05..1 s, heights 0..1. */
const pathArb = fc
  .record({
    t0: fc.double({ min: 0, max: 2, noNaN: true }),
    steps: fc.array(fc.record({ dt: fc.double({ min: 0.05, max: 1, noNaN: true }), height: fc.double({ min: 0, max: 1, noNaN: true }) }), { minLength: 1, maxLength: 40 }),
    h0: fc.double({ min: 0, max: 1, noNaN: true }),
  })
  .map(({ t0, steps, h0 }) => {
    const path = [{ t: t0, height: h0 }];
    for (const s of steps) path.push({ t: path[path.length - 1].t + s.dt, height: s.height });
    return path;
  });
const end = (path) => path[path.length - 1].t;

test('R-P0-6.3 property: heightAt stays between the lowest and highest point and meets every sample', () => {
  fc.assert(fc.property(pathArb, fc.double({ min: -5, max: 60, noNaN: true }), (path, t) => {
    const hs = path.map((p) => p.height);
    const h = heightAt(path, t);
    assert.ok(h >= Math.min(...hs) - 1e-12 && h <= Math.max(...hs) + 1e-12, `height ${h} at ${t}`);
    for (const p of path) assert.ok(near(heightAt(path, p.t), p.height, 1e-9), `sample at ${p.t}`);
  }), RUNS);
});

test('R-P0-6.3 property: timeAtHeight gives the first moment the climb gets that high', () => {
  fc.assert(fc.property(pathArb, fc.double({ min: 0, max: 1, noNaN: true }), (path, target) => {
    const r = timeAtHeight(path, target);
    const max = Math.max(...path.map((p) => p.height));
    if (max < target) return assert.equal(r, null);
    assert.ok(r !== null && r >= path[0].t && r <= end(path), `time ${r}`);
    assert.ok(heightAt(path, r) >= target - 1e-9, `height ${heightAt(path, r)} at ${r} is under ${target}`);
    for (const p of path) if (p.t < r - 1e-9) assert.ok(p.height < target, `the sample at ${p.t} already reached ${target}`);
  }), RUNS);
});

test('R-P0-6.3 property: racing an exact copy of your own climb is level', () => {
  fc.assert(fc.property(pathArb, fc.double({ min: 0, max: 1, noNaN: true }), (path, share) => {
    const r = computeGap(path, path.map((p) => ({ ...p })), path[0].t + share * (end(path) - path[0].t));
    assert.ok(near(r.gap, 0), `gap ${r.gap}`);
    assert.equal(r.leader, 'level');
    assert.equal(r.yourHeight, r.ghostHeight);
  }), RUNS);
});

test('R-P0-6.3 property: a ghost that does the same climb d seconds later is d seconds behind', () => {
  fc.assert(fc.property(pathArb, fc.double({ min: -5, max: 5, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (path, d, share) => {
    const ghost = path.map((p) => ({ t: p.t + d, height: p.height }));
    const r = computeGap(path, ghost, path[0].t + share * (end(path) - path[0].t));
    assert.ok(near(r.gap, d), `gap ${r.gap}, want ${d}`);
  }), RUNS);
});

test('R-P0-6.2 property: the leader is level within 0.15 s, otherwise whoever the sign of the gap says', () => {
  fc.assert(fc.property(pathArb, pathArb, fc.double({ min: 0, max: 60, noNaN: true }), (mine, ghost, t) => {
    const r = computeGap(mine, ghost, t);
    assert.ok(Number.isFinite(r.gap));
    const want = Math.abs(r.gap) < 0.15 ? 'level' : r.gap > 0 ? 'you' : 'ghost';
    assert.equal(r.leader, want);
    if (r.ghostNeverGotThere) assert.equal(r.leader, 'you');
  }), RUNS);
});

test('R-P1-3.6 property: heightPath keeps heights in 0..1, times in order and only times from the start on', () => {
  const sampleArb = fc.array(fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: null, freq: 4 }), { minLength: 0, maxLength: 60 });
  fc.assert(fc.property(sampleArb, fc.double({ min: -2, max: 0, noNaN: true }), fc.double({ min: 0.5, max: 1, noNaN: true }), fc.double({ min: 0, max: 0.5, noNaN: true }), fc.double({ min: 0.01, max: 1, noNaN: true }), (ys, t0, low, high, smooth) => {
    const samples = ys.map((y, i) => ({ t: t0 + i * 0.125, y }));
    const out = heightPath(samples, low, high, smooth);
    assert.equal(out.length, samples.filter((s) => s.t >= 0).length);
    out.forEach((p, i) => {
      assert.ok(p.t >= 0);
      assert.ok(p.height >= 0 && p.height <= 1, `height ${p.height}`);
      if (i > 0) assert.ok(p.t > out[i - 1].t);
    });
  }), RUNS);
});

test('R-P0-4.3 property: detectStart gives a time inside the clip, on a tenth of a second', () => {
  const sampleArb = fc.array(fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: null, freq: 5 }), { maxLength: 80 });
  fc.assert(fc.property(sampleArb, (ys) => {
    const samples = ys.map((y, i) => ({ t: i * 0.125, y }));
    const s = detectStart(samples);
    assert.ok(s >= 0 && s <= Math.max(0, (samples.length - 1) * 0.125), `start ${s}`);
    assert.ok(near(s * 10, Math.round(s * 10), 1e-9), `start ${s} is not on a tenth`);
  }), RUNS);
});

test('R-P1-4.5 property: once your climb is finished, the live gap and the card sentence carry the same number and direction', () => {
  fc.assert(fc.property(pathArb, pathArb, fc.double({ min: 0, max: 0.2, noNaN: true }), (mine, ghost, early) => {
    const t = end(mine) - early;
    const live = computeGap(mine, ghost, t);
    const card = finishedResult(mine, ghost);
    assert.ok(near(live.gap, card.gap), `live ${live.gap}, card ${card.gap}`);
    assert.equal(live.leader, card.leader);
    const sentence = resultLine({ ...card, colour: 'yellow', hasGhost: true });
    const n = Math.abs(card.gap).toFixed(1);
    if (!card.ghostReached) assert.equal(live.leader, 'you');
    else if (card.leader === 'you') assert.equal(sentence, `Beat my ghost by ${n} s`);
    else if (card.leader === 'ghost') assert.equal(sentence, `My ghost is still ${n} s ahead`);
    else assert.equal(sentence, 'Level with my ghost');
  }), RUNS);
});
