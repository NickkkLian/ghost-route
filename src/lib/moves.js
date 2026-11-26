/**
 * The move list: which limb reached which hold and when, and how each move compares with the
 * earlier attempt.
 */

import { limbContacts, holdTolerances, distanceToOutline, STAY_FACTOR } from './contact.js';
import { LIMBS, J, MIN_VISIBILITY } from './posetrack.js';

/** A hold must be held this long to count (seconds): a hand passing by is not a move. */
export const MIN_DWELL = 0.375;
/** A stay ends once the limbs have been seen away from the hold in this many frames (one stray reading does not end it). */
export const AWAY_FRAMES = 6;
/**
 * A stay goes on while the limbs are out of sight or in between holds (the pose reader loses a
 * wrist for seconds at a time and wanders between two holds side by side); it ends only when every
 * limb of its kind is seen away from the hold, or after this long without a sighting on it (seconds).
 */
export const MAX_UNSEEN = 4;
/** A gap this small counts as level (seconds). */
export const LEVEL = 0.15;

/** A hand held this far below the shoulders is not reaching a hold (crouching, coming down). Frame heights. */
export const HAND_BELOW_SHOULDER = 0.09;
/** The climb is over once the torso has dropped this far below its highest point and stays down (frame heights). */
export const DESCENT = 0.02;
/** A hand counts as left or right only when this share of the frames on the hold agree. */
export const SIDE_AGREE = 0.8;

/** @param {string} limb 'lh' | 'rh' | 'h' | 'lf' | 'rf' | 'f' @returns {'hand' | 'foot'} */
export const kindOf = (limb) => (limb === 'lh' || limb === 'rh' || limb === 'h' ? 'hand' : 'foot');

const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

/** Height of the middle of the torso in one frame (frame fractions, 0 at the top), or null when not seen. */
function torsoY(p) {
  const ys = [J.LSH, J.RSH, J.LHIP, J.RHIP].filter((i) => p[i] && p[i][2] >= MIN_VISIBILITY).map((i) => p[i][1]);
  return ys.length >= 2 ? ys.reduce((s, v) => s + v, 0) / ys.length : null;
}

/**
 * When the climb ends: the last moment the torso is within DESCENT of its highest point. After a
 * fall, or when the climber crouches and climbs down, nothing counts as a move.
 * The torso height is smoothed with a median over nine frames, because single frames jump.
 * @param {Array<{t: number, p: number[][]}>} track
 * @param {number} [step] seconds between frames
 * @returns {number} seconds on the clip's clock (Infinity when there is nothing to judge from)
 */
export function climbEnd(track, step = 0.125) {
  const ys = track.map((f) => torsoY(f.p));
  const seen = ys.map((y, i) => ({ t: track[i].t, y })).filter((f) => f.y !== null);
  if (seen.length < 9) return Infinity;
  const smooth = seen.map((_, i) => median(seen.slice(Math.max(0, i - 4), i + 5).map((f) => f.y)));
  const peak = Math.min(...smooth);
  let end = seen[0].t;
  smooth.forEach((y, i) => {
    if (y <= peak + DESCENT) end = seen[i].t + step;
  });
  return end;
}

/** A wrist or ankle reading that lands this far (frame widths) from the one before is a jump to look at. */
export const GLITCH_JUMP = 0.15;
/** A jump that is back within this distance of where the joint was, within GLITCH_SECONDS, and lasted less than MIN_DWELL, was a misreading. */
export const GLITCH_RETURN = 0.08;
export const GLITCH_SECONDS = 1.25;

/**
 * The pose reader now and then reads a wrist or an ankle at the wrong body part (a foot taken for a
 * hand) for a frame or two, and then finds it again where it was. Those readings are set to "not
 * seen"; a joint that jumps and stays there is a real move and is kept.
 * @param {Array<{t: number, p: number[][]}>} track
 * @param {number} aspect - frame height / width
 * @param {number} [step] seconds between frames
 * @returns {Array<{t: number, p: number[][]}>} a copy; the joints that were misread have visibility 0
 */
export function dropGlitches(track, aspect, step = 0.125) {
  const bad = track.map(() => new Set());
  const dist = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * aspect);
  for (const limb of LIMBS) {
    const seen = [];
    track.forEach((f, i) => { if (f.p[limb.joint] && f.p[limb.joint][2] >= MIN_VISIBILITY) seen.push(i); });
    for (let k = 1; k < seen.length; k++) {
      const before = track[seen[k - 1]].p[limb.joint];
      if (dist(track[seen[k]].p[limb.joint], before) <= GLITCH_JUMP) continue;
      // the readings that stay away from `before`, up to the one that is back
      let m = k;
      while (m < seen.length && dist(track[seen[m]].p[limb.joint], before) > GLITCH_RETURN) m++;
      const lasted = track[seen[m - 1]].t - track[seen[k]].t + step;
      if (m < seen.length && lasted < MIN_DWELL - 1e-9 && track[seen[m]].t - track[seen[k - 1]].t <= GLITCH_SECONDS) for (let q = k; q < m; q++) bad[seen[q]].add(limb.joint);
    }
  }
  return track.map((f, i) => (bad[i].size === 0 ? f : { ...f, p: f.p.map((j, idx) => (bad[i].has(idx) ? [j[0], j[1], 0] : j)) }));
}

