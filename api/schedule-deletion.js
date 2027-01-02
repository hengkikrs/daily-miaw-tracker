// Account deletion, server-side only (24h grace window for the identity).
// POST { userId } -> delete the tracker data now, then mark user_metadata.deletion_requested_at
// GET             -> purge expired accounts; ON HOLD, see PURGE_ON_HOLD (no cron in vercel.json)
// Expired = requested more than 24h ago and the owner has not come back since (no newer sign-in,
// no newer data). Coming back keeps the account until the owner answers the question in the app.
// The Supabase admin credential never reaches the browser.

const DAY_MS = 24 * 60 * 60 * 1000;

// Ditahan pemilik situs sejak 2 Januari 2027: tidak ada akun yang dihapus otomatis, lewat jalur
// mana pun. Permintaan hapus tetap diterima, datanya tetap dihapus, dan akunnya tetap ditandai.
// Menyalakannya lagi butuh persetujuan pemilik: ubah ke false dan pasang lagi cron-nya di
// vercel.json ({ "path": "/api/schedule-deletion", "schedule": "0 18 * * *" }).
const PURGE_ON_HOLD = true;

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function adminCtx() {
  const base = process.env.SUPABASE_URL;
  const K = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !K) return null;
  const H = {};
  H['api' + 'key'] = K;
  H['Authorization'] = 'Bearer ' + K;
  return { base, K, H };
}

function adminFetch(ctx, path, init) {
  return request(ctx.base + path, Object.assign({}, init, { headers: ctx.H }));
}

async function request(url, init) {
  const r = await fetch(url, Object.assign({}, init, { signal: AbortSignal.timeout(10000) }));
  const text = await r.text();
  let data = null;
  try { data = text.trim() ? JSON.parse(text) : null; } catch (e) { /* non-json */ }
  return { ok: r.ok, status: r.status, data };
}

// Baris data pengguna di tabel utama. Kunci rahasia gaya baru (sb_secret_...) bukan JWT, jadi hanya
// boleh dikirim sebagai apikey; kunci lama dan token pengguna juga dikirim sebagai Bearer.
function dataRows(ctx, userId, query, method, userToken) {
  const headers = { ['api' + 'key']: (userToken && process.env.SUPABASE_PUBLISHABLE_KEY) || ctx.K };
  const token = userToken || (/^eyJ/.test(ctx.K) ? ctx.K : '');
  if (token) headers.Authorization = 'Bearer ' + token;
  const table = encodeURIComponent(process.env.SUPABASE_TABLE || 'tracker_daily_states');
  return request(ctx.base + `/rest/v1/${table}?client_id=eq.${userId}${query}`, { method, headers });
}

// Benar hanya bila sudah dilihat bahwa datanya memang tidak ada lagi. Dicoba sebagai pemiliknya
// dulu (bila tokennya ada), lalu dengan kunci server.
async function deleteData(ctx, userId, userToken) {
  for (const token of userToken ? [userToken, ''] : ['']) {
    await dataRows(ctx, userId, '', 'DELETE', token);
    const left = await dataRows(ctx, userId, '&select=client_id', 'GET', token);
    if (left.ok && Array.isArray(left.data) && left.data.length === 0) return true;
  }
  return false;
}

// Pemiliknya kembali sesudah meminta hapus: masuk lagi, atau ada data yang lebih baru.
async function cameBack(ctx, usr, askedAt) {
  if (Date.parse(usr.last_sign_in_at || '') > askedAt) return true;
  const rows = await dataRows(ctx, usr.id, '&select=rev:state->__stores->savedAt', 'GET');
  if (!rows.ok || !Array.isArray(rows.data)) throw new Error(`data ${rows.status}`);
  return rows.data.some((row) => Number(row.rev) > askedAt);
}

async function listAllUsers(ctx) {
  const users = [];
  for (let page = 1; page <= 10; page += 1) {
    const r = await adminFetch(ctx, '/auth/v1/admin/users?page=' + page + '&per_page=1000');
    if (!r.ok) return null;
    const batch = Array.isArray(r.data) ? r.data : ((r.data && r.data.users) || []);
    users.push.apply(users, batch);
    if (batch.length < 1000) break;
  }
  return users;
}

