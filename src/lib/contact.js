/**
 * Contact: is a wrist or an ankle on a hold? A joint counts as touching a hold when it is within
 * the hold's tolerance of its outline (in frame widths; a step down the frame is counted by the
 * frame's shape, so a step up and a step sideways are the same length).
 * The tolerance is per hold: at most 0.08, and no more than half the gap to the nearest other hold
 * (never under 0.02, which is how far a wrist reading wanders). Two holds side by side then have
 * their own zones, and a hand at one is not also a hand at the other.
 */

import { LIMBS, MIN_VISIBILITY } from './posetrack.js';

/** The most a joint may be from a hold's outline, for a hold with nothing near it (frame widths). */
export const CONTACT_TOLERANCE = 0.08;
/** The least: a wrist reading wanders about this much. */
export const MIN_TOLERANCE = 0.02;
/** The share of the gap to the nearest other hold that a hold's zone may take. */
export const NEIGHBOUR_SHARE = 0.5;
/** A joint that was on a hold a moment ago stays on it while within this many tolerances (a wrist reading flickers at the edge of the zone). */
export const STAY_FACTOR = 1.5;

/**
 * Distance from a point to a hold's outline, 0 when the point is inside it.
 * @param {{x: number, y: number}} pt - frame fractions
 * @param {Array<{x: number, y: number}>} outline - frame fractions
 * @param {number} aspect - frame height divided by frame width
 * @returns {number} in frame widths
 */
export function distanceToOutline(pt, outline, aspect) {
  if (!outline || outline.length === 0) return Infinity;
  if (inside(pt, outline)) return 0;
  let best = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    best = Math.min(best, distanceToSegment(pt, a, b, aspect));
  }
  return best;
}

function distanceToSegment(p, a, b, aspect) {
  const ax = a.x;
  const ay = a.y * aspect;
  const bx = b.x;
  const by = b.y * aspect;
  const px = p.x;
  const py = p.y * aspect;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const f = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + f * dx), py - (ay + f * dy));
}

function inside(p, outline) {
  let c = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i];
    const b = outline[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

/** The gap between two outlines: the shortest distance from a corner of one to the edge of the other. */
function gapBetween(a, b, aspect) {
  let best = Infinity;
  for (const p of a) best = Math.min(best, distanceToOutline(p, b, aspect));
  for (const p of b) best = Math.min(best, distanceToOutline(p, a, aspect));
  return best;
}

const tolerancesOf = new WeakMap();

/**
 * How near a joint must be to each hold to touch it.
 * @param {Array<{id: number, outline: Array}>} holds
 * @param {number} aspect
 * @returns {Map<number, number>} hold id -> tolerance in frame widths
 */
export function holdTolerances(holds, aspect) {
  const cached = tolerancesOf.get(holds);
  if (cached && cached.aspect === aspect) return cached.map;
  const map = new Map();
  for (const hold of holds) {
    let gap = Infinity;
    if (hold.outline && hold.outline.length) {
      for (const other of holds) if (other !== hold && other.outline && other.outline.length) gap = Math.min(gap, gapBetween(hold.outline, other.outline, aspect));
    }
    map.set(hold.id, Math.max(MIN_TOLERANCE, Math.min(CONTACT_TOLERANCE, gap * NEIGHBOUR_SHARE)));
  }
  tolerancesOf.set(holds, { aspect, map });
  return map;
}

/**
 * The hold a joint is touching, if any: the nearest hold within its own tolerance.
 * @param {{x: number, y: number}} pt
 * @param {Array<{id: number, outline: Array}>} holds
 * @param {number} aspect
 * @param {number} [tolerance] - one tolerance for every hold; left out, each hold has its own (holdTolerances)
 * @param {number} [stuckTo] - the hold this joint was on a moment ago: it keeps it within STAY_FACTOR tolerances unless another hold is nearer and inside its own zone
 * @returns {{holdId: number, distance: number} | null}
 */
export function detectContact(pt, holds, aspect, tolerance, stuckTo) {
  const own = tolerance === undefined ? holdTolerances(holds, aspect) : null;
  const tolOf = (hold) => (own ? own.get(hold.id) : tolerance);
  let best = null;
  let stuck = null;
  for (const hold of holds) {
    const d = distanceToOutline(pt, hold.outline, aspect);
    if (d <= tolOf(hold) && (!best || d < best.distance)) best = { holdId: hold.id, distance: d };
    if (hold.id === stuckTo && d <= tolOf(hold) * STAY_FACTOR) stuck = { holdId: hold.id, distance: d };
  }
  return stuck && (!best || best.holdId === stuck.holdId || best.distance >= stuck.distance) ? stuck : best;
}

/**
 * Every limb that is on a hold in one pose.
 * @param {number[][]} p - 12 joints
 * @param {Array} holds
 * @param {number} aspect
 * @param {Map<string, number>} [stuckTo] - limb -> the hold it was on in the frame before
 * @returns {Array<{limb: string, holdId: number, distance: number}>}
 */
export function limbContacts(p, holds, aspect, stuckTo) {
  const out = [];
  for (const limb of LIMBS) {
    const j = p[limb.joint];
    if (!j || j[2] < MIN_VISIBILITY) continue;
    const c = detectContact({ x: j[0], y: j[1] }, holds, aspect, undefined, stuckTo ? stuckTo.get(limb.key) : undefined);
    if (c) out.push({ limb: limb.key, ...c });
  }
  return out;
}
