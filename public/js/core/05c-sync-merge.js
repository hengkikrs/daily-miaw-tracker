// Tracker Daily — 05c-sync-merge
// Penggabungan data antar perangkat (tanpa jaringan & tanpa DOM).
// Classic script — urutan load: lihat <script> di public/index.html.
//
// Tiap perangkat menyimpan "catatan versi": bentuk ringkas data yang terakhir
// disepakati dengan server. Dengan catatan itu bisa dibedakan mana yang berubah
// di sini, mana yang berubah di perangkat lain, dan mana yang memang dihapus.
'use strict';

const SYNC_BASE_KEY = 'miaw-tracker.sync-base.v1';
const SYNC_REV_KEY = 'miaw-tracker.sync-base.v1.rev';
// Pilihan tampilan milik perangkat ini, bukan data yang perlu disepakati.
const SYNC_VIEW_KEYS = ['selectedYear', 'selectedView', 'selectedMonth', 'openNavGroups'];

let syncBase = null; // bentuk ringkas data yang terakhir disepakati dengan server
let syncRev = null;  // penanda versi server (state.__stores.savedAt) untuk syncBase
let syncKept = false; // syncBase juga tersimpan di browser
// Isi SYNC_REV_KEY bila catatan versinya tidak muat padahal ada perubahan yang belum terkirim.
const SYNC_UNSENT = 'belum-terkirim';

function syncIsObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function syncIsFlags(value) {
  return Array.isArray(value) && value.length > 0 && value.every((x) => typeof x === 'boolean');
}

// Daftar yang bisa digabung per item: item ber-id (goal, catatan, kebiasaan, …)
// atau teks pendek (kategori, tag)
function syncIsList(value) {
  return Array.isArray(value)
    && (value.every((x) => syncIsObject(x) && x.id !== undefined && x.id !== null) || value.every((x) => typeof x === 'string'));
}

// Berkas dokumen (data:…) bisa jutaan karakter dan tidak pernah diedit sebagian,
// jadi cukup dicuplik; teks lain dibaca penuh.
function syncHash(text) {
  const step = text.length > 20000 && text.startsWith('data:') ? 16 : 1;
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += step) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

// Teks panjang (isi catatan, berkas dokumen) cukup diwakili sidik jarinya,
// deretan centang jadi teks 0/1, supaya catatan versi tetap kecil.
function syncShrink(value) {
  if (typeof value === 'string') return value.length > 32 ? `#${syncHash(value)}.${value.length}` : value;
  if (syncIsFlags(value)) return `~${value.map((x) => (x ? 1 : 0)).join('')}`;
  if (Array.isArray(value)) return value.map(syncShrink);
  if (syncIsObject(value)) {
    const out = {};
    Object.keys(value).forEach((k) => { if (value[k] !== undefined) out[k] = k === 'id' ? value[k] : syncShrink(value[k]); });
    return out;
  }
  return value;
}

function syncEqual(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => syncEqual(x, b[i]));
  if (!syncIsObject(a) || !syncIsObject(b)) return false;
  const keys = Object.keys(a).filter((k) => a[k] !== undefined);
  return keys.length === Object.keys(b).filter((k) => b[k] !== undefined).length
    && keys.every((k) => b[k] !== undefined && syncEqual(a[k], b[k]));
}

function syncSameAsBase(base, value) {
  return base !== undefined && value !== undefined && syncEqual(base, syncShrink(value));
}

// Kunci item = id + urutan kemunculan, supaya id kembar tidak saling menghapus.
function syncIndex(list) {
  const seen = {};
  const map = new Map();
  (Array.isArray(list) ? list : []).forEach((item) => {
    const id = syncIsObject(item) ? item.id : syncShrink(item);
    const n = (seen[id] || 0) + 1;
    seen[id] = n;
    map.set(`${id}#${n}`, item);
  });
  return map;
}

// Bila item yang sama diubah di dua tempat, yang waktunya lebih baru didahulukan.
function syncNewerSide(local, remote, side) {
  const stamp = (x) => Number(x.updatedAt || x.updated) || 0;
  const l = stamp(local);
  const r = stamp(remote);
  if (l && r && l !== r) return l > r ? 'local' : 'remote';
  return side;
}

function syncMergeLists(base, local, remote, side) {
  const b = syncIndex(base);
  const l = syncIndex(local);
  const r = syncIndex(remote);
  const out = [];
  l.forEach((item, key) => {
    const merged = syncMerge(b.get(key), item, r.get(key), side);
    if (merged !== undefined) out.push([key, merged]);
  });
  // item yang hanya ada di server disisipkan setelah tetangganya
  let previous = null;
  r.forEach((item, key) => {
    if (!l.has(key)) {
      const merged = syncMerge(b.get(key), undefined, item, side);
      if (merged !== undefined) {
        const at = previous === null ? 0 : out.findIndex(([k]) => k === previous) + 1;
        out.splice(previous !== null && at === 0 ? out.length : at, 0, [key, merged]);
      }
    }
    if (out.some(([k]) => k === key)) previous = key;
  });
  return out.map(([, item]) => item);
}

