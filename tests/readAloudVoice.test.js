import test from 'node:test';
import assert from 'node:assert/strict';
import { pickWarmVoice } from '../src/domain/readAloudVoice.js';

test('pickWarmVoice: matches fil-PH, tl-PH, fil_PH, and bare fil/tl for Tagalog', () => {
  const english = { name: 'Samantha', lang: 'en-US', default: true };

  for (const lang of ['fil-PH', 'tl-PH', 'fil_PH', 'fil', 'tl']) {
    const fil = { name: 'Filipino Voice', lang };
    assert.equal(pickWarmVoice('tl', [english, fil]), fil);
  }

  // Does not falsely match unrelated language codes like "fi-FI" (Finnish)
  const finnish = { name: 'Finnish Voice', lang: 'fi-FI' };
  assert.equal(pickWarmVoice('tl', [finnish, english]), english);
});

test('pickWarmVoice: picks warm English voice for English stories', () => {
  const neutral = { name: 'Alex', lang: 'en-US', default: true };
  const warm = { name: 'Microsoft Aria Online', lang: 'en-US', default: false };
  assert.equal(pickWarmVoice('en', [neutral, warm]), warm);
});
