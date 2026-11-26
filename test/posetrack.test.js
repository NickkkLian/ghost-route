import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodyJoints, hipCentre, jointsAt, coverage, MIN_COVERAGE, hipPath, smoothPath, BODY_INDEX } from '../src/lib/posetrack.js';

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
