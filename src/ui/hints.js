/**
 * The guided first run (R-P2-2): one short line tied to the control it points at, with a "×".
 * Which step shows is decided by lib/hints.js; this module only draws it and keeps it beside its
 * control as the page changes size.
 */

import { TEXT } from './controls.js';

const GAP = 10;
const EDGE = 8;

export class Hints {
  constructor() {
    this.step = null;
    this.target = null;
    this.onDismiss = () => {};
  }

  /**
   * @param {{stageWrap: HTMLElement, status: HTMLElement}} roots
   * @param {() => void} onDismiss - the user pressed "×"
   */
  init(roots, onDismiss) {
    this.roots = roots;
    this.onDismiss = onDismiss;
    this.count = document.createElement('span');
    this.count.className = 'hint-count';
    this.text = document.createElement('span');
    this.text.className = 'hint-text';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'hint-close';
    close.setAttribute('aria-label', TEXT.hideHints);
    close.title = TEXT.hideHints;
    close.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
    close.addEventListener('click', () => this.onDismiss());
    this.el = document.createElement('div');
    this.el.className = 'hint';
    this.el.id = 'hint';
    this.el.setAttribute('role', 'note');
    this.el.hidden = true;
    this.el.append(this.count, this.text, close);
    document.body.append(this.el);
    const place = () => this.place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, { passive: true });
  }

  /**
   * Show one step beside its control, or nothing.
   * @param {1 | 2 | 3 | null} step
   * @param {HTMLElement | null} target - the control the step points at
   */
  show(step, target) {
    if (this.target && this.target !== target) this.target.classList.remove('hint-target');
    this.roots.stageWrap.classList.toggle('hint-pulse', step === 1);
    this.step = step;
    this.target = step === null ? null : target;
    if (step === null || !target) {
      this.el.hidden = true;
      return;
    }
    target.classList.add('hint-target');
    this.count.textContent = TEXT.stepOf(step);
    this.text.textContent = TEXT.steps[step - 1];
    this.el.dataset.step = String(step);
    this.place();
  }

  /** Keep the line beside its control: under it in the top half of the window, above it in the bottom half. */
  place() {
    const t = this.target;
    if (!t || this.step === null) return;
    const r = t.getBoundingClientRect();
    const away = r.width === 0 || document.body.classList.contains('card-open') || t.disabled;
    this.el.hidden = away;
    if (away) return;
    const cw = this.el.offsetWidth;
    const ch = this.el.offsetHeight;
    const below = r.top + r.height / 2 < innerHeight / 2;
    let top = below ? r.bottom + GAP : r.top - ch - GAP;
    // above the pinned controls on a phone, the status line sits right over them: keep it readable
    const s = this.roots.status.getBoundingClientRect();
    if (!below && s.height > 0 && top < s.bottom && top + ch > s.top && getComputedStyle(this.roots.status).position === 'sticky') top = s.top - ch - GAP;
    const left = Math.max(EDGE, Math.min(innerWidth - cw - EDGE, r.left + r.width / 2 - cw / 2));
    this.el.dataset.side = below ? 'below' : 'above';
    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(top)}px`;
    this.el.style.setProperty('--caret', `${Math.round(Math.max(12, Math.min(cw - 12, r.left + r.width / 2 - left)))}px`);
  }
}
