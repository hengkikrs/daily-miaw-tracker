# Panel admin

## Purpose
Melihat akun yang terdaftar. Hanya membaca; tidak ada tombol untuk menghapus atau mengubah akun.

## Main files
- `public/js/modules/admin.js` (sub-halaman tab Akun, `accountPage = 'admin'`; bukan route sendiri, jadi tidak tersimpan di `selectedView`)
- `api/admin-accounts.js` (yang menentukan siapa admin dan satu-satunya sumber datanya)
- CSS: bagian "Panel admin" di `public/css/views.css`, selebihnya memakai kelas tabel Dokumen dan petak Proyek

## Siapa admin
Satu akun, atas permintaan pemilik. Syaratnya dua: email terverifikasi yang sidik jarinya (SHA-256) ada di `ADMIN_EMAIL_HASHES` di `api/admin-accounts.js`, dan sesinya dibuka lewat Google (klaim `amr` pada token berisi `oauth`). Sesi dengan password hanya melihat petunjuk untuk masuk lewat Google, supaya password yang bocor tidak membuka data semua pengguna. Mengganti admin berarti mengubah kode dan menayangkannya. `ADMIN_EMAILS` di Vercel (ui169) tidak dipakai lagi.

## Alur
1. Tab Akun dibuka → `adminCheck` bertanya `GET /api/admin-accounts?check=1`, sekali per akun selama halaman terbuka. Bila admin, tombolnya mengisi `#adminSlot` tanpa menggambar ulang halaman.
2. Tombol ditekan → `adminLoad` mengambil daftarnya. Ringkasan dan pencarian dihitung di browser.
3. Keluar atau ganti akun → `adminForget` lewat `clearPrivateMemory`; jawaban yang terlambat diabaikan (`adminJob`).

## Yang dikirim server
Nama, username, email, cara masuk, tanggal daftar, login terakhir, sudah verifikasi atau belum, sedang minta dihapus atau tidak. Nomor telepon, ID, dan isi tracker tidak dikirim. Paling banyak 10.000 akun.

## Safe editing guide
- Menyembunyikan tombol bukan penjagaan. Data baru untuk admin harus diperiksa di server (`adminEmail` dan `openedWithGoogle`).
- Jangan menyimpan daftar akun ke `localStorage` atau ke `state`: keduanya tertinggal di perangkat atau ikut sinkron.
- `name` dan `username` diisi pengguna sendiri: selalu lewat `escapeHtml`.
- `last_sign_in_at` adalah login terakhir, bukan terakhir memakai aplikasi.
