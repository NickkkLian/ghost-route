/**
 * The height trace (DESIGN-DIRECTION §3.1): how high each climb was at each second. It is also
 * the scrubber: click or drag anywhere to seek, or use the arrow keys.
 */

import { LOOK, withAlpha } from './look.js';
import { heightAt } from '../lib/race.js';
import { formatClock } from './hud.js';

const GUTTER = 28; // the left strip where each hold's number tag sits
const TAG = 8; // radius of that tag
const PAD_TOP = 14;
const PAD_RIGHT = 16;
const AXIS = 26; // the bottom strip for the time labels
const FREE = 0.08; // share of the plot's height kept free above and below

/** Plain colours for the hold colours the app can find. */
const HOLD_COLOURS = { yellow: '#E8C84A', red: '#E0554A', orange: '#E88B3A', green: '#58B368', blue: '#4F86D6', purple: '#8E6BC4', pink: '#E37FB0', white: '#E8ECE6', black: '#555B5E', grey: '#8B9895' };

export class Trace {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.listeners = new Map();
    this.data = null;
    this.boxes = {};
    this.sec = 0; // the playhead, seconds since your start marker
    this.selected = null;
    this.W = 0;
    this.H = 0;
    this.dragging = false;
    this.dirty = true;
    this.progressive = false; // draw only what the playhead has passed
  }

  /** @param {HTMLCanvasElement} canvas */
  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.setAttribute('role', 'slider');
    canvas.setAttribute('tabindex', '0');
    canvas.setAttribute('aria-label', 'Height trace: how high each climb was at each second. Use the arrow keys to move.');
    canvas.removeAttribute('aria-hidden');
    canvas.setAttribute('aria-valuemin', '0');
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      canvas.setPointerCapture(e.pointerId);
      this.seekFromPointer(e);
    });
    canvas.addEventListener('pointermove', (e) => { if (this.dragging) this.seekFromPointer(e); });
    const stop = () => { this.dragging = false; };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('keydown', (e) => this.onKey(e));
    this.draw();
  }

  /**
   * @param {{yourPath: Array, ghostPath: Array | null, holds: Array<{height: number, colour: string, number?: number}>, moves: Array<{id: number, yourTime: number, ghostTime: number | null, kind: string}>, fall: {time: number, height: number} | null, duration: number} | null} data
   *   all times are seconds since each climb's own start marker
   */
  setData(data) {
    this.data = data;
    this.canvas.setAttribute('aria-valuemax', String(data ? data.duration.toFixed(1) : 0));
    this.dirty = true;
    this.draw();
  }

  /** @param {boolean} on - draw only what the playhead has passed (the race is not given away) */
  setProgressive(on) {
    this.progressive = on;
    this.dirty = true;
    this.draw();
  }

  /** @param {number} sec - seconds since your start marker */
  setPlayhead(sec) {
    const v = Math.max(0, sec);
    if (v === this.sec) return;
    this.sec = v;
    this.updateAria();
    this.draw();
  }

  /** @param {number | null} id - the selected move */
  setSelectedMove(id) {
    this.selected = id;
    this.draw();
  }

  on(event, cb) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(cb);
  }

  emit(event, ...args) {
    (this.listeners.get(event) || []).forEach((cb) => cb(...args));
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(2, Math.round(r.width * dpr));
    const h = Math.max(2, Math.round(r.height * dpr));
    if (w !== this.canvas.width || h !== this.canvas.height) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.dpr = dpr;
    this.W = r.width;
    this.H = r.height;
    this.draw();
  }

  get duration() {
    return this.data ? Math.max(1, this.data.duration) : 20;
  }

  /** A thin trace (the phone's pinned bar) has no labels, no legend and no hold strip. */
  get mini() {
    return this.H < 90;
  }

  plot() {
    if (this.mini) return { x0: 6, x1: Math.max(16, this.W - 6), y0: 8, y1: Math.max(18, this.H - 6) };
    const x0 = GUTTER;
    const x1 = Math.max(x0 + 10, this.W - PAD_RIGHT);
    const y0 = PAD_TOP;
    const y1 = Math.max(y0 + 10, this.H - AXIS);
    return { x0, x1, y0, y1 };
  }

  xOf(sec) {
    const p = this.plot();
    return p.x0 + (Math.max(0, Math.min(this.duration, sec)) / this.duration) * (p.x1 - p.x0);
  }

  yOf(height) {
    const p = this.plot();
    const span = p.y1 - p.y0;
    return p.y1 - (FREE + (1 - 2 * FREE) * height) * span;
  }

  seekFromPointer(e) {
    const r = this.canvas.getBoundingClientRect();
    const p = this.plot();
    const f = (e.clientX - r.left - p.x0) / (p.x1 - p.x0);
    const sec = Math.max(0, Math.min(this.duration, f * this.duration));
    this.emit('seek', sec);
  }

  onKey(e) {
    const step = e.shiftKey ? 1 : 0.1;
    let sec = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') sec = this.sec + step;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') sec = this.sec - step;
    else if (e.key === 'Home') sec = 0;
    else if (e.key === 'End') sec = this.duration;
    if (sec === null) return;
    e.preventDefault();
    this.emit('seek', Math.max(0, Math.min(this.duration, sec)));
  }

  updateAria() {
    const c = this.canvas;
    c.setAttribute('aria-valuenow', this.sec.toFixed(1));
    let text = `${this.sec.toFixed(1)} seconds`;
    const d = this.data;
    if (d && d.ghostPath && d.yourPath.length) {
      const you = heightAt(d.yourPath, this.sec);
      const ghost = heightAt(d.ghostPath, this.sec);
      if (Math.abs(you - ghost) > 0.01) text += you > ghost ? ', you are higher than your ghost' : ', your ghost is higher';
    }
    c.setAttribute('aria-valuetext', text);
  }

  /** Set the sentence for assistive tech once a gap is known. @param {string} text */
  setSpoken(text) {
    this.canvas.setAttribute('aria-valuetext', text);
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx || this.W < 20) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    this.boxes = {}; // where the legend and the playhead were drawn (CSS px), for the smoke test
    ctx.fillStyle = LOOK.night1 || '#10161A';
    ctx.fillRect(0, 0, this.W, this.H);
    const p = this.plot();
    const d = this.data;

    if (!this.mini) this.drawAxes(ctx, p);
    if (!d) {
      // nothing loaded yet: one dotted diagonal where the lines will be
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = LOOK.ecto;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.setLineDash([1, 6]);
      ctx.beginPath();
      ctx.moveTo(this.xOf(0), this.yOf(0));
      ctx.lineTo(this.xOf(this.duration), this.yOf(1));
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (!this.mini) this.drawHoldRows(ctx, p, d);
    this.drawLines(ctx, p, d);
    if (!this.mini) {
      this.drawMoveMarks(ctx, d);
      this.drawFall(ctx, d);
      this.drawLegend(ctx, p, d);
    }
    this.drawPlayhead(ctx, p, d);
  }

  drawAxes(ctx, p) {
    ctx.save();
    ctx.strokeStyle = LOOK.line || '#2A3640';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x0, p.y1 + 0.5);
    ctx.lineTo(p.x1, p.y1 + 0.5);
    ctx.stroke();
    ctx.fillStyle = LOOK.chalk3 || '#8B9895';
    ctx.font = '400 12px Barlow, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const total = this.duration;
    // ticks every 5 s; a narrow trace thins them out so the labels never touch
    let every = 5;
    while (this.xOf(every) - this.xOf(0) < 34 && every < total) every += 5;
    for (let s = 0; s <= total; s += every) {
      const x = this.xOf(s);
      ctx.beginPath();
      ctx.moveTo(x + 0.5, p.y1);
      ctx.lineTo(x + 0.5, p.y1 + 4);
      ctx.stroke();
      if (this.data && Math.abs(x - this.xOf(this.sec)) < 34) continue; // the playhead's own time takes this place
      ctx.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, Math.min(Math.max(x, p.x0 + 8), p.x1 - 8), p.y1 + 7);
    }
    ctx.restore();
  }

  drawHoldRows(ctx, p, d) {
    ctx.save();
    const rows = d.holds.map((h) => ({ h, y: Math.round(this.yOf(h.height)) + 0.5 })).sort((a, b) => b.y - a.y); // lowest first
    // each hold's number sits in the gutter on its row; two rows closer than a tag are pushed apart (the row line stays put)
    let lowest = Infinity;
    for (const r of rows) {
      r.tagY = Math.min(r.y, lowest - TAG * 2 - 1);
      lowest = r.tagY;
    }
    ctx.font = '600 11px "Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const { h, y, tagY } of rows) {
      ctx.strokeStyle = withAlpha(LOOK.chalk || '#EEF2EC', 0.1);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x0, y);
      ctx.lineTo(p.x1, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(GUTTER / 2, tagY, TAG, 0, Math.PI * 2);
      ctx.fillStyle = LOOK.night0 || '#080B0D';
      ctx.fill();
      ctx.strokeStyle = HOLD_COLOURS[h.colour] || LOOK.chalk2 || '#AAB6B2';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (h.number !== undefined) {
        ctx.fillStyle = LOOK.chalk || '#EEF2EC';
        ctx.fillText(String(h.number), GUTTER / 2, tagY + 0.5);
      }
    }
    ctx.restore();
  }

  /** Samples of a path every 0.1 s, cut at an end time. */
  sample(path, end) {
    if (!path || path.length === 0) return [];
    const last = Math.min(end ?? Infinity, path[path.length - 1].t);
    const out = [];
    for (let t = 0; t <= last + 1e-6; t += 0.1) out.push({ t, h: heightAt(path, t) });
    return out;
  }

  drawLines(ctx, p, d) {
    const cut = this.progressive ? this.sec : undefined;
    const you = this.sample(d.yourPath, cut);
    const ghostEnd = d.fall ? Math.min(d.fall.time, cut ?? Infinity) : cut;
    const ghost = d.ghostPath ? this.sample(d.ghostPath, ghostEnd) : [];
    ctx.save();
    // between the lines: the colour of whoever is higher, 10%
    if (you.length && ghost.length) {
      const n = Math.min(you.length, ghost.length);
      for (let i = 1; i < n; i++) {
        const higher = you[i].h + you[i - 1].h >= ghost[i].h + ghost[i - 1].h;
        ctx.fillStyle = withAlpha(higher ? LOOK.ember : LOOK.ecto, 0.1);
        ctx.beginPath();
        ctx.moveTo(this.xOf(you[i - 1].t), this.yOf(you[i - 1].h));
        ctx.lineTo(this.xOf(you[i].t), this.yOf(you[i].h));
        ctx.lineTo(this.xOf(ghost[i].t), this.yOf(ghost[i].h));
        ctx.lineTo(this.xOf(ghost[i - 1].t), this.yOf(ghost[i - 1].h));
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    const line = (pts, colour, dash) => {
      if (pts.length < 2) return;
      ctx.strokeStyle = colour;
      ctx.setLineDash(dash);
      ctx.beginPath();
      pts.forEach((s, i) => {
        if (i === 0) ctx.moveTo(this.xOf(s.t), this.yOf(s.h));
        else ctx.lineTo(this.xOf(s.t), this.yOf(s.h));
      });
      ctx.stroke();
    };
    line(ghost, LOOK.ecto, [7, 5]);
    line(you, LOOK.ember, []);
    ctx.restore();
  }

  drawMoveMarks(ctx, d) {
    if (!d.moves || d.moves.length === 0) return;
    ctx.save();
    for (const m of d.moves) {
      const isSel = m.id === this.selected;
      const r = isSel ? 5 : 3;
      const dot = (sec, path, colour) => {
        if (sec === null || sec === undefined || !path || (this.progressive && sec > this.sec)) return;
        const x = this.xOf(sec);
        const y = this.yOf(heightAt(path, sec));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        if (m.kind === 'foot') {
          ctx.strokeStyle = colour;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = colour;
          ctx.fill();
        }
        if (isSel) {
          ctx.strokeStyle = LOOK.chalk;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, r + 2, 0, Math.PI * 2);
          ctx.stroke();
        }
      };
      dot(m.yourTime, d.yourPath, LOOK.ember);
      if (!d.fall || m.ghostTime <= d.fall.time) dot(m.ghostTime, d.ghostPath, LOOK.ecto);
    }
    ctx.restore();
  }

  drawFall(ctx, d) {
    if (!d.fall || !d.ghostPath || (this.progressive && d.fall.time > this.sec)) return;
    const x = this.xOf(d.fall.time);
    const y = this.yOf(d.fall.height);
    ctx.save();
    ctx.strokeStyle = LOOK.ecto;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.stroke();
    const grad = ctx.createLinearGradient(0, y + 4, 0, y + 44);
    grad.addColorStop(0, withAlpha(LOOK.ecto, 0.8));
    grad.addColorStop(1, withAlpha(LOOK.ecto, 0));
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x, y + 44);
    ctx.stroke();
    ctx.fillStyle = LOOK.ecto;
    ctx.font = 'italic 400 14px Spectral, Georgia, serif';
    const label = `fell here, ${formatClock(d.fall.time)}`;
    const w = ctx.measureText(label).width;
    ctx.textBaseline = 'top';
    ctx.textAlign = x + w / 2 > this.W - 4 ? 'right' : 'center';
    ctx.fillText(label, ctx.textAlign === 'right' ? this.W - 6 : x, y + 48);
    ctx.restore();
  }

  drawLegend(ctx, p, d) {
    ctx.save();
    ctx.font = '500 14px Barlow, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    // top-left of the plot, unless the playhead runs through it: then top-right, so the two never meet
    const width = 24 + ctx.measureText('You').width + (d.ghostPath ? 16 + 24 + ctx.measureText('Ghost').width : 0);
    const head = this.xOf(this.sec);
    const clear = 10; // the playhead's handle and a little air
    const left = p.x0 + 12;
    const hitsLeft = head > left - clear && head < left + width + clear;
    let x = hitsLeft ? Math.max(left, p.x1 - 12 - width) : left;
    const y = p.y0 + 8;
    this.boxes.legend = { x, y: y - 9, w: width, h: 18 };
    const entry = (label, colour, dash) => {
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 18, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = LOOK.chalk2 || '#AAB6B2';
      ctx.fillText(label, x + 24, y);
      x += 24 + ctx.measureText(label).width + 16;
    };
    entry('You', LOOK.ember, []);
    if (d.ghostPath) entry('Ghost', LOOK.ecto, [5, 3]);
    ctx.restore();
  }

  drawPlayhead(ctx, p, d) {
    const x = Math.round(this.xOf(this.sec)) + 0.5;
    ctx.save();
    ctx.strokeStyle = LOOK.chalk;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, p.y0 - 4);
    ctx.lineTo(x, p.y1);
    ctx.stroke();
    ctx.fillStyle = LOOK.chalk;
    ctx.fillRect(x - 4.5, p.y0 - 9, 9, 9);
    if (this.mini) {
      ctx.restore();
      return;
    }
    // the time on the axis under it, over the tick labels (the top of the plot is the legend's)
    ctx.font = '600 14px "Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const label = formatClock(this.sec);
    const w = ctx.measureText(label).width;
    const cx = Math.min(Math.max(x, w / 2 + 6), this.W - w / 2 - 6);
    ctx.fillStyle = LOOK.night1 || '#10161A';
    ctx.fillRect(cx - w / 2 - 6, p.y1 + 3, w + 12, 20);
    ctx.fillStyle = LOOK.chalk;
    ctx.fillText(label, cx, p.y1 + 13.5);
    this.boxes.playhead = { x: x - 4.5, y: p.y0 - 9, w: 9, h: p.y1 - p.y0 + 9 };
    this.boxes.time = { x: cx - w / 2 - 6, y: p.y1 + 3, w: w + 12, h: 20 };
    // the two dots riding the lines
    const dot = (path, colour, ring) => {
      if (!path || path.length === 0) return;
      const y = this.yOf(heightAt(path, this.sec));
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      if (ring) {
        ctx.fillStyle = LOOK.night1;
        ctx.fill();
        ctx.strokeStyle = colour;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = colour;
        ctx.fill();
      }
    };
    dot(d.ghostPath, LOOK.ecto, true);
    dot(d.yourPath, LOOK.ember, false);
    ctx.restore();
  }
}
