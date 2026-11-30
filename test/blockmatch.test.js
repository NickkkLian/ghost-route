import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { toGray, matchPatch, followPatch, offsetAt } from '../src/lib/blockmatch.js';

const SEED = 6206;
const W = 48;
const H = 40;

/** A wall texture: random grey values from a seeded generator. */
function texture(width, height, seed) {
  const out = new Uint8Array(width * height);
  let s = seed >>> 0 || 1;
  for (let i = 0; i < out.length; i++) {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    out[i] = s & 255;
  }
  return out;
}

/** Cut a width x height window out of a bigger image, its top-left corner at (ox, oy). */
function crop(big, bigW, ox, oy, width, height) {
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) out[y * width + x] = big[(y + oy) * bigW + x + ox];
  return out;
}

/** A clip whose camera moves: frame i shows the wall shifted by shifts[i] (wall content moves by +dx, +dy). */
function shiftedClip(shifts, seed, margin = 10) {
  const bigW = W + 2 * margin;
  const bigH = H + 2 * margin;
  const big = texture(bigW, bigH, seed);
  return shifts.map(([dx, dy]) => crop(big, bigW, margin - dx, margin - dy, W, H));
}

test('toGray: weighted grey from RGBA, one byte per pixel', () => {
  const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 200, 200, 200, 255]);
  const g = toGray({ data, width: 2, height: 2 });
  assert.ok(g instanceof Uint8Array);
  assert.deepEqual([...g], [76, 150, 29, 200]);
});

test('toGray: a wrong-sized buffer gives null', () => {
  assert.equal(toGray({ data: new Uint8ClampedArray(7), width: 2, height: 1 }), null);
  assert.equal(toGray(null), null);
});

test('R-P2-6.1 property: the output has one byte per pixel and each grey value lies between the smallest and largest of its R, G and B', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 12 }),
      fc.integer({ min: 1, max: 12 }),
      fc.integer({ min: 1, max: 1e6 }),
      (width, height, seed) => {
        const data = new Uint8ClampedArray(texture(width * 4, height, seed));
        const g = toGray({ data, width, height });
        if (!(g instanceof Uint8Array) || g.length !== width * height) return false;
        for (let i = 0; i < g.length; i++) {
          const rgb = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
          if (g[i] < Math.min(...rgb) || g[i] > Math.max(...rgb)) return false;
        }
        return true;
      },
    ),
    { numRuns: 150, seed: SEED },
  );
});

test('matchPatch: a patch moved by (3, -2) is found with score near 0', () => {
  const [a, b] = shiftedClip([[0, 0], [3, -2]], 11);
  const r = matchPatch(a, b, W, H, { x: 16, y: 14, size: 16 }, 6);
  assert.deepEqual({ dx: r.dx, dy: r.dy }, { dx: 3, dy: -2 });
  assert.ok(r.score < 0.5);
});

test('matchPatch: a flat wall gives no move (ties go to the smallest move)', () => {
  const flat = new Uint8Array(W * H).fill(90);
  assert.deepEqual(matchPatch(flat, flat, W, H, { x: 10, y: 10, size: 8 }, 4), { dx: 0, dy: 0, score: 0 });
});

test('matchPatch: a patch outside the frame or a bad size gives null', () => {
  const a = texture(W, H, 3);
  assert.equal(matchPatch(a, a, W, H, { x: W - 4, y: 0, size: 8 }, 2), null);
  assert.equal(matchPatch(a, a, W, H, { x: 0, y: 0, size: 0 }, 2), null);
  assert.equal(matchPatch(a, new Uint8Array(5), W, H, { x: 0, y: 0, size: 4 }, 2), null);
  assert.equal(matchPatch(a, a, W, H, { x: 0, y: 0, size: 4 }, -1), null);
});

