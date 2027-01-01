# Auth & Session

Semua auth memakai **Supabase Auth**; kunci rahasia tidak pernah masuk browser (hanya anon/publishable key dari `runtime-config.js`, plus endpoint server-side di `api/`).

## Aliran
```
boot → loadAuthSession()  (L518)
        ├─ valid (access_token + refresh_token + user.id) → body tanpa kelas 'auth-required',
        │     renderAuthPanel(), dan (bila remoteEnabled) hydrateRemoteState()
        └─ tidak ada → renderAuthScreen() → form login/daftar
login sukses → completeLogin()/saveAuthSession() → applyUserScope() → muat data akun → renderShell()
logout → logoutAuth() (L7238) → clearAuthSession() → applyUserScope() (scope tanpa user)
```

## Fungsi kunci
| Fungsi | Baris | Catatan |
|---|---|---|
| `loadAuthSession` | L518 | Menerima sesi hanya bila `access_token` **dan** `refresh_token` **dan** `user.id` ada |
| `saveAuthSession` | L528 | Menulis `miaw-tracker.auth-session.v1`, mengisi `expires_at` (default `expires_in`/3600), menghapus kelas `auth-required`, mengosongkan `#authScreen`, `renderAuthPanel()` |
| `clearAuthSession` | L539 | `authSession = null`, mereset `remoteHydrated`/`remoteSaveQueued`, hapus kunci sesi, `renderAuthPanel()` |
| `mergeAuthUser` / `completeLogin` | L558 / L574 | Menyatukan user + memicu `applyUserScope()` & sinkron ulang |
| `authFetch(path, options, token = supabaseConfig.key)` | L722 | Fetch ke Supabase Auth/GoTrue; melempar `Error` dengan pesan dari `msg/message/error_description/error`. **Tidak** dipakai untuk tabel data |
| `refreshAuthSession` | L745 | Pakai `refresh_token` untuk memperbarui sesi |
| `getAccessToken` | L765 | Refresh lebih dulu bila `expires_at - now < 60s`, lalu kembalikan `access_token` |
| `supabaseFetch` | L774 | Akses tabel REST (`apikey` + `Authorization: Bearer <accessToken>`); `null` bila `canSyncRemote()` false; 204/body kosong → `null` |
| `startGoogleLogin` / `consumeOAuthCallback` / `consumeOAuthHash` / `clearAuthHash` | L609 / L632 / L673 / L706 | PKCE + OAuth Google; verifier disimpan di `miaw-tracker.oauth-verifier.v1` |
| `pkceChallenge` | L604 | code_verifier → code_challenge |
| `startOtpCountdown` / `otpRemainingSeconds` | L710 / L591 | Cooldown kirim ulang OTP (`OTP_RESEND_SECONDS = 60`) |
| `renderAuthScreen` / `renderAuthPanel` | L1182 / L1275 | Dua mode: layar penuh (belum login) dan panel akun di topbar |
| `loginWithPassword` / `signupWithPassword` / `resendSignupOtp` / `verifyAuthOtp` | L7061 / L7098 / L7155 / L7185 | Alur password + OTP Supabase |
| `savedUsernameEmail` / `usernameSession` | ui167 | Login dengan username: email dari cache lokal `miaw-tracker.username-map.v1` bila didaftarkan di perangkat ini, selain itu `POST /api/login-username` mencocokkan password di server dan menjawab sesi |
| `clearPrivateMemory` | ui167 | Membuang obrolan MiawAI, hasil AI, pencarian, dan isian di memori. Dipanggil `applyUserScope`, `logoutAuth`, `confirmAccountDeletion`; variabel halaman baru yang berisi data pengguna harus ditambahkan di sini |
| `logoutAuth` | L7238 | Keluar + reset scope |
| `updateAccountProfile` / `changeAccountPassword` / `confirmAccountDeletion` | L7263 / L7295 / L7333 | Profil, ganti password, dan penjadwalan hapus akun (24 jam) via `POST /api/schedule-deletion` |

Helper validasi password (murni, tanpa state): `evaluatePassword` (L1136), `allPwChecksPass` (L1144), `canonicalUsername` (L1127), `PW_RULE_OK`/`PW_RULE_LABELS`, `refreshPwChecklistUi` (L1155), `refreshUsernamePreview` (L1176).

## Perilaku penting (ui150)
- **Lupa password:** tautan email membuka `#access_token=…&type=recovery` → `consumeOAuthHash()` mengambil data user → layar "Buat password baru" (`authMode='new-password'`, sesi ditahan di `authRecovery`) → `submitNewPassword()`. Tautan kedaluwarsa kembali ke form reset. `redirect_to` harus terdaftar di Supabase (Auth → URL Configuration); alamatnya sama dengan login Google.
- **Login Google kembali ke alamat lama:** selama `https://daily-miaw-tracker.my.id/**` belum terdaftar di Supabase (Auth → URL Configuration → Redirect URLs), Supabase mengirim kode login ke Site URL (`tracker-daily-pi.vercel.app`). Verifier tersimpan di alamat atau aplikasi tempat login dimulai, jadi `oauthHandOver()` meneruskan kodenya ke `OAUTH_HOME`; dari sana login selesai di browser, atau `nativeOfferReturn` menawarkan tombol ke aplikasi Android. Kode yang ditolak karena verifier basi (400) ikut diteruskan.
- **Refresh sesi:** satu permintaan dalam satu waktu; sesi dari tab lain dipakai ulang; hanya penolakan 4xx yang mengakhiri sesi, internet putus tidak.
- **Keluar:** `scope=local`, perangkat lain tetap masuk. Pengingat di perangkat ini ikut dihentikan (`remindStop`).
- **Hapus akun:** berhenti dengan pesan bila `api/schedule-deletion` gagal; data tidak dihapus sebelum penghapusan terjadwal.

## Server-side (`api/`) — jangan ubah tanpa approval
| Endpoint | Fungsi |
|---|---|
| `api/login-username.js` | `POST {username, password}` → sesi Supabase, atau `401 invalid_login` yang sama persis untuk username tidak ada, password salah, dan email belum diverifikasi; rate-limited. Username tidak unik, jadi akun bernama sama dicoba dari yang paling lama |
| `api/lookup-user.js` | Sengaja mati sejak ui167 (selalu `404 not_found`): dulu menjawab email pemilik username kepada siapa pun. Jangan dihidupkan lagi |
| `api/miawai-chat.js` | Proxy chat AI (whitelist model; system prompt scope tracker) → Worker `cloudflare/miawai-worker.js` |
| `api/push.js` | Pengingat kebiasaan: `sync`/`test`/`off` perlu token login, `check` memakai token bertanda tangan → Worker `cloudflare/pengingat-worker.js` |
| `api/schedule-deletion.js` | `POST {userId}` menandai `deletion_requested_at`; purge akun kedaluwarsa (24 jam) via admin delete |

## Aturan refactor
- PKCE, OAuth, OTP, refresh token, `getAccessToken`, `authFetch`, `supabaseFetch`, `consumeOAuthCallback`, `startGoogleLogin`, `logoutAuth`, dan user-scoping dianggap **dependency inti**.
- Jangan memindahkan auth sebelum modul lain stabil (FASE G), dan jangan mengubah perilaku saat refactor UI.
- Jangan mencetak/menyalin token atau kredensial ke dokumentasi, log, atau komentar.
