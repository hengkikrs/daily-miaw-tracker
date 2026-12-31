# Documents (Dokumen)

## Purpose
Hub berkas & tautan: unggah file (base64, limit 2 MB/berkas), simpan tautan, kategori, favorit, impor.

> Modul keuangan (Transaksi, Akun, Budget, Tabungan, Laporan Keuangan) dihapus pada ui150.
> Dokumen dulu satu kelompok dengan modul itu dan bernama `finance-documents.js`.

## Main files
- `public/js/modules/documents.js` (nomor baris: `docs/symbol-index.md`)

## Entry points
- `renderDocsView`, `renderDocModal`, `submitDocForm`, `handleDocAction`
- `handleDocSearch`, `handleDocFilePick`, `handleDocImport`
- `docRenderKeepForm` — gambar ulang tanpa membuang isian form yang belum disimpan

## State and storage
- Sub-store di `miaw-tracker.state.v1`: `state.documents`, `state.docCats`, `state.docSeeded`

## DOM dependencies
- `docForm`, `docImportInput`
- Registry elemen global: `dom` (di `core/02-runtime-dom.js`)

## Known risks
Dokumen menyimpan base64 di localStorage (risiko kuota). `data-l` pada sel tabel dipakai CSS sebagai label di layar HP.
