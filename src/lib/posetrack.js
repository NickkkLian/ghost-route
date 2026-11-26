/**
 * A pose track: where the climber's joints are over time, as read by the pose model.
 * One frame is { t, p } where p holds 12 joints as [x, y, visibility], x and y as fractions of
 * the video frame. Only the body joints are kept: shoulders, elbows, wrists, hips, knees, ankles
 * (no face points are ever stored).
 */

/** The model's landmark numbers that are kept, in the order they are stored. */
export const BODY_INDEX = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

/** Names for the stored joints. */
export const J = { LSH: 0, RSH: 1, LEL: 2, REL: 3, LWR: 4, RWR: 5, LHIP: 6, RHIP: 7, LKN: 8, RKN: 9, LANK: 10, RANK: 11 };

/** Bones to draw: pairs of stored joints. */
export const BONES = [
  [J.LSH, J.RSH], [J.LHIP, J.RHIP], [J.LSH, J.LHIP], [J.RSH, J.RHIP],
  [J.LSH, J.LEL], [J.LEL, J.LWR], [J.RSH, J.REL], [J.REL, J.RWR],
  [J.LHIP, J.LKN], [J.LKN, J.LANK], [J.RHIP, J.RKN], [J.RKN, J.RANK],
];

/** The four limbs that can touch a hold: stored joint, and the words for it. */
export const LIMBS = [
  { joint: J.LWR, key: 'lh', words: 'Left hand' },
  { joint: J.RWR, key: 'rh', words: 'Right hand' },
  { joint: J.LANK, key: 'lf', words: 'Left foot' },
  { joint: J.RANK, key: 'rf', words: 'Right foot' },
];

/** The least visibility a joint needs to be drawn or used. */
export const MIN_VISIBILITY = 0.5;

/**
 * Keep the body joints of a full 33-point landmark list.
 * @param {Array<{x: number, y: number, visibility?: number}>} landmarks - 33 points, x and y in the picture the model saw
 * @param {(x: number, y: number) => [number, number]} toFrame - maps a point in that picture to the video frame
 * @returns {number[][]} 12 joints as [x, y, visibility]
 */
export function bodyJoints(landmarks, toFrame) {
  return BODY_INDEX.map((i) => {
    const l = landmarks[i];
    const [x, y] = toFrame(l.x, l.y);
    return [round4(x), round4(y), round4(l.visibility ?? 0)];
  });
}

function round4(v) {
  return Math.round(v * 10000) / 10000;
}

/**
 * The centre of the hips, or null when neither hip is seen well enough.
 * @param {number[][]} p - 12 joints
 * @returns {{x: number, y: number} | null}
 */
export function hipCentre(p) {
  const pts = [p[J.LHIP], p[J.RHIP]].filter((j) => j[2] >= MIN_VISIBILITY);
  if (pts.length === 0) return null;
  return { x: pts.reduce((s, j) => s + j[0], 0) / pts.length, y: pts.reduce((s, j) => s + j[1], 0) / pts.length };
}

/**
 * The joints at one moment, blended between the two frames either side of it.
 * A joint is only blended when both frames saw it; otherwise it takes the nearer frame's value.
 * @param {Array<{t: number, p: number[][]}>} track - frames in time order
 * @param {number} t - seconds on the clip's own clock
 * @param {number} [maxGap=0.6] - seconds; beyond this far from any frame there is no pose
 * @returns {number[][] | null}
 */
export function jointsAt(track, t, maxGap = 0.6) {
  if (!track || track.length === 0) return null;
  let lo = 0;
  let hi = track.length - 1;
  if (t <= track[0].t) return t >= track[0].t - maxGap ? track[0].p : null;
  if (t >= track[hi].t) return t <= track[hi].t + maxGap ? track[hi].p : null;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (track[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = track[lo];
  const b = track[hi];
  if (b.t - a.t > maxGap) return t - a.t < b.t - t ? a.p : b.p;
  const f = (t - a.t) / (b.t - a.t);
  return a.p.map((ja, i) => {
    const jb = b.p[i];
    if (ja[2] >= MIN_VISIBILITY && jb[2] >= MIN_VISIBILITY) {
      return [ja[0] + (jb[0] - ja[0]) * f, ja[1] + (jb[1] - ja[1]) * f, Math.min(ja[2], jb[2])];
    }
    return f < 0.5 ? ja : jb;
  });
}

/**
 * Share of scanned frames in which the model found a body.
 * @param {number} found - frames with a pose
 * @param {number} tried - frames looked at
 * @returns {number} 0..1
 */
export function coverage(found, tried) {
  return tried === 0 ? 0 : found / tried;
}

/** A track found on fewer than 70% of the frames is replaced by the simpler silhouette method. */
export const MIN_COVERAGE = 0.7;

/**
 * Turn a silhouette centroid series into a track-like path of hip positions (no joints).
 * @param {Array<{t: number, cx: number | null, cy: number | null}>} samples
 * @returns {Array<{t: number, x: number, y: number}>}
 */
export function centroidPath(samples) {
  return samples.filter((s) => s.cx !== null && s.cy !== null && s.cx !== undefined).map((s) => ({ t: s.t, x: s.cx, y: s.cy }));
}

/**
 * The hip path of a track: one point per frame with a hip centre.
 * @param {Array<{t: number, p: number[][]}>} track
 * @returns {Array<{t: number, x: number, y: number}>}
 */
export function hipPath(track) {
  const out = [];
  for (const f of track) {
    const c = hipCentre(f.p);
    if (c) out.push({ t: f.t, x: c.x, y: c.y });
  }
  return out;
}

/**
 * Smooth a path the way the trail is drawn: p = 0.35 * new + 0.65 * p.
 * @param {Array<{t: number, x: number, y: number}>} path
 * @returns {Array<{t: number, x: number, y: number}>}
 */
export function smoothPath(path) {
  const out = [];
  let px = 0;
  let py = 0;
  path.forEach((pt, i) => {
    if (i === 0) {
      px = pt.x;
      py = pt.y;
    } else {
      px = 0.35 * pt.x + 0.65 * px;
      py = 0.35 * pt.y + 0.65 * py;
    }
    out.push({ t: pt.t, x: px, y: py });
  });
  return out;
}
