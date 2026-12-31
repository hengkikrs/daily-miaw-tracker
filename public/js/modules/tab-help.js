// Tracker Daily — tab-help
// Penjelasan singkat tiap tab: untuk apa, contohnya, dan bedanya dengan tab yang mirip.
// Terbuka saat tab pertama kali dikunjungi; sesudah ditutup bisa dibuka lagi lewat tombol "?".
// Teks berpasangan [Indonesia, Inggris], dipilih lewat sdT() (self-dev.js).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

const TAB_HELP = {
  task: ['Untuk hal yang dikerjakan hari ini atau berulang, misalnya belanja atau minum obat. Jadwal dan tugas proyek hari ini ikut muncul, jadi cukup buka tab ini tiap pagi.',
    'For things to do today or repeatedly, like shopping or taking medicine. Today’s schedule and project tasks show up here too, so this is the one tab to open each morning.'],
  jadwal: ['Untuk hal yang punya tanggal dan jam, misalnya rapat atau janji dokter. Kalau hanya perlu dikerjakan tanpa jam, tulis di Kegiatan Harian.',
    'For things with a date and time, like a meeting or a doctor’s appointment. If it only needs doing, put it in Daily activities.'],
  goals: ['Hasil yang ingin dicapai, misalnya “Lulus ujian sertifikasi”. Pecah jadi langkah kecil, lalu centang satu per satu.',
    'A result you want to reach, like “Pass the certification exam”. Break it into small steps and tick them off.'],
  project: ['Wadah pekerjaan untuk satu goal: tugas, catatan, dan berkasnya. Goal yang sederhana cukup memakai langkah, tidak perlu proyek.',
    'A home for the work behind one goal: its tasks, notes, and files. A simple goal only needs steps, not a project.'],
  'project-task': ['Semua tugas dari semua proyek dalam satu daftar. Kegiatan sehari-hari di luar proyek ada di Kegiatan Harian.',
    'Every task from every project in one list. Everyday activities outside projects are in Daily activities.'],
  habits: ['Untuk hal yang ingin dijadikan kebiasaan, misalnya olahraga. Centang kotak di tanggalnya dan lihat konsistensinya per bulan. Kalau hanya perlu pengingat, pakai Rutinitas di Kegiatan Harian.',
    'For things you want to turn into a habit, like exercise. Tick the box on its date and see your consistency each month. If you only need a reminder, use Routines in Daily activities.'],
  metode: ['Kumpulan cara untuk fokus, memecahkan masalah, dan mengenal diri. Pilih satu, isi lembarnya, lalu jadikan hasilnya kegiatan, goal, atau kebiasaan.',
    'Ways to focus, solve problems, and know yourself. Pick one, fill in the sheet, then turn the result into an activity, goal, or habit.'],
  catatan: ['Untuk ide, jurnal, dan hal yang ingin diingat. Tersimpan otomatis saat kamu mengetik.',
    'For ideas, journals, and things to remember. Saved automatically as you type.'],
  dokumen: ['Untuk menyimpan tautan dan berkas kecil (maksimal 2 MB) supaya mudah ditemukan lagi.',
    'Keep links and small files (up to 2 MB) so you can find them again.'],
  reports: ['Rangkuman semua tab per bulan atau tahun yang bisa diunduh. Cadangan data juga ada di sini, di bagian paling bawah.',
    'A monthly or yearly summary of every tab that you can download. Data backup is here too, at the very bottom.'],
};

function tabHelpClosed() { return Array.isArray(state.helpClosed) ? state.helpClosed : []; }

function setTabHelp(view, open) {
  const closed = tabHelpClosed().filter((v) => v !== view);
  state.helpClosed = open ? closed : [...closed, view];
  saveState();
  renderTabHelp();
}

// Dipanggil setiap kali halaman digambar ulang.
function renderTabHelp() {
  const text = isLoggedIn() ? TAB_HELP[activeView] : null;
  const open = Boolean(text) && !tabHelpClosed().includes(activeView);
  const btn = document.getElementById('tabHelpBtn');
  const box = document.getElementById('tabHelp');
  if (btn) {
    btn.hidden = !text;
    btn.setAttribute('aria-expanded', String(open));
  }
  if (!box) return;
  box.hidden = !open;
  box.innerHTML = open
    ? `${uiIcon('bulb')}<p>${escapeHtml(sdT(text))}</p><button type="button" class="small-button" data-help="close">${sdT(['Mengerti', 'Got it'])}</button>`
    : '';
}

function handleTabHelp(btn) {
  setTabHelp(activeView, btn.dataset.help === 'toggle' ? tabHelpClosed().includes(activeView) : false);
}
