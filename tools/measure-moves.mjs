/**
 * Measures contact detection on the demo clips: reads samples/demo-pose.json and
 * samples/demo-holds.json and prints, per clip, every move found and the frame times to check
 * by eye (open the clip, go to the time, look at the hand or foot and the hold).
 * Run with: node tools/measure-moves.mjs
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildMoves, moveWords, climbEnd } from '../src/lib/moves.js';
import { computeHesitation } from '../src/lib/hesitation.js';
import { computeBeta } from '../src/lib/beta.js';

const samples = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'samples');
const pose = JSON.parse(readFileSync(path.join(samples, 'demo-pose.json'), 'utf8'));
const demo = JSON.parse(readFileSync(path.join(samples, 'demo-holds.json'), 'utf8'));
const ASPECT = 1280 / 720;
// where the app says the ghost came off the wall (seconds after its start marker; "fell here, 0:21.2")
const GHOST_FELL = 21.2;
for (const [key, file, start] of [['main', 'climb-now.mp4', demo.mainStart], ['ghost', 'climb-before.mp4', demo.ghostStart]]) {
  const until = key === 'ghost' ? start + GHOST_FELL : undefined;
  const { moves, contacts } = buildMoves(pose[key], demo.holds, { aspect: ASPECT, from: start, until });
  console.log(`\n${file}: the climb ends at ${climbEnd(pose[key]).toFixed(2)} s by the torso height${until ? `, the ghost fell at ${until.toFixed(2)} s` : ''}`);
  const hes = computeHesitation(contacts);
  console.log(`\n${file}: ${pose[key].length} pose frames, start marker ${start} s, ${moves.length} moves, ${contacts.length} stays on holds`);
  for (const m of moves) {
    const c = contacts.find((x) => x.limb === m.limb && x.holdId === m.holdId && x.start === m.time);
    console.log(`  move ${String(m.id).padStart(2)}  ${moveWords({ limb: m.limb, holdNumber: m.holdId }).padEnd(24)} frame at ${m.time.toFixed(3)} s (${(m.time - start).toFixed(2)} s after the start), stays ${c ? (c.end - c.start).toFixed(2) : '-'} s`);
  }
  console.log(`  time on each hold: ${[...hes].sort((a, b) => a[0] - b[0]).map(([id, s]) => `hold ${id} ${s.toFixed(2)} s`).join(', ')}`);
}

// What the app lists: moves from the start marker on, with the two climbs put side by side.
const beta = computeBeta({ main: pose.main, ghost: pose.ghost }, demo.holds, { aspect: ASPECT, yourStart: demo.mainStart, ghostStart: demo.ghostStart, fell: true, ghostFell: GHOST_FELL });
console.log(`\nIn the app (moves from the start marker on): ${beta.yourMoves.length} moves on climb-now.mp4, ${beta.ghostMoves.length} on climb-before.mp4`);
for (const r of beta.rows) console.log(`  row ${r.id}  ${r.words.padEnd(24)} you ${r.yourTime.toFixed(2)} s, ghost ${r.ghostTime === null ? '-' : r.ghostTime.toFixed(2) + ' s'}, ${r.state}${r.gap === null ? '' : ` ${r.gap.toFixed(1)} s`}`);
