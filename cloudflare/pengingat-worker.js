// Worker pengingat kebiasaan: tiap menit mencari kebiasaan yang jamnya tiba, lalu
// mengirim notifikasi (Web Push) ke HP penggunanya. Centang dari tombol "Selesai" di
// notifikasi dititipkan di sini sampai aplikasi mengambilnya; data utama tidak pernah ditulis dari sini.
// Permintaan hanya diterima dari function Vercel proyek ini (api/push.js), buktinya token OIDC.
// Bentuk tabel: pengingat-schema.sql. Penjelasan alur: docs/modules/reminders.md.

const TEAM = 'hengkikrs-projects';
const PROJECT = 'tracker-daily';
const ISSUERS = [`https://oidc.vercel.com/${TEAM}`, 'https://oidc.vercel.com'];
const SITE = 'https://daily-miaw-tracker.my.id';

const CATEGORIES = ['daily', 'weekly', 'specificWeekly', 'monthly'];
const MINUTE = 60000;
const HOUR = 60 * MINUTE;
// Paket gratis: 10 ms CPU per jalan, jadi yang dikerjakan tiap menit dibatasi; sisanya menit berikutnya.
const SEND_LIMIT = 10;
const USERS_PER_RUN = 10;
const LATE_LIMIT = 3 * HOUR; // pengingat yang terlambat lebih dari ini tidak berguna lagi
const MAX_TRIES = 4;
const MAX_DEVICES = 6;
const MAX_SPENT = 24 * 3600; // lama mengerjakan paling panjang, dalam detik
// Zona tanpa jam musim panas (jam dari UTC). Dihitung langsung karena membuat Intl.DateTimeFormat
// saat Worker baru bangun bisa menghabiskan seluruh jatah CPU.
const FIXED_ZONES = new Map([
  ['Asia/Jakarta', 7], ['Asia/Pontianak', 7], ['Asia/Makassar', 8], ['Asia/Jayapura', 9],
  ['Asia/Singapore', 8], ['Asia/Kuala_Lumpur', 8], ['Asia/Bangkok', 7], ['Asia/Tokyo', 9], ['Asia/Riyadh', 3], ['UTC', 0],
]);
// Alamat push berasal dari browser pengguna, jadi hanya layanan push resmi yang boleh dihubungi.
const PUSH_HOSTS = /^(fcm\.googleapis\.com|(.+\.)?push\.services\.mozilla\.com|(.+\.)?push\.apple\.com|(.+\.)?notify\.windows\.com)$/;

const keyCache = new Map(); // issuer -> { at, keys }
const clocks = new Map();   // zona waktu -> Intl.DateTimeFormat
const passes = new Map();   // alamat layanan push -> { exp, value }
const text = new TextEncoder();

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

function b64(part) {
  const bin = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function b64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function join(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  parts.forEach((p) => { out.set(p, at); at += p.length; });
  return out;
}

/* ================= Bukti permintaan dari server kita (sama dengan miawai-worker.js) ================= */
async function publicKey(issuer, kid) {
  let hit = keyCache.get(issuer);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (age > HOUR || (age > MINUTE && !hit.keys.some((k) => k.kid === kid))) {
    const res = await fetch(`${issuer}/.well-known/jwks`);
    if (!res.ok) throw new Error('jwks');
    hit = { at: Date.now(), keys: (await res.json()).keys || [] };
    keyCache.set(issuer, hit);
  }
  return hit.keys.find((k) => k.kid === kid);
}

async function fromOurServer(req) {
  try {
    const parts = String(req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').split('.');
    if (parts.length !== 3) return false;
    const read = (part) => JSON.parse(new TextDecoder().decode(b64(part)));
    const head = read(parts[0]);
    const claims = read(parts[1]);
    const now = Date.now() / 1000;
    if (head.alg !== 'RS256' || !ISSUERS.includes(claims.iss)) return false;
    if (!String(claims.sub).startsWith(`owner:${TEAM}:project:${PROJECT}:environment:`)) return false;
    if (!(claims.exp > now) || (claims.nbf && claims.nbf > now + 60)) return false;
    const jwk = await publicKey(claims.iss, head.kid);
    if (!jwk) return false;
    const algo = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, algo, false, ['verify']);
    return await crypto.subtle.verify(algo, key, b64(parts[2]), text.encode(`${parts[0]}.${parts[1]}`));
  } catch (e) {
    return false;
  }
}

/* ================= Memeriksa kiriman aplikasi ================= */
function cleanSpent(seconds) {
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= MAX_SPENT ? seconds : undefined;
}

function cleanHabit(h) {
  if (!h || typeof h !== 'object' || !CATEGORIES.includes(h.cat)) return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h.time)) return null;
  const id = String(h.id || '').slice(0, 60);
  const name = String(h.name || '').trim().slice(0, 80);
  if (!id || !name) return null;
  return { id, name, cat: h.cat, time: h.time, day: Number.isInteger(h.day) ? h.day : 1, done: /^[01]{1,31}$/.test(h.done) ? h.done : '', avg: cleanSpent(h.avg) };
}

