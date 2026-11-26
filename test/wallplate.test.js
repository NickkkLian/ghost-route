/**
 * Tests for wallplate.js (compute static background from video frames)
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeWallPlate } from '../src/lib/wallplate.js';

test('median of 3 frames with moving object removes object', () => {
  const width = 4;
  const height = 3;
  
  // Frame 1: wall (100,100,100) with object at pixel 0 (50,50,50)
  const frame1 = new Uint8ClampedArray([
    50, 50, 50, 255,  100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,
    100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,
    100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,
  ]);
  
  // Frame 2: wall (100,100,100) with object at pixel 4 (50,50,50)
  const frame2 = new Uint8ClampedArray([
    100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,
    50, 50, 50, 255,  100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,
    100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,
  ]);
  
  // Frame 3: wall (100,100,100) with object at pixel 8 (50,50,50)
  const frame3 = new Uint8ClampedArray([
    100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,
    100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,
    50, 50, 50, 255,  100, 100, 100, 255,  100, 100, 100, 255,  100, 100, 100, 255,
  ]);
  
  const frames = [
    { data: frame1, width, height },
    { data: frame2, width, height },
    { data: frame3, width, height },
  ];
  
  const plate = computeWallPlate(frames);
  
  assert.equal(plate.width, width);
  assert.equal(plate.height, height);
  assert.equal(plate.data.length, width * height * 4);
  
  // Every pixel should be (100,100,100,255) since the median removes the moving object
  for (let i = 0; i < width * height; i++) {
    const offset = i * 4;
    assert.equal(plate.data[offset], 100, `Red channel at pixel ${i}`);
    assert.equal(plate.data[offset + 1], 100, `Green channel at pixel ${i}`);
    assert.equal(plate.data[offset + 2], 100, `Blue channel at pixel ${i}`);
    assert.equal(plate.data[offset + 3], 255, `Alpha channel at pixel ${i}`);
  }
});

test('median with even number of frames', () => {
  const width = 2;
  const height = 1;
  
  // Two frames with different values
  const frame1 = new Uint8ClampedArray([
    50, 60, 70, 255,  100, 110, 120, 255,
  ]);
  
  const frame2 = new Uint8ClampedArray([
    60, 70, 80, 255,  110, 120, 130, 255,
  ]);
  
  const frames = [
    { data: frame1, width, height },
    { data: frame2, width, height },
  ];
  
  const plate = computeWallPlate(frames);
  
  // With 2 frames, median should pick the average of the two middle values (or lower one)
  // For pixel 0: R median of [50,60] = 55, G median of [60,70] = 65, B median of [70,80] = 75
  assert.equal(plate.data[0], 55, 'Red channel at pixel 0');
  assert.equal(plate.data[1], 65, 'Green channel at pixel 0');
  assert.equal(plate.data[2], 75, 'Blue channel at pixel 0');
  assert.equal(plate.data[3], 255, 'Alpha channel at pixel 0');
});

test('single frame returns copy', () => {
  const width = 2;
  const height = 1;
  
  const frame = new Uint8ClampedArray([
    50, 60, 70, 255,  100, 110, 120, 255,
  ]);
  
  const frames = [{ data: frame, width, height }];
  
  const plate = computeWallPlate(frames);
  
  assert.equal(plate.width, width);
  assert.equal(plate.height, height);
  
  // Should be identical to input
  for (let i = 0; i < frame.length; i++) {
    assert.equal(plate.data[i], frame[i]);
  }
});

test('handles empty frames array', () => {
  assert.throws(() => {
    computeWallPlate([]);
  }, /at least one frame/i);
});

test('validates consistent dimensions', () => {
  const frame1 = {
    data: new Uint8ClampedArray([0, 0, 0, 255]),
    width: 1,
    height: 1,
  };
  
  const frame2 = {
    data: new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255]),
    width: 2,
    height: 1,
  };
  
  assert.throws(() => {
    computeWallPlate([frame1, frame2]);
  }, /dimensions must match/i);
});

test('quantile above 0.5 keeps the wall when the object stays on one pixel most of the time', async () => {
  const { computeWallPlate } = await import('../src/lib/wallplate.js');
  const px = (v) => [v, v, v, 255];
  // pixel 0 is dark (object) in 4 of 6 frames, bright wall (200) in 2
  const mk = (v) => ({ data: new Uint8ClampedArray([...px(v)]), width: 1, height: 1 });
  const frames = [mk(20), mk(20), mk(20), mk(20), mk(200), mk(200)];
  assert.equal(computeWallPlate(frames).data[0], 20);
  assert.equal(computeWallPlate(frames, 0.8).data[0], 200);
});

test('rgbaToRgb drops the alpha channel and keeps the size', async () => {
  const { rgbaToRgb } = await import('../src/lib/wallplate.js');
  const out = rgbaToRgb({ data: new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 255]), width: 2, height: 1 });
  assert.deepEqual(Array.from(out.data), [1, 2, 3, 4, 5, 6]);
  assert.equal(out.width, 2);
  assert.equal(out.height, 1);
});
