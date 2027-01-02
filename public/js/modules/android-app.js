// Tracker Daily — android-app
// Sambungan ke aplikasi Android (folder android/): alarm yang muncul sebagai jendela di layar,
// lengkap dengan tombol Mulai dan Selesai. Di dalam aplikasi tersedia window.MiawAndroid (Jembatan.java);
// di browser modul ini hanya menampilkan cara memasangnya. Penjelasan: docs/modules/android.md.
// Teks berpasangan [Indonesia, Inggris], dipilih lewat sdT() (self-dev.js).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

const ANDROID_APP_VERSION = 2; // versionCode APK di public/unduh; naikkan bersama android/app/build.gradle
const ANDROID_APK = '/unduh/miaw-tracker.apk';
const ANDROID_PACKAGE = 'id.my.daily_miaw_tracker';
const NATIVE_ASKED_KEY = 'miaw-tracker.alarm-asked.v1'; // ajakan menyalakan alarm sudah pernah tampil

const nativeBlobs = new Map(); // alamat blob: → Blob, supaya unduhan bisa diserahkan ke aplikasi
let nativeHeld = []; // centang yang sudah diterapkan di sini tetapi belum sampai di server

function nativeApp() { return window.MiawAndroid || null; }

function nativeState() {
  const status = JSON.parse(nativeApp().keadaan()) || {}; // kosong saat halaman latar sedang ditutup aplikasinya
  return { ...status, on: status.nyala && status.akun === authSession?.user?.id };
}

// Jangan mengirim jadwal kosong hanya karena data akun belum sempat dimuat.
function nativeReady() {
  return Boolean(nativeApp()) && isLoggedIn() && (!canSyncRemote() || remoteHydrated || (remoteSyncFailed && Boolean(syncRev)));
}

/* ================= Jadwal & centang ================= */
function nativeSend() {
  if (nativeReady() && nativeState().on) nativeApp().pasang(authSession.user.id, JSON.stringify(remindPlan().plan));
}

// Centang dari jendela alarm. Aplikasi baru melupakannya setelah sampai di server (nativeForget),
// karena halaman bisa ditutup sebelum sempat mengirim.
function nativePull() {
  if (!nativeReady()) return;
  const keyOf = (check) => `${check.habit}|${check.day}`;
  const held = new Set(nativeHeld.map(keyOf));
  const fresh = JSON.parse(nativeApp().centang(authSession.user.id)).filter((check) => !held.has(keyOf(check)));
  if (fresh.length) {
    remindApply(fresh, false);
    nativeHeld.push(...fresh);
  }
  nativeForget();
  nativeSend();
}

function nativeForget() {
  if (!nativeHeld.length || (canSyncRemote() && syncHasLocalChanges())) return;
  nativeApp().terima(JSON.stringify(nativeHeld));
  nativeHeld = [];
}

// Dipanggil setiap data utama selesai disinkronkan.
function nativeAfterSync() {
  if (!nativeApp()) return;
  nativePull();
  if (nativeApp().latar() && !syncHasLocalChanges()) nativeApp().beres();
}

function nativeStop() {
  if (!nativeApp()) return;
  nativeHeld = [];
  nativeApp().matikan();
}

function nativeLook() {
  const dark = getComputedStyle(document.documentElement).colorScheme.includes('dark');
  nativeApp().tampilan(APP_LANG === 'en' ? 'en' : 'id', dark);
}

/* ================= Dipanggil oleh aplikasi ================= */
// Aplikasi kembali ke depan, izin baru diberikan, atau ada centang baru.
function nativeResume() {
  // kembali dari browser tanpa menyelesaikan login Google
  if (authIsBusy && !isLoggedIn() && localStorage.getItem(OAUTH_VERIFIER_KEY)) {
    authIsBusy = false;
    renderAuthScreen();
  }
  nativePull();
  if (document.getElementById('nativeSheet')) nativeDrawSheet();
  refreshDay();
  if (isLoggedIn() && activeView === 'habits' && syncCanRender()) renderShell();
}

