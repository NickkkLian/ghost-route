/**
 * Controls module: builds the DOM for the header, the transport row, the right column and the
 * status line. Owns TEXT, the one place where every sentence on screen lives.
 */

import { formatClock } from './hud.js';

export const TEXT = {
  // first run
  promise: 'Tap the holds once, and watch your old self climb beside you as a ghost.',
  watchDemo: 'Watch the demo climb',
  loadVideo: 'Load your own video',
  firstRunStatus: 'Nothing is uploaded. Your video stays on this device.',
  steps: ['Tap a hold on the picture', 'Load an earlier attempt', 'Press play'],
  stepOf: (n) => `${n} of 3`,
  hideHints: 'Hide the hints',
  // header
  staysOnDevice: 'Stays on this device',
  staysOnDeviceHint: 'Your videos are read by this page only. Nothing is uploaded.',
  noVideoYet: 'No video yet',
  youChip: 'You',
  ghostChip: 'Ghost',
  loadEarlier: 'Load an earlier attempt',
  lineUp: 'Line up',
  lightsOn: 'Lights on',
  lightsOut: 'Lights out',
  lightsHint: 'Lights out: dim the wall so the two skeletons stand out',
  soundOff: 'Sound off',
  soundOn: 'Sound on',
  noSound: 'This browser can\'t play sound. The replay works the same without it.',
  // line up
  yourStart: (t) => `Your climb starts at ${formatClock(t)}`,
  theirStart: (t) => `The earlier climb starts at ${formatClock(t)}`,
  setToNow: 'Set to now',
  earlier: '0.1 s earlier',
  later: '0.1 s later',
  closeLineUp: 'Done',
  // transport
  play: 'Play',
  pause: 'Pause',
  backFrame: 'Back a frame',
  forwardFrame: 'Forward a frame',
  speed: 'Speed',
  scrub: 'Move through the video',
  tapHolds: 'Tap holds',
  tappingHolds: 'Tapping holds',
  zoomRoute: 'Zoom to the route',
  wholePicture: 'Whole picture',
  // ghost settings
  ghostTitle: 'Ghost',
  nudgeX: 'Left/right',
  nudgeY: 'Up/down',
  nudgeSize: 'Size',
  showBefore: 'Show ghost before the start',
  fadeAtEnd: 'Fade ghost at the end',
  swap: 'Swap',
  swapHint: 'Swap which video is the ghost',
  // body trace and moves
  bodyTrace: 'Body trace',
  bodyTraceOn: 'Body trace on',
  findingBody: 'Finding your body in the video. This runs on your device.',
  findingBodyProgress: (n, m) => `Finding your body: ${n} of ${m} frames. This runs on your device.`,
  bodyFound: 'Body trace is on.',
  bodySimple: 'Body trace is using a simpler method on this clip.',
  bodyFailed: 'The body trace could not start. Check your connection and try again.',
  movesTitle: 'Moves',
  holdTimesTitle: 'Time on each hold',
  movesEmpty: '',
  movesSimple: 'No move list for this clip.',
  movesNone: 'No moves found.',
  movesNeedHolds: 'Tap the route holds first.',
  traceTheBody: 'Trace the body',
  ghostSettings: 'Ghost settings',
  statTime: 'Time',
  statMoves: 'Moves',
  statHigh: 'High point',
  // route card
  cardTitle: 'Route card',
  saveCard: 'Save route card',
  backToClimb: 'Back to the climb',
  cardReady: 'Your route card is ready.',
  cardSaved: (name) => `Saved ${name} to your downloads.`,
  cardPreviewLabel: 'Open the route card on the picture',
  // compare, ghost file
  modeGhost: 'Ghost',
  modeSide: 'Side by side',
  modeLabel: 'How the two climbs are shown',
  exportGhost: 'Export ghost file',
  loadGhostFile: 'Load ghost file',
  ghostFileTitle: 'Ghost file',
  ghostFileHint: 'Body path only, no video',
  ghostFileBad: 'This ghost file could not be read. It may be from a different version.',
  ghostFileLoaded: (date) => `Racing a ghost file from ${date}. No video, skeleton only.`,
  ghostFileSaved: (name) => `Saved ${name}. It holds the body path only, no video.`,
  ghostFileNeedsBody: 'Switch on Body trace first.',
  // attempt graveyard
  saveGrave: 'Save to graveyard',
  pastAttempts: 'Past attempts',
  pastLabel: (when, result) => `Race your attempt from ${when}: ${result}`,
  pastWhen: (when) => {
    const [d, t] = when.split(' ');
    const [y, m, day] = d.split('-').map(Number);
    const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
    return `${day} ${month} ${y}, ${t}`;
  },
  pastResult: (sent, high) => `${sent ? 'Sent' : 'Fell'}, high point ${Math.round(high * 100)}%`,
  graveSaved: 'Saved to the graveyard on this device. Pick it from Past attempts to race it.',
  graveFull: 'There is no room left on this device for another attempt.',
  graveBad: 'This attempt could not be read. Pick another one.',
  pastLoaded: (when) => `Racing your attempt from ${when}. No video, skeleton only.`,
  // result and save
  resultTitle: 'Result',
  saveVideo: 'Save video',
  saveAgain: 'Save again',
  saved: 'Saved',
  saving: (n, m) => `Saving, ${n} of ${m} seconds`,
  cancel: 'Cancel',
  noRecorder: "This browser can't save video. Use your computer's screen recorder on the picture instead.",
  savingStatus: 'Saving your replay. Keep this tab open.',
  savedStatus: (name, mb) => `Saved ${name}, ${mb} MB, to your downloads.`,
  saveCancelled: 'Saving cancelled. Nothing was downloaded.',
  saveFailed: 'The video could not be saved. Try again, or use your computer\'s screen recorder on the picture.',
  // status line
  readingWall: (n, m) => `Reading the wall: ${n} of ${m} frames.`,
  demoLoading: 'Loading the demo climb.',
  tapOne: 'Tap a hold on the picture to light up the route.',
  tapOneColour: 'Tap one hold and the whole route lights up.',
  holdsSaved: 'Holds saved. Press play to watch.',
  clipLoaded: 'Video loaded. Tap a hold on the picture to light up the route.',
  ghostLoaded: 'Earlier attempt loaded. Press play to race it.',
  ghostLeads: (s) => `You are ${s} s behind your ghost.`,
  youLead: (s) => `You are ${s} s ahead of your ghost.`,
  level: 'You and your ghost are level.',
  ghostFell: (t) => `Your ghost fell at ${t}.`,
  // problems
  videoError: 'This video could not be opened. Try an .mp4 file saved from your phone.',
  tooSmall: 'That spot is too small or too mixed. Try the middle of a hold.',
  noOutline: 'No outline could be drawn there. Try the middle of a hold.',
  tooLarge: 'This outline is very large. Try a lower colour setting.',
  noFrame: 'The picture is not ready yet. Wait a moment and try again.',
  holdsRestored: (n) => `${n} ${n === 1 ? 'hold' : 'holds'} brought back from your last visit.`,
  holdRemoved: (n) => `Hold removed. ${n} ${n === 1 ? 'hold' : 'holds'} left.`,
  // type tags on the route card
  holdTagLabel: (n) => `Hold ${n}`,
  holdTagGroup: (n) => `What kind of hold is hold ${n}`,
  closeTags: 'Close',
  tagWords: { jug: 'Jug', crimp: 'Crimp', sloper: 'Sloper', pinch: 'Pinch', foot: 'Foot' },
  holdTagged: (n, word) => `Hold ${n} is a ${word.toLowerCase()} on the route card.`,
  holdUntagged: (n) => `Hold ${n} has no tag now.`,
  holdsFound: (count, colour) => `${count} ${colour} ${count === 1 ? 'hold' : 'holds'} found. Tap a hold to remove it.`,
};

