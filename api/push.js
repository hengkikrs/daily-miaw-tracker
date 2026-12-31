// Pengingat kebiasaan: jembatan antara aplikasi dan Worker pengingat (cloudflare/pengingat-worker.js).
// GET                      -> { key } kunci publik untuk mendaftarkan notifikasi di browser
// POST { action: 'check' } -> centang dari tombol notifikasi; tanpa login, buktinya token bertanda tangan
// POST { action: 'sync' | 'test' | 'off' } -> perlu login; id pengguna diambil dari token, bukan dari isi permintaan

const WORKER = 'https://miaw-pengingat.cuanchill.workers.dev';
const MAX_BODY = 120000;

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY) throw new Error('too_large');
  }
  return JSON.parse(body || '{}');
}

async function userIdOf(req) {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!base || !key || !token) return '';
  const r = await fetch(base + '/auth/v1/user', {
    headers: { apikey: key, Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) return '';
  return String((await r.json()).id || '');
}

async function ask(req, body) {
  const r = await fetch(WORKER, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + String(req.headers['x-vercel-oidc-token'] || '') },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  return { status: r.status, data: await r.json() };
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const out = await ask(req, { action: 'key' });
      return json(res, out.data.key ? 200 : 502, out.data.key ? { key: out.data.key } : { error: 'upstream' });
    }
    if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

    let body;
    try { body = await readBody(req); } catch (e) { return json(res, 400, { error: 'bad_request' }); }

    if (body.action === 'check') {
      const out = await ask(req, { action: 'check', token: String(body.token || '') });
      return json(res, out.status, out.data);
    }
    if (!['sync', 'test', 'off'].includes(body.action)) return json(res, 400, { error: 'bad_request' });

    const user = await userIdOf(req);
    if (!user) return json(res, 401, { error: 'unauthorized' });
    const out = await ask(req, Object.assign({}, body, { user }));
    // 401 dari Worker berarti masalah di antara server, bukan sesi pengguna yang habis
    return json(res, out.status === 401 ? 502 : out.status, out.data);
  } catch (e) {
    console.error('push', String(e && e.message));
    return json(res, 502, { error: 'upstream' });
  }
}
