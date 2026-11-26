/**
 * Turn a mask into an ordered border polygon.
 * Moore-neighbour border tracing, then Ramer-Douglas-Peucker simplification.
 * @param {Uint8Array} mask
 * @param {number} width
 * @param {number} height
 * @param {{x0: number, y0: number, x1: number, y1: number}} bbox
 * @returns {Array<{x: number, y: number}>}  points around border, simplified
 */
export function maskToOutline(mask, width, height, bbox) {
  if (!mask || mask.length === 0) {
    return [];
  }
  
  // Find all connected components and pick the largest
  const components = findConnectedComponents(mask, width, height);
  if (components.length === 0) {
    return [];
  }
  
  // Pick largest component
  let largestComp = components[0];
  let largestSize = 0;
  for (const comp of components) {
    if (comp.length > largestSize) {
      largestSize = comp.length;
      largestComp = comp;
    }
  }
  
  // Create a mask for just the largest component
  const compMask = new Uint8Array(width * height);
  for (const idx of largestComp) {
    compMask[idx] = 1;
  }
  
  // Trace border of this component
  const border = traceBorder(compMask, width, height, bbox, largestSize);
  
  if (border.length === 0) {
    return [];
  }
  
  // Simplify with Ramer-Douglas-Peucker
  const simplified = rdpSimplify(border, 1.2);
  
  return simplified;
}

/**
 * Find connected components in mask
 */
function findConnectedComponents(mask, width, height) {
  const visited = new Uint8Array(width * height);
  const components = [];
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (mask[idx] && !visited[idx]) {
        const queue = [idx];
        visited[idx] = 1;
        let head = 0;
        
        while (head < queue.length) {
          const i = queue[head++];
          const cx = i % width;
          const cy = (i - cx) / width;
          
          // Check 8-neighbors
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nx = cx + dx;
              const ny = cy + dy;
              if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                const ni = ny * width + nx;
                if (mask[ni] && !visited[ni]) {
                  visited[ni] = 1;
                  queue.push(ni);
                }
              }
            }
          }
        }
        
        components.push(queue);
      }
    }
  }
  
  return components;
}

// Neighbours clockwise from up: up, up-right, right, down-right, down, down-left, left, up-left
const DIRS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

/**
 * Trace the border of one blob with the Moore-neighbour method.
 * Starts at the topmost-leftmost pixel and walks clockwise. The walk stops when it
 * arrives at a pixel in a state it has been in before, so it cannot run forever.
 * @param {Uint8Array} mask - only the blob to trace
 * @param {number} width
 * @param {number} height
 * @param {{x0: number, y0: number, x1: number, y1: number}} bbox
 * @param {number} pixelCount - number of mask pixels, bounds the walk
 * @returns {Array<{x: number, y: number}>} border pixels in order
 */
function traceBorder(mask, width, height, bbox, pixelCount) {
  let startX = -1, startY = -1;
  
  for (let y = bbox.y0; y <= bbox.y1 && startX === -1; y++) {
    for (let x = bbox.x0; x <= bbox.x1; x++) {
      if (mask[y * width + x]) {
        startX = x;
        startY = y;
        break;
      }
    }
  }
  
  if (startX === -1) {
    return [];
  }
  
  const inMask = (x, y) => x >= 0 && x < width && y >= 0 && y < height && mask[y * width + x] === 1;
  const border = [{ x: startX, y: startY }];
  const seen = new Set();
  let x = startX;
  let y = startY;
  let back = 6; // the pixel to the left of the start is background
  const limit = pixelCount * 8 + 16;
  
  for (let step = 0; step < limit; step++) {
    let moved = false;
    for (let k = 1; k <= 8; k++) {
      const d = (back + k) % 8;
      const nx = x + DIRS[d][0];
      const ny = y + DIRS[d][1];
      if (inMask(nx, ny)) {
        // the background pixel looked at just before this one becomes the new back pixel
        const prev = (d + 7) % 8;
        const bx = x + DIRS[prev][0] - nx;
        const by = y + DIRS[prev][1] - ny;
        back = DIRS.findIndex(([dx, dy]) => dx === bx && dy === by);
        x = nx;
        y = ny;
        moved = true;
        break;
      }
    }
    if (!moved) break; // a single pixel
    
    const key = (y * width + x) * 8 + back;
    if (seen.has(key)) break;
    seen.add(key);
    if (x === startX && y === startY && border.length > 1) break;
    border.push({ x, y });
  }
  
  return border;
}

/**
 * Ramer-Douglas-Peucker polygon simplification
 */
function rdpSimplify(points, epsilon) {
  if (points.length <= 2) {
    return points;
  }
  
  // Find point with max distance from line start-end
  let maxDist = 0;
  let maxIndex = 0;
  const start = points[0];
  const end = points[points.length - 1];
  
  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], start, end);
    if (dist > maxDist) {
      maxDist = dist;
      maxIndex = i;
    }
  }
  
  // If max distance is greater than epsilon, recursively simplify
  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, maxIndex + 1), epsilon);
    const right = rdpSimplify(points.slice(maxIndex), epsilon);
    
    // Concatenate results, removing duplicate middle point
    return left.slice(0, -1).concat(right);
  } else {
    // All points are close to line, keep only start and end
    return [start, end];
  }
}

/**
 * Perpendicular distance from point to line
 */
function perpendicularDistance(point, lineStart, lineEnd) {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  
  if (dx === 0 && dy === 0) {
    // Line is a point
    return Math.sqrt(
      (point.x - lineStart.x) ** 2 + (point.y - lineStart.y) ** 2
    );
  }
  
  // Distance formula: |ax + by + c| / sqrt(a^2 + b^2)
  const num = Math.abs(dy * point.x - dx * point.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x);
  const den = Math.sqrt(dx * dx + dy * dy);
  
  return num / den;
}
