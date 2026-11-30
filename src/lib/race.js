/**
 * Race maths: height paths of the two climbs and the gap between them.
 * A path is a list of { t, height } with t in seconds since that climb's start marker
 * and height from 0 (where the climb starts) to 1 (the highest point of the route).
 */

/**
 * Linear interpolation of a path at a time. Before the first point and after the last
 * point the nearest value is returned.
 * @param {Array<{t: number, height: number}>} path - sorted by t
 * @param {number} t - seconds since the start marker
 * @returns {number} height 0..1 (0 for an empty path)
 */
export function heightAt(path, t) {
  if (path.length === 0) return 0;
  if (t <= path[0].t) return path[0].height;
  const last = path[path.length - 1];
  if (t >= last.t) return last.height;
  let lo = 0;
  let hi = path.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = path[lo];
  const b = path[hi];
  return a.height + ((b.height - a.height) * (t - a.t)) / (b.t - a.t);
}

/**
 * First time a path reaches a height (interpolated between points).
 * @param {Array<{t: number, height: number}>} path - sorted by t
 * @param {number} height - 0..1
 * @returns {number | null} seconds since the start marker, or null when the path never gets that high
 */
export function timeAtHeight(path, height) {
  if (path.length === 0) return null;
  if (path[0].height >= height) return path[0].t;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (b.height >= height) {
      if (b.height === a.height) return b.t;
      return a.t + ((height - a.height) * (b.t - a.t)) / (b.height - a.height);
    }
  }
  return null;
}

/**
 * Compare two climbs at the height you are at now: when did each climb first get to it?
 * Positive gap = you are ahead (you reached this height earlier than the ghost did).
 * The gap is measured at the moment you reached the height, so it does not grow while you
 * wait at the top.
 * @param {Array<{t: number, height: number}>} yourPath
 * @param {Array<{t: number, height: number}>} ghostPath
 * @param {number} mainTime - seconds since your start marker
 * @returns {{gap: number, leader: 'you' | 'ghost' | 'level', yourHeight: number, ghostHeight: number, ghostNeverGotThere: boolean}}
 *   gap in seconds; leader is 'level' when the gap is within 0.15 s; when the ghost never got
 *   as high, the gap is at least how long the ghost still has before its climb ends. Once your
 *   climb is finished (see climbFinished) the gap is the race result from finishedResult, so the
 *   chip, the status line and the route card give the same number.
 */
export function computeGap(yourPath, ghostPath, mainTime) {
  const yourHeight = heightAt(yourPath, mainTime);
  const ghostHeight = heightAt(ghostPath, mainTime);
  if (climbFinished(yourPath, mainTime)) {
    const r = finishedResult(yourPath, ghostPath);
    return { gap: r.gap, leader: r.leader, yourHeight, ghostHeight, ghostNeverGotThere: !r.ghostReached };
  }
  const ghostTime = timeAtHeight(ghostPath, yourHeight - 1e-9);
  const yourTime = Math.min(timeAtHeight(yourPath, yourHeight - 1e-9) ?? mainTime, mainTime);
  let gap;
  let ghostNeverGotThere = false;
  if (ghostTime === null) {
    ghostNeverGotThere = true;
    const ghostEnd = ghostPath.length ? ghostPath[ghostPath.length - 1].t : 0;
    gap = Math.max(ghostEnd - yourTime, 0) + 0.2;
  } else {
    gap = ghostTime - yourTime;
  }
  const leader = Math.abs(gap) < 0.15 ? 'level' : gap > 0 ? 'you' : 'ghost';
  return { gap, leader, yourHeight, ghostHeight, ghostNeverGotThere };
}

/** How close to your high point counts as having reached it (a share of the route). */
export const REACH_SLACK = 0.02;
/** Your climb counts as finished from this many seconds before your clip's last reading. */
export const FINISH_LEAD = 0.2;

/**
 * Is your climb over at this time? True from FINISH_LEAD seconds before your path ends.
 * @param {Array<{t: number, height: number}>} yourPath
 * @param {number} mainTime - seconds since your start marker
 * @returns {boolean} false for an empty path
 */
