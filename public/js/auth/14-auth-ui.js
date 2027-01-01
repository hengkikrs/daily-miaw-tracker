// Tracker Daily — 14-auth-ui
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';


// Update checklist + tombol submit in-place tanpa re-render (fokus input tidak hilang).
function refreshPwChecklistUi(pw) {
  authPwChecks = evaluatePassword(pw);
  const screen = dom.authScreen;
  if (!screen) return;
  const list = screen.querySelector('#authPwRules');
  if (list) {
    ['len', 'upper', 'other'].forEach((rule) => {
      const li = list.querySelector(`[data-rule="${rule}"]`);
      if (!li) return;
      const ok = authPwChecks[rule];
      li.classList.toggle('pass', ok);
      li.textContent = `${ok ? '✓' : '○'} ${PW_RULE_LABELS[rule]}`;
    });
    list.classList.toggle('all-pass', allPwChecksPass(authPwChecks));
  }
  const okLabel = screen.querySelector('#authPwOk');
  if (okLabel) okLabel.hidden = !allPwChecksPass(authPwChecks);
  const submit = screen.querySelector('#authSignupForm .auth-primary, #authNewPwForm .auth-primary');
  if (submit && !authIsBusy) submit.disabled = pw.length > 0 ? !allPwChecksPass(authPwChecks) : true;
}

function refreshUsernamePreview(name) {
  authPendingUsername = canonicalUsername(name);
  const el = dom.authScreen?.querySelector('#authUserPreview');
  if (el) el.textContent = authPendingUsername ? `@${authPendingUsername}` : '—';
}

// Halaman depan (landing) sebelum login — gaya "jurnal pastel".
// Ilustrasi dari core/06c-art.js; gaya di css/landing.css.
// Isi hanya boleh memuat hal yang benar-benar ada di aplikasi: jangan menaruh
// jumlah pengguna, rating, testimoni, atau platform yang belum ada datanya.
// Toggle bahasa EN/ID untuk halaman sebelum login (topbar baru tampil setelah masuk).
// Tombol memakai data-action/data-lang-set supaya ditangani delegasi global
// (20-bind-events.js) dan ikut disinkronkan renderI18nStatic().
function authLangToggleHtml() {
  const btn = (code, label, title) =>
    `<button type="button" class="lang-btn" data-action="set-lang" data-lang-set="${code}" aria-pressed="${APP_LANG === code}" title="${title}">${label}</button>`;
  return `<span class="lang-toggle auth-lang-toggle" role="group" aria-label="Pilih bahasa / Choose language">${btn('en', 'EN', 'English')}${btn('id', 'ID', 'Bahasa Indonesia')}</span>`;
}

// Kartu contoh di hero & jurnal: data ilustrasi, bukan data pengguna.
function landHeroArtHtml() {
  const rows = [
    { nama: 'Olahraga pagi', hari: '21 hari', icon: 'i-dumbbell', tone: 'mint', on: true },
    { nama: 'Baca 20 halaman', hari: '18 hari', icon: 'i-book', tone: 'peach', on: true },
    { nama: 'Jurnal malam', hari: '12 hari', icon: 'i-moon', tone: 'lav', on: false },
  ];
  return `
    <div class="land-desk" aria-hidden="true">
      <div class="land-sticky land-sticky-a"><i></i><i></i><i></i></div>
      <div class="land-sticky land-sticky-b"><i></i><i></i></div>
      <div class="land-pad-back"><i></i><i></i><i></i></div>
      <div class="land-pad">
        <b>Target minggu ini</b>
        <ul><li></li><li></li><li></li><li></li></ul>
      </div>
      <div class="land-sheet-back"></div>
      <article class="land-sheet">
        <header>
          <div>
            <span>Kebiasaan hari ini</span>
            <div class="land-bar"><span style="width:82%"></span></div>
          </div>
          <div class="land-ring"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="25"/><circle class="on" cx="30" cy="30" r="25" pathLength="100" stroke-dasharray="82 100"/></svg><strong>82%</strong></div>
        </header>
        <ul class="land-rows">
          ${rows.map((r) => `<li class="tone-${r.tone}"><span class="land-tick${r.on ? ' on' : ''}">${r.on ? '<svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg>' : ''}</span>${art(r.icon)}<span>${r.nama}</span><em>${r.hari}</em></li>`).join('')}
        </ul>
      </article>
      ${art('cat-sleep', 'land-cat')}
      ${art('plant', 'land-plant')}
      ${art('sprig', 'land-sprig')}
    </div>`;
}

