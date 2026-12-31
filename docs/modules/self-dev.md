# Modul: Pengembangan Diri (`metode`)

File: `public/js/modules/self-dev-data.js` (isi), `public/js/modules/self-dev.js` (perilaku), `public/css/self-dev.css` · Rilis: ui160

## Bentuk
- **Daftar metode** (`sdPage = 'list'`): 38 metode dalam beberapa kategori, pencarian, "Bingung mulai dari mana?" yang menyaring menurut keadaan, dan lembar yang bisa dilanjutkan.
- **Halaman metode** (`sdOpen('method', id)`): kegunaan, langkah, contoh, daftar lembar.
- **Lembar** (`sdOpen('sheet', id)`): isian metode, hasil hitung, lalu "Terapkan hasilnya".

## Menambah metode
Tambahkan satu objek ke `SD_METHODS`. Semua teks berupa pasangan `[id, en]` yang dibaca `sdT()`, tidak lewat kamus `public/locales`.
- `fields`: jenis `text`, `area`, `date`, `list`, `meters`, `why`. Lembar biasa cukup memakai ini.
- `layout`: `quad` (petak dua kolom) atau `board`.
- `tool`: ditentukan hanya bila butuh tampilan sendiri (Pareto, Ishikawa, matriks keputusan, roda kehidupan, time blocking, kartu Leitner, tantangan 30 hari, Pomodoro, napas).

## Menerapkan hasil
Baris tindakan bisa menjadi kegiatan harian; lembar tertentu bisa menjadi goal beserta langkahnya, kebiasaan harian, atau blok di Jadwal. Lembar juga bisa dikirim ke MiawAI sebagai pertanyaan.

## Penyimpanan
`miaw-tracker.selfdev.v1` (tersinkron, digabung per `id` + `updated`). Timer berjalan: `miaw-tracker.pomodoro.v1`, lokal saja. Sesi yang selesai dicatat pada lembar metode Pomodoro.

## Timer
`pomoTick()` dipanggil setelah tiap render dan tiap detik saat berjalan. Waktu dihitung dari jam selesai, jadi tetap benar setelah pindah tab atau muat ulang.
