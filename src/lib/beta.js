/**
 * Beta breakdown: from two pose tracks and the holds, work out the move list, the time spent on
 * each hold, the order the holds were reached in, and the biggest swing between the two climbs.
 */

import { buildMoves, matchMoves, biggestLoss, moveWords, kindOf } from './moves.js';
import { computeHesitation } from './hesitation.js';

/** A move this far before the climb's start marker belongs to the warm-up, not to the climb (seconds). */
const BEFORE_START = 0.25;

/**
 * @param {{main: Array, ghost: Array | null}} tracks - pose tracks (frames { t, p })
 * @param {Array<{id: number}>} holds
 * @param {{aspect: number, yourStart: number, ghostStart: number, fell: boolean, ghostFell?: number | null}} opts - ghostFell: seconds after the ghost's start marker where it came off the wall (nothing after it counts)
 * @returns {{
 *   yourMoves: Array, ghostMoves: Array, rows: Array, contacts: {main: Array, ghost: Array},
 *   hesitation: {you: Map<number, number>, ghost: Map<number, number>}, reachOrder: Map<number, number>, numbered: Set<number>, swing: object | null
 * }}
 */
export function computeBeta(tracks, holds, opts) {
  const mine = buildMoves(tracks.main || [], holds, { aspect: opts.aspect, from: opts.yourStart });
  const theirs = tracks.ghost
    ? buildMoves(tracks.ghost, holds, {
        aspect: opts.aspect,
        from: opts.ghostStart,
        until: opts.ghostFell === null || opts.ghostFell === undefined ? undefined : opts.ghostStart + opts.ghostFell,
      })
    : { moves: [], contacts: [] };
  const keep = (list, start) => {
    const moves = list.moves.filter((m) => m.time >= start - BEFORE_START).map((m, i) => ({ ...m, id: i + 1 }));
    const contacts = list.contacts.filter((c) => c.start >= start - BEFORE_START);
    return { moves, contacts };
  };
  const a = keep(mine, opts.yourStart);
  const b = keep(theirs, opts.ghostStart);

  // holds numbered in the order you first reached them; the ones you never reached follow, in list order
  const reachOrder = new Map();
  for (const m of a.moves) if (!reachOrder.has(m.holdId)) reachOrder.set(m.holdId, reachOrder.size + 1);
  for (const h of holds) if (!reachOrder.has(h.id)) reachOrder.set(h.id, reachOrder.size + 1);

  const matched = tracks.ghost
    ? matchMoves(a.moves, b.moves, { yourStart: opts.yourStart, ghostStart: opts.ghostStart, fell: opts.fell })
    : a.moves.map((m) => ({ ...m, yourTime: m.time - opts.yourStart, ghostTime: null, gap: null, state: 'solo' }));
  // a hold taken again later keeps its number but not its name: "Hand to hold 2 again", then "for the 3rd time"
  const seenWords = new Map();
  const rows = matched.map((m) => {
    const base = moveWords({ limb: m.limb, holdNumber: reachOrder.get(m.holdId) });
    const n = (seenWords.get(`${kindOf(m.limb)}:${m.holdId}`) || 0) + 1;
    seenWords.set(`${kindOf(m.limb)}:${m.holdId}`, n);
    return { ...m, holdNumber: reachOrder.get(m.holdId), words: n === 1 ? base : n === 2 ? `${base} again` : `${base} for the ${ordinal(n)} time` };
  });
  // the holds the lists (moves, time on each hold, trace gutter) mention: only these carry a number on the picture
  const hesitation = { you: computeHesitation(a.contacts), ghost: computeHesitation(b.contacts) };
  const numbered = new Set(rows.map((r) => r.holdId));
  for (const [id, seconds] of hesitation.you) if (seconds > 0) numbered.add(id);
  return {
    yourMoves: a.moves,
    ghostMoves: b.moves,
    rows,
    contacts: { main: a.contacts, ghost: b.contacts },
    hesitation,
    reachOrder,
    numbered,
    swing: biggestLoss(rows),
  };
}

/**
 * The rows of the time-on-each-hold block: the holds you stayed on, by the numbers on the picture.
 * @param {{hesitation: {you: Map<number, number>, ghost: Map<number, number>}, reachOrder: Map<number, number>}} beta
 * @param {boolean} hasGhost - without a ghost the rows carry only your time (ghost: null)
 * @returns {Array<{number: number, you: number, ghost: number | null}>}
 */
export function holdTimeRows(beta, hasGhost) {
  return [...beta.hesitation.you]
    .filter(([, seconds]) => seconds > 0)
    .map(([id, seconds]) => ({ number: beta.reachOrder.get(id), you: seconds, ghost: hasGhost ? beta.hesitation.ghost.get(id) || 0 : null }))
    .sort((a, b) => a.number - b.number);
}

function ordinal(n) {
  const v = n % 100;
  const suffix = v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return `${n}${suffix}`;
}

/**
 * The words for a gap, as shown in the moves list.
 * @param {{state: string, gap: number | null}} row
 * @returns {{text: string, kind: 'you' | 'ghost' | 'quiet' | 'fell'}}
 */
export function gapWords(row) {
  if (row.state === 'level') return { text: 'level', kind: 'quiet' };
  if (row.state === 'fell') return { text: 'fell', kind: 'fell' };
  if (row.state === 'none') return { text: 'no ghost', kind: 'quiet' };
  if (row.state === 'solo' || row.gap === null) return { text: '', kind: 'quiet' };
  const s = Math.abs(row.gap).toFixed(1);
  return row.gap > 0 ? { text: `+${s} s`, kind: 'you' } : { text: `−${s} s`, kind: 'ghost' };
}

/**
 * The sentence for the biggest swing.
 * @param {{index: number, change: number} | null} swing
 * @returns {string}
 */
export function swingSentence(swing) {
  if (!swing || Math.abs(swing.change) < 0.3) return '';
  const s = Math.abs(swing.change).toFixed(1);
  return swing.change > 0 ? `Your ghost lost ${s} s on move ${swing.index + 1}.` : `You lost ${s} s on move ${swing.index + 1}.`;
}
