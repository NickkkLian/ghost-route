/**
 * Hook commands for the Kiro agents in .kiro/agents/ (no packages).
 *   node tools/kiro-hook.mjs start   git status and the first unticked task in tasks.md
 *   node tools/kiro-hook.mjs write   after a file write: if the path is under src/ or test/,
 *                                    run `node --test` and print only the summary lines
 *   node tools/kiro-hook.mjs stop    run `npm test` and print the totals
 * Kiro passes the hook event as JSON on standard input; `write` reads the written path from it.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const TASKS = '.kiro/specs/ghost-route/tasks.md';
const TOTALS = /^(?:ℹ|#) (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) /;

/** Read all of standard input, or '' when nothing is piped in. */
function readStdin() {
  if (process.stdin.isTTY) return '';
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

/** Paths a write tool touched, taken from the hook event JSON. */
function writtenPaths(eventText) {
  let event;
  try {
    event = JSON.parse(eventText);
  } catch {
    return [];
  }
  const input = event?.tool_input ?? {};
  const found = [input.path, input.file_path, input.filePath, input.target_file];
  for (const list of [input.paths, input.files, input.ops, input.operations]) {
    if (Array.isArray(list)) for (const item of list) found.push(typeof item === 'string' ? item : item?.path);
  }
  return found.filter((p) => typeof p === 'string' && p.length > 0);
}

/** True when a path lies under src/ or test/ of this folder. */
function inSrcOrTest(p) {
  const rel = path.relative(process.cwd(), path.resolve(p)).split(path.sep).join('/');
  return /^(src|test)\//.test(rel);
}

/** Run a test command; return its totals and the names of failing tests. */
function runTests(cmd, args) {
  const run = spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });
  const lines = `${run.stdout}\n${run.stderr}`.split('\n');
  const totals = lines.filter((l) => TOTALS.test(l));
  const failStart = lines.findIndex((l) => /failing tests:/.test(l));
  const failing = failStart < 0 ? [] : lines.slice(failStart + 1).filter((l) => /^✖ /.test(l)).slice(0, 10);
  return { ok: run.status === 0, totals, failing };
}

/**
 * Print a test result. With toStderrOnFail a failing result goes to stderr, which Kiro
 * shows to the agent as a failed hook; otherwise everything goes to stdout.
 */
function report(label, { ok, totals, failing }, toStderrOnFail) {
  const text = [`${label}: ${ok ? 'pass' : 'FAIL'}`, ...totals, ...(failing.length ? ['failing tests:', ...failing] : [])].join('\n');
  (ok || !toStderrOnFail ? process.stdout : process.stderr).write(`${text}\n`);
}

const mode = process.argv[2];

if (mode === 'start') {
  const status = execFileSync('git', ['status', '--short'], { encoding: 'utf8' }).trimEnd();
  console.log('git status --short:');
  console.log(status || '(clean)');
  const tasks = fs.existsSync(TASKS) ? fs.readFileSync(TASKS, 'utf8').split('\n') : [];
  const open = tasks.find((l) => /^\s*- \[ \]/.test(l));
  console.log(`first unticked task: ${open ? open.replace(/^\s*- \[ \]\s*/, '').replace(/\*\*/g, '') : '(none)'}`);
} else if (mode === 'write') {
  const paths = writtenPaths(readStdin());
  if (paths.length === 0 || paths.some(inSrcOrTest)) {
    const result = runTests(process.execPath, ['--test', '--test-reporter=spec']);
    report('node --test', result, true);
    process.exit(result.ok ? 0 : 1);
  }
} else if (mode === 'stop') {
  // Always exit 0 here: the totals are information, and a failing Stop hook must not loop the agent.
  report('npm test', runTests('npm', ['test', '--silent']), false);
} else {
  console.error('usage: node tools/kiro-hook.mjs start|write|stop');
  process.exit(2);
}
