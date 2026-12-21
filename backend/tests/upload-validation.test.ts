import assert from 'node:assert/strict';
import { validateFileUpload } from '../middleware/validation.js';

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
