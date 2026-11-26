/**
 * Rebuilds the demo data in samples/ from the two demo clips (needs ffmpeg):
 *   samples/demo-holds.json   the yellow holds of the route and both start markers
 *   samples/climb-now-first.jpg   the first frame, shown behind the first-run plate
 * Run with: node tools/make-demo.mjs
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { computeWallPlate, rgbaToRgb } from '../src/lib/wallplate.js';
import { figureMask } from '../src/lib/figuremask.js';
import { cleanFigure } from '../src/lib/figureblob.js';
import { findHoldsAtTap } from '../src/lib/holdfind.js';
import { detectStart } from '../src/lib/race.js';

const samples = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'samples');
const ffmpegFrames = (file, fps, w, h) => {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `fps=${fps},scale=${w}:${h}`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 30 });
  const size = w * h * 4;
  return Array.from({ length: buf.length / size }, (_, i) => ({ data: new Uint8ClampedArray(buf.buffer, buf.byteOffset + i * size, size), width: w, height: h }));
};

// Holds: tap one yellow hold on a wall plate built from the main clip (the climber is gone from it).
const wallFrames = ffmpegFrames(path.join(samples, 'climb-now.mp4'), 1, 640, 1138);
const wall = computeWallPlate(wallFrames, 0.9);
// Two taps, as a person would: the lowest yellow hold, and the yellow hold at the top that both climbers
// reach for (the first tap does not find it). Keep the holds of the route itself: big enough to be real,
// and on the part of the wall the climber uses.
const taps = [[0.548, 0.405, 35], [0.8125, 0.0861, 35]];
const holds = [];
for (const [fx, fy, tolerance] of taps) {
  const found = findHoldsAtTap(wall, fx, fy, tolerance, holds.length + 1);
  if (found.error) throw new Error(`could not find the demo holds: ${found.error}`);
  for (const h of found.holds) {
    const onRoute = h.bbox.x0 > 0.3 && h.bbox.y1 < 0.5 && h.area >= 60 && h.colour === 'yellow';
    const duplicate = holds.some((o) => Math.abs(o.seed.x - h.seed.x) < 0.03 && Math.abs(o.seed.y - h.seed.y) < 0.03);
    if (onRoute && !duplicate) holds.push({ ...h, id: holds.length + 1 });
  }
}
// numbered from the lowest hold up, like the route is climbed
holds.sort((a, b) => b.seed.y - a.seed.y);
holds.forEach((h, i) => { h.id = i + 1; });

// Start markers: first movement of the highest point of each climber.
const W = 180;
const H = 320;
const startOf = (name) => {
  const frames = ffmpegFrames(path.join(samples, name), 5, W, H);
  const plate = rgbaToRgb(computeWallPlate(frames, 0.9));
  const pts = frames.map((f, i) => {
    const top = cleanFigure(figureMask(rgbaToRgb(f), plate), W, H, 60).top;
    return { t: i / 5, y: top ? top.y : null };
  });
  return detectStart(pts);
};

const out = { holds, mainStart: startOf('climb-now.mp4'), ghostStart: startOf('climb-before.mp4') };
writeFileSync(path.join(samples, 'demo-holds.json'), JSON.stringify(out, null, 2) + '\n');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(samples, 'climb-now.mp4'), '-frames:v', '1', '-vf', 'scale=720:-1', '-q:v', '4', path.join(samples, 'climb-now-first.jpg')]);
console.log(`${holds.length} holds, mainStart ${out.mainStart}, ghostStart ${out.ghostStart}`);
