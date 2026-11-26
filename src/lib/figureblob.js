/**
 * Clean a figure mask and find the highest point of the climber.
 * Small specks are dropped, and so is any blob much smaller than the largest (a stray patch that is
 * not joined to the body); the largest connected blob is taken as the climber.
 */

/** A blob smaller than this share of the largest one is a stray patch, not part of the climber. */
export const STRAY_SHARE = 0.15;

/**
 * Keep only blobs of at least minArea pixels and report where the largest blob starts.
 * @param {Uint8Array} mask - alpha values, one per pixel (0 = background)
 * @param {number} width
 * @param {number} height
 * @param {number} [minArea=40] - blobs with fewer pixels are removed
 * @returns {{mask: Uint8Array, area: number, top: {x: number, y: number} | null, bodyTop: {x: number, y: number} | null}}
 *   cleaned mask, share of the frame covered (0..1), the highest point of the largest
 *   blob as fractions of the frame (null when no blob is left), and the top of the body
 *   (see bodyTop: the reach of an arm does not count)
 */
export function cleanFigure(mask, width, height, minArea = 40) {
  const total = width * height;
  const label = new Int32Array(total);
  const stack = new Int32Array(total);
  const sizes = [0];
  const tops = [null];
  let next = 0;

  for (let start = 0; start < total; start++) {
    if (mask[start] === 0 || label[start] !== 0) continue;
    next++;
    let size = 0;
    let sp = 0;
    stack[sp++] = start;
    label[start] = next;
    let topY = height;
    let topXSum = 0;
    let topXCount = 0;
    while (sp > 0) {
      const p = stack[--sp];
      const x = p % width;
      const y = (p - x) / width;
      size++;
      if (y < topY) {
        topY = y;
        topXSum = x;
        topXCount = 1;
      } else if (y === topY) {
        topXSum += x;
        topXCount++;
      }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const q = ny * width + nx;
          if (mask[q] !== 0 && label[q] === 0) {
            label[q] = next;
            stack[sp++] = q;
          }
        }
      }
    }
    sizes.push(size);
    tops.push({ x: topXSum / topXCount, y: topY });
  }

  const cleaned = new Uint8Array(total);
  let kept = 0;
  let largest = 0;
  for (let l = 1; l <= next; l++) {
    if (sizes[l] >= minArea && (largest === 0 || sizes[l] > sizes[largest])) largest = l;
  }
  const floor = largest === 0 ? Infinity : Math.max(minArea, sizes[largest] * STRAY_SHARE);
  for (let l = 1; l <= next; l++) if (sizes[l] >= floor) kept += sizes[l];
  for (let i = 0; i < total; i++) {
    if (label[i] !== 0 && sizes[label[i]] >= floor) cleaned[i] = mask[i];
  }

  const top = largest === 0 ? null : { x: (tops[largest].x + 0.5) / width, y: tops[largest].y / height };
  return { mask: cleaned, area: kept / total, top, bodyTop: largest === 0 ? null : bodyTop(cleaned, width, height) };
}

/** A row belongs to the body once it is this share of the figure's median row width (an arm is about a third of it, a head about a whole one). */
export const BODY_ROW_SHARE = 0.5;
/** ... and this many rows in a row must be that wide. */
export const BODY_ROWS = 3;

/**
 * The top of the climber's body: the first row from the top that is as wide as a body part and not
 * as thin as an arm. A hand reaching up to a hold is the highest point of the silhouette but not
 * the climber's height: the height trace followed the arm and jumped when the hand reached.
 * @param {Uint8Array} mask - cleaned mask
 * @param {number} width
 * @param {number} height
 * @returns {{x: number, y: number} | null} fractions of the frame, null for an empty mask
 */
export function bodyTop(mask, width, height) {
  const rows = new Int32Array(height);
  for (let i = 0; i < mask.length; i++) if (mask[i] !== 0) rows[(i / width) | 0]++;
  const used = Array.from(rows).filter((n) => n > 0).sort((a, b) => a - b);
  if (used.length === 0) return null;
  const need = Math.max(2, used[used.length >> 1] * BODY_ROW_SHARE);
  let y = rows.findIndex((n, r) => {
    for (let k = 0; k < BODY_ROWS; k++) if ((rows[r + k] ?? 0) < need) return false;
    return true;
  });
  if (y < 0) y = rows.findIndex((n) => n > 0); // a figure with no wide rows (a sliver): its highest point
  let sx = 0;
  let n = 0;
  for (let x = 0; x < width; x++) if (mask[y * width + x] !== 0) { sx += x; n++; }
  return { x: (sx / n + 0.5) / width, y: y / height };
}

/**
 * The centre of a figure mask: the average position of every pixel in it.
 * @param {Uint8Array} mask - alpha values, one per pixel (0 = background)
 * @param {number} width
 * @param {number} height
 * @returns {{x: number, y: number} | null} fractions of the frame, or null for an empty mask
 */
export function maskCentroid(mask, width, height) {
  let n = 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === 0) continue;
    n++;
    sx += i % width;
    sy += Math.floor(i / width);
  }
  return n === 0 ? null : { x: (sx / n + 0.5) / width, y: (sy / n + 0.5) / height };
}
