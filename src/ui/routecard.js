/**
 * The route card (DESIGN-DIRECTION §4.10): a 1080 x 1920 poster of the climb. The frame where the
 * climber is highest, Lights out, every hold lit with its hesitation light, both climbs' paths
 * complete, a strip of your skeleton at evenly spaced moments
 * (the climber's middle as a dot when no pose was read), the fall marker, the result and three
 * stats. No clock and no gauge. Nothing is drawn that the body reading does not support: no outline
 * of the body is cut out of the picture.
 */

import { LOOK, CANVAS, STAGE_FONTS, withAlpha } from './look.js';
import { routeCrop, pickStrobeTimes, placeLabels } from '../lib/cardframe.js';
import { tagWord } from '../lib/cardtext.js';
import { drawLightsGrade } from './stage.js';
import { drawOldTrail, drawSkeleton } from './bodyfx.js';
import { jointsAt, MIN_VISIBILITY } from '../lib/posetrack.js';
import { drawFallMarker, formatClock, drawHoldLabel, holdLabelSize } from './hud.js';
export { resultLine } from '../lib/cardtext.js';

export const CARD_W = 1080;
export const CARD_H = 1920;
const U = CARD_W / 720;
/** The photo of the route fills the top of the card down to here; the strip of moments, the result and the stats follow. */
const PHOTO_H = 1080;
const TILE = 40; // the card is split into tiles of this many pixels to count how much of it holds something

