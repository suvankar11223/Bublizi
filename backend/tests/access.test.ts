import assert from 'node:assert/strict';
import { isAllowedOrigin } from '../config/origins.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

process.env.NODE_ENV = 'production';
process.env.CORS_ORIGIN = 'https://app.example.com, https://www.example.com/';
process.env.RENDER_EXTERNAL_URL = 'https://api.example.com';
assert.equal(isAllowedOrigin(undefined), true);
assert.equal(isAllowedOrigin('https://app.example.com'), true);
assert.equal(isAllowedOrigin('https://www.example.com'), true);
assert.equal(isAllowedOrigin('https://api.example.com'), true, 'the call page connects back to its own server');
assert.equal(isAllowedOrigin('https://evil.example'), false);
assert.equal(isAllowedOrigin('https://app.example.com.evil.example'), false);

function status(userId?: string): number {
  let code = 200;
  const res: any = { status(value: number) { code = value; return this; }, json() { return this; } };
  let passed = false;
  requireAdmin({ userId } as any, res, () => { passed = true; });
  assert.equal(passed, code === 200);
  return code;
}

delete process.env.ADMIN_USER_IDS;
assert.equal(status('user1'), 403, 'nobody is an admin by default');
assert.equal(status(undefined), 403);
process.env.ADMIN_USER_IDS = 'admin1, admin2';
assert.equal(status('admin2'), 200);
assert.equal(status('user1'), 403);
console.log('Origin and admin access tests passed.');
