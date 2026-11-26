/**
 * Reads a clip's figure: builds the wall plate (the wall without the climber), finds where
 * the top of the climber's body is over time, and cuts the climber out of single frames.
 * Image maths lives in src/lib; this file only reads pixels from videos.
 */

import { computeWallPlate, rgbaToRgb } from '../lib/wallplate.js';
import { figureMask } from '../lib/figuremask.js';
import { cleanFigure, maskCentroid } from '../lib/figureblob.js';
import { CANVAS } from './look.js';

export const MASK_W = 180;
export const MASK_H = 320;
const SCAN_STEP = 0.2; // seconds between frames read while scanning
const MIN_BLOB = 60; // pixels at 180 x 320
// The plate keeps the brighter value at each pixel (90th percentile over the whole clip) because the
// climber wears dark clothes and stays in one place for more than half of a clip; a plain median
// would keep the climber in the wall plate.
const PLATE_QUANTILE = 0.9;

/**
 * Read a clip from start to end and work out its wall plate and where the climber is over time.
 * @param {File | Blob} file
 * @param {(done: number, total: number) => void} [onProgress] - frames read so far
 * @returns {Promise<{plate: object, samples: Array<{t: number, y: number | null, x: number | null, area: number, cx: number | null, cy: number | null}>, duration: number, fallback: boolean}>}
 *   samples: one per scanned frame, y and x the top of the climber's body (an arm reaching up does not count) as fractions of the frame
 */
export async function scanClip(file, onProgress) {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  await once(video, 'loadeddata');
  const duration = video.duration;
  const canvas = document.createElement('canvas');
  canvas.width = MASK_W;
  canvas.height = MASK_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const times = [];
  for (let t = 0; t < duration - 0.05; t += SCAN_STEP) times.push(t);
  const frames = [];
  for (let i = 0; i < times.length; i++) {
    if (i > 0) {
      video.currentTime = times[i];
      await once(video, 'seeked');
    }
    ctx.drawImage(video, 0, 0, MASK_W, MASK_H);
    frames.push(ctx.getImageData(0, 0, MASK_W, MASK_H));
    if (onProgress) onProgress(i + 1, times.length);
  }
  URL.revokeObjectURL(url);

  const plate = rgbaToRgb(computeWallPlate(frames.map((f) => ({ data: f.data, width: MASK_W, height: MASK_H })), PLATE_QUANTILE));
  const samples = [];
  let big = 0;
  for (let i = 0; i < frames.length; i++) {
    const cleaned = cleanFigure(figureMask(rgbaToRgb({ data: frames[i].data, width: MASK_W, height: MASK_H }), plate), MASK_W, MASK_H, MIN_BLOB);
    if (cleaned.area > CANVAS.ghost.maskMaxShare) big++;
    const c = cleaned.top ? maskCentroid(cleaned.mask, MASK_W, MASK_H) : null;
    samples.push({ t: times[i], y: cleaned.bodyTop ? cleaned.bodyTop.y : null, x: cleaned.bodyTop ? cleaned.bodyTop.x : null, area: cleaned.area, cx: c ? c.x : null, cy: c ? c.y : null });
  }
  // More than a quarter of the picture changing in most frames means the camera moved.
  const fallback = big > frames.length * 0.5;
  return { plate, samples, duration, fallback };
}

/**
 * Cut the climber out of the video's current frame.
 * @param {HTMLVideoElement} video
 * @param {{data: Uint8ClampedArray, width: number, height: number}} plate - RGB, 180 x 320
 * @param {CanvasRenderingContext2D} readCtx - a 180 x 320 context to read pixels with
 * @returns {{mask: Uint8Array, area: number, top: {x: number, y: number} | null}}
 */
export function cutFigure(video, plate, readCtx) {
  readCtx.drawImage(video, 0, 0, MASK_W, MASK_H);
  const frame = readCtx.getImageData(0, 0, MASK_W, MASK_H);
  const mask = figureMask(rgbaToRgb({ data: frame.data, width: MASK_W, height: MASK_H }), plate);
  return cleanFigure(mask, MASK_W, MASK_H, MIN_BLOB);
}

/** Wait for one event on an element. */
function once(el, name) {
  return new Promise((resolve, reject) => {
    const ok = () => {
      el.removeEventListener('error', bad);
      resolve();
    };
    const bad = () => {
      el.removeEventListener(name, ok);
      reject(new Error('Video could not be read'));
    };
    el.addEventListener(name, ok, { once: true });
    el.addEventListener('error', bad, { once: true });
  });
}
