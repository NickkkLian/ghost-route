/**
 * The attempt graveyard on the page (R-P2-5): reads and writes the list kept in this browser, and
 * draws each attempt's thumbnail from its body path (the holds, the hips' path and the body at its
 * highest moment, all in ecto: picked, it becomes your ghost). No video pixel is ever stored.
 */

import { LOOK, withAlpha } from './look.js';
import { GRAVEYARD_KEY, parseGraveyard, serialiseGraveyard, addAttempt } from '../lib/graveyard.js';
import { BONES, MIN_VISIBILITY, hipCentre } from '../lib/posetrack.js';
import { routeCrop } from '../lib/cardframe.js';

/**
 * The stored list; a blocked store reads as empty.
 * @returns {Array} newest first
 */
export function readGraveyard() {
  try {
    return parseGraveyard(localStorage.getItem(GRAVEYARD_KEY));
  } catch {
    return [];
  }
}

/**
 * Keep one more attempt.
 * @param {object} attempt - from makeAttempt
 * @returns {Array | null} the new list, or null when it could not be kept (too large, or the store is blocked or full)
 */
export function keepAttempt(attempt) {
  const { list, kept } = addAttempt(readGraveyard(), attempt);
  if (!kept) return null;
  try {
    localStorage.setItem(GRAVEYARD_KEY, serialiseGraveyard(list));
  } catch {
    return null;
  }
  return list;
}

/**
 * Draw an attempt's thumbnail: the route and the body at the moment the hips were highest.
 * @param {HTMLCanvasElement} canvas
 * @param {{holds: Array, track: Array, aspect: number}} ghost - a parsed ghost file
 * @param {number | null} thumbT - seconds
 */
export function drawThumb(canvas, ghost, thumbT) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = LOOK.night2 || '#000';
  ctx.fillRect(0, 0, W, H);
  if (!ghost) return;
  const hips = ghost.track.map((f) => hipCentre(f.p)).filter(Boolean);
  const crop = routeCrop(ghost.holds, hips.map((p) => ({ cx: p.x, cy: p.y })), { cardW: W, cardH: H, aspect: ghost.aspect });
  const X = (x) => ((x - crop.x) / crop.w) * W;
  const Y = (y) => ((y - crop.y) / crop.h) * H;
  const u = W / 80;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = withAlpha(LOOK.chalk, 0.6);
  ctx.lineWidth = 1.2 * u;
  for (const hold of ghost.holds) {
    ctx.beginPath();
    hold.outline.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))));
    ctx.closePath();
    ctx.stroke();
  }

  ctx.strokeStyle = withAlpha(LOOK.ecto, 0.5);
  ctx.lineWidth = 1.5 * u;
  ctx.setLineDash([1 * u, 4 * u]);
  ctx.beginPath();
  hips.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))));
  ctx.stroke();
  ctx.setLineDash([]);

  const frame = thumbT === null ? null : ghost.track.find((f) => f.t === thumbT);
  if (!frame) return;
  ctx.strokeStyle = LOOK.ecto;
  ctx.lineWidth = 2 * u;
  for (const [a, b] of BONES) {
    const pa = frame.p[a];
    const pb = frame.p[b];
    if (pa[2] < MIN_VISIBILITY || pb[2] < MIN_VISIBILITY) continue;
    ctx.beginPath();
    ctx.moveTo(X(pa[0]), Y(pa[1]));
    ctx.lineTo(X(pb[0]), Y(pb[1]));
    ctx.stroke();
  }
}
