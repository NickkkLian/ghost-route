/**
 * Grow a colour region from a seed pixel.
 * BFS flood fill with perceptual colour distance.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} img  RGBA at working size (640 wide)
 * @param {number} seedX
 * @param {number} seedY
 * @param {{tolerance: number, maxRadius: number}} opts
 * @returns {{mask: Uint8Array, area: number, bbox: {x0: number, y0: number, x1: number, y1: number}}}
 */
export function growRegion(img, seedX, seedY, opts) {
  const { tolerance = 30, maxRadius = 100 } = opts;
  const { data, width, height } = img;
  
  // Check seed is in bounds
  if (seedX < 0 || seedX >= width || seedY < 0 || seedY >= height) {
    return { mask: new Uint8Array(0), area: 0, bbox: { x0: 0, y0: 0, x1: 0, y1: 0 } };
  }
  
  // Get seed colour: average of 3×3 block
  let rSum = 0, gSum = 0, bSum = 0, count = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = seedX + dx;
      const y = seedY + dy;
      if (x >= 0 && x < width && y >= 0 && y < height) {
        const idx = (y * width + x) * 4;
        rSum += data[idx + 0];
        gSum += data[idx + 1];
        bSum += data[idx + 2];
        count++;
      }
    }
  }
  const seedR = rSum / count;
  const seedG = gSum / count;
  const seedB = bSum / count;
  
  // BFS flood fill
  const mask = new Uint8Array(width * height);
  const queue = [[seedX, seedY]];
  mask[seedY * width + seedX] = 1;
  
  let area = 0;
  let x0 = seedX, y0 = seedY, x1 = seedX, y1 = seedY;
  
  const maxRadiusSq = maxRadius * maxRadius;
  
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    area++;
    
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
    
    // Check 4-neighbors
    const neighbors = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    
    for (const [nx, ny] of neighbors) {
      // Bounds check
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      
      // Already visited
      if (mask[ny * width + nx]) continue;
      
      // Distance from seed check
      const dx = nx - seedX;
      const dy = ny - seedY;
      if (dx * dx + dy * dy > maxRadiusSq) continue;
      
      // Colour similarity check (weighted Euclidean distance in RGB)
      const idx = (ny * width + nx) * 4;
      const r = data[idx + 0];
      const g = data[idx + 1];
      const b = data[idx + 2];
      
      const dr = r - seedR;
      const dg = g - seedG;
      const db = b - seedB;
      
      // Weighted RGB distance (green has more weight for human perception)
      const dist = Math.sqrt(2 * dr * dr + 4 * dg * dg + 3 * db * db) / 3;
      
      if (dist <= tolerance) {
        mask[ny * width + nx] = 1;
        queue.push([nx, ny]);
      }
    }
  }
  
  // Morphological operations: close (dilate then erode) to fill small holes
  // then open (erode then dilate) to remove small spurs
  // Only apply if area is large enough (more than 9 pixels)
  let final = mask;
  if (area > 9) {
    const cleaned = morphClose(mask, width, height);
    final = morphOpen(cleaned, width, height);
  }
  
  // Recompute area and bbox after morphology
  area = 0;
  x0 = width;
  y0 = height;
  x1 = 0;
  y1 = 0;
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (final[y * width + x]) {
        area++;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
  }
  
  if (area === 0) {
    return { mask: new Uint8Array(0), area: 0, bbox: { x0: 0, y0: 0, x1: 0, y1: 0 } };
  }
  
  return { mask: final, area, bbox: { x0, y0, x1, y1 } };
}

/**
 * Morphological closing: dilate then erode (fills holes)
 */
function morphClose(mask, width, height) {
  const dilated = dilate(mask, width, height);
  return erode(dilated, width, height);
}

/**
 * Morphological opening: erode then dilate (removes spurs)
 */
function morphOpen(mask, width, height) {
  const eroded = erode(mask, width, height);
  return dilate(eroded, width, height);
}

/**
 * Dilate: expand mask by 1 pixel
 */
function dilate(mask, width, height) {
  const result = new Uint8Array(width * height);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (mask[idx]) {
        result[idx] = 1;
        // Set 8-neighbors
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              result[ny * width + nx] = 1;
            }
          }
        }
      }
    }
  }
  
  return result;
}

/**
 * Erode: shrink mask by 1 pixel
 */
function erode(mask, width, height) {
  const result = new Uint8Array(width * height);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (!mask[idx]) continue;
      
      // Check if all 8-neighbors are set
      let allSet = true;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) {
            allSet = false;
            break;
          }
          if (!mask[ny * width + nx]) {
            allSet = false;
            break;
          }
        }
        if (!allSet) break;
      }
      
      if (allSet) {
        result[idx] = 1;
      }
    }
  }
  
  return result;
}
