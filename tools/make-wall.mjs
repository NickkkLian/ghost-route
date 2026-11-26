/**
 * Reads the wall (the plate without the climber) and the climber's height of both demo clips with
 * the real reader in headless Chrome and writes samples/demo-wall.json, so the demo starts at once
 * instead of reading 268 frames first. A clip a visitor loads is still read on their device.
 * Run with: node tools/make-wall.mjs
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { startServer, launchChrome, waitFor } from './browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await startServer(root);
const chrome = await launchChrome({ width: 1000, height: 800 });
try {
  await chrome.send('Page.navigate', { url: `${server.url}tools/wall-run.html` });
  await waitFor(() => chrome.evaluate('window.ready === true'), 'the page');
  const out = { version: 1 };
  for (const [key, file] of [['main', 'climb-now.mp4'], ['ghost', 'climb-before.mp4']]) {
    const r = await chrome.send('Runtime.evaluate', { expression: `window.runWall('/samples/${file}', '${file}')`, awaitPromise: true, returnByValue: true, timeout: 600000 });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    out[key] = r.result.value;
    console.log(`${file}: ${out[key].samples.length} frames read, camera moved: ${out[key].fallback}`);
  }
  writeFileSync(path.join(root, 'samples', 'demo-wall.json'), JSON.stringify(out));
  console.log('wrote samples/demo-wall.json');
} finally {
  await chrome.close();
  server.close();
}
