import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_AUDIO_UPLOAD_BYTES, checkAudioUpload } from '../src/domain/story.js';

test('checkAudioUpload: accepts common audio files and fills in a missing type', () => {
  assert.deepEqual(checkAudioUpload({ name: 'jeep.m4a', type: 'audio/x-m4a', size: 1000 }), {
    ok: true,
    error: '',
    type: 'audio/x-m4a',
  });
  // Some browsers leave the type empty for .m4a; it then comes from the file name.
  assert.equal(checkAudioUpload({ name: 'Lola Kwento.M4A', type: '', size: 1000 }).type, 'audio/mp4');
  assert.equal(checkAudioUpload({ name: 'story.mp3', type: '', size: 1 }).type, 'audio/mpeg');
  // Others give .m4a a generic or video type; a known audio extension wins.
  assert.deepEqual(checkAudioUpload({ name: 'jeep.m4a', type: 'application/octet-stream', size: 1 }), {
    ok: true,
    error: '',
    type: 'audio/mp4',
  });
  assert.equal(checkAudioUpload({ name: 'jeep.m4a', type: 'video/mp4', size: 1 }).type, 'audio/mp4');
  // A supported audio type without an extension is fine; formats speech-to-text cannot read are not.
  assert.equal(checkAudioUpload({ name: 'voice-memo', type: 'audio/mpeg', size: 1 }).ok, true);
  assert.equal(checkAudioUpload({ name: 'memo.aac', type: 'audio/aac', size: 1 }).ok, false);
  for (const name of ['a.wav', 'a.ogg', 'a.webm', 'a.flac']) {
    assert.equal(checkAudioUpload({ name, type: '', size: 1 }).ok, true, name);
  }
});

test('checkAudioUpload: refuses other files, empty files and files over 25 MB', () => {
  assert.match(checkAudioUpload({ name: 'photo.jpg', type: 'image/jpeg', size: 10 }).error, /audio file/);
  assert.match(checkAudioUpload({ name: 'notes.txt', type: '', size: 10 }).error, /audio file/);
  assert.match(checkAudioUpload({ name: 'a.mp3', type: 'audio/mpeg', size: 0 }).error, /empty/);
  assert.equal(MAX_AUDIO_UPLOAD_BYTES, 25 * 1024 * 1024);
  assert.match(checkAudioUpload({ name: 'a.mp3', type: 'audio/mpeg', size: MAX_AUDIO_UPLOAD_BYTES + 1 }).error, /25 MB/);
  assert.equal(checkAudioUpload(null).ok, false);
});
