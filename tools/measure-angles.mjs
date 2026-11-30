/**
 * Measures how steady elbow and knee angles are on the demo clips (spec task P2-6): reads
 * samples/demo-pose.json and prints, per clip and joint, how often the three points of the angle
 * are seen, the jump in angle from one reading to the next (raw, and after a median over five
 * readings, about 0.7 s), how often the model swaps the left and right shoulder, and the
 * "locked off" stretches (elbow under 90 degrees for more than 0.5 s) a strip would flag.
 * Run with: node tools/measure-angles.mjs
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { J, MIN_VISIBILITY } from '../src/lib/posetrack.js';

const samples = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'samples');
const pose = JSON.parse(readFileSync(path.join(samples, 'demo-pose.json'), 'utf8'));
const ASPECT = 1280 / 720; // y is a share of the height, x of the width
const JOINTS = {
  'left elbow': [J.LSH, J.LEL, J.LWR],
  'right elbow': [J.RSH, J.REL, J.RWR],
  'left knee': [J.LHIP, J.LKN, J.LANK],
  'right knee': [J.RHIP, J.RKN, J.RANK],
};

const angle = (a, b, c) => {
  const ux = a[0] - b[0];
  const uy = (a[1] - b[1]) * ASPECT;
  const vx = c[0] - b[0];
  const vy = (c[1] - b[1]) * ASPECT;
  const cos = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy));
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
};
const jumps = (vals) => {
  const out = [];
  for (let i = 1; i < vals.length; i++) if (vals[i] !== null && vals[i - 1] !== null) out.push(Math.abs(vals[i] - vals[i - 1]));
  return out.sort((x, y) => x - y);
};
const q = (sorted, p) => (sorted.length ? sorted[Math.floor(p * (sorted.length - 1))].toFixed(0) : '-');

for (const key of ['main', 'ghost']) {
  const frames = pose[key];
  const step = (frames[frames.length - 1].t - frames[0].t) / (frames.length - 1);
  let swaps = 0;
  for (let i = 1; i < frames.length; i++) {
    const side = (f) => Math.sign(f.p[J.LSH][0] - f.p[J.RSH][0]);
    if (side(frames[i]) !== side(frames[i - 1])) swaps++;
  }
  console.log(`${key}: ${frames.length} readings, one every ${step.toFixed(2)} s; left and right shoulder swap places ${swaps} times`);
  for (const [name, [a, b, c]] of Object.entries(JOINTS)) {
    const raw = frames.map((f) => (Math.min(f.p[a][2], f.p[b][2], f.p[c][2]) >= MIN_VISIBILITY ? angle(f.p[a], f.p[b], f.p[c]) : null));
    const smooth = raw.map((_, i) => {
      const w = raw.slice(Math.max(0, i - 2), i + 3).filter((v) => v !== null).sort((x, y) => x - y);
      return w.length >= 3 ? w[Math.floor(w.length / 2)] : null;
    });
    const r = jumps(raw);
    const s = jumps(smooth);
    const seen = raw.filter((v) => v !== null).length;
    let line = `  ${name.padEnd(12)} seen ${String(Math.round((100 * seen) / frames.length)).padStart(3)}%  jump median ${q(r, 0.5)}, 90% ${q(r, 0.9)}, most ${q(r, 1)} deg, over 45 deg ${r.filter((j) => j > 45).length} of ${r.length}  smoothed 90% ${q(s, 0.9)}, most ${q(s, 1)} deg`;
    if (name.endsWith('elbow')) {
      const flags = [];
      let from = null;
      smooth.forEach((v, i) => {
        const bent = v !== null && v < 90;
        if (bent && from === null) from = i;
        if ((!bent || i === smooth.length - 1) && from !== null) {
          const to = bent ? i : i - 1;
          if (frames[to].t - frames[from].t > 0.5) flags.push(`${frames[from].t.toFixed(1)}-${frames[to].t.toFixed(1)} s`);
          from = null;
        }
      });
      line += `  locked off: ${flags.join(', ') || 'none'}`;
    }
    console.log(line);
  }
}
