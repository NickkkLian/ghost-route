/**
 * Taps module: turns a tap on the stage into a hold (and every hold of the same colour),
 * or removes the hold that was tapped. The image maths is in lib/holdfind.js.
 */

import { findHoldsAtTap } from '../lib/holdfind.js';

export class Taps {
  constructor() {
    this.canvas = null;
    this.stage = null;
    this.getHolds = () => [];
    this.listeners = new Map();
    this.enabled = false;
    this.tolerance = 30;
  }

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('./stage.js').Stage} stage - gives the picture's pixels and maps taps into the frame
   * @param {() => Array} getHolds - the current holds
   */
  init(canvas, stage, getHolds) {
    this.canvas = canvas;
    this.stage = stage;
    this.getHolds = getHolds;
    canvas.addEventListener('click', (e) => {
      if (this.enabled) this.handleTap(e);
    });
  }

  /** @param {boolean} enabled */
  setEnabled(enabled) {
    this.enabled = enabled;
    this.canvas.classList.toggle('tapping', enabled);
  }

  /** @param {MouseEvent} e */
  handleTap(e) {
    const at = this.stage.toFrame(e.clientX, e.clientY);
    const holds = this.getHolds();
    const hit = this.findHoldAt(at.x, at.y, holds);
    if (hit) {
      this.emit('removeHold', hit.id);
      return;
    }
    const pixels = this.stage.getPixels();
    if (!pixels) {
      this.emit('error', 'noFrame');
      return;
    }
    const firstId = holds.reduce((max, h) => Math.max(max, h.id), 0) + 1;
    const found = findHoldsAtTap(pixels, at.x, at.y, this.tolerance, firstId);
    if (found.error) {
      this.emit('error', found.error);
      return;
    }
    this.emit('holdsFound', found.holds, found.colour);
  }

  /**
   * The hold under a point, if any.
   * @param {number} fx - 0..1
   * @param {number} fy - 0..1
   * @param {Array} holds
   * @returns {object | null}
   */
  findHoldAt(fx, fy, holds) {
    for (const hold of holds) {
      const o = hold.outline;
      if (!o || o.length === 0) continue;
      let inside = false;
      for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
        const crosses = (o[i].y > fy) !== (o[j].y > fy) && fx < ((o[j].x - o[i].x) * (fy - o[i].y)) / (o[j].y - o[i].y) + o[i].x;
        if (crosses) inside = !inside;
      }
      if (inside) return hold;
    }
    return null;
  }

  /** @param {string} event @param {Function} callback */
  on(event, callback) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(callback);
  }

  /** @param {string} event @param {...any} args */
  emit(event, ...args) {
    (this.listeners.get(event) || []).forEach((cb) => cb(...args));
  }
}
