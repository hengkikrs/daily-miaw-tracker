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
| `getAccessToken` | L765 | Refresh lebih dulu bila `expires_at - now < 60s`, lalu kembalikan `access_token`. Melempar bila server tidak terjangkau dan token sudah lewat masanya |
| `fetchWithin` | ui168 | Semua permintaan punya batas waktu: 10 dtk untuk auth, 60 dtk untuk mengunduh data, kiriman mengikuti ukurannya |
| `netProblem(error)` | ui168 | Kalimat untuk gangguan yang bukan salah pengguna (offline, 429, 5xx); kosong bila server memang menolak isiannya |
| `deletionPending` | ui168 | Akun yang masih bertanda `deletion_requested_at`. Selama itu `isLoggedIn()` salah, jadi tidak ada data yang dikirim, dan `renderAuthScreen()` menanyakan dulu: batalkan atau tetap hapus |
| `supabaseFetch` | L774 | Akses tabel REST (`apikey` + `Authorization: Bearer <accessToken>`); `null` bila `canSyncRemote()` false; 204/body kosong → `null` |
| `startGoogleLogin` / `consumeOAuthCallback` / `consumeOAuthHash` / `clearAuthHash` | L609 / L632 / L673 / L706 | PKCE + OAuth Google; verifier disimpan di `miaw-tracker.oauth-verifier.v1` |
| `pkceChallenge` | L604 | code_verifier → code_challenge |
| `startOtpCountdown` / `otpRemainingSeconds` | L710 / L591 | Cooldown kirim ulang OTP (`OTP_RESEND_SECONDS = 60`) |
| `renderAuthScreen` / `renderAuthPanel` | L1182 / L1275 | Dua mode: layar penuh (belum login) dan panel akun di topbar |
| `loginWithPassword` / `signupWithPassword` / `resendSignupOtp` / `verifyAuthOtp` | L7061 / L7098 / L7155 / L7185 | Alur password + OTP Supabase |
| `usernameFree` | ui168 | Memeriksa username sebelum daftar atau ganti profil (`POST /api/login-username {check:true}`). Saat daftar, kegagalan memeriksa tidak menghalangi; di profil menghalangi |
| `authVerified` / `saveSignupProfile` | ui168 | Kode OTP hanya sah sekali. Bila menyimpan password gagal sesudahnya, tombol Verifikasi mengulang langkah itu saja |
| `savedUsernameEmail` / `usernameSession` | ui167 | Login dengan username: email dari cache lokal `miaw-tracker.username-map.v1` bila didaftarkan di perangkat ini, selain itu `POST /api/login-username` mencocokkan password di server dan menjawab sesi |
| `clearPrivateMemory` | ui167 | Membuang obrolan MiawAI, hasil AI, daftar akun panel admin (`adminForget`), pencarian, dan isian di memori. Dipanggil `applyUserScope`, `logoutAuth`, `confirmAccountDeletion`; variabel halaman baru yang berisi data pengguna harus ditambahkan di sini |
| `logoutAuth` | L7238 | Keluar + reset scope |
| `updateAccountProfile` / `changeAccountPassword` / `confirmAccountDeletion` | L7263 / L7295 / L7333 | Profil (kolom yang dikosongkan tersimpan kosong), ganti password, dan hapus akun via `POST /api/schedule-deletion` (`deleteAccount`, `cancelAccountDeletion`) |

Helper validasi password (murni, tanpa state): `evaluatePassword` (L1136), `allPwChecksPass` (L1144), `canonicalUsername` (L1127), `PW_RULE_OK`/`PW_RULE_LABELS`, `refreshPwChecklistUi` (L1155), `refreshUsernamePreview` (L1176).

