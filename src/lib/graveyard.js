/**
 * The attempt graveyard: a list of past attempts kept in this browser, so one can be picked and
 * raced as the ghost. Each attempt is its ghost file (body path, holds, start, timings) plus the
 * date, the result and the high point. Nothing in it is a video pixel or a file name: the
 * thumbnail is drawn from the body path at the moment the hips were highest.
 */

import { parseGhost, serialiseGhost } from './ghostfile.js';
import { hipCentre } from './posetrack.js';

export const GRAVEYARD_KEY = 'ghost-route:graveyard';
export const GRAVEYARD_VERSION = 'ghost-route-graveyard/1';
/** The most attempts kept; the oldest goes first. */
export const MAX_ATTEMPTS = 12;
/** The most characters the stored list may take (a browser keeps about 5 million per site). */
export const MAX_CHARS = 1_000_000;

const WHEN = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
const num = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * One attempt, ready to keep.
 * @param {{ghostText: string, when: Date, sent: boolean, high: number}} a - ghostText from serialiseGhost; high is the share of the climb reached (0..1)
 * @returns {{id: number, when: string, sent: boolean, high: number, thumbT: number | null, ghost: object} | null} null when the ghost file cannot be read or a value is missing
 */
export function makeAttempt(a) {
  if (!a || !(a.when instanceof Date) || Number.isNaN(a.when.getTime()) || !num(a.high)) return null;
  const ghost = canonicalGhost(typeof a.ghostText === 'string' ? a.ghostText : '');
  if (!ghost) return null;
  return {
    id: 0,
    when: localStamp(a.when),
    sent: Boolean(a.sent),
    high: Math.round(Math.min(1, Math.max(0, a.high)) * 100) / 100,
    thumbT: highestMoment(parseGhost(JSON.stringify(ghost)).track),
    ghost,
  };
}

/** The ghost file read and written again, so only its known fields are kept. */
function canonicalGhost(text) {
  const parsed = parseGhost(text);
  if (!parsed) return null;
  const made = /^\d{4}-\d{2}-\d{2}$/.test(parsed.made) ? new Date(`${parsed.made}T12:00:00Z`) : new Date();
  return JSON.parse(serialiseGhost(parsed, made));
}

function localStamp(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * When the climber's hips were highest (smallest y): the moment the thumbnail shows.
 * @param {Array<{t: number, p: number[][]}>} track
 * @returns {number | null} seconds, null when the hips are never seen
 */
export function highestMoment(track) {
  if (!Array.isArray(track)) return null;
  let best = null;
  for (const f of track) {
    const hip = hipCentre(f.p);
    if (hip && (!best || hip.y < best.y)) best = { t: f.t, y: hip.y };
  }
  return best ? best.t : null;
}

/** Only the fields an attempt is made of. */
function clean(a) {
  return { id: a.id, when: a.when, sent: a.sent, high: a.high, thumbT: a.thumbT, ghost: a.ghost };
}

/**
 * Add an attempt at the top of the list, dropping the oldest ones past the count or size limit.
 * @param {Array} list - newest first
 * @param {object | null} attempt - from makeAttempt
 * @param {{maxAttempts?: number, maxChars?: number}} [limits]
 * @returns {{list: Array, kept: boolean}} kept is false (and the list unchanged) when the attempt is missing or alone too large
 */
export function addAttempt(list, attempt, limits = {}) {
  const maxAttempts = limits.maxAttempts ?? MAX_ATTEMPTS;
  const maxChars = limits.maxChars ?? MAX_CHARS;
  const old = Array.isArray(list) ? list : [];
  if (!attempt || !attempt.ghost) return { list: old, kept: false };
  const id = old.reduce((m, a) => Math.max(m, a.id), 0) + 1;
  let next = [clean({ ...attempt, id }), ...old.map(clean)].slice(0, Math.max(1, maxAttempts));
  while (next.length > 0 && serialiseGraveyard(next).length > maxChars) next = next.slice(0, -1);
  if (next.length === 0) return { list: old, kept: false };
  return { list: next, kept: true };
}

/**
 * The text kept in the browser under GRAVEYARD_KEY.
 * @param {Array} list
 * @returns {string}
 */
export function serialiseGraveyard(list) {
  return JSON.stringify({ version: GRAVEYARD_VERSION, attempts: list.map(clean) });
}

/**
 * Read the stored list. Never throws.
 * @param {string | null} text
 * @returns {Array} newest first; empty for nothing stored, another version or garbage; a broken attempt is left out
 */
export function parseGraveyard(text) {
  if (typeof text !== 'string' || text === '') return [];
  let d;
  try {
    d = JSON.parse(text);
  } catch {
    return [];
  }
  if (!d || d.version !== GRAVEYARD_VERSION || !Array.isArray(d.attempts)) return [];
  return d.attempts.filter(goodAttempt).map(clean);
}

function goodAttempt(a) {
  return Boolean(a) && Number.isInteger(a.id) && a.id > 0 && typeof a.when === 'string' && WHEN.test(a.when)
    && typeof a.sent === 'boolean' && num(a.high) && a.high >= 0 && a.high <= 1
    && (a.thumbT === null || num(a.thumbT)) && attemptGhost(a) !== null;
}

/**
 * The ghost file of an attempt, read as parseGhost reads it.
 * @param {{ghost: object} | null} attempt
 * @returns {object | null} null when the attempt or its ghost file is broken
 */
export function attemptGhost(attempt) {
  if (!attempt || !attempt.ghost || typeof attempt.ghost !== 'object') return null;
  return parseGhost(JSON.stringify(attempt.ghost));
}
