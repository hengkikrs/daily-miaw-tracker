// Tracker Daily — 13-remote-sync
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';


function getRemoteClientId() {
  if (authSession?.user?.id) return authSession.user.id;

  let clientId = localStorage.getItem(CLIENT_ID_KEY);
  if (!clientId) {
    clientId = `browser_${uid('client')}`;
    localStorage.setItem(CLIENT_ID_KEY, clientId);
  }

  return clientId;
}

// Akun yang sedang menunggu dihapus tidak dianggap login, jadi datanya tidak dikirim lagi.
function canSyncRemote() {
  return Boolean(remoteEnabled && isLoggedIn());
}

// Sinyal yang macet tidak pernah menjawab maupun gagal, jadi semua permintaan punya batas waktu.
// Jawabannya dibaca di dalam batas itu, karena macet bisa terjadi di tengah unduhan.
async function fetchWithin(url, options, ms) {
  const stopper = new AbortController();
  const timer = setTimeout(() => stopper.abort(), ms);
  try {
    const response = await fetch(url, { ...options, signal: stopper.signal });
    return { response, text: await response.text() };
  } finally {
    clearTimeout(timer);
  }
}

// Isi yang besar butuh waktu lebih: dihitung untuk sinyal sekitar 200 kbps.
function sendLimitMs(body) {
  return NET_LIMIT_MS + Math.round(String(body || '').length / 25);
}

function parseJson(text) {
  try { return text.trim() ? JSON.parse(text) : null; } catch { return null; } // halaman galat dari perantara bukan JSON
}

async function authFetch(path, options = {}, token = supabaseConfig.key) {
  if (!remoteEnabled) throw new Error('Konfigurasi Supabase belum tersedia.');

  const { response, text } = await fetchWithin(`${supabaseConfig.url}${path}`, {
    ...options,
    headers: {
      apikey: supabaseConfig.key,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  }, NET_LIMIT_MS);
  const data = parseJson(text);

  if (!response.ok) {
    const error = new Error(data?.msg || data?.message || data?.error_description || data?.error || response.statusText);
    error.status = response.status;
    error.code = data?.error_code || data?.error || '';
    throw error;
  }

  return data;
}

// Penyebab di luar isian pengguna. Kosong bila servernya memang menolak isiannya.
function netProblem(error) {
  if (!error?.status) return sdT(['Tidak tersambung ke server. Periksa internetmu, lalu coba lagi.', 'Not connected to the server. Check your internet and try again.']);
  if (error.status === 429) return sdT(['Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.', 'Too many attempts. Wait a moment and try again.']);
  return error.status >= 500 ? sdT(['Server sedang bermasalah. Coba lagi sebentar lagi.', 'The server is having trouble. Try again shortly.']) : '';
}

let refreshRunning = null;

// Satu refresh dalam satu waktu: refresh token hanya sah sekali pakai.
function refreshAuthSession() {
  if (!authSession?.refresh_token) return Promise.resolve(null);
  if (!refreshRunning) refreshRunning = runAuthRefresh().finally(() => { refreshRunning = null; });
  return refreshRunning;
}

// Sesi yang sudah diperbarui tab lain bisa langsung dipakai.
function adoptSessionFromOtherTab() {
  const saved = loadAuthSession();
  if (!saved || saved.user.id !== authSession?.user?.id || saved.refresh_token === authSession.refresh_token) return false;
  authSession = saved;
  return true;
}

async function runAuthRefresh() {
  if (adoptSessionFromOtherTab() && !authTokenExpiring()) return authSession;
  const userId = authSession.user?.id;
  try {
    const session = await authFetch('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: authSession.refresh_token }),
    });
    if (session?.access_token && authSession?.user?.id === userId) {
      saveAuthSession(session);
      return authSession;
    }
  } catch (error) {
    console.warn(error);
    // Hanya penolakan dari server yang mengakhiri sesi. Internet putus tidak.
    const rejected = error.status >= 400 && error.status < 500 && error.status !== 429;
    if (rejected && authSession?.user?.id === userId && !adoptSessionFromOtherTab()) endExpiredSession();
  }

  return null;
}