function cleanPlan(plan) {
  const out = {};
  Object.keys(plan && typeof plan === 'object' ? plan : {}).filter((k) => /^\d{4}-(0[1-9]|1[0-2])$/.test(k)).sort().slice(-3).forEach((k) => {
    if (Array.isArray(plan[k])) out[k] = plan[k].slice(0, 100).map(cleanHabit).filter(Boolean);
  });
  return out;
}

function cleanDevice(d) {
  if (!d || typeof d !== 'object') return null;
  try {
    const url = new URL(String(d.endpoint));
    if (url.protocol !== 'https:' || url.port || !PUSH_HOSTS.test(url.hostname) || url.href.length > 1000) return null;
    if (b64(d.p256dh).length !== 65 || b64(d.auth).length !== 16) return null;
    return { endpoint: url.href, p256dh: d.p256dh, auth: d.auth };
  } catch (e) {
    return null;
  }
}

function clockFor(tz) {
  let clock = clocks.get(tz);
  if (!clock) {
    clock = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    clocks.set(tz, clock);
  }
  return clock;
}

function cleanZone(tz) {
  const name = String(tz);
  if (FIXED_ZONES.has(name)) return name;
  try { clockFor(name); return name; } catch (e) { return 'Asia/Jakarta'; }
}

/* ================= Kapan pengingat berikutnya ================= */
const two = (n) => String(n).padStart(2, '0');

// Selisih jam setempat dari UTC pada saat itu, dalam milidetik.
function shiftAt(tz, ms) {
  if (FIXED_ZONES.has(tz)) return FIXED_ZONES.get(tz) * HOUR;
  const p = {};
  clockFor(tz).formatToParts(ms).forEach((x) => { p[x.type] = Number(x.value); });
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(ms / MINUTE) * MINUTE;
}

function localAt(tz, ms) {
  const t = new Date(ms + shiftAt(tz, ms));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), min: t.getUTCMinutes() };
}

function localToUtc(tz, y, m, d, time) {
  const [h, min] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, h, min);
  return wall - shiftAt(tz, wall - shiftAt(tz, wall));
}

// Bulan yang belum diisi memakai daftar bulan terakhir, supaya pengingat tidak berhenti tiap tanggal 1.
function habitsOf(plan, y, m) {
  const key = `${y}-${two(m)}`;
  if (plan[key]) return { list: plan[key], fresh: true };
  const older = Object.keys(plan).filter((k) => k < key).sort().pop();
  return { list: older ? plan[older] : [], fresh: false };
}

// Kotak centang untuk tanggal ini bila pengingatnya memang hari ini; -1 bila bukan.
function slotOn(habit, y, m, d) {
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (habit.cat === 'daily') return d - 1;
  if (habit.cat === 'monthly') return d === Math.min(Math.max(habit.day, 1), last) ? 0 : -1;
  // Minggu dihitung per 7 tanggal seperti di tabel. Minggu terakhir yang terpotong diingatkan di hari penutupnya.
  const week = Math.floor((d - 1) / 7);
  const start = week * 7 + 1;
  const end = Math.min(start + 6, last);
  const first = new Date(Date.UTC(y, m - 1, start)).getUTCDay();
  return d === Math.min(start + ((habit.day - first + 7) % 7), end) ? week : -1;
}

function dueOn(plan, y, m, d) {
  const { list, fresh } = habitsOf(plan, y, m);
  return list.filter((h) => {
    const slot = slotOn(h, y, m, d);
    return slot >= 0 && !(fresh && h.done[slot] === '1');
  });
}

// Pengingat pertama setelah `after`: { at, day, habits } atau null.
function nextDue(plan, tz, after) {
  const now = localAt(tz, after);
  const clock = `${two(now.h)}:${two(now.min)}`;
  for (let i = 0; i < 64; i += 1) {
    const date = new Date(Date.UTC(now.y, now.m - 1, now.d + i));
    const [y, m, d] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
    const due = dueOn(plan, y, m, d).filter((h) => i > 0 || h.time > clock);
    if (due.length) {
      const time = due.map((h) => h.time).sort()[0];
      return { at: localToUtc(tz, y, m, d, time), day: `${y}-${two(m)}-${two(d)}`, habits: due.filter((h) => h.time === time) };
    }
  }
  return null;
}