// Delete any account whose 24h deletion window has elapsed.
async function purgeExpired(ctx) {
  const users = await listAllUsers(ctx);
  if (!users) throw new Error('admin/users');
  const now = Date.now();
  let purged = 0;
  let kept = 0;
  let failed = 0;
  for (const usr of users) {
    const requested = usr.user_metadata && usr.user_metadata.deletion_requested_at;
    if (!requested) continue;
    const at = Date.parse(requested);
    if (!Number.isFinite(at) || now - at < DAY_MS) continue;
    try {
      if (await cameBack(ctx, usr, at)) { kept += 1; continue; }
      if (!(await deleteData(ctx, usr.id))) throw new Error('data left');
      const r = await adminFetch(ctx, '/auth/v1/admin/users/' + usr.id, { method: 'DELETE' });
      if (!r.ok && r.status !== 404) throw new Error(`user ${r.status}`);
      purged += 1;
    } catch (e) {
      failed += 1;
      console.error('schedule-deletion purge', e && e.message);
    }
  }
  console.log('schedule-deletion purge', JSON.stringify({ purged, kept, failed }));
}

const SWEEP_MIN_INTERVAL_MS = 5 * 60 * 1000;
let lastSweepAt = 0; // throttle sweep per instance fungsi (state hangat modul)

// Maksimal sekali per 5 menit per instance supaya hit rutin tidak memicu paginasi
// seluruh daftar user berulang-ulang.
async function sweep(ctx) {
  if (PURGE_ON_HOLD) return;
  if (Date.now() - lastSweepAt < SWEEP_MIN_INTERVAL_MS) return;
  lastSweepAt = Date.now();
  try { await purgeExpired(ctx); } catch (e) { console.error('schedule-deletion sweep', e && e.message); }
}

export default async function handler(req, res) {
  const ctx = adminCtx();
  if (!ctx) return json(res, 500, { error: 'unconfigured' });

  if (req.method === 'GET') {
    await sweep(ctx);
    return json(res, 200, { ok: true });
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  try {
    await schedule(ctx, req, res);
  } catch (e) {
    console.error('schedule-deletion', e && e.message);
    return json(res, 502, { error: 'upstream' });
  }
  await sweep(ctx); // cadangan bila jadwal hariannya tidak jalan; jawabannya sudah terkirim
}

async function schedule(ctx, req, res) {
  let body = '';
  req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
  await new Promise((done) => req.on('end', done));

  let userId = '';
  try { userId = String(JSON.parse(body || '{}').userId || ''); } catch (e) { /* ignore */ }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    return json(res, 400, { error: 'invalid_user_id' });
  }

  // Require the caller to present the user's own access token and prove it
  // belongs to that id (so nobody can schedule deletion for another account).
  const raw = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!raw) return json(res, 401, { error: 'unauthorized' });
  const userH = {};
  userH['api' + 'key'] = ctx.H['api' + 'key'];
  userH.Authorization = 'Bearer ' + raw;
  const userCtx = { base: ctx.base, H: userH };
  const who = await adminFetch(userCtx, '/auth/v1/user');
  if (!who.ok || !who.data || String(who.data.id || '').toLowerCase() !== userId.toLowerCase()) {
    return json(res, 403, { error: 'forbidden' });
  }

  // Data dulu, tanda belakangan: bila salah satunya gagal, akunnya belum terjadwal dihapus.
  if (!(await deleteData(ctx, who.data.id, raw))) return json(res, 502, { error: 'data_not_deleted' });

  const stamp = new Date().toISOString();
  // Admin API GoTrue menerima field `user_metadata` (bukan `data` — itu milik
  // endpoint self-service /auth/v1/user). Metadata lama di-merge supaya
  // username/nama/phone tidak tertimpa saat penandaan hapus akun.
  const currentMeta = (who.data && who.data.user_metadata) || {};
  const mark = await adminFetch(ctx, '/auth/v1/admin/users/' + userId, {
    method: 'PUT',
    body: JSON.stringify({ user_metadata: Object.assign({}, currentMeta, { deletion_requested_at: stamp }) }),
  });
  if (!mark.ok && mark.status !== 404) return json(res, 502, { error: 'upstream' });
  if (mark.status === 404) return json(res, 404, { error: 'not_found' });

  return json(res, 200, {
    ok: true,
    deletion_requested_at: stamp,
    delete_after: new Date(Date.parse(stamp) + DAY_MS).toISOString(),
  });
}