// Data akun dibiarkan di perangkat; setelah masuk lagi perubahan yang tertunda dikirim.
function endExpiredSession() {
  clearAuthSession();
  applyUserScope();
  authMode = 'login';
  renderShell();
  showToast('Sesi berakhir. Masuk lagi, datamu tetap tersimpan di perangkat ini.');
}

function authTokenExpiring() {
  const expiresAt = Number(authSession?.expires_at || 0);
  return Boolean(expiresAt) && expiresAt - Math.floor(Date.now() / 1000) < 60;
}

async function getAccessToken() {
  if (!authSession?.access_token) return null;
  const renewed = !authTokenExpiring() || await refreshAuthSession();
  // Tidak tersambung: token yang sudah lewat masanya pasti ditolak, jadi tidak perlu dicoba.
  if (!renewed && authSession && Number(authSession.expires_at) * 1000 <= Date.now()) throw new Error('Sesi belum bisa diperbarui.');
  return authSession?.access_token || null;
}

async function supabaseFetch(path, options = {}) {
  if (!canSyncRemote()) return null;
  const accessToken = await getAccessToken();
  if (!accessToken) return null;

  const headers = {
    apikey: supabaseConfig.key,
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const { response, text } = await fetchWithin(`${supabaseConfig.url}${path}`, {
    ...options,
    headers,
  }, options.body ? sendLimitMs(options.body) : LOAD_LIMIT_MS);

  if (!response.ok) throw new Error(`Supabase ${response.status}: ${text || response.statusText}`);
  if (!text.trim()) return null;

  return JSON.parse(text);
}

// ===== Sinkronisasi =====
// Urutan tetap: lihat versi server → bila berubah, gabungkan → kirim bila ada perubahan lokal.
// Kiriman hanya diterima bila versi server masih sama dengan yang tadi dilihat. Bila perangkat lain
// lebih dulu menyimpan, urutannya diulang, jadi tidak ada perubahan yang tertimpa.

function remoteTablePath(query) {
  return `/rest/v1/${encodeURIComponent(supabaseConfig.table)}?${query}`;
}

async function fetchRemoteRow(select) {
  const clientId = encodeURIComponent(getRemoteClientId());
  const rows = await supabaseFetch(remoteTablePath(`client_id=eq.${clientId}&select=${select}&limit=1`), { method: 'GET' });
  // supabaseFetch mengembalikan null bila sesi habis; itu bukan berarti akunnya kosong
  if (!Array.isArray(rows)) throw new Error('Sesi tidak tersedia.');
  return rows[0] || null;
}

function hydrateRemoteState() {
  if (!canSyncRemote() || remoteHydrated) return Promise.resolve();
  return syncWithRemote();
}

function syncWithRemote() {
  if (!canSyncRemote()) return Promise.resolve();
  if (remoteSyncRunning) {
    remoteSyncAgain = true;
    return remoteSyncRunning;
  }

  clearTimeout(syncTimer);
  const userId = authSession.user.id;
  remoteSyncRunning = runRemoteSync(userId)
    .then(() => {
      if (!canSyncRemote()) return; // sesi berakhir atau akunnya sedang dihapus
      remoteSyncFailed = false;
      remoteSyncedAt = Date.now();
      remindAfterSync();
    })
    .catch((error) => {
      console.warn(error);
      if (authSession?.user?.id !== userId) return;
      if (!remoteSyncFailed) {
        showToast(storeHeld.size
          ? 'Penyimpanan browser penuh dan belum tersambung ke server. Jangan tutup halaman ini dulu.'
          : 'Belum tersambung ke server. Data tersimpan di perangkat ini dan dikirim nanti.');
      }
      remoteSyncFailed = true;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => syncWithRemote(), REMOTE_RETRY_MS);
    })
    .finally(() => {
      remoteSyncRunning = null;
      if (remoteSyncAgain) {
        remoteSyncAgain = false;
        if (!remoteSyncFailed) queueRemoteSave();
      }
    });
  return remoteSyncRunning;
}