function readPlan(row) {
  try { return JSON.parse(row.plan); } catch (e) { return {}; }
}

/* ================= Tanda pengenal centang (tanpa login) ================= */
async function checkKey(env) {
  const seed = await crypto.subtle.digest('SHA-256', text.encode(`centang:${JSON.parse(env.VAPID_PRIVATE).d}`));
  return crypto.subtle.importKey('raw', seed, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function makeToken(key, data) {
  const body = b64url(text.encode(JSON.stringify(data)));
  return `${body}.${b64url(await crypto.subtle.sign('HMAC', key, text.encode(body)))}`;
}

async function readToken(env, token) {
  try {
    const [body, sign] = String(token).split('.');
    if (!(await crypto.subtle.verify('HMAC', await checkKey(env), b64(sign), text.encode(body)))) return null;
    return JSON.parse(new TextDecoder().decode(b64(body)));
  } catch (e) {
    return null;
  }
}

/* ================= Mengirim Web Push (RFC 8291 + 8292) ================= */
function vapidPublic(env) {
  const jwk = JSON.parse(env.VAPID_PRIVATE);
  return b64url(join(Uint8Array.of(4), b64(jwk.x), b64(jwk.y)));
}

async function vapidPass(env, origin) {
  const now = Math.floor(Date.now() / 1000);
  const hit = passes.get(origin);
  if (hit && hit.exp - now > 3600) return hit.value;
  const { kty, crv, x, y, d } = JSON.parse(env.VAPID_PRIVATE);
  const algo = { name: 'ECDSA', namedCurve: 'P-256' };
  const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, algo, false, ['sign']);
  const exp = now + 12 * 3600;
  const part = (o) => b64url(text.encode(JSON.stringify(o)));
  const body = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: origin, exp, sub: SITE })}`;
  const sign = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text.encode(body));
  const value = `vapid t=${body}.${b64url(sign)}, k=${vapidPublic(env)}`;
  passes.set(origin, { exp, value });
  return value;
}

async function stretch(salt, secret, info, size) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, size * 8));
}

async function seal(device, body) {
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const theirs = b64(device.p256dh);
  const pair = await crypto.subtle.generateKey(curve, true, ['deriveBits']);
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, curve, false, []) }, pair.privateKey, 256);
  const secret = await stretch(b64(device.auth), shared, join(text.encode('WebPush: info\0'), theirs, ours), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', await stretch(salt, secret, text.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await stretch(salt, secret, text.encode('Content-Encoding: nonce\0'), 12);
  const closed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(text.encode(body), Uint8Array.of(2)));
  return join(salt, Uint8Array.of(0, 0, 16, 0, ours.length), ours, new Uint8Array(closed));
}

// Kode balasan layanan push; 0 bila tidak tersambung.
async function push(env, device, body) {
  try {
    const res = await fetch(device.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidPass(env, new URL(device.endpoint).origin),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(6 * 3600),
        Urgency: 'high', // tanpa ini HP yang sedang tidur baru menerimanya saat layar dinyalakan
      },
      body: await seal(device, body),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) console.warn('push', res.status, (await res.text()).slice(0, 200));
    else if (res.body) await res.body.cancel();
    return res.status;
  } catch (e) {
    console.warn('push', String(e && e.message));
    return 0;
  }
}

/* ================= Tiap menit ================= */
async function queueDue(env, now) {
  const due = 'SELECT id FROM users WHERE next_at <= ?1 ORDER BY next_at LIMIT ?2';
  const [users, devices] = await env.DB.batch([
    env.DB.prepare(`SELECT * FROM users WHERE id IN (${due})`).bind(now, USERS_PER_RUN),
    env.DB.prepare(`SELECT user, endpoint FROM devices WHERE user IN (${due})`).bind(now, USERS_PER_RUN),
  ]);
  if (!users.results.length) return;
  const key = await checkKey(env);
  const rows = [];
  const next = [];
  for (const user of users.results) {
    const targets = devices.results.filter((d) => d.user === user.id);
    const plan = readPlan(user);
    let turn = targets.length ? nextDue(plan, user.tz, Math.max(user.next_at - 1, now - LATE_LIMIT)) : null;
    while (turn && turn.at <= now) {
      for (const h of turn.habits) {
        const token = await makeToken(key, { u: user.id, h: h.id, n: h.name, c: h.cat, d: turn.day });
        const body = JSON.stringify({ k: 'habit', id: h.id, name: h.name, cat: h.cat, time: h.time, day: turn.day, lang: user.lang, avg: h.avg, token });
        targets.forEach((d) => rows.push([d.endpoint, `${h.id}|${turn.day}`, user.id, body, turn.at]));
      }
      turn = nextDue(plan, user.tz, turn.at);
    }
    next.push([user.id, turn ? turn.at : null, user.next_at]);
  }
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO outbox (endpoint, tag, user, body, at)
      SELECT value->>0, value->>1, value->>2, value->>3, value->>4 FROM json_each(?1)`).bind(JSON.stringify(rows)),
    // next_at yang sudah berubah berarti jadwalnya baru saja diganti aplikasi: biarkan
    env.DB.prepare(`UPDATE users SET next_at = (SELECT value->>1 FROM json_each(?1) WHERE value->>0 = users.id)
      WHERE EXISTS (SELECT 1 FROM json_each(?1) WHERE value->>0 = users.id AND value->>2 = users.next_at)`).bind(JSON.stringify(next)),
  ]);
}

