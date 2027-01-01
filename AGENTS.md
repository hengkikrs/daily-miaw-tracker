# AGENTS.md — Tracker Daily

Instruksi kerja untuk agen/AI (dan manusia) yang mengubah repo ini. Baca ini **sebelum** menyentuh kode.

## Apa ini
**Miaw Tracker** — SPA tracker personal (habit, task, goals, project, catatan, dokumen, laporan, AI assistant).
Lokasi: `/opt/tracker-daily` · Branch utama: `main` · Remote: `github.com/hengkikrs/tracker-daily`

## Stack aktual (jangan diasumsikan lain)
- **Vanilla JavaScript**, classic script di `public/js/**` (daftar resmi: `<script>` di `index.html`). **Bukan** React/Next/Vue/Svelte/TypeScript.
- **Urutan `<script>` di `index.html` adalah KONTRAK** (hasil topological sort dependency saat-load). Menambah/memindah file wajib memperbarui urutannya.
- `public/app.js` = shim 3 baris; jangan menambah kode di sana.
- **Tidak ada bundler, lint, test, atau typecheck.** Tidak ada dependency runtime.
- HTML statis `public/index.html`; `<script>` **classic** di akhir `<body>` (bukan `type="module"`); tidak ada inline handler.
- CSS, urutan muat: `styles.css` (struktur) → `theme.css` (token & gaya umum) → `css/art.css` (ilustrasi) → `css/views.css` (dashboard & halaman daftar) → `css/self-dev.css` (Pengembangan Diri, bantuan tab) → `css/landing.css` (halaman depan & masuk) → `css/habits.css` → `css/habit-copy.css`.
- Ilustrasi & ikon: `js/core/06c-art.js` → `art(nama, kelas)`, `habitArt(namaKebiasaan)`, `uiIcon(nama)`. Pakai ini, bukan emoji, untuk ikon antarmuka.
- Server lokal: `server.js` (HTTP native). Serverless: `api/admin-accounts.js`, `api/login-username.js`, `api/lookup-user.js` (sengaja mati), `api/miawai-chat.js`, `api/push.js`, `api/schedule-deletion.js`. Worker Cloudflare: `cloudflare/miawai-worker.js`, `cloudflare/pengingat-worker.js`.
- Supabase (Auth + tabel `tracker_daily_states`) — opsional; bila `remoteEnabled=false` aplikasi jalan penuh offline.
- Deploy: Vercel static + functions. `scripts/build-vercel-static.js` menyalin `public/` **rekursif** → subfolder `public/js/**` otomatis ikut.

## Struktur folder
```
public/      index.html, app.js, styles.css, theme.css, css/*, art/*, runtime-config.js (generated), cat-logo.svg
             js/…        ← tujuan pemecahan modul (lihat docs/architecture.md)
             sw.js (service worker pengingat), manifest.webmanifest, icons/*
api/         admin-accounts.js, login-username.js, lookup-user.js, miawai-chat.js, push.js, schedule-deletion.js
cloudflare/  miawai-worker.js, pengingat-worker.js (+ schema D1 & konfigurasi)
android/     aplikasi Android dengan jendela alarm (lihat docs/modules/android.md)
scripts/     write-config.js, build-vercel-static.js, sync-vercel-env.js
scripts/dev/ check-syntax.js, gen-symbol-index.js   (validator, bukan bagian build)
docs/        overview, architecture, navigation, storage, auth, symbol-index, modules/*, decisions/*
```
Struktur `public/js/**` yang direncanakan + pemetaan LOC: `docs/architecture.md`.

## Entry point & arsitektur
- `renderShell()` (`js/core/09-router.js`) = **router**: cabang `activeView` mengganti `#content`.
- `bindEvents()` (`js/events/20-bind-events.js`) = **satu delegasi event global** → handler `handle*Action` tiap modul.
- `showToast()` (`js/core/06-toast.js`) = notifikasi global.
- `init()` (`js/bootstrap/30-init.js`) = bootstrap, **dipanggil sekali di baris terakhir file itu**.
- Hanya 2 pemanggilan top-level: `migrateLegacyStores()` (`js/core/03-state.js`) dan `init();` (`js/bootstrap/30-init.js`).
- Peta lengkap: `docs/navigation.md`. Dependency lapisan: `docs/architecture.md`.

## Storage & sinkronisasi
- Semua akses lewat `scopedKey()` → kunci data jadi `<key>:<user-id>` saat login.
- Kunci: `miaw-tracker.state.v1` (state inti + sub-store dokumen; sub-store keuangan lama `transactions/accounts/budgets/savings/savingsTx/repHist` tidak dipakai lagi tetapi **jangan dihapus** tanpa persetujuan), `jadwal.v1`, `tasks.v1`, `goals.v1`, `proj-tracker.projects.v1`, `notes.v1`, `daily-tasks.v1` (+`.log`), `selfdev.v1` (lembar metode), `pomodoro.v1` (timer berjalan, tidak disinkronkan), `reminders.v1` (pengingat menyala di perangkat ini, tidak disinkronkan), `alarm-asked.v1` (ajakan alarm di aplikasi Android, tidak disinkronkan), `theme`, `auth-session.v1`, `client-id`, `oauth-verifier.v1`, `username-map.v1`.
- Remote: `queueRemoteSave` (debounce **150 ms**) → `syncWithRemote` → cek versi server → gabungkan per item (`syncMerge`, `js/core/05c-sync-merge.js`) → `saveRemoteState` (POST `?on_conflict=client_id`). **Jangan mengirim snapshot tanpa memeriksa versi server lebih dulu.** Detail: `docs/storage.md`.

