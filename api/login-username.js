// Username: login dengannya, dan memeriksa apakah sudah dipakai. Sepenuhnya di server.
// POST { username, password }    -> 200 sesi Supabase | 401 { error: 'invalid_login' } | 429 | 502
// POST { username, check: true } -> 200 { available } | 429 | 502; nama milik akun yang login tidak dihitung
// Email akun hanya sampai ke browser sebagai bagian dari sesi, yaitu setelah password-nya benar.
// Username yang tidak ada dan password yang salah dijawab sama persis.

const MINUTE = 60 * 1000;
const SAME_NAME_MAX = 5; // username tidak unik di Supabase, jadi beberapa akun bisa memakai nama yang sama
const RATE = new Map();

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

// Batas per instance fungsi; Supabase punya batasnya sendiri di belakang ini.
function tooMany(key, max, span) {
  const now = Date.now();
  if (RATE.size > 5000) RATE.clear();
  const hits = (RATE.get(key) || []).filter((t) => now - t < span);
  if (hits.length >= max) return true;
  hits.push(now);
  RATE.set(key, hits);
  return false;
}

async function readJson(req) {
  let body = '';
  req.on('data', (c) => { body += c; if (body.length > 5000) req.destroy(); });
  await new Promise((done) => { req.on('end', done); req.on('close', done); });
  try { return JSON.parse(body || '{}') || {}; } catch (e) { return {}; }
}

// Akun paling lama lebih dulu, supaya akun baru bernama sama tidak bisa menggeser pemilik lamanya.
async function ownersOf(username, base, key) {
  const found = [];
  for (let page = 1; page <= 10; page += 1) {
    const r = await fetch(`${base}/auth/v1/admin/users?page=${page}&per_page=1000`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`admin/users ${r.status}`);
    const body = await r.json();
    const users = Array.isArray(body) ? body : (body.users || []);
    found.push(...users.filter((u) => u.email
      && String((u.user_metadata && u.user_metadata.username) || '').toLowerCase() === username));
    if (users.length < 1000) break;
  }
  return found.sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
}

async function callerId(req, base, key) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return '';
  const r = await fetch(`${base}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  return r.ok ? String((await r.json()).id || '') : '';
}

// Pendaftaran yang tidak pernah diselesaikan (email belum terbukti) tidak menahan nama.
async function checkName(req, res, username, base, key) {
  const me = await callerId(req, base, key);
  const owners = await ownersOf(username, base, key);
  return json(res, 200, { available: !owners.some((u) => u.id !== me && (u.email_confirmed_at || u.confirmed_at)) });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  const payload = await readJson(req);
  const username = String(payload.username || '').trim().toLowerCase();
  const password = typeof payload.password === 'string' ? payload.password : '';
  const check = payload.check === true;
  const named = /^[a-z0-9._-]{1,30}$/.test(username);
  if (check && !named) return json(res, 400, { error: 'invalid_username' });
  if (!check && (!named || !password || password.length > 200)) return json(res, 401, { error: 'invalid_login' });

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'local';
  if (tooMany(`ip:${ip}`, 20, MINUTE) || (!check && tooMany(`user:${username}`, 20, 10 * MINUTE))) {
    return json(res, 429, { error: 'too_many_requests' });
  }

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return json(res, 500, { error: 'unconfigured' });

  try {
    if (check) return await checkName(req, res, username, base, key);
    const owners = await ownersOf(username, base, key);
    for (const { email } of owners.slice(0, SAME_NAME_MAX)) {
      const r = await fetch(`${base}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
        signal: AbortSignal.timeout(8000),
      });
      if (r.ok) return json(res, 200, await r.json());
      if (r.status === 429) return json(res, 429, { error: 'too_many_requests' });
      if (r.status >= 500) throw new Error(`token ${r.status}`);
    }
    return json(res, 401, { error: 'invalid_login' });
  } catch (err) {
    console.error('login-username', err && err.message);
    return json(res, 502, { error: 'upstream' });
  }
}