/**
 * @param {{
 *   file: File, scan: {plate: object, samples: Array}, holds: Array,
 *   hesitation: {you: Map, ghost: Map} | null, trails: {you: Array | null, ghost: Array | null},
 *   poses: Array | null, starts: {you: number, ghost: number}, fall: {x: number, y: number, time: number, share: number} | null,
 *   sentence: string, stats: {time: string, moves: string, high: string}, logo: HTMLImageElement | null, when?: Date,
 *   labels?: Array<{id: number, number: number | null, tag: string | null}>
 * }} d
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function renderRouteCard(d) {
  await Promise.all([...STAGE_FONTS, '600 88px "Barlow Condensed"', '500 64px "Spectral"', 'italic 500 64px "Spectral"'].map((f) => document.fonts.load(f).catch(() => null)));
  const video = await openVideo(d.file);
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  const tiles = new Uint8Array(Math.ceil(CARD_W / TILE) * Math.ceil(CARD_H / TILE));
  const mark = (x0, y0, x1, y1) => {
    const cols = Math.ceil(CARD_W / TILE);
    for (let ty = Math.max(0, Math.floor(y0 / TILE)); ty <= Math.min(Math.ceil(CARD_H / TILE) - 1, Math.floor(y1 / TILE)); ty++) {
      for (let tx = Math.max(0, Math.floor(x0 / TILE)); tx <= Math.min(cols - 1, Math.floor(x1 / TILE)); tx++) tiles[ty * cols + tx] = 1;
    }
  };

  // the frame where you are highest
  const samples = d.scan.samples.filter((s) => s.y !== null && s.t >= d.starts.you);
  const top = samples.reduce((best, s) => (!best || s.y < best.y ? s : best), null);
  const highest = top ? top.t : d.starts.you;

  // frame the card on the route (the holds and where you climbed), not on the whole wall
  const aspect = video.videoHeight / video.videoWidth;
  const climbed = d.scan.samples.filter((s) => s.cx !== null && s.t >= d.starts.you && s.t <= highest);
  const crop = routeCrop(d.holds, climbed, { cardW: CARD_W, cardH: PHOTO_H, aspect });
  const scale = CARD_W / (crop.w * video.videoWidth);
  const rect = { x: -crop.x * video.videoWidth * scale, y: -crop.y * video.videoHeight * scale, w: video.videoWidth * scale, h: video.videoHeight * scale };
  await seek(video, highest);
  ctx.fillStyle = '#080B0D';
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CARD_W, PHOTO_H);
  ctx.clip();
  ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h);
  drawLightsGrade(ctx, CARD_W, CARD_H, rect, video, d.holds, 1);

  // the strip of moments: six to eight separate moments of the climb, each its own cell, with the holds drawn in every cell
  const moments = [];
  for (const t of pickStrobeTimes(d.scan.samples, d.starts.you, highest, aspect)) {
    const sample = d.scan.samples.reduce((best, x) => (!best || Math.abs(x.t - t) < Math.abs(best.t - t) ? x : best), null);
    moments.push({ t, p: jointsAt(d.poses, t), cx: sample.cx, cy: sample.cy });
  }
  // hesitation light
  if (d.hesitation) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const hold of d.holds) {
      const a = d.hesitation.you.get(hold.id) || 0;
      const b = d.hesitation.ghost.get(hold.id) || 0;
      const seconds = Math.max(a, b);
      if (seconds <= 0 || !hold.outline.length) continue;
      ctx.globalAlpha = Math.min(0.34, 0.06 + 0.07 * seconds);
      ctx.fillStyle = a >= b ? LOOK.ember : LOOK.ecto;
      ctx.beginPath();
      outline(ctx, hold.outline, rect);
      ctx.fill();
    }
    ctx.restore();
  }

  // both climbs' paths, complete (the ghost under yours)
  if (d.trails.ghost) drawOldTrail(ctx, d.trails.ghost, 1e9, rect, U, 'ghost', d.starts.ghost);
  if (d.trails.you) drawOldTrail(ctx, d.trails.you, 1e9, rect, U, 'you', d.starts.you);

  // hold outlines
  ctx.save();
  ctx.lineJoin = 'round';
  for (const hold of d.holds) {
    if (!hold.outline.length) continue;
    const xs = hold.outline.map((p) => rect.x + p.x * rect.w);
    const ys = hold.outline.map((p) => rect.y + p.y * rect.h);
    mark(Math.min(...xs) - 20, Math.min(...ys) - 20, Math.max(...xs) + 20, Math.max(...ys) + 20);
    const path = new Path2D();
    hold.outline.forEach((p, i) => (i === 0 ? path.moveTo(rect.x + p.x * rect.w, rect.y + p.y * rect.h) : path.lineTo(rect.x + p.x * rect.w, rect.y + p.y * rect.h)));
    path.closePath();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(4, 7, 10, 0.55)';
    ctx.lineWidth = 5 * U;
    ctx.stroke(path);
    ctx.globalCompositeOperation = 'screen';
    ctx.strokeStyle = 'rgba(238, 242, 236, 0.55)';
    ctx.lineWidth = 3 * U;
    ctx.shadowColor = 'rgba(238, 242, 236, 0.9)';
    ctx.shadowBlur = 13 * U;
    ctx.stroke(path);
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#F4F7F1';
    ctx.lineWidth = 1.5 * U;
    ctx.stroke(path);
  }
  ctx.restore();

  // numbered beta: the reach number and the type tag beside each hold (R-P2-3.1, R-P2-3.3)
  if (d.labels && d.labels.length) {
    const r = 20;
    const byId = new Map(d.holds.map((h) => [h.id, h]));
    const shown = [];
    for (const l of d.labels) {
      const hold = byId.get(l.id);
      if (!hold || !hold.outline.length) continue;
      const xs = hold.outline.map((p) => rect.x + p.x * rect.w);
      const ys = hold.outline.map((p) => rect.y + p.y * rect.h);
      const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
      if (box.x1 < 0 || box.x0 > CARD_W || box.y1 < 0 || box.y0 > PHOTO_H) continue; // off the photo
      const label = { number: l.number, tag: tagWord(l.tag) };
      shown.push({ label, box, ...holdLabelSize(ctx, label, r) });
    }
    const spots = placeLabels(shown, { x0: 24, y0: 24, x1: CARD_W - 24, y1: PHOTO_H - 24 });
    shown.forEach((s, i) => {
      drawHoldLabel(ctx, spots[i].x, spots[i].y, s.label, r);
      mark(spots[i].x, spots[i].y, spots[i].x + s.w, spots[i].y + s.h);
    });
    canvas.holdLabels = shown.map((s, i) => ({ ...s.label, x: spots[i].x, y: spots[i].y, w: s.w, h: s.h })); // what was drawn where, for the checks
  }

  // the fall marker
  if (d.fall) {
    drawFallMarker(ctx, U, CARD_W, {
      x: rect.x + d.fall.x * rect.w,
      y: Math.min(PHOTO_H - 200, Math.max(130, rect.y + d.fall.y * rect.h)), // keep the caption on the photo
      gaugeX: CARD_W - CANVAS.safe.right * U,
      line1: 'your ghost fell here',
      line2: `${formatClock(d.fall.time)}, ${Math.round(d.fall.share * 100)}% of the climb`,
      since: Infinity,
    }, true);
  }
  ctx.restore();
  mark(0, 0, CARD_W, PHOTO_H);

  // the photo fades into the card, then the strip of moments, the wordmark, result, stats, date
  const grad = ctx.createLinearGradient(0, PHOTO_H - 140, 0, PHOTO_H);
  grad.addColorStop(0, 'rgba(8, 11, 13, 0)');
  grad.addColorStop(1, 'rgba(8, 11, 13, 1)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, PHOTO_H - 140, CARD_W, 140);
  drawStrip(ctx, moments, d, mark, aspect);
  if (d.logo) ctx.drawImage(d.logo, 64, 64, 220, (220 * 150) / 640);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = LOOK.chalk;
  ctx.font = 'italic 500 64px "Spectral", Georgia, serif';
  ctx.fillText(d.sentence, 64, 1650, CARD_W - 128);
  let x = 64;
  for (const [value, label] of [[d.stats.time, 'Time'], [d.stats.moves, 'Moves'], [d.stats.high, 'High point']]) {
    ctx.fillStyle = LOOK.chalk;
    ctx.font = '600 88px "Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif';
    const wv = ctx.measureText(value).width;
    ctx.fillText(value, x, 1770);
    ctx.fillStyle = LOOK.chalk2;
    ctx.font = '500 28px "Barlow", system-ui, sans-serif';
    const wl = ctx.measureText(label).width;
    ctx.fillText(label, x, 1806);
    x += Math.max(wv, wl) + 56;
  }
  ctx.fillStyle = LOOK.chalk3;
  ctx.font = '400 24px "Barlow", system-ui, sans-serif';
  const when = d.when || new Date();
  ctx.fillText(`${when.toLocaleDateString('en-CA')}  ·  Made with Ghost Route`, 64, 1862);
  // text blocks, the wordmark and the fall caption count as filled
  mark(0, 40, CARD_W, 160);
  mark(0, 1560, CARD_W, CARD_H);
    canvas.contentTiles = { tiles, cols: Math.ceil(CARD_W / TILE), rows: Math.ceil(CARD_H / TILE) };
  video.removeAttribute('src');
  video.load();
  return canvas;
}

/** Where the strobe strip sits on the card. */
const STRIP = { x: 48, y: 1112, w: CARD_W - 96, h: 420, gap: 10 };

