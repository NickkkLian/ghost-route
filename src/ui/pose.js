/**
 * Pose module: loads MediaPipe Pose Landmarker at run time from a pinned CDN address (no model
 * file is kept in this repository) and reads a clip's body joints on this device.
 *
 * The model works best when the person fills much of the picture. In the demo footage the climber
 * is about one eighth of the frame's height, so each frame is cropped around the climber (found by
 * the figure scan) before it goes to the model, and the joints are mapped back to the whole frame.
 */

import { bodyJoints, hipCentre, coverage } from '../lib/posetrack.js';

/** Exact versions: nothing here follows "latest". */
export const POSE_VERSION = '0.10.21';
export const POSE_CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${POSE_VERSION}`;
export const POSE_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

/** Seconds between the frames that are read. */
export const POSE_STEP = 0.125;
const CROP = 288; // pixels of the picture sent to the model when a climber was found
const CROP_SHARE = 0.26; // the cut is this share of the frame's height, square, around the climber
const CROP_WIDE = 0.4; // the second try

let loading = null;

/**
 * Load the model (once). Rejects when the CDN cannot be reached or the browser cannot run it.
 * @returns {Promise<object>} the landmarker
 */
export function init() {
  if (!loading) {
    loading = (async () => {
      if (new URLSearchParams(location.search).get('pose') === 'off') throw new Error('pose switched off for testing');
      const { FilesetResolver, PoseLandmarker } = await import(`${POSE_CDN}/vision_bundle.mjs`);
      const files = await FilesetResolver.forVisionTasks(`${POSE_CDN}/wasm`);
      return PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: POSE_MODEL, delegate: 'CPU' },
        runningMode: 'IMAGE',
        numPoses: 1,
        minPoseDetectionConfidence: 0.4,
        minPosePresenceConfidence: 0.4,
      });
    })();
    loading.catch(() => { loading = null; });
  }
  return loading;
}

/**
 * Look for a body in one picture.
 * @param {HTMLCanvasElement} canvas - the picture
 * @returns {Promise<object[] | null>} the 33 landmarks, or null when no body was found
 */
export async function detectFrame(canvas) {
  const landmarker = await init();
  const result = landmarker.detect(canvas);
  return result.landmarks && result.landmarks[0] ? result.landmarks[0] : null;
}

/**
 * Read a whole clip.
 * @param {File | Blob} file
 * @param {{samples: Array<{t: number, x: number | null, y: number | null}>} | null} scan - the figure scan, used to cut around the climber
 * @param {(done: number, total: number) => void} [onProgress]
 * @param {{step?: number, from?: number, to?: number, signal?: {cancelled: boolean}}} [opts]
 * @returns {Promise<{frames: Array<{t: number, p: number[][]}>, tried: number, found: number, coverage: number}>}
 */
export async function scanPose(file, scan, onProgress, opts = {}) {
  const landmarker = await init();
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  await once(video, 'loadeddata');
  const W = video.videoWidth;
  const H = video.videoHeight;
  const step = opts.step ?? POSE_STEP;
  const from = opts.from ?? 0;
  const to = Math.min(opts.to ?? video.duration, video.duration);
  const times = [];
  for (let t = from; t < to - 0.02; t += step) times.push(t);
  const canvas = document.createElement('canvas');
  canvas.width = CROP;
  canvas.height = CROP;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  const frames = [];
  let last = null;
  for (let i = 0; i < times.length; i++) {
    if (opts.signal && opts.signal.cancelled) break;
    const t = times[i];
    video.currentTime = t;
    await once(video, 'seeked');
    const near = nearestFigure(scan, t) || last;
    if (near) last = near;
    // a first look at the usual cut; when no body is found, one more look at a wider cut
    const cuts = near ? [CROP_SHARE, CROP_WIDE] : [null];
    let p = null;
    for (const share of cuts) {
      let crop;
      if (share === null) {
        crop = { x0: 0, y0: 0, size: Math.max(W, H), whole: true };
        canvas.width = Math.round((CROP * W) / H);
        canvas.height = CROP;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      } else {
        const size = Math.min(share * H, W);
        crop = { x0: clamp(near.x * W - size / 2, 0, W - size), y0: clamp(near.y * H - 0.03 * H, 0, H - size), size };
        canvas.width = CROP;
        canvas.height = CROP;
        ctx.drawImage(video, crop.x0, crop.y0, crop.size, crop.size, 0, 0, CROP, CROP);
      }
      const result = landmarker.detect(canvas);
      const found = result.landmarks && result.landmarks[0];
      if (!found) continue;
      const toFrame = crop.whole
        ? (x, y) => [x, y]
        : (x, y) => [(crop.x0 + x * crop.size) / W, (crop.y0 + y * crop.size) / H];
      const joints = bodyJoints(found, toFrame);
      if (hipCentre(joints)) {
        p = joints;
        break;
      }
    }
    if (p) frames.push({ t: Math.round(t * 1000) / 1000, p });
    if (onProgress) onProgress(i + 1, times.length);
  }
  URL.revokeObjectURL(url);
  return { frames, tried: times.length, found: frames.length, coverage: coverage(frames.length, times.length) };
}

/** The climber's highest point near a time, from the figure scan. */
function nearestFigure(scan, t) {
  if (!scan || !scan.samples) return null;
  let best = null;
  for (const s of scan.samples) {
    if (s.y === null || s.x === null) continue;
    if (!best || Math.abs(s.t - t) < Math.abs(best.t - t)) best = s;
  }
  return best && Math.abs(best.t - t) <= 1 ? best : null;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function once(el, name) {
  return new Promise((resolve, reject) => {
    const ok = () => { el.removeEventListener('error', bad); resolve(); };
    const bad = () => { el.removeEventListener(name, ok); reject(new Error('Video could not be read')); };
    el.addEventListener(name, ok, { once: true });
    el.addEventListener('error', bad, { once: true });
  });
}