async function sendQueue(env, now) {
  // Baris diambil dulu (hold) sebelum dikirim, supaya tidak dikirim ganda bila ada dua jalan bersamaan.
  const hold = now + 2 * MINUTE;
  const [taken] = await env.DB.batch([
    env.DB.prepare(`UPDATE outbox SET hold = ?1, tries = tries + 1
      WHERE rowid IN (SELECT rowid FROM outbox WHERE hold <= ?2 AND at > ?3 AND tries < ?4 ORDER BY tries, at LIMIT ?5)
      RETURNING endpoint, tag, body, tries,
        (SELECT p256dh FROM devices WHERE devices.endpoint = outbox.endpoint) AS p256dh,
        (SELECT auth FROM devices WHERE devices.endpoint = outbox.endpoint) AS auth`)
      .bind(hold, now, now - LATE_LIMIT, MAX_TRIES, SEND_LIMIT),
  ]);
  if (!taken.results.length) return;
  const done = [];
  const gone = new Set();
  await Promise.all(taken.results.map(async (row) => {
    const status = row.p256dh ? await push(env, row, row.body) : 410;
    if (status === 404 || status === 410) gone.add(row.endpoint);
    // 0, 429, dan 5xx dicoba lagi pada menit berikutnya; selain itu percuma diulang
    if (status !== 0 && status !== 429 && status < 500) done.push([row.endpoint, row.tag]);
  }));
  await env.DB.batch([
    env.DB.prepare('DELETE FROM outbox WHERE EXISTS (SELECT 1 FROM json_each(?1) WHERE value->>0 = endpoint AND value->>1 = tag)').bind(JSON.stringify(done)),
    env.DB.prepare('DELETE FROM outbox WHERE endpoint IN (SELECT value FROM json_each(?1))').bind(JSON.stringify([...gone])),
    env.DB.prepare('DELETE FROM devices WHERE endpoint IN (SELECT value FROM json_each(?1))').bind(JSON.stringify([...gone])),
  ]);
}

async function tidy(env, now) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM outbox WHERE at <= ?1 OR tries >= ?2').bind(now - LATE_LIMIT, MAX_TRIES),
    env.DB.prepare('DELETE FROM users WHERE updated < ?1 AND NOT EXISTS (SELECT 1 FROM devices WHERE devices.user = users.id)').bind(now - 60 * 24 * HOUR),
  ]);
}

