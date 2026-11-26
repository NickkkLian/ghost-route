import { test } from 'node:test';
import assert from 'node:assert/strict';

// hud.js reads CSS tokens only when drawing; its pure helpers can be tested here.
const { formatClock, chipText } = await import('../src/ui/hud.js');

test('formatClock gives m:ss.t and does not lose a tenth to rounding error', () => {
  assert.equal(formatClock(0), '0:00.0');
  assert.equal(formatClock(3.4), '0:03.4');
  assert.equal(formatClock(22.4), '0:22.4');
  assert.equal(formatClock(75.96), '1:15.9');
  assert.equal(formatClock(-1), '0:00.0');
});

test('chipText words for each state', () => {
  assert.equal(chipText('you', 0.84, 0), '0.8 s ahead');
  assert.equal(chipText('ghost', -1.26, 0), '1.3 s behind');
  assert.equal(chipText('level', 0.05, 0), 'Level');
  assert.equal(chipText('fell', 0, 29.5), 'Ghost fell at 0:29.5');
});
