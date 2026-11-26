/**
 * Read CSS custom properties into a LOOK object for canvas use, and keep the canvas numbers
 * from DESIGN-DIRECTION §4 in one place. Called once at startup.
 * All lengths below are for a 720-wide frame: multiply by u = canvas.width / 720.
 */

export const LOOK = {};

/** Fonts the stage draws text with; they are loaded before the first draw and before every export. */
export const STAGE_FONTS = [
  '600 56px "Barlow Condensed"',
  '500 22px "Barlow Condensed"',
  '500 28px "Barlow"',
  '400 24px "Barlow"',
  'italic 500 22px "Spectral"',
];

/** Numbers for the graphics drawn on the stage (DESIGN-DIRECTION §4). */
export const CANVAS = {
  safe: { left: 29, right: 29, top: 77, bottom: 102 },
  plate: 'rgba(8, 11, 13, 0.72)',
  // §4.2 Lights out
  lightsDesaturate: 0.6,
  lightsDim: '#3F4C5E',
  lightsMs: 600,
  // §4.3 you and the ghost are skeletons only: yours solid ember, the ghost's dashed ecto. maskMaxShare: when more than this share of a frame changes, the camera moved and the body reading is not trusted
  ghost: { maskMaxShare: 0.25 },
  // §4.4 hold outlines
  hold: { underWidth: 5, bloomWidth: 3, coreWidth: 1.5, bloomBlurLow: 10, bloomBlurHigh: 16, alphaLow: 0.45, alphaHigh: 0.65, period: 3.2, drawOnMs: 320, swellMs: 400, swellFrom: 26, swellTo: 13, stepMs: 100 },
  // §4.7 gauge
  gauge: { tick: 5, marker: 12, follow: 0.25 },
  // §4.8 clock and chip
  clock: { x: 29, y: 77, w: 236, h: 104, hNoGhost: 64, radius: 6, size: 56, baseline: 50, inset: 14, chipTop: 62, chipH: 30, chipInset: 12, chipPad: 10, chipSize: 22, tri: 7, holdMs: 300, fadeMs: 180, pulseMs: 220, pulseScale: 1.08, minChangeMs: 1000 },
  // §4.9 fall
  fall: { ring: 10, line: 44, captionGap: 14, pingFrom: 10, pingTo: 28, pingMs: 600, captionDelay: 300, captionMs: 240, restAlpha: 0.85, slide: 24, slideMs: 900 },
  // §3.1b view
  zoom: { pad: 0.12, ms: 400 },
};

/**
 * Initialize LOOK by reading CSS custom properties.
 */
export function initLook() {
  const style = getComputedStyle(document.documentElement);
  const read = (name) => style.getPropertyValue(name).trim();

  LOOK.night0 = read('--night-0');
  LOOK.night1 = read('--night-1');
  LOOK.night2 = read('--night-2');
  LOOK.line = read('--line');
  LOOK.lineStrong = read('--line-strong');

  LOOK.chalk = read('--chalk');
  LOOK.chalk2 = read('--chalk-2');
  LOOK.chalk3 = read('--chalk-3');
  LOOK.ink = read('--ink');

  LOOK.ember = read('--ember');
  LOOK.emberDeep = read('--ember-deep');
  LOOK.ecto = read('--ecto');
  LOOK.ectoDeep = read('--ecto-deep');
  LOOK.alert = read('--alert');

  LOOK.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A '#rrggbb' colour with an alpha, as a canvas colour string.
 * @param {string} hex - '#rrggbb'
 * @param {number} alpha - 0..1
 * @returns {string}
 */
export function withAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
