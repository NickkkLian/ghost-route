/**
 * Compute a static background (wall plate) from multiple video frames.
 * Takes the per-pixel, per-channel median to remove moving objects (the climber).
 */

/**
 * Compute the median value from an array of numbers.
 * For even-length arrays, returns the average of the two middle values.
 * @param {number[]} values - Array of numbers
 * @returns {number} - Median value
 */
function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  
  if (sorted.length % 2 === 0) {
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return sorted[mid];
}

/**
 * Drop the alpha channel of RGBA pixels. The figure mask works on 3-channel pixels.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} img - RGBA
 * @returns {{data: Uint8ClampedArray, width: number, height: number}} - RGB, same size
 */
export function rgbaToRgb(img) {
  const n = img.width * img.height;
  const data = new Uint8ClampedArray(n * 3);
  for (let i = 0; i < n; i++) {
    data[i * 3] = img.data[i * 4];
    data[i * 3 + 1] = img.data[i * 4 + 1];
    data[i * 3 + 2] = img.data[i * 4 + 2];
  }
  return { data, width: img.width, height: img.height };
}

/**
 * Compute a wall plate from multiple video frames.
 * Returns the per-pixel, per-channel median across all frames.
 * This removes moving objects (like climbers) from the scene.
 * 
 * With a quantile above 0.5 the plate takes the brighter samples: use it when the
 * climber wears dark clothes and stays on one spot for more than half of the clip,
 * where a plain median would keep the climber in the plate.
 * 
 * @param {Array<{data: Uint8ClampedArray, width: number, height: number}>} frames - Array of frame objects (RGBA)
 * @param {number} [quantile=0.5] - which sorted value to keep per pixel and channel, 0..1 (0.5 = median)
 * @returns {{data: Uint8ClampedArray, width: number, height: number}} - The wall plate (RGBA)
 */
export function computeWallPlate(frames, quantile = 0.5) {
  if (!frames || frames.length === 0) {
    throw new Error('computeWallPlate requires at least one frame');
  }
  
  const { width, height } = frames[0];
  
  // Validate all frames have the same dimensions
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].width !== width || frames[i].height !== height) {
      throw new Error('All frames dimensions must match');
    }
  }
  
  const pixelCount = width * height;
  const plate = new Uint8ClampedArray(pixelCount * 4);

  if (quantile !== 0.5) {
    // Counting pass per pixel and channel: fast enough for a hundred frames.
    const rank = Math.round(quantile * (frames.length - 1));
    const counts = new Uint16Array(256);
    for (let i = 0; i < pixelCount; i++) {
      for (let c = 0; c < 3; c++) {
        counts.fill(0);
        for (let f = 0; f < frames.length; f++) counts[frames[f].data[i * 4 + c]]++;
        let seen = 0;
        let v = 0;
        while (seen + counts[v] <= rank) {
          seen += counts[v];
          v++;
        }
        plate[i * 4 + c] = v;
      }
      plate[i * 4 + 3] = 255;
    }
    return { data: plate, width, height };
  }
  
  // For each pixel, compute the median across all frames for each channel
  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4;
    
    // Collect values for each channel across all frames
    const reds = [];
    const greens = [];
    const blues = [];
    
    for (let frameIdx = 0; frameIdx < frames.length; frameIdx++) {
      const frameData = frames[frameIdx].data;
      reds.push(frameData[offset]);
      greens.push(frameData[offset + 1]);
      blues.push(frameData[offset + 2]);
    }
    
    // Store median values
    plate[offset] = median(reds);
    plate[offset + 1] = median(greens);
    plate[offset + 2] = median(blues);
    plate[offset + 3] = 255; // Alpha always full
  }
  
  return { data: plate, width, height };
}
