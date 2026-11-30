import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodyJoints, hipCentre, jointsAt, coverage, MIN_COVERAGE, hipPath, smoothPath, centroidPath, BODY_INDEX } from '../src/lib/posetrack.js';
import fc from 'fast-check';

const joint = (x, y, v = 1) => [x, y, v];
const pose = (hipL, hipR) => {
  const p = Array.from({ length: 12 }, () => joint(0, 0));
  p[6] = hipL;
  p[7] = hipR;
  return p;
};

test('bodyJoints keeps only the 12 body points and maps them to the frame', () => {
  const landmarks = Array.from({ length: 33 }, (_, i) => ({ x: i / 100, y: 0.5, visibility: 0.9 }));
  const p = bodyJoints(landmarks, (x, y) => [x * 2, y]);
  assert.equal(p.length, 12);
  assert.deepEqual(BODY_INDEX.slice(0, 2), [11, 12]);
  assert.equal(p[0][0], 0.22); // landmark 11, doubled
  assert.equal(p[0][2], 0.9);
});

test('bodyJoints never keeps the face (landmarks 0 to 10)', () => {
  assert.ok(BODY_INDEX.every((i) => i >= 11));
});

test('hipCentre averages the hips that are seen', () => {
  const c = hipCentre(pose(joint(0.4, 0.5), joint(0.6, 0.7)));
  assert.ok(Math.abs(c.x - 0.5) < 1e-9 && Math.abs(c.y - 0.6) < 1e-9);
  const one = hipCentre(pose(joint(0.4, 0.5, 0.2), joint(0.6, 0.7)));
  assert.equal(one.x, 0.6);
  assert.equal(hipCentre(pose(joint(0.4, 0.5, 0.1), joint(0.6, 0.7, 0.1))), null);
});

test('jointsAt blends between frames', () => {
  const a = { t: 0, p: pose(joint(0, 0), joint(0, 0)) };
  const b = { t: 0.4, p: pose(joint(1, 1), joint(1, 1)) };
  const p = jointsAt([a, b], 0.1);
  assert.ok(Math.abs(p[6][0] - 0.25) < 1e-9);
});

test('jointsAt gives null when the nearest frame is too far away, and for an empty track', () => {
  const a = { t: 0, p: pose(joint(0, 0), joint(0, 0)) };
  assert.equal(jointsAt([a], 5), null);
  assert.equal(jointsAt([], 0), null);
  assert.equal(jointsAt(null, 0), null);
});

test('jointsAt across a long gap takes the nearer frame instead of drawing a smear', () => {
  const a = { t: 0, p: pose(joint(0, 0), joint(0, 0)) };
  const b = { t: 3, p: pose(joint(1, 1), joint(1, 1)) };
  assert.equal(jointsAt([a, b], 0.5)[6][0], 0);
  assert.equal(jointsAt([a, b], 2.5)[6][0], 1);
});

test('coverage and the 70% rule', () => {
  assert.equal(coverage(7, 10), 0.7);
  assert.equal(coverage(0, 0), 0);
  assert.equal(MIN_COVERAGE, 0.7);
});

test('hipPath and smoothPath: the trail is smoothed with 0.35 new + 0.65 old', () => {
  const track = [{ t: 0, p: pose(joint(0, 0), joint(0, 0)) }, { t: 1, p: pose(joint(1, 1), joint(1, 1)) }];
  const path = hipPath(track);
  assert.equal(path.length, 2);
  const s = smoothPath(path);
  assert.equal(s[0].x, 0);
  assert.ok(Math.abs(s[1].x - 0.35) < 1e-9);
});

// ---- property tests (fast-check, fixed seed so every run checks the same cases) ----

const RUNS = { numRuns: 150, seed: 7108 };
const frac = fc.double({ min: 0, max: 1, noNaN: true });
const jointArb = fc.tuple(frac, frac, frac).map(([x, y, v]) => [x, y, v]);
const poseArb = fc.array(jointArb, { minLength: 12, maxLength: 12 });
const trackArb = fc
  .array(fc.record({ dt: fc.double({ min: 0.01, max: 1, noNaN: true }), p: poseArb }), { minLength: 1, maxLength: 20 })
  .map((list) => {
    let t = 0;
    return list.map((f) => ({ t: (t += f.dt), p: f.p }));
  });

