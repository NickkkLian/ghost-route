/**
 * Draws the body trace on the stage (DESIGN-DIRECTION §4.5 and §4.6): the skeleton of each climber
 * (yours solid orange, the ghost's dashed mint) and the path of their hips. Only the body joints are ever drawn: no face, no head.
 */

import { LOOK, withAlpha } from './look.js';
import { BONES, J, MIN_VISIBILITY, hipCentre } from '../lib/posetrack.js';

const FRESH = 1.2; // seconds of fresh trail
const BRIGHT = 0.3; // seconds the fresh trail keeps its glow

/**
 * One climber's skeleton.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number[][]} p - 12 joints as [x, y, visibility], frame fractions
 * @param {{x: number, y: number, w: number, h: number}} rect - where the whole frame lands on the canvas
 * @param {number} u - canvas width / 720
 * @param {'you' | 'ghost'} who
 */
export function drawSkeleton(ctx, p, rect, u, who) {
  const at = (j) => ({ x: rect.x + p[j][0] * rect.w, y: rect.y + p[j][1] * rect.h });
  const seen = (j) => p[j][2] >= MIN_VISIBILITY;
  const you = who === 'you';
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'source-over';
  const stroke = (a, b) => {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  // a thin dark halo under both skeletons keeps the lines readable on any wall colour
  const dash = you ? [] : [8 * u, 6 * u];
  const width = (you ? 3.4 : 2.8) * u;
  ctx.lineCap = you ? 'round' : 'butt';
  ctx.setLineDash(dash);
  ctx.strokeStyle = 'rgba(4, 7, 10, 0.72)';
  ctx.lineWidth = width + 3 * u;
  for (const [a, b] of BONES) if (seen(a) && seen(b)) stroke(at(a), at(b));
  ctx.strokeStyle = withAlpha(you ? LOOK.ember : LOOK.ecto, 1);
  ctx.lineWidth = width;
  for (const [a, b] of BONES) if (seen(a) && seen(b)) stroke(at(a), at(b));
  ctx.setLineDash([]);
  ctx.lineCap = 'round';

  const wristAnkle = [J.LWR, J.RWR, J.LANK, J.RANK];
  for (let j = 0; j < 12; j++) {
    if (!seen(j)) continue;
    const c = at(j);
    const end = wristAnkle.includes(j);
    ctx.beginPath();
    if (you) {
      ctx.fillStyle = end ? '#FFF3E0' : LOOK.ember;
      ctx.arc(c.x, c.y, (end ? 3.5 : 2) * u, 0, Math.PI * 2);
      ctx.fill();
    } else if (end) {
      ctx.strokeStyle = LOOK.ecto;
      ctx.lineWidth = 1.2 * u;
      ctx.arc(c.x, c.y, 2.5 * u, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const hip = hipCentre(p);
  if (hip) {
    const c = { x: rect.x + hip.x * rect.w, y: rect.y + hip.y * rect.h };
    if (you) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4 * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = withAlpha(you ? '#FFFFFF' : LOOK.ecto, you ? 0.4 : 0.9);
    ctx.lineWidth = 1.2 * u;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 9 * u, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** The part of a smoothed hip path up to a time: { old: points before the fresh part, fresh: the last 1.2 s }. */
function split(path, t) {
  const old = [];
  const fresh = [];
  for (const pt of path) {
    if (pt.t > t) break;
    if (t - pt.t > FRESH) old.push(pt);
    else fresh.push(pt);
  }
  // the old line joins up with the fresh one
  if (old.length && fresh.length) fresh.unshift(old[old.length - 1]);
  return { old, fresh };
}

/**
 * The line that stays behind a climber: the whole climb so far, so the two climbs can be compared.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<{t: number, x: number, y: number}>} path - smoothed hip path
 * @param {number} t - the clip's own time now
 * @param {{x: number, y: number, w: number, h: number}} rect
 * @param {number} u
 * @param {'you' | 'ghost'} who
 * @param {number} [from=0] - the clip's start marker: nothing before it is drawn
 */
export function drawOldTrail(ctx, path, t, rect, u, who, from = 0) {
  const pts = split(path.filter((p) => p.t >= from), t).old;
  if (pts.length < 2) return;
  const you = who === 'you';
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = withAlpha(you ? LOOK.ember : LOOK.ecto, you ? 0.35 : 0.28);
  ctx.lineWidth = (you ? 1.5 : 2) * u;
  if (!you) ctx.setLineDash([1 * u, 6 * u]);
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = rect.x + p.x * rect.w;
    const y = rect.y + p.y * rect.h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}

/**
 * The fresh trail of the last 1.2 s: thick and bright at the hip, thin and faint behind it. The
 * ghost's drifts sideways, yours stays clean.
 */
export function drawFreshTrail(ctx, path, t, rect, u, who, from = 0, reducedMotion = false) {
  const pts = split(path.filter((p) => p.t >= from), t).fresh;
  if (pts.length < 2) return;
  const you = who === 'you';
  const colour = hexToRgb(you ? LOOK.ember : LOOK.ecto);
  const at = pts.map((p, i) => {
    const age = Math.max(0, t - p.t);
    let x = rect.x + p.x * rect.w;
    let y = rect.y + p.y * rect.h;
    if (!you && !reducedMotion) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = (next.x - prev.x) * rect.w;
      const dy = (next.y - prev.y) * rect.h;
      const len = Math.hypot(dx, dy) || 1;
      const shift = 2.5 * u * (age / FRESH) * Math.sin(2 * Math.PI * (1.1 * age + 0.15 * i));
      x += (-dy / len) * shift;
      y += (dx / len) * shift;
    }
    return { x, y, age };
  });
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  for (let i = 1; i < at.length; i++) {
    const a = at[i - 1];
    const b = at[i];
    const age = (a.age + b.age) / 2;
    const k = Math.min(1, age / FRESH);
    ctx.globalAlpha = Math.pow(Math.max(0, 1 - k), 1.6);
    const mix = Math.min(1, age / BRIGHT);
    ctx.strokeStyle = `rgb(${Math.round(255 + (colour.r - 255) * mix)}, ${Math.round(255 + (colour.g - 255) * mix)}, ${Math.round(255 + (colour.b - 255) * mix)})`;
    ctx.lineWidth = (10 - 8 * k) * u;
    ctx.shadowColor = age < BRIGHT ? withAlpha(you ? LOOK.ember : LOOK.ecto, 0.9) : 'transparent';
    ctx.shadowBlur = age < BRIGHT ? 12 * u : 0;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
