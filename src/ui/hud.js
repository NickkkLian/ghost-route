/**
 * The instruments drawn over the picture (DESIGN-DIRECTION §4.7 to §4.9): the race clock and
 * gap chip, the height gauge and the "your ghost fell here" marker. Drawing only: the stage
 * works out the numbers and hands them in.
 */

import { LOOK, CANVAS, withAlpha } from './look.js';

/** @param {number} seconds @returns {string} m:ss.t */
export function formatClock(seconds) {
  const total = Math.floor(Math.max(0, seconds) * 10 + 1e-6); // tenths; the 1e-6 stops 3.4 reading as 3.3
  const m = Math.floor(total / 600);
  const rest = Math.floor((total % 600) / 10);
  return `${m}:${String(rest).padStart(2, '0')}.${total % 10}`;
}

/** The words on the gap chip for a state. @param {string} kind @param {number} gap @param {number} fellAt */
export function chipText(kind, gap, fellAt) {
  if (kind === 'fell') return `Ghost fell at ${formatClock(fellAt)}`;
  if (kind === 'level') return 'Level';
  const n = Math.abs(gap).toFixed(1);
  return kind === 'you' ? `${n} s ahead` : `${n} s behind`;
}

/**
 * Draw the race clock plate with the time and the gap chip.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} u - canvas width / 720
 * @param {{seconds: number, hasGhost: boolean, chip: {kind: string, text: string, prevKind: string | null, fade: number, pulse: number} | null}} s
 */
export function drawClock(ctx, u, s) {
  const c = CANVAS.clock;
  const x = c.x * u;
  const y = c.y * u;
  const w = c.w * u;
  const h = (s.hasGhost ? c.h : c.hNoGhost) * u;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  roundRect(ctx, x, y, w, h, c.radius * u);
  ctx.fillStyle = CANVAS.plate;
  ctx.fill();
  ctx.lineWidth = 1 * u;
  ctx.strokeStyle = 'rgba(238, 242, 236, 0.14)';
  ctx.stroke();

  // time: each character centred in its own cell so the clock never jitters
  const size = c.size * u;
  ctx.font = `600 ${size}px "Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif`;
  ctx.fillStyle = LOOK.chalk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  let cx = x + c.inset * u;
  for (const ch of formatClock(s.seconds)) {
    const cell = (ch === ':' || ch === '.' ? 0.26 : 0.5) * size;
    ctx.fillText(ch, cx + cell / 2, y + c.baseline * u);
    cx += cell;
  }

  if (s.hasGhost && s.chip) drawChip(ctx, u, x, y, s.chip);
  ctx.restore();
}

function chipStyle(kind) {
  if (kind === 'you' || kind === 'fell') return { fill: LOOK.ember, text: LOOK.ink, tri: kind === 'you' ? 'up' : null, border: null };
  if (kind === 'ghost') return { fill: LOOK.ecto, text: LOOK.ink, tri: 'down', border: null };
  return { fill: null, text: LOOK.chalk, tri: null, border: LOOK.chalk };
}

function drawChip(ctx, u, plateX, plateY, chip) {
  const c = CANVAS.clock;
  const x = plateX + c.chipInset * u;
  const y = plateY + c.chipTop * u;
  const h = c.chipH * u;
  ctx.font = `600 ${c.chipSize * u}px "Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif`;
  const style = chipStyle(chip.kind);
  const triSpace = style.tri ? (c.tri + 6) * u : 0;
  const textW = ctx.measureText(chip.text).width;
  const w = c.chipPad * 2 * u + triSpace + textW;

  ctx.save();
  // one scale pulse on a change of leader: 1 -> 1.08 -> 1
  const scale = 1 + (c.pulseScale - 1) * Math.sin(Math.PI * chip.pulse);
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-(x + w / 2), -(y + h / 2));

  // cross-fade from the old colour to the new one
  if (chip.prevKind && chip.fade < 1) {
    const old = chipStyle(chip.prevKind);
    paintChip(ctx, u, x, y, w, h, old, 1 - chip.fade, null);
  }
  paintChip(ctx, u, x, y, w, h, style, chip.fade, chip.text, triSpace);
  ctx.restore();
}