/**
 * The strip of moments: one cell for each moment, all showing the same window of the wall (the area
 * the climber moved through), the holds as thin lines and your skeleton at that moment, so the eye
 * reads the climb left to right and sees the body against the holds. When no pose was read for a
 * moment, the climber's middle is a dot instead.
 * @param {number} aspect - frame height / width
 */
function drawStrip(ctx, moments, d, mark, aspect) {
  const n = moments.length;
  if (n === 0) return;
  // one window for every cell: where any of the bodies was, a little padded (frame fractions)
  let x0 = 1;
  let y0 = 1;
  let x1 = 0;
  let y1 = 0;
  const grow = (x, y) => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  };
  for (const m of moments) {
    if (m.p) m.p.forEach((j) => { if (j[2] >= MIN_VISIBILITY) grow(j[0], j[1]); });
    else if (m.cx !== null) grow(m.cx, m.cy);
  }
  if (x1 <= x0 || y1 <= y0) return;
  const padX = (x1 - x0) * 0.1 + 0.01;
  const padY = (y1 - y0) * 0.06 + 0.01;
  x0 = Math.max(0, x0 - padX);
  x1 = Math.min(1, x1 + padX);
  y0 = Math.max(0, y0 - padY);
  y1 = Math.min(1, y1 + padY);
  const cellW = (STRIP.w - STRIP.gap * (n - 1)) / n;
  const k = Math.min(cellW / (x1 - x0), (STRIP.h - 44) / ((y1 - y0) * aspect)); // card pixels per frame width
  const w = (x1 - x0) * k;
  moments.forEach((m, i) => {
    const cx = STRIP.x + i * (cellW + STRIP.gap);
    const cy = STRIP.y + 14;
    const ox = cx + (cellW - w) / 2;
    const rect = { x: ox - x0 * k, y: cy - y0 * k * aspect, w: k, h: k * aspect };
    ctx.save();
    ctx.fillStyle = 'rgba(8, 11, 13, 0.62)';
    ctx.fillRect(cx, STRIP.y, cellW, STRIP.h);
    ctx.strokeStyle = 'rgba(238, 242, 236, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx + 0.75, STRIP.y + 0.75, cellW - 1.5, STRIP.h - 1.5);
    ctx.beginPath();
    ctx.rect(cx, STRIP.y, cellW, STRIP.h);
    ctx.clip();
    // the holds
    ctx.strokeStyle = 'rgba(244, 247, 241, 0.7)';
    ctx.lineWidth = 1.6 * U;
    ctx.lineJoin = 'round';
    for (const hold of d.holds) {
      if (!hold.outline.length) continue;
      ctx.beginPath();
      outline(ctx, hold.outline, rect);
      ctx.stroke();
    }
    // the body: your skeleton, or the middle of the climber when there is no pose
    if (m.p) {
      drawSkeleton(ctx, m.p, rect, U * 0.8, 'you');
    } else if (m.cx !== null) {
      ctx.fillStyle = LOOK.ember;
      ctx.beginPath();
      ctx.arc(rect.x + m.cx * rect.w, rect.y + m.cy * rect.h, 7 * U, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = LOOK.chalk2;
    ctx.font = '500 26px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(formatClock(m.t - d.starts.you), cx + cellW / 2, STRIP.y + STRIP.h - 12);
  });
  mark(STRIP.x, STRIP.y, STRIP.x + STRIP.w, STRIP.y + STRIP.h);
}

function outline(ctx, pts, rect) {
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(rect.x + p.x * rect.w, rect.y + p.y * rect.h) : ctx.lineTo(rect.x + p.x * rect.w, rect.y + p.y * rect.h)));
  ctx.closePath();
}

async function openVideo(file) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = URL.createObjectURL(file);
  await new Promise((res, rej) => {
    video.addEventListener('loadeddata', res, { once: true });
    video.addEventListener('error', () => rej(new Error('Video could not be read')), { once: true });
  });
  return video;
}

function seek(video, t) {
  return new Promise((res) => {
    video.addEventListener('seeked', res, { once: true });
    video.currentTime = Math.max(0, t);
  });
}

/** The card's file name. @param {Date} [date] */
export function cardFileName(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `ghost-route-card-${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}.png`;
}
