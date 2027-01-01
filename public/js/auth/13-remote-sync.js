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

function canSyncRemote() {
  return Boolean(remoteEnabled && authSession?.access_token && authSession?.user?.id);
}

async function authFetch(path, options = {}, token = supabaseConfig.key) {
  if (!remoteEnabled) throw new Error('Konfigurasi Supabase belum tersedia.');

  const response = await fetch(`${supabaseConfig.url}${path}`, {
    ...options,
    headers: {
      apikey: supabaseConfig.key,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const text = await response.text();
  const data = text.trim() ? JSON.parse(text) : null;

  if (!response.ok) {
    const error = new Error(data?.msg || data?.message || data?.error_description || data?.error || response.statusText);
    error.status = response.status;
    error.code = data?.error_code || data?.error || '';
    throw error;
  }

  return data;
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
  if (authTokenExpiring()) await refreshAuthSession();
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

  const response = await fetch(`${supabaseConfig.url}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText);
    throw new Error(`Supabase ${response.status}: ${message}`);
  }

  if (response.status === 204) return null;

  const text = await response.text();
  if (!text.trim()) return null;

  return JSON.parse(text);
}

// ===== Sinkronisasi =====
// Urutan tetap: lihat versi server → bila berubah, gabungkan → kirim bila ada perubahan lokal.
// Tidak pernah mengirim sebelum tahu isi server, jadi tab lama tidak bisa menimpa data baru.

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
      remoteSyncFailed = false;
      remoteSyncedAt = Date.now();
      remindAfterSync();
    })
    .catch((error) => {
      console.warn(error);
      if (authSession?.user?.id !== userId) return;
      if (!remoteSyncFailed) showToast('Belum tersambung ke server. Data tersimpan di perangkat ini dan dikirim nanti.');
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
  const firstLoad = !remoteHydrated;
  // Perangkat baru: acuannya data saat ini, jadi yang dianggap perubahan lokal
  // hanya yang dibuat pengguna selagi data server dimuat.
  const knownDevice = Boolean(syncBase);
  if (!syncBase) syncBase = syncShrink(syncShared(syncSnapshot()));

  let row = null;
  let changed = firstLoad || !syncRev;
  if (!changed) {
    row = await fetchRemoteRow('rev:state->__stores->savedAt');
    changed = !row || row.rev !== syncRev;
  }
  if (changed) row = await fetchRemoteRow('state');
  if (authSession?.user?.id !== userId) return; // akun berganti selagi menunggu

  if (changed && isValidRemoteState(row?.state)) {
    const remoteState = row.state;
    const { merged, complete } = applyRemoteState(remoteState, { firstLoad, knownDevice });
    remoteHydrated = true;
    if (!complete) {
      // Penyimpanan browser penuh: data di perangkat ini terpotong, jadi yang boleh
      // dikirim hanya hasil gabungan yang utuh.
      if (!syncEqual(merged, syncShared(remoteState))) await saveRemoteState(merged);
      return;
    }
    changed = false;
  }
  remoteHydrated = true;

  if (changed || syncHasLocalChanges()) await saveRemoteState();
}

// Gabungkan data server ke perangkat ini. complete=false bila sebagian hasilnya
// tidak muat di penyimpanan browser.
function applyRemoteState(remoteState, { firstLoad, knownDevice }) {
  const local = syncSnapshot();
  const merged = syncMerge(syncBase, syncShared(local), syncShared(remoteState));
  const incoming = !syncEqual(merged, syncShared(local));
  const viewFrom = firstLoad && !knownDevice ? remoteState : local;

  let complete = true;
  isApplyingRemoteState = true;
  try {
    complete = applyStoresPayload(merged.__stores);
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

  syncRev = complete ? remoteState.__stores?.savedAt || null : null;
  syncBase = syncShrink(syncShared(complete ? remoteState : syncSnapshot()));
  if (complete && syncRev) persistSyncBase();
  else {
    dropSyncBase();
    try { localStorage.setItem(scopedKey(STORAGE_KEY), JSON.stringify(state)); } catch (error) { console.warn(error); }
  }

  if (firstLoad || incoming) {
    if (syncCanRender()) renderShell();
    if (firstLoad) showToast('Data kamu sudah dimuat.');
    else showToast('Data terbaru dari perangkat lain dimuat.');
  }
  return { merged, complete };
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

// merged: hasil gabungan utuh yang tidak muat di browser (lihat runRemoteSync).
async function saveRemoteState(merged = null) {
  if (!canSyncRemote()) return;

  const userId = authSession.user.id;
  const snapshot = syncSnapshot();
  const sent = merged ? { ...snapshot, ...merged, __stores: { ...snapshot.__stores, ...merged.__stores } } : snapshot;

  await supabaseFetch(remoteTablePath('on_conflict=client_id'), {
    method: 'POST',
    headers: {
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: remotePayload(sent),
  });

  if (authSession?.user?.id !== userId) return;
  if (merged) return; // versi tetap tak dikenal: sinkronisasi berikutnya menggabungkan ulang
  syncBase = syncShrink(syncShared(snapshot));
  syncRev = snapshot.__stores.savedAt;
  persistSyncBase();
}

// Halaman ditutup/disembunyikan: tidak sempat memeriksa server dulu, jadi server
// yang memeriksa — baris hanya diubah bila versinya masih sama dengan catatan kita.
// Bila tidak cocok atau gagal, perubahan tetap ada di perangkat dan digabung nanti.
function sendPendingBeforeHide() {
  if (!canSyncRemote() || !remoteHydrated || !syncRev || !syncHasLocalChanges()) return;
  const body = remotePayload(syncSnapshot());
  if (body.length > KEEPALIVE_MAX_CHARS) return;
  const clientId = encodeURIComponent(getRemoteClientId());
  fetch(`${supabaseConfig.url}${remoteTablePath(`client_id=eq.${clientId}&state->__stores->>savedAt=eq.${encodeURIComponent(syncRev)}`)}`, {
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
}
