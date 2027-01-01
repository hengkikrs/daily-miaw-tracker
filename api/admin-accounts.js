// Daftar akun yang terdaftar, hanya untuk admin. Hanya membaca: tidak ada yang bisa diubah dari sini.
// GET ?check=1 -> 200 { admin, needGoogle } | 401 | 429 | 502; dipakai aplikasi untuk menampilkan menunya
// GET          -> 200 { accounts, more } | 401 belum login | 403 bukan admin | 429 | 502
// Admin adalah akun yang email terverifikasinya ada di ADMIN_EMAIL_HASHES dan sesinya dibuka lewat Google.
// Password saja tidak cukup, supaya password Miaw yang bocor tidak membuka data semua pengguna.
// Jangan menentukan admin dari user_metadata: isinya bisa diubah sendiri oleh pemilik akun.

import { createHash } from 'node:crypto';

// Repo ini publik, jadi yang ditulis sidik jari emailnya (SHA-256, huruf kecil), bukan emailnya.
// Membuatnya: printf '%s' 'nama@contoh.com' | sha256sum
const ADMIN_EMAIL_HASHES = [
  '66351bfa35e40369e65d049669a954e360d8bd173424175a371f1f66eeb9d61e',
];

const MINUTE = 60 * 1000;
const PER_PAGE = 1000;
const MAX_PAGES = 10;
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

// Ditanyakan ke Supabase setiap kali, jadi sesi yang sudah dicabut atau dipalsukan tidak lolos.
async function callerOf(req, base, key) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const r = await fetch(`${base}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (r.status === 429 || r.status >= 500) throw new Error(`auth ${r.status}`);
  const user = r.ok ? await r.json() : null;
  return user && user.id ? { user, google: openedWithGoogle(token) } : null;
}

// Cara sesi ini dibuka, dari klaim `amr`. Hanya dipanggil sesudah Supabase menerima tokennya, jadi isinya
// bisa dipercaya. Google satu-satunya login OAuth di aplikasi ini.
function openedWithGoogle(token) {
  try {
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    return Array.isArray(claims.amr) && claims.amr.some((a) => a && a.method === 'oauth');
  } catch (e) { return false; }
}

function adminEmail(user) {
  const email = String(user.email || '').trim().toLowerCase();
  return Boolean(email && user.email_confirmed_at) && ADMIN_EMAIL_HASHES.includes(createHash('sha256').update(email).digest('hex'));
}

// user_metadata diisi sendiri oleh pemilik akun: ambil teksnya saja dan batasi panjangnya.
function plain(value) {
  return typeof value === 'string' ? value.trim().slice(0, 120) : '';
}

// Hanya yang ditampilkan di panel. Nomor telepon, ID, dan isi tracker tidak ikut dikirim.
function rowOf(user) {
  const meta = user.user_metadata || {};
  const app = user.app_metadata || {};
  const via = Array.isArray(app.providers) ? app.providers : [app.provider];
  return {
    name: plain(meta.display_name) || plain(meta.full_name) || plain(meta.name),
    username: plain(meta.username),
    email: String(user.email || ''),
    via: via.filter((p) => typeof p === 'string' && p),
    joined: user.created_at || '',
    lastLogin: user.last_sign_in_at || '',
    verified: Boolean(user.email_confirmed_at),
    leaving: Boolean(meta.deletion_requested_at),
  };
}

async function listAccounts(base, key) {
  const users = new Map();
  let more = true;
  for (let page = 1; more && page <= MAX_PAGES; page += 1) {
    const r = await fetch(`${base}/auth/v1/admin/users?page=${page}&per_page=${PER_PAGE}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`admin/users ${r.status}`);
    const body = await r.json();
    const batch = Array.isArray(body) ? body : body.users;
    if (!Array.isArray(batch)) throw new Error('admin/users tanpa daftar');
    batch.forEach((u) => users.set(u.id, u));
    const total = Number(r.headers.get('x-total-count')) || 0;
    more = batch.length > 0 && (total ? users.size < total : batch.length >= PER_PAGE);
  }
  const accounts = [...users.values()].map(rowOf).sort((a, b) => String(b.joined).localeCompare(String(a.joined)));
  return { accounts, more };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'method_not_allowed' });

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'local';
  if (tooMany(ip, 30, MINUTE)) return json(res, 429, { error: 'too_many_requests' });

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return json(res, 500, { error: 'unconfigured' });

  try {
    const caller = await callerOf(req, base, key);
    if (!caller) return json(res, 401, { error: 'unauthorized' });
    const listed = adminEmail(caller.user);
    const admin = listed && caller.google;
    if (new URL(req.url, 'http://localhost').searchParams.get('check') === '1') return json(res, 200, { admin, needGoogle: listed && !admin });
    if (!admin) return json(res, 403, { error: 'forbidden' });
    return json(res, 200, await listAccounts(base, key));
  } catch (err) {
    console.error('admin-accounts', err && err.message);
    return json(res, 502, { error: 'upstream' });
  }
}