function authLandingHtml() {
  const line = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const fitur = [
    { nama: 'Kebiasaan', teks: 'Centang per hari, skor bulanan dihitung otomatis.', tone: 'mint', art: 'd-flame', icon: line('<path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>') },
    { nama: 'Kegiatan & Jadwal', teks: 'Agenda harian dengan jam, kategori, dan sesi fokus.', tone: 'peach', art: 'd-clock', icon: line('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18M9 15l2 2 4-4"/>') },
    { nama: 'Goals & Proyek', teks: 'Target besar dipecah menjadi langkah yang terukur.', tone: 'butter', art: 'd-mountain', icon: line('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>') },
    { nama: 'Catatan & Dokumen', teks: 'Ide dan berkas tersimpan rapi dalam kategori.', tone: 'lav', art: 'd-paper', icon: line('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>') },
    { nama: 'Pengembangan Diri', teks: 'Pareto, Pomodoro, 5 Mengapa, dan 41 metode lain yang langsung bisa dipakai.', tone: 'rose', art: 'i-sprout', icon: line('<path d="M22 7l-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>') },
    { nama: 'Laporan & Miaw AI', teks: 'Unduh rekap PDF atau DOC, lalu minta Miaw AI merangkumnya.', tone: 'aqua', art: 'd-chat', icon: line('<path d="M3 3v18h18"/><path d="M8 17v-4M13 17V8M18 17v-6"/>') },
  ];
  const minggu = [['Sen', 1], ['Sel', 1], ['Rab', 2], ['Kam', 2], ['Jum', 2], ['Sab', 1], ['Min', 0]];
  const keseharian = [
    { waktu: 'Pagi', teks: 'Buka Beranda. Kegiatan dan kebiasaan hari ini sudah tersusun per jam.', tone: 'butter', art: 'i-sun' },
    { waktu: 'Siang', teks: 'Mulai sesi fokus, lalu centang tugas yang selesai. Progres proyek langsung ikut naik.', tone: 'mint', art: 'i-food' },
    { waktu: 'Malam', teks: 'Centang kebiasaan, tulis catatan pendek, lalu tidur. Besok tinggal lanjut.', tone: 'lav', art: 'i-moon' },
  ];

  return `
    <div class="land-wrap">
      <nav class="land-nav" aria-label="Halaman depan">
        <span class="land-nav-brand">${art('cat-logo')}<b>Miaw Tracker</b></span>
        <span class="land-nav-menu">
          <a href="#fitur">Fitur</a>
          <a href="#jurnal">Jurnal</a>
          <a href="#keseharian">Keseharian</a>
        </span>
        <span class="land-nav-links">
          ${authLangToggleHtml()}
          <button class="land-nav-link" type="button" data-auth-action="start-login">Masuk</button>
          <button class="land-nav-cta" type="button" data-auth-action="start-signup">Mulai gratis</button>
        </span>
      </nav>

      <header class="land-hero">
        <div class="land-hero-copy">
          <p class="land-kicker">${art('star')}<span>Produktivitas personal</span></p>
          <h1><span>Semua hal pentingmu, dalam satu</span> <span class="land-squiggle">tempat.</span></h1>
          <p class="land-lead">Lacak kebiasaan, tugas, target, dan catatan — dengan antarmuka yang tenang, fokus, dan bebas dari kebisingan.</p>
          <div class="land-cta-row">
            <button class="land-cta" type="button" data-auth-action="start-signup"><span>Mulai gratis</span> <span class="land-cta-arrow" aria-hidden="true">→</span></button>
            <button class="land-cta-link" type="button" data-auth-action="start-login">Masuk ke akun</button>
          </div>
          <p class="land-ribbon">${art('flower')}<span>Gratis, cukup daftar pakai email</span></p>
        </div>
        ${landHeroArtHtml()}
      </header>

      <section class="land-band">
        <svg class="land-wave" viewBox="0 0 1440 96" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="landWave"><stop offset="0" class="s1"/><stop offset=".34" class="s2"/><stop offset=".68" class="s3"/><stop offset="1" class="s4"/></linearGradient></defs><path fill="url(#landWave)" d="M0 14C90 2 150 26 260 16S450 4 560 14S760 28 880 16S1080 2 1190 14S1370 24 1440 10V80C1350 94 1280 74 1170 84S960 96 850 84S640 72 530 84S330 96 220 84S70 72 0 86Z"/></svg>
        <p><span>Terbuka di laptop, tablet, dan HP</span> <i aria-hidden="true"></i> <span>Tersinkron lewat akunmu</span></p>
      </section>

      <section class="land-sec" id="fitur">
        <div class="land-head">
          <h2>Segala yang kamu butuhkan untuk produktif setiap hari</h2>
        </div>
        <div class="land-feat">
          ${fitur.map((f, idx) => `
            <article class="land-item tone-${f.tone}">
              <div class="land-item-top">
                <span class="land-item-ico">${f.icon}</span>
                <span class="land-item-num" aria-hidden="true">0${idx + 1}</span>
                ${art(f.art, 'land-item-art')}
              </div>
              <h3>${f.nama}</h3>
              <p>${f.teks}</p>
            </article>
          `).join('')}
          ${art('cat-peek', 'land-peek')}
          ${art('cat-wave', 'land-wave-cat')}
          ${art('flower', 'land-flower')}
          ${art('sprig', 'land-sprig-b')}
        </div>
      </section>

      <section class="land-sec" id="jurnal">
        <div class="land-head">
          <h2>${art('star')}<span>Jurnal Mingguan & Pelacakan Visual</span>${art('star')}</h2>
          <p>Pantau progres mingguan lewat kalender yang enak dilihat.</p>
        </div>
        <div class="land-journal">
          ${art('calendar', 'land-calendar')}
          <article class="land-week" aria-hidden="true">
            <h3>Ringkasan mingguan</h3>
            <ul>${minggu.map(([d, st]) => `<li><span>${d}</span>${st === 2 ? '<span class="land-tick on"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg></span>' : art('paw', st ? 'on' : '')}</li>`).join('')}</ul>
            <p>${art('d-flame')}<span>Kebiasaan terlama: <b>28 hari berturut-turut</b></span></p>
          </article>
          <div class="land-notes">
            <p class="land-note">${art('cat-sleep')}<span><b>Sesi fokus</b><small>Bisa dijeda, waktunya tercatat per tugas</small></span></p>
            ${art('cat-laptop', 'land-laptop')}
            <p class="land-note">${art('d-cloud')}<span><b>Sinkron antar perangkat</b><small>Lanjut di HP, buka lagi di laptop</small></span></p>
          </div>
        </div>
      </section>

      <section class="land-sec" id="keseharian">
        <div class="land-head"><h2>Satu hari bersama Miaw</h2></div>
        <div class="land-day">
          ${keseharian.map((k) => `<article class="tone-${k.tone}">${art(k.art)}<h3>${k.waktu}</h3><p>${k.teks}</p></article>`).join('')}
        </div>
      </section>

      <section class="land-close">
        <h2>Mulai perjalanan produktifmu hari ini</h2>
        <button class="land-cta" type="button" data-auth-action="start-signup"><span>Mulai gratis sekarang</span> <span class="land-cta-arrow" aria-hidden="true">→</span></button>
        <p><span>Sudah punya akun?</span> <button class="land-inline-link" type="button" data-auth-action="start-login">Masuk di sini</button></p>
      </section>

      <footer class="land-end">
        <div>
          <p>Miaw Tracker — pelacak pribadi untuk kebiasaan, tugas, target, dan catatan.</p>
          <p class="land-end-links"><a href="#fitur">Fitur</a><a href="#jurnal">Jurnal</a><a href="#keseharian">Keseharian</a></p>
        </div>
        ${art('cat-sleep')}
      </footer>
    </div>
  `;
}

// Kolom password + tombol tampilkan (dipakai form masuk, daftar, dan password baru).
function authPwFieldHtml(isNew) {
  return `
    <div class="auth-pw-wrap">
      <input id="authPassword" name="password" type="${authPwVisible ? 'text' : 'password'}" autocomplete="${isNew ? 'new-password' : 'current-password'}" placeholder="Minimal 8 karakter" minlength="8" required ${isNew ? '' : 'aria-describedby="authPwHelper"'} />
      <button class="auth-eye" type="button" data-auth-action="toggle-pw" aria-label="${authPwVisible ? 'Sembunyikan password' : 'Tampilkan password'}" aria-pressed="${authPwVisible ? 'true' : 'false'}" tabindex="-1">
        <svg class="eye-open" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${authPwVisible ? ' style="display:none"' : ''}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>
        <svg class="eye-off" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${authPwVisible ? '' : ' style="display:none"'}><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.13a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
      </button>
    </div>`;
}

