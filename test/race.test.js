import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeGap, heightAt, timeAtHeight, heightPath, detectStart } from '../src/lib/race.js';

// a climber who rises evenly from 0 to 1 in 10 s
const line = (seconds) => Array.from({ length: 11 }, (_, i) => ({ t: (i * seconds) / 10, height: i / 10 }));

test('computeGap: you ahead gives a positive gap', () => {
  // you take 10 s for the climb, the ghost takes 14 s: at 5 s you are at 0.5, the ghost got there at 7 s
  const r = computeGap(line(10), line(14), 5);
  assert.equal(r.leader, 'you');
  assert.ok(Math.abs(r.gap - 2) < 0.01, `gap ${r.gap}`);
});

test('computeGap: ghost ahead gives a negative gap', () => {
  const r = computeGap(line(14), line(10), 7);
  assert.equal(r.leader, 'ghost');
  assert.ok(Math.abs(r.gap + 2) < 0.01, `gap ${r.gap}`);
});

test('computeGap: within 0.15 s is level', () => {
  const r = computeGap(line(10), line(10.2), 5);
  assert.equal(r.leader, 'level');
  assert.ok(Math.abs(r.gap) < 0.15);
});

test('computeGap: a ghost that never got as high leaves you ahead', () => {
  const short = [{ t: 0, height: 0 }, { t: 4, height: 0.3 }];
  const r = computeGap(line(10), short, 6);
  assert.equal(r.leader, 'you');
  assert.equal(r.ghostNeverGotThere, true);
  assert.ok(r.gap > 0);
});

test('computeGap: empty paths do not throw', () => {
  const r = computeGap([], [], 3);
  assert.equal(r.yourHeight, 0);
});

test('heightAt and timeAtHeight interpolate', () => {
  assert.ok(Math.abs(heightAt(line(10), 2.5) - 0.25) < 1e-9);
  assert.equal(heightAt(line(10), -1), 0);
  assert.equal(heightAt(line(10), 99), 1);
  assert.ok(Math.abs(timeAtHeight(line(10), 0.55) - 5.5) < 1e-9);
  assert.equal(timeAtHeight(line(10), 1.5), null);
});

test('heightPath maps y to 0..1, clamps, fills gaps and drops times before the start', () => {
  const samples = [
    { t: -1, y: 0.5 }, { t: 0, y: 0.5 }, { t: 1, y: 0.3 }, { t: 2, y: null }, { t: 3, y: 0.1 }, { t: 4, y: 0.0 },
  ];
  const p = heightPath(samples, 0.5, 0.1, 0.01);
  assert.equal(p[0].t, 0);
  assert.equal(p[0].height, 0);
  assert.ok(Math.abs(p[1].height - 0.5) < 1e-9);
  assert.ok(Math.abs(p[2].height - 0.5) < 1e-9, 'a missing sample carries the last one');
  assert.equal(p[3].height, 1);
  assert.equal(p[4].height, 1, 'above the highest point is clamped to 1');
});

test('detectStart finds the first time the highest point leaves where it started', () => {
  const samples = [];
  for (let i = 0; i < 40; i++) samples.push({ t: i * 0.2, y: i * 0.2 < 3 ? 0.4 : 0.4 - (i * 0.2 - 3) * 0.05 });
  const start = detectStart(samples);
  assert.ok(start >= 2.8 && start <= 3.4, `start ${start}`);
});

test('detectStart gives 0 when nothing moves or there is too little data', () => {
  assert.equal(detectStart(Array.from({ length: 20 }, (_, i) => ({ t: i * 0.2, y: 0.4 }))), 0);
  assert.equal(detectStart([]), 0);
});

test('computeGap: the gap does not grow while you wait at the top', () => {
  // you reach the top at 10 s, the ghost at 14 s; at 12 s and at 30 s you are still 4 s ahead
  const mine = [...line(10), { t: 40, height: 1 }];
  assert.ok(Math.abs(computeGap(mine, line(14), 12).gap - 4) < 0.01);
  assert.ok(Math.abs(computeGap(mine, line(14), 30).gap - 4) < 0.01);
});