/** Build an element. @param {string} tag @param {object} [props] @param {...(Node|string)} kids */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== false && v !== null && v !== undefined) el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids) el.append(kid);
  return el;
}

const SVG = 'http://www.w3.org/2000/svg';
/** The icon paths, all on a 24 x 24 grid, 1.75 px stroke, round caps: one family for every control. */
const ICONS = {
  play: '<path d="M8 5.5v13l10-6.5z"/>',
  pause: '<path d="M8 5.5v13M16 5.5v13"/>',
  back: '<path d="M15 5.5 8 12l7 6.5"/>',
  forward: '<path d="m9 5.5 7 6.5-7 6.5"/>',
  lights: '<path d="M9 17.5h6M10 20.5h4M12 3.5a5.5 5.5 0 0 0-3.2 10c.5.4.7.9.7 1.5V17h5v-2c0-.6.2-1.1.7-1.5A5.5 5.5 0 0 0 12 3.5Z"/>',
  zoom: '<path d="M4 9V4.5h4.5M15.5 4.5H20V9M20 15v4.5h-4.5M8.5 19.5H4V15"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  body: '<circle cx="12" cy="5" r="1.6"/><path d="M12 7.5v6M7 10l5-2.5 5 2.5M12 13.5l-3.5 6M12 13.5l3.5 6"/>',
  tap: '<circle cx="12" cy="12" r="2"/><circle cx="12" cy="12" r="7"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
  save: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  card: '<rect x="6" y="3.5" width="12" height="17" rx="2"/><path d="m6 16 4-4 3 3 2-2 3 3"/>',
  upload: '<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9M5 19.5h14"/>',
  ghostFile: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4M10 14.5h5M10 17.5h3"/>',
  lineUp: '<path d="M5 8h14M5 16h14"/><circle cx="9" cy="8" r="2.2"/><circle cx="15" cy="16" r="2.2"/>',
  swap: '<path d="M6 8h12l-3-3M18 16H6l3 3"/>',
  ghost: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8.5 15c0-3 1-5 3.5-5s3.5 2 3.5 5"/>',
  side: '<rect x="3.5" y="5.5" width="7.5" height="13" rx="1.5"/><rect x="13" y="5.5" width="7.5" height="13" rx="1.5"/>',
  settings: '<path d="M5 8h4M13 8h6M5 16h8M17 16h2"/><circle cx="11" cy="8" r="2"/><circle cx="15" cy="16" r="2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  past: '<path d="M6 4.5h12M5 7.5h14"/><rect x="4" y="10.5" width="16" height="9" rx="2"/><path d="M10 15h4"/>',
  sound: '<path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
};

/** An icon as an inline SVG, drawn in the text colour. @param {string} name */
function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.innerHTML = ICONS[name];
  return svg;
}

