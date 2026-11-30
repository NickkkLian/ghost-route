/**
 * Sound cues: the pure part of the sound (DESIGN-DIRECTION §6). Which event plays which sound,
 * the note ladder (height is pitch) and every envelope number. No Web Audio here; src/ui/sound.js
 * turns these numbers into nodes.
 */

import { heightAt } from './race.js';
import { kindOf } from './moves.js';

/** A minor pentatonic, Hz, from the bottom of the wall to the top. */
export const LADDER = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];

/** The longest step of the clock (seconds) that still counts as playing on; a longer one is a seek. */
export const MAX_STEP = 0.5;

/** Every fixed number of the sound design, in seconds, Hz and linear gain. */
export const RECIPES = Object.freeze({
  master: { gain: 0.8 },
  compressor: { threshold: -18, ratio: 4, attack: 0.005, release: 0.25 },
  room: {
    sines: [55, 55.6],
    triangle: 110,
    triangleGain: 0.25, // −12 dB against the sines
    lowpass: 220,
    q: 0.7,
    gain: 0.1,
    fadeIn: 2.5,
    fadeOut: 1.2,
    drift: { low: 180, high: 260, rate: 0.08 },
    noise: { bandpass: 900, q: 0.5, gain: 0.015 },
  },
  bell: { attack: 0.004, decay: 0.9 },
  fall: {
    glide: { from: 220, to: 55, seconds: 0.7, gain: 0.2, fade: 0.9 },
    landing: { at: 0.65, lowpass: 120, gain: 0.25, decay: 0.08 },
  },
  lights: {
    noise: { from: 2000, to: 200, seconds: 0.6, gain: 0.12 },
    thump: { from: 80, to: 40, seconds: 0.5, gain: 0.18 },
  },
  holdFound: { type: 'triangle', freq: 1320, attack: 0.003, decay: 0.06, gain: 0.1 },
  holdFoundBell: { gain: 0.1, gap: 0.035, most: 12 },
  top: { freqs: [440, 659.25, 880], gain: 0.1, attack: 0.01, decay: 1.6 },
});

/**
 * The ladder note for a height on the route.
 * @param {number} heightFraction - 0 at the start hold, 1 at the top (held to 0..1)
 * @returns {number | null} Hz, or null when the height is not a number
 */
export function ladderNote(heightFraction) {
  if (typeof heightFraction !== 'number' || !Number.isFinite(heightFraction)) return null;
  const h = Math.min(1, Math.max(0, heightFraction));
  return LADDER[Math.round(h * (LADDER.length - 1))];
}

/**
 * The bell for a hand reaching a hold: yours a glass bell an octave up, the ghost's the note
 * itself, quieter, muffled and echoed.
 * @param {number} heightFraction
 * @param {'you' | 'ghost'} who
 * @returns {{voices: Array<{type: string, freq: number, gain: number}>, attack: number, decay: number, lowpass: number | null, delay: {time: number, feedback: number} | null} | null}
 */
export function touchVoices(heightFraction, who) {
  const note = ladderNote(heightFraction);
  if (note === null || (who !== 'you' && who !== 'ghost')) return null;
  const { attack, decay } = RECIPES.bell;
  if (who === 'you') {
    return { voices: [{ type: 'sine', freq: note * 2, gain: 0.18 }, { type: 'sine', freq: note * 5.52, gain: 0.05 }], attack, decay, lowpass: null, delay: null };
  }
  return { voices: [{ type: 'sine', freq: note, gain: 0.08 }], attack, decay, lowpass: 1200, delay: { time: 0.09, feedback: 0.3 } };
}

/**
 * The noise sweep when the lead changes: up when you take it, down when the ghost does.
 * @param {'you' | 'ghost'} who - who took the lead
 * @returns {{from: number, to: number, peak: number, q: number, sweep: number, rise: number, fall: number, length: number} | null}
 */
export function overtakeSweep(who) {
  const shape = { q: 1.2, sweep: 0.35, rise: 0.12, fall: 0.38, length: 0.6 };
  if (who === 'you') return { from: 300, to: 2400, peak: 0.22, ...shape };
  if (who === 'ghost') return { from: 2400, to: 300, peak: 0.16, ...shape };
  return null;
}

/**
 * The notes for a whole colour found at once: one per hold, lowest first, 35 ms apart, 12 at most.
 * @param {number[]} heights - each hold's height on the route, 0..1
 * @returns {Array<{at: number, freq: number}>} at: seconds after the first note
 */
export function holdFoundNotes(heights) {
  if (!Array.isArray(heights)) return [];
  const { gap, most } = RECIPES.holdFoundBell;
  return heights
    .filter((h) => typeof h === 'number' && Number.isFinite(h))
    .sort((a, b) => a - b)
    .slice(0, most)
    .map((h, i) => ({ at: i * gap, freq: ladderNote(h) }));
}

/**
 * Each hold's height on the route, for its note.
 * @param {Array<{bbox?: {y0: number, y1: number}}>} holds - boxes as fractions of the frame
 * @param {{low: number, high: number} | null} range - frame y of the start (low) and the top (high); null: up the picture
 * @returns {number[]} 0 at the start, 1 at the top (holds without a box are left out)
 */
