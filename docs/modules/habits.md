# Modul: Kebiasaan (`habits`)

File: `js/modules/habit-model.js` (data dan hitungan), `habit-analytics.js` (`renderHabitsTab`), `habit-today.js` (daftar hari ini, dialog ubah), `habit-times.js` (beberapa jam sehari), `habit-legacy.js` (tabel tanggal), `habit-copy.js` (salin bulan), `reminders.js` (jam dan pengingat) · CSS: `css/habits.css`, `css/habit-copy.css`

## Susunan halaman (ui163)
1. **Hari ini** (`habitTodayHtml`): kebiasaan yang jatuh hari ini, urut jam, bisa dicentang langsung. Mingguan dan bulanan yang bukan jadwalnya hari ini ada di bawahnya. Kebiasaan dengan beberapa jam menampilkan satu tombol centang per jam dan hitungan seperti 2/9. Harinya baru dihitung selesai (persentase, streak) setelah semua jamnya tercentang.
2. Daftar kebiasaan tanpa jam (`habitTimesFormHtml`), hanya bila ada.
3. **Tambah kebiasaan** (`details.habit-add`), terbuka sendiri bila bulan ini masih kosong.
4. Pengingat di HP, pilihan bulan, tabel tanggal, dan statistik.

## Centang
Kotak centang di Kebiasaan, Kegiatan Harian, dan Beranda memakai atribut yang sama, `data-habit-tick="<kategori>|<id>"` dan `data-iso`, dibuat oleh `habitTickAttr()` dan ditangani `habitTick()`. Kebiasaan masuk ke daftar kegiatan sebagai baris `src: 'kebiasaan'` dari `habitDayRows(iso)`; tidak ada data yang disalin.

## Ubah kebiasaan
Satu dialog (`openHabitEdit`, `data-action="edit-habit"`) untuk nama, jam, hari, poin, jeda, dan hapus. Tombol pensilnya selalu terlihat, juga di HP.

## Yang perlu diingat
- `habitScrollKeep()` / `habitScrollRestore()` menjaga posisi geser tabel dan form tambah yang sedang terbuka saat halaman digambar ulang, misalnya ketika data dari perangkat lain masuk.
- Kebiasaan yang dijeda tidak ikut `getAllHabits(month)`; pakai argumen kedua `true` bila perlu.
- "Mingguan lain" (`specificWeekly`) hanya ditawarkan bila sudah pernah dipakai. Datanya tidak diubah.