function paintChip(ctx, u, x, y, w, h, style, alpha, text, triSpace = 0) {
  const c = CANVAS.clock;
  ctx.globalAlpha = alpha;
  roundRect(ctx, x, y, w, h, c.radius * 0.67 * u);
  if (style.fill) {
    ctx.fillStyle = style.fill;
    ctx.fill();
  }
  if (style.border) {
    ctx.lineWidth = 1.5 * u;
    ctx.strokeStyle = style.border;
    ctx.stroke();
  }
  if (text === null) return;
  ctx.fillStyle = style.text;
  if (style.tri) {
    const t = c.tri * u;
    const tx = x + c.chipPad * u;
    const ty = y + h / 2;
    ctx.beginPath();
    if (style.tri === 'up') {
      ctx.moveTo(tx, ty + t / 2);
      ctx.lineTo(tx + t, ty + t / 2);
      ctx.lineTo(tx + t / 2, ty - t / 2);
    } else {
      ctx.moveTo(tx, ty - t / 2);
      ctx.lineTo(tx + t, ty - t / 2);
      ctx.lineTo(tx + t / 2, ty + t / 2);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + c.chipPad * u + triSpace, y + h / 2 + 1 * u);
}

/**
 * Draw the height gauge on the right edge.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} u
 * @param {number} W - canvas width
 * @param {{yBottom: number, yTop: number, ticks: number[], you: number, ghost: number | null}} g - y positions on the
 *   canvas of the start and the top of the gauge, y of each hold tick, and y of the two markers (ghost null = none)
 */
export function drawGauge(ctx, u, W, g) {
  const x = W - CANVAS.safe.right * u;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'butt';
  ctx.strokeStyle = withAlpha(LOOK.chalk, 0.35);
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.moveTo(x, g.yBottom);
  ctx.lineTo(x, g.yTop);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(LOOK.chalk, 0.5);
  for (const ty of g.ticks) {
    ctx.beginPath();
    ctx.moveTo(x - CANVAS.gauge.tick * u, ty);
    ctx.lineTo(x, ty);
    ctx.stroke();
  }
  const size = CANVAS.gauge.marker * u;
  const tri = (cy) => {
    ctx.beginPath();
    ctx.moveTo(x - size * 0.2, cy);
    ctx.lineTo(x - size * 0.2 - size, cy - size / 2);
    ctx.lineTo(x - size * 0.2 - size, cy + size / 2);
    ctx.closePath();
  };
  // the ghost's marker: an outline, under yours
  if (g.ghost !== null) {
    tri(g.ghost);
    ctx.lineWidth = 2 * u;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = LOOK.ecto;
    ctx.stroke();
  }
  tri(g.you);
  ctx.fillStyle = LOOK.ember;
  ctx.fill();
  ctx.lineWidth = 1 * u;
  ctx.strokeStyle = LOOK.ink;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw the "your ghost fell here" marker.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} u
 * @param {number} W - canvas width
 * @param {{x: number, y: number, gaugeX: number, line1: string, line2: string, since: number}} f - ring position on the
 *   canvas; since: ms since the fall began (Infinity when the fall is already over)
 * @param {boolean} reduced - reduced motion: no ping
 */
export function drawFallMarker(ctx, u, W, f, reduced) {
  const k = CANVAS.fall;
  const settled = f.since >= k.captionDelay + k.captionMs;
  const base = k.restAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.globalAlpha = base;

  // the dotted level line to the gauge
  ctx.setLineDash([2 * u, 6 * u]);
  ctx.lineWidth = 1.5 * u;
  ctx.strokeStyle = withAlpha(LOOK.ecto, 0.7);
  ctx.beginPath();
  ctx.moveTo(f.x + k.ring * u, f.y);
  ctx.lineTo(f.gaugeX, f.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // the line straight down: the light draining away
  const grad = ctx.createLinearGradient(0, f.y + k.ring * u, 0, f.y + k.ring * u + k.line * u);
  grad.addColorStop(0, withAlpha(LOOK.ecto, 0.8));
  grad.addColorStop(1, withAlpha(LOOK.ecto, 0));
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(f.x, f.y + k.ring * u);
  ctx.lineTo(f.x, f.y + k.ring * u + k.line * u);
  ctx.stroke();

  // the ring, and on arrival a second ring that grows and fades
  ctx.strokeStyle = LOOK.ecto;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(f.x, f.y, k.ring * u, 0, Math.PI * 2);
  ctx.stroke();
  if (!reduced && f.since < k.pingMs) {
    const p = f.since / k.pingMs;
    ctx.globalAlpha = 0.8 * (1 - p);
    ctx.beginPath();
    ctx.arc(f.x, f.y, (k.pingFrom + (k.pingTo - k.pingFrom) * p) * u, 0, Math.PI * 2);
    ctx.stroke();
  }

  // the caption, fading in after a short delay
  const capAlpha = reduced ? base : Math.max(0, Math.min(1, (f.since - k.captionDelay) / k.captionMs)) * base;
  if (capAlpha > 0) {
    ctx.globalAlpha = settled ? base : capAlpha;
    const pad = 8 * u;
    ctx.font = `italic 500 ${22 * u}px "Spectral", Georgia, serif`;
    const w1 = ctx.measureText(f.line1).width;
    ctx.font = `500 ${18 * u}px "Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif`;
    const w2 = ctx.measureText(f.line2).width;
    const w = Math.max(w1, w2) + pad * 2;
    const h = 22 * u + 18 * u + pad * 2 + 2 * u;
    const left = f.x > 0.6 * W;
    const bx = left ? f.x - k.captionGap * u - w : f.x + k.captionGap * u;
    const by = f.y - h / 2;
    roundRect(ctx, bx, by, w, h, 4 * u);
    ctx.fillStyle = CANVAS.plate;
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = LOOK.ecto;
    ctx.font = `italic 500 ${22 * u}px "Spectral", Georgia, serif`;
    ctx.fillText(f.line1, bx + pad, by + pad + 18 * u);
    ctx.fillStyle = LOOK.chalk;
    ctx.font = `500 ${18 * u}px "Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif`;
    ctx.fillText(f.line2, bx + pad, by + pad + 22 * u + 16 * u);
  }
  ctx.restore();
}

/** Add a rounded rectangle to the current path. */
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/** The type-tag chip's font for a label of number radius r. */
const tagFont = (r) => `500 ${1.15 * r}px "Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif`;

/**
 * The size of a hold label: the number in a round plate, then the type tag as a small chip.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{number: number | null, tag: string}} label - tag already in words ("Crimp"), or ''
 * @param {number} r - the number plate's radius in canvas pixels
 * @returns {{w: number, h: number}}
 */
export function holdLabelSize(ctx, label, r) {
  let w = label.number === null ? 0 : 2 * r;
  if (label.tag) {
    ctx.save();
    ctx.font = tagFont(r);
    w += (w ? 0.4 * r : 0) + ctx.measureText(label.tag).width + 1.2 * r;
    ctx.restore();
  }
  return { w, h: 2 * r };
}

/**
 * Draw a hold label with its top-left corner at (x, y): the number plate (Barlow Condensed 600 on a
 * dark plate) and, beside it, the type tag chip with square-ish corners so it reads as a tag.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {{number: number | null, tag: string}} label
 * @param {number} r - the number plate's radius in canvas pixels
 */
export function drawHoldLabel(ctx, x, y, label, r) {
  ctx.save();
  ctx.textBaseline = 'middle';
  let cx = x;
  if (label.number !== null) {
    ctx.beginPath();
    ctx.arc(x + r, y + r, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 11, 13, 0.82)';
    ctx.fill();
    ctx.lineWidth = 0.12 * r;
    ctx.strokeStyle = 'rgba(238, 242, 236, 0.7)';
    ctx.stroke();
    ctx.fillStyle = LOOK.chalk;
    ctx.textAlign = 'center';
    ctx.font = `600 ${1.5 * r}px "Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif`;
    ctx.fillText(String(label.number), x + r, y + r + 0.05 * r);
    cx = x + 2.4 * r;
  }
  if (label.tag) {
    ctx.font = tagFont(r);
    const w = ctx.measureText(label.tag).width + 1.2 * r;
    const h = 1.6 * r;
    roundRect(ctx, cx, y + 0.2 * r, w, h, 0.3 * r);
    ctx.fillStyle = 'rgba(8, 11, 13, 0.82)';
    ctx.fill();
    ctx.lineWidth = 0.1 * r;
    ctx.strokeStyle = 'rgba(238, 242, 236, 0.45)';
    ctx.stroke();
    ctx.fillStyle = LOOK.chalk;
    ctx.textAlign = 'left';
    ctx.fillText(label.tag, cx + 0.6 * r, y + r + 0.05 * r);
  }
  ctx.restore();
}
