# Storage & Sinkronisasi

## Aturan emas
1. **Jangan ubah nama kunci, bentuk data, atau `SCHEMA_VERSION`** tanpa rencana migrasi.
2. Semua akses data pengguna lewat `scopedKey()` (fungsi, bukan literal) → jangan pernah menulis `localStorage.setItem('miaw-tracker.x')` langsung.
3. Setelah menulis state, panggil `saveState()` / `save*()` modul (yang sudah memanggil `queueRemoteSave()`).

## Scoping per akun
```
scopedKey(key) = authSession?.user?.id ? `${key}:${authSession.user.id}` : key
```
- Belum login → kunci tanpa suffix. Sudah login → `:<user-id>` (data tiap akun terpisah).
- `applyUserScope()` (L161–205) dipakai saat login/logout untuk memuat ulang state akun + mereset state UI (task/goal/proj/note/jadwal), lalu `ensureYear()` + `saveState()`.
- `removeUserDataFor(uid)` (L207) menghapus kunci ber-suffix user tersebut.
- `migrateLegacyStores()` (L214, **dipanggil top-level di L225**) mengadopsi kunci lama tanpa suffix ke akun yang login pertama kali.

## Kunci storage
| Kunci | Isi | Modul |
|---|---|---|
| `miaw-tracker.state.v1` | state inti + **sub-store**: `state.documents`, `state.docCats`, `state.years` (habit) | semua; khususnya finance |
| `miaw-tracker.jadwal.v1` | daftar event jadwal | Schedule |
| `miaw-tracker.tasks.v1` | task/subtask + activity log | Tasks |
| `miaw-tracker.goals.v1` | goals + milestone. | Goals |
| `proj-tracker.projects.v1` | project + task project (perhatikan prefix `proj-tracker`, bukan `miaw-tracker`) | Projects |
| `miaw-tracker.notes.v1` | catatan (HTML tersanitasi) | Notes |
| `miaw-tracker.daily-tasks.v1` | kegiatan sekali (satu tanggal) | Daily Tasks |
| `miaw-tracker.daily-tasks.v1.log` | log centang rutinitas (streak) | Daily Tasks |
| `miaw-tracker.daily-tasks.v1.routines` | daftar rutinitas kustom (dibuat hanya setelah user mengubah daftar) | Daily Tasks |
| `miaw-tracker.selfdev.v1` | lembar metode Pengembangan Diri: `{ id, method, title, data, done, createdAt, updated }` | Self Dev |
| `miaw-tracker.pomodoro.v1` | timer Pomodoro yang sedang berjalan; hanya di perangkat ini, tidak ikut sinkron | Self Dev |
| `miaw-tracker.reminders.v1` | perangkat ini menyalakan pengingat; hanya di perangkat ini, tidak ikut sinkron | Reminders |
| `miaw-tracker.alarm-asked.v1` | ajakan menyalakan alarm sudah pernah tampil di aplikasi Android ini; tidak ikut sinkron | Android |
| `miaw-tracker.sync-base.v1` (+`.rev`) | catatan versi server terakhir, untuk menggabungkan data antar perangkat | core/sync-merge |
| `miaw-tracker.theme` | tema terang/gelap (**tidak** di-scope) | core/theme |
| `miaw-tracker.auth-session.v1` | sesi Supabase (**tidak** di-scope) | auth/session |
| `miaw-tracker.client-id` | id klien anonim sebelum login | core/state |
| `miaw-tracker.oauth-verifier.v1` | PKCE verifier saat alur Google | auth/oauth |
| `miaw-tracker.username-map.v1` | peta username → email (login username instan) | auth |

`DATA_STORE_KEYS` = 15 kunci (termasuk 2 kunci `sync-base`, `selfdev.v1`, `pomodoro.v1`, `reminders.v1`): `state.v1`, `jadwal.v1`, `tasks.v1`, `goals.v1`, `miaw-tracker.projects.v1` (varian lama), `proj-tracker.projects.v1`, `notes.v1`, `daily-tasks.v1`, `daily-tasks.v1.routines`, `daily-tasks.v1.log` — semuanya ikut `migrateLegacyStores()` dan `removeUserDataFor()` (terverifikasi audit 2026-09-19).

## Baca/tulis state
- `loadState()` (L437): parse `scopedKey(STORAGE_KEY)`; valid bila `schemaVersion === SCHEMA_VERSION (1)` **dan** ada `years`; jika tidak → `createFreshState()`.
- `saveState()` (L450): menyelaraskan `state.selectedYear/selectedView/selectedMonth/openNavGroups` dari variabel runtime, `localStorage.setItem(scopedKey(STORAGE_KEY), …)`, lalu `queueRemoteSave()`.
- `readStoreJson(key, fallback)` (L460): baca store terpisah dengan fallback aman.
- `buildStoresPayload()` (L469): `{ jadwal, goals, projects, notes, dailyTasks, dailyLog, dailyRoutines, selfDev, savedAt }`.
- `applyStoresPayload(stores)` (L483): menulis balik store-store tersebut via `scopedKey`.
- Store terpisah per modul: `loadDailyTasks/saveDailyTasks`, `loadJadwalEvents/saveJadwalEvents`, `loadTasks/saveTasks`, `loadGoals/saveGoals`, `loadProjects/saveProjects`, `loadNotes/saveNotes`.
- `state.helpClosed` (daftar tab yang penjelasannya sudah ditutup) dan `state.hideStart` (kartu "Mulai dari sini" disembunyikan) serta `state.dashMore` (statistik Beranda dibuka) hidup di `state` inti.
- Kebiasaan punya `time`, `day`, `times` dan `ticks` bila jamnya lebih dari satu, `days` dan `dates` bila harinya lebih dari satu, `run` dan `spent` bila dikerjakan dengan Mulai dan Selesai (lihat `docs/modules/habits.md`), dan `state.remindOn` menandai pengingat dipakai (lihat `docs/modules/reminders.md`).
- Dokumen (`ensureDocStore`) tidak memakai kunci sendiri: sub-store-nya hidup di dalam `state` lalu ikut `saveState()`.
- Data keuangan lama (`state.transactions`, `state.accounts`, `state.budgets`, `state.savings`, `state.savingsTx`, `state.repHist`, `goal.savingsId`) tidak dibaca lagi sejak ui150, tetapi tetap ikut tersimpan & tersinkron. Menghapusnya perlu persetujuan pemilik.

