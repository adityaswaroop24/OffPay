import { createServer } from 'node:http';
import { mkdir, open, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const dir = resolve(process.env.OFFPAY_DATA_DIR || '.offpay-data');
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8000);
const allowedOrigin = process.env.OFFPAY_WEB_ORIGIN || '';
const page = await readFile(new URL('./index.html', import.meta.url));
await mkdir(dir, { recursive: true, mode: 0o700 });
let queue = Promise.resolve();

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function collect(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= 8192) chunks.push(chunk);
  }
  if (size > 8192) throw new Error('Too large');
  const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid body');
  return data;
}

function save(kind, value) {
  const write = queue.then(async () => {
    const file = await open(join(dir, kind + '.jsonl'), 'a', 0o600);
    try {
      await file.writeFile(JSON.stringify({ ...value, createdAt: new Date().toISOString() }) + '\n');
      await file.sync();
    } finally {
      await file.close();
    }
  });
  queue = write.catch(() => {});
  return write;
}

const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.method === 'GET' && (path === '/' || path === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    return res.end(page);
  }
  const isStatus = path === '/api/status';
  const kind = path === '/api/waitlist' ? 'waitlist' : path === '/api/feedback' ? 'feedback' : null;
  if (!isStatus && !kind) return send(res, 404, { message: 'Not found' });

  const origin = req.headers.origin;
  if (origin) {
    const same = origin === 'http://' + req.headers.host || origin === 'https://' + req.headers.host;
    if (!same && origin !== allowedOrigin) return send(res, 403, { message: 'Origin not allowed' });
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
    return res.end();
  }
  if (isStatus && req.method === 'GET') return send(res, 200, { ready: true });
  if (!kind || req.method !== 'POST') return send(res, 405, { message: 'Method not allowed' });
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return send(res, 415, { message: 'Expected JSON' });
  }
  if (Number(req.headers['content-length']) > 8192) return send(res, 413, { message: 'Request too large' });
  let data;
  try {
    data = await collect(req);
  } catch {
    return send(res, 400, { message: 'Please check your submission and try again.' });
  }
  let value;
  if (kind === 'waitlist') {
    const email = typeof data.email === 'string' ? data.email.trim() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { message: 'Enter a valid email address.' });
    value = { email };
  } else {
    const answer = typeof data.answer === 'string' ? data.answer.trim() : '';
    if (answer.length < 5 || answer.length > 1000) return send(res, 400, { message: 'Write between 5 and 1,000 characters.' });
    value = { answer };
  }
  try {
    await save(kind, value);
    send(res, 201, { saved: true });
  } catch {
    console.error('OffPay submission could not be written.');
    send(res, 503, { message: 'Storage unavailable' });
  }
});
server.requestTimeout = 15000;
server.listen(port, host, () => console.log('OffPay preview: http://' + host + ':' + server.address().port));