async function runRemoteSync(userId) {
  let firstLoad = !remoteHydrated;
  // Perangkat baru: acuannya data saat ini, jadi yang dianggap perubahan lokal
  // hanya yang dibuat pengguna selagi data server dimuat.
  const knownDevice = Boolean(syncBase);
  if (!syncBase) syncBase = syncShrink(syncShared(syncSnapshot()));

  let load = firstLoad || !syncRev;
  for (let tries = 0; tries < SAVE_TRIES; tries += 1) {
    let row = null;
    if (!load) {
      row = await fetchRemoteRow('rev:state->__stores->savedAt');
      load = !row || row.rev !== syncRev;
    }
    if (load) row = await fetchRemoteRow('state');
    if (authSession?.user?.id !== userId) return; // akun berganti selagi menunggu

    const usable = !load || isValidRemoteState(row?.state);
    if (load && usable) {
      applyRemoteState(row.state, { firstLoad, knownDevice });
      firstLoad = false;
    }
    if (!row && knownDevice && !(await accountStillOpen(userId))) return;
    remoteHydrated = true;

    if (usable && !syncHasLocalChanges()) return;
    const seen = load ? row?.state?.__stores?.savedAt || null : syncRev;
    if (await saveRemoteState(Boolean(row), seen)) return;
    load = true;
  }
  throw new Error('Versi di server terus berubah.');
}

// Data di server hilang padahal perangkat ini pernah memuatnya: mungkin akunnya dihapus dari
// perangkat lain. Tanyakan dulu, supaya data yang sudah dihapus tidak terkirim lagi.
async function accountStillOpen(userId) {
  const token = await getAccessToken();
  if (!token || authSession?.user?.id !== userId) return false;
  try {
    mergeAuthUser(await authFetch('/auth/v1/user', { method: 'GET' }, token));
  } catch (error) {
    if (error.status !== 401 && error.status !== 403 && error.status !== 404) throw error;
    if (authSession?.user?.id === userId) endExpiredSession();
    return false;
  }
  if (authSession?.user?.id === userId && !deletionPending()) return true;
  renderShell();
  return false;
}

// Gabungkan data server ke perangkat ini. Yang tidak muat di browser tetap utuh di memori (storePut).
function applyRemoteState(remoteState, { firstLoad, knownDevice }) {
  const local = syncSnapshot();
  const merged = syncMerge(syncBase, syncShared(local), syncShared(remoteState));
  const incoming = !syncEqual(merged, syncShared(local));
  const viewFrom = firstLoad && !knownDevice ? remoteState : local;

  isApplyingRemoteState = true;
  try {
    applyStoresPayload(merged.__stores);
    const next = { ...merged };
    delete next.__stores;
    SYNC_VIEW_KEYS.forEach((k) => { if (viewFrom[k] !== undefined) next[k] = viewFrom[k]; });
    state = next;
    if (firstLoad && !knownDevice) {
      activeYear = runtimeYear;
      activeView = savedView(state.selectedView === 'kalender' ? 'jadwal' : state.selectedView);
      activeMonth = new Date().getMonth();
      openNavGroups = new Set(state.openNavGroups || (NAV_GROUP_OF[activeView] ? [NAV_GROUP_OF[activeView]] : []));
    }
    ensureYear(activeYear);
  } finally {
    isApplyingRemoteState = false;
  }

  syncRev = remoteState.__stores?.savedAt || null;
  syncBase = syncShrink(syncShared(remoteState));
  if (syncRev) persistSyncBase();
  else {
    dropSyncBase();
    storePut(STORAGE_KEY, state);
  }

  if (firstLoad || incoming) {
    if (syncCanRender()) renderShell();
    if (firstLoad) showToast('Data kamu sudah dimuat.');
    else showToast('Data terbaru dari perangkat lain dimuat.');
  }
  if (firstLoad && storeHeld.size) storeWarnFull();
}