// Kriteria password baru; dicentang langsung saat mengetik lewat refreshPwChecklistUi().
function authPwRulesHtml() {
  return `
    <ul class="auth-pw-rules ${allPwChecksPass(authPwChecks) ? 'all-pass' : ''}" id="authPwRules" aria-label="Kriteria password">
      <li data-rule="len" class="${authPwChecks.len ? 'pass' : ''}">${authPwChecks.len ? '✓' : '○'} Minimal 8 karakter</li>
      <li data-rule="upper" class="${authPwChecks.upper ? 'pass' : ''}">${authPwChecks.upper ? '✓' : '○'} Minimal 1 huruf besar (A-Z)</li>
      <li data-rule="other" class="${authPwChecks.other ? 'pass' : ''}">${authPwChecks.other ? '✓' : '○'} Minimal 1 angka / karakter non-huruf</li>
    </ul>
    <p class="auth-pw-ok" id="authPwOk" ${allPwChecksPass(authPwChecks) ? '' : 'hidden'}>✓ ${PW_RULE_OK}</p>`;
}

// Kembali dari Google atau dari tautan email: login-nya masih ditukar dengan server.
function renderLoginWait() {
  document.body.classList.add('auth-required');
  dom.authScreen.innerHTML = `
    <div class="auth-hero">
      ${art('cat-laptop', 'auth-cat')}
      <div class="auth-copy"><h1>${sdT(['Sedang masuk...', 'Signing in...'])}</h1></div>
    </div>`;
}

// Masuk ke akun yang sudah diminta dihapus: pemiliknya memilih dulu sebelum datanya dipakai lagi.
function deletionNoticeHtml() {
  const asked = new Date(authSession.user.user_metadata.deletion_requested_at);
  const date = Number.isNaN(asked.getTime()) ? '' : asked.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
  const email = escapeHtml(authEmail());
  return `
    <div class="auth-hero">
      ${art('cat-sleep', 'auth-cat')}
      <div class="auth-brand">
        ${art('cat-logo')}
        <span>Miaw Tracker</span>
        ${authLangToggleHtml()}
      </div>
      <div class="auth-copy">
        <h1>${sdT(['Akun ini akan dihapus', 'This account will be deleted'])}</h1>
        <p data-no-i18n>${sdT([
          `Kamu meminta akun ${email} dihapus${date ? ` pada ${date}` : ''}. Batalkan kalau kamu masih mau memakainya.`,
          `You asked to delete the account ${email}${date ? ` on ${date}` : ''}. Cancel it if you still want to use the account.`,
        ])}</p>
      </div>
      <button class="auth-primary" type="button" data-auth-action="deletion-cancel" ${authIsBusy ? 'disabled' : ''}>${authIsBusy ? sdT(['Memproses...', 'Processing...']) : sdT(['Batalkan penghapusan', 'Cancel the deletion'])}</button>
      <button class="auth-text-button" type="button" data-auth-action="deletion-keep" ${authIsBusy ? 'disabled' : ''}>${sdT(['Tetap hapus akun ini', 'Delete this account anyway'])}</button>
    </div>`;
}

function renderAuthScreen() {
  if (!dom.authScreen) return;

  document.body.classList.add('auth-required');

  if (deletionPending() && !authRecovery) {
    dom.authScreen.classList.remove('landing');
    dom.authScreen.innerHTML = deletionNoticeHtml();
    return;
  }

  if (authMode === 'landing') {
    dom.authScreen.classList.add('landing');
    dom.authScreen.innerHTML = authLandingHtml();
    return;
  }

  dom.authScreen.classList.remove('landing');

  // Hitung mundur "kirim ulang" merender ulang layar tiap detik; simpan kode yang
  // sedang diketik (beserta fokus & posisi kursor) supaya tidak terhapus.
  const otpEl = dom.authScreen.querySelector('#authOtp');
  const otpTyped = otpEl ? { value: otpEl.value, focus: document.activeElement === otpEl, pos: otpEl.selectionStart } : null;

  const isSignup = authMode === 'signup';
  const isVerify = isSignup && authOtpEmail;
  const isReset = authMode === 'reset';
  const isNewPw = authMode === 'new-password' && authRecovery;
  const remaining = otpRemainingSeconds();
  const title = isNewPw ? 'Buat password baru' : isReset ? 'Reset password' : (isVerify ? 'Verifikasi email' : (isSignup ? 'Daftar akun' : 'Masuk ke Miaw Tracker'));
  const subtitle = isNewPw
    ? `Untuk akun ${authRecovery.user.email || 'kamu'}. Setelah disimpan kamu langsung masuk.`
    : isReset
    ? (authResetExpired
      ? 'Tautan sebelumnya sudah kedaluwarsa atau pernah dipakai. Masukkan email untuk minta tautan baru.'
      : 'Masukkan email akun kamu — kami kirim tautan untuk ganti password.')
    : (isVerify
      ? `Masukkan kode yang dikirim ke ${authOtpEmail}.`
      : (isSignup
        ? 'Buat akun dengan email dan password, lalu masukkan kode yang dikirim ke emailmu.'
        : 'Masukkan email dan password untuk membuka tracker pribadi kamu.'));

  dom.authScreen.innerHTML = `
    <div class="auth-hero">
      ${art(isVerify ? 'cat-laptop' : (isReset ? 'cat-sleep' : 'cat-peek'), 'auth-cat')}
      <div class="auth-brand">
        ${art('cat-logo')}
        <span>Miaw Tracker</span>
        ${authLangToggleHtml()}
      </div>

      <div class="auth-copy">
        <h1>${title}</h1>
        <p>${subtitle}</p>
      </div>

      ${isNewPw ? `
        <form id="authNewPwForm" class="auth-page-form">
          <label for="authPassword">Password baru</label>
          ${authPwFieldHtml(true)}
          ${authPwRulesHtml()}
          <label for="authPassword2">Ulangi password baru</label>
          <input id="authPassword2" name="confirmPassword" type="password" autocomplete="new-password" minlength="8" required />
          <button class="auth-primary" type="submit" ${authIsBusy || !allPwChecksPass(authPwChecks) ? 'disabled' : ''}>
            ${authIsBusy ? 'Menyimpan...' : 'Simpan dan masuk'}
          </button>
        </form>
        <button class="auth-text-button" type="button" data-auth-action="cancel-new-password">Batal</button>
      ` : isReset ? `
        <form id="authResetForm" class="auth-page-form">
          <label for="resetEmail">Email</label>
          <input id="resetEmail" name="email" type="email" autocomplete="email" placeholder="nama@email.com" value="${escapeHtml(authOtpEmail)}" required />
          <button class="auth-primary" type="submit" ${authIsBusy ? 'disabled' : ''}>
            ${authIsBusy ? 'Mengirim...' : 'Kirim tautan reset'}
          </button>
        </form>
        <button class="auth-text-button" type="button" data-auth-action="start-login">← Kembali ke masuk</button>
      ` : isVerify ? `
        <form id="authOtpForm" class="auth-page-form">
          <label for="authOtp">Kode dari email</label>
          <input id="authOtp" name="token" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="6 angka dari email" maxlength="8" required />
          <p class="auth-hint">Kode belum masuk? Tunggu ${remaining > 0 ? `${remaining} detik` : '0 detik'} untuk kirim ulang.</p>
          <button class="auth-primary" type="submit" ${authIsBusy ? 'disabled' : ''}>
            ${authIsBusy ? 'Memverifikasi...' : 'Verifikasi dan masuk'}
          </button>
        </form>
        <div class="auth-row-actions">
          <button class="auth-text-button" type="button" data-auth-action="back-to-signup">Ganti email</button>
          <button class="auth-text-button" type="button" data-auth-action="resend-signup" ${authIsBusy || remaining > 0 ? 'disabled' : ''}>
            ${remaining > 0 ? `Kirim ulang (${remaining})` : 'Kirim ulang kode'}
          </button>
        </div>
      ` : `
        <form id="${isSignup ? 'authSignupForm' : 'authLoginForm'}" class="auth-page-form">
          ${isSignup ? `
            <label for="authName">Nama pengguna</label>
            <input id="authName" name="name" type="text" autocomplete="name" placeholder="Nama kamu" value="${escapeHtml(authPendingName)}" maxlength="40" required />
            <p class="auth-hint">Nanti bisa dipakai untuk login: <strong id="authUserPreview">@${escapeHtml(authPendingUsername || canonicalUsername(authPendingName) || '—')}</strong></p>
          ` : ''}

          <label for="authEmail">${isSignup ? 'Email' : 'Email atau username'}</label>
          <input id="authEmail" name="email" type="${isSignup ? 'email' : 'text'}" autocomplete="email" placeholder="${isSignup ? 'nama@email.com' : 'nama@email.com atau username'}" value="${escapeHtml(authOtpEmail)}" required />

          <label for="authPassword">Password</label>
          ${authPwFieldHtml(isSignup)}
          ${isSignup ? '' : '<p class="auth-hint" id="authPwHelper">Minimal 8 karakter.</p>'}
          ${isSignup ? authPwRulesHtml() : ''}

          <button class="auth-primary" type="submit" ${authIsBusy || (isSignup && !allPwChecksPass(authPwChecks)) ? 'disabled' : ''}>
            ${authIsBusy ? 'Memproses...' : (isSignup ? 'Buat akun' : 'Masuk')}
          </button>
        </form>
        <div class="auth-row-actions">
          <button class="auth-switch" type="button" data-auth-action="switch-mode">
            ${isSignup ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}
          </button>
          ${isSignup ? '' : '<button class="auth-text-button" type="button" data-auth-action="start-reset">Lupa password?</button>'}
        </div>
        <button class="auth-text-button land-back" type="button" data-auth-action="to-landing">← Kembali ke halaman depan</button>
        ${!isSignup && remoteEnabled ? `
          <div class="auth-divider"><span>atau</span></div>
          <button class="auth-google" type="button" data-auth-action="google" ${authIsBusy ? 'disabled' : ''}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.44a5.5 5.5 0 0 1-2.4 3.62v3h3.87c2.27-2.09 3.59-5.17 3.59-8.81z"/><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.1A11.99 11.99 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.27 14.27a7.2 7.2 0 0 1 0-4.54v-3.1H1.29a12 12 0 0 0 0 10.74l3.98-3.1z"/><path fill="#EA4335" d="M12 4.73c1.77 0 3.35.61 4.6 1.8l3.43-3.43A11.97 11.97 0 0 0 1.29 6.63l3.98 3.1C6.22 6.84 8.87 4.73 12 4.73z"/></svg>
            Lanjut dengan Google
          </button>
          <p class="auth-hint center">Lebih cepat, tanpa password dan kode email.</p>
        ` : ''}
      `}
    </div>
  `;

  const otpNew = otpTyped && dom.authScreen.querySelector('#authOtp');
  if (otpNew) {
    otpNew.value = otpTyped.value;
    if (otpTyped.focus) {
      otpNew.focus();
      otpNew.setSelectionRange(otpTyped.pos, otpTyped.pos);
    }
  }
}

