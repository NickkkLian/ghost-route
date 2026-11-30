import { growRegion } from './region.js';

/**
 * Find all holds of similar colour on the wall.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} img
 * @param {string} targetColour  '#rrggbb'
 * @param {{tolerance: number, minArea: number, maxRadius: number}} opts
 * @returns {Array<{mask: Uint8Array, area: number, bbox: {x0, y0, x1, y1}}>}  one per hold found, sorted by area descending
 */
export function findColourClusters(img, targetColour, opts) {
  const { tolerance = 30, minArea = 20, maxRadius = 100 } = opts;
  const { data, width, height } = img;
  
  // Parse target colour
  const targetR = parseInt(targetColour.slice(1, 3), 16);
  const targetG = parseInt(targetColour.slice(3, 5), 16);
  const targetB = parseInt(targetColour.slice(5, 7), 16);
  
  // Create a map of all pixels matching the target colour
  const matchMask = new Uint8Array(width * height);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx + 0];
      const g = data[idx + 1];
      const b = data[idx + 2];
      
      // Weighted RGB distance
      const dr = r - targetR;
      const dg = g - targetG;
      const db = b - targetB;
      const dist = Math.sqrt(2 * dr * dr + 4 * dg * dg + 3 * db * db) / 3;
      
      if (dist <= tolerance) {
        matchMask[y * width + x] = 1;
      }
    }
  }
  
  // Find connected components in the match mask. The pixels of a component are collected in
  // one shared list, and a mask is only made for components that are big enough to keep
  // (a wall photo has thousands of specks that would each need a full-size mask).
  const visited = new Uint8Array(width * height);
  const list = new Int32Array(width * height);
  const clusters = [];
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      
      if (matchMask[idx] && !visited[idx]) {
        let head = 0;
        let tail = 0;
        list[tail++] = idx;
        visited[idx] = 1;
        
        let x0 = x, y0 = y, x1 = x, y1 = y;
        
        while (head < tail) {
          const p = list[head++];
          const cx = p % width;
          const cy = (p - cx) / width;
          
          x0 = Math.min(x0, cx);
          y0 = Math.min(y0, cy);
          x1 = Math.max(x1, cx);
          y1 = Math.max(y1, cy);
          
          // Check if this cluster is getting too large (exceeds maxRadius)
          if (x1 - x0 > maxRadius * 2 || y1 - y0 > maxRadius * 2) {
            break;
          }
          
          // Check 8-neighbors
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              
              const nx = cx + dx;
              const ny = cy + dy;
              
              if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                const ni = ny * width + nx;
                if (matchMask[ni] && !visited[ni]) {
                  visited[ni] = 1;
                  list[tail++] = ni;
                }
              }
            }
          }
        }
        
        // A patch cut off at the size limit keeps the pixels already queued at its edge, so its
        // box must take them in too
        for (let k = head; k < tail; k++) {
          const cx = list[k] % width;
          const cy = (list[k] - cx) / width;
          x0 = Math.min(x0, cx);
          y0 = Math.min(y0, cy);
          x1 = Math.max(x1, cx);
          y1 = Math.max(y1, cy);
        }
        
        // Only keep clusters that meet minimum area
        if (tail >= minArea) {
          const clusterMask = new Uint8Array(width * height);
          for (let k = 0; k < tail; k++) clusterMask[list[k]] = 1;
          clusters.push({
            mask: clusterMask,
            area: tail,
            bbox: { x0, y0, x1, y1 }
          });
        }
      }
    }
  }
  
  // Sort by area descending
  clusters.sort((a, b) => b.area - a.area);
  
  // Return at most 20 largest
  return clusters.slice(0, 20);
}
