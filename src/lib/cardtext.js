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
