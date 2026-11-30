/**
 * The guided first run: which of the three hints shows, given what the user has done so far.
 * Shown only on the user's own video (never on the demo), and never again once dismissed or finished.
 */

/** The browser key that remembers the hints are done. */
export const HINTS_KEY = 'ghost-route:hints';
/** The value stored under HINTS_KEY once the hints were dismissed or finished. */
export const HINTS_DONE = 'done';

/**
 * @param {{done: boolean, ownVideo: boolean, holds: number, ghost: boolean, played: boolean} | null | undefined} s
 *   done: dismissed or finished before; ownVideo: the main clip is the user's own (not the demo);
 *   holds: how many holds are tapped; ghost: an earlier attempt is loaded; played: playback has started
 * @returns {1 | 2 | 3 | null} 1 "Tap a hold", 2 "Load an earlier attempt", 3 "Press play"; null for no hint
 */
export function hintStep(s) {
  if (!s || s.done || !s.ownVideo || s.played) return null;
  if (!(s.holds > 0)) return 1;
  if (!s.ghost) return 2;
  return 3;
}

/**
 * @param {unknown} stored - what the browser holds under HINTS_KEY
 * @returns {boolean} true when the hints were dismissed or finished before
 */
export function hintsDone(stored) {
  return stored === HINTS_DONE;
}
