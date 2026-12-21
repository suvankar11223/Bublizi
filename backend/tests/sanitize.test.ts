import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { sanitizeRequest } from '../middleware/sanitizeRequest.js';

const app = express();
app.set('query parser', 'extended');
app.use(express.json(), sanitizeRequest);
app.all('/echo', (req, res) => { res.json({ body: req.body, query: req.query }); });
const server = app.listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/echo`;
try {
  const plain = await fetch(`${url}?limit=5`);
  assert.equal(plain.status, 200, 'ordinary requests must work under Express 5');
  assert.deepEqual(((await plain.json()) as any).query, { limit: '5' });
  const attack = await fetch(`${url}?email[$ne]=x`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: { $gt: '' }, name: 'Asha' }),
  });
  assert.deepEqual(await attack.json(), { body: { email: { _gt: '' }, name: 'Asha' }, query: { email: { _ne: 'x' } } });
} finally {
  server.close();
}
console.log('Request sanitizing tests passed.');
