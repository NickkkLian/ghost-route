/**
 * Reads the pose of both demo clips with the real pose module in headless Chrome (the model loads
 * from its pinned CDN address, so this needs the network) and writes samples/demo-pose.json.
 * Run with: node tools/make-pose.mjs
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { startServer, launchChrome, waitFor } from './browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await startServer(root);
const chrome = await launchChrome({ width: 1000, height: 800 });
const problems = [];
chrome.on((m, p) => {
  if (m === 'Runtime.exceptionThrown') problems.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
});
try {
  await chrome.send('Page.navigate', { url: `${server.url}tools/pose-run.html` });
  await waitFor(() => chrome.evaluate('window.ready === true'), 'the page');
  const out = {};
  for (const [key, file] of [['main', 'climb-now.mp4'], ['ghost', 'climb-before.mp4']]) {
    const r = await chrome.send('Runtime.evaluate', { expression: `window.runPose('/samples/${file}', '${file}')`, awaitPromise: true, returnByValue: true, timeout: 600000 });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    const v = r.result.value;
    console.log(`${file}: ${v.found} of ${v.tried} frames with a body (${Math.round(v.coverage * 100)}%), ${v.ms} ms`);
    out[key] = { file: v.name, duration: v.duration, tried: v.tried, found: v.found, frames: v.frames, centroids: v.centroids };
  }
  writeFileSync(path.join(root, 'samples', 'demo-pose.json'), JSON.stringify({ main: out.main.frames, ghost: out.ghost.frames, info: { main: { file: out.main.file, duration: out.main.duration, tried: out.main.tried, found: out.main.found }, ghost: { file: out.ghost.file, duration: out.ghost.duration, tried: out.ghost.tried, found: out.ghost.found } }, step: 0.125, centroids: { main: out.main.centroids, ghost: out.ghost.centroids } }));
  console.log('wrote samples/demo-pose.json');
} finally {
  if (problems.length) console.log(problems.join('\n'));
  await chrome.close();
  server.close();
}