## Remote sync (Supabase) — hanya aktif bila `remoteEnabled`
`remoteEnabled = Boolean(supabaseConfig.url && supabaseConfig.key && supabaseConfig.table)` (dari `window.MIAW_TRACKER_CONFIG`, hasil `npm run build`).
`canSyncRemote() = remoteEnabled && authSession.access_token && authSession.user.id`.

**Prinsip (ui150):** server tidak pernah ditimpa sebelum versinya diperiksa, dan perubahan digabung per item, bukan per snapshot.

1. `state.__stores.savedAt` adalah penanda versi baris di server.
2. `syncBase` = bentuk ringkas data yang terakhir disepakati dengan server (teks panjang jadi sidik jari, centang jadi `0/1`), `syncRev` = versinya. Disimpan di `miaw-tracker.sync-base.v1` + `.rev`.
3. Ada perubahan lokal bila data sekarang ≠ `syncBase` (`syncHasLocalChanges()`), jadi suntingan offline, saat muatan pertama, atau sebelum tab ditutup tetap terdeteksi tanpa penanda tambahan.

| Fungsi | Perilaku |
|---|---|
| `queueRemoteSave()` | Dipanggil tiap `save*()`; debounce 150 ms; hanya lanjut bila memang ada perubahan (pindah halaman tidak dihitung) |
| `syncWithRemote()` | Satu sinkronisasi dalam satu waktu. GET versi → bila berbeda GET penuh + `applyRemoteState` → kirim bila ada perubahan lokal. Gagal: toast sekali, coba lagi tiap 30 dtk / saat online / saat kembali ke tab |
| `saveRemoteState(exists, seen)` | ui168: `PATCH` hanya bila versi di server masih yang tadi dilihat, atau `POST` tanpa menimpa bila barisnya belum ada. Bila perangkat lain lebih dulu menyimpan, `runRemoteSync()` mengulang dari GET (paling banyak 5 kali) |
| `syncMerge(base, lokal, server)` | Gabung 3 arah: item ber-`id`, field objek, centang per hari, dan daftar teks. Bentrok pada field yang sama: `updatedAt`/`updated` terbaru, selain itu perangkat ini. Penghapusan diikuti kecuali sisi lain mengubah item itu |
| `applyRemoteState()` | Tulis hasil gabungan; tampilan (`selectedView` dkk.) tetap milik perangkat; tidak menggambar ulang saat pengguna mengetik |
| `sendPendingBeforeHide()` | Saat tab ditutup: `PATCH … &state->__stores->>savedAt=eq.<versi>` + `keepalive`, jadi server menolak bila datanya sudah berubah |
| `hydrateRemoteState()` | Muatan pertama setelah buka/masuk |

Perangkat tanpa catatan versi (baru, atau dari versi lama aplikasi) mengikuti data server, sama seperti perilaku sebelumnya.

### Penyimpanan browser penuh (ui167)
- Semua store dibaca lewat `storeRead()` dan ditulis lewat `storeSave()` (perubahan pengguna) atau `storePut()` (hasil sinkronisasi), jangan langsung ke `localStorage`.
- Tulisan yang ditolak: catatan versi dilepas dulu, dicoba lagi, lalu dipegang di memori (`storeHeld`). Isinya tetap tampil dan tetap terkirim ke akun, dan pengguna selalu diberi tahu. `storeFlush()` memindahkannya ke browser begitu ada ruang.
- Bila catatan versi tidak muat padahal ada perubahan yang belum terkirim, `sync-base.v1.rev` berisi `belum-terkirim`. Saat dibuka lagi semua isi digabung, tidak ada yang dianggap dihapus.

Keluar akun: perubahan tertunda dikirim dulu. Bila gagal, data akun **tidak** dihapus dari perangkat dan digabung saat masuk lagi.

## Cadangan manual (`js/modules/backup.js`)
Tab Ekspor & Laporan: **Unduh cadangan** menulis `syncSnapshot()` ke berkas JSON. **Pulihkan dari file** memeriksa bentuknya, meminta konfirmasi, lalu menggabung lewat `syncMerge(undefined, sekarang, cadangan)`: item yang hilang kembali, data yang ada tidak dihapus. Kolom teknis dari file disaring dulu oleh `backupClean()` karena kolom itu dipakai langsung di HTML; nama kolomnya dicocokkan utuh, dan isian lembar Pengembangan Diri dibiarkan apa adanya. Isi catatan disaring `sanitizeNoteHtml()` saat dipulihkan dan saat ditampilkan.

Klien versi lama yang belum mengenal `selfDev` tidak menghapusnya: kunci yang tidak ada di server dianggap "belum tahu", bukan "dihapus".

## Validasi yang relevan
- Uji baseline membuktikan penulisan 7 kunci ber-scope (`…:audit-user`) dan tidak ada kunci tak ber-scope yang bocor saat login.
- Untuk menguji offline: biarkan `supabaseUrl`/`supabaseKey` kosong di `runtime-config.js` → `remoteEnabled=false` (perilaku normal aplikasi di lingkungan dev).
