/**
 * Find holds from one tap: grow the tapped hold, then find every hold of the same colour.
 * Pure: takes pixels, returns plain data.
 */
import { growRegion } from './region.js';
import { findColourClusters } from './colour-cluster.js';
import { maskToOutline } from './outline.js';

/**
 * Average colour of the 3×3 block around a point.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} img - RGBA
 * @param {number} x - pixel
 * @param {number} y - pixel
 * @returns {string} '#rrggbb'
 */
export function sampleColour(img, x, y) {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const sx = x + dx;
      const sy = y + dy;
      if (sx >= 0 && sx < img.width && sy >= 0 && sy < img.height) {
        const i = (sy * img.width + sx) * 4;
        r += img.data[i];
        g += img.data[i + 1];
        b += img.data[i + 2];
        n++;
      }
    }
  }
  const hex = (v) => Math.round(v / n).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/**
 * A plain colour name for a '#rrggbb' colour, used in messages like "9 yellow holds found".
 * @param {string} hex
 * @returns {string}
 */
export function colourName(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const saturation = max === 0 ? 0 : (max - min) / max;
  if (saturation < 0.2) {
    if (max > 200) return 'white';
    if (max < 60) return 'black';
    return 'grey';
  }
  if (r > g && r > b) {
    if (g > b * 1.5) return g > r * 0.6 ? 'yellow' : 'orange';
    return 'red';
  }
  if (g > r && g > b) return b > r * 1.3 ? 'teal' : 'green';
  if (b > r && b > g) return r > g * 1.2 ? 'purple' : 'blue';
  return 'mixed';
}

/**
 * Find the tapped hold and every hold of a similar colour.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} img - RGBA at working size (640 wide)
 * @param {number} fx - tap position as a fraction of the width
 * @param {number} fy - tap position as a fraction of the height
 * @param {number} tolerance - how much colour to include, 0..100
 * @param {number} firstId - id given to the first hold found
 * @returns {{holds: Array<object>, colour: string} | {error: 'tooSmall' | 'noOutline'}} holds in the spec's
 *   hold shape (outline and bbox as fractions of the frame), or an error name
 */
export function findHoldsAtTap(img, fx, fy, tolerance, firstId) {
  const x = Math.floor(fx * img.width);
  const y = Math.floor(fy * img.height);
  if (x < 0 || x >= img.width || y < 0 || y >= img.height) return { error: 'tooSmall' };
  const maxRadius = Math.floor(img.width / 5);
  const region = growRegion(img, x, y, { tolerance, maxRadius });
  if (region.area < 20) return { error: 'tooSmall' };

  const sampled = sampleColour(img, x, y);
  const clusters = findColourClusters(img, sampled, { tolerance, minArea: 20, maxRadius });
  const frameArea = img.width * img.height;
  const colour = colourName(sampled);
  const holds = [];
  for (const cluster of clusters) {
    const outline = maskToOutline(cluster.mask, img.width, img.height, cluster.bbox);
    if (outline.length === 0) continue;
    holds.push({
      id: firstId + holds.length,
      colour,
      seed: { x: (cluster.bbox.x0 + cluster.bbox.x1) / 2 / img.width, y: (cluster.bbox.y0 + cluster.bbox.y1) / 2 / img.height },
      tolerance,
      outline: outline.map((p) => ({ x: p.x / img.width, y: p.y / img.height })),
      area: cluster.area,
      bbox: {
        x0: cluster.bbox.x0 / img.width,
        y0: cluster.bbox.y0 / img.height,
        x1: cluster.bbox.x1 / img.width,
        y1: cluster.bbox.y1 / img.height,
      },
      sampledColour: sampled,
      tooLarge: cluster.area > frameArea * 0.04,
    });
  }
  if (holds.length === 0) return { error: 'noOutline' };
  return { holds, colour };
}