function renderAuthPanel() {
  if (!dom.authPanel) return;

  if (!isLoggedIn()) {
    dom.authPanel.innerHTML = '';
    return;
  }

  if (!remoteEnabled) {
    dom.authPanel.innerHTML = `
      <div class="auth-card">
        <strong>Mode lokal</strong>
        <p>Konfigurasi Supabase belum tersedia.</p>
      </div>
    `;
    return;
  }

  dom.authPanel.innerHTML = `
    <div class="auth-card signed-in">
      <span class="auth-kicker">Akun aktif</span>
      <span class="auth-identity" data-no-i18n>
        <strong title="${escapeHtml(authEmail())}">${escapeHtml(authDisplayName())}</strong>
        <p>${escapeHtml(authEmail())}</p>
      </span>
      <button class="auth-button secondary" type="button" data-auth-action="logout" ${authIsBusy ? 'disabled' : ''}>
        Keluar
      </button>
    </div>
  `;
}

let accountPage = 'main';
let acctNewPwVisible = false;
let accountDeleteOpen = false;
let acctPwDraft = { pw: '', confirm: '' };

function acctEyeSvg(show) {
  return `
    <button class="auth-eye" type="button" data-action="${show ? 'acct-eye-off' : 'acct-eye-on'}" aria-label="${show ? 'Sembunyikan password' : 'Tampilkan password'}" aria-pressed="${show ? 'true' : 'false'}">
      <svg class="eye-open" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${show ? ' style="display:none"' : ''}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>
      <svg class="eye-off" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${show ? '' : ' style="display:none"'}><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.13a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
    </button>`;
}

function renderAccountPasswordPage() {
  const meta = authSession?.user?.user_metadata || {};
  return `
    <div class="account-layout">
      <section class="panel account-panel">
        <div class="section-heading">
          <div>
            <h2>Ganti Password</h2>
            <p>Buat password baru. Semua kriteria di bawah harus lolos sebelum password bisa disimpan.</p>
          </div>
          <button class="ghost-button" type="button" data-action="account-back">← Kembali</button>
        </div>
        <form id="accountPasswordForm" class="account-form">
          <label>
            <span>Password Baru</span>
            <div class="auth-pw-wrap">
              <input name="password" type="${acctNewPwVisible ? 'text' : 'password'}" autocomplete="new-password" placeholder="Minimal 8 karakter" value="${escapeHtml(acctPwDraft.pw)}" required />
              ${acctEyeSvg(acctNewPwVisible)}
            </div>
          </label>
          <ul class="auth-pw-rules" id="acctPwRules" aria-label="Kriteria password">
            <li data-rule="len">○ ${PW_RULE_LABELS.len}</li>
            <li data-rule="upper">○ ${PW_RULE_LABELS.upper}</li>
            <li data-rule="other">○ ${PW_RULE_LABELS.other}</li>
          </ul>
          <p class="acct-pw-ok" id="acctPwOk" hidden>✓ Password lolos semua kriteria</p>
          <label>
            <span>Ulangi Password</span>
            <div class="auth-pw-wrap">
              <input name="confirmPassword" type="password" autocomplete="new-password" placeholder="Ketik ulang password baru" value="${escapeHtml(acctPwDraft.confirm)}" required />
            </div>
          </label>
          <button class="primary-button" type="submit" disabled>Simpan Password Baru</button>
        </form>
      </section>
    </div>
  `;
}