/** A button that shows only an icon; the words are its name and tooltip. */
function iconButton(name, label, props = {}, kids = []) {
  return h('button', { type: 'button', 'aria-label': label, title: label, ...props }, icon(name), ...kids);
}

/** A real switch: icon, then a track with a knob that slides when it is on. The words are its name and tooltip. */
function switchButton(name, label, props = {}) {
  return h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': 'false', 'aria-label': label, title: label, ...props }, icon(name), h('span', { class: 'track' }, h('span', { class: 'knob' })));
}

export class Controls {
  constructor() {
    this.listeners = new Map();
    this.els = {};
    this.saving = false;
  }

  /**
   * Build the controls into the page's containers.
   * @param {{header: HTMLElement, transport: HTMLElement, status: HTMLElement, right: HTMLElement}} roots
   */
  init(roots) {
    this.roots = roots;
    this.buildHeader(roots.header);
    this.buildTransport(roots.transport);
    this.buildRight(roots.right);
    if (roots.stageWrap) this.buildTagBar(roots.stageWrap);
    this.statusEl = roots.status;
    this.fileMain = h('input', { type: 'file', accept: 'video/*', hidden: true });
    this.fileGhost = h('input', { type: 'file', accept: 'video/*', hidden: true });
    this.fileGhostFile = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    this.fileMain.addEventListener('change', () => this.takeFile(this.fileMain, 'loadMain'));
    this.fileGhost.addEventListener('change', () => this.takeFile(this.fileGhost, 'loadGhost'));
    this.fileGhostFile.addEventListener('change', () => this.takeFile(this.fileGhostFile, 'loadGhostFile'));
    document.body.append(this.fileMain, this.fileGhost, this.fileGhostFile);
    this.setClipsReady(false);
    document.addEventListener('keydown', (e) => this.onKey(e));
  }

  takeFile(input, event) {
    const file = input.files && input.files[0];
    input.value = '';
    if (file) this.emit(event, file);
  }

  /** Open the file picker. @param {'main' | 'ghost' | 'ghostFile'} which */
  pickFile(which) {
    (which === 'main' ? this.fileMain : which === 'ghostFile' ? this.fileGhostFile : this.fileGhost).click();
  }

  onKey(e) {
    if (e.key === 'Escape' && !this.els.past.hidden) {
      this.togglePast(false);
      return;
    }
    if (e.key === 'Escape' && !this.els.lineUp.hidden) {
      this.toggleLineUp(false);
      this.els.lineUpBtn.focus();
      return;
    }
    if (e.target.matches && e.target.matches('input, textarea, select')) return;
    if (this.saving || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ',') this.emit('step', -1);
    else if (e.key === '.') this.emit('step', 1);
  }