/** The side a hand is on, when the frames agree: 'lh', 'rh', or 'h' (a hand, side unknown). */
function sideOf(votes, kind) {
  if (kind === 'foot') return pick(votes, 'f', 'lf', 'rf');
  return pick(votes, 'h', 'lh', 'rh');
}
function pick(votes, none, left, right) {
  const l = votes.get(left) || 0;
  const r = votes.get(right) || 0;
  const total = l + r;
  if (total === 0) return none;
  if (l / total >= SIDE_AGREE) return left;
  if (r / total >= SIDE_AGREE) return right;
  return none;
}

/**
 * Find every stay on a hold, and the moves they make.
 * A stay is one or both hands on a hold (or both feet, when feet are asked for): the pose model
 * often swaps left and right on a climber seen from behind, so a hold counts as reached once, by
 * the limb that was on it for most of the stay.
 * @param {Array<{t: number, p: number[][]}>} track
 * @param {Array} holds
 * Nothing after the climb ends counts (a fall or a climb down), a hand below the shoulders is not
 * reaching a hold, a hold taken again straight after itself is one move, and a hand is called left
 * or right only when the frames on the hold agree.
 * @param {{aspect: number, step?: number, kinds?: Array<'hand' | 'foot'>, from?: number, until?: number}} opts - aspect: frame height / width; step: seconds between frames; kinds: which limbs count (hands only by default: the route's marked holds are the hand holds, and feet use holds that are not marked); from: the start marker (a stay already under way counts from here, earlier ones are dropped); until: the latest the climb can have ended, for instance where the ghost fell
 * @returns {{moves: Array<{id: number, time: number, limb: string, holdId: number}>, contacts: Array<{limb: string, holdId: number, start: number, end: number}>}}
 */
export function buildMoves(rawTrack, holds, opts) {
  const step = opts.step ?? 0.125;
  const track = dropGlitches(rawTrack, opts.aspect, step);
  const kinds = opts.kinds ?? ['hand'];
  const open = new Map(); // `${kind}:${holdId}` -> { holdId, start, last, votes }
  const done = [];
  const from = opts.from ?? -Infinity;
  const until = Math.min(opts.until ?? Infinity, climbEnd(track, step));
  const onHold = new Map(); // limb -> the hold it was last seen on (kept while the limb is out of sight)
  const tolerance = holdTolerances(holds, opts.aspect);
  const byId = new Map(holds.map((h) => [h.id, h]));
  const close = (key) => {
    const run = open.get(key);
    open.delete(key);
    if (!run) return;
    const start = Math.max(run.start, from);
    const end = run.last + step;
    if (end - start < MIN_DWELL - 1e-9) return;
    done.push({ votes: run.votes, kind: key.split(':')[0], holdId: run.holdId, start, end });
  };
  for (const frame of track) {
    if (frame.t >= until) break;
    const seen = new Map(); // key -> limbs on that hold this frame
    const shoulder = [frame.p[J.LSH], frame.p[J.RSH]].filter((j) => j[2] >= MIN_VISIBILITY).map((j) => j[1]);
    const shoulderY = shoulder.length ? shoulder.reduce((s, v) => s + v, 0) / shoulder.length : null;
    const found = limbContacts(frame.p, holds, opts.aspect, onHold);
    for (const limb of LIMBS) {
      const j = frame.p[limb.joint];
      if (j && j[2] >= MIN_VISIBILITY) onHold.delete(limb.key);
    }
    for (const c of found) {
      onHold.set(c.limb, c.holdId);
      const kind = kindOf(c.limb);
      if (!kinds.includes(kind)) continue;
      if (kind === 'hand' && shoulderY !== null) {
        const wrist = frame.p[LIMBS.find((l) => l.key === c.limb).joint];
        if (wrist[1] > shoulderY + HAND_BELOW_SHOULDER) continue;
      }
      const key = `${kind}:${c.holdId}`;
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key).push(c.limb);
    }
    for (const [key, limbs] of seen) {
      let run = open.get(key);
      if (run && frame.t - run.last > MAX_UNSEEN) {
        close(key);
        run = undefined;
      }
      if (!run) {
        run = { holdId: Number(key.split(':')[1]), start: frame.t, last: frame.t, votes: new Map() };
        open.set(key, run);
      }
      run.last = frame.t;
      run.away = 0;
      for (const l of limbs) run.votes.set(l, (run.votes.get(l) || 0) + 1);
    }
    // a stay ends when every limb of its kind is seen, and every one of them is away from the hold
    for (const key of [...open.keys()]) {
      if (seen.has(key)) continue;
      const [kind, id] = key.split(':');
      const hold = byId.get(Number(id));
      const visible = LIMBS.filter((l) => kindOf(l.key) === kind && frame.p[l.joint] && frame.p[l.joint][2] >= MIN_VISIBILITY);
      const everyoneAway = visible.length === LIMBS.filter((l) => kindOf(l.key) === kind).length
        && visible.every((l) => distanceToOutline({ x: frame.p[l.joint][0], y: frame.p[l.joint][1] }, hold.outline, opts.aspect) > tolerance.get(hold.id) * STAY_FACTOR);
      const run = open.get(key);
      if (everyoneAway) run.away = (run.away || 0) + 1;
      if (run.away >= AWAY_FRAMES || frame.t - run.last > MAX_UNSEEN) close(key);
    }
  }
  for (const key of [...open.keys()]) close(key);
  done.sort((a, b) => a.start - b.start || a.holdId - b.holdId);
  const contacts = done.map((c) => ({ limb: sideOf(c.votes, c.kind), holdId: c.holdId, start: c.start, end: c.end }));
  // the same hold taken again straight after itself is one move
  const groups = [];
  done.forEach((c) => {
    const g = groups[groups.length - 1];
    if (g && g.holdId === c.holdId && g.kind === c.kind) {
      for (const [k, v] of c.votes) g.votes.set(k, (g.votes.get(k) || 0) + v);
    } else groups.push({ kind: c.kind, holdId: c.holdId, time: c.start, votes: new Map(c.votes) });
  });
  const moves = groups.map((g, i) => ({ id: i + 1, time: g.time, limb: sideOf(g.votes, g.kind), holdId: g.holdId }));
  return { moves, contacts };
}