function refreshAcctPwUi(pw) {
  const checks = evaluatePassword(pw);
  const screen = dom.content;
  if (!screen) return;
  const list = screen.querySelector('#acctPwRules');
  if (list) {
    ['len', 'upper', 'other'].forEach((rule) => {
      const li = list.querySelector(`[data-rule="${rule}"]`);
      if (!li) return;
      const ok = checks[rule];
      li.classList.toggle('pass', ok);
      li.textContent = `${ok ? '✓' : '○'} ${PW_RULE_LABELS[rule]}`;
    });
    list.classList.toggle('all-pass', allPwChecksPass(checks));
  }
  const okLabel = screen.querySelector('#acctPwOk');
  if (okLabel) okLabel.hidden = !allPwChecksPass(checks);
  const submit = screen.querySelector('#accountPasswordForm .primary-button');
  if (submit && !authIsBusy) submit.disabled = !allPwChecksPass(checks);
}

function renderAccountTab() {
  if (accountPage === 'password') return renderAccountPasswordPage();
  if (accountPage === 'admin') return renderAdminPage();

  const meta = authSession?.user?.user_metadata || {};
  const fullName = meta.display_name || meta.full_name || '';
  const phone = meta.phone || '';
  return `
    <div class="account-layout">
      <section class="panel account-panel">
        <div class="section-heading">
          <div>
            <h2>Profil Akun</h2>
            <p>Data yang dipakai untuk masuk dan tampil di aplikasi.</p>
          </div>
        </div>
        <form id="accountProfileForm" class="account-form">
          <label>
            <span>Nama</span>
            <input name="fullName" type="text" maxlength="60" value="${escapeHtml(fullName)}" autocomplete="name" />
          </label>
          <label>
            <span>Username</span>
            <input name="username" type="text" maxlength="40" value="${escapeHtml(meta.username || '')}" autocomplete="username" />
          </label>
          <label>
            <span>Email yang digunakan</span>
            <input type="email" value="${escapeHtml(authEmail())}" disabled />
          </label>
          <label>
            <span>Nomor Telepon</span>
            <input name="phone" type="tel" maxlength="20" value="${escapeHtml(phone)}" autocomplete="tel" placeholder="08xxxxxxxxxx" />
          </label>
          <button class="primary-button" type="submit">Simpan Profil</button>
        </form>
      </section>

      <section class="panel account-panel">
        <div class="section-heading">
          <div>
            <h2>Keamanan</h2>
            <p>Password digunakan untuk masuk ke akun ini.</p>
          </div>
        </div>
        <button class="primary-button" type="button" data-action="account-password-page">Ubah Password</button>
      </section>

      <section class="panel account-panel">
        <div class="section-heading">
          <div>
            <h2>Tutorial</h2>
            <p>Panduan singkat mengisi tracker, dari kegiatan harian sampai laporan.</p>
          </div>
        </div>
        <button class="primary-button" type="button" data-action="replay-onboarding">Putar Ulang Tutorial</button>
      </section>

      <section class="panel account-panel">
        <div class="section-heading">
          <div>
            <h2>Tampilan</h2>
            <p>Pilih tema website sesuai selera. Pilihan tersimpan di perangkat ini.</p>
          </div>
        </div>
        <div class="theme-picker" role="group" aria-label="Tema website">
          ${THEME_OPTIONS.map((th) => {
            const on = savedTheme() === th;
            return `
            <button type="button" class="theme-opt ${on ? 'on' : ''}" data-action="set-theme" data-theme-set="${th}" aria-pressed="${on}">
              ${th === 'auto' ? '<i class="theme-swatch" data-theme="light"></i><i class="theme-swatch theme-swatch-2" data-theme="dark"></i>' : `<i class="theme-swatch" data-theme="${th}"></i>`}
              <b>${themeLabel(th)}</b>
              ${on ? '<span class="theme-check" aria-hidden="true">✓</span>' : ''}
            </button>`;
          }).join('')}
        </div>
      </section>

      ${adminEntryHtml()}

      <section class="panel account-panel">
        <div class="section-heading">
          <div>
            <h2>Sesi</h2>
            <p>Keluar dari akun ini di perangkat ini. Kamu bisa masuk lagi kapan saja.</p>
          </div>
        </div>
        <button class="ghost-button" type="button" data-action="account-logout" ${authIsBusy ? 'disabled' : ''}>Keluar</button>
      </section>

      <section class="panel account-panel danger-zone">
        <div class="section-heading">
          <div>
            <h2>Hapus Akun</h2>
            <p>${sdT([
              'Menghapus akun akan menghapus semua data tracker dari perangkat ini dan database website. Identitas akunmu ikut terhapus otomatis dalam 1 sampai 2 hari. Masuk lagi sebelum itu kalau ingin membatalkannya.',
              'Deleting the account removes all tracker data from this device and the website database. Your identity is deleted automatically within 1 to 2 days. Sign in again before then if you want to cancel.',
            ])}</p>
          </div>
        </div>
        <button class="danger-button" type="button" data-action="delete-account-data">Hapus Akun</button>
      </section>
    </div>
    ${accountDeleteOpen ? `
    <div class="doc-modal-wrap" id="acctDeleteModal" role="dialog" aria-modal="true" aria-labelledby="acctDeleteTitle" data-action="account-delete-cancel">
      <div class="doc-modal acct-del-modal" data-action="acct-del-noop">
        <div class="doc-modal-head"><b id="acctDeleteTitle">Hapus Akun?</b>
          <button class="ghost-button" type="button" data-action="account-delete-cancel">✕</button>
        </div>
        <p>${sdT([
          'Konfirmasi sekali lagi. Ini akan menghapus <strong>semua data tracker</strong> dari perangkat ini dan database website. Datanya tidak bisa dikembalikan.',
          'Please confirm once more. This deletes <strong>all tracker data</strong> from this device and the website database. The data cannot be restored.',
        ])}</p>
        <label class="acct-del-confirm">
          <span>Ketik: <code>ya, saya ingin hapus akun</code></span>
          <input id="acctDelConfirm" type="text" autocomplete="off" placeholder="ya, saya ingin hapus akun" />
        </label>
        <div class="doc-modal-foot">
          <button class="ghost-button" type="button" data-action="account-delete-cancel">Batal</button>
          <button class="danger-button" type="button" id="acctDelGo" data-action="account-delete-confirm" disabled>Hapus Permanen</button>
        </div>
      </div>
    </div>` : ''}
  `;
}

