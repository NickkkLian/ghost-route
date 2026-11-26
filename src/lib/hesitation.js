/**
 * Hesitation: how long a climber stayed on each hold. Time is counted once even when a hand and a
 * foot were on the hold together.
 */

/**
 * @param {Array<{holdId: number, start: number, end: number}>} contacts
 * @returns {Map<number, number>} seconds on each hold
 */
export function computeHesitation(contacts) {
  const byHold = new Map();
  for (const c of contacts) {
    if (!byHold.has(c.holdId)) byHold.set(c.holdId, []);
    byHold.get(c.holdId).push([c.start, c.end]);
  }
  const out = new Map();
  for (const [id, spans] of byHold) {
    spans.sort((a, b) => a[0] - b[0]);
    let total = 0;
    let [s, e] = spans[0];
    for (let i = 1; i < spans.length; i++) {
      if (spans[i][0] <= e) e = Math.max(e, spans[i][1]);
      else {
        total += e - s;
        [s, e] = spans[i];
      }
    }
    total += e - s;
    out.set(id, total);
  }
  return out;
}
