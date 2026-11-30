/**
 * Block matching (P2 "Follow the camera"): find where a small patch of the wall went from one
 * frame to the next by the sum of absolute differences in a search window. Pure functions on
 * grey images (one byte per pixel, row by row).
 */

/**
 * Turn an RGBA image into grey values (0.299 R + 0.587 G + 0.114 B, rounded).
 * @param {{data: Uint8ClampedArray, width: number, height: number}} image
 * @returns {Uint8Array | null} one byte per pixel; null when the buffer does not fit the size
 */
export function toGray(image) {
  if (!image || !image.data || image.data.length !== image.width * image.height * 4) return null;
  const { data } = image;
  const out = new Uint8Array(image.width * image.height);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = Math.round(0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2]);
  return out;
}

/** True when a size x size square at (x, y) lies inside the frame. */
const inside = (x, y, size, width, height) => x >= 0 && y >= 0 && x + size <= width && y + size <= height;

/**
 * Find where a patch from frame A best matches in frame B.
 * Ties go to the smallest move, so a flat wall never moves a hold.
 * @param {Uint8Array} grayA - grey frame the patch is cut from
 * @param {Uint8Array} grayB - grey frame to search
 * @param {number} width
 * @param {number} height
 * @param {{x: number, y: number, size: number}} patch - top-left corner and side, in pixels
 * @param {number} searchRadius - how far to look, in pixels, each way
 * @returns {{dx: number, dy: number, score: number} | null} the move and its mean absolute difference
 *   (0 = identical, lower is better); null when the patch is outside the frame or the input is bad
 */
export function matchPatch(grayA, grayB, width, height, patch, searchRadius) {
  return matchAround(grayA, grayB, width, height, patch, searchRadius, 0, 0);
}

/** matchPatch, searching around (cx, cy) instead of around no move. */
function matchAround(grayA, grayB, width, height, patch, radius, cx, cy) {
  const n = width * height;
  if (!grayA || !grayB || grayA.length !== n || grayB.length !== n || !patch) return null;
  const { x, y, size } = patch;
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(size) || size < 1) return null;
  if (!Number.isInteger(radius) || radius < 0 || !inside(x, y, size, width, height)) return null;
  let best = null;
  for (let dy = cy - radius; dy <= cy + radius; dy++) {
    for (let dx = cx - radius; dx <= cx + radius; dx++) {
      if (!inside(x + dx, y + dy, size, width, height)) continue;
      let sum = 0;
      for (let j = 0; j < size; j++) {
        const a = (y + j) * width + x;
        const b = (y + dy + j) * width + x + dx;
        for (let i = 0; i < size; i++) sum += Math.abs(grayA[a + i] - grayB[b + i]);
      }
      const reach = Math.abs(dx) + Math.abs(dy);
      if (!best || sum < best.sum || (sum === best.sum && reach < best.reach)) best = { dx, dy, sum, reach };
    }
  }
  return best ? { dx: best.dx, dy: best.dy, score: best.sum / (size * size) } : null;
}

/**
 * Follow one hold's patch through a clip. The patch is always compared with how it looked in the
 * reference frame (so small errors do not add up), searched around its last good place. When the
 * best match is worse than maxScore (a hand or body covers the hold) the hold keeps its last good place.
 * @param {Uint8Array[]} frames - grey frames, all width x height
 * @param {number} width
 * @param {number} height
 * @param {{x: number, y: number, size: number}} patch - in the reference frame
 * @param {{radius?: number, maxScore?: number, ref?: number}} [opts] - search radius per frame (3),
 *   worst mean difference still trusted (12), index of the frame the hold was tapped on (0)
 * @returns {Array<{dx: number, dy: number, ok: boolean}>} one move per frame from the reference frame;
 *   ok false where the hold was kept; empty when the frames, reference or patch are bad
 */
export function followPatch(frames, width, height, patch, opts = {}) {
  const { radius = 3, maxScore = 12, ref = 0 } = opts;
  if (!Array.isArray(frames) || frames.length === 0 || !Number.isInteger(ref) || ref < 0 || ref >= frames.length) return [];
  const refFrame = frames[ref];
  if (!matchAround(refFrame, refFrame, width, height, patch, 0, 0, 0)) return [];
  const track = new Array(frames.length);
  track[ref] = { dx: 0, dy: 0, ok: true };
  const step = (i, prev) => {
    const r = matchAround(refFrame, frames[i], width, height, patch, radius, prev.dx, prev.dy);
    track[i] = r && r.score <= maxScore ? { dx: r.dx, dy: r.dy, ok: true } : { dx: prev.dx, dy: prev.dy, ok: false };
  };
  for (let i = ref + 1; i < frames.length; i++) step(i, track[i - 1]);
  for (let i = ref - 1; i >= 0; i--) step(i, track[i + 1]);
  return track;
}

/**
 * The move to use at a time: the reading at or just before it (the first reading before the clip's first one).
 * @param {Array<{dx: number, dy: number}>} track
 * @param {number[]} times - seconds of each reading, rising, same length as track
 * @param {number} t - seconds
 * @returns {{dx: number, dy: number}} no move when the track is empty, the lengths differ or t is not a number
 */
export function offsetAt(track, times, t) {
  if (!Array.isArray(track) || !Array.isArray(times) || track.length === 0 || track.length !== times.length || !Number.isFinite(t)) return { dx: 0, dy: 0 };
  let lo = 0;
  let hi = times.length - 1;
  if (t >= times[hi]) lo = hi;
  else {
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= t) lo = mid;
      else hi = mid;
    }
  }
  return { dx: track[lo].dx, dy: track[lo].dy };
}
