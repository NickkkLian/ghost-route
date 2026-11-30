/**
 * Measures "Follow the camera" (spec task P2-9) on the demo clips (needs ffmpeg): reads each clip
 * every 0.2 s as a grey copy, follows a 16 x 16 patch around every demo hold with
 * src/lib/blockmatch.js on a 90 x 160 copy, and prints how far the holds were moved. The demo clips
 * were filmed on a tripod, so every move should be 0. Then it makes a shifted clip out of the same
 * frames (each frame cut from a larger copy with a known camera wobble of up to 5 px either way,
 * sub-pixel) and compares the moves found with the real ones: a "jump" is a reading more than 1.5 px
 * (1 px plus the half pixel a whole-pixel match can be off) away from where the camera put the hold.
 * Run with: node tools/measure-follow.mjs
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { followPatch, matchPatch } from '../src/lib/blockmatch.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const demo = JSON.parse(readFileSync(path.join(root, 'samples', 'demo-holds.json'), 'utf8'));
const W = 90;
const H = 160;
const PAD = 6; // the larger copy the shifted clip is cut from has PAD px more on each side
const SIZE = 16;
const RADIUS = 3;
const MAX_SCORES = [12, 20]; // the library's default, and a looser one that trusts poorer matches
const STEP = 0.2;

/** The camera wobble of the shifted clip at time t, in grey pixels (at most 5 and 3.5 px). */
const wobble = (t) => ({ x: 5 * Math.sin(t * 0.9), y: 3.5 * Math.sin(t * 0.6 + 1) });

/** Grey frames of a clip every STEP seconds at width x height, read with ffmpeg. */
function readGrey(file, width, height) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `fps=${1 / STEP},scale=${width}:${height}:flags=area`, '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 });
  const n = width * height;
  const frames = [];
  for (let o = 0; o + n <= raw.length; o += n) frames.push(new Uint8Array(raw.subarray(o, o + n)));
  return frames;
}

/** Cut a W x H window out of a larger grey frame at a sub-pixel corner (bilinear). */
function cut(big, bigW, ox, oy) {
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const sx = x + ox;
      const sy = y + oy;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;
      const p = (xx, yy) => big[yy * bigW + xx];
      out[y * W + x] = Math.round(
        p(x0, y0) * (1 - fx) * (1 - fy) + p(x0 + 1, y0) * fx * (1 - fy) + p(x0, y0 + 1) * (1 - fx) * fy + p(x0 + 1, y0 + 1) * fx * fy,
      );
    }
  }
  return out;
}

const quantile = (sorted, p) => sorted[Math.floor(p * (sorted.length - 1))].toFixed(1);

for (const clip of ['climb-now', 'climb-before']) {
  const file = path.join(root, 'samples', `${clip}.mp4`);
  const still = readGrey(file, W, H);
  // the larger copy is the same picture drawn PAD px bigger on each side, so a wall point keeps its
  // place up to the scale (W + 2 PAD) / W; the camera moving by (wx, wy) moves the wall by (-wx, -wy)
  const bigW = W + 2 * PAD;
  const bigH = H + 2 * PAD;
  const big = readGrey(file, bigW, bigH);
  const truth = big.map((_, i) => wobble(i * STEP));
  const shifted = big.map((f, i) => cut(f, bigW, PAD + truth[i].x, PAD + truth[i].y));
  console.log(`${clip}: ${demo.holds.length} holds, ${still.length} frames`);
  for (const MAX_SCORE of MAX_SCORES) {
    const stats = { moved: 0, maxMove: 0, keptStill: 0, jumps: 0, maxError: 0, keptShifted: 0 };
    const scores = [];
    let readings = 0;
    for (const hold of demo.holds) {
      const xs = hold.outline.map((p) => p.x);
      const ys = hold.outline.map((p) => p.y);
      const cx = ((Math.min(...xs) + Math.max(...xs)) / 2) * W;
      const cy = ((Math.min(...ys) + Math.max(...ys)) / 2) * H;
      const patch = { x: Math.max(0, Math.min(W - SIZE, Math.round(cx - SIZE / 2))), y: Math.max(0, Math.min(H - SIZE, Math.round(cy - SIZE / 2))), size: SIZE };
      const a = followPatch(still, W, H, patch, { radius: RADIUS, maxScore: MAX_SCORE });
      const b = followPatch(shifted, W, H, patch, { radius: RADIUS, maxScore: MAX_SCORE });
      for (let i = 0; i < a.length; i++) {
        readings++;
        scores.push(matchPatch(still[0], still[i], W, H, patch, 0).score);
        const m = Math.max(Math.abs(a[i].dx), Math.abs(a[i].dy));
        if (m > 0) stats.moved++;
        stats.maxMove = Math.max(stats.maxMove, m);
        if (!a[i].ok) stats.keptStill++;
        // where the hold really went in the shifted clip, from the first frame
        const want = { x: -(truth[i].x - truth[0].x), y: -(truth[i].y - truth[0].y) };
        const err = Math.max(Math.abs(b[i].dx - want.x), Math.abs(b[i].dy - want.y));
        stats.maxError = Math.max(stats.maxError, err);
        if (err > 1.5) stats.jumps++;
        if (!b[i].ok) stats.keptShifted++;
      }
    }
    scores.sort((x, y) => x - y);
    console.log(`  worst match still trusted: ${MAX_SCORE} grey levels, ${readings} readings`);
    if (MAX_SCORE === MAX_SCORES[0]) console.log(`  still camera, difference from the first frame at the hold (mean grey levels): median ${quantile(scores, 0.5)}, 90% ${quantile(scores, 0.9)}, largest ${quantile(scores, 1)}`);
    console.log(`  still camera: ${stats.moved} readings moved (largest ${stats.maxMove} px), ${stats.keptStill} kept in place for a poor match`);
    console.log(`  shifted clip: ${stats.jumps} readings more than 1.5 px off (largest ${stats.maxError.toFixed(2)} px), ${stats.keptShifted} kept in place for a poor match`);
  }
}