test('R-P2-6.1 property: a patch shifted by (dx, dy) is found at (dx, dy)', () => {
  fc.assert(
    fc.property(fc.integer({ min: -5, max: 5 }), fc.integer({ min: -5, max: 5 }), fc.integer({ min: 1, max: 1e6 }), (dx, dy, seed) => {
      const [a, b] = shiftedClip([[0, 0], [dx, dy]], seed);
      const r = matchPatch(a, b, W, H, { x: 16, y: 12, size: 16 }, 6);
      return r.dx === dx && r.dy === dy && r.score === 0;
    }),
    { numRuns: 150, seed: SEED },
  );
});

test('R-P2-6.1 property: the match stays inside the search window and the frame', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: W - 8 }), fc.integer({ min: 0, max: H - 8 }), fc.integer({ min: 0, max: 8 }),
      fc.integer({ min: 1, max: 1e6 }), fc.integer({ min: 1, max: 1e6 }),
      (x, y, radius, s1, s2) => {
        const r = matchPatch(texture(W, H, s1), texture(W, H, s2), W, H, { x, y, size: 8 }, radius);
        return Math.abs(r.dx) <= radius && Math.abs(r.dy) <= radius &&
          x + r.dx >= 0 && y + r.dy >= 0 && x + r.dx + 8 <= W && y + r.dy + 8 <= H &&
          r.score >= 0 && r.score <= 255;
      },
    ),
    { numRuns: 150, seed: SEED },
  );
});

test('followPatch: follows a camera that pans a pixel a frame', () => {
  const shifts = [[0, 0], [1, 0], [2, 1], [3, 1], [3, 2], [2, 2]];
  const track = followPatch(shiftedClip(shifts, 5), W, H, { x: 16, y: 12, size: 16 }, { radius: 3, maxScore: 12 });
  assert.deepEqual(track.map((p) => [p.dx, p.dy]), shifts);
  assert.ok(track.every((p) => p.ok));
});

test('followPatch: a frame before the reference frame is followed backwards', () => {
  const shifts = [[-2, 0], [-1, 0], [0, 0], [1, 1]];
  const track = followPatch(shiftedClip(shifts, 8), W, H, { x: 16, y: 12, size: 16 }, { radius: 2, maxScore: 12, ref: 2 });
  assert.deepEqual(track.map((p) => [p.dx, p.dy]), [[-2, 0], [-1, 0], [0, 0], [1, 1]]);
});

test('followPatch: no frames, a bad reference or a bad patch gives an empty track', () => {
  assert.deepEqual(followPatch([], W, H, { x: 0, y: 0, size: 8 }), []);
  const frames = shiftedClip([[0, 0]], 2);
  assert.deepEqual(followPatch(frames, W, H, { x: 0, y: 0, size: 8 }, { ref: 3 }), []);
  assert.deepEqual(followPatch(frames, W, H, { x: W, y: 0, size: 8 }), []);
});

/** Paint a square of other values over the patch: a hand on the hold. */
function cover(frame, x, y, size, seed) {
  const out = frame.slice();
  const noise = texture(size, size, seed);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) out[(y + j) * W + x + i] = noise[j * size + i];
  return out;
}

test('R-P2-6.2: a covered hold keeps its last good place', () => {
  const frames = shiftedClip([[0, 0], [1, 0], [2, 0], [2, 0], [3, 0]], 9);
  frames[2] = cover(frames[2], 14, 10, 20, 77);
  const track = followPatch(frames, W, H, { x: 16, y: 12, size: 16 }, { radius: 3, maxScore: 12 });
  assert.deepEqual(track[2], { dx: 1, dy: 0, ok: false });
  assert.deepEqual(track.map((p) => p.dx), [0, 1, 1, 2, 3]);
});

