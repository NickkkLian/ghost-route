/**
 * Ghost Route: starts the app and wires the parts together.
 */

import { initLook } from './ui/look.js';
import { Player } from './ui/player.js';
import { Stage } from './ui/stage.js';
import { Controls, TEXT } from './ui/controls.js';
import { Taps } from './ui/taps.js';
import { scanClip } from './ui/figures.js';
import { addHold, removeHold, serialise, parse, setHoldTag } from './lib/holds.js';
import { heightPath, detectStart, heightAt, timeAtHeight, finishedResult, climbFinished, REACH_SLACK } from './lib/race.js';
import { formatClock } from './ui/hud.js';
import { Recorder, canRecord } from './ui/recorder.js';
import { Trace } from './ui/trace.js';
import { serialiseGhost, parseGhost } from './lib/ghostfile.js';
import { renderRouteCard, cardFileName, resultLine } from './ui/routecard.js';
import { scanPose } from './ui/pose.js';
import { hipPath, smoothPath, centroidPath, MIN_COVERAGE } from './lib/posetrack.js';
import { computeBeta, gapWords, swingSentence, holdTimeRows } from './lib/beta.js';
import { kindOf } from './lib/moves.js';
import { Sound } from './ui/sound.js';
import { cuesBetween, touchList, holdHeights, topTouchTime } from './lib/soundcues.js';
import { Hints } from './ui/hints.js';
import { hintStep, hintsDone, HINTS_KEY, HINTS_DONE } from './lib/hints.js';
import { holdLabels } from './lib/cardtext.js';
import { makeAttempt, attemptGhost } from './lib/graveyard.js';
import { readGraveyard, keepAttempt, drawThumb } from './ui/graveyard.js';

const player = new Player();
const stage = new Stage();
const controls = new Controls();
const taps = new Taps();
const recorder = new Recorder();
const trace = new Trace();
const sound = new Sound();
const hints = new Hints();

const session = {
  mainFile: null,
  ghostFile: null,
  scans: { main: null, ghost: null },
  ownClimb: null, // with one clip: your height path and the route range, for the sound
  holds: [],
  tapMode: false,
  lightsManual: null, // null = follow the state, true/false = the user's choice
  autoLightsOut: false,
  zoom: true,
  pinned: false, // a message that must stay until the user moves the video (saved, cancelled)
  holdResult: false, // the demo's result and route card wait until the race has been run
  body: { on: false, busy: false, tracks: { main: null, ghost: null }, demoPose: null },
  beta: null,
  selectedMove: null,
  card: { canvas: null, url: null, token: 0, open: false, sentence: '' },
  sound: { look: null, route: null }, // the last look at the race, and what in it rings
  hints: { own: false, played: false, done: false }, // the three first-run hints, on your own video only
  tagHold: null, // the hold whose type-tag bar is open
  grave: { list: [], finished: false, saved: false }, // past attempts kept on this device; this climb was watched to its end / kept
};
const reading = { main: null, ghost: null };
let nextTick = 0;

/** Start the app. */
function init() {
  window.ghostRoute = { session, stage, player, trace, controls, sound };
  initLook();
  controls.init({
    header: document.getElementById('header'),
    transport: document.getElementById('transport'),
    status: document.getElementById('status'),
    right: document.getElementById('right'),
    stageWrap: document.getElementById('stage-wrap'),
  });
  session.hints.done = readHintsDone();
  hints.init({ stageWrap: document.getElementById('stage-wrap'), status: document.getElementById('status'), avoid: () => [stage.clockBox()] }, () => finishHints());
  stage.init(document.getElementById('stage'), player);
  trace.init(document.getElementById('trace'));
  trace.on('seek', (sec) => {
    session.pinned = false;
    player.seek(player.mainStart + sec);
  });
  placeTrace();
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (session.card.open) setCardOpen(false);
    else if (session.tagHold !== null) closeTagBar(true);
  });
  wireStageHover();
  taps.init(document.getElementById('stage'), stage, () => session.holds);
  wireControls();
  wirePlayer();
  wireTaps();
  controls.setSwitch('zoom', true);
  controls.setClipNames(null, null);
  controls.setMoves({ state: 'off' });
  refreshPast();
  controls.showMessage(TEXT.firstRunStatus);
  showFirstRun();
  keepStatusAboveControls();
  stage.startDrawLoop();
  requestAnimationFrame(uiLoop);
}

/** On a phone the controls are pinned to the bottom; the status line is pinned just above them. */
function keepStatusAboveControls() {
  const transport = document.getElementById('transport');
  const set = () => document.documentElement.style.setProperty('--transport-h', `${transport.offsetHeight}px`);
  set();
  new ResizeObserver(set).observe(transport);
}

/** The first-run plate on top of the demo wall's first frame. */
function showFirstRun() {
  const poster = new Image();
  poster.addEventListener('load', () => stage.setPoster(poster));
  poster.src = 'samples/climb-now-first.jpg';

  const plate = document.createElement('div');
  plate.id = 'first-run-plate';
  const promise = document.createElement('p');
  promise.textContent = TEXT.promise;
  const demo = document.createElement('button');
  demo.className = 'primary';
  demo.type = 'button';
  demo.textContent = TEXT.watchDemo;
  demo.addEventListener('click', loadDemo);
  const own = document.createElement('button');
  own.className = 'secondary';
  own.type = 'button';
  own.textContent = TEXT.loadVideo;
  own.addEventListener('click', () => controls.pickFile('main'));
  plate.append(promise, demo, own);
  document.getElementById('stage-wrap').append(plate);
}

function removeFirstRun() {
  const plate = document.getElementById('first-run-plate');
  if (plate) plate.remove();
}

