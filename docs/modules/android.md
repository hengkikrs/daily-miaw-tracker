# Aplikasi Android dan jendela alarm

## Purpose
Browser di HP tidak boleh membuka jendela di atas aplikasi lain. Aplikasi Android membungkus situs (WebView) dan menambah alarm: saat jam sebuah kebiasaan tiba, jendela dengan bunyi, getar, serta tombol Mulai dan Selesai muncul di layar, juga saat HP terkunci.

## Main files
| File | Isi |
|---|---|
| `public/js/modules/android-app.js` | sisi situs: kirim jadwal, terima centang, panel izin, tombol kembali, simpan berkas, cara memasang di browser |
| `android/app/src/main/java/…/Jembatan.java` | `window.MiawAndroid`, satu-satunya penghubung situs dan aplikasi |
| `Alarm.java` | menjadwalkan, membunyikan, menunda, mencatat centang |
| `Jadwal.java` | menghitung jatuh tempo. **Harus sama dengan `slotOn`/`habitsOf`/`nextDue` di `cloudflare/pengingat-worker.js`** |
| `AlarmActivity.java`, `res/layout/alarm.xml`, `baris.xml` | jendela alarm |
| `SinkronJob.java` | membuka situs tanpa tampilan untuk menyimpan centang dan mengambil jadwal terbaru |
| `Catatan.java` | semua yang disimpan di HP (SharedPreferences `miaw`) |
| `MainActivity.java`, `Halaman.java`, `Izin.java` | layar situs, aturan WebView, izin Android |
| `public/unduh/miaw-tracker.apk` | hasil jadi yang diunduh pengguna |
| `public/.well-known/assetlinks.json` | bukti bahwa aplikasi dan situs milik orang yang sama (login Google kembali ke aplikasi) |

## Alur
1. Pengguna mengetuk **Nyalakan alarm** → `MiawAndroid.pasang(akun, jadwal)`. Jadwalnya `remindPlan().plan`, bentuk yang sama dengan yang dikirim ke server pengingat. Kebiasaan dengan beberapa jam menjadi beberapa baris (`<id>@JJ:MM`).
2. `Alarm.jadwalkan` memasang satu `AlarmManager.setAlarmClock` untuk jatuh tempo terdekat. HP menyala ulang, jam diubah, atau aplikasi diperbarui: `AlarmReceiver` memasangnya lagi.
3. `Alarm.periksa` mencari semua yang jatuh tempo sejak pemeriksaan terakhir, lalu `bunyikan`: notifikasi berbunyi (berulang, 1 menit) dan `AlarmActivity`.
4. **Mulai** mencatat jam mulainya dan menampilkan notifikasi dengan detik berjalan (`setUsesChronometer`). **Selesai** terkunci sebelum Mulai ditekan. Selesai dicatat di HP bersama lamanya (`secs`), lalu `SinkronJob` membuka situs di latar. Situs mengambilnya lewat `nativePull()` → `remindApply()` → sinkron biasa. Aplikasi baru melupakannya setelah `terima()`, dan situs baru memanggil `terima()` setelah centangnya sampai di server (`nativeForget`).
5. **10 menit lagi** memasang alarm ulang. **Tutup** menyisakan notifikasi senyap yang masih bisa dicentang.

`SinkronJob` juga berjalan tiap 6 jam, supaya jam yang diubah dari komputer sampai ke HP.

## Aturan
- `pasang` tidak boleh dipanggil sebelum data akun termuat (`nativeReady`), karena jadwal kosong akan mematikan semua alarm.
- Keluar akun memanggil `nativeStop()`. Centang yang belum tersimpan tetap ditahan untuk akunnya.
- Alarm memakai volume dering, jadi HP yang disenyapkan tetap senyap. Bunyinya diatur lewat kanal notifikasi Android (tombol Atur bunyi).
- Terlambat lebih dari 10 menit: notifikasi senyap saja. Lebih dari 3 jam: dilewati.
- Jam baru dari kebiasaan yang sama menggantikan pengingat jam sebelumnya, supaya notifikasi tidak menumpuk.
- Mesin WebView yang mogok dua kali dalam semenit tidak dimuat ulang lagi; layar "Coba lagi" ditampilkan.
- Sentuhan 0,7 detik pertama diabaikan, supaya ketikan di aplikasi lain tidak menekan Selesai tanpa sengaja.

## Membangun
**Lewat GitHub** (`.github/workflows/android.yml`): kirim perubahan ke cabang `android-*`, atau tekan Run workflow di tab Actions.
1. `uji`: membangun aplikasinya, lalu `android/uji/jalankan.py` menjalankannya di emulator dengan situs dan akun karangan dari `android/uji/server.js`. Hasilnya ada di catatan pemeriksaan, gambarnya di berkas `hasil-uji`.
2. `rilis`: menandatangani dengan rahasia repo `MIAW_KEYSTORE_BASE64` (isi berkas `.jks` dalam base64) dan `MIAW_KEYSTORE_PASS`, lalu mencocokkan sidik jarinya dengan `assetlinks.json`. Hasilnya berkas `miaw-tracker`. Tanpa rahasia itu, langkah ini dilewati.

Sesudah dicoba di HP, taruh APK-nya di `public/unduh/miaw-tracker.apk` dan naikkan `ANDROID_APP_VERSION` dalam satu commit. Alur ini hanya boleh membaca repo dan tidak berjalan untuk pull request, supaya rahasianya tidak bisa dipakai orang lain.

**Di komputer sendiri:** butuh JDK 17+, Android SDK 35, dan Gradle 8.13+.

```bash
cd android
MIAW_KEYSTORE=/alamat/miaw-tracker.jks MIAW_KEYSTORE_PASS=... gradle assembleRelease
cp app/build/outputs/apk/release/app-release.apk ../public/unduh/miaw-tracker.apk
```

- **Kunci tanda tangan tidak ada di repo.** Pemilik menyimpannya. Tanpa kunci yang sama, HP menolak pembaruan dan `assetlinks.json` harus diganti.
- Versi baru: naikkan `versionCode` di `android/app/build.gradle` dan `ANDROID_APP_VERSION` di `android-app.js` bersama-sama. Aplikasi lama lalu menampilkan tautan unduh.
- Perubahan situs tidak perlu APK baru. APK baru hanya untuk perubahan di folder `android/`.

## Known risks
- Sejak 30 September 2026 Android di Indonesia menahan aplikasi dari pembuat yang belum terdaftar. Pengguna perlu membuka setelan khusus sekali, dengan masa tunggu 1 hari ([penjelasan Google](https://android-developers.googleblog.com/2026/03/android-developer-verification.html)). Jalan lain: pemilik mendaftarkan diri dan nama paket di Android Developer Console.
- Xiaomi, OPPO, vivo, dan realme menahan jendela dan mulai otomatis secara bawaan. Petunjuk per merek ada di `nativeBrandTip`.
- Google menolak login di dalam WebView. Login Google dibuka di browser. Kembalinya otomatis lewat App Link hanya bila `assetlinks.json` tayang sebelum aplikasi dipasang **dan** alamat resmi terdaftar di Supabase (lihat `docs/auth.md`). Selain itu `nativeOfferReturn` menampilkan tombol ke aplikasi; tautannya menyebut nama paket, jadi tetap jalan walaupun App Link belum terverifikasi.