test('R-P2-6.2 property: a hold never jumps more than the search radius from one frame to the next, and a poor match never moves it', () => {
  fc.assert(
    fc.property(
      fc.array(fc.tuple(fc.integer({ min: -1, max: 1 }), fc.integer({ min: -1, max: 1 }), fc.boolean()), { minLength: 2, maxLength: 12 }),
      fc.integer({ min: 1, max: 1e6 }),
      (steps, seed) => {
        const shifts = [];
        let x = 0;
        let y = 0;
        for (const [sx, sy] of steps) {
          x = Math.max(-6, Math.min(6, x + sx));
          y = Math.max(-6, Math.min(6, y + sy));
          shifts.push([x, y]);
        }
        const frames = shiftedClip(shifts, seed).map((f, i) => (i > 0 && steps[i][2] ? cover(f, 12, 8, 24, seed + i) : f));
        const track = followPatch(frames, W, H, { x: 16, y: 12, size: 16 }, { radius: 3, maxScore: 12 });
        for (let i = 1; i < track.length; i++) {
          const prev = track[i - 1];
          const now = track[i];
          if (Math.abs(now.dx - prev.dx) > 3 || Math.abs(now.dy - prev.dy) > 3) return false;
          if (!now.ok && (now.dx !== prev.dx || now.dy !== prev.dy)) return false;
          // an uncovered frame is matched exactly, so it lands where the camera put it
          if (!steps[i][2] && now.ok && (now.dx !== shifts[i][0] - shifts[0][0] || now.dy !== shifts[i][1] - shifts[0][1])) {
            // only allowed when the camera moved further than the window reaches from the last good place
            if (Math.abs(shifts[i][0] - shifts[0][0] - prev.dx) <= 3 && Math.abs(shifts[i][1] - shifts[0][1] - prev.dy) <= 3) return false;
          }
        }
        return track.length === frames.length;
      },
    ),
    { numRuns: 120, seed: SEED },
  );
});

test('R-P2-6.2 property: a still camera never moves a hold', () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 8 }), fc.integer({ min: 1, max: 1e6 }), (n, seed) => {
      const frames = shiftedClip(Array.from({ length: n }, () => [0, 0]), seed);
      return followPatch(frames, W, H, { x: 10, y: 10, size: 12 }, { radius: 3, maxScore: 12 }).every((p) => p.dx === 0 && p.dy === 0 && p.ok);
    }),
    { numRuns: 100, seed: SEED },
  );
});

test('offsetAt: takes the reading at or just before the time', () => {
  const track = [{ dx: 0, dy: 0 }, { dx: 2, dy: 1 }, { dx: 4, dy: 3 }];
  const times = [0, 0.2, 0.4];
  assert.deepEqual(offsetAt(track, times, 0.25), { dx: 2, dy: 1 });
  assert.deepEqual(offsetAt(track, times, 0.4), { dx: 4, dy: 3 });
  assert.deepEqual(offsetAt(track, times, 9), { dx: 4, dy: 3 });
  assert.deepEqual(offsetAt(track, times, -1), { dx: 0, dy: 0 });
});

test('offsetAt: no track, mismatched lengths or a bad time give no move', () => {
  assert.deepEqual(offsetAt([], [], 1), { dx: 0, dy: 0 });
  assert.deepEqual(offsetAt([{ dx: 1, dy: 1 }], [0, 1], 1), { dx: 0, dy: 0 });
  assert.deepEqual(offsetAt([{ dx: 1, dy: 1 }], [0], NaN), { dx: 0, dy: 0 });
});

test('R-P2-6.3 property: the move at any time is one of the readings, so a still track keeps every hold where it was tapped', () => {
  fc.assert(
    fc.property(
      fc.array(fc.tuple(fc.integer({ min: -9, max: 9 }), fc.integer({ min: -9, max: 9 })), { minLength: 1, maxLength: 20 }),
      fc.double({ min: -5, max: 30, noNaN: true }),
      (pairs, t) => {
        const track = pairs.map(([dx, dy]) => ({ dx, dy }));
        const times = track.map((_, i) => i * 0.2);
        const o = offsetAt(track, times, t);
        const still = offsetAt(track.map(() => ({ dx: 0, dy: 0 })), times, t);
        return track.some((p) => p.dx === o.dx && p.dy === o.dy) && still.dx === 0 && still.dy === 0;
      },
    ),
    { numRuns: 150, seed: SEED },
  );
});