// Jangan menggambar ulang selagi pengguna mengetik atau mengisi form;
// datanya sudah masuk dan tampil pada gambar ulang berikutnya.
function syncCanRender() {
  if (authRecovery) return false;
  const el = document.activeElement;
  if (el && dom.content.contains(el) && (el.isContentEditable || el.matches('input:not([type="checkbox"], [type="radio"]), textarea, select'))) return false;
  if (dom.content.querySelector('[role="dialog"], [contenteditable="true"]')) return false;
  return ![...dom.content.querySelectorAll('form input, form textarea')]
    .some((field) => !/^(checkbox|radio|hidden|file)$/.test(field.type) && field.value !== field.defaultValue);
}

function queueRemoteSave() {
  if (!canSyncRemote() || isApplyingRemoteState) return;
  syncMarkUnsent();
  if (remoteSyncRunning) {
    remoteSyncAgain = true;
    return;
  }
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    if (!remoteHydrated || syncHasLocalChanges()) syncWithRemote();
  }, REMOTE_SYNC_DEBOUNCE_MS);
}

function remotePayload(snapshot) {
  return JSON.stringify({ client_id: getRemoteClientId(), user_id: authSession.user.id, state: snapshot });
}

// exists dan seen menggambarkan baris server yang terakhir dilihat.
// Salah bila perangkat lain lebih dulu menyimpan, jadi barisnya harus dilihat lagi.
async function saveRemoteState(exists, seen) {
  if (!canSyncRemote()) return true;

  const userId = authSession.user.id;
  const snapshot = syncSnapshot();
  const body = remotePayload(snapshot);
  const saved = exists
    ? await supabaseFetch(remoteTablePath(`${remoteRowAt(seen)}&select=client_id`), {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body,
    })
    : await supabaseFetch(remoteTablePath('on_conflict=client_id&select=client_id'), {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body,
    });

  if (authSession?.user?.id !== userId) return true;
  if (!Array.isArray(saved)) throw new Error('Sesi tidak tersedia.');
  if (!saved.length) return false;
  syncBase = syncShrink(syncShared(snapshot));
  syncRev = snapshot.__stores.savedAt;
  persistSyncBase();
  return true;
}

// Saringan baris: milik akun ini dan versinya masih yang tadi dilihat.
function remoteRowAt(seen) {
  const version = seen ? `eq.${encodeURIComponent(seen)}` : 'is.null';
  return `client_id=eq.${encodeURIComponent(getRemoteClientId())}&state->__stores->>savedAt=${version}`;
}

// Halaman ditutup/disembunyikan: tidak sempat memeriksa server dulu, jadi server
// yang memeriksa — baris hanya diubah bila versinya masih sama dengan catatan kita.
// Bila tidak cocok atau gagal, perubahan tetap ada di perangkat dan digabung nanti.
function sendPendingBeforeHide() {
  if (!canSyncRemote() || !remoteHydrated || !syncRev || !syncHasLocalChanges()) return;
  const body = remotePayload(syncSnapshot());
  if (body.length > KEEPALIVE_MAX_CHARS) return;
  fetch(`${supabaseConfig.url}${remoteTablePath(remoteRowAt(syncRev))}`, {
    method: 'PATCH',
    keepalive: true,
    headers: {
      apikey: supabaseConfig.key,
      Authorization: `Bearer ${authSession.access_token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body,
  }).catch((error) => console.warn(error));
}

function handlePageHidden() {
  if (!canSyncRemote()) return;
  sendPendingBeforeHide();
  remindBeforeHide();
  if (syncHasLocalChanges()) syncWithRemote();
}

// Kembali ke tab ini atau internet tersambung lagi: ambil perubahan perangkat lain.
function handlePageActive() {
  refreshDay();
  if (!canSyncRemote() || document.visibilityState === 'hidden') return;
  if (remoteSyncFailed || Date.now() - remoteSyncedAt > REMOTE_REFRESH_MS || syncHasLocalChanges()) syncWithRemote();
  remindPull();
}

// Dipakai saat keluar/hapus akun: hentikan semua pekerjaan sinkronisasi.
function resetRemoteSync() {
  clearTimeout(syncTimer);
  remoteHydrated = false;
  remoteSyncAgain = false;
  remoteSyncFailed = false;
  remoteSyncedAt = 0;
  syncBase = null;
  syncRev = null;
  syncKept = false;
}
