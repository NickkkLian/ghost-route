/**
 * Takes screenshots of the demo in the installed Chrome, for review.
 * Run with: node tools/shots.mjs <out-folder> [scenario...]
 * Scenarios: first, demo, body, moves, card, side. Sizes: 1440x900, 1230x700 and 390x844 (phone).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { startServer, launchChrome, waitFor } from './browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] || 'shots');
const only = process.argv.slice(3);
mkdirSync(out, { recursive: true });
const sizes = [['1440', 1440, 900, false], ['1230', 1230, 700, false], ['390', 390, 844, true]];
const server = await startServer(root);
const problems = [];
for (const [label, width, height, mobile] of sizes) {
  const chrome = await launchChrome({ width, height, mobile });
  chrome.on((m, p) => {
    if (m === 'Runtime.exceptionThrown') problems.push(`${label}: ${p.exceptionDetails.exception?.description || p.exceptionDetails.text}`);
    if (m === 'Runtime.consoleAPICalled' && p.type === 'error') problems.push(`${label}: console.error ${p.args.map((a) => a.value ?? a.description).join(' ')}`);
  });
  const shot = async (name) => {
    const r = await chrome.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(path.join(out, `${name}-${label}.png`), Buffer.from(r.data, 'base64'));
    console.log(`shot ${name}-${label}`);
  };
  const click = async (sel) => {
    const rect = await chrome.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!rect) throw new Error(`no ${sel}`);
    for (const type of ['mousePressed', 'mouseReleased']) await chrome.send('Input.dispatchMouseEvent', { type, x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
  };
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const want = (n) => only.length === 0 || only.includes(n);
  try {
    await chrome.send('Page.navigate', { url: server.url });
    await waitFor(() => chrome.evaluate(`!!document.getElementById('first-run-plate')`), 'first run');
    await pause(800);
    if (want('first')) await shot('first');
    await click('#first-run-plate .primary');
    await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.includes('Demo loaded')`), 'demo', 60000);
    await waitFor(() => chrome.evaluate(`document.getElementById('play-btn').textContent === 'Pause'`), 'race', 10000);
    await pause(5000);
    if (want('demo')) await shot('demo');
    await click('#play-btn');
    await click(await chrome.evaluate(`document.getElementById('body-btn').offsetParent ? '#body-btn' : '.moves-empty button'`));
    await waitFor(() => chrome.evaluate(`document.getElementById('status').textContent.startsWith('Body trace is')`), 'body trace', 120000);
    await chrome.evaluate(`(() => { const s = document.getElementById('trace'); })()`);
    await pause(600);
    if (want('body')) await shot('body');
    // seek to a move
    await chrome.evaluate(`document.querySelector('.move-row') && document.querySelector('.move-row:nth-child(1)')`);
    await click('.moves-list li:nth-child(3) .move-row');
    await pause(900);
    if (want('moves')) await shot('moves');
    await waitFor(() => chrome.evaluate(`!document.getElementById('save-card-btn').disabled`), 'the route card', 60000);
    if (want('rest')) { await chrome.evaluate(`document.getElementById('stage').scrollIntoView()`); await shot('rest'); }
    await click('#card-preview');
    await pause(900);
    if (want('card')) await shot('card');
    await click('#back-btn');
    await pause(700);
    if (!mobile) {
      await click('.mode [data-mode=side]');
      await pause(1500);
      if (want('side')) await shot('side');
    }
  } catch (err) {
    console.log(`${label}: ${err.message}`);
    try { await shot('error'); } catch { /* nothing to show */ }
  }
  await chrome.close();
}
server.close();
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no console problems');