test('R-P1-1.2 property: bodyJoints keeps 12 joints rounded to four places and never reads a face point', () => {
  const lmArb = fc.array(fc.record({ x: frac, y: frac, visibility: frac }), { minLength: 33, maxLength: 33 });
  fc.assert(fc.property(lmArb, (lms) => {
    const face = lms.map((l, i) => (i <= 10 ? { get x() { throw new Error('face read'); }, y: 0, visibility: 0 } : l));
    const out = bodyJoints(face, (x, y) => [x, y]);
    assert.equal(out.length, 12);
    out.forEach((j, k) => {
      const l = lms[BODY_INDEX[k]];
      assert.ok(Math.abs(j[0] - l.x) <= 5e-5 && Math.abs(j[1] - l.y) <= 5e-5);
      for (const v of j) assert.equal(Math.round(v * 10000) / 10000, v);
    });
  }), RUNS);
});

test('R-P1-1.5 property: at a frame time jointsAt gives that frame, and a joint is seen exactly when that frame saw it', () => {
  fc.assert(fc.property(trackArb, fc.nat(), (track, pick) => {
    const f = track[pick % track.length];
    const p = jointsAt(track, f.t);
    p.forEach((j, k) => {
      assert.equal(j[0], f.p[k][0]);
      assert.equal(j[1], f.p[k][1]);
      assert.equal(j[2] >= 0.5, f.p[k][2] >= 0.5);
    });
  }), RUNS);
});

test('R-P1-1.5 property: a blended joint lies between the two frames around it', () => {
  fc.assert(fc.property(trackArb, frac, (track, share) => {
    fc.pre(track.length > 1);
    const t = track[0].t + share * (track[track.length - 1].t - track[0].t);
    const p = jointsAt(track, t);
    let lo = 0;
    while (lo < track.length - 2 && track[lo + 1].t <= t) lo++;
    const a = track[lo].p;
    const b = track[lo + 1].p;
    p.forEach((j, k) => {
      for (const c of [0, 1]) assert.ok(j[c] >= Math.min(a[k][c], b[k][c]) - 1e-12 && j[c] <= Math.max(a[k][c], b[k][c]) + 1e-12);
    });
  }), RUNS);
});

test('R-P1-1.6 property: the hip trail is one point per frame with a hip seen, and smoothing keeps it inside the path', () => {
  fc.assert(fc.property(trackArb, (track) => {
    const path = hipPath(track);
    assert.equal(path.length, track.filter((f) => f.p[6][2] >= 0.5 || f.p[7][2] >= 0.5).length);
    for (const pt of path) assert.equal(hipCentre(track.find((f) => f.t === pt.t).p).x, pt.x);
    const smooth = smoothPath(path);
    assert.equal(smooth.length, path.length);
    if (path.length === 0) return;
    const xs = path.map((q) => q.x);
    const ys = path.map((q) => q.y);
    smooth.forEach((q, i) => {
      assert.equal(q.t, path[i].t);
      assert.ok(q.x >= Math.min(...xs) - 1e-12 && q.x <= Math.max(...xs) + 1e-12);
      assert.ok(q.y >= Math.min(...ys) - 1e-12 && q.y <= Math.max(...ys) + 1e-12);
    });
  }), RUNS);
});

test('R-P1-1.8 property: coverage is a share between 0 and 1', () => {
  fc.assert(fc.property(fc.nat(10000), fc.nat(10000), (a, b) => {
    const found = Math.min(a, b);
    const tried = Math.max(a, b);
    const c = coverage(found, tried);
    assert.ok(c >= 0 && c <= 1);
  }), RUNS);
});

test('R-P1-1.8 property: the silhouette path keeps every sample with a centre, in order, and drops the rest', () => {
  const sArb = fc.array(fc.option(fc.record({ cx: frac, cy: frac }), { nil: null }), { maxLength: 40 });
  fc.assert(fc.property(sArb, (list) => {
    const samples = list.map((s, i) => ({ t: i * 0.125, cx: s ? s.cx : null, cy: s ? s.cy : null }));
    const path = centroidPath(samples);
    assert.deepEqual(path, samples.filter((s) => s.cx !== null).map((s) => ({ t: s.t, x: s.cx, y: s.cy })));
  }), RUNS);
});
