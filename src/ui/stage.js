/**
 * Stage module: owns the visible canvas. Draws the main clip, the Lights grade, the ghost,
 * the hold outlines and the race instruments, in the order of DESIGN-DIRECTION §4.1.
 */

import { LOOK, CANVAS, STAGE_FONTS, withAlpha } from './look.js';
import { drawClock, drawGauge, drawFallMarker, formatClock, chipText, drawHoldLabel } from './hud.js';
import { tagWord } from '../lib/cardtext.js';
import { computeGap, heightAt, climbFinished } from '../lib/race.js';
import { jointsAt, smoothPath, centroidPath } from '../lib/posetrack.js';
import { distanceToOutline } from '../lib/contact.js';
import { drawSkeleton, drawOldTrail, drawFreshTrail } from './bodyfx.js';

const GLIDE = makeBezier(0.32, 0.72, 0, 1);
const OUT = makeBezier(0.23, 1, 0.32, 1);

export class Stage {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.player = null;
    this.poster = null;
    this.logo = null;
    this.holds = [];
    this.holdBorn = new Map();
    this.showHoldNumbers = false;
    this.hasScans = false;

    this.W = 0;
    this.H = 0;
    this.videoW = 720;
    this.videoH = 1280;
    this.animationId = null;

    // Lights
    this.lightsK = 0;
    this.lightsFrom = 0;
    this.lightsTo = 0;
    this.lightsT0 = 0;

    // Ghost settings
    this.nudge = { x: 0, y: 0, scale: 1 };

    // Race
    this.race = null; // { yourPath, ghostPath, low, high, fall }
    this.hud = { shown: null, prev: null, since: 0, pending: null, pendingSince: 0, changeAt: -1e9, textGap: 0, textAt: -1e9, you: 0, ghost: 0, fellWall: null };
    this.reading = null; // { done, total } while the clips are being read
    this.recording = false;

    // Body trace and beta breakdown
    this.body = { on: false, main: null, ghost: null }; // each: { frames, path, mode: 'pose' | 'simple' | 'file' }
    this.beta = null; // from lib/beta.js
    this.reachOrder = null; // holdId -> number
    this.numberedHolds = null; // holdIds that carry a number once the moves are read (null: every hold does)
    this.selectedHold = null;
    this.hoverHold = null;
    this.sideBySide = false;
    this.fileGhost = null; // { track, start, made }: a ghost with no video, only a body path

