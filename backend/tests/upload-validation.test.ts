import assert from 'node:assert/strict';
import { validateFileUpload } from '../middleware/validation.js';
import { isSupportedVoiceAudio } from '../utils/audioValidation.js';

type MiddlewareResult = {
  statusCode: number | null;
  body: unknown;
  nextCalled: boolean;
};

function runValidation(mimetype: string, size = 1024): MiddlewareResult {
  const result: MiddlewareResult = {
    statusCode: null,
    body: null,
    nextCalled: false,
  };

  const req = {
    file: { mimetype, size },
  } as any;

  const res = {
    status(code: number) {
      result.statusCode = code;
      return this;
    },
    json(body: unknown) {
      result.body = body;
      return this;
    },
  } as any;

  validateFileUpload(req, res, () => {
    result.nextCalled = true;
  });

  return result;
}

const supportedAudioTypes = [
  'audio/m4a',
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
  'audio/webm',
  'audio/mpeg',
  'audio/wav',
];

for (const mimeType of supportedAudioTypes) {
  const result = runValidation(mimeType);
  assert.equal(result.nextCalled, true, `Expected ${mimeType} to be accepted`);
  assert.equal(result.statusCode, null);
}

const unsupported = runValidation('application/x-msdownload');
assert.equal(unsupported.nextCalled, false);
assert.equal(unsupported.statusCode, 400);

const oversized = runValidation('audio/mp4', 10 * 1024 * 1024 + 1);
assert.equal(oversized.nextCalled, false);
assert.equal(oversized.statusCode, 400);

console.log('Voice upload validation tests passed.');

function makeM4aHeader(): Buffer {
  const buffer = Buffer.alloc(16);
  buffer.writeUInt32BE(16, 0);
  buffer.write('ftyp', 4, 'ascii');
  buffer.write('M4A ', 8, 'ascii');
  return buffer;
}

assert.equal(isSupportedVoiceAudio('audio/m4a', makeM4aHeader()), true);
assert.equal(isSupportedVoiceAudio('audio/mp4', makeM4aHeader()), true);
assert.equal(isSupportedVoiceAudio('audio/x-m4a', makeM4aHeader()), true);
assert.equal(isSupportedVoiceAudio('audio/mp4; codecs=mp4a.40.2', makeM4aHeader()), true);
const webmHeader = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x93, 0x42, 0x82, 0x88]);
assert.equal(isSupportedVoiceAudio('audio/webm', webmHeader), true);
assert.equal(isSupportedVoiceAudio('audio/webm;codecs=opus', webmHeader), true);
assert.equal(isSupportedVoiceAudio('image/png', makeM4aHeader()), false);
assert.equal(isSupportedVoiceAudio('audio/webm', makeM4aHeader()), false);
assert.equal(isSupportedVoiceAudio('audio/m4a', Buffer.from('not an audio file')), false);

console.log('Voice recording container signature tests passed.');