// Username yang didaftarkan di perangkat ini langsung diketahui email-nya.
function savedUsernameEmail(username) {
  try {
    const map = JSON.parse(localStorage.getItem('miaw-tracker.username-map.v1') || '{}');
    return map[username] || '';
  } catch { return ''; } // abaikan map rusak
}

// Username lain dicocokkan di server (api/login-username.js): email pemiliknya tidak pernah
// dikirim ke browser sebelum password-nya terbukti benar.
async function usernameSession(username, password) {
  const { status, data } = await usernameAsk({ username, password });
  if (status === 200 && data?.access_token) return data;
  const error = new Error(`login-username ${status}`);
  error.status = status;
  if (status === 401) error.notice = 'Username atau password salah. Coba masuk dengan email.';
  else if (status !== 429) error.notice = 'Masuk dengan username sedang tidak bisa. Coba masuk dengan email.';
  throw error;
}

async function usernameAsk(body, token) {
  const { response, text } = await fetchWithin('/api/login-username', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    cache: 'no-store',
  }, 20000);
  return { status: response.status, data: parseJson(text) };
}

// Tiap username satu akun. null = server tidak bisa memastikannya.
async function usernameFree(username, token) {
  try {
    const { status, data } = await usernameAsk({ username, check: true }, token);
    return status === 200 && typeof data?.available === 'boolean' ? data.available : null;
  } catch (error) {
    console.warn(error);
    return null;
  }
}

function usernameTakenText(username) {
  return sdT([`Username @${username} sudah dipakai. Coba yang lain.`, `The username @${username} is taken. Try another one.`]);
}

