import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceToOutline, detectContact, limbContacts, holdTolerances, CONTACT_TOLERANCE, MIN_TOLERANCE } from '../src/lib/contact.js';

// a square hold from (0.4, 0.4) to (0.5, 0.45), as the app stores it: an outline of frame fractions
const square = { id: 4, outline: [{ x: 0.4, y: 0.4 }, { x: 0.5, y: 0.4 }, { x: 0.5, y: 0.45 }, { x: 0.4, y: 0.45 }], bbox: { x0: 0.4, y0: 0.4, x1: 0.5, y1: 0.45 } };
const other = { id: 5, outline: [{ x: 0.7, y: 0.1 }, { x: 0.8, y: 0.1 }, { x: 0.8, y: 0.15 }, { x: 0.7, y: 0.15 }], bbox: { x0: 0.7, y0: 0.1, x1: 0.8, y1: 0.15 } };
const ASPECT = 1; // keep the arithmetic plain in these cases

test('the tolerance is 0.08', () => {
  assert.equal(CONTACT_TOLERANCE, 0.08);
});

test('distanceToOutline: 0 inside, the gap outside', () => {
  assert.equal(distanceToOutline({ x: 0.45, y: 0.42 }, square.outline, ASPECT), 0);
  assert.ok(Math.abs(distanceToOutline({ x: 0.55, y: 0.42 }, square.outline, ASPECT) - 0.05) < 1e-9);
  assert.ok(Math.abs(distanceToOutline({ x: 0.5 + 0.03, y: 0.45 + 0.04 }, square.outline, ASPECT) - 0.05) < 1e-9);
});

test('distanceToOutline: vertical distance counts by the frame shape', () => {
  // a frame 1.78 times taller than wide: 0.03 of the height is 0.0534 of the width
  const d = distanceToOutline({ x: 0.45, y: 0.45 + 0.03 }, square.outline, 16 / 9);
  assert.ok(Math.abs(d - 0.03 * (16 / 9)) < 1e-9);
});

test('detectContact: a wrist within 0.08 of the outline is a contact', () => {
  const c = detectContact({ x: 0.55, y: 0.42 }, [square, other], ASPECT);
  assert.equal(c.holdId, 4);
  assert.ok(Math.abs(c.distance - 0.05) < 1e-9);
});

test('detectContact: a wrist outside the tolerance is null', () => {
  assert.equal(detectContact({ x: 0.6, y: 0.42 }, [square, other], ASPECT), null);
});

test('detectContact: the nearest of two holds wins', () => {
  const near = { id: 9, outline: [{ x: 0.52, y: 0.4 }, { x: 0.6, y: 0.4 }, { x: 0.6, y: 0.45 }, { x: 0.52, y: 0.45 }] };
  assert.equal(detectContact({ x: 0.515, y: 0.42 }, [square, near], ASPECT).holdId, 9);
});

test('detectContact: no holds, or a hold with no outline, gives null', () => {
  assert.equal(detectContact({ x: 0.45, y: 0.42 }, [], ASPECT), null);
  assert.equal(detectContact({ x: 0.45, y: 0.42 }, [{ id: 1, outline: [] }], ASPECT), null);
});

// 12 joints as [x, y, visibility]; only the wrists and ankles matter here
const pose = (over = {}) => {
  const p = Array.from({ length: 12 }, () => [0.1, 0.9, 1]);
  for (const [k, v] of Object.entries(over)) p[Number(k)] = v;
  return p;
};

test('limbContacts: reports each limb that is on a hold, by name', () => {
  const c = limbContacts(pose({ 5: [0.45, 0.42, 0.9], 10: [0.75, 0.12, 0.8] }), [square, other], ASPECT);
  assert.deepEqual(c.map((x) => [x.limb, x.holdId]), [['rh', 4], ['lf', 5]]);
});

test('limbContacts: a joint that is hard to see is ignored', () => {
  const c = limbContacts(pose({ 5: [0.45, 0.42, 0.2] }), [square], ASPECT);
  assert.deepEqual(c, []);
});

// two holds side by side: a 0.1 square at x 0.4 to 0.5 and another starting `gap` to its right
const pair = (gap) => {
  const box = (id, x0) => ({ id, outline: [{ x: x0, y: 0.4 }, { x: x0 + 0.1, y: 0.4 }, { x: x0 + 0.1, y: 0.5 }, { x: x0, y: 0.5 }] });
  return [box(1, 0.4), box(2, 0.5 + gap)];
};

test('holdTolerances: a hold with nothing near it keeps 0.08; neighbours share the gap between them', () => {
  assert.equal(holdTolerances([square, other], ASPECT).get(4), CONTACT_TOLERANCE);
  const wide = holdTolerances(pair(0.1), ASPECT);
  assert.ok(Math.abs(wide.get(1) - 0.05) < 1e-9 && Math.abs(wide.get(2) - 0.05) < 1e-9);
  const close = holdTolerances(pair(0.03), ASPECT);
  assert.equal(close.get(1), MIN_TOLERANCE, 'half of 0.03 is under the least a wrist reading can be trusted to');
});

test('detectContact: a wrist beside a close neighbour is not a contact at the far side of its hold', () => {
  const holds = pair(0.06); // each hold's zone is 0.03
  assert.equal(detectContact({ x: 0.4 - 0.05, y: 0.45 }, holds, ASPECT), null, '0.05 from hold 1 would have counted at 0.08');
  assert.equal(detectContact({ x: 0.4 - 0.02, y: 0.45 }, holds, ASPECT).holdId, 1);
  assert.equal(detectContact({ x: 0.5 + 0.045, y: 0.45 }, holds, ASPECT).holdId, 2, 'the gap point nearest hold 2 is hold 2');
});

test('detectContact: a joint that was on a hold stays on it a little further out, never onto a hold it was not on', () => {
  const holds = pair(0.06);
  const out = { x: 0.4 - 0.04, y: 0.45 }; // past the zone (0.03), inside one and a half zones (0.045)
  assert.equal(detectContact(out, holds, ASPECT, undefined, undefined), null);
  assert.equal(detectContact(out, holds, ASPECT, undefined, 1).holdId, 1);
  assert.equal(detectContact(out, holds, ASPECT, undefined, 2), null);
});
