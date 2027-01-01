// Tracker Daily — admin
// Panel admin: daftar akun yang terdaftar. Sub-halaman tab Akun (accountPage = 'admin').
// Yang menentukan siapa admin dan yang menjaga datanya adalah server (api/admin-accounts.js);
// menyembunyikan tombol di sini hanya supaya pengguna lain tidak melihat menu yang tidak bisa dibuka.
// Datanya hanya ada di memori halaman: tidak disimpan di perangkat dan tidak ikut sinkron.
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

const ADMIN_STEP = 100; // baris yang digambar sekaligus
const ADMIN_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_VIA = { google: 'Google', email: 'Email' };

let adminFor = '';        // id akun yang sudah ditanyakan ke server
let adminYes = false;     // jawaban server untuk akun itu
let adminGoogle = false;  // akun admin, tetapi sesinya dibuka dengan password
let adminList = null;     // null: belum dimuat
let adminMore = false;
let adminBusy = false;
let adminError = '';
let adminQuery = '';
let adminShown = ADMIN_STEP;
let adminJob = null;      // permintaan yang jawabannya masih ditunggu

// Dipanggil clearPrivateMemory(): data akun orang lain tidak boleh tertinggal untuk akun berikutnya.
function adminForget() {
  adminFor = '';
  adminYes = false;
  adminGoogle = false;
  adminList = null;
  adminMore = false;
  adminBusy = false;
  adminError = '';
  adminQuery = '';
  adminShown = ADMIN_STEP;
  adminJob = null;
}