export function climbFinished(yourPath, mainTime) {
  return yourPath.length > 0 && mainTime >= yourPath[yourPath.length - 1].t - FINISH_LEAD;
}

/**
 * The result of a finished race: when each climb first got to your high point
 * (within REACH_SLACK of it). This is the race's finish line, so it does not depend on
 * where you happen to hang or sag when your clip ends.
 * @param {Array<{t: number, height: number}>} yourPath
 * @param {Array<{t: number, height: number}>} ghostPath
 * @returns {{top: number, yourTime: number, ghostTime: number | null, ghostReached: boolean, gap: number, leader: 'you' | 'ghost' | 'level'} | null}
 *   gap positive when you got there first; when the ghost never got there, gap as in computeGap; null for an empty path
 */
export function finishedResult(yourPath, ghostPath) {
  if (yourPath.length === 0) return null;
  const top = Math.max(...yourPath.map((p) => p.height));
  const yourTime = timeAtHeight(yourPath, top - REACH_SLACK) ?? yourPath[0].t;
  const ghostTime = timeAtHeight(ghostPath, top - REACH_SLACK);
  const ghostReached = ghostTime !== null;
  const ghostEnd = ghostPath.length ? ghostPath[ghostPath.length - 1].t : 0;
  const gap = ghostReached ? ghostTime - yourTime : Math.max(ghostEnd - yourTime, 0) + 0.2;
  const leader = Math.abs(gap) < 0.15 ? 'level' : gap > 0 ? 'you' : 'ghost';
  return { top, yourTime, ghostTime, ghostReached, gap, leader };
}

/**
 * Turn samples of where the climber's highest point was into a smoothed height path.
 * @param {Array<{t: number, y: number | null}>} samples - t in seconds since the start marker,
 *   y the highest point of the figure as a fraction of the frame height (0 = top edge), null when no figure was found
 * @param {number} low - y that counts as height 0 (the climber at the start)
 * @param {number} high - y that counts as height 1 (the highest point reached)
 * @param {number} [smoothSeconds=0.3] - moving average window
 * @returns {Array<{t: number, height: number}>} sorted by t, only t >= 0
 */
export function heightPath(samples, low, high, smoothSeconds = 0.3) {
  const span = low - high || 1;
  const raw = [];
  let carry = null;
  const firstKnown = samples.find((s) => s.y !== null);
  for (const s of samples) {
    const y = s.y !== null ? s.y : carry !== null ? carry : firstKnown ? firstKnown.y : low;
    carry = y;
    raw.push({ t: s.t, height: Math.max(0, Math.min(1, (low - y) / span)) });
  }
  const half = smoothSeconds / 2;
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i].t < 0) continue;
    let sum = 0;
    let n = 0;
    for (let j = i; j >= 0 && raw[i].t - raw[j].t <= half; j--) { sum += raw[j].height; n++; }
    for (let j = i + 1; j < raw.length && raw[j].t - raw[i].t <= half; j++) { sum += raw[j].height; n++; }
    out.push({ t: raw[i].t, height: sum / n });
  }
  return out;
}

/**
 * Find when a climber first moves: the first time the highest point leaves where it started.
 * @param {Array<{t: number, y: number | null}>} samples - t in seconds from the start of the clip
 * @param {{threshold?: number, lead?: number}} [opts] - threshold: how far the highest point must move
 *   (fraction of frame height, default 0.02); lead: seconds to step back, default 0.4
 * @returns {number} seconds from the start of the clip (0 when no movement is found)
 */
export function detectStart(samples, opts = {}) {
  const { threshold = 0.02, lead = 0.4 } = opts;
  const known = samples.filter((s) => s.y !== null);
  if (known.length < 4) return 0;
  const firstSecond = known.filter((s) => s.t - known[0].t <= 1);
  const ys = firstSecond.map((s) => s.y).sort((a, b) => a - b);
  const base = ys[Math.floor(ys.length / 2)];
  for (let i = 0; i < known.length - 1; i++) {
    if (Math.abs(known[i].y - base) > threshold && Math.abs(known[i + 1].y - base) > threshold) {
      return Math.max(0, Math.round((known[i].t - lead) * 10) / 10);
    }
  }
  return 0;
}
