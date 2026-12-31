// Tracker Daily — modul onboarding (tutorial pop-up untuk akun baru)
// Classic script — urutan load: lihat <script> di public/index.html.
// Tutorial otomatis HANYA untuk akun yang BARU TERDAFTAR, dan hanya sekali
// per akun. Akun lama tidak pernah kena. Bisa dilewati kapan saja lewat tombol
// "Lewati tutorial" di bagian bawah, dan diputar ulang dari menu Akun.
'use strict';

const ONBOARDING_STEPS = [
  {
    view: 'dashboard',
    ico: '👋',
    title: 'Selamat datang di Miaw Tracker',
    text: 'Kebiasaan, kegiatan, target, dan catatanmu ada di satu tempat.',
    list: ['Data tersimpan di perangkat dan disinkronkan ke akunmu.', 'Tutorial ini sekitar satu menit dan boleh dilewati.'],
  },
  {
    view: 'task',
    ico: '✅',
    title: '1. Mulai dari hari ini',
    text: 'Kegiatan Harian adalah tab yang dibuka tiap pagi. Kebiasaan, jadwal, dan tugas proyek hari ini ikut muncul di sana.',
    list: [
      'Tekan tombol + untuk menambah kegiatan, sekali atau berulang.',
      'Acara yang punya tanggal dan jam ditulis di Jadwal.',
      'Kegiatan yang terlewat bisa dipindahkan ke hari ini.',
    ],
  },
  {
    view: 'habits',
    ico: '📅',
    title: '2. Bangun kebiasaan',
    text: 'Tulis hal kecil yang ingin diulang dan isi jamnya, lalu centang di daftar Hari ini.',
    list: [
      'Nyalakan pengingat supaya HP memberi tahu pada jamnya.',
      'Nama, jam, jeda, dan hapus ada di tombol pensil.',
      'Bulan baru bisa menyalin daftar dari bulan sebelumnya.',
    ],
  },
  {
    view: 'goals',
    ico: '🎯',
    title: '3. Tetapkan goal',
    text: 'Goal adalah hasil yang ingin dicapai. Pecah jadi langkah kecil, lalu centang satu per satu.',
    list: [
      'Tulis judul dan deadline, sisanya boleh menyusul.',
      'Goal yang besar bisa punya Proyek berisi tugas, catatan, dan berkas.',
    ],
  },
  {
    view: 'metode',
    ico: '💡',
    title: '4. Pakai metode pengembangan diri',
    text: 'Ada 44 metode, misalnya Pomodoro untuk fokus dan Pareto untuk memilih prioritas.',
    list: [
      'Bingung memilih? Tekan keadaan yang paling mirip denganmu.',
      'Isi lembarnya, lalu jadikan hasilnya kegiatan, goal, atau kebiasaan.',
    ],
  },
  {
    view: 'catatan',
    ico: '🗂️',
    title: '5. Simpan catatan dan dokumen',
    text: 'Catatan untuk ide dan jurnal, Dokumen untuk tautan dan berkas penting.',
    list: ['Catatan tersimpan otomatis saat kamu mengetik.', 'Beri kategori atau tag supaya mudah dicari.'],
  },
  {
    view: 'reports',
    ico: '📊',
    title: '6. Lihat hasilnya',
    text: 'Ekspor & Laporan merangkum semua tab dan bisa diunduh sebagai PDF.',
    list: ['Cadangan data juga ada di sana, di bagian paling bawah.', 'Tombol ? di samping judul menjelaskan kegunaan tiap tab.'],
  },
  {
    view: 'dashboard',
    ico: '🚀',
    title: 'Cukup mulai dari satu hal',
    text: 'Tidak perlu mengisi semuanya sekarang.',
    list: ['Tulis satu kebiasaan harian.', 'Catat satu kegiatan untuk hari ini.', 'Tetapkan satu goal dengan deadline-nya.'],
  },
];

let obStep = 0;
let obOpen = false;
// Jendela waktu: akun dianggap BARU TERDAFTAR bila waktu pembuatan akun
// ≈ waktu login terakhir (data user dari Supabase).
const ONBOARDING_NEW_ACCOUNT_WINDOW_MS = 10 * 60 * 1000;

function onboardingDone() {
  return Boolean(state && state.onboardingDone);
}

// Akun lama: created_at jauh sebelum last_sign_in_at → tidak pernah kena tutorial otomatis.
function onboardingFreshlyRegistered() {
  const user = (typeof authSession !== 'undefined' && authSession && authSession.user) || null;
  if (!user) return false;
  const created = Date.parse(user.created_at || user.inserted_at || '');
  const lastIn = Date.parse(user.last_sign_in_at || '');
  if (!created || !lastIn) return false;
  return Math.abs(lastIn - created) < ONBOARDING_NEW_ACCOUNT_WINDOW_MS;
}

