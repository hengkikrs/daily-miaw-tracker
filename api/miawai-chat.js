// MiawAI chat proxy lewat Vercel AI Gateway (jatah gratis bulanan, tanpa kartu yang ditagih).
// POST { model, messages:[{role,content}] } -> { reply, model }.
// Autentikasi memakai token OIDC yang dikirim Vercel ke setiap function, jadi tidak ada kunci
// yang perlu disimpan. AI_GATEWAY_API_KEY hanya dipakai bila diisi (misalnya di luar Vercel).

// Hanya model yang termasuk paket gratis: https://vercel.com/ai-gateway/models?freeTier=true
const MODELS = {
  'gemma-4-26b': 'google/gemma-4-26b-a4b-it',
  'glm-4.7-flash': 'zai/glm-4.7-flash',
  'qwen3.7-flash': 'alibaba/qwen3.7-flash',
};
const DEFAULT_MODEL = 'gemma-4-26b';
const BASE = 'https://ai-gateway.vercel.sh/v1';

const SYSTEM_PROMPT = [
  'Kamu adalah MiawAI, asisten di dalam website Miaw Tracker (tracker kegiatan, kebiasaan, goals, dan pengembangan diri).',
  'Topik yang boleh kamu bahas HANYA: (1) cara memakai website ini: Dashboard, Kegiatan Harian, Jadwal, Goals, Proyek, Tugas Proyek, Kebiasaan, Pengembangan Diri, Catatan, Dokumen, Ekspor & Laporan, Akun; (2) kebiasaan: membentuk rutinitas dan menjaga konsistensi; (3) goals: menetapkan target dan memecahnya menjadi langkah, proyek, dan tugas; (4) metode pengembangan diri dan produktivitas, misalnya Pareto, Pomodoro, Ishikawa, 5 Mengapa, Matriks Eisenhower, SMART, WOOP: bantu memilih metode dan mengisinya; (5) laporan: meringkas dan menganalisis DATA TRACKER USER SENDIRI, termasuk pola dan saran berdasarkan angka yang dikirimkan.',
  'Jika permintaan di luar topik itu (misalnya coding umum, resep, diagnosis kesehatan, nasihat investasi), jawab singkat bahwa kamu hanya bisa membantu seputar website ini, kebiasaan, goals, dan pengembangan diri, lalu minta user mengetik ulang pertanyaannya sesuai topik itu.',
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
  if (status === 429) return json(res, 429, { error: 'too_many_requests' });
  if (status === 402) return json(res, 503, { error: 'Jatah AI gratis bulan ini sudah habis. MiawAI aktif lagi setelah jatahnya diperbarui.' });
  if (status === 401 || status === 403) {
    // Kode penyebab saja (misalnya customer_verification_required), supaya pemilik tahu apa yang diatur.
    const code = (/"type"\s*:\s*"(\w{1,60})"/.exec(String(detail)) || [])[1] || (status === 401 ? 'no_token' : 'forbidden');
    return json(res, 503, { error: 'MiawAI belum aktif di server. Pemilik website perlu memeriksa pengaturan AI Gateway di Vercel.', code });
  }
  return json(res, 502, { error: 'upstream_error' });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  const key = process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
  if (!key) return upstreamError(res, 401, 'token AI Gateway tidak ada');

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

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'local';
  const now = Date.now();
  globalThis.__miawRate = globalThis.__miawRate || new Map();
  const hits = (globalThis.__miawRate.get(ip) || []).filter((t) => now - t < 60000);
  if (hits.length >= 12) return json(res, 429, { error: 'too_many_requests' });
  hits.push(now);
  globalThis.__miawRate.set(ip, hits);

  try {
    const upstream = await fetch(BASE + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model: MODELS[model],
        messages: [{ role: 'system', content: SYSTEM_PROMPT }].concat(clean),
        temperature: 0.6,
        max_tokens: 1200,
        reasoning: { enabled: false },
        providerOptions: {
          gateway: {
            // Model gratis kadang penuh: dua model lain menjadi cadangan.
            models: Object.keys(MODELS).filter((id) => id !== model).map((id) => MODELS[id]),
            // Isi chat memuat data pribadi, jadi hanya penyedia yang tidak melatih model dengannya.
            disallowPromptTraining: true,
          },
        },
      }),
      signal: AbortSignal.timeout(60000),
    });
    const text = await upstream.text();
    if (!upstream.ok) return upstreamError(res, upstream.status, text);
    let data = null;
    try { data = JSON.parse(text); } catch (e) { /* ditangani di bawah */ }
    const message = data && data.choices && data.choices[0] && data.choices[0].message;
    const reply = String((message && message.content) || '').trim();
    if (!reply) return upstreamError(res, 502, 'jawaban kosong: ' + text);
    const used = Object.keys(MODELS).find((id) => MODELS[id] === data.model) || model;
    return json(res, 200, { reply, model: used });
  } catch (err) {
    console.error('miawai', err && err.name);
    return json(res, 504, { error: 'timeout' });
  }
}
