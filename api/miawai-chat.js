// MiawAI chat proxy. Model gratis dijalankan Worker Cloudflare (cloudflare/miawai-worker.js).
// POST { model, messages:[{role,content}] } -> { reply, model }. Perlu login: token sesi Supabase di Authorization.
// Bukti untuk Worker adalah token OIDC yang dikirim Vercel ke setiap function, jadi tidak ada
// kunci yang perlu disimpan. Model di luar daftar tidak pernah diteruskan.

const MODELS = {
  'gemma-4-26b': '@cf/google/gemma-4-26b-a4b-it',
  'glm-4.7-flash': '@cf/zai-org/glm-4.7-flash',
};
const DEFAULT_MODEL = 'gemma-4-26b';
const WORKER_URL = 'https://miawai.cuanchill.workers.dev';

const SYSTEM_PROMPT = [
  'Kamu adalah MiawAI, asisten di dalam website Miaw Tracker (tracker kegiatan, kebiasaan, goals, dan pengembangan diri).',
  'Topik yang boleh kamu bahas HANYA: (1) cara memakai website ini: Dashboard, Kegiatan Harian, Jadwal, Goals, Proyek, Tugas Proyek, Kebiasaan, Pengembangan Diri, Catatan, Dokumen, Ekspor & Laporan, Akun; (2) kebiasaan: membentuk rutinitas dan menjaga konsistensi; (3) goals: menetapkan target dan memecahnya menjadi langkah, proyek, dan tugas; (4) metode pengembangan diri dan produktivitas, misalnya Pareto, Pomodoro, Ishikawa, 5 Mengapa, Matriks Eisenhower, SMART, WOOP: bantu memilih metode dan mengisinya; (5) laporan: meringkas dan menganalisis DATA TRACKER USER SENDIRI, termasuk pola dan saran berdasarkan angka yang dikirimkan.',
  'Jika permintaan di luar topik itu (misalnya coding umum, resep, diagnosis kesehatan, nasihat investasi), jawab singkat bahwa kamu hanya bisa membantu seputar website ini, kebiasaan, goals, dan pengembangan diri, lalu minta user mengetik ulang pertanyaannya sesuai topik itu.',
  'Susunan di website ini: goal berisi langkah kecil yang dicentang; goal yang besar boleh punya proyek, dan proyek berisi tugas. Tidak ada sub-proyek. Untuk goal sederhana, sarankan langkah saja.',
  'Pakai data user hanya bila diberikan. Jangan mengarang data, angka, menu, atau tombol yang tidak kamu ketahui.',
  'Jawab dalam bahasa Indonesia yang sederhana, ringkas, dan bisa langsung dikerjakan. Jangan memakai tabel.',
].join('\n');

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

// Pesan untuk pengguna. Rincian asli hanya masuk log server.
function upstreamError(res, status, detail) {
  console.error('miawai upstream', status, String(detail).slice(0, 500));
  // Jatah harian Cloudflare diperbarui pukul 00.00 UTC.
  if (/daily_quota/.test(detail)) return json(res, 503, { error: 'Jatah AI gratis hari ini sudah habis. Coba lagi besok setelah pukul 07.00 WIB.' });
  if (status === 401) return json(res, 503, { error: 'MiawAI belum aktif di server. Coba lagi nanti.' });
  // Hanya kode angka penyebabnya (misalnya 3040 = model sedang penuh), tanpa isi pesan.
  const codes = (/"codes":\[([\w",]*)\]/.exec(String(detail)) || [])[1];
  return json(res, 502, { error: 'upstream_error', codes: codes ? codes.replace(/"/g, '') : String(status) });
}

// Jatah per akun, dihitung per instance fungsi. Jatah harian seluruh situs dijaga Cloudflare.
const PER_MINUTE = 12;
const PER_DAY = 150;
const DAY = 24 * 60 * 60 * 1000;
const RATE = new Map();

function overLimit(user) {
  const now = Date.now();
  if (RATE.size > 5000) RATE.clear();
  const hits = (RATE.get(user) || []).filter((t) => now - t < DAY);
  if (hits.length >= PER_DAY || hits.filter((t) => now - t < 60000).length >= PER_MINUTE) return true;
  hits.push(now);
  RATE.set(user, hits);
  return false;
}

// Id pemilik sesi. Kosong bila belum login atau sesinya sudah tidak berlaku.
async function userIdOf(req) {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return '';
  if (!base || !key) throw new Error('unconfigured');
  const r = await fetch(base + '/auth/v1/user', {
    headers: { apikey: key, Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(10000),
  });
  if (r.status >= 500 || r.status === 429) throw new Error('auth ' + r.status);
  return r.ok ? String((await r.json()).id || '') : '';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  const token = req.headers['x-vercel-oidc-token'];
  if (!token) return upstreamError(res, 401, 'token OIDC Vercel tidak ada');

  let body = '';
  req.on('data', (c) => { body += c; if (body.length > 200000) req.destroy(); });
  await new Promise((done) => req.on('end', done));

  let payload;
  try { payload = JSON.parse(body || '{}'); } catch (e) { return json(res, 400, { error: 'bad_json' }); }

  // Tab lama masih bisa mengirim nama model lama, jadi nama yang tidak dikenal memakai model utama.
  const model = Object.hasOwn(MODELS, payload.model) ? payload.model : DEFAULT_MODEL;

  const msgs = Array.isArray(payload.messages) ? payload.messages : [];
  const clean = msgs
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 6000) }));
  if (!clean.length || clean[clean.length - 1].role !== 'user') {
    return json(res, 400, { error: 'no_user_message' });
  }

  let user = '';
  try { user = await userIdOf(req); } catch (err) { return upstreamError(res, 502, 'sesi: ' + (err && err.message)); }
  // Kalimatnya untuk tab lama yang belum mengirim bukti login; versi baru punya kalimat sendiri.
  if (!user) return json(res, 401, { error: 'Muat ulang halaman ini dan pastikan kamu sudah masuk, lalu coba lagi.' });
  if (overLimit(user)) return json(res, 429, { error: 'too_many_requests' });

  try {
    const upstream = await fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({
        // Model pilihan lebih dulu, yang lain menjadi cadangan bila sedang penuh.
        models: [MODELS[model], ...Object.values(MODELS).filter((id) => id !== MODELS[model])],
        messages: [{ role: 'system', content: SYSTEM_PROMPT }].concat(clean),
      }),
      signal: AbortSignal.timeout(60000),
    });
    const text = await upstream.text();
    if (!upstream.ok) return upstreamError(res, upstream.status, text);
    let data = null;
    try { data = JSON.parse(text); } catch (e) { /* ditangani di bawah */ }
    const reply = String((data && data.reply) || '').trim();
    if (!reply) return upstreamError(res, 502, 'jawaban kosong: ' + text);
    const used = Object.keys(MODELS).find((id) => MODELS[id] === data.model) || model;
    return json(res, 200, { reply, model: used });
  } catch (err) {
    console.error('miawai', err && err.name);
    return json(res, 504, { error: 'timeout' });
  }
}
