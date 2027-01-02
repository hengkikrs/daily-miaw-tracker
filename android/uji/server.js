// Server untuk menguji aplikasi Android di emulator: menyajikan public/ dengan akun dan data karangan.
// Versi debug aplikasinya membuka http://10.0.2.2:4001/, yaitu komputer yang menjalankan emulator.
// Jalankan: node android/uji/server.js   (dipakai oleh jalankan.py)
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');

const AKAR = path.join(__dirname, '..', '..', 'public');
const ALAMAT = 'http://10.0.2.2:4001';
const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.woff2': 'font/woff2' };
const baris = {}; // tabel tracker_daily_states
const catatan = []; // pesan galat dari halaman

const MASUK = `<script>
window.onerror = (pesan, berkas, nomor) => fetch('/uji/galat', { method: 'POST', body: pesan + ' ' + berkas + ':' + nomor });
localStorage.setItem('miaw-tracker.auth-session.v1', JSON.stringify({ access_token: 'uji', refresh_token: 'uji', expires_at: Math.floor(Date.now() / 1000) + 360000,
  user: { id: 'akun-uji', email: 'uji@contoh.test', user_metadata: { username: 'uji' } } }));
</script>`;
// Dua kebiasaan: yang pertama sudah punya dua catatan waktu, yang kedua belum pernah.
const ISI = `<script>
setTimeout(() => {
  const hari = new Date();
  const bulan = ensureMonth(hari.getFullYear(), hari.getMonth());
  const jam = new URLSearchParams(location.search).get('jam');
  if (jam) {
    const [a, b] = jam.split(',');
    bulan.categories.daily = [createHabit('Olahraga', 'daily', hari.getFullYear(), hari.getMonth(), 10, { time: a }), createHabit('Membaca buku', 'daily', hari.getFullYear(), hari.getMonth(), 10, { time: b })];
    const sebelum = new Date(hari.getFullYear(), hari.getMonth(), 0);
    const contoh = createHabit('Olahraga', 'daily', sebelum.getFullYear(), sebelum.getMonth(), 10, {});
    contoh.slots[0] = true; contoh.slots[1] = true; contoh.spent = { 1: 600, 2: 750 };
    ensureMonth(sebelum.getFullYear(), sebelum.getMonth()).categories.daily.push(contoh);
    state.onboardingDone = true;
    saveState();
    localStorage.setItem(scopedKey(NATIVE_ASKED_KEY), '1');
    MiawAndroid.pasang(authSession.user.id, JSON.stringify(remindPlan().plan));
    fetch('/uji/siap', { method: 'POST', body: JSON.stringify(remindPlan().plan) });
  }
  if (new URLSearchParams(location.search).get('buka')) dashGoTo(new URLSearchParams(location.search).get('buka'));
}, 2500);
</script>`;

function kirim(jawab, kode, isi, jenis = 'application/json') {
  jawab.writeHead(kode, { 'Content-Type': jenis, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' });
  jawab.end(isi === undefined ? '' : typeof isi === 'string' || Buffer.isBuffer(isi) ? isi : JSON.stringify(isi));
}

// Aturan PostgREST yang dipakai 13-remote-sync.js.
function tabel(minta, alamat, badan, jawab) {
  const id = (alamat.searchParams.get('client_id') || '').replace('eq.', '');
  const revisi = (b) => ((b && b.state.__stores) || {}).savedAt || null;
  const balik = /return=representation/.test(minta.headers.prefer || '');
  if (minta.method === 'GET') {
    if (!baris[id]) return kirim(jawab, 200, []);
    return kirim(jawab, 200, [alamat.searchParams.get('select').startsWith('rev:') ? { rev: revisi(baris[id]) } : { state: baris[id].state }]);
  }
  const isi = JSON.parse(badan);
  if (minta.method === 'POST') {
    if (baris[isi.client_id] && /ignore-duplicates/.test(minta.headers.prefer || '')) return kirim(jawab, 200, balik ? [] : undefined);
    baris[isi.client_id] = isi;
    return kirim(jawab, 201, balik ? [{ client_id: isi.client_id }] : undefined);
  }
  const syarat = alamat.searchParams.get('state->__stores->>savedAt');
  const cocok = baris[id] && (syarat === null || (syarat === 'is.null' ? revisi(baris[id]) === null : syarat === `eq.${revisi(baris[id])}`));
  if (cocok) baris[id] = isi;
  return kirim(jawab, balik ? 200 : 204, balik ? (cocok ? [{ client_id: id }] : []) : undefined);
}

let siap = null;
http.createServer((minta, jawab) => {
  const potongan = [];
  minta.on('data', (d) => potongan.push(d));
  minta.on('end', () => {
    const badan = Buffer.concat(potongan).toString('utf8');
    const alamat = new URL(minta.url, ALAMAT);
    if (minta.method === 'OPTIONS') return kirim(jawab, 204);
    if (alamat.pathname === '/uji/galat') { catatan.push(badan); return kirim(jawab, 204); }
    if (alamat.pathname === '/uji/siap') { siap = JSON.parse(badan); return kirim(jawab, 204); }
    if (alamat.pathname === '/uji/keadaan') return kirim(jawab, 200, { siap, galat: catatan, baris });
    if (alamat.pathname.startsWith('/rest/v1/')) return tabel(minta, alamat, badan, jawab);
    if (alamat.pathname === '/runtime-config.js') {
      return kirim(jawab, 200, `window.MIAW_TRACKER_CONFIG = ${JSON.stringify({ supabaseUrl: ALAMAT, supabaseKey: 'uji', supabaseTable: 'tracker_daily_states', supabaseClientId: 'uji' })};`, JENIS['.js']);
    }
    const berkas = path.join(AKAR, alamat.pathname === '/' ? 'index.html' : path.normalize(decodeURIComponent(alamat.pathname)));
    if (!berkas.startsWith(AKAR) || !fs.existsSync(berkas) || !fs.statSync(berkas).isFile()) return kirim(jawab, 404, { error: 'not_found' });
    if (!berkas.endsWith('index.html')) return kirim(jawab, 200, fs.readFileSync(berkas), JENIS[path.extname(berkas)] || 'application/octet-stream');
    return kirim(jawab, 200, fs.readFileSync(berkas, 'utf8').replace('<head>', `<head>${MASUK}`).replace('</body>', `${ISI}</body>`), JENIS['.html']);
  });
}).listen(4001, () => console.log('server uji siap di port 4001'));
