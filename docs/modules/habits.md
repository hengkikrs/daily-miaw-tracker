# Modul: Kebiasaan (`habits`)

File: `js/core/05-storage.js` (bentuk data), `js/modules/habit-analytics.js` (hitungan, `renderHabitsTab`), `habit-today.js` (daftar hari ini, dialog ubah), `habit-times.js` (beberapa jam sehari, menulis centang), `habit-days.js` (beberapa hari seminggu atau sebulan), `habit-timer.js` (Mulai, Selesai, dan rata-rata waktu), `habit-templates.js` (contoh kebiasaan per kategori), `habit-legacy.js` (tabel tanggal), `habit-copy-next.js` (salin bulan), `reminders.js` (jam dan pengingat) · CSS: `css/habits.css`, `css/habit-copy.css`

## Susunan halaman (ui165)
1. **Hari ini** (`habitTodayHtml`): kebiasaan yang jatuh hari ini, urut jam, bisa dicentang langsung. Mingguan dan bulanan yang bukan jadwalnya hari ini ada di bawahnya. Kebiasaan dengan beberapa jam menampilkan satu tombol centang per jam dan hitungan seperti 2/9. Harinya baru dihitung selesai (persentase, streak) setelah semua jamnya tercentang.
2. Daftar kebiasaan tanpa jam (`habitTimesFormHtml`), hanya bila ada.
3. **Contoh kebiasaan** (`habitTemplatesHtml`): terbuka sendiri bila belum pernah punya kebiasaan; selain itu lewat tombol "Pilih dari contoh kebiasaan". Daftarnya ada di `HABIT_TEMPLATES`.
4. **Tambah kebiasaan** (`details.habit-add`).
5. Pengingat di HP, pilihan bulan, tabel tanggal, dan statistik.

## Centang
Kotak centang di Kebiasaan, Kegiatan Harian, dan Beranda memakai atribut yang sama, `data-habit-tick="<kategori>|<id>"` dan `data-iso`, dibuat oleh `habitTickAttr()` dan ditangani `habitTick()`. Kebiasaan masuk ke daftar kegiatan sebagai baris `src: 'kebiasaan'` dari `habitDayRows(iso)`; tidak ada data yang disalin.

## Beberapa hari (ui165)
- Mingguan dan bulanan bisa punya beberapa hari: `habit.days` (`[1, 3]` = Senin dan Rabu, `[5, 20]` = tanggal 5 dan 20). `habit.day` selalu hari pertamanya.
- Tiap hari dicentang sendiri dan disimpan di `habit.dates` sampai satu minggu/bulan itu lengkap. Setelah lengkap, `slots[slot]` menjadi `true` dan catatannya dibuang. Aturan lengkap: `normalizeHabitDays()`.
- `habitDates()` adalah satu-satunya penentu tanggal terjadwal; dipakai daftar hari ini, tabel, statistik, dan jadwal pengingat.
- Sisa bulan tanggal 29–31 yang tidak memuat hari terpilih tidak dihitung dan tidak diingatkan.

## Waktu mengerjakan (ui170)
- Di kartu "Hari ini" tiap kebiasaan punya **Mulai** dan **Selesai**. Selesai terkunci sampai Mulai ditekan; setelah itu detiknya berjalan dan ada **Batal**. Selesai mencentang seperti kotak centang biasa (`habitSetDone`).
- `habit.run["<tanggal>"]` = waktu Mulai ditekan (milidetik). `habit.spent["<tanggal>"]` = lama mengerjakan (detik). Bila jamnya beberapa, kuncinya `"<tanggal>|JJ:MM"`. Keduanya ikut sinkron, jadi bisa dimulai di laptop dan diselesaikan di HP.
- Kotak centang tetap bisa dipakai tanpa Mulai; centang seperti itu tidak punya waktu dan tidak ikut rata-rata. Bila hitungannya sedang berjalan, kotak centang menyelesaikannya.
- **Rata-rata** (`habitAverage`) = semua waktu yang tercatat, dibagi jumlahnya, dari semua bulan. Tiap bulan punya daftar sendiri, jadi kebiasaan yang sama dikenali dari kategori dan nama (`habitNameKey`). Mengganti nama memutus rata-rata dari bulan sebelumnya.
- Membatalkan centang membuang waktunya. Mulai yang tidak diselesaikan dalam 24 jam dibuang. Keduanya dirapikan `normalizeHabitSpent()`, yang juga berjalan setelah penggabungan antar perangkat.
- Hitungan yang dimulai kemarin tampil di kartu "Masih berjalan" dan dicatat di tanggal mulainya.

## Persentase (ui166)
- Persentase bulan = centang dibagi **semua jadwal sebulan penuh**, termasuk tanggal yang belum tiba, berbobot poin (`calculateMonthStats().average`). Satu angka ini dipakai riwayat bulan, Beranda, Perkembangan, grafik tahunan, dan laporan. Jangan membuat hitungan kedua.
- `started` = bulan sudah berjalan dan berisi kebiasaan; selain itu tampil "–" dan tidak ikut rata-rata.
- Tampilkan lewat `habitPercent()`: di bawah 10% memakai satu desimal, dan 100% hanya bila semuanya tercentang.

## Ubah kebiasaan
Satu dialog (`openHabitEdit`, `data-action="edit-habit"`) untuk nama, jam, hari, poin, jeda, dan hapus. Tombol pensilnya selalu terlihat, juga di HP.

## Yang perlu diingat
- `habitScrollKeep()` / `habitScrollRestore()` menjaga posisi geser tabel dan form tambah yang sedang terbuka saat halaman digambar ulang, misalnya ketika data dari perangkat lain masuk.
- Kebiasaan yang dijeda tidak ikut `getAllHabits(month)`; pakai argumen kedua `true` bila perlu.
- "Mingguan lain" (`specificWeekly`) hanya ditawarkan bila sudah pernah dipakai. Datanya tidak diubah.