## Perilaku penting (ui150)
- **Lupa password:** tautan email membuka `#access_token=…&type=recovery` → `consumeOAuthHash()` mengambil data user → layar "Buat password baru" (`authMode='new-password'`, sesi ditahan di `authRecovery`) → `submitNewPassword()`. Tautan kedaluwarsa kembali ke form reset. `redirect_to` harus terdaftar di Supabase (Auth → URL Configuration); alamatnya sama dengan login Google.
- **Login Google kembali ke alamat lama:** selama `https://daily-miaw-tracker.my.id/**` belum terdaftar di Supabase (Auth → URL Configuration → Redirect URLs), Supabase mengirim kode login ke Site URL (`tracker-daily-pi.vercel.app`). Verifier tersimpan di alamat atau aplikasi tempat login dimulai, jadi `oauthHandOver()` meneruskan kodenya ke `OAUTH_HOME`; dari sana login selesai di browser, atau `nativeOfferReturn` menawarkan tombol ke aplikasi Android. Kode yang ditolak karena verifier basi (400) ikut diteruskan.
- **Refresh sesi:** satu permintaan dalam satu waktu; sesi dari tab lain dipakai ulang; hanya penolakan 4xx yang mengakhiri sesi, internet putus tidak.
- **Keluar:** `scope=local`, perangkat lain tetap masuk. Pengingat di perangkat ini ikut dihentikan (`remindStop`).
- **Hapus akun (ui168):** server menghapus data lebih dulu, memeriksa bahwa datanya memang hilang, lalu menandai akunnya; bila salah satunya gagal aplikasi bilang belum terhapus. Identitas dihapus cron harian 24 sampai 48 jam kemudian. Masuk lagi sebelum itu memunculkan pilihan batal. Perangkat lain yang barisnya hilang di server bertanya dulu ke `/auth/v1/user` (`accountStillOpen`) sebelum mengirim ulang.
- **Buka aplikasi:** data di perangkat digambar tanpa menunggu server; sesi diperbarui saat sinkron.

## Server-side (`api/`) — jangan ubah tanpa approval
| Endpoint | Fungsi |
|---|---|
| `api/admin-accounts.js` | `GET` → `{accounts, more}` untuk panel admin; `401` tanpa sesi, `403` bila bukan admin. `GET ?check=1` → `{admin, needGoogle}`. Admin = email terverifikasi yang sidik jarinya ada di `ADMIN_EMAIL_HASHES` **dan** sesinya dibuka lewat Google (klaim `amr` berisi `oauth`). Jangan memakai `user_metadata` untuk menentukan admin, dan jangan menulis email di repo ini karena reponya publik. Lihat `docs/modules/admin.md` |
| `api/login-username.js` | `POST {username, password}` → sesi Supabase, atau `401 invalid_login` yang sama persis untuk username tidak ada, password salah, dan email belum diverifikasi; rate-limited. Akun lama bisa bernama sama, jadi dicoba dari yang paling lama. `POST {username, check:true}` → `{available}`; pendaftaran yang emailnya belum terbukti tidak menahan nama. Supabase sendiri belum menolak nama kembar (perlu tabel dengan kolom unik) |
| `api/lookup-user.js` | Sengaja mati sejak ui167 (selalu `404 not_found`): dulu menjawab email pemilik username kepada siapa pun. Jangan dihidupkan lagi |
| `api/miawai-chat.js` | Perlu token login; 12 per menit dan 150 per hari per akun, dihitung per instance. Proxy chat AI (whitelist model; system prompt scope tracker) → Worker `cloudflare/miawai-worker.js` |
| `api/push.js` | Pengingat kebiasaan: `sync`/`test`/`off` perlu token login, `check` memakai token bertanda tangan → Worker `cloudflare/pengingat-worker.js` |
| `api/schedule-deletion.js` | `POST {userId}` menghapus data lalu menandai `deletion_requested_at`. **Penghapusan otomatisnya ditahan pemilik** (`PURGE_ON_HOLD`, tanpa cron di `vercel.json`). Kalau dinyalakan, `GET` menghapus akun yang tandanya lebih dari 24 jam, kecuali pemiliknya sudah masuk lagi atau datanya lebih baru dari tandanya |

## Aturan refactor
- PKCE, OAuth, OTP, refresh token, `getAccessToken`, `authFetch`, `supabaseFetch`, `consumeOAuthCallback`, `startGoogleLogin`, `logoutAuth`, dan user-scoping dianggap **dependency inti**.
- Jangan memindahkan auth sebelum modul lain stabil (FASE G), dan jangan mengubah perilaku saat refactor UI.
- Jangan mencetak/menyalin token atau kredensial ke dokumentasi, log, atau komentar.
