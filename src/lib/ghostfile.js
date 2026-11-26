/**
 * The ghost file: one attempt as a small JSON file, so a friend can race it over their own
 * video without any video being shared. It holds the pose track, the hold outlines, the start
 * marker and the timings. It never holds video pixels or a file name.
 */

export const GHOST_FILE_VERSION = 'ghost-route-ghost/1';

/**
 * @param {{track: Array<{t: number, p: number[][]}>, holds: Array, start: number, duration: number, step?: number, aspect: number, fall?: {x: number, y: number, time: number} | null}} data
 * @param {Date} [now]
 * @returns {string} JSON text
 */
export function serialiseGhost(data, now = new Date()) {
  const out = {
    version: GHOST_FILE_VERSION,
    made: now.toISOString().slice(0, 10),
    start: data.start,
    duration: data.duration,
    step: data.step ?? 0.125,
    aspect: data.aspect,
    fall: data.fall || null,
    holds: data.holds.map((h) => ({ id: h.id, colour: h.colour, outline: h.outline.map((p) => ({ x: round(p.x), y: round(p.y) })) })),
    pose: data.track.map((f) => ({ t: f.t, p: f.p })),
  };
  return JSON.stringify(out);
}

const round = (v) => Math.round(v * 10000) / 10000;

/**
 * Read a ghost file.
 * @param {string} text
 * @returns {{made: string, start: number, duration: number, step: number, aspect: number, fall: object | null, holds: Array, track: Array} | null} null when it is not a ghost file of this version
 */
export function parseGhost(text) {
  let d;
  try {
    d = JSON.parse(text);
  } catch {
    return null;
  }
  if (!d || d.version !== GHOST_FILE_VERSION) return null;
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  if (!num(d.start) || !num(d.duration) || !num(d.aspect) || !Array.isArray(d.pose) || !Array.isArray(d.holds)) return null;
  const goodFrame = (f) => f && num(f.t) && Array.isArray(f.p) && f.p.length === 12 && f.p.every((j) => Array.isArray(j) && j.length === 3 && j.every(num));
  if (!d.pose.every(goodFrame)) return null;
  const goodHold = (h) => h && num(h.id) && Array.isArray(h.outline) && h.outline.every((p) => p && num(p.x) && num(p.y));
  if (!d.holds.every(goodHold)) return null;
  return {
    made: typeof d.made === 'string' ? d.made : '',
    start: d.start,
    duration: d.duration,
    step: num(d.step) ? d.step : 0.125,
    aspect: d.aspect,
    fall: d.fall && num(d.fall.time) ? d.fall : null,
    holds: d.holds,
    track: d.pose,
  };
}
