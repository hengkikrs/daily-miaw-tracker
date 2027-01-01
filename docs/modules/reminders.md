# Pengingat kebiasaan

## Purpose
Tiap kebiasaan punya jam. Saat jamnya tiba, notifikasi muncul di HP walau aplikasi tertutup. Tombol **Mulai** lalu **Selesai** di notifikasi mencentang kebiasaan dan mencatat lama mengerjakannya, tanpa membuka aplikasi.

## Main files
| File | Isi |
|---|---|
| `public/js/modules/habit-times.js` | beberapa jam per kebiasaan: kolom jam di form, isi otomatis, centang per jam |
| `public/js/modules/reminders.js` | jam kebiasaan (daftar yang belum punya jam), panel pengingat, kirim jadwal, terapkan centang |
| `public/sw.js` | service worker: tampilkan notifikasi, tombol Mulai dan Selesai, antrean saat internet putus. Tidak menyimpan halaman (tanpa cache) |
| `public/manifest.webmanifest`, `public/icons/` | supaya bisa dipasang di layar HP (wajib untuk iPhone) |
| `api/push.js` | jembatan: memeriksa login Supabase, meneruskan ke Worker dengan token OIDC Vercel |
| `cloudflare/pengingat-worker.js` | jadwal tiap menit (cron), kirim Web Push, menampung centang |
| `cloudflare/pengingat-schema.sql`, `pengingat.wrangler.jsonc` | tabel D1 dan konfigurasi Worker |

## Alur
1. `remindTurnOn()` meminta izin, mendaftarkan browser, lalu `sync` mengirim alamat notifikasi + jadwal (`remindPlan()`).
2. Worker menghitung `next_at` tiap pengguna. Cron tiap menit: `queueDue` (yang jamnya tiba masuk `outbox`) → `sendQueue` (enkripsi RFC 8291, tanda tangan VAPID).
3. Tombol Mulai: `sw.js` mencatat waktunya di browser dan mengganti notifikasinya dengan yang punya Selesai.
4. Tombol Selesai: `sw.js` mengirim `check` dengan token bertanda tangan (tanpa login). Worker menyimpannya di tabel `checks`; **data utama di Supabase tidak pernah ditulis dari sini**.
5. Aplikasi mengambil `checks` saat dibuka atau kembali terlihat (`remindPull`), mencentang lewat `saveState()` biasa, dan baru meminta server menghapusnya (`ack`) setelah data utama tersimpan.

## Mulai dan Selesai (ui170)
- Browser tidak bisa menonaktifkan tombol notifikasi, jadi sebelum mulai tombol Selesai tidak ditampilkan. Browser juga tidak bisa menjalankan detik di dalam notifikasi: yang tampil jam mulainya, dan detiknya ada di aplikasi (tombol "Lihat detiknya" atau ketuk notifikasinya).
- Lama mengerjakan menempel di belakang token: `"<isi>.<tanda>.<detik>"`. `api/push.js` meneruskannya apa adanya, dan Worker menyimpannya di `checks.secs` (kosong bila centangnya tanpa Mulai). Angka di luar 1 detik sampai 24 jam dibuang, centangnya tetap diterima.
- Rata-rata dihitung di aplikasi dan ikut jadwal sebagai `avg` (detik), jadi yang tertulis di notifikasi adalah rata-rata saat aplikasi terakhir tersinkron.
- Hitungan yang berjalan dicatat `sw.js` di IndexedDB `miaw-pengingat`, store `mulai`. Aplikasi dan `sw.js` saling mengabari lewat pesan `start`, `run`, dan `runs`: dimulai, dibatalkan, atau diselesaikan di satu tempat langsung terlihat di tempat lain pada perangkat yang sama (`remindTellRun`, `remindStarted`).
- Layar dari notifikasi yang diketuk (`remindShowOpened`) punya Mulai, Selesai, dan "Centang tanpa waktu".

## Bentuk data
- `habit.times` = `["05:30", "07:30", …]` bila kebiasaan punya beberapa jam sehari (urut, paling banyak 18). `habit.time` selalu jam pertamanya, jadi versi lama aplikasi tetap berjalan.
- `habit.ticks` = `{ "<slot>|JJ:MM": true }`, jam yang sudah dicentang selama harinya belum lengkap. Begitu lengkap, `slots[slot]` menjadi `true` dan catatannya dibuang (`normalizeHabitTimes`). Ubah centang hanya lewat `habitSetDone()`.
- Di jadwal yang dikirim ke server, tiap jam menjadi satu baris dengan id `<id>@JJ:MM` (`remindPlanRows`), sehingga punya notifikasi dan centang sendiri.
- `habit.days` dan `habit.dates`: beberapa hari seminggu atau sebulan, lihat `docs/modules/habits.md`. Tiap hari menjadi satu baris dengan id `<id>@JJ:MM@<hari>`.
- `habit.time` = `"JJ:MM"`, `habit.day` = 0–6 (0 = Minggu) untuk mingguan, 1–31 untuk bulanan. Harian tidak memakai `day`. Keduanya tambahan, kebiasaan lama tanpa jam tetap sah tetapi tidak diingatkan.
- `state.remindOn` = ada perangkat yang memakai pengingat, jadi perangkat lain ikut mengirim perubahan jadwal.
- `monthData.emptied` = bulan sengaja dikosongkan (beda dengan bulan baru yang belum diisi).
- `monthData.copyAsk` = `true` bila kebiasaan baru ditambahkan di bulan kosong dan pengguna belum memilih nasib daftar bulan lalu, `false` sesudah memilih (salin atau "Tidak usah"). Tambahan, tidak perlu migrasi.
- `miaw-tracker.reminders.v1` (per akun) = perangkat ini menyalakan pengingat.

## Aturan jadwal
- Mingguan dihitung per 7 tanggal seperti di tabel. Server dan aplikasi Android menaruh hari yang tidak ada di sisa bulan (29–31) pada tanggal penutupnya; `remindPlanRows` menandai kotak seperti itu selesai, jadi tidak diingatkan.
- Tanggal 29–31 di bulan pendek jatuh pada hari terakhir.
- Selama `copyAsk` bernilai `true`, kebiasaan bulan lalu yang belum ada di bulan ini tetap diingatkan (`remindLeftBehind`).
- Bulan baru yang belum diisi memakai daftar bulan terakhir. Centang pertamanya menyalin seluruh daftar ke bulan itu (`habitFillFromPrev`).
- Yang sudah dicentang tidak diingatkan. Pengingat yang terlambat lebih dari 3 jam dilewati.

Jendela alarm di aplikasi Android memakai jadwal yang sama: `docs/modules/android.md`.

## Known risks
- **iPhone:** butuh iOS 16.4+ dan aplikasi dipasang di Layar Utama. Safari tidak menampilkan tombol di notifikasi web, jadi notifikasinya diketuk lalu Mulai dan Selesai ada di layar yang terbuka (`remindShowOpened`).
- Paket gratis Cloudflare: 10 ms CPU per jalan, jadi dibatasi 10 pengguna dan 10 notifikasi per menit (`USERS_PER_RUN`, `SEND_LIMIT`). Sisanya dikirim menit berikutnya, sampai batas terlambat 3 jam. Ukur ulang lewat log Worker sebelum menaikkannya.
- `VAPID_PRIVATE` diganti = semua perangkat harus menyalakan pengingat lagi.
- Nama kebiasaan dan jamnya tersimpan di D1. Dihapus saat akun dihapus (`off` + `all`).
- Worker hanya menghubungi layanan push resmi (`PUSH_HOSTS`).