/** The saved wall reading of the demo clips as the scans the page works with; null when it does not fit the clips. */
function savedScans(file, mainFile, ghostFile) {
  const unpack = (entry, clip) => {
    if (!entry || entry.file !== clip.name || !entry.plate) return null;
    const bin = atob(entry.plate.rgb);
    const data = new Uint8ClampedArray(bin.length);
    for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
    if (data.length !== entry.plate.width * entry.plate.height * 3) return null;
    return { plate: { data, width: entry.plate.width, height: entry.plate.height }, samples: entry.samples, duration: entry.duration, fallback: entry.fallback };
  };
  const main = unpack(file.main, mainFile);
  const ghost = unpack(file.ghost, ghostFile);
  return main && ghost ? { main, ghost } : null;
}

/** Turn the Body trace on or off without reading anything (the reading follows in ensureBody). */
function setBodyOn(on) {
  session.body.on = on;
  controls.setSwitch('body', on, on ? TEXT.bodyTraceOn : TEXT.bodyTrace);
}

/** The race is over: show the result numbers and make the route card. */
function finishRace() {
  if (!session.holdResult) return;
  session.holdResult = false;
  trace.setProgressive(false);
  updateStats();
  refreshCard();
}

/** Fetch a file from this site as a File. */
async function fetchFile(url, name, type) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return new File([await response.blob()], name, { type });
}