// Email yang diingat perangkat ini bisa milik pemakai lama username itu, jadi bila ditolak
// username-nya tetap dicocokkan di server.
async function identifierSession(identifier, password) {
  const email = identifier.includes('@') ? identifier : savedUsernameEmail(identifier);
  if (!email) return usernameSession(identifier, password);
  try {
    return await authFetch('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) });
  } catch (error) {
    if (email === identifier || netProblem(error)) throw error;
    return usernameSession(identifier, password);
  }
}

async function loginWithPassword(form) {
  const data = new FormData(form);
  const identifier = String(data.get('email') || '').trim().toLowerCase();
  const password = String(data.get('password') || '');
  if (!identifier || !password) return;

  authIsBusy = true;
  authOtpEmail = String(data.get('email') || '').trim(); // isian tetap terlihat bila login-nya gagal
  renderAuthScreen();

  let notMyFault = '';
  try {
    completeLogin(await identifierSession(identifier, password));
    renderShell();
    if (deletionPending()) return;
    await hydrateRemoteState();
    showToast('Miaw-velous! Kamu sudah masuk.');
    maybeStartOnboarding();
  } catch (error) {
    console.warn(error);
    notMyFault = netProblem(error);
    showToast(error.notice || notMyFault || 'Email atau password salah, atau akun belum diverifikasi.');
  } finally {
    authIsBusy = false;
    if (!isLoggedIn()) renderAuthScreen();
    const field = notMyFault && dom.authScreen.querySelector('#authLoginForm #authPassword');
    if (field) field.value = password;
  }
}

async function submitPasswordReset(form) {
  const data = new FormData(form);
  const email = String(data.get('email') || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    showToast('Email tidak valid.');
    return;
  }
  if (!remoteEnabled) {
    showToast('Konfigurasi Supabase belum tersedia.');
    return;
  }

  authIsBusy = true;
  authOtpEmail = email;
  renderAuthScreen();

  try {
    const redirectTo = encodeURIComponent(`${location.origin}${location.pathname}`);
    await authFetch(`/auth/v1/recover?redirect_to=${redirectTo}`, {
      method: 'POST',
      body: JSON.stringify({
        email,
        gotrue_meta_security: { captcha_enabled: false },
      }),
    });
    authResetExpired = false;
    showToast('Tautan reset terkirim. Cek inbox email kamu.');
  } catch (error) {
    console.warn(error);
    showToast('Gagal mengirim tautan reset. Coba lagi.');
  } finally {
    authIsBusy = false;
    renderAuthScreen();
  }
}

// Langkah terakhir "lupa password": pengguna datang dari tautan email (lihat consumeOAuthHash).
async function submitNewPassword(form) {
  const data = new FormData(form);
  const password = String(data.get('password') || '');
  if (!authRecovery || !allPwChecksPass(evaluatePassword(password))) return;
  if (password !== String(data.get('confirmPassword') || '')) {
    showToast('Konfirmasi password tidak sama.');
    return;
  }

  const recovery = authRecovery;
  const submit = form.querySelector('.auth-primary');
  submit.disabled = true;
  submit.textContent = 'Menyimpan...';

  try {
    await authFetch('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password }) }, recovery.access_token);
  } catch (error) {
    console.warn(error);
    if (error.status === 401 || error.status === 403) {
      authRecovery = null;
      authResetExpired = true;
      authMode = 'reset';
      renderShell();
      showToast('Tautan sudah kedaluwarsa atau pernah dipakai.');
      return;
    }
    submit.disabled = false;
    submit.textContent = 'Simpan dan masuk';
    showToast(error.code === 'same_password'
      ? 'Password baru harus berbeda dari password lama.'
      : 'Password belum tersimpan. Coba lagi.');
    return;
  }

  authPwVisible = false;
  completeLogin(recovery);
  renderShell();
  if (deletionPending()) return;
  await hydrateRemoteState();
  showToast('Password baru tersimpan. Kamu sudah masuk.');
}

async function signupWithPassword(form) {
  const data = new FormData(form);
  const name = String(data.get('name') || '').trim();
  const email = String(data.get('email') || '').trim().toLowerCase();
  const password = String(data.get('password') || '');
  const username = canonicalUsername(name);
  authPendingUsername = username;
  if (!name) {
    showToast('Nama pengguna wajib diisi.');
    return;
  }
  if (!username) {
    showToast('Nama pengguna minimal 2 huruf/angka (akan jadi username login).');
    return;
  }
  if (!email || !email.includes('@')) {
    showToast('Email tidak valid.');
    return;
  }
  authPwChecks = evaluatePassword(password);
  if (!allPwChecksPass(authPwChecks)) {
    showToast('Password belum memenuhi kriteria: minimal 8 karakter, 1 huruf besar, 1 angka/karakter non-huruf.');
    return;
  }

  // Form dibiarkan terisi selama nama diperiksa. Bila server tidak bisa memastikan, pendaftaran tetap jalan.
  if (authIsBusy) return;
  authIsBusy = true;
  const submit = form.querySelector('.auth-primary');
  submit.disabled = true;
  submit.textContent = sdT(['Memproses...', 'Processing...']);
  const free = await usernameFree(username);
  authIsBusy = false;
  if (!form.isConnected) { // pengguna sudah pindah layar
    if (!isLoggedIn()) renderAuthScreen();
    return;
  }
  if (free === false) {
    submit.disabled = false;
    submit.textContent = sdT(['Buat akun', 'Create account']);
    showToast(sdT([`Username @${username} sudah dipakai. Ganti namanya, atau masuk kalau itu akunmu.`, `The username @${username} is taken. Change the name, or sign in if it is your account.`]));
    form.querySelector('#authName')?.focus();
    return;
  }

  authIsBusy = true;
  authPendingName = name.slice(0, 40);
  authOtpEmail = email;
  authPendingPassword = password;
  authPwVisible = false;
  renderAuthScreen();

  try {
    await authFetch('/auth/v1/otp', {
      method: 'POST',
      body: JSON.stringify({
        email,
        create_user: true,
        data: {
          username,
          full_name: authPendingName,
          display_name: authPendingName,
        },
      }),
    });

    startOtpCountdown();
    showToast('Kode dikirim. Cek emailmu, termasuk folder spam.');
  } catch (error) {
    console.warn(error);
    showToast((!error.status && netProblem(error)) || 'Gagal daftar. Email mungkin sudah terdaftar, atau kodenya baru saja dikirim. Coba lagi sebentar lagi.');
  } finally {
    authIsBusy = false;
    if (!isLoggedIn()) renderAuthScreen();
  }
}

async function resendSignupOtp() {
  if (!authOtpEmail || otpRemainingSeconds() > 0) return;

  authIsBusy = true;
  renderAuthScreen();

  try {
    await authFetch('/auth/v1/otp', {
      method: 'POST',
      body: JSON.stringify({
        email: authOtpEmail,
        create_user: true,
        data: {
          username: authPendingUsername || canonicalUsername(authPendingName),
          full_name: authPendingName,
          display_name: authPendingName,
        },
      }),
    });
    startOtpCountdown();
    showToast('Kode dikirim ulang. Cek emailmu.');
  } catch (error) {
    console.warn(error);
    showToast('Kode belum bisa dikirim ulang. Tunggu sebentar lalu coba lagi.');
  } finally {
    authIsBusy = false;
    renderAuthScreen();
  }
}

let authVerified = null; // { email, session }: kodenya sudah diterima, profilnya belum tersimpan

// Salah bila server menolak password-nya; mencoba lagi dengan password yang sama percuma.
async function saveSignupProfile(token) {
  const data = {
    username: authPendingUsername || canonicalUsername(authPendingName),
    full_name: authPendingName,
    display_name: authPendingName,
  };
  const save = (body) => authFetch('/auth/v1/user', { method: 'PUT', body: JSON.stringify(body) }, token);
  try {
    await save({ password: authPendingPassword, data });
    return true;
  } catch (error) {
    if (error.status !== 422) throw error;
    console.warn(error);
    await save({ data });
    return error.code === 'same_password'; // akun lama yang mendaftar lagi dengan password yang sama
  }
}

async function verifyAuthOtp(form) {
  const data = new FormData(form);
  const token = String(data.get('token') || '').trim();
  if (!authOtpEmail || !token) return;

  authIsBusy = true;
  renderAuthScreen();

  let codeOk = false;
  try {
    // Kode hanya berlaku sekali. Bila langkah sesudahnya gagal, yang diulang hanya langkah itu.
    if (authVerified?.email !== authOtpEmail) {
      const verified = await authFetch('/auth/v1/verify', {
        method: 'POST',
        body: JSON.stringify({
          email: authOtpEmail,
          token,
          type: 'email',
        }),
      });
      if (!verified?.access_token) throw new Error('Sesi login tidak diterima.');
      authVerified = { email: authOtpEmail, session: verified };
    }
    codeOk = true;
    const { session } = authVerified;
    const passwordSaved = await saveSignupProfile(session.access_token);

    // Simpan pemetaan username→email lokal supaya login username instan tanpa lookup.
    try {
      const mapKey = 'miaw-tracker.username-map.v1';
      const map = JSON.parse(localStorage.getItem(mapKey) || '{}');
      const uname = authPendingUsername || canonicalUsername(authPendingName);
      if (uname) map[uname] = authOtpEmail;
      localStorage.setItem(mapKey, JSON.stringify(map));
    } catch { /* penyimpanan lokal bersifat opsional */ }

    completeLogin(session);
    renderShell();
    if (deletionPending()) return;
    await hydrateRemoteState();
    showToast(passwordSaved
      ? 'Miaw-velous! Email terverifikasi.'
      : sdT(['Kamu sudah masuk, tapi password-nya ditolak server. Buat password di halaman Akun.', 'You are signed in, but the server rejected the password. Create one on the Account page.']));
    maybeStartOnboarding();
  } catch (error) {
    console.warn(error);
    if (codeOk) {
      if (error.status === 401 || error.status === 403) authVerified = null; // sesinya kedaluwarsa, perlu kode baru
      showToast(sdT(['Kodenya benar, tapi akunmu belum selesai dibuat. Tekan Verifikasi sekali lagi.', 'The code is right, but your account is not finished yet. Press Verify once more.']));
    } else showToast(netProblem(error) || 'Kodenya salah atau sudah tidak berlaku.');
  } finally {
    authIsBusy = false;
    if (!isLoggedIn()) renderAuthScreen();
  }
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);
}

async function logoutAuth() {
  authIsBusy = true;
  renderAuthPanel();

  // Kirim perubahan terakhir dulu: data di perangkat ini dihapus saat keluar.
  if (canSyncRemote()) {
    if (remoteSyncRunning) await withTimeout(remoteSyncRunning, 8000);
    if (syncHasLocalChanges()) await withTimeout(syncWithRemote(), 8000);
  }
  const unsent = canSyncRemote() && syncHasLocalChanges();

  // Pengingat tidak boleh terus muncul di perangkat yang akunnya sudah keluar.
  await withTimeout(remindStop().catch((error) => console.warn(error)), 8000);
  nativeStop();

  try {
    const token = authSession?.access_token;
    // scope=local: hanya perangkat ini yang keluar, perangkat lain tetap masuk
    if (token) await withTimeout(authFetch('/auth/v1/logout?scope=local', { method: 'POST' }, token), 8000);
  } catch (error) {
    console.warn(error);
  }

  const leavingUid = authSession?.user?.id || '';
  clearAuthSession();
  if (!unsent) removeUserDataFor(leavingUid);
  clearPrivateMemory();
  state = createFreshState();
  activeYear = runtimeYear;
  activeView = 'dashboard';
  activeMonth = new Date().getMonth();
  ensureYear(activeYear);
  saveState();
  authMode = 'landing';
  renderShell();
  authIsBusy = false;
  showToast(unsent
    ? 'Kamu sudah keluar. Perubahan yang belum terkirim disimpan di perangkat ini sampai kamu masuk lagi.'
    : 'Kamu sudah keluar.');
}

async function updateAccountProfile(form) {
  const data = new FormData(form);
  const typed = String(data.get('username') || '').trim();
  const username = canonicalUsername(typed);
  const before = authSession?.user?.user_metadata?.username || '';
  const fullName = String(data.get('fullName') || '').trim().slice(0, 60);
  const phone = String(data.get('phone') || '').replace(/[^\d+\-\s()]/g, '').trim().slice(0, 20);

  if (typed && !username) {
    showToast(sdT(['Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.', 'A username can only contain letters, numbers, dots, underscores, or hyphens.']));
    return;
  }

  // Kolom yang dikosongkan ikut disimpan kosong.
  const meta = { username, display_name: fullName, full_name: fullName, phone };

  authIsBusy = true;
  form.querySelector('.primary-button').disabled = true;

  try {
    const token = await getAccessToken();
    if (username && username !== before) {
      const free = await usernameFree(username, token);
      if (free !== true) {
        showToast(free === false ? usernameTakenText(username) : sdT(['Username belum bisa diperiksa. Coba lagi sebentar lagi.', 'The username could not be checked. Try again shortly.']));
        profileFormReady(form);
        return;
      }
    }
    const response = await authFetch('/auth/v1/user', {
      method: 'PUT',
      body: JSON.stringify({ data: meta }),
    }, token);

    mergeAuthUser(response?.user || response);
    if (before !== username) forgetUsername(before);
    authIsBusy = false;
    renderShell();
    showToast('Profil akun diperbarui.');
  } catch (error) {
    console.warn(error);
    profileFormReady(form);
    if (authSession) showToast(netProblem(error) || 'Gagal memperbarui profil.');
  }
}

// Belum tersimpan: isiannya dibiarkan supaya bisa diperbaiki.
function profileFormReady(form) {
  authIsBusy = false;
  form.querySelector('.primary-button').disabled = false;
  if (!form.isConnected) renderShell();
}

// Username lama tidak lagi menunjuk ke akun ini di perangkat ini.
function forgetUsername(username) {
  try {
    const key = 'miaw-tracker.username-map.v1';
    const map = JSON.parse(localStorage.getItem(key) || '{}');
    if (!username || map[username] !== authSession?.user?.email) return;
    delete map[username];
    localStorage.setItem(key, JSON.stringify(map));
  } catch { /* penyimpanan lokal bersifat opsional */ }
}

async function changeAccountPassword(form) {
  const data = new FormData(form);
  const password = String(data.get('password') || '');
  const confirmPassword = String(data.get('confirmPassword') || '');

  if (!allPwChecksPass(evaluatePassword(password))) {
    showToast('Password belum lolos semua kriteria.');
    return;
  }

  if (password !== confirmPassword) {
    showToast('Konfirmasi password tidak sama.');
    return;
  }

  authIsBusy = true;
  renderShell();

  try {
    const token = await getAccessToken();
    const response = await authFetch('/auth/v1/user', {
      method: 'PUT',
      body: JSON.stringify({ password }),
    }, token);

    mergeAuthUser(response?.user || response);
    accountPage = 'main';
    acctNewPwVisible = false;
    showToast('Password akun diperbarui.');
  } catch (error) {
    console.warn(error);
    showToast('Gagal mengganti password.');
  } finally {
    authIsBusy = false;
    renderShell();
  }
}

async function confirmAccountDeletion() {
  const typed = (dom.content.querySelector('#acctDelConfirm')?.value || '').trim().toLowerCase();
  if (typed !== 'ya, saya ingin hapus akun') {
    showToast('Ketik konfirmasi dengan tepat.');
    return;
  }

  await deleteAccount();
}

async function deleteAccount() {
  authIsBusy = true;
  renderShell();

  const leavingUid = authSession?.user?.id || '';
  // Hentikan sinkronisasi dulu, supaya data yang dihapus server tidak terkirim lagi dari sini.
  if (remoteSyncRunning) await withTimeout(remoteSyncRunning, 8000);
  clearTimeout(syncTimer);
  isApplyingRemoteState = true;

  // Server menghapus data lalu menjadwalkan identitasnya. Bila salah satunya gagal, berhenti di
  // sini supaya pengguna tidak diberi tahu akunnya terhapus padahal belum.
  try {
    if (leavingUid && remoteEnabled) {
      const token = await getAccessToken();
      if (!token) throw new Error('Sesi tidak tersedia.');
      const { response } = await fetchWithin('/api/schedule-deletion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
        },
        body: JSON.stringify({ userId: leavingUid }),
        cache: 'no-store',
      }, 45000);
      if (!response.ok) throw new Error(`schedule-deletion ${response.status}`);
    }
  } catch (error) {
    console.warn('schedule-deletion failed:', error);
    isApplyingRemoteState = false;
    authIsBusy = false;
    renderShell();
    if (authSession) showToast('Akun belum terhapus karena server tidak merespons. Coba lagi sebentar lagi.');
    if (canSyncRemote()) syncWithRemote();
    return;
  }

  await withTimeout(remindStop(true).catch((error) => console.warn(error)), 8000);
  nativeStop();

  // Perangkat lain ikut keluar, supaya tidak mengirim datanya lagi.
  try {
    const token = authSession?.access_token;
    if (token) await authFetch('/auth/v1/logout', { method: 'POST' }, token);
  } catch (error) {
    console.warn(error);
  }

  clearAuthSession();
  isApplyingRemoteState = false;
  removeUserDataFor(leavingUid);
  state = createFreshState();
  activeYear = runtimeYear;
  activeView = 'dashboard';
  activeMonth = new Date().getMonth();
  ensureYear(activeYear);
  storePut(STORAGE_KEY, state);
  clearPrivateMemory();
  authIsBusy = false;
  renderShell();
  showToast(sdT(['Data akunmu sudah dihapus. Identitasnya ikut terhapus dalam 1 sampai 2 hari.', 'Your data is deleted. Your identity will be deleted within 1 to 2 days.']));
}

async function cancelAccountDeletion() {
  authIsBusy = true;
  renderShell();
  try {
    const token = await getAccessToken();
    if (!token) return; // sesinya berakhir; layar masuk sudah menjelaskan
    // Nilai null menghapus tanda itu dari akun.
    await authFetch('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ data: { deletion_requested_at: null } }) }, token);
    const meta = { ...authSession.user.user_metadata };
    delete meta.deletion_requested_at;
    saveAuthSession({ ...authSession, user: { ...authSession.user, user_metadata: meta } });
    showToast(sdT(['Penghapusan dibatalkan. Akunmu aktif lagi.', 'Deletion canceled. Your account is active again.']));
  } catch (error) {
    console.warn(error);
    if (error.status === 401 || error.status === 403) endExpiredSession();
    else showToast(sdT(['Penghapusan belum bisa dibatalkan. Periksa internetmu, lalu coba lagi.', 'The deletion could not be canceled. Check your internet and try again.']));
  } finally {
    authIsBusy = false;
    renderShell();
  }
  await hydrateRemoteState();
}