  buildHeader(header) {
    const mark = h('img', { src: 'docs/design/mark.svg', alt: '', class: 'hdr-mark', width: 24, height: 24 });
    const word = h('img', { src: 'docs/design/logo-small.svg', alt: 'Ghost Route', class: 'hdr-word', height: 18 });
    this.els.youName = h('span', { class: 'chip-name', text: TEXT.noVideoYet });
    const you = h('div', { class: 'chip chip-you' }, h('span', { class: 'dot dot-you' }), h('span', { class: 'chip-label', text: TEXT.youChip }), this.els.youName);
    this.els.ghostName = h('span', { class: 'chip-name' });
    this.els.loadGhostBtn = iconButton('upload', TEXT.loadEarlier, { class: 'tool', onClick: () => this.emit('pickGhost') });
    this.els.loadGhostFileBtn = iconButton('ghostFile', TEXT.loadGhostFile, { class: 'tool tool-rare', title: `${TEXT.loadGhostFile}: ${TEXT.ghostFileHint}`, onClick: () => this.pickFile('ghostFile') });
    this.els.lineUpBtn = iconButton('lineUp', TEXT.lineUp, { class: 'tool', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onClick: () => this.toggleLineUp() });
    this.els.pastBtn = iconButton('past', TEXT.pastAttempts, { class: 'tool tool-rare', id: 'past-btn', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', hidden: true, onClick: () => this.togglePast() });
    const ghost = h('div', { class: 'chip chip-ghost' }, h('span', { class: 'dot dot-ghost' }), h('span', { class: 'chip-label', text: TEXT.ghostChip }), this.els.ghostName, this.els.loadGhostBtn, this.els.pastBtn, this.els.loadGhostFileBtn, this.els.lineUpBtn);
    this.buildLineUp();
    this.els.pastList = h('ol', { class: 'past-list' });
    this.els.past = h('div', { class: 'popover', id: 'past', role: 'dialog', 'aria-label': TEXT.pastAttempts, hidden: true },
      this.els.pastList,
      h('button', { class: 'primary small', type: 'button', text: TEXT.closeLineUp, onClick: () => this.togglePast(false) }));
    const chips = h('div', { class: 'chips' }, you, ghost, this.els.lineUp, this.els.past);

    this.els.lights = switchButton('lights', TEXT.lightsOut, { id: 'lights-btn', title: TEXT.lightsHint, onClick: () => this.emit('lights') });
    this.els.sound = switchButton('sound', TEXT.soundOff, { id: 'sound-btn', onClick: () => this.emit('sound') });
    this.els.modeBtns = [['ghost', TEXT.modeGhost], ['side', TEXT.modeSide]].map(([v, label]) => iconButton(v, label, { class: 'seg', 'data-mode': v, 'aria-pressed': String(v === 'ghost'), onClick: () => this.emit('mode', v) }));
    const mode = h('div', { class: 'segmented mode', role: 'group', 'aria-label': TEXT.modeLabel }, ...this.els.modeBtns);
    header.replaceChildren(h('h1', { class: 'brand' }, mark, word), chips, h('div', { class: 'hdr-right' }, mode, this.els.sound, this.els.lights));
  }

  buildLineUp() {
    const row = (which, label) => {
      const text = h('span', { class: 'lu-text' });
      const set = h('button', { class: 'secondary small', type: 'button', text: TEXT.setToNow, onClick: () => this.emit('setStart', which) });
      const minus = h('button', { class: 'secondary small', type: 'button', text: '−0.1 s', 'aria-label': TEXT.earlier, onClick: () => this.emit('nudgeStart', which, -0.1) });
      const plus = h('button', { class: 'secondary small', type: 'button', text: '+0.1 s', 'aria-label': TEXT.later, onClick: () => this.emit('nudgeStart', which, 0.1) });
      this.els[`${which}Start`] = text;
      return h('div', { class: 'lu-row' }, text, h('div', { class: 'lu-btns' }, set, minus, plus));
    };
    this.els.lineUp = h('div', { class: 'popover', id: 'lineup', role: 'dialog', 'aria-label': TEXT.lineUp, hidden: true },
      row('main'), row('ghost'),
      h('button', { class: 'primary small', type: 'button', text: TEXT.closeLineUp, onClick: () => this.toggleLineUp(false) }));
  }

  /** Open or close the list of past attempts. @param {boolean} [force] */
  togglePast(force) {
    const open = force ?? this.els.past.hidden;
    if (open) this.toggleLineUp(false);
    this.els.past.hidden = !open;
    this.els.pastBtn.setAttribute('aria-expanded', String(open));
    if (open) this.els.past.querySelector('button').focus();
    else if (this.els.past.contains(document.activeElement)) (this.els.pastBtn.offsetParent ? this.els.pastBtn : this.els.pastPhone).focus();
  }

  /**
   * The past attempts, newest first; an empty list hides the button.
   * @param {Array<{id: number, when: string, sent: boolean, high: number}>} attempts
   * @param {(canvas: HTMLCanvasElement, id: number) => void} drawThumb - draws an attempt's thumbnail
   */
  setPast(attempts, drawThumb) {
    const e = this.els;
    this.pastCount = attempts.length;
    e.pastList.replaceChildren(...attempts.map((a) => {
      const thumb = h('canvas', { class: 'past-thumb', width: 80, height: 144, 'aria-hidden': 'true' });
      drawThumb(thumb, a.id);
      const when = TEXT.pastWhen(a.when);
      const result = TEXT.pastResult(a.sent, a.high);
      const row = h('button', { class: 'past-row', type: 'button', 'data-attempt': a.id, 'aria-label': TEXT.pastLabel(when, result), onClick: () => { this.togglePast(false); this.emit('pickPast', a.id); } },
        thumb, h('span', { class: 'past-words' }, h('span', { class: 'past-when', text: when }), h('span', { class: 'past-result', text: result })));
      return h('li', {}, row);
    }));
    this.refreshPastBtn();
    if (attempts.length === 0) this.togglePast(false);
  }

  /** Show "Past attempts" (header and phone) only when attempts are kept and no ghost is loaded. */
  refreshPastBtn() {
    this.els.pastBtn.hidden = !this.pastCount || Boolean(this.hasGhostName);
    if (this.els.pastPhone) this.els.pastPhone.hidden = this.els.pastBtn.hidden;
  }

  /** Offer "Save to graveyard" (once a climb is finished), or take the offer away. @param {boolean} show */
  setGraveOffer(show) {
    this.els.saveGrave.hidden = !show;
  }

  toggleLineUp(force) {
    const open = force ?? this.els.lineUp.hidden;
    this.els.lineUp.hidden = !open;
    this.els.lineUpBtn.setAttribute('aria-expanded', String(open));
    if (open) this.els.lineUp.querySelector('button').focus();
  }

  buildTransport(root) {
    this.els.play = h('button', { class: 'primary', type: 'button', id: 'play-btn', onClick: () => this.emit(this.playing ? 'pause' : 'play') }, icon('play'), h('span', { class: 'play-text', text: TEXT.play }));
    const back = iconButton('back', TEXT.backFrame, { class: 'secondary icon-btn', title: `${TEXT.backFrame} (,)`, onClick: () => this.emit('step', -1) });
    const fwd = iconButton('forward', TEXT.forwardFrame, { class: 'secondary icon-btn', title: `${TEXT.forwardFrame} (.)`, onClick: () => this.emit('step', 1) });
    this.els.time = h('span', { class: 'time', text: '0:00.0 of 0:00.0' });
    this.els.scrub = h('input', { type: 'range', class: 'slider scrub', min: 0, max: 1, step: 0.01, value: 0, 'aria-label': TEXT.scrub });
    this.els.scrub.addEventListener('input', () => { this.setFill(this.els.scrub); this.emit('seek', Number(this.els.scrub.value)); });
    this.els.speeds = [0.25, 0.5, 1, 2].map((v) => h('button', { class: 'seg', type: 'button', 'data-speed': v, 'aria-pressed': String(v === 1), text: `${v}×`, onClick: () => this.emit('speed', v) }));
    const speed = h('div', { class: 'segmented', role: 'group', 'aria-label': TEXT.speed }, ...this.els.speeds);
    this.els.tap = switchButton('tap', TEXT.tapHolds, { id: 'tap-btn', onClick: () => this.emit('tapHolds') });
    this.els.zoom = switchButton('zoom', TEXT.zoomRoute, { id: 'zoom-btn', onClick: () => this.emit('zoom') });
    this.els.body = switchButton('body', TEXT.bodyTrace, { id: 'body-btn', onClick: () => this.emit('bodyTrace') });
    // groups: 8 px between the parts of a group, 20 px between groups
    root.replaceChildren(
      h('div', { class: 'grp' }, this.els.play, back, fwd),
      h('div', { class: 'grp grp-time' }, this.els.time, this.els.scrub),
      h('div', { class: 'grp' }, speed),
      h('div', { class: 'grp grp-switches' }, this.els.tap, this.els.zoom, this.els.body),
    );
  }

  buildRight(root) {
    // result: the live time and chip, then three quiet stats
    this.els.resultTime = h('span', { class: 'result-time', text: '0:00.0' });
    this.els.resultChip = h('span', { class: 'rchip', hidden: true });
    const stat = (key, label) => {
      this.els[key] = h('span', { class: 'stat-value', text: '' });
      return h('div', { class: 'stat' }, this.els[key], h('span', { class: 'stat-label', text: label }));
    };
    this.els.stats = h('div', { class: 'stats', hidden: true }, stat('statTime', TEXT.statTime), stat('statMoves', TEXT.statMoves), stat('statHigh', TEXT.statHigh));
    // the finished climb's own result can be kept, so the offer sits beside its title
    this.els.saveGrave = h('button', { class: 'secondary small', type: 'button', id: 'grave-btn', hidden: true, onClick: () => this.emit('saveGrave') }, icon('past'), h('span', { text: TEXT.saveGrave }));
    const result = h('section', { class: 'block result-block' }, h('div', { class: 'block-head' }, h('h2', { text: TEXT.resultTitle }), this.els.saveGrave), h('div', { class: 'result-row' }, this.els.resultTime, this.els.resultChip), this.els.stats);

    // moves: what the main job needs at rest is the list; the rest is on hover or click
    this.els.movesSub = h('span', { class: 'quiet', text: '' });
    this.els.movesText = h('p', { class: 'quiet', text: TEXT.movesEmpty });
    this.els.movesBtn = h('button', { class: 'secondary small', type: 'button', text: TEXT.traceTheBody, onClick: () => this.emit('bodyTrace') });
    this.els.movesList = h('ol', { class: 'moves-list', hidden: true });
    this.els.movesEmpty = h('div', { class: 'moves-empty' }, this.els.movesText, this.els.movesBtn);
    this.els.moves = h('section', { class: 'block moves' }, h('div', { class: 'block-head' }, h('h2', { text: TEXT.movesTitle }), this.els.movesSub), this.els.movesEmpty, this.els.movesList);

    // time on each hold: you and your ghost, one pair of bars per hold; the colours are the trace's (ember is you, ecto the ghost)
    this.els.holdTimesList = h('ol', { class: 'hold-times' });
    this.els.holdTimes = h('section', { class: 'block hold-times-block', hidden: true }, h('div', { class: 'block-head' }, h('h2', { text: TEXT.holdTimesTitle })), this.els.holdTimesList);

    // first-run steps, then ghost settings (closed until wanted)
    const slider = (key, label, min, max, step, value, emitName) => {
      const input = h('input', { type: 'range', class: 'slider', min, max, step, value, id: `s-${key}` });
      input.addEventListener('input', () => { this.setFill(input); this.emit(emitName, Number(input.value)); });
      this.els[key] = input;
      this.setFill(input);
      return h('label', { class: 'field', for: `s-${key}` }, h('span', { text: label }), input);
    };
    const toggle = (key, label, eventName) => {
      const b = switchButton('settings', label, { class: 'switch wide', onClick: () => this.emit(eventName) });
      b.append(h('span', { class: 'switch-text', text: label }));
      this.els[key] = b;
      return b;
    };
    this.els.swap = h('button', { class: 'secondary', type: 'button', title: TEXT.swapHint, onClick: () => this.emit('swap') }, icon('swap'), h('span', { text: TEXT.swap }));
    // on a phone the header has no room for it: the same list opens from the card block
    this.els.pastPhone = h('button', { class: 'secondary phone-only', type: 'button', id: 'past-phone-btn', hidden: true, 'aria-haspopup': 'dialog', onClick: () => this.togglePast() }, icon('past'), h('span', { text: TEXT.pastAttempts }));
    this.els.exportGhost = h('button', { class: 'secondary', type: 'button', id: 'export-ghost-btn', title: TEXT.ghostFileHint, onClick: () => this.emit('exportGhost') }, icon('ghostFile'), h('span', { text: TEXT.exportGhost }));
    this.els.ghostBlock = h('details', { class: 'block settings', id: 'ghost-settings' }, h('summary', { text: TEXT.ghostSettings }),
      slider('nudgeX', TEXT.nudgeX, -0.15, 0.15, 0.005, 0, 'nudgeX'),
      slider('nudgeY', TEXT.nudgeY, -0.15, 0.15, 0.005, 0, 'nudgeY'),
      slider('nudgeSize', TEXT.nudgeSize, 0.8, 1.25, 0.01, 1, 'nudgeSize'),
      h('div', { class: 'row-btns' }, toggle('showBefore', TEXT.showBefore, 'showBefore'), toggle('fadeEnd', TEXT.fadeAtEnd, 'fadeAtEnd'), this.els.swap));

    // route card and saving: the preview on the left, the two buttons beside it
    this.els.cardPreview = h('button', { class: 'card-preview', type: 'button', id: 'card-preview', 'aria-label': TEXT.cardPreviewLabel, disabled: true, hidden: true, onClick: () => this.emit('openCard') });
    this.els.cardCanvas = h('canvas', { width: 180, height: 320 });
    this.els.cardPreview.append(this.els.cardCanvas);
    this.els.save = h('button', { class: 'primary save-btn', type: 'button', id: 'save-btn', onClick: () => this.emit('saveVideo') });
    this.els.saveFill = h('span', { class: 'save-fill' });
    this.els.saveLabel = h('span', { class: 'save-label', text: TEXT.saveVideo });
    this.els.save.append(this.els.saveFill, icon('save'), this.els.saveLabel);
    this.els.cancel = h('button', { class: 'secondary', type: 'button', id: 'cancel-btn', text: TEXT.cancel, hidden: true, onClick: () => this.emit('cancelSave') });
    this.els.saveCard = h('button', { class: 'secondary', type: 'button', id: 'save-card-btn', disabled: true, hidden: true, onClick: () => this.emit('saveCard') }, icon('card'), h('span', { text: TEXT.saveCard }));
    this.els.backBtn = h('button', { class: 'secondary', type: 'button', id: 'back-btn', text: TEXT.backToClimb, hidden: true, onClick: () => this.emit('closeCard') });
    this.els.saveNote = h('p', { class: 'note', hidden: true });
    const buttons = h('div', { class: 'card-buttons' }, this.els.save, this.els.cancel, this.els.saveCard, this.els.pastPhone, this.els.exportGhost, this.els.backBtn, this.els.saveNote);
    const save = h('section', { class: 'block card-block' }, h('h2', { text: TEXT.cardTitle }), h('div', { class: 'card-row' }, this.els.cardPreview, buttons));
    this.els.result = result;
    this.els.cardBlock = save;
    root.replaceChildren(result, this.els.moves, this.els.holdTimes, this.els.ghostBlock, save);
  }

  /** The type-tag bar: opens over the bottom of the picture when a hold is chosen. */
  buildTagBar(root) {
    this.els.tagLabel = h('span', { class: 'tag-hold' });
    this.els.tagChips = Object.entries(TEXT.tagWords).map(([tag, word]) => h('button', { class: 'tag-chip', type: 'button', 'data-tag': tag, 'aria-pressed': 'false', text: word, onClick: () => this.emit('tag', this.tagNow === tag ? null : tag) }));
    const close = iconButton('close', TEXT.closeTags, { class: 'tag-close', onClick: () => this.emit('closeTags') });
    this.els.tagBar = h('div', { class: 'tag-bar', id: 'tag-bar', role: 'group', hidden: true }, this.els.tagLabel, h('div', { class: 'tag-chips' }, ...this.els.tagChips), close);
    root.append(this.els.tagBar);
  }

  /**
   * Show the type-tag bar for one hold, or hide it.
   * @param {{number: number, tag: string | null} | null} hold
   */
  setTagBar(hold) {
    const e = this.els;
    if (!e.tagBar) return;
    e.tagBar.hidden = !hold;
    if (!hold) return;
    this.tagNow = hold.tag;
    e.tagLabel.textContent = TEXT.holdTagLabel(hold.number);
    e.tagBar.setAttribute('aria-label', TEXT.holdTagGroup(hold.number));
    e.tagChips.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tag === hold.tag)));
  }

  /**
   * Show the moves list, or say why there is none yet.
   * @param {{state: 'off' | 'finding' | 'needHolds' | 'none' | 'ready', rows?: Array, swing?: object | null, text?: string}} view
   */
  setMoves(view) {
    const e = this.els;
    e.moves.dataset.state = view.state;
    const ready = view.state === 'ready';
    e.movesList.hidden = !ready;
    e.movesEmpty.hidden = ready;
    e.movesBtn.hidden = view.state !== 'off';
    e.movesSub.textContent = ready ? `${view.rows.length} ${view.rows.length === 1 ? 'move' : 'moves'}` : '';
    if (!ready) {
      e.movesText.textContent = view.text || TEXT.movesEmpty;
      e.movesText.hidden = !e.movesText.textContent;
      e.movesList.replaceChildren();
      return;
    }
    const biggest = Math.max(0.001, ...view.rows.map((r) => Math.abs(r.gap ?? 0)));
    e.movesList.replaceChildren(...view.rows.map((r, i) => {
      const words = view.words(r);
      const bar = h('span', { class: 'gap-bar' });
      if (r.gap !== null && r.state === 'gap') {
        const fill = h('span', { class: `gap-fill ${r.gap > 0 ? 'you' : 'ghost'}` });
        fill.style.width = `${(Math.abs(r.gap) / biggest) * 50}%`;
        bar.append(fill);
      }
      const gapEl = h('span', { class: `gap-text ${words.kind}`, text: words.text });
      const tip = r.ghostTime === null ? `You, ${r.yourTime.toFixed(1)} s` : `You ${r.yourTime.toFixed(1)} s, ghost ${r.ghostTime.toFixed(1)} s`;
      const row = h('button', { class: 'move-row', type: 'button', 'data-move': r.id, title: tip, 'aria-label': `Move ${i + 1}: ${r.words}${words.text ? `, ${words.text}` : ''}`, onClick: () => this.emit('moveSelect', r.id), onMouseenter: () => this.emit('moveHover', r.id), onFocus: () => this.emit('moveHover', r.id), onMouseleave: () => this.emit('moveHover', null), onBlur: () => this.emit('moveHover', null) },
        h('span', { class: 'move-n', text: String(i + 1) }), h('span', { class: 'move-words', text: r.words }), gapEl, bar);
      if (view.swing && view.swing.index === i) row.classList.add('swing');
      return h('li', {}, row);
    }));
  }

  /**
   * The seconds spent on each hold, you beside your ghost; nothing to show hides the block.
   * @param {Array<{number: number, you: number, ghost: number | null}> | null} rows - in the order of the hold numbers on the picture
   */
  setHoldTimes(rows) {
    const e = this.els;
    e.holdTimes.hidden = !rows || rows.length === 0;
    if (e.holdTimes.hidden) {
      e.holdTimesList.replaceChildren();
      return;
    }
    const longest = Math.max(0.001, ...rows.map((r) => Math.max(r.you, r.ghost ?? 0)));
    const bar = (kind, seconds) => {
      const b = h('span', { class: `ht-bar ${kind}` });
      b.style.width = `${Math.max(2, (seconds / longest) * 100)}%`;
      return b;
    };
    e.holdTimesList.replaceChildren(...rows.map((r) => h('li', { class: 'ht-row', 'aria-label': `Hold ${r.number}: you ${r.you.toFixed(1)} s${r.ghost === null ? '' : `, ghost ${r.ghost.toFixed(1)} s`}` },
      h('span', { class: 'move-n', text: String(r.number) }),
      h('span', { class: 'ht-bars' }, bar('you', r.you), ...(r.ghost === null ? [] : [bar('ghost', r.ghost)])),
      h('span', { class: 'ht-text' }, h('b', { class: 'you', text: `${r.you.toFixed(1)} s` }), ...(r.ghost === null ? [] : [h('b', { class: 'ghost', text: `${r.ghost.toFixed(1)} s` })])))));
  }

  /** @param {number | null} id - the selected move's number (null for none) */
  selectMove(id) {
    this.els.movesList.querySelectorAll('.move-row').forEach((b) => b.classList.toggle('selected', Number(b.dataset.move) === id));
  }

  /** The three quiet stats under the live time. @param {{time: string, moves: string, high: string} | null} stats */
  setStats(stats) {
    this.els.stats.hidden = !stats;
    if (!stats) return;
    this.els.statTime.textContent = stats.time;
    this.els.statMoves.textContent = stats.moves;
    this.els.statHigh.textContent = stats.high;
  }

  /** @param {'ghost' | 'side'} mode */
  setMode(mode) {
    this.els.modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  }

  /** Switch the card block between the climb view and the card view. @param {boolean} open */
  setCardOpen(open) {
    const e = this.els;
    e.backBtn.hidden = !open;
    e.saveCard.classList.toggle('primary', open);
    e.saveCard.classList.toggle('secondary', !open);
    e.save.classList.toggle('primary', !open);
    e.save.hidden = open;
  }

  /** @param {boolean} ready - a route card can be made */
  setCardReady(ready) {
    this.els.cardPreview.disabled = !ready;
    this.els.saveCard.disabled = !ready;
    this.els.saveCard.hidden = !ready;
    this.els.cardPreview.hidden = !ready;
  }

  /** Paint the filled part of a slider's track. */
  setFill(input) {
    const lo = Number(input.min);
    const hi = Number(input.max);
    input.style.setProperty('--fill', `${((Number(input.value) - lo) / (hi - lo)) * 100}%`);
  }

  /** @param {boolean} ready - whether a main clip is loaded (enables the playing controls) */
  setClipsReady(ready) {
    for (const el of [this.els.play, this.els.scrub, this.els.tap, this.els.zoom, this.els.save, ...this.els.speeds]) el.disabled = !ready;
    this.roots.transport.querySelectorAll('button, input').forEach((el) => { el.disabled = !ready; });
    this.els.save.disabled = !ready;
    this.els.lights.disabled = !ready;
    this.els.sound.disabled = !ready;
    this.els.loadGhostBtn.disabled = !ready;
    this.els.loadGhostFileBtn.disabled = !ready;
    this.els.pastBtn.disabled = !ready;
    this.els.pastPhone.disabled = !ready;
    this.els.ghostBlock.querySelectorAll('button, input').forEach((el) => { el.disabled = !ready; });
    this.els.body.disabled = !ready;
    this.els.movesBtn.disabled = !ready;
    this.els.modeBtns.forEach((b) => { b.disabled = !ready; });
    document.body.classList.toggle('has-clips', ready);
  }

  /** Show the clip names in the header chips. @param {string | null} mainName @param {string | null} ghostName */
  setClipNames(mainName, ghostName) {
    this.els.youName.textContent = mainName ? truncate(mainName, 22) : TEXT.noVideoYet;
    this.els.ghostName.textContent = ghostName ? truncate(ghostName, 22) : '';
    this.els.ghostName.hidden = !ghostName;
    this.els.loadGhostBtn.hidden = Boolean(ghostName);
    this.els.loadGhostFileBtn.hidden = Boolean(ghostName);
    this.hasGhostName = Boolean(ghostName);
    this.refreshPastBtn();
    if (ghostName) this.togglePast(false);
    this.els.lineUpBtn.hidden = !ghostName;
    this.els.modeBtns[1].disabled = !ghostName;
    this.els.modeBtns[0].parentElement.hidden = !ghostName;
    this.els.ghostBlock.hidden = !ghostName;
    if (!ghostName) this.setMode('ghost');
    if (!ghostName) this.toggleLineUp(false);
  }

  /** Show the two start markers in the Line up popover. @param {number} main @param {number} ghost */
  setStarts(main, ghost) {
    this.els.mainStart.textContent = TEXT.yourStart(main);
    this.els.ghostStart.textContent = TEXT.theirStart(ghost);
  }

  /** Update the time display and the scrub slider. @param {number} current @param {number} duration */
  updateTime(current, duration) {
    this.els.time.textContent = `${formatClock(current)} of ${formatClock(duration)}`;
    if (document.activeElement !== this.els.scrub) {
      this.els.scrub.max = String(duration || 1);
      this.els.scrub.value = String(current);
      this.setFill(this.els.scrub);
    }
  }

  /** @param {boolean} playing */
  setPlaying(playing) {
    this.playing = playing;
    this.els.play.querySelector('.play-text').textContent = playing ? TEXT.pause : TEXT.play;
    this.els.play.replaceChild(icon(playing ? 'pause' : 'play'), this.els.play.querySelector('svg'));
  }

  /** @param {number} speed - highlights the chosen speed */
  setSpeed(speed) {
    this.els.speeds.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === speed)));
  }

  /** Set a switch button on or off. @param {string} key @param {boolean} on @param {string} [label] */
  setSwitch(key, on, label) {
    const b = this.els[key];
    b.setAttribute(b.getAttribute('role') === 'switch' ? 'aria-checked' : 'aria-pressed', String(on));
    if (label && !b.classList.contains('wide')) {
      b.setAttribute('aria-label', label);
      b.title = label;
    }
  }

  /** @param {boolean} out */
  setLights(out) {
    this.setSwitch('lights', out);
  }

  /** Live result: time and chip. @param {number} seconds @param {{kind: string, text: string} | null} chip */
  setResult(seconds, chip) {
    this.els.resultTime.textContent = formatClock(seconds);
    this.els.resultChip.hidden = !chip;
    if (chip) {
      this.els.resultChip.textContent = chip.text;
      this.els.resultChip.dataset.kind = chip.kind;
    }
  }

  /**
   * One plain sentence in the status line.
   * @param {string} text
   * @param {boolean} [problem=false] - a problem gets an alert mark; the text stays chalk
   */
  showMessage(text, problem = false) {
    this.statusEl.textContent = text;
    this.statusEl.classList.toggle('problem', problem);
  }

  /**
   * Save-button states: idle, saving (with progress), done, unsupported.
   * @param {'idle' | 'saving' | 'done' | 'unsupported'} state
   * @param {{done: number, total: number}} [progress]
   */
  setSaveState(state, progress) {
    const e = this.els;
    this.saving = state === 'saving';
    e.cancel.hidden = state !== 'saving';
    e.saveNote.hidden = state !== 'unsupported';
    e.save.hidden = state === 'unsupported';
    e.save.classList.toggle('is-saving', state === 'saving');
    e.save.classList.toggle('is-done', state === 'done');
    if (state === 'saving') {
      e.saveLabel.textContent = TEXT.saving(Math.floor(progress.done), Math.round(progress.total));
      e.saveFill.style.setProperty('--progress', String(Math.min(1, progress.done / Math.max(progress.total, 0.1))));
    } else {
      e.saveFill.style.setProperty('--progress', '0');
      e.saveLabel.textContent = state === 'done' ? TEXT.saved : this.hasSaved ? TEXT.saveAgain : TEXT.saveVideo;
    }
    if (state === 'unsupported') e.saveNote.textContent = TEXT.noRecorder;
    if (state === 'done') this.hasSaved = true;
    // while saving, everything else is switched off (once: progress updates come in every 200 ms)
    const lock = state === 'saving';
    if (lock === Boolean(this.locked)) return;
    this.locked = lock;
    document.querySelectorAll('header button, .transport button, .transport input, .right button:not(#cancel-btn), .right input').forEach((el) => {
      if (el === e.cancel) return;
      if (lock) {
        el.dataset.wasDisabled = el.disabled ? '1' : '';
        el.disabled = true;
      } else if (el.dataset.wasDisabled !== undefined) {
        el.disabled = el.dataset.wasDisabled === '1';
        delete el.dataset.wasDisabled;
      }
    });
    // the button that was just pressed is switched off: keep the keyboard on Cancel
    if (lock) e.cancel.focus();
    else if (document.activeElement === document.body) e.save.focus();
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

/** Cut a long file name in the middle. */
function truncate(name, max) {
  if (name.length <= max) return name;
  const keep = max - 1;
  return `${name.slice(0, Math.ceil(keep / 2))}…${name.slice(name.length - Math.floor(keep / 2))}`;
}
