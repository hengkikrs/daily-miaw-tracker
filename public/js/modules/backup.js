// Tracker Daily — backup
// Cadangan data: unduh semua isi tracker sebagai satu file, dan pulihkan dari file itu.
// Memulihkan bersifat menambah: data yang ada sekarang tidak dihapus (lihat syncMerge).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

const BACKUP_MAX_BYTES = 60 * 1024 * 1024;

function downloadJson(fileName, value) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function backupCardHtml() {
  return `<section class="panel lap-card">
      <div class="lap-card-head"><h2><span class="lap-dot"></span>Cadangan data</h2></div>
      <p class="lap-para">Simpan salinan seluruh isi tracker ke perangkatmu. Bila suatu saat ada yang hilang, pulihkan dari file itu. Data yang ada sekarang tidak dihapus.</p>
      <div class="lap-actions">
        <button type="button" class="lap-btn" data-backup="save">${uiIcon('download')} Unduh cadangan</button>
        <button type="button" class="lap-btn ghost" data-backup="load">${uiIcon('restore')} Pulihkan dari file</button>
        <input type="file" id="backupFile" accept="application/json,.json" hidden />
      </div>
    </section>`;
}

function handleBackupAction(btn) {
  if (btn.dataset.backup === 'save') {
    downloadJson(`cadangan-miaw-tracker-${taskTodayIso()}.json`, { app: 'miaw-tracker', savedAt: Date.now(), data: syncSnapshot() });
    showToast('Cadangan diunduh. Simpan filenya di tempat yang aman.');
  } else {
    dom.content.querySelector('#backupFile')?.click();
  }
  return true;
}

function handleBackupFile(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  if (file.size > BACKUP_MAX_BYTES) { showToast('File terlalu besar untuk sebuah cadangan.'); return; }
  const reader = new FileReader();
  reader.onerror = () => showToast('File tidak bisa dibaca.');
  reader.onload = () => {
    let saved = null;
    try { saved = JSON.parse(String(reader.result)); } catch { /* ditangani di bawah */ }
    if (!saved || saved.app !== 'miaw-tracker' || !isValidRemoteState(saved.data)) {
      showToast('Ini bukan file cadangan Miaw Tracker.');
      return;
    }
    if (!askConfirm(`Pulihkan cadangan tanggal ${lapDateId(new Date(Number(saved.savedAt) || 0))}? Isinya digabung dengan data yang ada sekarang.`)) return;
    restoreBackup(saved.data);
  };
  reader.readAsText(file);
}

// Isi file belum tentu asli. Kolom teknis (id, jam, ikon, warna, status) dipakai apa adanya
// di HTML, jadi tandanya dibuang di sini. Judul, catatan, dan isian lembar tidak diubah: semuanya
// sudah disaring saat ditampilkan. Nama kolom dicocokkan utuh, karena isian lembar Pengembangan
// Diri juga bernama seperti "relevant" atau "threat".
const BACKUP_PLAIN_KEY = /^(id|at|kind|status|term|type|time|times|date|dates|day|days|start|end|from|to|due|deadline|target|created|updated|icon|color|priority|repeat|reminder|estimate)$|(Id|At|Date)$/;

// sheet = sedang di dalam isian lembar Pengembangan Diri: yang teknis di sana hanya id.
function backupClean(value, key = '', sheet = false) {
  if (Array.isArray(value)) return value.map((v) => backupClean(v, key, sheet));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [
      k.replace(/[<>"'`]/g, ''),
      backupClean(v, k, sheet || (k === 'data' && typeof value.method === 'string')),
    ]));
  }
  if (typeof value !== 'string') return value;
  if (sheet) return /^id$|Id$/.test(key) ? value.replace(/[<>"'`]/g, '') : value;
  if (key === 'url') return /^https?:\/\//i.test(value.trim()) ? value.trim() : '';
  if (key === 'data') return value.startsWith('data:') ? value : '';
  if (key === 'priority') return ['high', 'med', 'low'].includes(value) ? value : 'med';
  if (key === 'updated' || key === 'created') return Number(value) || Date.now();
  return BACKUP_PLAIN_KEY.test(key) ? value.replace(/[<>"'`]/g, '') : value;
}

function restoreBackup(raw) {
  const data = backupClean(raw);
  const notes = data.__stores?.notes;
  if (Array.isArray(notes)) notes.forEach((n) => { if (n && n.body) n.body = sanitizeNoteHtml(n.body); });
  const local = syncSnapshot();
  const merged = syncMerge(undefined, syncShared(local), syncShared(data));
  applyStoresPayload(merged.__stores);
  const next = { ...merged };
  delete next.__stores;
  SYNC_VIEW_KEYS.forEach((k) => { if (local[k] !== undefined) next[k] = local[k]; });
  state = next;
  ensureYear(activeYear);
  saveState();
  renderShell();
  showToast(storeHeld.size ? 'Penyimpanan browser penuh, sebagian cadangan belum masuk.' : 'Cadangan dipulihkan.');
}
