import test from 'node:test';
import assert from 'node:assert/strict';

import { chooseProfile } from '../src/domain/profileChoice.js';

const members = [{ id: 'a' }, { id: 'b' }];

test('chooseProfile: the saved profile is used without asking', () => {
  assert.deepEqual(chooseProfile({ members, savedProfileId: 'b', remembered: true }), { profile: members[1], needsPick: false });
});

test('chooseProfile: a remembered sign-in with no saved profile asks which one', () => {
  assert.deepEqual(chooseProfile({ members, savedProfileId: null, remembered: true }), { profile: null, needsPick: true });
  assert.deepEqual(chooseProfile({ members, savedProfileId: 'gone', remembered: true }), { profile: null, needsPick: true });
});

test('chooseProfile: without a remembered sign-in the first profile is used', () => {
  assert.deepEqual(chooseProfile({ members, savedProfileId: null, remembered: false }), { profile: members[0], needsPick: false });
});

test('chooseProfile: no profiles means nothing to pick', () => {
  assert.deepEqual(chooseProfile({ members: [], savedProfileId: null, remembered: true }), { profile: null, needsPick: false });
  assert.deepEqual(chooseProfile(), { profile: null, needsPick: false });
});