/* ================= Permintaan aplikasi ================= */
async function doSync(env, user, body, now) {
  const device = cleanDevice(body.device);
  if (body.device && !device) return json(400, { error: 'bad_device' });
  const ack = (Array.isArray(body.ack) ? body.ack : []).slice(0, 500).map((a) => `${a && a.habit}|${a && a.day}`);
  const jobs = [];
  if (device) {
    jobs.push(env.DB.prepare(`INSERT INTO devices (endpoint, user, p256dh, auth, seen) VALUES (?1, ?2, ?3, ?4, ?5)
      ON CONFLICT(endpoint) DO UPDATE SET user = ?2, p256dh = ?3, auth = ?4, seen = ?5`).bind(device.endpoint, user, device.p256dh, device.auth, now));
    jobs.push(env.DB.prepare('DELETE FROM devices WHERE user = ?1 AND endpoint NOT IN (SELECT endpoint FROM devices WHERE user = ?1 ORDER BY seen DESC LIMIT ?2)').bind(user, MAX_DEVICES));
  }
  if (ack.length) jobs.push(env.DB.prepare("DELETE FROM checks WHERE user = ?1 AND habit || '|' || day IN (SELECT value FROM json_each(?2))").bind(user, JSON.stringify(ack)));
  const read = await env.DB.batch([
    ...jobs,
    env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(user),
    env.DB.prepare('SELECT COUNT(*) AS n FROM devices WHERE user = ?1').bind(user),
    env.DB.prepare('SELECT habit, day, name, cat, secs FROM checks WHERE user = ?1 ORDER BY day LIMIT 300').bind(user),
  ]);
  const old = read[jobs.length].results[0];
  const devices = read[jobs.length + 1].results[0].n;
  const checks = read[jobs.length + 2].results;

  if (body.plan || (device && old)) {
    const plan = body.plan ? cleanPlan(body.plan) : readPlan(old);
    const tz = body.tz ? cleanZone(body.tz) : (old ? old.tz : 'Asia/Jakarta');
    const lang = body.lang === 'en' ? 'en' : 'id';
    // Giliran yang sudah tiba tetapi belum sempat dikirim tidak boleh terlewat karena jadwal baru.
    const from = old && old.next_at && old.next_at <= now ? old.next_at - 1 : now;
    const turn = devices ? nextDue(plan, tz, from) : null;
    await env.DB.prepare(`INSERT INTO users (id, tz, lang, plan, next_at, updated) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
      ON CONFLICT(id) DO UPDATE SET tz = ?2, lang = ?3, plan = ?4, next_at = ?5, updated = ?6`)
      .bind(user, tz, lang, JSON.stringify(plan), turn ? turn.at : null, now).run();
  }
  return json(200, { ok: true, devices, checks });
}

async function doOff(env, user, body) {
  if (body.all) {
    await env.DB.batch(['users WHERE id', 'devices WHERE user', 'outbox WHERE user', 'checks WHERE user']
      .map((part) => env.DB.prepare(`DELETE FROM ${part} = ?1`).bind(user)));
    return json(200, { ok: true, devices: 0 });
  }
  const endpoint = String(body.endpoint || '');
  const read = await env.DB.batch([
    env.DB.prepare('DELETE FROM outbox WHERE user = ?1 AND endpoint = ?2').bind(user, endpoint),
    env.DB.prepare('DELETE FROM devices WHERE user = ?1 AND endpoint = ?2').bind(user, endpoint),
    env.DB.prepare('UPDATE users SET next_at = NULL WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM devices WHERE user = ?1)').bind(user),
    env.DB.prepare('SELECT COUNT(*) AS n FROM devices WHERE user = ?1').bind(user),
  ]);
  return json(200, { ok: true, devices: read[3].results[0].n });
}

async function doTest(env, user, body) {
  const device = await env.DB.prepare('SELECT * FROM devices WHERE user = ?1 AND endpoint = ?2').bind(user, String(body.endpoint || '')).first();
  if (!device) return json(404, { error: 'no_device' });
  const status = await push(env, device, JSON.stringify({ k: 'test', lang: body.lang === 'en' ? 'en' : 'id' }));
  return status >= 200 && status < 300 ? json(200, { ok: true }) : json(502, { error: 'push_failed', status });
}

async function doCheck(env, body, now) {
  const data = await readToken(env, body.token);
  if (!data) return json(400, { error: 'bad_token' });
  // sw.js menempelkan lama mengerjakan (detik) di belakang token: "<isi>.<tanda>.<detik>"
  const secs = cleanSpent(Number(String(body.token).split('.')[2])) || null;
  await env.DB.prepare(`INSERT OR IGNORE INTO checks (user, habit, day, name, cat, at, secs)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE EXISTS (SELECT 1 FROM users WHERE id = ?1)`).bind(data.u, data.h, data.d, data.n, data.c, now, secs).run();
  return json(200, { ok: true });
}

export default {
  async fetch(req, env) {
    if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
    if (!(await fromOurServer(req))) return json(401, { error: 'unauthorized' });
    let body;
    try { body = await req.json(); } catch (e) { return json(400, { error: 'bad_json' }); }
    const now = Date.now();
    if (body.action === 'key') return json(200, { key: vapidPublic(env) });
    if (body.action === 'check') return doCheck(env, body, now);
    const user = String(body.user || '');
    if (!user) return json(400, { error: 'bad_request' });
    if (body.action === 'sync') return doSync(env, user, body, now);
    if (body.action === 'test') return doTest(env, user, body);
    if (body.action === 'off') return doOff(env, user, body);
    return json(400, { error: 'bad_request' });
  },

  async scheduled(event, env) {
    const now = Date.now();
    await queueDue(env, now);
    await sendQueue(env, now);
    if (new Date(now).getUTCMinutes() === 17) await tidy(env, now);
  },
};
