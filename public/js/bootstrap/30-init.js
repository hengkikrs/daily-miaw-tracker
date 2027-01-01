// Tracker Daily — 30-init
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';


async function init() {
  initLang();
  initTheme();
  const brandMark = document.getElementById('brandMark');
  if (brandMark) brandMark.innerHTML = art('cat-logo');
  // Data di perangkat ditampilkan tanpa menunggu server; sesinya diperbarui saat sinkron.
  // Yang ditunggu hanya login yang sedang diselesaikan lewat alamat ini.
  if (/[?&#](code|access_token)=/.test(location.search + location.hash)) renderLoginWait();
  await consumeOAuthCallback();
  ensureYear(activeYear);
  saveState();
  bindEvents();
  renderShell();
  if (APP_LANG === 'en') translateDom();
  await hydrateRemoteState();
  remindInit(); // pengingat kebiasaan (lihat js/modules/reminders.js)
  // Tutorial pop-up: muncul sekali per akun (lihat js/modules/onboarding.js)
  maybeStartOnboarding();
  nativeInit(); // alarm di aplikasi Android (lihat js/modules/android-app.js)
}

/* ============ MODUL LAPORAN (laporan lintas modul: preview + PDF + DOC + AI) ============ */
const LAP_SECTIONS = [
  { key: 'activity', label: 'Aktivitas', desc: 'Kegiatan, tugas, jadwal' },
  { key: 'goals', label: 'Goals & Kebiasaan', desc: 'Goals, proyek, kebiasaan' },
  { key: 'selfdev', label: 'Pengembangan Diri', desc: 'Lembar metode' },
  { key: 'org', label: 'Catatan & Dokumen', desc: 'Catatan, berkas, tautan' },
];
const LAP_MODE_LABEL = { bulan: 'Bulan ini', tiga: '3 bulan', tahun: 'Tahun ini' };
let lapPeriodMode = 'bulan';
let lapSections = new Set(LAP_SECTIONS.map((s) => s.key));
let lapAiModel = 'gemma-4-26b';
let lapAiText = '';
let lapAiMeta = null;
let lapAiBusy = false;
let lapAiJob = null; // permintaan yang jawabannya masih ditunggu
let lapNotice = '';
init();
