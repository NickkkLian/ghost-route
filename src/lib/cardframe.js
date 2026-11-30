/**
 * Where the route card looks: the crop of the video frame that holds the route, and the moments of
 * the climb the strobe shows. All positions are fractions of the frame.
 */

/** The card never zooms in past this share of the frame's width: the 720 px footage turns soft beyond it. */
export const MIN_CROP = 0.6;
/** How far down the card the middle of the route sits (the photo is the top of the card). */
const ROUTE_AT = 0.5;
const BODY_REACH = 0.1;

/**
 * @param {Array<{outline: Array<{x: number, y: number}>}>} holds
 * @param {Array<{cx: number, cy: number}>} climbed - where the climber's middle was during the climb
 * @param {{cardW: number, cardH: number, aspect: number}} opts - aspect: frame height / width
 * @returns {{x: number, y: number, w: number, h: number}} the crop as fractions of the frame, with the card's shape
 */
export function routeCrop(holds, climbed, opts) {
  const pts = [];
  for (const h of holds) for (const p of h.outline) pts.push({ x: p.x, y: p.y });
  // the body reaches above and below its middle: about a tenth of the frame's height each way
  for (const c of climbed) pts.push({ x: c.cx, y: c.cy - BODY_REACH }, { x: c.cx, y: c.cy + BODY_REACH }, { x: c.cx, y: c.cy });
  // the card's height as a share of the frame's height when its width is one frame width
  const shape = (opts.cardH / opts.cardW) / opts.aspect;
  if (pts.length === 0) {
    // nothing to frame: the widest crop with the card's shape, centred across and from the top
    const w = Math.min(1, 1 / shape);
    return { x: (1 - w) / 2, y: 0, w, h: w * shape };
  }
  const x0 = Math.min(...pts.map((p) => p.x));
  const x1 = Math.max(...pts.map((p) => p.x));
  const y0 = Math.min(...pts.map((p) => p.y));
  const y1 = Math.max(...pts.map((p) => p.y));
  const room = 0.9; // the route fills this much of the crop at most
  let w = Math.max(MIN_CROP, (x1 - x0) / room, (y1 - y0) / (room * shape));
  w = Math.min(w, 1 / Math.max(1, shape), 1); // never larger than the frame
  const h = w * shape;
  const x = clamp(((x0 + x1) / 2) - w / 2, 0, 1 - w);
  const y = clamp(((y0 + y1) / 2) - h * ROUTE_AT, 0, 1 - h);
  return { x, y, w, h };
}

/**
 * Six to eight moments, spread along the climb, where the body is somewhere new: a moment is taken
 * only when the climber's middle is at least a set distance from the one taken before it, and the
 * distance shrinks until there are six.
 * @param {Array<{t: number, cx: number | null, cy: number | null}>} samples
 * @param {number} from - seconds
 * @param {number} to - seconds
 * @param {number} aspect - frame height / width
 * @returns {number[]} times in order
 */
export function pickStrobeTimes(samples, from, to, aspect) {
  const cand = samples.filter((s) => s.cx !== null && s.t >= from && s.t <= to);
  if (cand.length === 0) return [];
  let best = [];
  for (const gap of [0.1, 0.08, 0.065, 0.05, 0.04, 0.03, 0.02, 0.012]) {
    const picked = [];
    for (const s of cand) {
      const last = picked[picked.length - 1];
      if (!last || Math.hypot(s.cx - last.cx, (s.cy - last.cy) * aspect) >= gap) picked.push(s);
    }
    best = picked;
    if (picked.length >= 6) break;
  }
  if (best.length > 8) {
    const keep = [];
    for (let i = 0; i < 8; i++) keep.push(best[Math.round((i * (best.length - 1)) / 7)]);
    best = keep;
  }
  return best.map((s) => s.t);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Space between a hold and its label, in card pixels. */
const LABEL_GAP = 8;

/**
 * Where each hold's label goes on the card: just above the hold at its left edge, or beside or under
 * it when that spot is off the card, on another label or on another hold.
 * @param {Array<{box: {x0: number, y0: number, x1: number, y1: number}, w: number, h: number}>} items - each hold's box and its label's size (card pixels)
 * @param {{x0: number, y0: number, x1: number, y1: number}} bounds - the part of the card labels may use
 * @returns {Array<{x: number, y: number}>} the top-left corner of each label, in the same order
 */
export function placeLabels(items, bounds) {
  const g = LABEL_GAP;
  const placed = [];
  const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const holdRects = items.map((it) => ({ x: it.box.x0, y: it.box.y0, w: it.box.x1 - it.box.x0, h: it.box.y1 - it.box.y0 }));
  const clamp = (r) => ({
    x: Math.max(bounds.x0, Math.min(bounds.x1 - r.w, r.x)),
    y: Math.max(bounds.y0, Math.min(bounds.y1 - r.h, r.y)),
    w: r.w,
    h: r.h,
  });
  return items.map(({ box, w, h }, i) => {
    const spots = [
      { x: box.x0, y: box.y0 - h - g }, // above, left edge
      { x: box.x1 - w, y: box.y0 - h - g }, // above, right edge
      { x: box.x0 - w - g, y: box.y0 }, // left
      { x: box.x1 + g, y: box.y0 }, // right
      { x: box.x0, y: box.y1 + g }, // under, left edge
      { x: box.x1 - w, y: box.y1 + g }, // under, right edge
    ].map((s) => clamp({ ...s, w, h }));
    const freeOfLabels = spots.filter((s) => !placed.some((p) => hits(s, p)));
    const best = freeOfLabels.find((s) => !holdRects.some((r) => hits(s, r)))
      || freeOfLabels[0]
      || spots[0];
    // a label wider than the card starts at its left edge
    const pos = { x: w > bounds.x1 - bounds.x0 ? bounds.x0 : best.x, y: best.y, w, h };
    placed.push(pos);
    return { x: pos.x, y: pos.y };
  });
}