export function holdHeights(holds, range) {
  if (!Array.isArray(holds)) return [];
  const span = range && range.low !== range.high ? range : { low: 1, high: 0 };
  return holds
    .filter((h) => h && h.bbox && Number.isFinite(h.bbox.y0) && Number.isFinite(h.bbox.y1))
    .map((h) => (span.low - (h.bbox.y0 + h.bbox.y1) / 2) / (span.low - span.high));
}

/**
 * The moments a hand reaches a hold, from a clip's contacts.
 * @param {Array<{limb: string, holdId: number, start: number}> | null} contacts - clip times
 * @param {number} start - the clip's start marker
 * @param {Array<{t: number, height: number}>} path - the clip's height path (seconds since start)
 * @param {{firstOnly?: boolean}} [opts] - firstOnly: only the first reach of each hold
 * @returns {Array<{t: number, height: number}>} sorted by t, seconds since the start marker
 */
export function touchList(contacts, start, path, opts = {}) {
  if (!Array.isArray(contacts)) return [];
  const seen = new Set();
  const out = [];
  for (const c of [...contacts].sort((a, b) => a.start - b.start)) {
    if (kindOf(c.limb) !== 'hand') continue;
    if (opts.firstOnly && seen.has(c.holdId)) continue;
    seen.add(c.holdId);
    const t = c.start - start;
    out.push({ t, height: heightAt(path || [], t) });
  }
  return out;
}

/**
 * When you reach the last hold: the first hand on the highest hold of the route.
 * @param {Array<{limb: string, holdId: number, start: number}> | null} contacts - clip times
 * @param {number} start - the clip's start marker
 * @param {Array<{id: number, bbox?: {y0: number, y1: number}}> | null} holds - boxes as fractions of the frame
 * @returns {number | null} seconds since the start marker, or null when no hand reaches the top hold
 */
export function topTouchTime(contacts, start, holds) {
  if (!Array.isArray(contacts) || !Array.isArray(holds)) return null;
  const boxed = holds.filter((h) => h && h.bbox && Number.isFinite(h.bbox.y0) && Number.isFinite(h.bbox.y1));
  if (boxed.length === 0) return null;
  const middle = (h) => h.bbox.y0 + h.bbox.y1;
  const topY = Math.min(...boxed.map(middle));
  const top = new Set(boxed.filter((h) => middle(h) === topY).map((h) => h.id));
  let first = null;
  for (const c of contacts) {
    if (kindOf(c.limb) !== 'hand' || !top.has(c.holdId)) continue;
    if (first === null || c.start < first) first = c.start;
  }
  return first === null ? null : first - start;
}

/**
 * Where the room tone should go: up while playing, down on pause; the hiss only in Lights out.
 * @param {boolean} isPlaying
 * @param {boolean} lightsOut
 * @returns {{gain: number, seconds: number, noise: number}} target gains and the ramp time
 */
export function roomToneLevel(isPlaying, lightsOut) {
  const r = RECIPES.room;
  if (!isPlaying) return { gain: 0, seconds: r.fadeOut, noise: 0 };
  return { gain: r.gain, seconds: r.fadeIn, noise: lightsOut ? r.noise.gain : 0 };
}

const crossed = (list, from, to) => list.filter((x) => x.t > from && x.t <= to);
const forward = (from, to) => to > from && to - from <= MAX_STEP;

/**
 * Which sounds to play between two looks at the race.
 * @param {{playing: boolean, you: number, ghost: number, leader: string | null, fallen: boolean, lightsOut: boolean} | null} prev - the last look (null on the first)
 * @param {{playing: boolean, you: number, ghost: number, leader: string | null, fallen: boolean, lightsOut: boolean}} next
 *   you, ghost: seconds since each start marker; leader: the chip's 'you' | 'ghost' | 'level' | 'fell'
 * @param {{touches: {you: Array<{t: number, height: number}>, ghost: Array<{t: number, height: number}>}, topTime: number | null} | null} route
 * @returns {Array<{cue: 'lights' | 'touch' | 'overtake' | 'fall' | 'top', who?: 'you' | 'ghost', height?: number}>}
 */
export function cuesBetween(prev, next, route) {
  if (!prev || !next) return [];
  const cues = [];
  if (next.lightsOut && !prev.lightsOut) cues.push({ cue: 'lights' });
  if (!prev.playing || !next.playing) return cues;
  const touches = route && route.touches ? route.touches : { you: [], ghost: [] };
  const timed = [];
  if (forward(prev.you, next.you)) {
    for (const x of crossed(touches.you || [], prev.you, next.you)) timed.push({ t: x.t, cue: { cue: 'touch', who: 'you', height: x.height } });
  }
  if (forward(prev.ghost, next.ghost)) {
    for (const x of crossed(touches.ghost || [], prev.ghost, next.ghost)) timed.push({ t: x.t, cue: { cue: 'touch', who: 'ghost', height: x.height } });
  }
  timed.sort((a, b) => a.t - b.t);
  cues.push(...timed.map((x) => x.cue));
  const lead = next.leader;
  if (lead !== prev.leader && (lead === 'you' || lead === 'ghost') && prev.leader !== 'fell' && prev.leader !== null && prev.leader !== undefined) {
    cues.push({ cue: 'overtake', who: lead });
  }
  if (next.fallen && !prev.fallen) cues.push({ cue: 'fall' });
  const top = route ? route.topTime : null;
  if (typeof top === 'number' && forward(prev.you, next.you) && top > prev.you && top <= next.you) cues.push({ cue: 'top' });
  return cues;
}