    // View: which part of the frame is shown
    this.zoomOn = true;
    this.routeBox = { x0: 0, y0: 0, x1: 1, y1: 1 };
    this.view = { x0: 0, y0: 0, x1: 1, y1: 1 };
    this.viewFrom = this.view;
    this.viewTo = this.view;
    this.viewT0 = 0;
  }

  /**
   * Initialize the stage with its canvas, and wait for the fonts it draws with.
   * @param {HTMLCanvasElement} canvas
   * @param {import('./player.js').Player} player
   */
  init(canvas, player) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.player = player;
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    this.fontsReady = this.loadFonts();
    const logo = new Image();
    logo.src = 'docs/design/logo.svg';
    logo.addEventListener('load', () => { this.logo = logo; });
  }

  /** Wait for every font the stage draws text with. @returns {Promise<void>} */
  async loadFonts() {
    try {
      await Promise.all(STAGE_FONTS.map((f) => document.fonts.load(f)));
    } catch {
      // fonts are only a nicety here: the fallback stack still draws
    }
  }

  /** @param {HTMLImageElement} img - the demo wall's first frame, shown before any video is loaded */
  setPoster(img) {
    this.poster = img;
    this.videoW = img.naturalWidth;
    this.videoH = img.naturalHeight;
    this.applyViewVars();
  }

  /** Match the canvas's pixel size to its size on the page. */
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(2, Math.round(rect.width * dpr));
    const h = Math.max(2, Math.round(rect.height * dpr));
    if (w !== this.canvas.width || h !== this.canvas.height) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.W = this.canvas.width;
    this.H = this.canvas.height;
  }

  /** The main clip has loaded: size the stage to its shape. */
  onMainLoaded() {
    const v = this.player.main;
    this.videoW = v.videoWidth;
    this.videoH = v.videoHeight;
    this.applyViewVars();
  }

  /** Put the view's shape into the CSS so the stage keeps the shape of what it shows. */
  applyViewVars() {
    const root = document.documentElement.style;
    root.setProperty('--clip-w', String(Math.max(1, (this.view.x1 - this.view.x0) * this.videoW * (this.sideBySide ? 2 : 1))));
    root.setProperty('--clip-h', String(Math.max(1, (this.view.y1 - this.view.y0) * this.videoH)));
  }

  /**
   * Set the holds to draw. A hold that has not been drawn before draws itself on.
   * @param {Array} holdList
   * @param {number} [delay=0] - ms to wait before the first new hold starts to draw on
   */
  setHolds(holdList, delay = 0) {
    const now = performance.now();
    let n = 0;
    // from the lowest hold up, one after another (§5)
    const fresh = holdList.filter((h) => !this.holdBorn.has(h.id)).sort((a, b) => b.seed.y - a.seed.y);
    for (const h of fresh) this.holdBorn.set(h.id, now + delay + n++ * CANVAS.hold.stepMs);
    this.holds = holdList;
    this.updateRouteBox();
  }

  /** @param {boolean} show - hold numbers, shown in Route Lens only */
  setShowHoldNumbers(show) {
    this.showHoldNumbers = show;
  }

  /**
   * Give the stage what it learned from reading the two clips.
   * @param {object | null} mainScan
   * @param {object | null} ghostScan
   */
  setScans(mainScan, ghostScan) {
    this.scans = { main: mainScan, ghost: ghostScan };
    // With Body trace off, both climbers are still shown as the path of their middle (read from the wall scan): no body shape is drawn
    this.quick = mainScan && ghostScan
      ? { main: { mode: 'simple', frames: [], path: smoothPath(centroidPath(mainScan.samples)) }, ghost: { mode: 'simple', frames: [], path: smoothPath(centroidPath(ghostScan.samples)) } }
      : null;
    this.updateRouteBox();
  }

  /** @param {object | null} race - { yourPath, ghostPath, low, high, fall } from main.js */
  setRace(race) {
    this.race = race;
    this.hud.fellWall = null;
  }

  /**
   * Body trace data. @param {{on: boolean, main: object | null, ghost: object | null}} body
   */
  setBody(body) {
    this.body = body;
  }

  /** @param {boolean} on - both clips side by side (always the whole picture) */
  setSideBySide(on) {
    this.sideBySide = on;
    this.retargetView();
    this.applyViewVars();
  }

  /** @param {{track: object, start: number, made: string} | null} file - a ghost file's body path */
  setFileGhost(file) {
    this.fileGhost = file;
  }

  /** @param {object | null} beta - the move list work from lib/beta.js */
  setBeta(beta) {
    this.beta = beta;
    this.reachOrder = beta ? beta.reachOrder : null;
    this.numberedHolds = beta ? beta.numbered : null; // only holds the lists mention carry a number
  }

  /** @param {number | null} id - the hold shown as selected (ember) */
  setSelectedHold(id) {
    this.selectedHold = id;
  }

  /** @param {number | null} id - the hold the pointer is over */
  setHoverHold(id) {
    this.hoverHold = id;
  }

  /**
   * The hold under a point of the frame, if any.
   * @param {{x: number, y: number}} pt - frame fractions
   * @returns {number | null} the hold's id
   */
  holdAt(pt) {
    const aspect = this.videoH / this.videoW;
    let best = null;
    for (const h of this.holds) {
      const d = distanceToOutline(pt, h.outline, aspect);
      if (d <= 0.03 && (!best || d < best.d)) best = { id: h.id, d };
    }
    return best ? best.id : null;
  }

  /** @param {{done: number, total: number} | null} reading - shown as a thin line along the bottom */
  setReading(reading) {
    this.reading = reading;
  }

  /**
   * Toggle Lights out (600 ms, glide); a second change in the middle starts from where it is.
   * @param {boolean} out
   * @param {boolean} [instant=false]
   */
  setLightsOut(out, instant = false) {
    this.lightsFrom = this.lightsK;
    this.lightsTo = out ? 1 : 0;
    this.lightsT0 = performance.now();
    if (instant || LOOK.reducedMotion) {
      this.lightsK = this.lightsTo;
      this.lightsFrom = this.lightsTo;
    }
  }

  /** @returns {boolean} whether the lights are out (or going out) */
  isLightsOut() {
    return this.lightsTo === 1;
  }

  /** @param {boolean} on - show only the route area (true) or the whole picture (false) */
  setZoom(on) {
    this.zoomOn = on;
    this.retargetView();
  }

  /** Work out the rectangle around all holds and both climbers, padded 12%. */
  updateRouteBox() {
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const h of this.holds) {
      add(h.bbox.x0, h.bbox.y0);
      add(h.bbox.x1, h.bbox.y1);
    }
    for (const scan of [this.scans?.main, this.scans?.ghost]) {
      if (!scan) continue;
      for (const s of scan.samples) {
        if (s.y === null) continue;
        add(s.x - 0.07, s.y);
        add(s.x + 0.07, s.y + 0.13); // the body hangs below its highest point
      }
    }
    if (x1 <= x0 || y1 <= y0) {
      this.routeBox = { x0: 0, y0: 0, x1: 1, y1: 1 };
    } else {
      const px = (x1 - x0) * CANVAS.zoom.pad;
      const py = (y1 - y0) * CANVAS.zoom.pad;
      this.routeBox = { x0: Math.max(0, x0 - px), y0: Math.max(0, y0 - py), x1: Math.min(1, x1 + px), y1: Math.min(1, y1 + py) };
    }
    this.retargetView();
  }

  /** Start moving the view toward the route area or the whole picture. */
  retargetView() {
    const whole = { x0: 0, y0: 0, x1: 1, y1: 1 };
    const target = this.zoomOn && !this.recording && !this.sideBySide && this.holds.length > 0 ? this.routeBox : whole;
    this.viewFrom = { ...this.view };
    this.viewTo = target;
    this.viewT0 = performance.now();
    if (LOOK.reducedMotion || this.recording) {
      this.view = { ...target };
      this.viewFrom = this.view;
      this.applyViewVars();
    }
  }

  /** While a video is being saved the stage shows the whole picture and draws the wordmark. @param {boolean} on */
  setRecording(on) {
    this.recording = on;
    this.retargetView();
  }

  /**
   * Where the race clock plate is on the page (viewport px), so nothing else is put over it.
   * @returns {{left: number, top: number, right: number, bottom: number} | null} null when no clip is shown
   */
  clockBox() {
    const main = this.player && this.player.main;
    if (!this.W || !main || main.readyState < 2 || main.videoWidth === 0) return null;
    const r = this.canvas.getBoundingClientRect();
    if (r.width === 0) return null;
    const side = this.sideBySide && this.player.hasGhost();
    const u = (side ? this.W / 2 : this.W) / 720;
    const k = r.width / this.W;
    const c = CANVAS.clock;
    const left = r.left + c.x * u * k;
    const top = r.top + c.y * u * k;
    return { left, top, right: left + c.w * u * k, bottom: top + c.h * u * k };
  }

  /** Where the whole frame lands on the canvas. */
  frameRect() {
    const v = this.view;
    const vw = v.x1 - v.x0;
    const vh = v.y1 - v.y0;
    return { x: (-v.x0 / vw) * this.W, y: (-v.y0 / vh) * this.H, w: this.W / vw, h: this.H / vh };
  }

  /**
   * Turn a position on the page into a position in the frame (0..1).
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{x: number, y: number}}
   */
  toFrame(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const fx = (clientX - r.left) / r.width;
    const fy = (clientY - r.top) / r.height;
    return { x: this.view.x0 + fx * (this.view.x1 - this.view.x0), y: this.view.y0 + fy * (this.view.y1 - this.view.y0) };
  }

  /** Start drawing every frame. */
  startDrawLoop() {
    if (this.animationId !== null) return;
    const frame = (now) => {
      this.player.tick(now);
      this.draw(now);
      this.animationId = requestAnimationFrame(frame);
    };
    this.animationId = requestAnimationFrame(frame);
  }

  /**
   * Draw one frame.
   * @param {number} now - performance.now()
   */
  draw(now) {
    const ctx = this.ctx;
    if (!ctx || this.W < 4) return;
    const player = this.player;
    const main = player.main;
    const haveVideo = main.readyState >= 2 && main.videoWidth > 0;
    if (!haveVideo && !this.poster) return;

    this.stepAnimations(now);
    if (this.sideBySide && player.hasGhost() && haveVideo) {
      this.drawSide(now);
      return;
    }
    const ghostVideo = player.hasGhost() && !this.fileGhost;
    const W = this.W;
    const H = this.H;
    const u = W / 720;
    const rect = this.frameRect();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // 1. the main clip, as filmed
    ctx.drawImage(haveVideo ? main : this.poster, rect.x, rect.y, rect.w, rect.h);

    // 2 and 3. the Lights grade, and the route's holds redrawn at their filmed colour
    if (this.lightsK > 0) this.drawLightsGrade(ctx, rect, haveVideo ? main : this.poster);

    const state = haveVideo && this.race && ghostVideo ? this.updateRace(now) : null;
    const bodyOn = haveVideo && this.body.on;
    const trailsOn = haveVideo && (this.body.on || Boolean(this.quick));
    // 4. hesitation light inside the holds
    if (bodyOn && this.beta) this.drawHesitation(ctx, rect);
    // 7. old trails (ghost under you)
    if (trailsOn) this.drawBody(ctx, rect, u, state, 'old');

    // 8. hold outlines
    this.drawHolds(ctx, rect, u, now);

    // 9 and 10. skeletons (ghost under you), then the fresh trails
    if (trailsOn) this.drawBody(ctx, rect, u, state, 'fresh');

    if (state) {
      // 11. the fall marker, 12. the height gauge, 13. the race clock and gap chip
      if (state.fallen) {
        const f = this.race.fall;
        drawFallMarker(ctx, u, W, {
          x: rect.x + f.x * rect.w,
          y: rect.y + f.y * rect.h,
          gaugeX: W - CANVAS.safe.right * u,
          line1: 'your ghost fell here',
          line2: `${formatClock(f.time)}, ${Math.round(f.share * 100)}% of the climb`,
          since: state.since,
        }, LOOK.reducedMotion);
      }
      this.drawGauge(ctx, rect, u, state);
      drawClock(ctx, u, { seconds: Math.max(0, player.time - player.mainStart), hasGhost: true, chip: state.chip });
    } else if (haveVideo) {
      drawClock(ctx, u, { seconds: Math.max(0, player.time - player.mainStart), hasGhost: false, chip: null });
    }

    // 14. the wordmark, saved video only
    if (this.recording && this.logo) {
      const lw = 150 * u;
      const lh = (lw * 150) / 640; // the logo's view box is 640 x 150
      ctx.globalAlpha = 0.7;
      ctx.drawImage(this.logo, CANVAS.safe.left * u, H - CANVAS.safe.bottom * u - lh, lw, lh);
      ctx.globalAlpha = 1;
    }

    if (this.reading) this.drawProgress(ctx, u);
  }

  /** The thin line along the bottom while the clips are being read. */
  drawProgress(ctx, u) {
    const p = this.reading.total ? this.reading.done / this.reading.total : 0;
    ctx.fillStyle = LOOK.chalk;
    ctx.fillRect(0, this.H - 2 * u, this.W * p, 2 * u);
  }

  /** Move the Lights and the view along. */
  stepAnimations(now) {
    if (this.lightsK !== this.lightsTo) {
      const p = Math.min(1, (now - this.lightsT0) / CANVAS.lightsMs);
      this.lightsK = this.lightsFrom + (this.lightsTo - this.lightsFrom) * GLIDE(p);
      if (p >= 1) this.lightsK = this.lightsTo;
    }
    const a = this.viewFrom;
    const b = this.viewTo;
    const v = this.view;
    if (v.x0 !== b.x0 || v.y0 !== b.y0 || v.x1 !== b.x1 || v.y1 !== b.y1) {
      const p = Math.min(1, (now - this.viewT0) / CANVAS.zoom.ms);
      const e = GLIDE(p);
      this.view = p >= 1 ? { ...b } : { x0: a.x0 + (b.x0 - a.x0) * e, y0: a.y0 + (b.y0 - a.y0) * e, x1: a.x1 + (b.x1 - a.x1) * e, y1: a.y1 + (b.y1 - a.y1) * e };
      this.applyViewVars();
    }
  }

  /** §4.2: take colour away, darken and cool, then redraw the untouched frame inside each hold. */
  drawLightsGrade(ctx, rect, source) {
    drawLightsGrade(ctx, this.W, this.H, rect, source, this.holds, this.lightsK);
  }

  /** §4.4: under-line, bloom, core; draw-on, swell and breathing. */
  drawHolds(ctx, rect, u, now) {
    if (this.holds.length === 0) return;
    const H = CANVAS.hold;
    const t = now / 1000;
    ctx.save();
    ctx.lineJoin = 'round';
    for (const hold of this.holds) {
      if (!hold.outline || hold.outline.length === 0) continue;
      const born = this.holdBorn.get(hold.id) ?? now;
      const sinceBorn = now - born;
      if (sinceBorn < 0) continue;
      const drawOn = LOOK.reducedMotion ? 1 : Math.min(1, sinceBorn / H.drawOnMs);
      const path = new Path2D();
      const pts = hold.outline.map((p) => ({ x: rect.x + p.x * rect.w, y: rect.y + p.y * rect.h }));
      path.moveTo(pts[0].x, pts[0].y);
      let length = 0;
      for (let i = 1; i <= pts.length; i++) {
        const p = pts[i % pts.length];
        const q = pts[i - 1];
        length += Math.hypot(p.x - q.x, p.y - q.y);
        if (i < pts.length) path.lineTo(p.x, p.y);
      }
      path.closePath();

      if (hold.tooLarge) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = LOOK.alert;
        ctx.lineWidth = H.coreWidth * u;
        ctx.setLineDash([8 * u, 6 * u]);
        ctx.stroke(path);
        ctx.setLineDash([]);
        continue;
      }

      // breathing: bloom blur and alpha ride a sine, each hold a little behind the last
      let blur;
      let bloomAlpha;
      if (LOOK.reducedMotion) {
        blur = 13 * u;
        bloomAlpha = 0.55;
      } else {
        const phase = (t / H.period + ((hold.id * 0.37) % 1)) % 1;
        const wave = Math.sin(phase * 2 * Math.PI) * 0.5 + 0.5;
        blur = (H.bloomBlurLow + (H.bloomBlurHigh - H.bloomBlurLow) * wave) * u;
        bloomAlpha = H.alphaLow + (H.alphaHigh - H.alphaLow) * wave;
        const swell = Math.max(0, Math.min(1, (sinceBorn - H.drawOnMs) / H.swellMs));
        if (swell < 1) blur = (H.swellFrom + (H.swellTo - H.swellFrom) * OUT(swell)) * u;
      }

      if (drawOn < 1) ctx.setLineDash([length, length]);
      ctx.lineDashOffset = length * (1 - drawOn);
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(4, 7, 10, 0.55)';
      ctx.lineWidth = H.underWidth * u;
      ctx.shadowBlur = 0;
      ctx.stroke(path);

      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = `rgba(238, 242, 236, ${bloomAlpha})`;
      ctx.lineWidth = H.bloomWidth * u;
      ctx.shadowColor = 'rgba(238, 242, 236, 0.9)';
      ctx.shadowBlur = blur;
      ctx.stroke(path);

      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#F4F7F1';
      ctx.lineWidth = H.coreWidth * u;
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.stroke(path);
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;

      // charge: a hand has just landed, and the hold takes that climber's colour and fades back (600 ms)
      const charge = this.body.on ? this.charge(hold.id) : null;
      const selected = hold.id === this.selectedHold;
      if (charge || selected) {
        const colour = charge ? (charge.who === 'you' ? LOOK.ember : LOOK.ecto) : LOOK.ember;
        const k = charge ? charge.k : 1;
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = withAlpha(colour, 0.9 * k);
        ctx.lineWidth = 3 * u;
        ctx.shadowColor = colour;
        ctx.shadowBlur = (13 + (24 - 13) * k) * u;
        ctx.stroke(path);
        ctx.globalCompositeOperation = 'source-over';
        ctx.shadowBlur = 0;
        ctx.strokeStyle = withAlpha(colour, Math.max(0.5, k));
        ctx.lineWidth = (1.5 + 1.5 * k) * u;
        ctx.stroke(path);
      }
    }

    if (this.showHoldNumbers) this.drawHoldNumbers(ctx, rect, u);
    ctx.restore();
    this.drawHoldTime(ctx, rect, u);
  }

  /** A small numbered tag above each hold: the number the moves list uses for it. */
  drawHoldNumbers(ctx, rect, u) {
    const r = 10 * u;
    this.holds.forEach((hold, i) => {
      if (!hold.outline || hold.outline.length === 0) return;
      if (this.numberedHolds && !this.numberedHolds.has(hold.id)) return;
      const xs = hold.outline.map((p) => rect.x + p.x * rect.w);
      const ys = hold.outline.map((p) => rect.y + p.y * rect.h);
      const x = (Math.min(...xs) + Math.max(...xs)) / 2;
      const y = Math.min(...ys) - 14 * u;
      const n = this.reachOrder && this.reachOrder.has(hold.id) ? this.reachOrder.get(hold.id) : i + 1;
      // the number stays centred above the hold; a type tag follows it to the right
      drawHoldLabel(ctx, x - r, y - r, { number: n, tag: tagWord(hold.tag) }, r);
    });
  }

  /** How strongly a hold is lit by a hand that has just landed on it, and whose hand it was. */
  charge(holdId) {
    if (!this.beta) return null;
    const player = this.player;
    const clock = { you: player.time, ghost: player.ghostTarget().time };
    let best = null;
    for (const who of ['you', 'ghost']) {
      const contacts = who === 'you' ? this.beta.contacts.main : this.beta.contacts.ghost;
      if (who === 'ghost' && (player.time < player.mainStart && !player.showBeforeStart)) continue;
      for (const c of contacts) {
        if (c.holdId !== holdId) continue;
        const age = clock[who] - c.start;
        if (age < 0 || age > 3) continue;
        const k = Math.exp((-age * 1000) / 600);
        if (!best || k > best.k) best = { who, k };
      }
    }
    return best && best.k > 0.02 ? best : null;
  }

  /** §4.4 hesitation light: each hold filled with the colour of whoever waited longer there. */
  drawHesitation(ctx, rect) {
    const { you, ghost } = this.beta.hesitation;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const hold of this.holds) {
      const a = you.get(hold.id) || 0;
      const b = ghost.get(hold.id) || 0;
      const seconds = Math.max(a, b);
      if (seconds <= 0 || !hold.outline || hold.outline.length === 0) continue;
      ctx.globalAlpha = Math.min(0.34, 0.06 + 0.07 * seconds);
      ctx.fillStyle = a >= b ? LOOK.ember : LOOK.ecto;
      ctx.beginPath();
      addPath(ctx, hold.outline, rect);
      ctx.fill();
    }
    ctx.restore();
  }

  /** On hover or selection: the time spent at the hold, on a small plate beside it. */
  drawHoldTime(ctx, rect, u) {
    if (!this.beta || !this.body.on) return;
    for (const id of new Set([this.hoverHold, this.selectedHold])) {
      if (id === null || id === undefined) continue;
      const hold = this.holds.find((h) => h.id === id);
      if (!hold || !hold.outline || hold.outline.length === 0) continue;
      const a = this.beta.hesitation.you.get(id) || 0;
      const b = this.beta.hesitation.ghost.get(id) || 0;
      const seconds = Math.max(a, b);
      if (seconds <= 0) continue;
      const right = Math.max(...hold.outline.map((p) => p.x));
      const mid = hold.outline.reduce((s, p) => s + p.y, 0) / hold.outline.length;
      const text = `${seconds.toFixed(1)} s`;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = `600 ${16 * u}px "Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(text).width + 14 * u;
      const h = 24 * u;
      let x = rect.x + right * rect.w + 8 * u;
      if (x + w > this.W - 4 * u) x = rect.x + Math.min(...hold.outline.map((p) => p.x)) * rect.w - 8 * u - w;
      const y = rect.y + mid * rect.h;
      ctx.fillStyle = CANVAS.plate;
      ctx.beginPath();
      ctx.roundRect(x, y - h / 2, w, h, 4 * u);
      ctx.fill();
      ctx.fillStyle = a >= b ? LOOK.ember : LOOK.ecto;
      ctx.fillText(text, x + 7 * u, y + 1 * u);
      ctx.restore();
    }
  }

  /**
   * One climber's part of the body trace for the current moment.
   * @param {'old' | 'fresh'} layer
   * @param {'you' | 'ghost'} who
   */
  bodyOne(ctx, rect, u, layer, who) {
    const player = this.player;
    let track;
    let t;
    let from;
    if (who === 'you') {
      track = (this.body.on && this.body.main) || (this.quick && this.quick.main);
      t = player.time;
      from = player.mainStart;
    } else if (this.fileGhost) {
      if (player.time < player.mainStart) return;
      track = this.fileGhost.track;
      from = this.fileGhost.start;
      t = from + (player.time - player.mainStart);
    } else {
      if (!player.hasGhost() || (player.time < player.mainStart && !player.showBeforeStart)) return;
      track = (this.body.on && this.body.ghost) || (this.quick && this.quick.ghost);
      t = player.ghostTarget().time;
      from = player.ghostStart;
    }
    if (!track) return;
    if (layer === 'old') {
      drawOldTrail(ctx, track.path, t, rect, u, who, from);
      return;
    }
    if (track.mode !== 'simple') {
      const p = jointsAt(track.frames, t);
      if (p) drawSkeleton(ctx, p, rect, u, who);
    }
    drawFreshTrail(ctx, track.path, t, rect, u, who, from, LOOK.reducedMotion);
  }

  /**
   * The body trace: old trails (before the outlines) or skeletons and fresh trails (after them).
   * Your climber is drawn over the ghost; the ghost follows the same nudge as its picture.
   * @param {'old' | 'fresh'} layer
   */
  drawBody(ctx, rect, u, state, layer) {
    if (!(state && state.fallen)) {
      const n = this.nudge;
      ctx.save();
      ctx.translate(this.W / 2 + n.x * this.W, this.H / 2 + n.y * this.H);
      ctx.scale(n.scale, n.scale);
      ctx.translate(-this.W / 2, -this.H / 2);
      this.bodyOne(ctx, rect, u, layer, 'ghost');
      ctx.restore();
    }
    this.bodyOne(ctx, rect, u, layer, 'you');
  }

  /** Side by side: your clip on the left and the earlier attempt on the right, each with its own body trace. */
  drawSide(now) {
    const ctx = this.ctx;
    const player = this.player;
    const W = this.W;
    const H = this.H;
    const half = W / 2;
    const u = half / 720;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const v = this.view;
    const vw = v.x1 - v.x0;
    const vh = v.y1 - v.y0;
    const rect = { x: (-v.x0 / vw) * half, y: (-v.y0 / vh) * H, w: half / vw, h: H / vh };
    const state = this.race ? this.updateRace(now) : null;
    for (const who of ['you', 'ghost']) {
      const video = who === 'you' ? player.main : player.ghost;
      ctx.save();
      ctx.translate(who === 'you' ? 0 : half, 0);
      ctx.beginPath();
      ctx.rect(0, 0, half, H);
      ctx.clip();
      if (video.readyState >= 2) ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h);
      if (this.lightsK > 0 && video.readyState >= 2) drawLightsGrade(ctx, half, H, rect, video, this.holds, this.lightsK);
      if (this.body.on && this.beta) this.drawHesitation(ctx, rect);
      if (this.body.on || this.quick) this.bodyOne(ctx, rect, u, 'old', who);
      this.drawHolds(ctx, rect, u, now);
      if (this.body.on || this.quick) this.bodyOne(ctx, rect, u, 'fresh', who);
      if (who === 'you') drawClock(ctx, u, { seconds: Math.max(0, player.time - player.mainStart), hasGhost: true, chip: state ? state.chip : null });
      ctx.restore();
    }
    ctx.fillStyle = withAlpha(LOOK.chalk, 0.25);
    ctx.fillRect(half - 0.5, 0, 1, H);
  }

  /**
   * Work out the race for this frame: gap, who leads, the fall, and the chip's animation.
   * @returns {{fallen: boolean, since: number, chip: object | null, gap: object, finished: boolean, ghostElapsed: number, elapsed: number, at: number}}
   *   finished: your climb is over, so the gap is the race result; at: the frame time it was worked out
   */
  updateRace(now) {
    const player = this.player;
    const race = this.race;
    const hud = this.hud;
    const elapsed = Math.max(0, player.time - player.mainStart);
    const target = player.ghostTarget();
    const duration = player.ghostDuration();
    const before = player.time < player.mainStart;
    const ghostElapsed = Math.max(0, target.time - player.ghostStart);
    const atEnd = target.time >= duration - 0.001 && !before;
    const fallen = Boolean(race.fall) && atEnd && !player.fadeAtEnd;

    // the fall starts when the ghost's last frame is reached while playing
    if (fallen && hud.fellWall === null) hud.fellWall = player.playing ? now : -Infinity;
    if (!fallen) hud.fellWall = null;
    const since = fallen ? (hud.fellWall === -Infinity ? Infinity : now - hud.fellWall) : 0;

    const gap = computeGap(race.yourPath, race.ghostPath, elapsed);
    // once your climb is finished, computeGap gives the one race result (the route card's)
    const finished = climbFinished(race.yourPath, elapsed);
    const kind = fallen ? 'fell' : gap.leader;

    // a change of leader holds for 0.3 s, and the chip changes at most once a second;
    // at the finish the result shows at once and stays, so the chip never flicks back
    const c = CANVAS.clock;
    if (finished && hud.shown !== null && player.playing) {
      if (kind !== hud.shown) {
        hud.prev = hud.shown;
        hud.shown = kind;
        hud.since = now;
        hud.changeAt = now;
      }
      hud.textGap = gap.gap;
      hud.textAt = now;
      hud.pending = null;
    } else if (hud.shown === null || !player.playing) {
      if (hud.shown !== kind) {
        hud.prev = null;
        hud.shown = kind;
        hud.since = -Infinity;
      }
      hud.textGap = gap.gap;
      hud.textAt = now;
      hud.pending = null;
    } else if (kind !== hud.shown) {
      if (hud.pending !== kind) {
        hud.pending = kind;
        hud.pendingSince = now;
      } else if (now - hud.pendingSince >= c.holdMs && now - hud.changeAt >= c.minChangeMs) {
        hud.prev = hud.shown;
        hud.shown = kind;
        hud.since = now;
        hud.changeAt = now;
        hud.pending = null;
        hud.textGap = gap.gap; // the number changes with the leader, never "0.0 s behind"
        hud.textAt = now;
      }
    } else {
      hud.pending = null;
    }
    if (player.playing && now - hud.textAt >= c.minChangeMs) {
      hud.textGap = gap.gap;
      hud.textAt = now;
    }

    const sinceChange = now - hud.since;
    const fade = LOOK.reducedMotion || !hud.prev ? 1 : Math.min(1, sinceChange / c.fadeMs);
    const pulse = LOOK.reducedMotion || !hud.prev ? 1 : Math.min(1, sinceChange / c.pulseMs);
    const chip = { kind: hud.shown, text: chipText(hud.shown, hud.textGap, race.fall ? race.fall.time : 0), prevKind: hud.prev, fade, pulse };
    this.lastState = { fallen, since, chip, gap, finished, ghostElapsed, elapsed, at: now };
    return this.lastState;
  }

  /** The height gauge: the line, a tick at each hold, and the two markers. */
  drawGauge(ctx, rect, u, state) {
    const race = this.race;
    const yOf = (frameY) => rect.y + frameY * rect.h;
    const hud = this.hud;
    const youTarget = heightAt(race.yourPath, state.elapsed);
    const ghostTarget = state.fallen ? race.fall.height : heightAt(race.ghostPath, state.ghostElapsed);
    const follow = CANVAS.gauge.follow;
    hud.you += (youTarget - hud.you) * follow;
    hud.ghost += (ghostTarget - hud.ghost) * follow;
    const lerpY = (h) => yOf(race.low + (race.high - race.low) * h);
    const ticks = [];
    for (const hold of this.holds) {
      const cy = (hold.bbox.y0 + hold.bbox.y1) / 2;
      const h = (race.low - cy) / (race.low - race.high);
      if (h >= 0 && h <= 1) ticks.push(lerpY(h));
    }
    drawGauge(ctx, u, this.W, { yBottom: lerpY(0), yTop: lerpY(1), ticks, you: lerpY(hud.you), ghost: lerpY(hud.ghost) });
  }

  /**
   * Get pixels at working size (640 wide) for tapping.
   * @returns {{data: Uint8ClampedArray, width: number, height: number} | null}
   */
  getPixels() {
    const v = this.player.main;
    if (v.readyState < 2) return null;
    const width = 640;
    const height = Math.round((width * v.videoHeight) / v.videoWidth);
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(v, 0, 0, width, height);
    const data = cx.getImageData(0, 0, width, height);
    return { data: data.data, width, height };
  }
}

/**
 * §4.2 Lights out on any canvas: desaturate, darken and cool, then redraw the untouched frame
 * inside each hold. Used by the stage and by the route card.
 * @param {number} k - lights out amount, 0..1
 */
export function drawLightsGrade(ctx, W, H, rect, source, holds, k) {
  ctx.save();
  ctx.globalCompositeOperation = 'saturation';
  ctx.globalAlpha = CANVAS.lightsDesaturate * k;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 1;
  ctx.fillStyle = mixHex('#FFFFFF', CANVAS.lightsDim, k);
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  if (holds.length > 0) {
    ctx.globalAlpha = k;
    ctx.beginPath();
    for (const h of holds) addPath(ctx, h.outline, rect);
    ctx.clip();
    ctx.drawImage(source, rect.x, rect.y, rect.w, rect.h);
  }
  ctx.restore();
}

/** Add a hold outline (fractions of the frame) to the current path. */
function addPath(ctx, outline, rect) {
  if (!outline || outline.length === 0) return;
  ctx.moveTo(rect.x + outline[0].x * rect.w, rect.y + outline[0].y * rect.h);
  for (let i = 1; i < outline.length; i++) ctx.lineTo(rect.x + outline[i].x * rect.w, rect.y + outline[i].y * rect.h);
  ctx.closePath();
}

/** Mix two '#rrggbb' colours. @param {number} f 0 = a, 1 = b */
function mixHex(a, b, f) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift) => Math.round(((pa >> shift) & 255) + ((((pb >> shift) & 255) - ((pa >> shift) & 255)) * f));
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** A CSS-style cubic-bezier easing: returns a function of progress 0..1. */
function makeBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t) => ((ay * t + by) * t + cy) * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-5) break;
      const d = (3 * ax * t + 2 * bx) * t + cx;
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    return sampleY(t);
  };
}