// Tutorial otomatis HANYA untuk akun baru terdaftar, dan hanya sekali per akun:
// penanda dipasang begitu pop-up dibuka (bukan saat selesai), jadi tidak akan
// muncul lagi walau pop-up ditutup di tengah jalan.
function maybeStartOnboarding() {
  if (obOpen || onboardingDone() || authRecovery) return;
  if (typeof isLoggedIn === 'function' && !isLoggedIn()) return;
  if (!onboardingFreshlyRegistered()) return;
  openOnboarding(0, true);
}

function openOnboarding(step, auto = false) {
  obOpen = true;
  obStep = clamp(step, 0, ONBOARDING_STEPS.length - 1);
  if (auto && !onboardingDone()) {
    state.onboardingDone = true;
    state.onboardingDoneAt = Date.now();
    saveState();
  }
  renderOnboarding();
}

function closeOnboarding(markDone) {
  obOpen = false;
  const wrap = document.getElementById('obWrap');
  if (wrap) wrap.remove();
  if (markDone && !onboardingDone()) {
    state.onboardingDone = true;
    state.onboardingDoneAt = Date.now();
    saveState();
  }
}

function obGoto(step) {
  obStep = clamp(step, 0, ONBOARDING_STEPS.length - 1);
  renderOnboarding();
}

function renderOnboarding() {
  let wrap = document.getElementById('obWrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'obWrap';
    wrap.className = 'ob-wrap';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'obTitle');
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-ob-action]');
      if (!btn) return;
      const act = btn.dataset.obAction;
      if (act === 'next') obGoto(obStep + 1);
      if (act === 'prev') obGoto(obStep - 1);
      if (act === 'skip') { closeOnboarding(true); if (typeof showToast === 'function') showToast('Tutorial dilewati. Kamu bisa membukanya lagi di menu Akun.'); }
      if (act === 'done') { closeOnboarding(true); if (typeof showToast === 'function') showToast('Selamat memakai Miaw Tracker 🐱'); }
    });
    document.addEventListener('keydown', obKeyHandler);
  }

  const st = ONBOARDING_STEPS[obStep];
  const isLast = obStep === ONBOARDING_STEPS.length - 1;

  // pindahkan halaman di belakang pop-up agar konteks tutorial terlihat
  if (st.view && typeof activeView !== 'undefined' && activeView !== st.view) {
    activeView = st.view;
    if (typeof saveState === 'function') saveState();
    renderShell();
  }

  wrap.innerHTML = `
    <div class="ob-card">
      <header class="ob-head">
        <span class="ob-count">Langkah ${obStep + 1} dari ${ONBOARDING_STEPS.length}</span>
        <span class="ob-dots" aria-hidden="true">
          ${ONBOARDING_STEPS.map((_, i) => `<i class="${i === obStep ? 'on' : ''}"></i>`).join('')}
        </span>
      </header>

      <div class="ob-body">
        <span class="ob-ico">${st.ico}</span>
        <h2 class="ob-title" id="obTitle">${st.title}</h2>
        <p class="ob-text">${st.text}</p>
        <ul class="ob-list">${st.list.map((li) => `<li>${li}</li>`).join('')}</ul>
      </div>

      <footer class="ob-foot">
        <div class="ob-nav${obStep === 0 ? ' single' : ''}">
          ${obStep === 0 ? '' : '<button type="button" class="ob-btn ghost" data-ob-action="prev">← Kembali</button>'}
          ${isLast
            ? '<button type="button" class="ob-btn primary" data-ob-action="done">Mulai pakai tracker</button>'
            : '<button type="button" class="ob-btn primary" data-ob-action="next">Lanjut →</button>'}
        </div>
        <button type="button" class="ob-skip" data-ob-action="skip">Lewati tutorial</button>
      </footer>
    </div>
  `;

  // Overlay tutorial hidup di luar #content — terjemahkan eksplisit saat EN.
  if (typeof APP_LANG !== 'undefined' && APP_LANG === 'en' && typeof translateDom === 'function') translateDom(wrap);

  const focusTarget = wrap.querySelector(isLast ? '[data-ob-action="done"]' : '[data-ob-action="next"]');
  if (focusTarget) focusTarget.focus();
}

function obKeyHandler(event) {
  if (!obOpen) {
    document.removeEventListener('keydown', obKeyHandler);
    return;
  }
  if (event.key === 'Escape') closeOnboarding(true);
  if (event.key === 'ArrowRight') obGoto(obStep + 1);
  if (event.key === 'ArrowLeft') obGoto(obStep - 1);
}
