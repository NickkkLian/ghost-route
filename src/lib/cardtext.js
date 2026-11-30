/** Words for the route card. */

/**
 * The result line on the card.
 * @param {{yourTime: number, ghostTime: number | null, ghostReached: boolean, colour: string, hasGhost: boolean, ghostFell?: boolean}} r
 *   yourTime and ghostTime: seconds each took to reach your high point; ghostFell: the ghost came off the wall
 */
export function resultLine(r) {
  if (!r.hasGhost) return `${r.colour.charAt(0).toUpperCase()}${r.colour.slice(1)} route in ${r.yourTime.toFixed(1)} s`;
  if (r.ghostFell) return 'Beat my ghost: it fell before the top';
  if (!r.ghostReached) return 'I climbed higher than my ghost';
  const gap = r.ghostTime - r.yourTime;
  if (gap > 0.15) return `Beat my ghost by ${gap.toFixed(1)} s`;
  if (gap < -0.15) return `My ghost is still ${Math.abs(gap).toFixed(1)} s ahead`;
  return 'Level with my ghost';
}

const TAGS = ['jug', 'crimp', 'sloper', 'pinch', 'foot'];

/**
 * A type tag as it reads on screen and on the card.
 * @param {string | null | undefined} tag
 * @returns {string} "Crimp"; empty for an unknown tag
 */
export function tagWord(tag) {
  return TAGS.includes(tag) ? `${tag.charAt(0).toUpperCase()}${tag.slice(1)}` : '';
}

/**
 * The labels the route card draws beside the holds: the reach number of every hold you reached
 * (when there is move data) and the type tag the user chose.
 * @param {Array<{id: number, tag?: string}> | null} holds
 * @param {{reachOrder: Map<number, number>, numbered: Set<number>} | null} numbering - from the beta breakdown
 * @returns {Array<{id: number, number: number | null, tag: string | null}>} in hold order; holds with neither are left out
 */
export function holdLabels(holds, numbering) {
  if (!Array.isArray(holds)) return [];
  const out = [];
  for (const h of holds) {
    const number = numbering && numbering.numbered.has(h.id) && numbering.reachOrder.has(h.id) ? numbering.reachOrder.get(h.id) : null;
    const tag = TAGS.includes(h.tag) ? h.tag : null;
    if (number !== null || tag !== null) out.push({ id: h.id, number, tag });
  }
  return out;
}