// base = bentuk ringkas; local & remote = data asli; undefined = tidak ada.
function syncMerge(base, local, remote, side = 'local') {
  if (syncEqual(local, remote)) return local;
  if (base !== undefined) {
    // tidak ada = dihapus: ikuti penghapusan hanya bila sisi lain tidak mengubahnya
    if (local === undefined) return syncSameAsBase(base, remote) ? undefined : remote;
    if (remote === undefined) return syncSameAsBase(base, local) ? undefined : local;
    if (syncSameAsBase(base, local)) return remote;
    if (syncSameAsBase(base, remote)) return local;
  }
  if (local === undefined) return remote;
  if (remote === undefined) return local;

  if (syncIsObject(local) && syncIsObject(remote)) {
    const winner = syncNewerSide(local, remote, side);
    const from = syncIsObject(base) ? base : {};
    const out = {};
    new Set([...Object.keys(local), ...Object.keys(remote)]).forEach((k) => {
      const merged = syncMerge(from[k], local[k], remote[k], winner);
      if (merged !== undefined) out[k] = merged;
    });
    return out;
  }
  if (syncIsFlags(local) && syncIsFlags(remote) && local.length === remote.length) {
    const from = typeof base === 'string' && base.length === local.length + 1 ? base : '';
    return local.map((on, i) => {
      if (!from) return on || remote[i];
      return on !== (from[i + 1] === '1') ? on : remote[i];
    });
  }
  if (syncIsList(local) && syncIsList(remote)) return syncMergeLists(base, local, remote, side);
  return side === 'remote' ? remote : local;
}

// Bagian snapshot yang perlu disepakati (tanpa pilihan tampilan & waktu simpan).
function syncShared(snapshot) {
  const out = { ...snapshot };
  SYNC_VIEW_KEYS.forEach((k) => delete out[k]);
  if (syncIsObject(out.__stores)) {
    out.__stores = { ...out.__stores };
    delete out.__stores.savedAt;
    if (out.__stores.dailyRoutines === null) delete out.__stores.dailyRoutines;
  }
  return out;
}

function syncSnapshot() {
  return JSON.parse(JSON.stringify({ ...state, __stores: buildStoresPayload() }));
}

// Ada perubahan di perangkat ini yang belum sampai ke server?
function syncHasLocalChanges() {
  return Boolean(syncBase) && !syncEqual(syncBase, syncShrink(syncShared(syncSnapshot())));
}

// Dipanggil bersamaan dengan loadState(). Catatan versi hanya sah bila data lokal
// memang turunan versi itu; kalau tidak, server yang diikuti seperti perangkat baru.
function loadSyncBase() {
  syncBase = null;
  syncRev = null;
  syncKept = false;
  if (scopedKey(SYNC_BASE_KEY) === SYNC_BASE_KEY) return;
  try {
    const rev = localStorage.getItem(scopedKey(SYNC_REV_KEY));
    if (rev === SYNC_UNSENT) { syncBase = {}; return; } // tanpa acuan: gabungkan semuanya, jangan ada yang dibuang
    const saved = JSON.parse(localStorage.getItem(scopedKey(SYNC_BASE_KEY)));
    if (saved && syncIsObject(saved.data) && saved.rev && String(saved.rev) === rev) {
      syncBase = saved.data;
      syncRev = saved.rev;
      syncKept = true;
    }
  } catch { /* catatan rusak: anggap tidak ada */ }
}

function dropSyncBase() {
  localStorage.removeItem(scopedKey(SYNC_BASE_KEY));
  localStorage.removeItem(scopedKey(SYNC_REV_KEY));
  syncKept = false;
}

// Beri ruang untuk data. Tanda SYNC_UNSENT dari syncMarkUnsent tidak ikut dibuang.
function releaseSyncBase() {
  localStorage.removeItem(scopedKey(SYNC_BASE_KEY));
  if (syncKept) localStorage.removeItem(scopedKey(SYNC_REV_KEY));
  syncKept = false;
}

// Catatan versi tidak muat (penyimpanan penuh): tandai perubahan yang belum terkirim, supaya
// saat aplikasi dibuka lagi perubahan itu digabung dan tidak tertimpa isi server.
// Bila datanya sendiri belum muat, salinan di browser basi dan server yang diikuti.
function syncMarkUnsent() {
  if (syncKept || storeHeld.size || !syncHasLocalChanges()) return;
  try { localStorage.setItem(scopedKey(SYNC_REV_KEY), SYNC_UNSENT); } catch { /* benar-benar penuh */ }
}

// Simpan catatan versi bersama data yang mewakilinya. Bila salah satunya gagal
// (penyimpanan penuh), catatan dibuang supaya data lama tidak dikira perubahan baru.
function persistSyncBase() {
  if (!storePut(STORAGE_KEY, state) || storeHeld.size) { dropSyncBase(); return; }
  try {
    localStorage.setItem(scopedKey(SYNC_BASE_KEY), JSON.stringify({ rev: syncRev, data: syncBase }));
    localStorage.setItem(scopedKey(SYNC_REV_KEY), String(syncRev));
    syncKept = true;
  } catch {
    dropSyncBase();
  }
}