async function adminAsk(query) {
  const token = await getAccessToken();
  const { response, text } = await fetchWithin(`/api/admin-accounts${query}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  }, 30000);
  return { status: response.status, data: parseJson(text) };
}

/* ---------- Pintu masuk di tab Akun ---------- */
function adminEntryHtml() {
  if (!canSyncRemote()) return '';
  if (adminFor !== authSession.user.id) adminCheck(authSession.user.id);
  return adminYes || adminGoogle ? adminEntryPanel() : '<span id="adminSlot" hidden></span>';
}

function adminEntryPanel() {
  return `<section class="panel account-panel" data-no-i18n>
        <div class="section-heading">
          <div>
            <h2>${sdT(['Panel Admin', 'Admin Panel'])}</h2>
            <p>${sdT(['Lihat semua akun yang terdaftar. Menu ini hanya muncul untuk admin.', 'See every registered account. Only admins see this menu.'])}</p>
          </div>
        </div>
        ${adminYes
    ? `<button class="primary-button" type="button" data-admin="open">${sdT(['Lihat Akun Terdaftar', 'View Registered Accounts'])}</button>`
    : `<p class="admin-hint">${sdT(['Supaya aman, panel ini hanya terbuka kalau kamu masuk lewat Google. Keluar dulu, lalu pilih Google di halaman masuk.', 'For safety, this panel only opens when you sign in with Google. Sign out, then choose Google on the sign-in page.'])}</p>`}
      </section>`;
}

// Sekali per akun selama halaman terbuka. Bila gagal, ditanyakan lagi saat tab Akun dibuka berikutnya.
async function adminCheck(userId) {
  adminFor = userId;
  let yes = null;
  let google = false;
  try {
    const { status, data } = await adminAsk('?check=1');
    if (status === 200) { yes = data?.admin === true; google = data?.needGoogle === true; }
  } catch (error) {
    console.warn(error);
  }
  if (adminFor !== userId) return;
  if (yes === null) { adminFor = ''; return; }
  adminYes = yes;
  adminGoogle = google;
  // Hanya tempatnya yang diisi, supaya isian profil yang sedang diketik tidak hilang.
  const slot = document.getElementById('adminSlot');
  if ((yes || google) && slot) slot.outerHTML = adminEntryPanel();
}

/* ---------- Memuat daftar ---------- */
async function adminLoad() {
  const job = {};
  adminJob = job;
  adminBusy = true;
  adminError = '';
  adminPaint();
  let error = '';
  try {
    const { status, data } = await adminAsk('');
    if (adminJob !== job) return;
    if (status === 200 && Array.isArray(data?.accounts)) {
      adminList = data.accounts;
      adminMore = data.more === true;
    } else {
      if (status === 401 || status === 403) { adminList = null; adminYes = false; }
      error = adminErrorText(status);
    }
  } catch (problem) {
    console.warn(problem);
    error = adminErrorText(0);
  }
  if (adminJob !== job) return;
  adminJob = null;
  adminBusy = false;
  adminError = error;
  adminPaint();
}

function adminErrorText(status) {
  if (status === 401) return sdT(['Sesi login-mu berakhir. Masuk lagi, lalu buka panel ini.', 'Your session has ended. Sign in again, then open this panel.']);
  if (status === 403) return sdT(['Akun ini bukan admin.', 'This account is not an admin.']);
  if (!status || status === 429) return netProblem({ status });
  return sdT(['Daftar akun belum bisa dimuat. Coba lagi sebentar lagi.', 'The account list could not be loaded. Try again shortly.']);
}

/* ---------- Tampilan ---------- */
function renderAdminPage() {
  return `
    <div class="account-layout admin-page" data-no-i18n>
      <section class="panel account-panel">
        <div class="section-heading">
          <div>
            <h2>${sdT(['Akun Terdaftar', 'Registered Accounts'])}</h2>
            <p>${sdT(['Hanya untuk dilihat. Terakhir masuk dihitung saat orang login, bukan setiap kali membuka aplikasi.', 'View only. Last sign-in counts logins, not every time the app is opened.'])}</p>
          </div>
          <button class="ghost-button" type="button" data-action="account-back">← ${sdT(['Kembali', 'Back'])}</button>
        </div>
        <div id="adminStats" class="proj-stat-row admin-stats">${adminStatsHtml()}</div>
        <label class="task-search admin-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input type="search" data-admin-search aria-label="${sdT(['Cari akun', 'Search accounts'])}" placeholder="${sdT(['Cari nama, username, atau email…', 'Search name, username, or email…'])}" value="${escapeHtml(adminQuery)}" autocomplete="off" /></label>
      </section>
      <div id="adminRows">${adminRowsHtml()}</div>
    </div>
  `;
}

// Hanya isinya yang diganti, supaya kolom cari tetap aktif saat diketik.
function adminPaint() {
  const stats = document.getElementById('adminStats');
  const rows = document.getElementById('adminRows');
  if (stats) stats.innerHTML = adminStatsHtml();
  if (rows) rows.innerHTML = adminRowsHtml();
}

function adminStatsHtml() {
  const list = adminList || [];
  const since = Date.now() - ADMIN_WEEK_MS;
  const show = (count) => (adminList ? count : '—');
  const total = `${list.length}${adminMore ? '+' : ''}`;
  return `<div class="proj-stat"><b>${show(total)}</b><span>${sdT(['Semua akun', 'All accounts'])}</span></div>
          <div class="proj-stat"><b>${show(list.filter((a) => Date.parse(a.joined) >= since).length)}</b><span>${sdT(['Baru 7 hari terakhir', 'New in the last 7 days'])}</span></div>
          <div class="proj-stat"><b>${show(list.filter((a) => !a.verified).length)}</b><span>${sdT(['Belum verifikasi', 'Not verified'])}</span></div>`;
}

function adminFiltered() {
  const q = adminQuery.trim().toLowerCase().replace(/^@/, '');
  if (!q) return adminList;
  return adminList.filter((a) => [a.name, a.username, a.email].some((part) => String(part || '').toLowerCase().includes(q)));
}

function adminRowsHtml() {
  const retry = `<button type="button" class="ghost-button" data-admin="reload">${sdT(['Coba lagi', 'Try again'])}</button>`;
  if (adminError) return `<section class="panel admin-note" role="alert"><p>${escapeHtml(adminError)}</p>${retry}</section>`;
  if (!adminList) return `<section class="panel admin-note" role="status"><p>${sdT(['Memuat daftar akun…', 'Loading accounts…'])}</p></section>`;
  const found = adminFiltered();
  if (!found.length) return `<section class="panel admin-note"><p>${adminQuery.trim() ? sdT(['Tidak ada akun yang cocok.', 'No matching accounts.']) : sdT(['Belum ada akun terdaftar.', 'No registered accounts yet.'])}</p></section>`;
  const head = [sdT(['Nama', 'Name']), 'Email', sdT(['Terdaftar', 'Registered']), sdT(['Terakhir masuk', 'Last sign-in']), 'Status'];
  const rest = found.length - adminShown;
  const count = adminQuery.trim() ? sdT([`${found.length} dari ${adminList.length} akun`, `${found.length} of ${adminList.length} accounts`]) : sdT([`${found.length} akun, terbaru di atas`, `${found.length} accounts, newest first`]);
  return `<div class="doc-filterrow"><span aria-live="polite">${count}</span><button type="button" class="ghost-button admin-reload" data-admin="reload" ${adminBusy ? 'disabled' : ''}>${adminBusy ? sdT(['Memuat…', 'Loading…']) : sdT(['Muat ulang', 'Refresh'])}</button></div>
      <div class="doc-tablewrap"><table class="doc-table admin-table"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${found.slice(0, adminShown).map((a) => adminRowHtml(a, head)).join('')}</tbody></table></div>
      ${rest > 0 ? `<button type="button" class="ghost-button admin-next" data-admin="next">${sdT([`Tampilkan ${Math.min(rest, ADMIN_STEP)} lagi`, `Show ${Math.min(rest, ADMIN_STEP)} more`])}</button>` : ''}
      ${adminMore ? `<p class="admin-hint">${sdT([`Hanya ${adminList.length} akun yang dimuat. Selebihnya ada di Supabase.`, `Only ${adminList.length} accounts are loaded. The rest are in Supabase.`])}</p>` : ''}`;
}

function adminRowHtml(a, head) {
  const via = (a.via || []).map((p) => ADMIN_VIA[p] || p).join(', ');
  const main = a.name || a.username || sdT(['Tanpa nama', 'No name']);
  return `<tr class="doc-row">
    <td data-l="${head[0]}"><div class="doc-cell-t"><b><bdi>${escapeHtml(main)}</bdi></b>${a.username ? `<small><bdi>@${escapeHtml(a.username)}</bdi></small>` : ''}</div></td>
    <td data-l="${head[1]}"><div class="doc-cell-t"><span>${escapeHtml(a.email || '—')}</span>${via ? `<small>${sdT(['Masuk lewat', 'Signs in with'])} ${escapeHtml(via)}</small>` : ''}</div></td>
    <td class="admin-when" data-l="${head[2]}">${adminDate(a.joined)}</td>
    <td class="admin-when" data-l="${head[3]}">${a.lastLogin ? adminDate(a.lastLogin, true) : sdT(['Belum pernah', 'Never'])}</td>
    <td data-l="${head[4]}">${adminStatusHtml(a)}</td>
  </tr>`;
}

function adminStatusHtml(a) {
  if (a.leaving) return `<span class="sd-tag admin-tag bad">${sdT(['Minta dihapus', 'Asked to be deleted'])}</span>`;
  if (!a.verified) return `<span class="sd-tag admin-tag warn">${sdT(['Belum verifikasi', 'Not verified'])}</span>`;
  return `<span class="sd-tag admin-tag">${sdT(['Terverifikasi', 'Verified'])}</span>`;
}

function adminDate(iso, withTime) {
  const at = new Date(iso || '');
  if (Number.isNaN(at.getTime())) return '—';
  return at.toLocaleString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });
}

/* ---------- Aksi ---------- */
function handleAdminAction(btn) {
  const action = btn.dataset.admin;
  if (action === 'open') {
    accountPage = 'admin';
    adminQuery = '';
    adminShown = ADMIN_STEP;
    renderShell();
    window.scrollTo(0, 0);
    adminLoad();
  }
  if (action === 'reload') adminLoad();
  if (action === 'next') { adminShown += ADMIN_STEP; adminPaint(); }
}

function handleAdminSearch(value) {
  adminQuery = value;
  adminShown = ADMIN_STEP;
  adminPaint();
}
