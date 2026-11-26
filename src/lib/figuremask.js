/**
 * Compute alpha mask from colour distance to plate.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} frame  RGB, 180×320
 * @param {{data: Uint8ClampedArray, width: number, height: number}} plate  RGB, 180×320
 * @returns {Uint8Array}  alpha only, same dimensions
 */
export function figureMask(frame, plate) {
  const { width, height } = frame;
  const pixelCount = width * height;
  
  // Step 1: Compute colour distance and initial alpha
  const alpha = new Uint8Array(pixelCount);
  
  for (let i = 0; i < pixelCount; i++) {
    const j = i * 3; // RGB index
    
    const dr = Math.abs(frame.data[j] - plate.data[j]);
    const dg = Math.abs(frame.data[j + 1] - plate.data[j + 1]);
    const db = Math.abs(frame.data[j + 2] - plate.data[j + 2]);
    
    // d = max(|r - pr|, |g - pg|, |b - pb|)
    const d = Math.max(dr, dg, db);
    
    // alpha = clamp((d - 40) / 40, 0, 1) * 255
    const normalized = (d - 40) / 40;
    const clamped = Math.max(0, Math.min(1, normalized));
    alpha[i] = Math.round(clamped * 255);
  }
  
  // Step 2: Morphology - drop pixels with fewer than 3 of 8 neighbours set
  const result = new Uint8Array(pixelCount);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      
      if (alpha[idx] === 0) {
        result[idx] = 0;
        continue;
      }
      
      // Count set neighbors (8-connectivity)
      let neighborCount = 0;
      
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue; // skip self
          
          const nx = x + dx;
          const ny = y + dy;
          
          // Check bounds
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            const nidx = ny * width + nx;
            if (alpha[nidx] > 0) {
              neighborCount++;
            }
          }
        }
      }
      
      // Keep pixel only if it has at least 3 set neighbors
      if (neighborCount >= 3) {
        result[idx] = alpha[idx];
      } else {
        result[idx] = 0;
      }
    }
  }
  
  return result;
}