/** "Watch the demo climb": both clips, the holds and the start markers, Lights out. */
async function loadDemo() {
  removeFirstRun();
  controls.showMessage(TEXT.demoLoading);
  try {
    const [main, ghost, demo, demoPose, demoWall] = await Promise.all([
      fetchFile('samples/climb-now.mp4', 'climb-now.mp4', 'video/mp4'),
      fetchFile('samples/climb-before.mp4', 'climb-before.mp4', 'video/mp4'),
      fetch('samples/demo-holds.json').then((r) => r.json()),
      // the pose of the two demo clips, read once with the same reader the page uses (a fresh clip is read on this device instead)
      fetch('samples/demo-pose.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      // the wall and the climber's height, read once the same way (?scan=live reads them here instead)
      fetch('samples/demo-wall.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);

    session.holds = [];
    const okMain = await openClip(main, 'main', { skipScan: true });
    const okGhost = okMain && (await openClip(ghost, 'ghost', { skipScan: true }));
    if (!okGhost) return;
    session.autoLightsOut = true;
    applyLights();
    session.body.demoPose = demoPose;
    session.holds = demo.holds;
    stage.setHolds(session.holds, 600);
    saveHoldsToStorage(main);
    const saved = demoWall && new URLSearchParams(location.search).get('scan') !== 'live' ? savedScans(demoWall, main, ghost) : null;
    if (saved) {
      session.scans = saved;
      stage.setScans(saved.main, saved.ghost);
    } else {
      await Promise.all([scan('main', null), scan('ghost', null)]);
    }
    player.setStart('main', demo.mainStart);
    player.setStart('ghost', demo.ghostStart);
    // the race plays at once with the body drawn; the result and the route card wait for the finish
    session.holdResult = true;
    trace.setProgressive(true);
    setBodyOn(true);
    rebuildRace();
    const bodyReady = ensureBody();
    if (session.body.demoPose && new URLSearchParams(location.search).get('pose') !== 'live') await bodyReady; // the saved reading is there at once; a live reading runs while the race plays
    player.seek(Math.max(0, player.mainStart - 0.4)); // open just before the lights go out
    startPlaying();
  } catch (err) {
    console.warn('Demo clips could not be loaded', err);
    controls.showMessage(TEXT.videoError, true);
  }
}

/**
 * Load a video file as the main clip or the earlier attempt.
 * @param {File} file
 * @param {'main' | 'ghost'} which
 * @param {{skipScan?: boolean}} [opts]
 * @returns {Promise<boolean>} false when the file could not be opened (nothing changes then)
 */
async function openClip(file, which, opts = {}) {
  try {
    await player.load(file, which);
  } catch (err) {
    console.warn('Video could not be opened', err);
    controls.showMessage(TEXT.videoError, true);
    return false;
  }
  removeFirstRun();
  if (which === 'main') {
    resetBody(true);
    session.mainFile = file;
    session.scans.main = null;
    session.hints.own = !opts.skipScan; // the demo opens with skipScan and never shows the hints
    session.hints.played = false;
    session.grave.finished = false;
    session.grave.saved = false;
    refreshGraveOffer();
    closeTagBar(true);
    stage.onMainLoaded();
    controls.setClipsReady(true);
    if (!opts.skipScan) loadHoldsFromStorage(file);
    controls.showMessage(TEXT.clipLoaded);
  } else {
    session.body.tracks.ghost = null;
    stage.setFileGhost(null);
    session.ghostFile = file;
    session.scans.ghost = null;
    controls.showMessage(TEXT.ghostLoaded);
  }
  refreshClipUi();
  refreshHints();
  if (!opts.skipScan) {
    await scan(which, file);
    // clips the user loads are lined up by the first movement; they can adjust in Line up
    const s = session.scans[which];
    if (s) player.setStart(which, detectStart(s.samples));
    rebuildRace();
    if (session.body.on) await ensureBody();
  }
  return true;
}

/** Read a clip's wall and climber, showing real progress. */
async function scan(which, file) {
  const source = file || (which === 'main' ? session.mainFile : session.ghostFile);
  reading[which] = [0, 1];
  try {
    const result = await scanClip(source, (done, total) => {
      reading[which] = [done, total];
      const done2 = Object.values(reading).reduce((n, r) => n + (r ? r[0] : 0), 0);
      const total2 = Object.values(reading).reduce((n, r) => n + (r ? r[1] : 0), 0);
      stage.setReading({ done: done2, total: total2 });
      controls.showMessage(TEXT.readingWall(done2, total2));
    });
    session.scans[which] = result;
  } catch (err) {
    console.warn('Clip could not be read', err);
    session.scans[which] = null;
  } finally {
    reading[which] = null;
    if (!reading.main && !reading.ghost) stage.setReading(null);
  }
  stage.setScans(session.scans.main, session.scans.ghost);
}

/** Work out both height paths, the route range and the ghost's fall from what was read. */
function rebuildRace() {
  const { main, ghost } = session.scans;
  controls.setStarts(player.mainStart, player.ghostStart);
  const rel = (scan, start) => scan.samples.map((s) => ({ t: s.t - start, y: s.y }));
  const startY = (samples) => {
    const ys = samples.filter((s) => s.t >= 0 && s.t <= 1 && s.y !== null).map((s) => s.y).sort((x, y) => x - y);
    return ys.length ? ys[Math.floor(ys.length / 2)] : null;
  };
  /** The route range (frame y of the start and the top) read from one or two climbs. */
  const rangeOf = (...climbs) => {
    const lows = climbs.map(startY).filter((v) => v !== null);
    const all = climbs.flat().filter((s) => s.t >= 0 && s.y !== null).map((s) => s.y).sort((x, y) => x - y);
    return lows.length === 0 || all.length < 4 ? null : { low: Math.max(...lows), high: all[Math.floor(all.length * 0.02)] };
  };
  session.ownClimb = null;
  if (!main || !ghost) {
    // with one clip there is no race, but the sound still needs your height (height is pitch)
    const a = main ? rel(main, player.mainStart) : null;
    const r = a ? rangeOf(a) : null;
    if (r) session.ownClimb = { yourPath: heightPath(a, r.low, r.high), low: r.low, high: r.high };
    stage.setRace(null);
    rebuildBeta();
    return;
  }
  const a = rel(main, player.mainStart);
  const b = rel(ghost, player.ghostStart);
  const range = rangeOf(a, b);
  if (!range) {
    stage.setRace(null);
    rebuildBeta();
    return;
  }
  const { low, high } = range;
  const yourPath = heightPath(a, low, high);
  const ghostPath = heightPath(b, low, high);
  // Where the ghost came off the wall: its highest point in the last 6 seconds of its clip
  // (the last frames of a fall are down at the mat, which says nothing about the climb).
  const endClip = player.ghostDuration();
  const lastSeconds = ghost.samples.filter((s) => s.y !== null && s.t >= endClip - 6);
  const peak = lastSeconds.reduce((best, s) => (!best || s.y < best.y ? s : best), null);
  const peakHeight = peak ? heightAt(ghostPath, peak.t - player.ghostStart) : 0;
  const fall = peak ? { x: peak.x, y: peak.y, time: peak.t - player.ghostStart, share: peakHeight, height: peakHeight } : null;
  stage.setRace({ yourPath, ghostPath, low, high, fall });
  rebuildBeta();
}

/** Names in the header, steps list, the Line up numbers. */
function refreshClipUi() {
  controls.setClipNames(session.mainFile ? session.mainFile.name : null, session.ghostFile ? session.ghostFile.name : null);
  controls.setStarts(player.mainStart, player.ghostStart);
}

/** The Lights: on while tapping holds, out while a race plays, unless the user chose. */
function applyLights() {
  let out;
  if (session.tapMode) out = false;
  else if (session.lightsManual !== null) out = session.lightsManual;
  else out = session.autoLightsOut;
  stage.setLightsOut(out);
  controls.setLights(out);
}

function startPlaying() {
  if (session.tapMode) setTapMode(false);
  if (player.hasGhost() && session.lightsManual === null) session.autoLightsOut = true;
  applyLights();
  player.play();
}

function setTapMode(on) {
  session.tapMode = on;
  if (on) closeTagBar(true);
  taps.setEnabled(on);
  stage.setShowHoldNumbers(on || Boolean(session.beta && session.beta.rows.length));
  controls.setSwitch('tap', on, on ? TEXT.tappingHolds : TEXT.tapHolds);
  if (on) {
    player.pause();
    controls.showMessage(TEXT.tapOneColour);
  } else {
    controls.showMessage(TEXT.holdsSaved);
  }
  applyLights();
}

function wireControls() {
  controls.on('play', startPlaying);
  controls.on('pause', () => player.pause());
  controls.on('seek', (t) => player.seek(t));
  controls.on('step', (dir) => player.stepFrame(dir));
  controls.on('speed', (v) => {
    player.setSpeed(v);
    controls.setSpeed(v);
  });
  controls.on('tapHolds', () => setTapMode(!session.tapMode));
  controls.on('zoom', () => {
    session.zoom = !session.zoom;
    stage.setZoom(session.zoom);
    controls.setSwitch('zoom', session.zoom, session.zoom ? TEXT.zoomRoute : TEXT.wholePicture);
  });
  controls.on('lights', () => {
    session.lightsManual = !stage.isLightsOut();
    if (session.tapMode) setTapMode(false);
    applyLights();
  });
  controls.on('loadMain', (file) => openClip(file, 'main'));
  controls.on('pickGhost', () => controls.pickFile('ghost'));
  controls.on('loadGhost', (file) => openClip(file, 'ghost'));
  controls.on('setStart', (which) => {
    player.setStart(which, which === 'main' ? player.time : player.ghost.currentTime);
    rebuildRace();
  });
  controls.on('nudgeStart', (which, dt) => {
    player.setStart(which, player.getStart(which) + dt);
    rebuildRace();
  });
  controls.on('nudgeX', (v) => { stage.nudge.x = v; });
  controls.on('nudgeY', (v) => { stage.nudge.y = v; });
  controls.on('nudgeSize', (v) => { stage.nudge.scale = v; });
  controls.on('showBefore', () => {
    player.showBeforeStart = !player.showBeforeStart;
    controls.setSwitch('showBefore', player.showBeforeStart);
  });
  controls.on('fadeAtEnd', () => {
    player.fadeAtEnd = !player.fadeAtEnd;
    controls.setSwitch('fadeEnd', player.fadeAtEnd);
  });
  controls.on('bodyTrace', toggleBody);
  controls.on('sound', () => {
    const want = !sound.on;
    const on = sound.setOn(want);
    controls.setSwitch('sound', on, on ? TEXT.soundOn : TEXT.soundOff);
    if (want && !on) controls.showMessage(TEXT.noSound, true);
  });
  controls.on('mode', (mode) => {
    if (mode === 'side' && !player.hasGhost()) return;
    stage.setSideBySide(mode === 'side');
    controls.setMode(mode);
  });
  controls.on('exportGhost', exportGhost);
  controls.on('loadGhostFile', loadGhostFile);
  controls.on('openCard', () => setCardOpen(true));
  controls.on('closeCard', () => setCardOpen(false));
  controls.on('saveCard', saveCard);
  controls.on('moveSelect', selectMove);
  controls.on('moveHover', (id) => {
    const row = session.beta && session.beta.rows.find((r) => r.id === id);
    stage.setHoverHold(row ? row.holdId : null);
  });
  controls.on('saveVideo', saveVideo);
  controls.on('cancelSave', () => recorder.cancel());
  controls.on('swap', () => {
    if (!player.hasGhost()) return;
    player.swap();
    [session.mainFile, session.ghostFile] = [session.ghostFile, session.mainFile];
    [session.scans.main, session.scans.ghost] = [session.scans.ghost, session.scans.main];
    const t = session.body.tracks;
    [t.main, t.ghost] = [t.ghost, t.main];
    stage.onMainLoaded();
    stage.setScans(session.scans.main, session.scans.ghost);
    refreshClipUi();
    rebuildRace();
    stage.setBody({ on: session.body.on, main: t.main, ghost: t.ghost });
    session.grave.finished = false;
    session.grave.saved = false;
    refreshGraveOffer();
    refreshHints();
  });
  controls.on('tag', (tag) => {
    const id = session.tagHold;
    if (id === null) return;
    session.holds = setHoldTag(session.holds, id, tag);
    stage.setHolds(session.holds);
    saveHoldsToStorage(session.mainFile);
    const n = holdNumber(id);
    controls.setTagBar({ number: n, tag });
    controls.showMessage(tag ? TEXT.holdTagged(n, TEXT.tagWords[tag]) : TEXT.holdUntagged(n));
    session.pinned = true;
    refreshCard();
  });
  controls.on('closeTags', () => closeTagBar(true));
  controls.on('saveGrave', saveToGraveyard);
  controls.on('pickPast', pickPast);
}

/** The number a hold carries on the picture and the card: its reach order, or its place in the list. */
function holdNumber(id) {
  const order = session.beta && session.beta.reachOrder;
  if (order && order.has(id)) return order.get(id);
  return session.holds.findIndex((h) => h.id === id) + 1;
}

/** Open the type-tag bar for one hold. */
function openTagBar(id) {
  const hold = session.holds.find((h) => h.id === id);
  if (!hold) return;
  session.tagHold = id;
  controls.setTagBar({ number: holdNumber(id), tag: hold.tag || null });
}

/** Close the type-tag bar; with letGo the hold is no longer chosen either. @param {boolean} letGo */
function closeTagBar(letGo) {
  const was = session.tagHold;
  session.tagHold = null;
  controls.setTagBar(null);
  if (letGo && was !== null) {
    stage.setSelectedHold(null);
    controls.selectMove(null);
    session.selectedMove = null;
  }
}

/** What the hints need to know. */
function hintState() {
  return {
    done: session.hints.done,
    ownVideo: session.hints.own,
    holds: session.holds.length,
    ghost: player.hasGhost() || Boolean(stage.fileGhost),
    played: session.hints.played,
  };
}

/** Show the hint for the step the user is on (none on the demo, none once done). */
function refreshHints() {
  const step = hintStep(hintState());
  const target = step === 1 ? controls.els.tap : step === 2 ? controls.els.loadGhostBtn : step === 3 ? controls.els.play : null;
  hints.show(step, target);
}

/** The hints were dismissed or followed to the end: they never show again on this device. */
function finishHints() {
  session.hints.done = true;
  session.hints.played = true;
  hints.show(null, null);
  try {
    localStorage.setItem(HINTS_KEY, HINTS_DONE);
  } catch {
    // storage blocked: the hints stay away for this visit only
  }
}

function readHintsDone() {
  try {
    return hintsDone(localStorage.getItem(HINTS_KEY));
  } catch {
    return false;
  }
}

/** "Save video": record the race once and download it. */
async function saveVideo() {
  if (recorder.busy) return;
  if (!canRecord()) {
    controls.setSaveState('unsupported');
    controls.showMessage(TEXT.noRecorder, true);
    return;
  }
  controls.setSaveState('saving', { done: 0, total: 1 });
  controls.showMessage(TEXT.savingStatus);
  try {
    const saved = await recorder.saveVideo(stage, player, (done, total) => controls.setSaveState('saving', { done, total }));
    if (saved) {
      controls.setSaveState('done');
      controls.showMessage(TEXT.savedStatus(saved.name, (saved.bytes / 1e6).toFixed(1)));
      session.pinned = !player.playing;
      setTimeout(() => { if (!recorder.busy) controls.setSaveState('idle'); }, 1400);
    } else {
      controls.setSaveState('idle');
      controls.showMessage(TEXT.saveCancelled);
      session.pinned = !player.playing;
    }
  } catch (err) {
    console.warn('Video could not be saved', err);
    controls.setSaveState('idle');
    controls.showMessage(TEXT.saveFailed, true);
  }
}

function wirePlayer() {
  player.on('play', () => {
    session.pinned = false;
    if (hintStep(hintState()) !== null) finishHints();
    controls.setPlaying(true);
  });
  player.on('pause', () => {
    controls.setPlaying(false);
    setTimeout(showRaceSentence, 150);
  });
  player.on('ended', () => {
    controls.setPlaying(false);
    finishRace();
  });
  player.on('seek', () => {
    session.pinned = false;
    setTimeout(showRaceSentence, 150);
  });
}

function wireTaps() {
  taps.on('holdsFound', (found, colour) => {
    for (const hold of found) session.holds = addHold(session.holds, hold);
    stage.setHolds(session.holds);
    saveHoldsToStorage(session.mainFile);
    rebuildBeta();
    controls.showMessage(TEXT.holdsFound(found.length, colour));
    refreshHints();
    sound.playHoldFound(holdHeights(found, stage.race || session.ownClimb));
    if (found.some((hold) => hold.tooLarge)) setTimeout(() => controls.showMessage(TEXT.tooLarge, true), 2000);
  });
  taps.on('removeHold', (id) => {
    session.holds = removeHold(session.holds, id);
    stage.setHolds(session.holds);
    saveHoldsToStorage(session.mainFile);
    rebuildBeta();
    controls.showMessage(TEXT.holdRemoved(session.holds.length));
    refreshHints();
  });
  taps.on('error', (key) => controls.showMessage(key === 'tooSmall' ? TEXT.tooSmall : key === 'noFrame' ? TEXT.noFrame : TEXT.noOutline, true));
}

/** Forget the body trace of the clips (a new clip was loaded). @param {boolean} [keepOn] */
function resetBody(keepOn = false) {
  const b = session.body;
  b.tracks = { main: null, ghost: null };
  b.demoPose = null;
  session.beta = null;
  session.selectedMove = null;
  session.sound.route = null;
  stage.setBeta(null);
  stage.setSelectedHold(null);
  stage.setBody({ on: keepOn && b.on, main: null, ghost: null });
  controls.setMoves({ state: 'off' });
  trace.setData(null);
  document.body.classList.remove('has-trace');
  controls.setStats(null);
  if (!keepOn) {
    b.on = false;
    controls.setSwitch('body', false, TEXT.bodyTrace);
  }
}

/** The Body trace switch. */
async function toggleBody() {
  const b = session.body;
  if (b.busy) return;
  b.on = !b.on;
  controls.setSwitch('body', b.on, b.on ? TEXT.bodyTraceOn : TEXT.bodyTrace);
  if (!b.on) {
    stage.setBody({ on: false, main: b.tracks.main, ghost: b.tracks.ghost });
    return;
  }
  await ensureBody();
}

/** Read the body of every loaded clip that has not been read yet, then show it. */
async function ensureBody() {
  const b = session.body;
  if (b.busy) return;
  const wanted = ['main', 'ghost'].filter((w) => (w === 'main' ? session.mainFile : player.hasGhost() && session.ghostFile) && !b.tracks[w]);
  if (wanted.length === 0) {
    stage.setBody({ on: b.on, main: b.tracks.main, ghost: b.tracks.ghost });
    rebuildBeta();
    return;
  }
  b.busy = true;
  session.pinned = true; // the reading's messages stay on the status line, not the race sentence
  controls.showMessage(TEXT.findingBody);
  const progress = { main: [0, 1], ghost: [0, 1] };
  const report = () => {
    const done = progress.main[0] + progress.ghost[0];
    const total = progress.main[1] + progress.ghost[1];
    stage.setReading({ done, total });
    controls.showMessage(TEXT.findingBodyProgress(done, total));
  };
  let simple = false;
  try {
    for (const which of wanted) {
      const file = which === 'main' ? session.mainFile : session.ghostFile;
      const scan = session.scans[which];
      b.tracks[which] = await readBody(which, file, scan, (done, total) => {
        progress[which] = [done, total];
        report();
      });
      if (b.tracks[which].mode === 'simple') simple = true;
    }
  } catch (err) {
    console.warn('Body trace could not be read', err);
    for (const which of wanted) {
      if (!b.tracks[which]) b.tracks[which] = simpleTrack(session.scans[which]);
    }
    simple = true;
  } finally {
    b.busy = false;
    stage.setReading(null);
  }
  stage.setBody({ on: b.on, main: b.tracks.main, ghost: b.tracks.ghost });
  rebuildBeta();
  controls.showMessage(simple ? TEXT.bodySimple : TEXT.bodyFound, false);
}

/** One clip's body track: the demo's saved reading, or a fresh reading on this device. */
async function readBody(which, file, scan, onProgress) {
  if (new URLSearchParams(location.search).get('pose') === 'off') return simpleTrack(scan);
  const cached = session.body.demoPose;
  const live = new URLSearchParams(location.search).get('pose') === 'live';
  // the saved reading belongs to a clip by its name and length, whichever side it is on now
  const key = cached && cached.info ? ['main', 'ghost'].find((k) => cached.info[k].file === file.name) : null;
  if (key && !live && Math.abs(player[which].duration - cached.info[key].duration) < 0.1) {
    onProgress(1, 1);
    return poseTrack(cached[key]);
  }
  try {
    const result = await scanPose(file, scan, onProgress);
    if (result.coverage >= MIN_COVERAGE) return poseTrack(result.frames);
  } catch (err) {
    console.warn('Pose could not be read, using the silhouette instead', err);
  }
  return simpleTrack(scan);
}

function poseTrack(frames) {
  return { mode: 'pose', frames, path: smoothPath(hipPath(frames)) };
}

/** The simpler method: the middle of the figure's silhouette stands in for the hips. */
function simpleTrack(scan) {
  return { mode: 'simple', frames: [], path: scan ? smoothPath(centroidPath(scan.samples)) : [] };
}

/** Work out the move list, the time on each hold and the numbering, and show them. */
function rebuildBeta() {
  const b = session.body;
  const main = b.tracks.main;
  const ghost = b.tracks.ghost;
  session.beta = null;
  stage.setBeta(null);
  controls.setHoldTimes(null);
  stage.setShowHoldNumbers(session.tapMode);
  if (!main) {
    controls.setMoves({ state: 'off' });
  } else if (main.mode !== 'pose') {
    controls.setMoves({ state: 'none', text: TEXT.movesSimple });
  } else if (session.holds.length === 0) {
    controls.setMoves({ state: 'needHolds', text: TEXT.movesNeedHolds });
  } else {
    const beta = computeBeta(
      { main: main.frames, ghost: ghost && ghost.mode === 'pose' ? ghost.frames : null },
      session.holds,
      { aspect: stage.videoH / stage.videoW, yourStart: player.mainStart, ghostStart: player.ghostStart, fell: Boolean(stage.race && stage.race.fall), ghostFell: stage.race && stage.race.fall ? stage.race.fall.time : null },
    );
    session.beta = beta;
    stage.setBeta(beta);
    stage.setShowHoldNumbers(session.tapMode || beta.rows.length > 0);
    if (beta.rows.length === 0) controls.setMoves({ state: 'none', text: TEXT.movesNone });
    else controls.setMoves({ state: 'ready', rows: beta.rows, swing: beta.swing, words: gapWords });
    controls.setHoldTimes(holdTimeRows(beta, Boolean(ghost && ghost.mode === 'pose')));
  }
  session.selectedMove = null;
  stage.setSelectedHold(null);
  controls.selectMove(null);
  closeTagBar(false);
  rebuildTrace();
  updateStats();
  refreshCard();
  session.sound.route = soundRoute();
  refreshGraveOffer();
}

/** What rings during the race: each hand reaching a hold, and the moment you reach the top. */
function soundRoute() {
  const race = stage.race || session.ownClimb;
  const contacts = session.beta ? session.beta.contacts : null;
  const yourPath = race ? race.yourPath : [];
  const ghostPath = race && race.ghostPath ? race.ghostPath : [];
  return {
    touches: {
      you: contacts && yourPath.length ? touchList(contacts.main, player.mainStart, yourPath, { firstOnly: true }) : [],
      ghost: contacts && contacts.ghost && ghostPath.length ? touchList(contacts.ghost, player.ghostStart, ghostPath, { firstOnly: true }) : [],
    },
    topTime: contacts ? topTouchTime(contacts.main, player.mainStart, session.holds) : null,
  };
}

/** Play the sounds for what changed since the last frame (nothing while Sound is off). */
function soundTick() {
  const state = stage.race ? stage.lastState : null;
  const look = {
    playing: player.playing,
    you: player.time - player.mainStart,
    ghost: player.hasGhost() ? player.ghostTarget().time - player.ghostStart : 0,
    leader: state && state.chip ? state.chip.kind : null,
    fallen: Boolean(state && state.fallen),
    lightsOut: stage.isLightsOut(),
  };
  if (sound.ready) {
    for (const cue of cuesBetween(session.sound.look, look, session.sound.route)) sound.play(cue);
    sound.updateRoom(look.playing, look.lightsOut);
  }
  session.sound.look = look;
}

/** Give the height trace what it draws. */
function rebuildTrace() {
  const race = stage.race;
  document.body.classList.toggle('has-trace', Boolean(race));
  if (!race) {
    trace.setData(null);
    return;
  }
  // each hold's row sits at the height of your line when you first reached it
  const seen = new Set();
  const holds = [];
  for (const r of session.beta ? session.beta.rows : []) {
    if (seen.has(r.holdId)) continue;
    seen.add(r.holdId);
    const hold = session.holds.find((h) => h.id === r.holdId);
    if (hold) holds.push({ height: heightAt(race.yourPath, r.yourTime), colour: hold.colour, number: r.holdNumber });
  }
  const moves = session.beta ? session.beta.rows.map((r) => ({ id: r.id, yourTime: r.yourTime, ghostTime: r.ghostTime, kind: kindOf(r.limb) })) : [];
  const last = (path) => (path.length ? path[path.length - 1].t : 0);
  trace.setData({
    yourPath: race.yourPath,
    ghostPath: race.ghostPath,
    holds,
    moves,
    fall: race.fall ? { time: race.fall.time, height: race.fall.height } : null,
    duration: Math.max(last(race.yourPath), last(race.ghostPath)),
  });
}

/** The three stats under the live time: time to the top, moves, high point. */
function updateStats() {
  const race = stage.race;
  if (session.holdResult || !race || race.yourPath.length === 0) {
    controls.setStats(null);
    return;
  }
  const top = Math.max(...race.yourPath.map((p) => p.height));
  const reached = timeAtHeight(race.yourPath, top - REACH_SLACK);
  controls.setStats({
    time: reached === null ? '–' : formatClock(reached),
    moves: session.beta ? String(session.beta.rows.length) : '–',
    high: `${Math.round(top * 100)}%`,
  });
}

/** The numbers and the sentence the route card carries. @returns {object | null} */
function cardFacts() {
  const race = stage.race;
  if (!race || race.yourPath.length === 0 || !session.mainFile || !session.scans.main || session.holds.length === 0) return null;
  // the same result the chip and the status line show once the climb is finished
  const result = finishedResult(race.yourPath, race.ghostPath);
  const { top, yourTime } = result;
  const hasGhost = race.ghostPath.length > 0;
  return {
    stats: {
      time: formatClock(yourTime),
      moves: session.beta ? String(session.beta.rows.length) : '–',
      high: `${Math.round(top * 100)}%`,
    },
    sentence: resultLine({ ...result, colour: session.holds[0].colour || 'route', hasGhost, ghostFell: Boolean(race.fall) && race.fall.time <= yourTime + 0.5 }),
  };
}

/** Draw the route card again (the preview and the poster); a newer request cancels an older one. */
function refreshCard() {
  if (session.holdResult) return;
  clearTimeout(session.card.timer);
  session.card.token++;
  controls.setCardReady(false);
  session.card.timer = setTimeout(drawCard, 600);
}

async function drawCard() {
  const card = session.card;
  const token = ++card.token;
  const facts = cardFacts();
  if (!facts) {
    card.canvas = null;
    return;
  }
  try {
    const canvas = await renderRouteCard({
      file: session.mainFile,
      scan: session.scans.main,
      holds: session.holds,
      hesitation: session.beta ? session.beta.hesitation : null,
      trails: {
        you: session.body.tracks.main ? session.body.tracks.main.path : null,
        ghost: session.body.tracks.ghost ? session.body.tracks.ghost.path : null,
      },
      poses: session.body.tracks.main && session.body.tracks.main.mode === 'pose' ? session.body.tracks.main.frames : null,
      starts: { you: player.mainStart, ghost: player.ghostStart },
      fall: stage.race.fall,
      sentence: facts.sentence,
      stats: facts.stats,
      logo: stage.logo,
      labels: holdLabels(session.holds, session.beta),
    });
    if (token !== card.token) return;
    card.canvas = canvas;
    card.sentence = facts.sentence; // the result line on the card, as drawn
    const preview = controls.els.cardCanvas;
    preview.width = 270;
    preview.height = 480;
    preview.getContext('2d').drawImage(canvas, 0, 0, 270, 480);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (token !== card.token) return;
    if (card.url) URL.revokeObjectURL(card.url);
    card.url = URL.createObjectURL(blob);
    card.blob = blob;
    document.getElementById('card-poster').src = card.url;
    controls.setCardReady(true);
  } catch (err) {
    console.warn('The route card could not be drawn', err);
  }
}

/** Show the route card on the stage (cross-fade), or go back to the climb. */
function setCardOpen(open) {
  const card = session.card;
  if (open && !card.canvas) return;
  card.open = open;
  document.body.classList.toggle('card-open', open);
  controls.setCardOpen(open);
  if (open) {
    closeTagBar(true);
    player.pause();
    controls.showMessage(TEXT.cardReady);
    session.pinned = true;
  }
}

/** Download the route card as a PNG. */
function saveCard() {
  const card = session.card;
  if (!card.blob) return;
  const name = cardFileName();
  const url = URL.createObjectURL(card.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  controls.showMessage(TEXT.cardSaved(name));
  session.pinned = true;
}

/** "Export ghost file": the body path of your climb as a small file, with no video in it. */
function exportGhost() {
  const text = ownGhostText();
  if (!text) {
    controls.showMessage(TEXT.ghostFileNeedsBody, true);
    return;
  }
  const name = `ghost-route-ghost-${stamp()}.json`;
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  controls.showMessage(TEXT.ghostFileSaved(name));
  session.pinned = true;
}

/** Your climb as a ghost file's text, or null when your body has not been read with the pose model. */
function ownGhostText() {
  const track = session.body.tracks.main;
  if (!track || track.mode !== 'pose') return null;
  return serialiseGhost({
    track: track.frames,
    holds: session.holds,
    start: player.mainStart,
    duration: player.mainDuration(),
    aspect: stage.videoH / stage.videoW,
    fall: null,
  });
}

/** "Load ghost file": race a friend's body path over your own video. */
async function loadGhostFile(file) {
  let data = null;
  try {
    data = parseGhost(await file.text());
  } catch {
    data = null;
  }
  if (!data) {
    controls.showMessage(TEXT.ghostFileBad, true);
    return;
  }
  await raceFileGhost(data, TEXT.ghostFileLoaded(data.made));
}

/** The past attempts in the header list. */
function refreshPast() {
  const list = readGraveyard();
  session.grave.list = list;
  controls.setPast(list, (canvas, id) => {
    const a = list.find((x) => x.id === id);
    drawThumb(canvas, attemptGhost(a), a ? a.thumbT : null);
  });
}

/** "Save to graveyard" is offered once your climb has been watched to its end and your body was read. */
function refreshGraveOffer() {
  const g = session.grave;
  const track = session.body.tracks.main;
  controls.setGraveOffer(g.finished && !g.saved && Boolean(track && track.mode === 'pose') && session.holds.length > 0);
}

/** Keep this climb on this device: its body path, the date, sent or fell, and the high point. */
function saveToGraveyard() {
  const text = ownGhostText();
  const climb = stage.race || session.ownClimb;
  if (!text || !climb || climb.yourPath.length === 0) return;
  const high = Math.max(...climb.yourPath.map((p) => p.height));
  const contacts = session.beta && session.beta.contacts;
  const sent = (contacts ? topTouchTime(contacts.main, player.mainStart, session.holds) !== null : false) || high >= 0.97;
  const list = keepAttempt(makeAttempt({ ghostText: text, when: new Date(), sent, high }));
  session.pinned = true;
  if (!list) {
    controls.showMessage(TEXT.graveFull, true);
    return;
  }
  session.grave.saved = true;
  refreshGraveOffer();
  refreshPast();
  controls.showMessage(TEXT.graveSaved);
}

/** A past attempt was picked: race it as the ghost. @param {number} id */
async function pickPast(id) {
  if (!session.mainFile) return; // a past attempt races over your own clip: none is open yet
  const a = session.grave.list.find((x) => x.id === id);
  const data = attemptGhost(a);
  if (!data) {
    controls.showMessage(TEXT.graveBad, true);
    return;
  }
  await raceFileGhost(data, TEXT.pastLoaded(TEXT.pastWhen(a.when)));
}

/** Race a body path with no video as the ghost. @param {object} data - a parsed ghost file @param {string} message */
async function raceFileGhost(data, message) {
  stage.setFileGhost({ track: { mode: 'file', frames: data.track, path: smoothPath(hipPath(data.track)) }, start: data.start, made: data.made });
  if (!session.body.on) await toggleBody();
  else stage.setBody({ on: true, main: session.body.tracks.main, ghost: session.body.tracks.ghost });
  session.autoLightsOut = true;
  applyLights();
  controls.showMessage(message);
  session.pinned = true;
  refreshHints();
}

/** 'YYYYMMDD-HHMM' for file names. */
function stamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`;
}

/** A move was chosen in the list: go to it, select its hold, say what it was. */
function selectMove(id) {
  const beta = session.beta;
  const row = beta && beta.rows.find((r) => r.id === id);
  if (!row) return;
  session.selectedMove = id;
  if (player.playing) player.pause();
  player.seek(row.time);
  stage.setSelectedHold(row.holdId);
  openTagBar(row.holdId);
  controls.selectMove(id);
  trace.setSelectedMove(id);
  session.pinned = true;
  const words = gapWords(row);
  const swing = beta.swing && beta.swing.index === beta.rows.indexOf(row) ? swingSentence(beta.swing) : '';
  controls.showMessage(swing || `Move ${beta.rows.indexOf(row) + 1}: ${row.words}${words.text ? `, ${words.text}` : ''}.`);
}

/** A hold on the picture: hover shows the time spent there, a click keeps it shown. */
function wireStageHover() {
  const canvas = document.getElementById('stage');
  const holdUnder = (e) => (session.body.on && session.beta ? stage.holdAt(stage.toFrame(e.clientX, e.clientY)) : null);
  canvas.addEventListener('pointermove', (e) => {
    if (session.tapMode) return;
    const id = holdUnder(e);
    stage.setHoverHold(id);
    canvas.style.cursor = id === null ? '' : 'pointer';
  });
  canvas.addEventListener('pointerleave', () => {
    stage.setHoverHold(null);
    canvas.style.cursor = '';
  });
  // a click on a hold chooses it (its time shows, and its type tag can be set); again, or beside it, lets go
  canvas.addEventListener('click', (e) => {
    if (session.tapMode || session.holds.length === 0) return;
    const id = stage.holdAt(stage.toFrame(e.clientX, e.clientY));
    if (id === null || id === stage.selectedHold) {
      closeTagBar(true);
      return;
    }
    stage.setSelectedHold(id);
    openTagBar(id);
  });
}

/** On a phone the trace is a thin scrubber in the pinned bar; elsewhere it sits beside the picture. */
function placeTrace() {
  const canvas = document.getElementById('trace');
  const frame = document.getElementById('frame');
  const transport = document.getElementById('transport');
  const query = window.matchMedia('(max-width: 699px)');
  const place = () => {
    if (query.matches) transport.prepend(canvas);
    else frame.append(canvas);
    trace.resize();
  };
  query.addEventListener('change', place);
  place();
}

/** Update the time display and the result block a few times a second. */
function uiLoop(now) {
  trace.setPlayhead(player.time - player.mainStart);
  soundTick();
  const state = stage.lastState;
  const climb = stage.race || session.ownClimb;
  // while the stage is drawing a race, the finish is the one it drew last, so the chips, the
  // status line and the offer all change in the same frame
  const live = Boolean(stage.race && state && now - state.at < 250);
  const finished = live ? state.finished : Boolean(climb && climbFinished(climb.yourPath, player.time - player.mainStart));
  const justFinished = finished && !uiLoop.finished;
  uiLoop.finished = finished;
  if (finished) {
    if (session.holdResult && stage.race) finishRace();
    if (!session.grave.finished) {
      session.grave.finished = true;
      refreshGraveOffer();
    }
  }
  if (now >= nextTick || justFinished) {
    nextTick = now + 100;
    hints.place();
    const duration = player.timelineEnd();
    controls.updateTime(Math.min(player.time, duration), duration);
    const elapsed = Math.max(0, player.time - player.mainStart);
    controls.setResult(elapsed, state ? state.chip : null);
    // the status line says the result as soon as the climb is finished, not up to a second later
    if (player.playing && state && !session.pinned && (justFinished || now - (uiLoop.sentenceAt || 0) > 1000)) {
      uiLoop.sentenceAt = now;
      controls.showMessage(raceSentence(state));
    }
  }
  requestAnimationFrame(uiLoop);
}

/** Say who is ahead, once, when the video is paused or moved. */
function showRaceSentence() {
  const state = stage.lastState;
  if (state && player.hasGhost() && stage.race && !player.playing && !session.pinned) controls.showMessage(raceSentence(state));
}

/** One plain sentence about the race for the status line. */
function raceSentence(state) {
  if (state.fallen) return TEXT.ghostFell(formatClock(stage.race.fall.time));
  const s = Math.abs(state.gap.gap).toFixed(1);
  if (state.gap.leader === 'you') return TEXT.youLead(s);
  if (state.gap.leader === 'ghost') return TEXT.ghostLeads(s);
  return TEXT.level;
}

function holdsKey(file) {
  return `ghost-route:holds:${file.name}:${file.size}`;
}

/** Holds are kept on this device for each video; a blocked store is not an error. */
function loadHoldsFromStorage(file) {
  try {
    const stored = localStorage.getItem(holdsKey(file));
    session.holds = stored ? parse(stored) : [];
  } catch {
    session.holds = [];
  }
  stage.setHolds(session.holds);
  if (session.holds.length > 0) controls.showMessage(TEXT.holdsRestored(session.holds.length));
}

function saveHoldsToStorage(file) {
  if (!file) return;
  try {
    localStorage.setItem(holdsKey(file), serialise(session.holds));
  } catch {
    // storage blocked or full: holds just do not persist
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
