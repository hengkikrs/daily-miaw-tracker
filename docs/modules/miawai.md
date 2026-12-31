# MiawAI

## Purpose
Chat AI: kirim prompt ke `/api/miawai-chat`, unggah berkas (maks 60k karakter per berkas), bubble/typing, markdown ringan.

## Main files
- Asal (sebelum refactor): `public/app.js` baris 6407-6596 (190 baris, 7 fungsi, 4 var)
- Nomor baris per file: `docs/symbol-index.md` (generated).
- File modul: `public/js/modules/miawai.js`

## Entry points
- `renderMiawAIView`
- `handleMiawFiles`

## Important functions
### Handler aksi / render
- `renderMiawAIView`
- `handleMiawFiles`

### Baca & tulis store
- (tidak ada)

### Helper internal
- `miawSiteContext`
- `miawBubble`
- `miawSimpleMarkdown`
- `miawSend`
- `miawScrollBottom`

## State and storage
- `miaw-tracker.state.v1 → sub-store: `
- State modul (var level-IIFE): lihat `docs/symbol-index.md` bagian section `miawai`

## DOM dependencies
- `miawChat`
- Registry elemen global: `dom` (di `core/02-runtime-dom.js`)

## Event dependencies
- `data-miaw-q (3x)`
- `data-action (3x)`
- `data-miaw-rmfile (1x)`
- Dispatch: `bindEvents()` (`events/20-bind-events.js`) → lihat `docs/navigation.md`

## Related modules
- `habit-analytics (14)`
- `core-bootstrap (8)`
- `auth+remote-sync (3)`
- `shell-router (2)`
- `goals (2)`
- `tasks+focus (1)`

## Safe editing guide
Render → `renderMiawAIView`; kirim → `miawSend`; berkas → `handleMiawFiles`; konteks data user → `miawSiteContext`.

## Known risks
Memanggil endpoint server-side `api/miawai-chat.js`. Prompt sengaja dipendekkan agar tidak timeout 60s — jangan panjangkan tanpa alasan.

## Penyedia AI (ui161)
Browser → `api/miawai-chat.js` (Vercel) → Worker `miawai` di Cloudflare → Workers AI.

- Model: Gemma 4 26B (utama) dan GLM 4.7 Flash (cadangan). Daftar model ada di tiga tempat dan harus sama: `MIAW_MODELS` (`habit-analytics.js`), `MODELS` (`api/miawai-chat.js`), `MODELS` (Worker).
- Jatah gratis: 10.000 neuron per hari untuk seluruh akun Cloudflare, diperbarui pukul 00.00 UTC. Satu tanya jawab biasa memakai sekitar 5-40 neuron.
- Tanpa kunci rahasia: Vercel mengirim token OIDC ke setiap function, dan Worker memeriksa tanda tangan, tim, serta proyeknya. Bila nama tim atau proyek Vercel berubah, ubah `TEAM` dan `PROJECT` di Worker.
- Pasang ulang Worker setelah mengubahnya: `npx wrangler deploy --config cloudflare/wrangler.jsonc`.
- Model Workers AI bisa dihentikan. Periksa https://developers.cloudflare.com/workers-ai/models/ bila MiawAI berhenti menjawab.
