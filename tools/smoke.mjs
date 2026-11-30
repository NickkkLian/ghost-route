/**
 * Real-browser smoke test: serves the folder, opens it in the installed Chrome
 * (headless), clicks "Watch the demo climb" and checks that both clips load, that
 * nothing is written to the console as an error, and that the hold outlines and
 * the ghost are really drawn on the stage.
 * Run with: npm run smoke
 */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { startServer, launchChrome, waitFor } from './browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const notes = [];
// If nothing is reported for 6 minutes (the live pose reading of both clips alone takes 2 to 4) the page or the browser is stuck: say where and stop.
let lastCheck = 'the start';
let watchdog = null;
const arm = () => {
  clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    console.log(`\nSMOKE FAILED: stuck for 6 minutes after "${lastCheck}"`);
    process.exit(1);
  }, 360000);
};
arm();
const check = (ok, what) => {
  lastCheck = what;
  arm();
  (ok ? notes : failures).push(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
};

const server = await startServer(root);
const chrome = await launchChrome({ width: 1440, height: 900 });
const problems = [];
const outside = [];
const poseRequests = [];

chrome.on((method, p) => {
  if (method === 'Runtime.exceptionThrown') problems.push(`exception: ${p.exceptionDetails.exception?.description || p.exceptionDetails.text}`);
  if (method === 'Runtime.consoleAPICalled' && p.type === 'error' && !p.args.some((a) => String(a.value ?? '').startsWith('INFO:'))) problems.push(`console.error: ${p.args.map((a) => a.value ?? a.description).join(' ')}`);
  if (method === 'Log.entryAdded' && p.entry.level === 'error') problems.push(`log: ${p.entry.text} ${p.entry.url || ''}`);
  if (method === 'Fetch.requestPaused') {
    const host = new URL(p.request.url).host;
    const local = p.request.url.startsWith(server.url);
    const fonts = host === 'fonts.googleapis.com' || host === 'fonts.gstatic.com';
    const pose = host === 'cdn.jsdelivr.net' || host === 'storage.googleapis.com';
    if (pose) {
      poseRequests.push(p.request.url);
      chrome.send('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {});
      return;
    }
    if (!local && !fonts) outside.push(p.request.url);
    // The run must not depend on the network: answer font requests with an empty file.
    if (local) chrome.send('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {});
    else chrome.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/css' }], body: '' }).catch(() => {});
  }
});
await chrome.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });

/** Click an element by its visible text with real mouse events. */
async function clickText(text) {
  const rect = await chrome.evaluate(`(() => {
    const el = [...document.querySelectorAll('button')].find((b) => (b.textContent.trim() === ${JSON.stringify(text)} || b.getAttribute('aria-label') === ${JSON.stringify(text)}) && !b.disabled);
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (!rect) throw new Error(`no button "${text}"`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await chrome.send('Input.dispatchMouseEvent', { type, x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
  }
}

/** Count stage pixels that match a test, in the page. */
const countPixels = (test) => chrome.evaluate(`(() => {
  const c = document.getElementById('stage');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; if (${test}) n++; }
  return n;
})()`);

/** How many sampled stage pixels change between two looks 1.5 s apart (0 when nothing on the stage moves). */
const motion = () => chrome.evaluate(`(async () => {
  const c = document.getElementById('stage');
  const look = () => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const a = look();
  await new Promise((r) => setTimeout(r, 1500));
  const b = look();
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) n++;
  return n;
})()`);
const brightness = () => chrome.evaluate(`(() => {
  const c = document.getElementById('stage');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 16) sum += d[i] + d[i + 1] + d[i + 2];
  return sum / (d.length / 16);
})()`);

try {
  await chrome.send('Page.navigate', { url: server.url });
  await waitFor(() => chrome.evaluate(`!!document.getElementById('first-run-plate')`), 'the first-run plate');
  check(true, 'first-run plate shown');

  // Phone width: the status line must sit above the pinned controls, not under them (messages stay readable).
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await new Promise((r) => setTimeout(r, 600));
  const phone = await chrome.evaluate(`(() => {
    const s = document.getElementById('status').getBoundingClientRect();
    const t = document.getElementById('transport').getBoundingClientRect();
    return { statusBottom: Math.round(s.bottom), transportTop: Math.round(t.top), wide: document.documentElement.scrollWidth - innerWidth };
  })()`);
  check((phone.transportTop === 0 || phone.statusBottom <= phone.transportTop) && phone.wide <= 0, `phone: status line sits above the controls (nothing is shown before a clip is loaded) and the page does not scroll sideways (${JSON.stringify(phone)})`);
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await new Promise((r) => setTimeout(r, 400));

  const pressedAt = Date.now();
  await clickText('Watch the demo climb');
  await waitFor(() => chrome.evaluate(`(() => {
    const v = [...document.querySelectorAll('video')];
    return v.length === 2 && v.every((x) => x.readyState >= 2 && x.videoWidth > 0);
  })()`), 'both videos ready', 30000);
  check(true, 'both demo videos are ready');

  await waitFor(() => chrome.evaluate(`!!(window.ghostRoute && window.ghostRoute.session.holds.length > 0 && window.ghostRoute.session.scans.main)`), 'the demo-loaded message', 60000);
  check(true, 'the demo is loaded (wall, holds and body read from the saved files)');

  // The demo starts the race by itself once the lights are out; look at what is drawn while the ghost races.
  await waitFor(() => chrome.evaluate(`document.getElementById('play-btn').textContent === 'Pause' && window.ghostRoute.session.body.on && !!window.ghostRoute.session.body.tracks.main`), 'the race to start', 10000, 40);
  const toRace = Date.now() - pressedAt;
  check(toRace < 2000, `the race is on screen within 2 s of pressing the demo (${toRace} ms), Body trace already on`);
  check(await chrome.evaluate(`document.getElementById('hint').hidden && !document.querySelector('.hint-target')`), 'P2-4: the demo shows no hint');
  check(await chrome.evaluate(`document.querySelector('.stats').hidden && document.getElementById('save-card-btn').hidden`), 'the result numbers and the route card wait until the race has been run');
  // the trace's legend and the playhead (its line, handle and time) never overlap early in the race
  const traceOverlap = `(() => {
    const t = window.ghostRoute.trace; const b = t.boxes;
    const meet = (a, c) => !!a && !!c && a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
    return { sec: Math.round(t.sec * 10) / 10, legend: !!b.legend, hit: meet(b.legend, b.playhead) || meet(b.legend, b.time) };
  })()`;
  const earlyHits = [];
  let earlySamples = 0;
  for (let i = 0; i < 20; i++) {
    const o = await chrome.evaluate(traceOverlap);
    if (o.legend) earlySamples++;
    if (o.hit) earlyHits.push(o.sec);
    await new Promise((r) => setTimeout(r, 150));
  }
  check(earlySamples > 10 && earlyHits.length === 0, `1440 px: the trace legend and the playhead time never overlap in the first 3 s of the race (${earlySamples} looks, overlap at ${JSON.stringify(earlyHits)})`);
  await new Promise((r) => setTimeout(r, 3000));
  const chalk = await countPixels('r > 215 && g > 215 && b > 205');
  check(chalk > 150, `hold outlines drawn (${chalk} chalk pixels, need > 150)`);
  const ecto = await countPixels('g > 200 && g > r + 30 && b > 150 && b < g');
  check(ecto > 100, `ghost drawn (${ecto} ecto pixels, need > 100)`);

  // The race is on: the gap chip says who leads.
  const chip = await chrome.evaluate(`document.querySelector('.rchip').textContent`);
  check(/(ahead|behind|Level)/.test(chip), `gap chip shows the race (${chip})`);

  // P1-7: with the demo as it comes, you lose time on a move, and that move is the marked row
  check(await chrome.evaluate(`(() => { const sw = window.ghostRoute.session.beta.swing; const m = [...document.querySelectorAll('.move-row')].findIndex((r) => r.classList.contains('swing')); return !!sw && sw.change < 0 && m === sw.index; })()`), 'the demo marks the move where you lost the most time');

  // The ghost settings stay closed until wanted: open them for the checks below.
  await chrome.evaluate(`document.getElementById('ghost-settings').open = true`);

  // Pause and look at the controls one by one.
  await clickText('Pause');
  await new Promise((r) => setTimeout(r, 600));
  const normalMotion = await motion();
  check(normalMotion > 20, `paused picture still breathes in normal motion (${normalMotion} pixels changed in 1.5 s, need > 20)`);
  const seekTo = (t) => chrome.evaluate(`(() => { const s = document.querySelector('.scrub'); s.value = ${t === 'end' ? 's.max' : t}; s.dispatchEvent(new Event('input')); })()`);
  const text = (sel) => chrome.evaluate(`document.querySelector(${JSON.stringify(sel)}).textContent`);
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));

  for (const [w, hgt, mobile] of [[1230, 860, false], [390, 844, true], [1440, 900, false]]) {
    await chrome.send('Emulation.setDeviceMetricsOverride', { width: w, height: hgt, deviceScaleFactor: 1, mobile });
    await pause(500);
    const hits = [];
    let looks = 0;
    for (let t = 0; t <= 4; t += 0.2) {
      await chrome.evaluate(`(() => { const g = window.ghostRoute; const s = document.querySelector('.scrub'); s.value = g.player.mainStart + ${t.toFixed(1)}; s.dispatchEvent(new Event('input')); })()`);
      await pause(80);
      const o = await chrome.evaluate(traceOverlap);
      looks++;
      if (o.hit) hits.push(o.sec);
    }
    check(hits.length === 0, `${w} px: the trace legend and the playhead time do not overlap from 0 to 4 s (${looks} looks${w === 390 ? ', the phone trace has no legend' : ''}, overlap at ${JSON.stringify(hits)})`);
  }

  // P0-15: the Line up popover and its start markers
  await clickText('Line up');
  check(await chrome.evaluate(`!document.getElementById('lineup').hidden`), 'Line up popover opens');
  const startBefore = await text('#lineup .lu-row:first-child .lu-text');
  await chrome.evaluate(`document.querySelector('#lineup .lu-row:first-child button[aria-label="0.1 s later"]').click()`);
  const startAfter = await text('#lineup .lu-row:first-child .lu-text');
  check(startBefore !== startAfter && /starts at 0:0\d\.\d/.test(startAfter), `start marker steps by 0.1 s ("${startBefore}" -> "${startAfter}")`);
  await clickText('Done');
  check(await chrome.evaluate(`document.getElementById('lineup').hidden`), 'Line up popover closes');

  // P0-16: nudge moves the ghost, and the two switches
  const centroidX = () => chrome.evaluate(`(() => {
    const c = document.getElementById('stage');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; if (g > 60 && g > r + 25 && b > 40 && b < g) { sum += (i / 4) % c.width; n++; } }
    return n ? sum / n : -1;
  })()`);
  const setSlider = (id, v) => chrome.evaluate(`(() => { const s = document.getElementById('${id}'); s.value = ${v}; s.dispatchEvent(new Event('input')); })()`);
  const x0 = await centroidX();
  await setSlider('s-nudgeX', 0.1);
  await pause(400);
  const x1 = await centroidX();
  check(x1 > x0 + 10, `ghost nudge moves the ghost right (${x0.toFixed(0)} -> ${x1.toFixed(0)} px)`);
  await setSlider('s-nudgeX', 0);
  await seekTo(1);
  await pause(800);
  const hiddenBefore = await countPixels('g > 60 && g > r + 25 && b > 40 && b < g');
  await clickText('Show ghost before the start');
  await pause(500);
  const shownBefore = await countPixels('g > 60 && g > r + 25 && b > 40 && b < g');
  check(shownBefore > hiddenBefore + 300, `"Show ghost before the start" shows the ghost (${hiddenBefore} -> ${shownBefore} px)`);
  await clickText('Show ghost before the start');

  // P0-24: comma and full stop step one frame
  const time0 = Number(await chrome.evaluate(`document.querySelector('.scrub').value`));
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '.', text: '.' });
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '.' });
  await pause(500);
  const time1 = Number(await chrome.evaluate(`document.querySelector('.scrub').value`));
  check(time1 > time0 && time1 - time0 < 0.1, `full stop steps one frame (${time0.toFixed(2)} -> ${time1.toFixed(2)})`);

  // P0-17: the ghost falls at its last frame, with the marker and the chip
  await seekTo('end');
  await pause(1500);
  const fellChip = await text('.rchip');
  check(/^Ghost fell at 0:\d\d\.\d$/.test(fellChip), `chip says the ghost fell (${fellChip})`);
  const status = await text('#status');
  check(/ghost fell at/i.test(status), `status line says the ghost fell (${status})`);

  // "Fade ghost at the end" turns the fall into a fade: no fall chip
  await clickText('Fade ghost at the end');
  await seekTo(1);
  await pause(300);
  await seekTo('end');
  await pause(1500);
  const fadeChip = await text('.rchip');
  check(!/fell/.test(fadeChip), `with "Fade ghost at the end" the ghost fades and does not fall (${fadeChip})`);
  await clickText('Fade ghost at the end');
  await seekTo('end');
  await pause(500);

  // P0-22: zoom to the route, then the whole picture
  const shape = () => chrome.evaluate(`(() => { const c = document.getElementById('stage'); return c.width / c.height; })()`);
  const zoomed = await shape();
  await clickText('Zoom to the route');
  await pause(900);
  const whole = await shape();
  check(Math.abs(whole - 0.5625) < 0.02 && Math.abs(zoomed - whole) > 0.05, `zoom changes the stage shape (${zoomed.toFixed(3)} zoomed, ${whole.toFixed(3)} whole)`);
  await clickText('Whole picture');
  await pause(900);

  // P0-16: swap exchanges the clips
  const youBefore = await text('.chip-you .chip-name');
  await clickText('Swap');
  await pause(500);
  const youAfter = await text('.chip-you .chip-name');
  check(youBefore !== youAfter && youAfter.includes('before'), `swap exchanges the clips ("${youBefore}" -> "${youAfter}")`);

  // P0-23: a file that is not a video says so in plain words and changes nothing
  const fs = await import('node:fs');
  const os = await import('node:os');
  const bad = path.join(os.tmpdir(), 'not-a-video.mp4');
  fs.writeFileSync(bad, 'this is not a video');
  const nameBefore = await text('.chip-you .chip-name');
  const input = await chrome.send('Runtime.evaluate', { expression: `document.querySelector('input[type=file]')` });
  await chrome.send('DOM.enable');
  await chrome.send('DOM.setFileInputFiles', { files: [bad], objectId: input.result.objectId });
  await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.startsWith('This video could not be opened')`), 'the bad-file message', 8000);
  const badStatus = await text('#status');
  check(badStatus === 'This video could not be opened. Try an .mp4 file saved from your phone.' && (await text('.chip-you .chip-name')) === nameBefore, `a file that is not a video is refused and the clip stays ("${badStatus}")`);
  check(await chrome.evaluate(`document.getElementById('status').getAttribute('aria-live') === 'polite'`), 'status line is a polite live region');
  fs.rmSync(bad, { force: true });

  // P0-24: keyboard. Focus shows in ember, the Line up popover closes with Escape, nothing has a positive tab index.
  check(await chrome.evaluate(`![...document.querySelectorAll('[tabindex]')].some((e) => Number(e.getAttribute('tabindex')) > 0)`), 'no positive tab index anywhere');
  await chrome.evaluate(`document.getElementById('play-btn').blur(); document.body.focus()`);
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  const focus = await chrome.evaluate(`(() => { const s = getComputedStyle(document.activeElement); return { tag: document.activeElement.tagName, style: s.outlineStyle, width: s.outlineWidth, offset: s.outlineOffset, colour: s.outlineColor }; })()`);
  check(focus.style === 'solid' && focus.width === '2px' && focus.offset === '2px' && focus.colour !== 'rgba(0, 0, 0, 0)', `a focused control shows a 2 px ember ring (${JSON.stringify(focus)})`);
  await clickText('Line up');
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  check(await chrome.evaluate(`document.getElementById('lineup').hidden && document.activeElement.getAttribute('aria-label') === 'Line up'`), 'Escape closes Line up and puts focus back on its button');
  await chrome.evaluate(`document.getElementById('play-btn').focus()`);
  const t0 = Number(await chrome.evaluate(`document.querySelector('.scrub').value`));
  await clickText('Forward a frame');
  await pause(300);
  const t1 = Number(await chrome.evaluate(`document.querySelector('.scrub').value`));
  check(t1 > t0 && t1 - t0 < 0.1, `the "Forward a frame" button steps one frame (${t0.toFixed(2)} -> ${t1.toFixed(2)})`);

  // P0-21: save video. First a cancel (nothing may be downloaded), then a whole save.
  await chrome.evaluate(`(() => {
    window.__saved = [];
    const make = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => { window.__saved.push({ type: blob.type, size: blob.size }); window.__blob = blob; (window.__blobs = window.__blobs || []).push(blob); return make(blob); };
  })()`);
  await seekTo(3);
  await clickText('Save video');
  await waitFor(() => chrome.evaluate(`/^Saving, \\d+ of \\d+ seconds$/.test(document.querySelector('.save-label').textContent)`), 'the saving label', 5000);
  check(true, 'while saving the button says "Saving, n of m seconds"');
  check(await chrome.evaluate(`!document.getElementById('cancel-btn').hidden && document.getElementById('play-btn').disabled`), 'while saving Cancel shows and the other controls are off');
  await pause(1500);
  await clickText('Cancel');
  await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.startsWith('Saving cancelled')`), 'the cancel message', 5000);
  const afterCancel = await chrome.evaluate(`({ saved: window.__saved.length, cancelHidden: document.getElementById('cancel-btn').hidden, playOff: document.getElementById('play-btn').disabled, saveOff: document.getElementById('save-btn').disabled, label: document.querySelector('.save-label').textContent })`);
  check(afterCancel.saved === 0 && afterCancel.cancelHidden && !afterCancel.playOff && !afterCancel.saveOff, `cancel downloads nothing and gives the controls back (${JSON.stringify(afterCancel)})`);

  await clickText('Save video');
  await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.startsWith('Saved ghost-route-replay-')`), 'the saved message', 90000);
  const savedStatus = await text('#status');
  check(/^Saved ghost-route-replay-\d{8}-\d{4}\.webm, \d+\.\d MB, to your downloads\.$/.test(savedStatus), `status line names the file (${savedStatus})`);
  check(await chrome.evaluate(`document.querySelector('.save-label').textContent === 'Saved'`), 'the button shows "Saved"');
  await pause(1800);
  check((await text('#status')).startsWith('Saved ghost-route-replay-'), 'the saved message is still there 2 s later (the race sentence does not replace it)');
  check(await text('.save-label') === 'Save again', 'then the button says "Save again"');
  const file = await chrome.evaluate(`window.__saved[0]`);
  check(file && file.type === 'video/webm' && file.size > 100000, `one webm file was made (${file && file.size} bytes)`);
  // Play the saved file back in the page: the picture is the whole frame, not blank, and carries the wordmark.
  const look = await chrome.evaluate(`(async () => {
    const v = document.createElement('video');
    v.muted = true;
    v.src = URL.createObjectURL(window.__blob);
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('saved file does not play')); });
    v.currentTime = 0.5;
    await new Promise((res) => { v.onseeked = res; });
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    const x = c.getContext('2d');
    x.drawImage(v, 0, 0);
    const u = c.width / 720;
    const mark = x.getImageData(29 * u, c.height - 102 * u - 36 * u, 150 * u, 36 * u).data;
    let chalk = 0;
    for (let i = 0; i < mark.length; i += 4) if (mark[i] + mark[i + 1] + mark[i + 2] > 330) chalk++;
    const all = x.getImageData(0, 0, c.width, c.height).data;
    let lit = 0;
    for (let i = 0; i < all.length; i += 40) if (all[i] + all[i + 1] + all[i + 2] > 120) lit++;
    return { w: c.width, h: c.height, chalk, lit, png: c.toDataURL('image/png') };
  })()`);
  if (process.env.SMOKE_FRAME) (await import('node:fs')).writeFileSync(process.env.SMOKE_FRAME, Buffer.from(look.png.split(',')[1], 'base64'));
  check(Math.abs(look.w / look.h - 0.5625) < 0.02 && look.lit > 500, `saved picture is the whole frame and not blank (${look.w}x${look.h}, ${look.lit} lit samples)`);
  check(look.chalk > 40, `saved picture carries the wordmark (${look.chalk} light pixels in its corner, need > 40)`);


  // ---- P1: Body Trace, Beta Breakdown, height trace ----
  await seekTo(10);
  await pause(600);
  const embers = () => countPixels('r > 240 && g > 170 && g < 215 && b > 100 && b < 160');
  const emberOn = await embers();
  check(await chrome.evaluate(`document.getElementById('body-btn').getAttribute('aria-checked') === 'true'`), 'Body trace is already on in the demo');
  await clickText('Body trace on');
  await pause(600);
  const emberOff = await embers();
  check(emberOn > emberOff + 60, `Body trace draws your skeleton and trail (${emberOn} with it, ${emberOff} without)`);
  const ghostOff = await countPixels('g > 200 && g > r + 30 && b > 150 && b < g');
  await clickText('Body trace');
  await pause(600);
  const ghostOn = await countPixels('g > 200 && g > r + 30 && b > 150 && b < g');
  check(ghostOn > ghostOff + 60, `the ghost is only a dashed skeleton and a trail: the skeleton comes with Body trace; with it off only the trail of the middle is left, no filled or outlined body (${ghostOn} mint pixels on, ${ghostOff} off)`);
  await clickText('Body trace on');
  await pause(600);
  check(poseRequests.length === 0, `no pose model was fetched: the demo uses its saved reading (${poseRequests.length} requests)`);
  await clickText('Body trace');
  await pause(600);
  await clickText('Play');
  await pause(1600);
  await clickText('Pause');
  const modes = await chrome.evaluate(`JSON.stringify(Object.fromEntries(['main', 'ghost'].map((w) => [w, window.ghostRoute.session.body.tracks[w].mode + ':' + window.ghostRoute.session.body.tracks[w].frames.length])))`);
  check(/^pose:\d{3}/.test(JSON.parse(modes).main) && /^pose:\d{3}/.test(JSON.parse(modes).ghost), `both clips have a pose track (${modes})`);
  check(await chrome.evaluate(`document.getElementById('body-btn').getAttribute('aria-label') === 'Body trace on'`), 'the switch says "Body trace on"');

  // the move list
  const rows = await chrome.evaluate(`[...document.querySelectorAll('.move-row')].map((r) => r.querySelector('.move-words').textContent + ' | ' + r.querySelector('.gap-text').textContent)`);
  check(rows.length >= 2 && rows.every((r) => /^(Left hand|Right hand|Hand) to hold \d( again| for the \d+(st|nd|rd|th) time)? \| /.test(r)) && new Set(rows.map((r) => r.split(' | ')[0])).size === rows.length, `the move list has rows in plain words, none repeated (${rows.length}: ${rows.slice(0, 2).join('; ')})`);
  check(await chrome.evaluate(`(() => { const sw = window.ghostRoute.session.beta.swing; const m = [...document.querySelectorAll('.move-row')].findIndex((r) => r.classList.contains('swing')); return sw ? sw.change < 0 && m === sw.index : m === -1; })()`), 'the marked move is the largest loss (and none is marked when you never lost time)');
  const stats = await chrome.evaluate(`[...document.querySelectorAll('.stat')].map((s) => s.textContent).join(' / ')`);
  check(/^\d:\d\d\.\dTime \/ \d+Moves \/ \d+%High point$/.test(stats), `the three stats show (${stats})`);
  const rowTime = await chrome.evaluate(`window.ghostRoute.session.beta.rows[1].time`);
  await clickText(await chrome.evaluate(`document.querySelectorAll('.move-row')[1].getAttribute('aria-label')`));
  await pause(500);
  const sought = Number(await chrome.evaluate(`window.ghostRoute.player.time`));
  check(Math.abs(sought - rowTime) < 0.1, `clicking move 2 seeks to it (${rowTime.toFixed(2)} s -> ${sought.toFixed(2)} s)`);
  check(await chrome.evaluate(`window.ghostRoute.stage.selectedHold === window.ghostRoute.session.beta.rows[1].holdId && document.querySelectorAll('.move-row.selected').length === 1`), 'the move\'s hold is selected and its row highlighted');

  // P2-5: the chosen hold's type tag, for the route card
  const tagBar = await chrome.evaluate(`(() => { const b = document.getElementById('tag-bar'); return { open: !b.hidden, label: b.querySelector('.tag-hold').textContent, chips: [...b.querySelectorAll('.tag-chip')].map((c) => c.textContent).join(' '), want: 'Hold ' + window.ghostRoute.session.beta.rows[1].holdNumber }; })()`);
  check(tagBar.open && tagBar.label === tagBar.want && tagBar.chips === 'Jug Crimp Sloper Pinch Foot', `choosing a move opens the type tags for its hold (${JSON.stringify(tagBar)})`);
  await clickText('Crimp');
  await pause(200);
  const tagged = await chrome.evaluate(`(() => { const { session } = window.ghostRoute; const id = session.beta.rows[1].holdId; return { tag: session.holds.find((h) => h.id === id).tag, pressed: document.querySelector('.tag-chip[aria-pressed=true]')?.textContent, status: document.getElementById('status').textContent, stored: JSON.parse(localStorage.getItem('ghost-route:holds:' + session.mainFile.name + ':' + session.mainFile.size)).find((h) => h.id === id).tag }; })()`);
  check(tagged.tag === 'crimp' && tagged.pressed === 'Crimp' && tagged.stored === 'crimp' && /^Hold \d+ is a crimp on the route card\.$/.test(tagged.status), `a tag chip tags the hold and is kept on this device (${JSON.stringify(tagged)})`);
  await clickText('Close');
  await pause(200);
  check(await chrome.evaluate(`document.getElementById('tag-bar').hidden`), 'the type tags close with their "×"');

  // hover over a hold shows the time spent there
  const holdPoint = await chrome.evaluate(`(() => {
    const { stage, session } = window.ghostRoute;
    const id = [...session.beta.hesitation.you.keys()][0];
    const h = stage.holds.find((x) => x.id === id);
    const c = stage.canvas.getBoundingClientRect();
    const fx = (h.bbox.x0 + h.bbox.x1) / 2, fy = (h.bbox.y0 + h.bbox.y1) / 2;
    const v = stage.view;
    return { id, x: c.left + ((fx - v.x0) / (v.x1 - v.x0)) * c.width, y: c.top + ((fy - v.y0) / (v.y1 - v.y0)) * c.height };
  })()`);
  await chrome.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: holdPoint.x, y: holdPoint.y });
  await pause(200);
  check(await chrome.evaluate(`window.ghostRoute.stage.hoverHold === ${holdPoint.id}`), `hovering a hold picks it, to show the time spent there (hold ${holdPoint.id})`);
  for (const type of ['mousePressed', 'mouseReleased']) await chrome.send('Input.dispatchMouseEvent', { type, x: holdPoint.x, y: holdPoint.y, button: 'left', clickCount: 1 });
  await pause(300);
  const clickedBar = await chrome.evaluate(`(() => { const { stage, session } = window.ghostRoute; return { sel: stage.selectedHold, open: !document.getElementById('tag-bar').hidden, label: document.querySelector('.tag-hold').textContent, want: 'Hold ' + session.beta.reachOrder.get(${holdPoint.id}) }; })()`);
  check(clickedBar.sel === holdPoint.id && clickedBar.open && clickedBar.label === clickedBar.want, `clicking a hold on the picture opens its type tags (${JSON.stringify(clickedBar)})`);
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await pause(200);
  check(await chrome.evaluate(`document.getElementById('tag-bar').hidden && window.ghostRoute.stage.selectedHold === null`), 'Escape closes the type tags and lets go of the hold');
  await chrome.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });

  // the height trace: it is the scrubber
  const trace = await chrome.evaluate(`(() => { const t = document.getElementById('trace'); const r = t.getBoundingClientRect(); return { role: t.getAttribute('role'), visible: r.width > 200 && r.height > 200, x: r.left, y: r.top, w: r.width, h: r.height, scrubHidden: getComputedStyle(document.querySelector('.scrub')).display === 'none' }; })()`);
  check(trace.role === 'slider' && trace.visible && trace.scrubHidden, `the height trace is a slider beside the picture and the second scrub bar is gone (${Math.round(trace.w)} x ${Math.round(trace.h)})`);
  const traceInk = await chrome.evaluate(`(() => { const c = document.getElementById('trace'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ember = 0, ecto = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 230 && d[i + 1] > 170 && d[i + 1] < 215 && d[i + 2] < 160) ember++; if (d[i + 1] > 220 && d[i] < 190 && d[i + 2] > 180) ecto++; } return { ember, ecto }; })()`);
  check(traceInk.ember > 150 && traceInk.ecto > 50, `the trace draws both lines (${traceInk.ember} ember, ${traceInk.ecto} ecto pixels)`);
  await chrome.evaluate(`document.getElementById('trace').focus()`);
  const sec0 = Number(await chrome.evaluate(`document.getElementById('trace').getAttribute('aria-valuenow')`));
  const key = async (k, shift) => {
    const mod = shift ? 8 : 0;
    await chrome.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: k === 'ArrowRight' ? 39 : 37, modifiers: mod });
    await chrome.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: k === 'ArrowRight' ? 39 : 37, modifiers: mod });
    await pause(250);
  };
  await key('ArrowRight', false);
  const sec1 = Number(await chrome.evaluate(`document.getElementById('trace').getAttribute('aria-valuenow')`));
  await key('ArrowRight', true);
  const sec2 = Number(await chrome.evaluate(`document.getElementById('trace').getAttribute('aria-valuenow')`));
  check(Math.abs(sec1 - sec0 - 0.1) < 0.06 && Math.abs(sec2 - sec1 - 1) < 0.1, `trace arrow keys move 0.1 s and Shift + arrow 1 s (${sec0.toFixed(2)} -> ${sec1.toFixed(2)} -> ${sec2.toFixed(2)})`);
  await chrome.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: trace.x + trace.w * 0.5, y: trace.y + trace.h * 0.5, button: 'left', clickCount: 1 });
  await chrome.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: trace.x + trace.w * 0.5, y: trace.y + trace.h * 0.5, button: 'left', clickCount: 1 });
  await pause(300);
  const sec3 = Number(await chrome.evaluate(`document.getElementById('trace').getAttribute('aria-valuenow')`));
  const wanted = (await chrome.evaluate(`window.ghostRoute.trace.duration`)) * ((trace.w * 0.5 - 28) / (trace.w - 28 - 16));
  check(Math.abs(sec3 - wanted) < 1.2, `clicking the middle of the trace seeks there (${sec3.toFixed(1)} s, wanted ${wanted.toFixed(1)} s)`);
  check(/seconds/.test(await chrome.evaluate(`document.getElementById('trace').getAttribute('aria-valuetext')`)), 'the trace has a spoken value');

  // switch off: the skeleton goes
  await clickText('Body trace on');
  await pause(500);
  const emberOff2 = await embers();
  check(emberOff2 < emberOn - 60, `switching Body trace off hides the skeleton and trails (${emberOn} -> ${emberOff2} ember pixels)`);


  // P1-12, P1-13, P1-16: the route card
  await waitFor(() => chrome.evaluate(`!document.getElementById('save-card-btn').disabled`), 'the route card', 60000);
  const preview = await chrome.evaluate(`(() => { const c = document.querySelector('#card-preview canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lit = 0; for (let i = 0; i < d.length; i += 40) if (d[i] + d[i + 1] + d[i + 2] > 120) lit++; return { w: c.width, h: c.height, lit }; })()`);
  check(preview.w / preview.h === 270 / 480 && preview.lit > 100, `the route card preview is drawn, 9:16 (${preview.w}x${preview.h}, ${preview.lit} lit samples)`);
  await clickText('Open the route card on the picture');
  await pause(700);
  const posterState = await chrome.evaluate(`(() => { const p = document.getElementById('card-poster'); return { open: document.body.classList.contains('card-open'), opacity: getComputedStyle(p).opacity, w: p.naturalWidth, h: p.naturalHeight, back: !document.getElementById('back-btn').hidden, savePrimary: document.getElementById('save-card-btn').classList.contains('primary') }; })()`);
  check(posterState.open && posterState.opacity === '1' && posterState.w === 1080 && posterState.h === 1920 && posterState.back && posterState.savePrimary, `clicking the preview fades the 1080 x 1920 card in over the picture (${JSON.stringify(posterState)})`);
  check((await text('#status')) === 'Your route card is ready.', 'the status line says the card is ready');
  const urlsBefore = await chrome.evaluate(`window.__saved.length`);
  await clickText('Save route card');
  await pause(500);
  check((await chrome.evaluate(`window.__saved.length`)) === urlsBefore + 1, 'Save route card starts one download');
  const cardFile = await chrome.evaluate(`(async () => { const png = window.__saved[window.__saved.length - 1]; const bmp = await createImageBitmap(window.__blob.type === 'image/png' ? window.__blob : await (await fetch(document.getElementById('card-poster').src)).blob()); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const x = c.getContext('2d'); x.drawImage(bmp, 0, 0); const px = (x0, y0, w, h) => { const d = x.getImageData(x0, y0, w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 600) n++; return n; }; return { type: png.type, size: png.size, w: bmp.width, h: bmp.height, mark: px(64, 64, 220, 52), text: px(64, 1590, 700, 230), png: c.toDataURL('image/png') }; })()`);
  if (process.env.SMOKE_CARD) (await import('node:fs')).writeFileSync(process.env.SMOKE_CARD, Buffer.from(cardFile.png.split(',')[1], 'base64'));
  check(cardFile.type === 'image/png' && cardFile.w === 1080 && cardFile.h === 1920 && cardFile.size > 100000, `Save route card downloads a 1080 x 1920 PNG (${cardFile.w}x${cardFile.h}, ${cardFile.size} bytes)`);
  check(cardFile.mark > 40 && cardFile.text > 400, `the card carries the wordmark and the result and stats (${cardFile.mark} and ${cardFile.text} light pixels)`);
  // P2-5: numbered beta and the type tag on the saved PNG
  const cardLabels = await chrome.evaluate(`(async () => {
    const { session } = window.ghostRoute;
    const labels = session.card.canvas.holdLabels || [];
    const bmp = await createImageBitmap(session.card.blob);
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const x = c.getContext('2d'); x.drawImage(bmp, 0, 0);
    const crimp = labels.find((l) => l.tag === 'Crimp');
    let light = 0;
    if (crimp) { const d = x.getImageData(Math.round(crimp.x), Math.round(crimp.y), Math.round(crimp.w), Math.round(crimp.h)).data; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 600) light++; }
    const numbers = labels.map((l) => l.number).filter((n) => n !== null);
    const want = [...session.beta.numbered].map((id) => session.beta.reachOrder.get(id)).sort((a, b) => a - b);
    return { count: labels.length, numbers: numbers.slice().sort((a, b) => a - b).join(), want: want.join(), crimp: crimp ? crimp.number : null, light, inside: labels.every((l) => l.x >= 0 && l.y >= 0 && l.x + l.w <= 1080 && l.y + l.h <= 1080) };
  })()`);
  check(cardLabels.numbers === cardLabels.want && cardLabels.crimp !== null && cardLabels.light > 40 && cardLabels.inside, `the saved card numbers the reached holds in reach order and shows the "Crimp" tag beside its number (${JSON.stringify(cardLabels)})`);
  check(/^Saved ghost-route-card-\d{8}-\d{4}\.png to your downloads\.$/.test(await text('#status')), `status line names the card file (${await text('#status')})`);
  await clickText('Back to the climb');
  await pause(600);
  check(await chrome.evaluate(`!document.body.classList.contains('card-open') && getComputedStyle(document.getElementById('card-poster')).opacity === '0'`), '"Back to the climb" fades the card away');
  await clickText('Open the route card on the picture');
  await pause(500);
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await pause(500);
  check(await chrome.evaluate(`!document.body.classList.contains('card-open')`), 'Escape also goes back to the climb');

  // P1-14: side by side
  await seekTo(10);
  await pause(500);
  const shapeBefore = await shape();
  await clickText('Side by side');
  await pause(1200);
  const side = await chrome.evaluate(`(() => {
    const c = document.getElementById('stage');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const half = c.width / 2;
    let left = 0, right = 0, nl = 0, nr = 0;
    for (let y = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4) { const i = (y * c.width + x) * 4; const v = d[i] + d[i + 1] + d[i + 2]; if (x < half) { left += v; nl++; } else { right += v; nr++; } }
    return { aspect: c.width / c.height, left: left / nl, right: right / nr, pressed: document.querySelector('.mode [data-mode=side]').getAttribute('aria-pressed') };
  })()`);
  check(Math.abs(side.aspect - 1.125) < 0.03 && side.left > 30 && side.right > 30 && side.pressed === 'true', `side by side shows both clips at half width (shape ${side.aspect.toFixed(3)}, brightness ${side.left.toFixed(0)} and ${side.right.toFixed(0)})`);
  const sideTime0 = Number(await chrome.evaluate(`window.ghostRoute.player.time`));
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '.', text: '.' });
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '.' });
  await pause(400);
  const sideTime1 = Number(await chrome.evaluate(`window.ghostRoute.player.time`));
  check(sideTime1 > sideTime0 && sideTime1 - sideTime0 < 0.1, `frame step works in side by side (${sideTime0.toFixed(2)} -> ${sideTime1.toFixed(2)})`);
  await clickText('Play');
  await pause(1500);
  const gt = await chrome.evaluate(`({ main: window.ghostRoute.player.time, ghost: window.ghostRoute.player.ghost.currentTime, gs: window.ghostRoute.player.ghostStart, ms: window.ghostRoute.player.mainStart })`);
  check(Math.abs((gt.ghost - gt.gs) - (gt.main - gt.ms)) < 0.25, `the two clips play together from their start markers (you ${(gt.main - gt.ms).toFixed(2)} s, ghost ${(gt.ghost - gt.gs).toFixed(2)} s)`);
  await clickText('Pause');
  await clickText('Ghost');
  await pause(1200);
  check(Math.abs((await shape()) - shapeBefore) < 0.02, `switching back to Ghost returns the overlay (shape ${shapeBefore.toFixed(3)})`);

  // P1-17, P1-18: ghost file, exported then raced in a new session
  await clickText('Body trace');
  await pause(300);
  const savedBefore = await chrome.evaluate(`window.__saved.length`);
  await clickText('Export ghost file');
  await pause(500);
  const ghostText = await chrome.evaluate(`(async () => { const b = window.__blobs.filter((x) => x.type === 'application/json').pop(); return b ? await b.text() : null; })()`);
  const gjson = ghostText ? JSON.parse(ghostText) : null;
  check(gjson && gjson.version === 'ghost-route-ghost/1' && gjson.pose.length > 100 && gjson.holds.length === 6 && !ghostText.includes('.mp4') && !ghostText.includes('data:'), `Export ghost file saves the body path, holds and start with no video or file name (${ghostText ? ghostText.length : 0} bytes, ${gjson ? gjson.pose.length : 0} pose frames)`);
  check(/^Saved ghost-route-ghost-\d{8}-\d{4}\.json\./.test(await text('#status')), `status line names the ghost file (${await text('#status')})`);
  const gfile = path.join(os.tmpdir(), 'smoke-ghost.json');
  fs.writeFileSync(gfile, ghostText);
  const badGhost = path.join(os.tmpdir(), 'smoke-bad-ghost.json');
  fs.writeFileSync(badGhost, JSON.stringify({ version: 'ghost-route-ghost/0', pose: [] }));
  await chrome.send('Page.navigate', { url: server.url });
  await waitFor(() => chrome.evaluate(`!!document.getElementById('first-run-plate')`), 'the first-run plate (ghost file)');
  await clickText('Watch the demo climb');
  await waitFor(() => chrome.evaluate(`!!(window.ghostRoute && window.ghostRoute.session.holds.length > 0 && window.ghostRoute.session.scans.main)`), 'the demo (ghost file)', 60000);
  const setFile = async (selector, file) => {
    const input = await chrome.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(selector)})` });
    await chrome.send('DOM.setFileInputFiles', { files: [file], objectId: input.result.objectId });
  };
  await setFile('input[accept*="json"]', badGhost);
  await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.startsWith('This ghost file')`), 'the bad ghost file message', 8000);
  check((await text('#status')) === 'This ghost file could not be read. It may be from a different version.' && (await chrome.evaluate(`window.ghostRoute.stage.fileGhost === null`)), 'a ghost file of another version is refused in plain words and nothing changes');
  await setFile('input[accept*="json"]', gfile);
  await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.startsWith('Racing a ghost file')`), 'the ghost file to load', 60000);
  check(/^Racing a ghost file from \d{4}-\d{2}-\d{2}\. No video, skeleton only\.$/.test(await text('#status')), `loading says what is raced (${await text('#status')})`);
  await seekTo(10);
  let gEcto = 0;
  for (let i = 0; i < 12 && gEcto <= 30; i++) {
    await pause(400);
    gEcto = await countPixels('g > 150 && g > r + 40 && b > 110');
  }
  check(gEcto > 30 && (await chrome.evaluate(`window.ghostRoute.stage.fileGhost.track.mode === 'file'`)), `the ghost file draws its skeleton and trail with no video (${gEcto} ecto pixels)`);

  // P2-1..P2-3: Sound is off by default; switched on, the race plays its cues with no console error
  await chrome.send('Page.navigate', { url: server.url });
  await waitFor(() => chrome.evaluate(`!!document.getElementById('first-run-plate')`), 'the first-run plate (sound)');
  await clickText('Watch the demo climb');
  await waitFor(() => chrome.evaluate(`document.getElementById('play-btn').textContent === 'Pause' && !!window.ghostRoute.session.sound.route`), 'the race to start (sound)', 30000);
  check(await chrome.evaluate(`document.getElementById('sound-btn').getAttribute('aria-checked') === 'false' && window.ghostRoute.sound.ctx === null`), 'Sound is off by default and no audio is made');
  const problemsBefore = problems.length;
  await seekTo(0);
  await clickText('Sound off');
  await pause(8000); // the race plays: room tone, touches, the lead changing hands
  const raceSound = JSON.parse(await chrome.evaluate(`(() => { const g = window.ghostRoute; const r = g.session.sound.route; const you = r ? r.touches.you : []; return JSON.stringify({ played: g.sound.played, touches: you.length, pitches: new Set(you.map((x) => Math.round(x.height * 7))).size, top: r ? r.topTime : null }); })()`));
  check(raceSound.played > 0 && (raceSound.touches === 0 || raceSound.pitches > 1), `the race itself rings its cues, and your touches climb the ladder (${JSON.stringify(raceSound)})`);
  await chrome.evaluate(`(() => { const s = window.ghostRoute.sound; s.playHoldFound([0.1, 0.5, 0.9]); for (const c of ['lights', 'fall', 'top']) s.play({ cue: c }); s.play({ cue: 'overtake', who: 'ghost' }); s.play({ cue: 'touch', who: 'ghost', height: 0.4 }); })()`);
  await pause(1500);
  const soundState = JSON.parse(await chrome.evaluate(`JSON.stringify({ on: document.getElementById('sound-btn').getAttribute('aria-checked'), label: document.getElementById('sound-btn').getAttribute('aria-label'), ctx: window.ghostRoute.sound.ctx && window.ghostRoute.sound.ctx.state, played: window.ghostRoute.sound.played })`));
  check(soundState.on === 'true' && soundState.label === 'Sound on' && soundState.ctx && soundState.ctx !== 'closed' && soundState.played >= 8, `Sound on: the switch says so and the cues play (${JSON.stringify(soundState)})`);
  await clickText('Sound on');
  check(problems.length === problemsBefore && (await chrome.evaluate(`document.getElementById('sound-btn').getAttribute('aria-checked') === 'false'`)), `Sound on and off again writes no console error (${problems.length - problemsBefore})`);

  // P0-25: with reduced motion asked for, the picture holds still and the Lights switch at once
  await chrome.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await chrome.send('Page.navigate', { url: server.url });
  await waitFor(() => chrome.evaluate(`!!document.getElementById('first-run-plate')`), 'the first-run plate again');
  await clickText('Watch the demo climb');
  await waitFor(() => chrome.evaluate(`!!(window.ghostRoute && window.ghostRoute.session.holds.length > 0 && window.ghostRoute.session.scans.main)`), 'the demo again', 60000);
  await waitFor(() => chrome.evaluate(`document.getElementById('play-btn').textContent === 'Pause'`), 'the race to start again', 10000);
  await clickText('Pause');
  await pause(2500); // the first frames after the demo opens are still settling
  const calmMotion = await motion();
  check(calmMotion < 20, `reduced motion: the paused picture does not move (${calmMotion} pixels changed in 1.5 s, need < 20)`);
  const dark = await brightness();
  await chrome.evaluate(`document.getElementById('lights-btn').click()`);
  await pause(120);
  const brightSoon = await brightness();
  await pause(900);
  const brightLater = await brightness();
  check(brightLater > dark + 10 && Math.abs(brightSoon - brightLater) < 3, `reduced motion: Lights switch at once (${dark.toFixed(0)} -> ${brightSoon.toFixed(0)} after 0.12 s, ${brightLater.toFixed(0)} after 1 s)`);

  // P1-1: a fresh clip is read by the real model, loaded from its pinned CDN address
  await chrome.send('Page.navigate', { url: `${server.url}?pose=live` });
  await waitFor(() => chrome.evaluate(`!!document.getElementById('first-run-plate')`), 'the first-run plate (live pose)');
  await clickText('Watch the demo climb');
  await waitFor(() => chrome.evaluate(`!!(window.ghostRoute && window.ghostRoute.session.holds.length > 0 && window.ghostRoute.session.scans.main)`), 'the demo (live pose)', 60000);
  await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.startsWith('Finding your body')`), 'the finding sentence', 20000);
  await waitFor(() => chrome.evaluate(`document.getElementById('play-btn').textContent === 'Pause'`), 'the race to start (live pose)', 10000);
  await clickText('Pause'); // the race plays while the body is read; stop it so the reading has the machine to itself
  const finding = await text('#status');
  check(finding.startsWith('Finding your body') && finding.includes('This runs on your device'), `the first time says it runs on this device ("${finding}")`);
  await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.startsWith('Body trace is')`), 'the live body trace', 240000);
  const live = await chrome.evaluate(`JSON.stringify(Object.fromEntries(['main', 'ghost'].map((w) => { const t = window.ghostRoute.session.body.tracks[w]; return [w, [t.mode, t.frames.length]]; })))`);
  const liveTracks = JSON.parse(live);
  check(liveTracks.main[0] === 'pose' && liveTracks.main[1] > 120 && liveTracks.ghost[0] === 'pose' && liveTracks.ghost[1] > 120, `the model read both clips on this device (${live})`);
  check(poseRequests.some((u) => /cdn\.jsdelivr\.net\/npm\/@mediapipe\/tasks-vision@\d+\.\d+\.\d+\//.test(u)), `the model came from the pinned CDN address (${poseRequests.length} requests, first ${poseRequests[0]})`);
  const liveMoves = await chrome.evaluate(`document.querySelectorAll('.move-row').length`);
  check(liveMoves >= 2, `the live reading gives a move list (${liveMoves} moves)`);

  // P1-4: when the model cannot run, the simpler method takes over and says so
  await chrome.send('Page.navigate', { url: `${server.url}?pose=off` });
  await waitFor(() => chrome.evaluate(`!!document.getElementById('first-run-plate')`), 'the first-run plate (no pose)');
  await clickText('Watch the demo climb');
  await waitFor(() => chrome.evaluate(`!!(window.ghostRoute && window.ghostRoute.session.holds.length > 0 && window.ghostRoute.session.scans.main)`), 'the demo (no pose)', 60000);
  await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.startsWith('Body trace is')`), 'the simple trace', 30000);
  await seekTo(10);
  check((await text('#status')) === 'Body trace is using a simpler method on this clip.', 'the simpler method is announced');
  const simple = await chrome.evaluate(`window.ghostRoute.session.body.tracks.main.mode + ':' + window.ghostRoute.session.body.tracks.main.path.length`);
  check(/^simple:[1-9]\d+/.test(simple), `the silhouette path stands in for the hips (${simple})`);
  await pause(500);
  const simpleInk = await embers();
  check(simpleInk > 20, `the simple trail still draws (${simpleInk} ember pixels)`);

  // phone: the trace is a thin scrubber in the pinned bar and nothing scrolls sideways
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await pause(700);
  const mini = await chrome.evaluate(`(() => { const t = document.getElementById('trace'); const r = t.getBoundingClientRect(); return { inBar: t.parentElement.id === 'transport', h: Math.round(r.height), wide: document.documentElement.scrollWidth - innerWidth }; })()`);
  check(mini.inBar && mini.h === 48 && mini.wide <= 0, `phone: a 48 px trace sits in the pinned bar and the page does not scroll sideways (${JSON.stringify(mini)})`);

  // P2-7: the attempt graveyard, kept in this browser with no video, then raced as the ghost
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: 1230, height: 700, deviceScaleFactor: 1, mobile: false });
  await chrome.send('Page.navigate', { url: server.url });
  await waitFor(() => chrome.evaluate(`!!document.getElementById('first-run-plate')`), 'the first-run plate (graveyard)');
  await chrome.evaluate(`localStorage.clear()`);
  await clickText('Watch the demo climb');
  await waitFor(() => chrome.evaluate(`document.getElementById('play-btn').textContent === 'Pause' && !!window.ghostRoute.session.sound.route`), 'the race to start (graveyard)', 30000);
  check(await chrome.evaluate(`document.getElementById('grave-btn').hidden && document.getElementById('past-btn').hidden`), 'P2-7: "Save to graveyard" waits until the climb is finished, and with nothing kept there is no list');
  await chrome.evaluate(`(() => { const g = window.ghostRoute; const p = g.stage.race.yourPath; g.player.seek(g.player.mainStart + p[p.length - 1].t - 0.6); })()`);
  await waitFor(() => chrome.evaluate(`!document.getElementById('grave-btn').hidden`), 'the graveyard offer at the end of the climb', 10000);
  // from the offer to the end of the race, still playing: the Result chip, the clock chip on the
  // picture and the status line keep the one finished result (the live gap just before was 1.3 s)
  const afterFinish = [];
  for (let i = 0; i < 150; i++) {
    const r = await chrome.evaluate(`(() => { const g = window.ghostRoute; const s = g.stage.lastState; return { t: +g.player.time.toFixed(2), playing: g.player.playing, end: g.player.time >= g.player.timelineEnd() - 0.1, result: document.querySelector('.rchip').textContent, clock: s && s.chip ? s.chip.text : '', status: document.getElementById('status').textContent }; })()`);
    afterFinish.push(r);
    if (!r.playing || r.end) break;
    await pause(100);
  }
  const finishGap = (str) => { const m = /([\d.]+) s (ahead|behind)/.exec(str); return m ? `${m[1]} ${m[2]}` : null; };
  const seen = new Set(afterFinish.flatMap((r) => [r.result, r.clock, r.status]).map(finishGap).filter(Boolean));
  const statusReads = afterFinish.filter((r) => finishGap(r.status)).length;
  check(afterFinish.length >= 5 && statusReads >= 3 && seen.size === 1 && !afterFinish.some((r) => /\b1\.3 s/.test(`${r.result} ${r.clock} ${r.status}`)),
    `from the graveyard offer to the end of the race, both chips and the status line read one result and never 1.3 s (${afterFinish.length} readings, ${statusReads} with the race in the status line, gaps seen ${JSON.stringify([...seen])}, last ${JSON.stringify(afterFinish[afterFinish.length - 1])})`);
  await clickText('Pause').catch(() => {});
  // the finished race: the Result chip, the status line and the route card give the same gap, same way round
  await waitFor(() => chrome.evaluate(`!!window.ghostRoute.session.card.sentence`), 'the route card sentence', 30000);
  await waitFor(() => chrome.evaluate(`/^You (are|and)/.test(document.getElementById('status').textContent)`), 'the race sentence after the finish', 5000).catch(() => {});
  const ends = await chrome.evaluate(`({ chip: document.querySelector('.rchip').textContent, status: document.getElementById('status').textContent, card: window.ghostRoute.session.card.sentence })`);
  const readGap = (str) => {
    let m;
    if ((m = /^([\d.]+) s (ahead|behind)$/.exec(str))) return `${m[1]} ${m[2] === 'ahead' ? 'you' : 'ghost'}`;
    if ((m = /^You are ([\d.]+) s (ahead of|behind) your ghost\.$/.exec(str))) return `${m[1]} ${m[2] === 'ahead of' ? 'you' : 'ghost'}`;
    if ((m = /^Beat my ghost by ([\d.]+) s$/.exec(str))) return `${m[1]} you`;
    if ((m = /^My ghost is still ([\d.]+) s ahead$/.exec(str))) return `${m[1]} ghost`;
    if (/^(Level|You and your ghost are level\.|Level with my ghost)$/.test(str)) return 'level';
    return `? ${str}`;
  };
  const endGaps = [readGap(ends.chip), readGap(ends.status), readGap(ends.card)];
  check(!endGaps[0].startsWith('?') && endGaps.every((g) => g === endGaps[0]), `the finished demo shows one gap in the Result chip, the status line and on the route card (${JSON.stringify(ends)})`);
  const roomy = await chrome.evaluate(`(() => { const r = document.getElementById('right'); return { over: r.scrollHeight - r.clientHeight, wide: document.documentElement.scrollWidth - innerWidth }; })()`);
  check(roomy.over <= 0 && roomy.wide <= 0, `at 1230 x 700 the offer fits beside the result title, nothing scrolls (${JSON.stringify(roomy)})`);
  await clickText('Save to graveyard');
  await pause(300);
  const kept = await chrome.evaluate(`(() => { const t = localStorage.getItem('ghost-route:graveyard'); const d = JSON.parse(t); const a = d.attempts[0]; return { version: d.version, n: d.attempts.length, keys: Object.keys(a).sort().join(), size: t.length, mp4: t.includes('.mp4'), pixels: t.includes('data:'), sent: a.sent, high: a.high, pose: a.ghost.pose.length, hidden: document.getElementById('grave-btn').hidden, status: document.getElementById('status').textContent }; })()`);
  check(kept.version === 'ghost-route-graveyard/1' && kept.n === 1 && kept.keys === 'ghost,high,id,sent,thumbT,when' && !kept.mp4 && !kept.pixels && kept.pose > 100 && kept.size < 200000 && kept.hidden, `"Save to graveyard" keeps the date, the result, the high point and the body path, with no video or file name (${JSON.stringify({ ...kept, status: undefined })})`);
  check(kept.status === 'Saved to the graveyard on this device. Pick it from Past attempts to race it.', `the status line says where it went (${kept.status})`);
  await chrome.send('Page.navigate', { url: `${server.url}?pose=off` });
  await waitFor(() => chrome.evaluate(`!!document.getElementById('first-run-plate')`), 'the first-run plate (past attempts)');
  const pastIdle = await chrome.evaluate(`(() => { const a = document.getElementById('past-btn'); const b = document.getElementById('past-phone-btn'); return { header: !a.hidden && a.disabled, phone: !b.hidden && b.disabled }; })()`);
  check(pastIdle.header && pastIdle.phone, `with no clip open, "Past attempts" is shown but switched off, in the header and on the phone (${JSON.stringify(pastIdle)})`);
  const pastInput = (await chrome.send('Runtime.evaluate', { expression: `document.querySelectorAll('input[type=file]')[0]` })).result.objectId;
  await chrome.send('DOM.setFileInputFiles', { files: [path.join(root, 'samples', 'climb-now.mp4')], objectId: pastInput });
  await waitFor(() => chrome.evaluate(`!!window.ghostRoute.session.scans.main`), 'your own video read (past attempts)', 60000);
  await clickText('Past attempts');
  await pause(400);
  const pastList = await chrome.evaluate(`(() => { const rows = [...document.querySelectorAll('.past-row')]; const c = rows[0] && rows[0].querySelector('canvas'); let ecto = 0; if (c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 150 && d[i + 1] > d[i] + 40) ecto++; } return { open: !document.getElementById('past').hidden, rows: rows.length, label: rows[0] ? rows[0].getAttribute('aria-label') : '', ecto, focus: document.activeElement === rows[0] }; })()`);
  check(pastList.open && pastList.rows === 1 && /^Race your attempt from \d{1,2} [A-Z][a-z]{2} \d{4}, \d\d:\d\d: (Sent|Fell), high point \d+%$/.test(pastList.label) && pastList.ecto > 20 && pastList.focus, `"Past attempts" lists the kept attempt with its date, result, high point and a thumbnail drawn from its body path (${JSON.stringify(pastList)})`);
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await pause(200);
  check(await chrome.evaluate(`document.getElementById('past').hidden && document.activeElement.id === 'past-btn'`), 'Escape closes the list and puts focus back on its button');
  await clickText('Past attempts');
  await pause(300);
  await chrome.evaluate(`document.querySelector('.past-row').click()`);
  await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.startsWith('Racing your attempt')`), 'the past attempt to load', 30000);
  check(/^Racing your attempt from \d{1,2} [A-Z][a-z]{2} \d{4}, \d\d:\d\d\. No video, skeleton only\.$/.test(await text('#status')) && (await chrome.evaluate(`window.ghostRoute.stage.fileGhost.track.frames.length > 100`)), `picking it races it as the ghost (${await text('#status')})`);
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await pause(500);
  const pastPhone = await chrome.evaluate(`(() => { const hdr = document.querySelector('.hdr-right').getBoundingClientRect(); const last = [...document.querySelectorAll('.chip-ghost > *')].filter((e) => getComputedStyle(e).display !== 'none').pop().getBoundingClientRect(); const b = document.getElementById('past-phone-btn'); return { phoneBtn: getComputedStyle(b).display !== 'none', clear: last.right <= hdr.left, wide: document.documentElement.scrollWidth - innerWidth }; })()`);
  check(pastPhone.phoneBtn && pastPhone.clear && pastPhone.wide <= 0, `phone: the list opens from the card block, the header does not overlap and nothing scrolls sideways (${JSON.stringify(pastPhone)})`);
  await chrome.evaluate(`localStorage.clear()`);

  // P2-4: the three hints, on your own video only, one line beside the control each points at
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await chrome.evaluate(`localStorage.clear()`);
  const fileInput = async (n) => (await chrome.send('Runtime.evaluate', { expression: `document.querySelectorAll('input[type=file]')[${n}]` })).result.objectId;
  const hintNow = () => chrome.evaluate(`(() => { const h = document.getElementById('hint'); const t = document.querySelector('.hint-target'); if (h.hidden || !t) return null; const a = h.getBoundingClientRect(); const b = t.getBoundingClientRect(); return { text: h.querySelector('.hint-text').textContent, count: h.querySelector('.hint-count').textContent, target: t.id || t.getAttribute('aria-label'), gap: Math.round(Math.max(b.top - a.bottom, a.top - b.bottom)), lines: Math.round(a.height), wide: document.documentElement.scrollWidth - innerWidth }; })()`);
  const loadOwn = async () => {
    await chrome.send('Page.navigate', { url: server.url });
    await waitFor(() => chrome.evaluate(`!!document.getElementById('first-run-plate')`), 'the first-run plate (hints)');
    await chrome.send('DOM.setFileInputFiles', { files: [path.join(root, 'samples', 'climb-now.mp4')], objectId: await fileInput(0) });
    await waitFor(() => chrome.evaluate(`!!window.ghostRoute.session.scans.main`), 'your own video read', 60000);
    await pause(300);
  };
  await loadOwn();
  const h1 = await hintNow();
  check(h1 && h1.count === '1 of 3' && h1.text === 'Tap a hold on the picture' && h1.target === 'tap-btn' && h1.gap >= 0 && h1.gap < 24 && h1.lines <= 40, `your own video: step 1 sits beside "Tap holds", one line (${JSON.stringify(h1)})`);
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await pause(500);
  const h1phone = await hintNow();
  check(h1phone && h1phone.wide <= 0 && h1phone.lines <= 40, `phone: the hint stays one line and nothing scrolls sideways (${JSON.stringify(h1phone)})`);
  const hintClear = () => chrome.evaluate(`(() => { const h = document.getElementById('hint'); if (h.hidden) return null; const a = h.getBoundingClientRect(); const c = window.ghostRoute.stage.clockBox(); const t = document.querySelector('.hint-target').getBoundingClientRect(); const meet = (p, q) => !!q && p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom; return { clock: meet(a, c), target: meet(a, t), lines: Math.round(a.height), wide: document.documentElement.scrollWidth - innerWidth, hasClock: !!c }; })()`);
  const c1phone = await hintClear();
  check(c1phone && c1phone.hasClock && !c1phone.clock && !c1phone.target, `phone: step 1 covers neither the race clock nor its control (${JSON.stringify(c1phone)})`);
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await pause(300);
  await clickText('Tap holds');
  const seedPoint = await chrome.evaluate(`(async () => {
    const demo = await (await fetch('samples/demo-holds.json')).json();
    const h = demo.holds[0];
    const { stage } = window.ghostRoute;
    const c = stage.canvas.getBoundingClientRect();
    const v = stage.view;
    return { x: c.left + ((h.seed.x - v.x0) / (v.x1 - v.x0)) * c.width, y: c.top + ((h.seed.y - v.y0) / (v.y1 - v.y0)) * c.height };
  })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await chrome.send('Input.dispatchMouseEvent', { type, x: seedPoint.x, y: seedPoint.y, button: 'left', clickCount: 1 });
  await waitFor(() => chrome.evaluate(`window.ghostRoute.session.holds.length > 0`), 'a hold from the tap', 8000);
  await pause(200);
  const h2 = await hintNow();
  check(h2 && h2.count === '2 of 3' && h2.text === 'Load an earlier attempt' && h2.target === 'Load an earlier attempt' && h2.gap >= 0 && h2.gap < 24, `after the first hold, step 2 sits beside the ghost's load button (${JSON.stringify(h2)})`);
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await pause(500);
  const c2phone = await hintClear();
  check(c2phone && c2phone.hasClock && !c2phone.clock && !c2phone.target && c2phone.lines <= 40 && c2phone.wide <= 0, `390 px: step 2 covers neither the race clock nor the ghost's load button, one line, no sideways scroll (${JSON.stringify(c2phone)})`);
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await pause(300);
  await clickText('Tapping holds');
  await chrome.send('DOM.setFileInputFiles', { files: [path.join(root, 'samples', 'climb-before.mp4')], objectId: await fileInput(1) });
  await waitFor(() => chrome.evaluate(`!!window.ghostRoute.session.scans.ghost`), 'the earlier attempt read', 60000);
  await pause(300);
  const h3 = await hintNow();
  check(h3 && h3.count === '3 of 3' && h3.text === 'Press play' && h3.target === 'play-btn' && h3.gap >= 0 && h3.gap < 24, `after the ghost, step 3 sits beside Play (${JSON.stringify(h3)})`);
  await clickText('Play');
  await pause(400);
  check((await hintNow()) === null && (await chrome.evaluate(`localStorage.getItem('ghost-route:hints')`)) === 'done', 'pressing play ends the hints and remembers it');
  await clickText('Pause');
  await loadOwn();
  check((await hintNow()) === null, 'finished hints do not come back on the next visit');
  await chrome.evaluate(`localStorage.removeItem('ghost-route:hints')`);
  await loadOwn();
  check((await hintNow()) !== null, 'with the hints not done, your own video brings step 1 back');
  await clickText('Hide the hints');
  await pause(200);
  check((await hintNow()) === null && (await chrome.evaluate(`localStorage.getItem('ghost-route:hints')`)) === 'done' && !(await chrome.evaluate(`document.getElementById('stage-wrap').classList.contains('hint-pulse')`)), '"×" hides the hints for good');
  await chrome.evaluate(`localStorage.clear()`);
} catch (err) {
  check(false, err.message);
}

check(problems.length === 0, `no console errors or exceptions (${problems.length})`);
problems.forEach((p) => console.log(`     ${p}`));
check(outside.length === 0, `no requests outside this server, fonts and the pinned pose CDN (${outside.length})`);
outside.forEach((p) => console.log(`     ${p}`));

clearTimeout(watchdog);
await chrome.close();
server.close();
console.log(failures.length ? `\nSMOKE FAILED: ${failures.length} problem(s)` : `\nSMOKE PASSED: ${notes.length} checks`);
process.exit(failures.length ? 1 : 0);