/** "Right hand to hold 4". @param {{limb: string, holdNumber: number}} move */
export function moveWords(move) {
  if (move.limb === 'h') return `Hand to hold ${move.holdNumber}`;
  if (move.limb === 'f') return `Foot to hold ${move.holdNumber}`;
  const limb = LIMBS.find((l) => l.key === move.limb);
  return `${limb ? limb.words : 'Limb'} to hold ${move.holdNumber}`;
}

/**
 * Put your moves beside the earlier attempt's. Times count from each climb's own start marker.
 * gap = the ghost's time minus yours at the same hold: positive means you got there sooner.
 * @param {Array} yours - your moves
 * @param {Array} ghost - the ghost's moves
 * @param {{yourStart: number, ghostStart: number, fell: boolean}} opts
 * @returns {Array<{id: number, limb: string, holdId: number, yourTime: number, ghostTime: number | null, gap: number | null, state: 'gap' | 'level' | 'fell' | 'none'}>}
 */
export function matchMoves(yours, ghost, opts) {
  const used = new Set();
  let fellMarked = false;
  return yours.map((m) => {
    const yourTime = m.time - opts.yourStart;
    const mate = ghost.find((g) => !used.has(g) && g.holdId === m.holdId && kindOf(g.limb) === kindOf(m.limb));
    if (mate) used.add(mate);
    const row = { ...m, yourTime, ghostTime: mate ? mate.time - opts.ghostStart : null, gap: null, state: 'none' };
    if (mate) {
      row.gap = row.ghostTime - yourTime;
      row.state = Math.abs(row.gap) < LEVEL ? 'level' : 'gap';
    } else if (opts.fell && !fellMarked) {
      fellMarked = true;
      row.state = 'fell';
    }
    return row;
  });
}

/**
 * The move where the gap changed most from the move before it.
 * @param {Array<{state: string, gap: number | null}>} rows
 * @returns {{index: number, change: number} | null} change > 0: you gained on your ghost; < 0: you lost time
 */
export function biggestSwing(rows) {
  let best = null;
  let prev = 0;
  rows.forEach((r, i) => {
    if (r.gap === null) return;
    const change = r.gap - prev;
    prev = r.gap;
    if (!best || Math.abs(change) > Math.abs(best.change)) best = { index: i, change };
  });
  return best;
}

/**
 * The move where you lost the most time to your ghost: the gap fell furthest from the move before
 * it. Only moves that were matched with a move of the ghost's count.
 * @param {Array<{state: string, gap: number | null}>} rows
 * @returns {{index: number, change: number} | null} change < 0 (seconds lost); null when you never lost time
 */
export function biggestLoss(rows) {
  let best = null;
  let prev = 0;
  rows.forEach((r, i) => {
    if (r.gap === null) return;
    const change = r.gap - prev;
    prev = r.gap;
    if (change < 0 && (!best || change < best.change)) best = { index: i, change };
  });
  return best;
}
