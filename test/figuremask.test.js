import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureMask } from '../src/lib/figuremask.js';

test('figureMask: identical frame and plate give zero mask', () => {
  const width = 4;
  const height = 4;
  
  // Create identical frame and plate
  const data = new Uint8ClampedArray(width * height * 3);
  for (let i = 0; i < data.length; i++) {
    data[i] = 128; // grey
  }
  
  const frame = { data: new Uint8ClampedArray(data), width, height };
  const plate = { data: new Uint8ClampedArray(data), width, height };
  
  const mask = figureMask(frame, plate);
  
  // All pixels should have zero alpha (no difference)
  assert.equal(mask.length, width * height);
  for (let i = 0; i < mask.length; i++) {
    assert.equal(mask[i], 0, `Pixel ${i} should be 0`);
  }
});

test('figureMask: changed pixel gives mask at that pixel', () => {
  const width = 7;
  const height = 7;
  
  // Create plate (all grey)
  const plateData = new Uint8ClampedArray(width * height * 3);
  for (let i = 0; i < plateData.length; i++) {
    plateData[i] = 100;
  }
  
  // Create frame (mostly same, but a 3x3 region in center different)
  const frameData = new Uint8ClampedArray(plateData);
  // Change a 3x3 block around center
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = 3 + dx;
      const y = 3 + dy;
      const idx = y * width + x;
      frameData[idx * 3] = 200;     // R
      frameData[idx * 3 + 1] = 200; // G
      frameData[idx * 3 + 2] = 200; // B
    }
  }
  
  const frame = { data: frameData, width, height };
  const plate = { data: plateData, width, height };
  
  const mask = figureMask(frame, plate);
  
  assert.equal(mask.length, width * height);
  
  // Center pixel should have high alpha (difference of 100)
  // d = max(|200-100|, |200-100|, |200-100|) = 100
  // alpha = clamp((100 - 40) / 40, 0, 1) * 255 = clamp(1.5, 0, 1) * 255 = 255
  const centerIdx = 3 * width + 3;
  assert.ok(mask[centerIdx] > 200, `Center pixel should have high alpha, got ${mask[centerIdx]}`);
  
  // Corners should definitely be 0
  assert.equal(mask[0], 0, 'Top-left corner should be 0');
  assert.equal(mask[width - 1], 0, 'Top-right corner should be 0');
  assert.equal(mask[width * height - 1], 0, 'Bottom-right corner should be 0');
  assert.equal(mask[width * (height - 1)], 0, 'Bottom-left corner should be 0');
});

test('figureMask: small difference below threshold gives zero', () => {
  const width = 3;
  const height = 3;
  
  const plateData = new Uint8ClampedArray(width * height * 3);
  for (let i = 0; i < plateData.length; i++) {
    plateData[i] = 100;
  }
  
  const frameData = new Uint8ClampedArray(plateData);
  // Small change (below threshold of 40)
  frameData[0] = 120; // diff = 20
  
  const frame = { data: frameData, width, height };
  const plate = { data: plateData, width, height };
  
  const mask = figureMask(frame, plate);
  
  // All should be zero since difference is below threshold
  for (let i = 0; i < mask.length; i++) {
    assert.equal(mask[i], 0, `Pixel ${i} should be 0`);
  }
});

test('figureMask: morphology removes isolated pixels', () => {
  const width = 5;
  const height = 5;
  
  const plateData = new Uint8ClampedArray(width * height * 3);
  for (let i = 0; i < plateData.length; i++) {
    plateData[i] = 100;
  }
  
  const frameData = new Uint8ClampedArray(plateData);
  // Single isolated pixel with large difference
  const isolatedIdx = 1; // top row, second pixel
  frameData[isolatedIdx * 3] = 255;
  frameData[isolatedIdx * 3 + 1] = 255;
  frameData[isolatedIdx * 3 + 2] = 255;
  
  const frame = { data: frameData, width, height };
  const plate = { data: plateData, width, height };
  
  const mask = figureMask(frame, plate);
  
  // The isolated pixel should be removed by morphology
  // (needs 3 of 8 neighbors, but it only has at most 2 edge neighbors with no diff)
  assert.equal(mask[isolatedIdx], 0, 'Isolated pixel should be removed by morphology');
});

test('figureMask: connected region survives morphology', () => {
  const width = 5;
  const height = 5;
  
  const plateData = new Uint8ClampedArray(width * height * 3);
  for (let i = 0; i < plateData.length; i++) {
    plateData[i] = 50;
  }
  
  const frameData = new Uint8ClampedArray(plateData);
  // Create a 3x3 square of changed pixels in the center
  for (let y = 1; y <= 3; y++) {
    for (let x = 1; x <= 3; x++) {
      const idx = y * width + x;
      frameData[idx * 3] = 200;
      frameData[idx * 3 + 1] = 200;
      frameData[idx * 3 + 2] = 200;
    }
  }
  
  const frame = { data: frameData, width, height };
  const plate = { data: plateData, width, height };
  
  const mask = figureMask(frame, plate);
  
  // The center pixel should definitely survive (has 8 neighbors all different)
  const centerIdx = 2 * width + 2;
  assert.ok(mask[centerIdx] > 200, `Center of connected region should have high alpha, got ${mask[centerIdx]}`);
});

test('figureMask: handles edge case of 1x1 image', () => {
  const frame = { data: new Uint8ClampedArray([255, 255, 255]), width: 1, height: 1 };
  const plate = { data: new Uint8ClampedArray([100, 100, 100]), width: 1, height: 1 };
  
  const mask = figureMask(frame, plate);
  
  assert.equal(mask.length, 1);
  // Single pixel has no neighbors, so it will be removed by morphology
  assert.equal(mask[0], 0);
});