## Auth
Supabase Auth: PKCE + Google OAuth, OTP, password login, refresh token, logout, hapus akun 24 jam (`api/schedule-deletion.js`).
`authFetch` (Auth/GoTrue), `supabaseFetch` (tabel REST), `getAccessToken` (refresh bila < 60 s). Detail: `docs/auth.md`.

## Lokasi dokumentasi
`docs/overview.md` · `docs/architecture.md` · `docs/navigation.md` · `docs/storage.md` · `docs/auth.md` · `docs/symbol-index.md` · `docs/modules/*.md` · `docs/prompts.md` (template prompt hemat token) · `docs/qa/report.md` · `docs/decisions/refactor-log.md` · `docs/refactor-audit.md`

## ATURAN HEMAT TOKEN (wajib)
1. **Do not read every module by default.** Baca hanya file modul yang relevan + `docs/navigation.md`.
2. **Search for the relevant symbol, action, selector, or storage key before reading source code.**
3. **Read only the relevant file or code range** (`read_file` dengan `offset`/`limit`; nomor baris ada di `docs/symbol-index.md`).
4. **Use `docs/` as a navigation map, but verify source code before modifying behavior.**
5. Jangan membaca ulang file yang sudah dipahami; gunakan ringkasan dokumen.
6. Jangan membuka semua hasil pencarian sekaligus; perluas pembacaan bertahap.
7. UI/CSS: cari class/fungsi yang relevan, jangan baca `styles.css` (±5.000 baris) seluruhnya.
8. Perubahan frontend tidak perlu membaca `api/`; perubahan API tidak perlu membaca modul UI lain.

## ATURAN PERUBAHAN (wajib)
1. **Do not modify unrelated modules.** Satu perubahan = satu modul.
2. **Do not change storage keys without an explicit migration plan.**
3. **Do not change authentication behavior during ordinary UI refactors.**
4. Jangan mengubah `api/` tanpa persetujuan eksplisit.
5. Jangan mengubah nama `data-action` / `data-view` / selector / route tanpa memperbarui semua pemanggil.
6. Jangan menambah listener ganda atau memanggil `init()` lebih dari sekali.
7. Jangan menambah bundler, framework, atau dependency runtime demi refactor.
8. **After each meaningful change, run the smallest relevant validation.**
9. **Do not claim a refactor is safe without validation.**
10. Bila perubahan menyentuh perilaku aplikasi → **berhenti dan minta persetujuan** (daftar STOP CONDITION di `docs/refactor-audit.md` §8).

## Perintah validasi
```bash
node scripts/dev/check-syntax.js      # kompilasi semua file + duplikat deklarasi top-level (exit 1 bila gagal)
node scripts/dev/check-theme.js       # guardrail warna: hex literal di luar token tema (exit 1 bila ada)
python3 scripts/dev/screenshot-cdp.py shot.png 1180 860   # screenshot via CDP langsung (bila capture harness timeout)
python3 scripts/dev/coverage_check.py # bukti tidak ada baris kode hilang/duplikat antar file
python3 scripts/gen-i18n-dict.py     # tulis ulang kamus EN dari public/locales/*.json
node scripts/dev/gen-symbol-index.js  # regenerasi docs/symbol-index.md setelah memindah kode
node --check public/app.js            # cek sintaks satu file
PORT=3999 node server.js              # jalankan lokal (http://localhost:3999)
npm run build                         # tulis public/runtime-config.js dari .env.local
npm run vercel:prebuild               # hasilkan .vercel/output (static + functions)
git diff --stat
```
Checklist validasi lengkap (17 route + storage + build): `docs/decisions/refactor-log.md`.

## Konvensi menulis kode
- Gaya saat ini: 2 spasi indent, `function` declaration (bukan class), string template untuk HTML, komentar bahasa Indonesia.
- Render = string HTML → `dom.content.innerHTML = ...`; jangan menambahkan framework virtual DOM.
- Dialog konfirmasi lewat `askConfirm()`, format tanggal lewat `dateLocale()` (`js/core/06-lang.js`), supaya ikut bahasa aktif. Tulisan pengguna tidak pernah diterjemahkan (`protectUserText`).
- Istilah antarmuka: Kegiatan (harian), Tugas (bagian proyek), Acara (jadwal), Kebiasaan, Goal, Langkah, Proyek, Metode. Jangan campur dengan Task/Project/Habit/Milestone.
- Simpan state lewat `save*` modul yang sudah memanggil `queueRemoteSave()`; jangan menulis `localStorage` langsung.
- `'use strict';` wajib di setiap file baru (menggantikan mode strict IIFE).
- Urutan `<script>` di `index.html` mengikuti urutan section asli app.js; `init()` harus tetap paling akhir. Naikkan query `?v=` saat mengubah aset.