// Tombol kembali HP. Benar bila sudah ditangani di sini.
function nativeBack() {
  // semua dialog menutup bila latarnya diketuk; panduan awal menutup dengan Escape
  const layer = [...document.querySelectorAll('.doc-modal-wrap, .gs-backdrop, .ob-wrap')].pop();
  if (layer) {
    if (layer.classList.contains('ob-wrap')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    else layer.click();
    return true;
  }
  if (dom.sidebar.classList.contains('open')) { closeSidebar(); return true; }
  if (!isLoggedIn() || activeView === 'dashboard') return false;
  dashGoTo('dashboard');
  return true;
}

/* ================= Menyimpan berkas ================= */
// WebView tidak bisa mengunduh blob: dan data:, jadi isinya diserahkan ke aplikasi.
function nativeSaveClick(event) {
  const link = event.target.closest?.('a[download]');
  if (!link || !/^(blob|data):/.test(link.href)) return;
  event.preventDefault();
  const save = (dataUrl) => {
    const [head, body] = dataUrl.split(',');
    nativeApp().simpan(link.download || 'miaw-tracker', /^data:([^;,]+)/.exec(head)?.[1] || 'application/octet-stream', body);
  };
  if (link.href.startsWith('data:')) { save(link.href); return; }
  const reader = new FileReader();
  reader.onload = () => save(reader.result);
  reader.readAsDataURL(nativeBlobs.get(link.href));
}

function nativeWatchFiles() {
  const make = URL.createObjectURL.bind(URL);
  const drop = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (blob) => { const url = make(blob); nativeBlobs.set(url, blob); return url; };
  URL.revokeObjectURL = (url) => { nativeBlobs.delete(url); drop(url); };
  document.addEventListener('click', nativeSaveClick, true);
}

/* ================= Panel alarm (di dalam aplikasi) ================= */
const NATIVE_PERMITS = [
  ['notif', ['Notifikasi', 'Notifications'], ['Supaya alarm boleh berbunyi.', 'So the alarm is allowed to ring.']],
  ['jendela', ['Tampil di atas aplikasi lain', 'Appear on top of other apps'], ['Supaya jendela alarm muncul walau kamu sedang memakai aplikasi lain.', 'So the alarm window appears even while you use another app.']],
  ['kunci', ['Layar penuh saat HP terkunci', 'Full screen while locked'], ['Supaya alarm muncul tanpa membuka kunci.', 'So the alarm appears without unlocking.']],
  ['tepat', ['Alarm tepat waktu', 'Exact alarms'], ['Supaya alarm tidak terlambat.', 'So the alarm is not late.']],
];

function nativePermitsHtml(status) {
  const missing = NATIVE_PERMITS.filter(([key]) => !status[key]);
  if (!missing.length) return '';
  const blocked = missing.some(([key]) => key === 'jendela')
    ? `<details><summary>${sdT(['Tombol izinnya abu-abu?', 'Is the permission switch greyed out?'])}</summary><p>${sdT(['Android menahan izin ini untuk aplikasi yang dipasang dari luar Play Store. Ketuk Buka info aplikasi, ketuk titik tiga di kanan atas, pilih Izinkan setelan terbatas, lalu kembali ke sini.', 'Android holds this permission back for apps installed from outside the Play Store. Tap Open app info, tap the three dots at the top right, choose Allow restricted settings, then come back here.'])}</p>
        <button type="button" class="small-button" data-remind="app-permit" data-permit="info">${sdT(['Buka info aplikasi', 'Open app info'])}</button></details>`
    : '';
  return `<ul class="alarm-permits">${missing.map(([key, name, why]) => `<li>
      <span><b>${sdT(name)}</b><small>${sdT(why)}</small></span>
      <button type="button" class="primary-button" data-remind="app-permit" data-permit="${key}" aria-label="${sdT(['Izinkan', 'Allow'])}: ${sdT(name)}">${sdT(['Izinkan', 'Allow'])}</button>
    </li>`).join('')}</ul>${blocked}`;
}

// Beberapa merek HP menahan jendela dari aplikasi yang tidak sedang dibuka.
function nativeBrandTip(brand) {
  if (/xiaomi|redmi|poco/i.test(brand)) return ['Di HP Xiaomi, Redmi, dan POCO: buka info aplikasi, pilih Izin lainnya, lalu izinkan “Tampilkan jendela pop-up saat berjalan di latar belakang” dan “Tampilkan di layar kunci”. Nyalakan juga Mulai otomatis.', 'On Xiaomi, Redmi, and POCO: open app info, choose Other permissions, then allow “Display pop-up windows while running in the background” and “Show on Lock screen”. Turn on Autostart too.'];
  if (/oppo|realme|oneplus/i.test(brand)) return ['Di HP OPPO, realme, dan OnePlus: buka info aplikasi, pilih Penggunaan baterai, lalu izinkan aktivitas latar belakang dan peluncuran otomatis.', 'On OPPO, realme, and OnePlus: open app info, choose Battery usage, then allow background activity and auto launch.'];
  if (/vivo|iqoo/i.test(brand)) return ['Di HP vivo: buka info aplikasi, pilih Izin, lalu izinkan Pop-up latar belakang, Tampilkan di layar kunci, dan Mulai otomatis.', 'On vivo: open app info, choose Permissions, then allow Background pop-ups, Show on lock screen, and Autostart.'];
  if (/samsung/i.test(brand)) return ['Di HP Samsung: buka info aplikasi, pilih Baterai, lalu pilih Tidak dibatasi.', 'On Samsung: open app info, choose Battery, then choose Unrestricted.'];
  return ['Buka info aplikasi, pilih Baterai, lalu izinkan aplikasi ini berjalan tanpa dibatasi.', 'Open app info, choose Battery, then let this app run unrestricted.'];
}

const NATIVE_INTRO = ['Saat jamnya tiba, jendela alarm muncul di layar dengan bunyi dan getar, juga saat HP terkunci. Di jendela itu kamu tekan Mulai, lalu Selesai kalau sudah, supaya waktunya tercatat.', 'When it is time, an alarm window appears on the screen with sound and vibration, even while the phone is locked. In that window you press Start, then Done when you finish, so the time is recorded.'];

function nativePanelHtml() {
  const status = nativeState();
  const update = nativeApp().versi() < ANDROID_APP_VERSION
    ? `<p class="remind-note">${sdT(['Ada versi baru aplikasinya.', 'A new version of the app is available.'])} <a href="${ANDROID_APK}">${sdT(['Unduh', 'Download'])}</a></p>`
    : '';
  if (!status.on) {
    return `<section class="panel remind-panel"><h2>${uiIcon('bell')} ${sdT(['Alarm di HP ini', 'Alarm on this phone'])}</h2>
      <p>${sdT(NATIVE_INTRO)}</p>${update}
      <button type="button" class="primary-button" data-remind="app-on">${uiIcon('bell')} ${sdT(['Nyalakan alarm', 'Turn on the alarm'])}</button>
    </section>`;
  }
  const permits = nativePermitsHtml(status);
  return `<section class="panel remind-panel ${permits ? '' : 'is-on'}">
      ${permits
        ? `<h2>${uiIcon('bell')} ${sdT(['Alarm hampir siap', 'The alarm is almost ready'])}</h2><p>${sdT(['Ketuk Izinkan, nyalakan izinnya, lalu kembali ke sini.', 'Tap Allow, turn the permission on, then come back here.'])}</p>${permits}`
        : `<p class="remind-state">${uiIcon('bell')}<span>${sdT(['Alarm menyala di HP ini', 'The alarm is on for this phone'])}</span></p>`}
      ${update}
      <div class="remind-actions">
        <button type="button" class="small-button" data-remind="app-try" ${status.notif ? '' : 'disabled'}>${sdT(['Coba alarm', 'Try the alarm'])}</button>
        <button type="button" class="small-button" data-remind="app-permit" data-permit="suara">${sdT(['Atur bunyi', 'Change the sound'])}</button>
        <button type="button" class="small-button" data-remind="app-off">${sdT(['Matikan', 'Turn off'])}</button>
      </div>
      <details><summary>${sdT(['Alarmnya tidak muncul?', 'Is the alarm not appearing?'])}</summary>
        <p>${sdT(['Alarm mengikuti volume dering. Kalau HP disenyapkan atau mode Jangan Ganggu menyala, alarmnya tidak berbunyi.', 'The alarm follows the ring volume. It makes no sound while the phone is silent or Do Not Disturb is on.'])}</p>
        <p>${sdT(nativeBrandTip(status.merek))} ${sdT(['Nama menunya bisa sedikit berbeda.', 'Menu names may differ a little.'])}</p>
        <p>${sdT(['Pernah menyalakan pengingat lewat browser di HP ini? Matikan di sana supaya tidak muncul dua kali.', 'Did you turn on reminders in the browser on this phone? Turn them off there so you are not reminded twice.'])}</p>
        <button type="button" class="small-button" data-remind="app-permit" data-permit="info">${sdT(['Buka info aplikasi', 'Open app info'])}</button>
      </details>
    </section>`;
}

/* ================= Ajakan pertama ================= */
function nativeDrawSheet() {
  const status = nativeState();
  const permits = nativePermitsHtml(status);
  const done = status.on && !permits;
  document.getElementById('nativeSheet').innerHTML = `<div class="doc-modal" role="dialog" aria-modal="true" aria-labelledby="nativeSheetTitle" data-remind="keep" data-no-i18n>
    <span class="alarm-cat">${art('cat-wave')}</span>
    <h2 id="nativeSheetTitle">${done ? sdT(['Alarm siap', 'The alarm is ready']) : status.on ? sdT(['Beri izin alarm', 'Allow the alarm']) : sdT(['Nyalakan alarm?', 'Turn on the alarm?'])}</h2>
    <p>${done ? sdT(['Alarm akan muncul pada jam tiap kebiasaan. Coba dulu supaya tahu bentuknya.', 'The alarm appears at the time of each habit. Try it to see what it looks like.'])
      : status.on ? sdT(['Ketuk Izinkan, nyalakan izinnya, lalu kembali ke sini.', 'Tap Allow, turn the permission on, then come back here.']) : sdT(NATIVE_INTRO)}</p>
    ${status.on ? permits : ''}
    ${done ? `<button type="button" class="primary-button" data-remind="app-try">${sdT(['Coba alarm', 'Try the alarm'])}</button>` : ''}
    ${status.on ? '' : `<button type="button" class="primary-button" data-remind="app-on">${uiIcon('bell')} ${sdT(['Nyalakan alarm', 'Turn on the alarm'])}</button>`}
    <button type="button" class="secondary-button" data-remind="app-later">${status.on ? sdT(['Tutup', 'Close']) : sdT(['Nanti saja', 'Not now'])}</button>
  </div>`;
}

function nativeOffer() {
  if (!nativeReady() || nativeState().on || localStorage.getItem(scopedKey(NATIVE_ASKED_KEY)) || document.querySelector('[role="dialog"]')) return;
  localStorage.setItem(scopedKey(NATIVE_ASKED_KEY), '1');
  const sheet = document.createElement('div');
  sheet.id = 'nativeSheet';
  sheet.className = 'doc-modal-wrap remind-sheet';
  sheet.dataset.remind = 'app-later';
  document.body.appendChild(sheet);
  nativeDrawSheet();
  sheet.querySelector('.primary-button').focus();
}

/* ================= Di browser: cara memasang ================= */
function nativeIsAndroid() { return /Android/.test(navigator.userAgent); }

function nativeInstallHtml() {
  if (remindIsIos()) return '';
  if (!nativeIsAndroid()) {
    return `<p class="remind-note">${sdT(['Punya HP Android? Buka halaman ini di HP untuk memasang aplikasi dengan jendela alarm.', 'Have an Android phone? Open this page on it to install the app with an alarm window.'])}</p>`;
  }
  const steps = [
    ['Ketuk Unduh aplikasi. Kalau browser memperingatkan soal jenis berkas, pilih Tetap unduh.', 'Tap Download the app. If the browser warns about the file type, choose Download anyway.'],
    ['Buka berkas yang terunduh. Saat diminta, izinkan browser memasang aplikasi, lalu ketuk Pasang.', 'Open the downloaded file. When asked, allow the browser to install apps, then tap Install.'],
    ['Buka Miaw Tracker, masuk dengan akun yang sama, lalu ketuk Nyalakan alarm.', 'Open Miaw Tracker, sign in with the same account, then tap Turn on the alarm.'],
  ];
  return `<section class="panel remind-panel"><h2>${uiIcon('phone')} ${sdT(['Alarm yang muncul di layar', 'An alarm that appears on screen'])}</h2>
      <p>${sdT(['Browser hanya bisa menampilkan notifikasi. Dengan aplikasi Android Miaw Tracker, jendela alarm muncul di layar dengan bunyi, getar, serta tombol Mulai dan Selesai, juga saat HP terkunci.', 'A browser can only show notifications. With the Miaw Tracker Android app, an alarm window appears on the screen with sound, vibration, and Start and Done buttons, even while the phone is locked.'])}</p>
      <a class="primary-button" href="${ANDROID_APK}" download>${uiIcon('download')} ${sdT(['Unduh aplikasi', 'Download the app'])}</a>
      <details><summary>${sdT(['Cara memasang', 'How to install'])}</summary>
        <ol>${steps.map((step) => `<li>${sdT(step)}</li>`).join('')}</ol>
      </details>
      <details><summary>${sdT(['Pemasangan ditolak HP?', 'Does the phone refuse to install it?'])}</summary>
        <p>${sdT(['Sejak akhir September 2026, HP Android di Indonesia menahan aplikasi dari pembuat yang belum terdaftar di Google. Membukanya cukup sekali:', 'Since the end of September 2026, Android phones in Indonesia hold back apps from makers not registered with Google. You only unlock this once:'])}</p>
        <ol>${NATIVE_UNLOCK.map((step) => `<li>${sdT(step)}</li>`).join('')}</ol>
      </details>
    </section>`;
}

// Langkah resmi Google untuk aplikasi di luar toko: lihat docs/modules/android.md
const NATIVE_UNLOCK = [
  ['Buka Pengaturan, Tentang ponsel, lalu ketuk Nomor build 7 kali sampai mode pengembang aktif.', 'Open Settings, About phone, then tap Build number 7 times until developer mode is on.'],
  ['Buka Opsi pengembang, lalu izinkan aplikasi dari pengembang yang belum terverifikasi.', 'Open Developer options, then allow apps from unverified developers.'],
  ['Mulai ulang HP, buka kuncinya, lalu tunggu 1 hari.', 'Restart the phone, unlock it, then wait 1 day.'],
  ['Kembali ke pengaturan itu, konfirmasi dengan sidik jari atau PIN, lalu pilih izinkan tanpa batas waktu.', 'Go back to that setting, confirm with your fingerprint or PIN, then choose to allow it indefinitely.'],
  ['Buka lagi berkas yang terunduh, lalu pilih Tetap pasang.', 'Open the downloaded file again, then choose Install anyway.'],
];

/* ================= Kembali dari login Google ================= */
// Login Google dimulai di aplikasi tetapi selesai di browser, dan HP tidak otomatis kembali ke
// aplikasi. Kodenya hanya bisa dipakai di tempat login dimulai, jadi tawarkan jalan kembali.
function nativeOfferReturn(code) {
  if (nativeApp() || !nativeIsAndroid()) return false;
  const back = `intent://${location.host}/?code=${encodeURIComponent(code)}#Intent;scheme=https;package=${ANDROID_PACKAGE};end`;
  const sheet = document.createElement('div');
  sheet.id = 'nativeSheet';
  sheet.className = 'doc-modal-wrap remind-sheet';
  sheet.innerHTML = `<div class="doc-modal" role="dialog" aria-modal="true" aria-labelledby="nativeSheetTitle" data-no-i18n>
    <h2 id="nativeSheetTitle">${sdT(['Lanjutkan masuk', 'Continue signing in'])}</h2>
    <p>${sdT(['Akun Google sudah dipilih. Lanjutkan di tempat kamu mulai masuk.', 'Your Google account is chosen. Continue where you started signing in.'])}</p>
    <a class="primary-button" href="${escapeHtml(back)}">${uiIcon('phone')} ${sdT(['Buka aplikasi Miaw Tracker', 'Open the Miaw Tracker app'])}</a>
    <button type="button" class="secondary-button" data-remind="app-browser">${sdT(['Masuk di browser ini', 'Sign in on this browser'])}</button>
  </div>`;
  document.body.appendChild(sheet);
  sheet.querySelector('a').focus();
  return true;
}

/* ================= Tombol ================= */
function nativeAction(act, permit) {
  const app = nativeApp();
  if (act === 'app-browser') {
    document.getElementById('nativeSheet').remove();
    startGoogleLogin();
    return;
  }
  if (act === 'app-later') { document.getElementById('nativeSheet').remove(); return; }
  if (act === 'app-permit') { app.izin(permit); return; }
  if (act === 'app-try') {
    app.coba();
    showToast(sdT(['Alarm contoh muncul 5 detik lagi. Kunci HP atau buka aplikasi lain untuk mencobanya.', 'A sample alarm appears in 5 seconds. Lock the phone or open another app to try it.']));
    return;
  }
  if (act === 'app-on') {
    if (!nativeReady()) { showToast(sdT(['Data kamu belum selesai dimuat. Coba sebentar lagi.', 'Your data is still loading. Try again in a moment.'])); return; }
    app.pasang(authSession.user.id, JSON.stringify(remindPlan().plan));
    if (!nativeState().notif) app.izin('notif');
  }
  if (act === 'app-off') { app.matikan(); showToast(sdT(['Alarm dimatikan di HP ini.', 'The alarm is off for this phone.'])); }
  if (document.getElementById('nativeSheet')) nativeDrawSheet();
  renderShell();
}

// Dipanggil sekali dari init(), setelah data akun dimuat.
function nativeInit() {
  const app = nativeApp();
  if (!app) return;
  if (app.latar() && !canSyncRemote()) { app.beres(); return; }
  nativeWatchFiles();
  nativeLook();
  new MutationObserver(nativeLook).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'lang'] });
  // akun lain yang masuk di HP ini: alarm akun sebelumnya tidak boleh berbunyi
  if (isLoggedIn() && nativeState().nyala && !nativeState().on) app.matikan();
  nativePull();
  if (!app.latar()) nativeOffer();
}
