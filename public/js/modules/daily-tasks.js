// Tracker Daily — daily-tasks
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';


/* ============ DAILY TASK (kegiatan rutin non-project) ============ */
const DAILY_TASK_STORE_KEY = 'miaw-tracker.daily-tasks.v1';
const DAILY_ROUTINES = [
  { id: 'r1', title: 'Olahraga 30 menit', time: '06:30', icon: '🏃', priority: 'med', days: 'everyday', note: '' },
  { id: 'r2', title: 'Baca buku / artikel', time: '20:30', icon: '📚', priority: 'low', days: 'everyday', note: '' },
  { id: 'r3', title: 'Cek & balas pesan pelanggan', time: '09:00', icon: '💬', priority: 'high', days: 'weekdays', note: '' },
  { id: 'r4', title: 'Setoran & catat keuangan', time: '17:00', icon: '🧾', priority: 'med', days: 'weekdays', note: '' },
  { id: 'r5', title: 'Planning mingguan', time: '07:00', icon: '🗓️', priority: 'med', days: 'monday', note: '' },
  { id: 'r6', title: 'Bersih-bersih rumah', time: '08:00', icon: '🧹', priority: 'low', days: 'sunday', note: '' },
];
// Nilai `days` rutinitas: everyday | weekdays | weekend | 'd:1,3' (0 = Minggu).
// 'monday' dan 'sunday' adalah nilai lama yang tetap dikenali.
const DAILY_DAY_MODES = [
  ['everyday', 'Setiap hari'],
  ['weekdays', 'Senin–Jumat'],
  ['weekend', 'Sabtu & Minggu'],
  ['custom', 'Pilih hari sendiri'],
];
const DAILY_DOW_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

// Pecah nilai `days` menjadi pilihan di form.
function dailyDaysParts(days) {
  const v = String(days || 'everyday');
  if (v === 'monday') return { mode: 'custom', dows: [1] };
  if (v === 'sunday') return { mode: 'custom', dows: [0] };
  if (v.startsWith('d:')) return { mode: 'custom', dows: v.slice(2).split(',').filter(Boolean).map(Number) };
  return { mode: DAILY_DAY_MODES.some(([k]) => k === v) ? v : 'everyday', dows: [] };
}

function dailyDaysLabel(days) {
  const p = dailyDaysParts(days);
  if (p.mode !== 'custom') return DAILY_DAY_MODES.find(([k]) => k === p.mode)[1];
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => p.dows.includes(d)).map((d) => DAILY_DOW_NAMES[d]).join(', ');
}
let dailyTab = 'today';        // today | rutin | selesai
let dailyAdding = false;
let dailyDraft = null;
let dailyDetailId = null;
let dailyDetailFrom = null;         // halaman asal bila detail dibuka dari tab lain
let dailyLaterAll = false;          // daftar "Mendatang" ditampilkan penuh
let dailyEditingRoutineId = null;   // id rutinitas yang sedang diubah (null = tambah baru)
let dailyEditingTaskId = null;      // id kegiatan sekali (agenda hari ini) yang sedang diubah
let dailyAddKind = 'rutin';         // rutin | sekali  (jenis yang ditambahkan form)
let dailyFocusKey = null;           // `${kind}:${id}` item daily yang sesi fokusnya berjalan
let dailyFocusInterval = null;

function dailyTodayIso() { return taskTodayIso(); }

function dailyDowOf(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getDay(); // 0=Min
}

function dailyRoutineApplies(r, iso) {
  const dow = dailyDowOf(iso);
  if (r.days === 'everyday') return true;
  if (r.days === 'weekdays') return dow >= 1 && dow <= 5;
  if (r.days === 'weekend') return dow === 0 || dow === 6;
  const p = dailyDaysParts(r.days);
  return p.mode === 'custom' ? p.dows.includes(dow) : true;
}

function loadDailyTasks() {
  let list = null;
  try {
    const raw = JSON.parse(localStorage.getItem(scopedKey(DAILY_TASK_STORE_KEY)) || 'null');
    if (Array.isArray(raw)) list = raw;
  } catch { /* seed */ }
  if (!Array.isArray(list) && !demoSeedEnabled()) list = [];
  if (!Array.isArray(list)) {
    list = [
      { id: 'dt1', title: 'Minum 8 gelas air', icon: '💧', time: '', priority: 'low', date: dailyTodayIso(), done: false, routine: false, activity: [{ text: 'Rutinitas dibuat', at: Date.now() - 86400000 }] },
      { id: 'dt2', title: 'Kirim invoice klien', icon: '📮', time: '13:00', priority: 'high', date: dailyTodayIso(), done: false, routine: false, activity: [] },
      { id: 'dt3', title: 'Belanja sayur', icon: '🥬', time: '16:00', priority: 'med', date: taskDateOffset(1), done: false, routine: false, activity: [] },
      { id: 'dt4', title: 'Rapat komunitas', icon: '👥', time: '19:30', priority: 'low', date: taskDateOffset(2), done: false, routine: false, activity: [] },
    ];
  }
  // skor streak/riwayat rutinitas dibangun dari log harian
  if (!list.__dailyLog) {
    try {
      const raw = JSON.parse(localStorage.getItem(scopedKey(`${DAILY_TASK_STORE_KEY}.log`)) || '{}');
      list.__dailyLog = (raw && typeof raw === 'object') ? raw : {};
    } catch { list.__dailyLog = {}; }
  }
  // daftar rutinitas kustom (bila pengguna pernah menambah/mengubah/menghapus).
  // Disimpan di kunci terpisah karena saveDailyTasks() menulis hasil filter() — properti array tidak ikut tersimpan.
  try {
    const rawR = JSON.parse(localStorage.getItem(scopedKey(`${DAILY_TASK_STORE_KEY}.routines`)) || 'null');
    if (Array.isArray(rawR)) { list.__routines = rawR; list.__hasRoutines = true; }
  } catch { /* abaikan */ }
  return list;
}

function saveDailyTasks(list) {
  const plain = list.filter((x) => x && x.id);
  const log = list.__dailyLog || {};
  const routines = Array.isArray(list.__routines) ? list.__routines : null;
  try {
    localStorage.setItem(scopedKey(DAILY_TASK_STORE_KEY), JSON.stringify(plain));
    localStorage.setItem(scopedKey(`${DAILY_TASK_STORE_KEY}.log`), JSON.stringify(log));
    if (routines) localStorage.setItem(scopedKey(`${DAILY_TASK_STORE_KEY}.routines`), JSON.stringify(routines));
  } catch { /* ignore */ }
  if (typeof queueRemoteSave === 'function') queueRemoteSave();
}

function dailyRoutineDoneKey(r, iso) { return `${iso}:${r.id}`; }

/* ── Rutinitas tersimpan (store) ─────────────────────────────────────────────
   Daftar rutinitas bawaan (DAILY_ROUTINES) hanya menjadi benih. Begitu pengguna
   menambah/mengubah/menghapus, daftar lengkapnya disimpan di properti
   `__routines` pada store daily-tasks (pola sama seperti `__dailyLog`), sehingga
   id rutinitas bawaan tetap sama dan riwayat/streak tidak hilang. */
function loadDailyRoutines() {
  const store = loadDailyTasks();
  const list = Array.isArray(store.__routines) ? store.__routines : null;
  if (Array.isArray(list)) return list.filter((r) => r && r.id && r.title);
  return demoSeedEnabled() ? DAILY_ROUTINES : [];
}

function saveDailyRoutines(routines) {
  const store = loadDailyTasks();
  store.__routines = (routines || []).map((r) => {
    const out = {
      id: r.id,
      title: r.title,
      icon: r.icon || '📌',
      time: r.time || '',
      priority: r.priority || 'med',
      days: r.days || 'everyday',
      note: r.note || '',
    };
    if (r.category) out.category = r.category;
    // jejak sesi fokus + aktivitas harus ikut tersimpan saat rutinitas diubah
    if (Array.isArray(r.activity) && r.activity.length) out.activity = r.activity.slice(-30);
    if (r.actual) out.actual = r.actual;
    if (r.focusAt) out.focusAt = r.focusAt;
    if (r.focusPausedSince) out.focusPausedSince = r.focusPausedSince;
    if (r.focusPauseAccum) out.focusPauseAccum = r.focusPauseAccum;
    return out;
  });
  saveDailyTasks(store);
}

function dailyRoutineById(id) {
  return loadDailyRoutines().find((r) => r.id === id) || null;
}

function dailyRoutineNewId() {
  return `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/* Hapus jejak log (streak/riwayat) milik rutinitas yang dihapus. */
function dailyPurgeRoutineLog(id) {
  const store = loadDailyTasks();
  const log = store.__dailyLog || {};
  Object.keys(log).forEach((k) => { if (k.endsWith(`:${id}`)) delete log[k]; });
  store.__dailyLog = log;
  saveDailyTasks(store);
}

/* Dipanggil dari submit handler di events/20-bind-events.js. */
function dailySubmitAdd(form) {
  const val = (n) => form.querySelector(`[name=${n}]`)?.value.trim() || '';
  const title = val('title');
  if (!title) return;
  const icon = val('icon') || '📌';
  const time = val('time');
  const priority = val('priority') || 'med';
  const category = val('category') || 'Umum';
  const kind = val('kind') === 'sekali' ? 'sekali' : 'rutin';
  const date = val('date') || dailyTodayIso();
  let days = val('days') || 'everyday';
  if (days === 'custom') {
    const dows = [...form.querySelectorAll('[name=dow]:checked')].map((x) => Number(x.value));
    if (kind === 'rutin' && !dows.length) { showToast('Pilih minimal satu hari.', true); return; }
    days = dows.length === 7 ? 'everyday' : `d:${dows.join(',')}`;
  }

  if (kind === 'rutin') {
    const list = loadDailyRoutines().slice();
    if (dailyEditingRoutineId) {
      const idx = list.findIndex((r) => r.id === dailyEditingRoutineId);
      if (idx >= 0) list[idx] = { ...list[idx], title, icon, time, priority, days, category };
      saveDailyRoutines(list);
      showToast('Kegiatan berulang disimpan.');
    } else {
      list.push({ id: dailyRoutineNewId(), title, icon, time, priority, days, category, note: '' });
      saveDailyRoutines(list);
      showToast('Kegiatan berulang ditambahkan.');
    }
  } else if (dailyEditingTaskId) {
    const store = loadDailyTasks();
    const t = store.find((x) => x.id === dailyEditingTaskId);
    if (t) {
      t.title = title;
      t.icon = icon;
      t.time = time;
      t.priority = priority;
      t.category = category;
      t.date = date;
      logTaskActivity(t, 'Detail kegiatan diperbarui');
      saveDailyTasks(store);
      showToast('Kegiatan diperbarui.');
    }
  } else {
    const store = loadDailyTasks();
    store.push({
      id: `dt${Date.now()}`,
      title,
      icon,
      time,
      priority,
      category,
      date,
      done: false,
      routine: false,
      activity: [{ text: 'Kegiatan ditambahkan', at: Date.now() }],
    });
    store.__dailyLog = store.__dailyLog || {};
    saveDailyTasks(store);
    showToast('Kegiatan ditambahkan.');
  }

  dailyAdding = false;
  dailyDraft = null;
  dailyEditingRoutineId = null;
  dailyEditingTaskId = null;
  dailyAddKind = kind;
  dailyTab = kind === 'rutin' ? 'rutin' : 'today'; // tampilkan hasilnya
  renderShell();
}

// Isi form yang sedang diketik disimpan dulu, supaya tidak hilang saat halaman digambar ulang.
function captureDailyForm() {
  const form = document.querySelector('#dailyAddForm');
  if (!form || !dailyAdding) return;
  const val = (n) => form.querySelector(`[name=${n}]`)?.value || '';
  const mode = val('days');
  dailyDraft = {
    title: val('title'), icon: val('icon'), time: val('time'), priority: val('priority'), category: val('category'),
    kind: val('kind'), date: val('date'),
    days: mode === 'custom' ? `d:${[...form.querySelectorAll('[name=dow]:checked')].map((x) => x.value).join(',')}` : mode,
  };
}

// Satu pintu untuk menandai kegiatan sekali selesai/dibuka lagi.
function dailySetTaskDone(id, done) {
  if (done) dailyEndFocusOf('task', id);
  const list = loadDailyTasks();
  const t = list.find((x) => x.id === id);
  if (!t) return;
  t.done = done;
  if (done) t.completedAt = dailyTodayIso(); else delete t.completedAt;
  logTaskActivity(t, done ? 'Kegiatan ditandai selesai' : 'Kegiatan dibuka kembali');
  saveDailyTasks(list);
}

function openDailyDetail(id) {
  dailyDetailFrom = activeView === 'task' ? null : activeView;
  dailyDetailId = id;
  activeView = 'task';
  openNavGroups.add(NAV_GROUP_OF.task);
  saveState();
  renderShell();
}

function dailyIsRoutineDone(r, iso) {
  const tasks = loadDailyTasks();
  const log = tasks.__dailyLog || {};
  return Boolean(log[dailyRoutineDoneKey(r, iso)]);
}
function dailySetRoutineDone(r, iso, done) {
  const tasks = loadDailyTasks();
  const log = tasks.__dailyLog || {};
  if (done) log[dailyRoutineDoneKey(r, iso)] = true; else delete log[dailyRoutineDoneKey(r, iso)];
  tasks.__dailyLog = log;
  saveDailyTasks(tasks);
}

function dailyRoutineStats(r) {
  // streak + 14 hari terakhir
  const log = (loadDailyTasks().__dailyLog || {});
  let streak = 0;
  for (let i = 0; i < 3650; i += 1) {
    const iso = taskDateOffset(-i);
    if (!dailyRoutineApplies(r, iso)) continue;
    if (log[dailyRoutineDoneKey(r, iso)]) streak += 1;
    else if (i > 0) break;
  }
  const hist = [];
  for (let i = 13; i >= 0; i -= 1) {
    const iso = taskDateOffset(-i);
    hist.push({ iso, on: dailyRoutineApplies(r, iso) && Boolean(log[dailyRoutineDoneKey(r, iso)]), skip: !dailyRoutineApplies(r, iso) });
  }
  const total = Object.keys(log).filter((k) => log[k] && k.endsWith(`:${r.id}`)).length;
  return { streak, hist, total };
}

// Semua yang perlu dilakukan pada satu tanggal, dari empat sumber:
// jadwal, kegiatan sekali, rutinitas, dan tugas proyek.
function dailyDayList(iso) {
  const items = loadJadwalEvents()
    .filter((e) => e.date === iso)
    .map((e) => ({ src: 'jadwal', id: e.id, jadwal: true, time: e.time || '', title: e.title, sub: e.category || '', from: 'Jadwal', color: jadwalCatColor(e.category), kind: e.kind === 'task' ? 'task' : 'event', done: !!e.done, prio: '' }));
  loadDailyTasks().forEach((t) => {
    if (t && t.id && t.date === iso) items.push(dailyTaskItem(t));
  });
  loadDailyRoutines().filter((r) => dailyRoutineApplies(r, iso)).forEach((r) => {
    items.push({ src: 'rutin', id: r.id, jadwal: false, time: r.time || '', title: r.title, icon: r.icon || '', sub: r.category || 'Umum', from: 'Berulang', color: 'var(--green)', kind: 'task', done: dailyIsRoutineDone(r, iso), prio: r.priority || 'med' });
  });
  loadTasks().forEach((t) => {
    if (t.date === iso) items.push(dailyProjectItem(t));
  });
  items.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  return items;
}

function dailyTaskItem(t) {
  return { src: 'daily', id: t.id, jadwal: false, date: t.date, time: t.time || '', title: t.title, icon: t.icon || '', sub: t.category || 'Umum', from: '', color: t.priority === 'high' ? 'var(--danger)' : t.priority === 'med' ? 'var(--amber)' : 'var(--green)', kind: 'task', done: !!t.done, prio: t.priority || 'med' };
}

function dailyProjectItem(t) {
  return { src: 'proyek', id: t.id, jadwal: false, date: t.date, time: t.time || '', title: t.title, sub: t.project || '', from: 'Proyek', color: jadwalCatColor(t.tag || t.project), kind: 'task', done: !!t.done, prio: t.priority || 'med' };
}

// Yang tampil sebagai "Hari ini": semua kegiatan ditambah kebiasaan yang jatuh pada hari ini.
function dailyTodayList() {
  const iso = dailyTodayIso();
  return [...dailyDayList(iso), ...habitDayRows(iso)].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
}

// Berapa yang selesai dari yang bisa dicentang (acara di jadwal tidak dihitung).
function dailyDaySummary(iso) { return dailySummaryOf(dailyDayList(iso)); }

function dailySummaryOf(rows) {
  const list = rows.filter((it) => it.kind === 'task');
  const done = list.filter((it) => it.done).length;
  return { total: list.length, done, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
}

// Belum selesai dan tanggalnya sudah lewat.
function dailyOverdueList() {
  const today = dailyTodayIso();
  const late = (t) => t && t.id && !t.done && t.date && t.date < today;
  return [...loadDailyTasks().filter(late).map(dailyTaskItem), ...loadTasks().filter(late).map(dailyProjectItem)]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

function dailyRowHtml(it, opt = {}) {
  const attr = {
    jadwal: [`data-daily-jadwal="${it.id}"`, `data-jadwal-check="${it.id}" data-src="j"`],
    daily: [`data-daily-open="${it.id}"`, `data-daily-toggle="${it.id}"`],
    rutin: [`data-daily-open="r:${it.id}"`, `data-daily-rt="${it.id}" data-iso="${dailyTodayIso()}"`],
    proyek: [`data-task-open="${it.id}"`, `data-jadwal-check="${it.id}" data-src="t"`],
    kebiasaan: ['data-dash-go="habits"', it.src === 'kebiasaan' ? habitTickAttr(...it.id.split('|'), it.iso) : ''],
  }[it.src];
  const chip = (text) => (text ? `<span class="task-chip tag">${escapeHtml(text)}</span>` : '');
  const check = it.doses ? it.doses.count : it.kind === 'task'
    ? `<label class="task-check-wrap"><input class="task-check" type="checkbox" ${it.done ? 'checked' : ''} aria-label="Tandai selesai: ${escapeHtml(it.title)}" ${attr[1]} /></label>`
    : `<span class="dt-event-dot"><span class="jadwal-dot" style="background:${it.color}"></span></span>`;
  const tools = [
    opt.move ? `<button class="small-button" type="button" data-daily-move="${it.src}:${it.id}">Ke hari ini</button>` : '',
    it.src === 'daily' ? `<button class="dt-tool edit" type="button" data-daily-edit="${it.id}" aria-label="Ubah kegiatan" title="Ubah kegiatan">${uiIcon('edit')}</button>` : '',
  ].join('');
  return `<div class="task-row ${it.done ? 'done' : ''} ${it.doses ? 'has-doses' : ''}">
      ${it.prio ? `<span class="task-prio p-${it.prio}" aria-hidden="true"></span>` : '<span class="task-prio" aria-hidden="true"></span>'}
      ${check}
      <span class="task-main" ${attr[0]} role="button" tabindex="0">
        <span class="task-name">${it.art || (it.icon ? `${escapeHtml(it.icon)} ` : '')}${escapeHtml(it.title)}</span>
        <span class="task-meta">${opt.date && it.date ? chip(taskDateRead(it.date)) : ''}${chip(it.from)}${chip(it.sub)}${it.time ? `<span class="task-time">${uiIcon('clock')} ${escapeHtml(it.time)}</span>` : ''}</span>
      </span>
      ${tools ? `<span class="dt-row-tools">${tools}</span>` : ''}
      ${it.doses ? it.doses.list : ''}
    </div>`;
}

const DAILY_CATEGORIES = ['Umum', 'Pekerjaan', 'Pribadi', 'Kesehatan', 'Belajar', 'Rumah', 'Keuangan'];

function dailyAddDraftDefaults() {
  return { title: '', icon: '📌', time: '', priority: 'med', category: 'Umum', date: dailyTodayIso() };
}

function renderDailyTaskView() {
  const todayIso = dailyTodayIso();
  const tasks = loadDailyTasks();
  const log = tasks.__dailyLog || {};
  const allTasks = tasks.filter((t) => t && t.id);
  const routines = loadDailyRoutines();
  const agenda = dailyTodayList();
  const { total: totalToday, done: doneTotal, pct } = dailySummaryOf(agenda);
  const now = new Date();
  const dateLabel = now.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const h = now.getHours();
  const greet = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 19 ? 'Selamat sore' : 'Selamat malam';

  const chip = (text, cls) => (text ? `<span class="task-chip ${cls || ''}">${escapeHtml(text)}</span>` : '');
  const prioDot = (p) => `<span class="task-prio p-${p || 'low'}" aria-label="Prioritas"></span>`;

  // tab rutin
  let body = '';
  if (dailyTab === 'rutin') {
    const cards = routines.map((r) => {
      const st = dailyRoutineStats(r);
      const daysLabel = dailyDaysLabel(r.days);
      const doneTodayR = dailyIsRoutineDone(r, todayIso);
      return `
        <section class="dt-card">
          <div class="dt-card-head">
            <span class="dt-ico">${escapeHtml(r.icon || '')}</span>
            <span class="dt-title" data-daily-open="r:${r.id}" role="button" tabindex="0" title="Lihat detail">
              <strong>${escapeHtml(r.title)}</strong>
              <small>${daysLabel}${r.time ? ` · ${uiIcon('clock')} ${escapeHtml(r.time)}` : ''} · ${uiIcon('flame')} ${st.streak}x beruntun</small>
              ${r.category ? `<span class="dt-tags"><span class="task-chip tag">${escapeHtml(r.category)}</span></span>` : ''}
            </span>
            <label class="task-check-wrap" title="${doneTodayR ? 'Sudah dilakukan hari ini' : 'Tandai selesai hari ini'}">
              <input class="task-check" type="checkbox" ${doneTodayR ? 'checked' : ''} data-daily-rt="${r.id}" data-iso="${todayIso}" />
            </label>
          </div>
          <div class="dt-hist" aria-hidden="true">
            ${st.hist.map((hh) => `<span class="dt-h ${hh.skip ? 'skip' : hh.on ? 'on' : ''}" title="${hh.iso}"></span>`).join('')}
          </div>
          <div class="dt-card-tools">
            <button class="dt-tool edit" type="button" data-daily-rtedit="${r.id}" aria-label="Ubah kegiatan" title="Ubah kegiatan">${uiIcon('edit')}</button>
            <button class="dt-tool" type="button" data-daily-rtdel="${r.id}" aria-label="Hapus kegiatan" title="Hapus kegiatan">${uiIcon('close')}</button>
          </div>
        </section>`;
    }).join('');
    body = routines.length
      ? `<div class="dt-cards">${cards}</div>`
      : `<div class="proj-empty"><span>${art('cat-sleep')}</span><b>Belum ada kegiatan berulang</b><p>Untuk urusan yang datang terus, misalnya buang sampah tiap Senin dan Kamis. Muncul sendiri di Hari Ini pada harinya.</p><button class="primary-button" type="button" data-daily-add>Tambah kegiatan berulang</button></div>`;
  } else if (dailyTab === 'selesai') {
    const doneRows = allTasks.filter((t) => t.done).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 30);
    body = `<section class="task-card task-section">
      <h2>Riwayat selesai</h2>
      <div class="task-list">
        ${doneRows.length ? doneRows.map((t) => `
          <div class="task-row done" data-daily-id="${t.id}">
            ${prioDot(t.priority)}
            <label class="task-check-wrap"><input class="task-check" type="checkbox" checked data-daily-toggle="${t.id}" /></label>
            <span class="task-main" data-daily-open="${t.id}" role="button" tabindex="0">
              <span class="task-name">${t.icon ? `${escapeHtml(t.icon)} ` : ''}${escapeHtml(t.title)}</span>
              <span class="task-meta">${chip(taskDateRead(t.date), 'tag')}${t.time ? `<span class="task-time">${uiIcon('clock')} ${escapeHtml(t.time)}</span>` : ''}</span>
            </span>
            <button class="task-del icon-button" type="button" data-daily-delete="${t.id}" aria-label="Hapus">${uiIcon('close')}</button>
          </div>`).join('') : '<p class="task-empty">Belum ada riwayat.</p>'}
      </div>
    </section>`;
  } else {
    // HARI INI: yang terlewat, lalu semua kegiatan hari ini, lalu yang akan datang
    const overdue = dailyOverdueList();
    const later = allTasks.filter((t) => t.date > todayIso && !t.done).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const laterShown = dailyLaterAll ? later : later.slice(0, 6);
    body = `
      ${overdue.length ? `
      <section class="task-card task-section dt-overdue">
        <div class="task-sec-head"><h2>Terlewat</h2>${overdue.length > 1 ? '<button class="small-button" type="button" data-daily-move="all">Pindahkan semua ke hari ini</button>' : ''}</div>
        <div class="task-list">${overdue.map((it) => dailyRowHtml(it, { date: true, move: true })).join('')}</div>
      </section>` : ''}
      <section class="task-card task-section">
        <div class="task-sec-head"><h2>Hari ini</h2><span class="task-sec-meta">${doneTotal}/${totalToday} selesai</span></div>
        ${habitNewMonthHtml()}
        <div class="task-list">${agenda.length ? agenda.map((it) => dailyRowHtml(it)).join('') : '<p class="task-empty">Belum ada kegiatan hari ini. Tekan tombol + untuk menambah.</p>'}</div>
      </section>
      ${later.length ? `
      <section class="task-card task-section">
        <div class="task-sec-head"><h2>Mendatang</h2><span class="task-sec-meta">${later.length} kegiatan</span></div>
        <div class="task-list">${laterShown.map((t) => dailyRowHtml(dailyTaskItem(t), { date: true })).join('')}</div>
        ${later.length > laterShown.length ? '<button class="small-button dt-more" type="button" data-daily-more>Tampilkan semua</button>' : ''}
      </section>` : ''}`;
  }

  const tabs = `
    <div class="dt-tabs" role="tablist">
      <button type="button" class="dt-tab ${dailyTab === 'today' ? 'on' : ''}" data-daily-tab="today">Hari Ini</button>
      <button type="button" class="dt-tab ${dailyTab === 'rutin' ? 'on' : ''}" data-daily-tab="rutin">Berulang</button>
      <button type="button" class="dt-tab ${dailyTab === 'selesai' ? 'on' : ''}" data-daily-tab="selesai">Selesai</button>
    </div>`;

  const draft = dailyDraft || dailyAddDraftDefaults();
  const draftKind = draft.kind || 'rutin';
  const dayParts = dailyDaysParts(draft.days);
  const addForm = dailyAdding ? `
    <form class="dt-add-card" id="dailyAddForm" data-kind="${draftKind}" data-days="${dayParts.mode}">
      <div class="jadwal-add-head"><span>${dailyEditingRoutineId || dailyEditingTaskId ? 'Ubah Kegiatan' : 'Tambah Kegiatan'}</span><button type="button" class="task-add-x" data-daily-cancel aria-label="Batal">×</button></div>
      <input name="title" type="text" maxlength="90" placeholder="Nama kegiatan…" autocomplete="off" required value="${escapeHtml(draft.title || '')}" />
      <div class="jadwal-add-grid">
        <label><span>Jenis</span><select name="kind" ${dailyEditingRoutineId || dailyEditingTaskId ? 'disabled' : ''}>
          <option value="sekali" ${draftKind === 'sekali' ? 'selected' : ''}>Sekali saja</option>
          <option value="rutin" ${draftKind === 'rutin' ? 'selected' : ''}>Berulang</option>
        </select></label>
        <label class="dt-f-date"><span>Tanggal</span><input name="date" type="date" value="${escapeHtml(draft.date || todayIso)}" /></label>
        <label class="dt-f-days"><span>Diulang</span><select name="days">
          ${DAILY_DAY_MODES.map(([v, label]) => `<option value="${v}" ${dayParts.mode === v ? 'selected' : ''}>${label}</option>`).join('')}
        </select></label>
        <label><span>Jam (opsional)</span><input name="time" type="time" value="${escapeHtml(draft.time || '')}" /></label>
        <label><span>Prioritas</span><select name="priority">
          <option value="low" ${draft.priority === 'low' ? 'selected' : ''}>Rendah</option>
          <option value="med" ${draft.priority === 'med' ? 'selected' : ''}>Sedang</option>
          <option value="high" ${draft.priority === 'high' ? 'selected' : ''}>Tinggi</option>
        </select></label>
        <label><span>Kategori</span><input name="category" maxlength="24" list="dailyCats" value="${escapeHtml(draft.category || 'Umum')}" placeholder="cth. Pekerjaan" /></label>
        <label><span>Ikon</span><select name="icon">${[...new Set([draft.icon || '📌', '📌', '💧', '🏃', '📚', '🧘', '🛒', '🐶', '🎸', '🧹', '📮', '💊', '🍎', '💻', '☎️', '🙏'])].map((ic) => `<option value="${ic}" ${draft.icon === ic ? 'selected' : ''}>${ic}</option>`).join('')}</select></label>
      </div>
      <div class="dt-dows" role="group" aria-label="Pilih hari">
        ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" name="dow" value="${d}" ${dayParts.dows.includes(d) ? 'checked' : ''} /><span>${DAILY_DOW_NAMES[d]}</span></label>`).join('')}
      </div>
      <datalist id="dailyCats">${DAILY_CATEGORIES.map((c) => `<option value="${c}"></option>`).join('')}</datalist>
      ${dailyEditingRoutineId || dailyEditingTaskId ? '' : '<p class="dt-f-days dt-hint">Ingin melatih diri, misalnya olahraga atau membaca? <button type="button" class="text-link" data-dash-go="habits">Tulis di Kebiasaan</button> supaya HP mengingatkan.</p>'}
      <button class="primary-button jadwal-add-save" type="submit">Simpan</button>
    </form>` : '';

  return `
  <section class="task-page dt-page">
    <div class="task-date"><strong>${greet}</strong> · ${escapeHtml(dateLabel)}</div>
    <div class="task-card task-progress-card">
      <div class="task-progress-head">
        <strong>${doneTotal} dari ${totalToday} selesai hari ini</strong>
        <span class="task-pct">${pct}%</span>
      </div>
      <div class="task-bar"><span style="width:${pct}%"></span></div>
      <div class="dt-progress-sub">${totalToday ? (doneTotal === totalToday ? 'Semua selesai. Kerja bagus!' : `${totalToday - doneTotal} lagi`) : 'Belum ada kegiatan untuk hari ini'}</div>
    </div>
    ${tabs}
    ${addForm}
    ${body}
    ${dailyAdding ? '' : '<button class="task-fab" type="button" data-daily-add aria-label="Tambah kegiatan">+</button>'}
  </section>`;
}

function dailyDetailOf(id) {
  return loadDailyTasks().find((x) => x.id === id) || null;
}

/* Detail daily bisa membuka kegiatan sekali (id langsung) atau rutinitas (`r:<id>`). */
function dailyDetailKind(id) { return String(id || '').indexOf('r:') === 0 ? 'rutin' : 'task'; }
function dailyDetailRawId(id) { return dailyDetailKind(id) === 'rutin' ? String(id).slice(2) : id; }
function dailyDetailItem(id) {
  return dailyDetailKind(id) === 'rutin' ? dailyRoutineById(dailyDetailRawId(id)) : dailyDetailOf(id);
}

function dailyFocusLoad(kind, id) {
  return kind === 'rutin' ? dailyRoutineById(id) : dailyDetailOf(id);
}

function dailyFocusSave(kind, item) {
  if (kind === 'rutin') {
    saveDailyRoutines(loadDailyRoutines().map((r) => (r.id === item.id ? { ...r, ...item } : r)));
    return;
  }
  const store = loadDailyTasks();
  const idx = store.findIndex((x) => x.id === item.id);
  if (idx >= 0) store[idx] = { ...store[idx], ...item };
  store.__dailyLog = store.__dailyLog || {};
  saveDailyTasks(store);
}

function dailyFocusItem() {
  if (!dailyFocusKey) return null;
  const cut = dailyFocusKey.indexOf(':');
  const kind = dailyFocusKey.slice(0, cut);
  const id = dailyFocusKey.slice(cut + 1);
  const item = dailyFocusLoad(kind, id);
  return item && item.focusAt ? { kind, id, item } : null;
}

// Sesi yang masih tercatat berjalan (mis. dimulai di perangkat lain) diambil alih di sini.
function dailyAdoptFocus(kind, id) {
  dailyFocusKey = `${kind}:${id}`;
  if (!dailyFocusInterval) dailyFocusInterval = setInterval(dailyTickFocus, 1000);
}

function dailyEndFocusOf(kind, id) {
  const item = dailyFocusLoad(kind, id);
  if (!item || !item.focusAt) return;
  dailyAdoptFocus(kind, id);
  dailyStopFocus();
}

function dailyStartFocus(kind, id) {
  // hanya satu sesi fokus yang berjalan pada satu waktu
  if (dailyFocusKey) dailyStopFocus();
  if (focusTaskId) stopFocus();
  const t = dailyFocusLoad(kind, id);
  if (!t || t.focusAt) return;
  t.focusAt = Date.now();
  t.focusPausedSince = null;
  t.focusPauseAccum = 0;
  logTaskActivity(t, 'Sesi fokus dimulai.');
  dailyFocusSave(kind, t);
  dailyFocusKey = `${kind}:${id}`;
  if (!dailyFocusInterval) dailyFocusInterval = setInterval(dailyTickFocus, 1000);
  showToast('Sesi fokus dimulai.');
  renderShell();
}

function dailyPauseFocus() {
  const f = dailyFocusItem();
  if (!f || f.item.focusPausedSince) return;
  f.item.focusPausedSince = Date.now();
  logTaskActivity(f.item, 'Fokus dijeda.');
  dailyFocusSave(f.kind, f.item);
  dailyTickFocus();
}

function dailyResumeFocus() {
  const f = dailyFocusItem();
  if (!f || !f.item.focusPausedSince) return;
  f.item.focusPauseAccum = (f.item.focusPauseAccum || 0) + (Date.now() - f.item.focusPausedSince);
  f.item.focusPausedSince = null;
  logTaskActivity(f.item, 'Fokus dilanjutkan.');
  dailyFocusSave(f.kind, f.item);
  dailyTickFocus();
}

function dailyStopFocus() {
  const f = dailyFocusItem();
  if (f) {
    f.item.actual = (f.item.actual || 0) + focusElapsedMs(f.item) / 60000;
    f.item.focusAt = null;
    f.item.focusPausedSince = null;
    f.item.focusPauseAccum = 0;
    logTaskActivity(f.item, 'Sesi fokus dihentikan.');
    dailyFocusSave(f.kind, f.item);
  }
  dailyFocusKey = null;
  if (dailyFocusInterval) { clearInterval(dailyFocusInterval); dailyFocusInterval = null; }
  renderShell();
}

function dailyTickFocus() {
  const f = dailyFocusItem();
  if (!f) return;
  const txt = focusSecondsLabel(focusElapsedMs(f.item));
  document.querySelectorAll('[data-daily-focus-live]').forEach((el) => { el.textContent = txt; });
  const pauseBtn = document.querySelector('[data-daily-focus-pause]');
  if (pauseBtn) pauseBtn.textContent = f.item.focusPausedSince ? 'Lanjut' : 'Jeda';
  const line = document.querySelector('.dt-focus-state');
  if (line) line.textContent = f.item.focusPausedSince ? 'Fokus dijeda' : 'Sesi fokus berjalan';
}

/* Kontrol sesi fokus — sengaja sebaris dengan tombol Tandai Selesai. */
function dailyFocusActionHtml(kind, id, item) {
  const key = `${kind}:${id}`;
  if (item.focusAt && dailyFocusKey === key) {
    return `<span class="dt-focus-inline${item.focusPausedSince ? ' paused' : ''}">
        <span class="task-focus-dotpulse"></span>
        <span class="dt-focus-state">${item.focusPausedSince ? 'Dijeda' : 'Fokus'}</span>
        <strong data-daily-focus-live>${focusSecondsLabel(focusElapsedMs(item))}</strong>
        <button class="secondary-button" type="button" data-daily-focus-pause>${item.focusPausedSince ? 'Lanjut' : 'Jeda'}</button>
        <button class="secondary-button danger" type="button" data-daily-focus-stop>Stop</button>
      </span>`;
  }
  return `<button class="secondary-button task-focus-btn" type="button" data-daily-focus-start="${key}">${item.actual ? '▶ Fokus Lagi' : '▶ Mulai Fokus'}</button>`;
}

function dailyActivityHtml(item) {
  const acts = Array.isArray(item.activity) ? [...item.activity].sort((a, b) => b.at - a.at) : [];
  return `<section class="task-card task-detail-sec">
      <h2>Riwayat</h2>
      <ul class="task-activity">
        ${acts.length ? acts.map((a) => `<li><span>${escapeHtml(a.text)}</span><time>${taskRelTime(a.at)}</time></li>`).join('') : '<li class="task-empty">Belum ada aktivitas.</li>'}
      </ul>
    </section>`;
}

function renderDailyDetail() {
  const kind = dailyDetailKind(dailyDetailId);
  const id = dailyDetailRawId(dailyDetailId);
  const item = dailyDetailItem(dailyDetailId);
  if (!item) return '';
  if (item.focusAt && dailyFocusKey !== `${kind}:${id}` && !dailyFocusItem()) dailyAdoptFocus(kind, id);
  const actsBlock = dailyActivityHtml(item);

  if (kind === 'rutin') {
    const st = dailyRoutineStats(item);
    const daysLabel = dailyDaysLabel(item.days);
    const doneTodayR = dailyIsRoutineDone(item, dailyTodayIso());
    return `
    <section class="task-page task-detail">
      <div class="task-detail-top">
        <button class="icon-button task-back" type="button" data-daily-back aria-label="Kembali">←</button>
        <strong>Detail Kegiatan</strong>
        <span></span>
      </div>
      <div class="task-card task-detail-head">
        <div class="task-detail-chips">
          <span class="task-chip status ${doneTodayR ? 'done' : 'prog'}">${doneTodayR ? 'Sudah hari ini' : 'Belum hari ini'}</span>
          <span class="task-chip tag">${escapeHtml(item.category || 'Umum')}</span>
        </div>
        <h2 class="task-detail-title">${item.icon ? `${escapeHtml(item.icon)} ` : ''}${escapeHtml(item.title)}</h2>
      </div>
      <div class="task-card task-detail-info">
        <div class="task-info-grid">
          <div class="task-info-cell"><span class="task-info-label">Jadwal</span><span class="task-info-value">${daysLabel}</span></div>
          <div class="task-info-cell"><span class="task-info-label">Jam</span><span class="task-info-value">${item.time || '—'}</span></div>
          <div class="task-info-cell"><span class="task-info-label">Beruntun</span><span class="task-info-value">${uiIcon('flame')} ${st.streak}x</span></div>
          <div class="task-info-cell"><span class="task-info-label">Total selesai</span><span class="task-info-value">${st.total || 0}x</span></div>
          ${item.actual ? `<div class="task-info-cell"><span class="task-info-label">Total fokus</span><span class="task-info-value">${Math.round(item.actual)} menit</span></div>` : ''}
        </div>
        <div class="dt-hist" aria-hidden="true">
          ${st.hist.map((hh) => `<span class="dt-h ${hh.skip ? 'skip' : hh.on ? 'on' : ''}" title="${hh.iso}"></span>`).join('')}
        </div>
      </div>
      <div class="task-detail-actions dt-actions-main">
        <button class="primary-button" type="button" data-daily-rt-toggle="${item.id}">${doneTodayR ? 'Batalkan Hari Ini' : 'Tandai Selesai Hari Ini'}</button>
        ${dailyFocusActionHtml('rutin', item.id, item)}
      </div>
      <div class="task-detail-actions dt-actions-sub">
        <button class="secondary-button" type="button" data-daily-rtedit="${item.id}">Ubah</button>
        <button class="secondary-button danger" type="button" data-daily-rtdel="${item.id}">Hapus</button>
      </div>
      ${actsBlock}
    </section>`;
  }

  const t = item;
  const prio = { high: ['Prioritas Tinggi', 'high'], med: ['Prioritas Sedang', 'med'], low: ['Prioritas Rendah', 'low'] }[t.priority || 'low'];
  return `
  <section class="task-page task-detail">
    <div class="task-detail-top">
      <button class="icon-button task-back" type="button" data-daily-back aria-label="Kembali">←</button>
      <strong>Detail Kegiatan</strong>
      <span></span>
    </div>
    <div class="task-card task-detail-head">
      <div class="task-detail-chips">
        <span class="task-chip prio ${prio[1]}">${prio[0]}</span>
        <span class="task-chip status ${t.done ? 'done' : 'prog'}">${t.done ? 'Selesai' : 'Belum selesai'}</span>
        <span class="task-chip tag">${escapeHtml(t.category || 'Umum')}</span>
      </div>
      <h2 class="task-detail-title">${t.icon ? `${escapeHtml(t.icon)} ` : ''}${escapeHtml(t.title)}</h2>
    </div>
    <div class="task-card task-detail-info">
      <div class="task-info-grid">
        <div class="task-info-cell"><span class="task-info-label">Tanggal</span><span class="task-info-value">${taskDateRead(t.date)}</span></div>
        <div class="task-info-cell"><span class="task-info-label">Jam</span><span class="task-info-value">${t.time || '—'}</span></div>
        <div class="task-info-cell"><span class="task-info-label">Kategori</span><span class="task-info-value">${escapeHtml(t.category || 'Umum')}</span></div>
        <div class="task-info-cell"><span class="task-info-label">Total fokus</span><span class="task-info-value">${Math.round(t.actual || 0)} menit</span></div>
      </div>
    </div>
    <div class="task-detail-actions dt-actions-main">
      <button class="primary-button" type="button" data-daily-toggle="${t.id}">${t.done ? 'Tandai Belum Selesai' : 'Tandai Selesai'}</button>
      ${dailyFocusActionHtml('task', t.id, t)}
    </div>
    <div class="task-detail-actions dt-actions-sub">
      <button class="secondary-button" type="button" data-daily-edit="${t.id}">Ubah</button>
      <button class="secondary-button danger" type="button" data-daily-delete="${t.id}">Hapus</button>
    </div>
    ${actsBlock}
  </section>`;
}

function handleDailyAction(btn) {
  captureDailyForm();
  if (btn.matches('[data-daily-tab]')) { dailyTab = btn.dataset.dailyTab; renderShell(); return true; }
  if (btn.matches('[data-daily-more]')) { dailyLaterAll = true; renderShell(); return true; }
  if (btn.matches('[data-daily-move]')) {
    // kegiatan/tugas yang terlewat dijadwalkan ulang ke hari ini
    const today = dailyTodayIso();
    const key = btn.dataset.dailyMove;
    const picked = key === 'all' ? dailyOverdueList() : dailyOverdueList().filter((it) => `${it.src}:${it.id}` === key);
    const ids = new Set(picked.map((it) => `${it.src}:${it.id}`));
    if ([...ids].some((k) => k.startsWith('daily:'))) {
      const list = loadDailyTasks();
      list.forEach((t) => { if (ids.has(`daily:${t.id}`)) { t.date = today; logTaskActivity(t, 'Dipindah ke hari ini'); } });
      saveDailyTasks(list);
    }
    if ([...ids].some((k) => k.startsWith('proyek:'))) {
      loadTasks().forEach((t) => { if (ids.has(`proyek:${t.id}`)) { t.date = today; logTaskActivity(t, 'Dipindah ke hari ini'); } });
      saveTasks();
    }
    showToast(`${picked.length} kegiatan dipindah ke hari ini.`);
    renderShell();
    return true;
  }
  if (btn.matches('[data-daily-add]')) {
    dailyAdding = true;
    dailyEditingRoutineId = null;
    dailyEditingTaskId = null; // tanpa ini, "+" saat form ubah terbuka menimpa kegiatan lama
    dailyAddKind = dailyTab === 'rutin' ? 'rutin' : 'sekali';
    dailyDraft = { ...dailyAddDraftDefaults(), kind: dailyAddKind, days: 'everyday' };
    renderShell(); setTimeout(() => document.querySelector('#dailyAddForm [name=title]')?.focus(), 30);
    return true;
  }
  if (btn.matches('[data-daily-cancel]')) { dailyAdding = false; dailyDraft = null; dailyEditingRoutineId = null; dailyEditingTaskId = null; renderShell(); return true; }
  if (btn.matches('[data-daily-rtedit]')) {
    const r = dailyRoutineById(btn.dataset.dailyRtedit);
    if (r) {
      dailyTab = 'rutin';
      dailyEditingRoutineId = r.id;
      dailyEditingTaskId = null;
      dailyDetailId = null; // form ubah ada di halaman daftar
      activeView = 'task';
      dailyAddKind = 'rutin';
      dailyAdding = true;
      dailyDraft = { title: r.title, icon: r.icon || '📌', time: r.time || '', priority: r.priority || 'med', kind: 'rutin', days: r.days || 'everyday', category: r.category || 'Umum' };
      renderShell(); setTimeout(() => document.querySelector('#dailyAddForm [name=title]')?.focus(), 30);
    }
    return true;
  }
  if (btn.matches('[data-daily-rtdel]')) {
    const id = btn.dataset.dailyRtdel;
    const target = dailyRoutineById(id);
    if (target) {
      if (!askConfirm(`Hapus kegiatan berulang "${target.title}" beserta riwayatnya?`)) return true;
      saveDailyRoutines(loadDailyRoutines().filter((r) => r.id !== id));
      dailyPurgeRoutineLog(id);
      if (dailyEditingRoutineId === id) { dailyEditingRoutineId = null; dailyAdding = false; dailyDraft = null; }
      if (dailyFocusKey === `rutin:${id}`) dailyStopFocus();
      showToast(`Kegiatan "${target.title}" dihapus.`);
      renderShell();
    }
    return true;
  }
  if (btn.matches('[data-daily-rt]')) {
    // checkbox: toggle selesai-hari-ini rutinitas
    if (tickIsStale(btn.dataset.iso)) return true;
    const r = dailyRoutineById(btn.dataset.dailyRt);
    const on = btn.checked;
    if (r) { if (on) dailyEndFocusOf('rutin', r.id); dailySetRoutineDone(r, btn.dataset.iso || dailyTodayIso(), on); renderShell(); }
    return true;
  }
  if (btn.matches('[data-daily-toggle]')) {
    const t = dailyDetailOf(btn.dataset.dailyToggle);
    if (t) { dailySetTaskDone(t.id, !t.done); renderShell(); }
    return true;
  }
  if (btn.matches('[data-daily-open]')) { openDailyDetail(btn.dataset.dailyOpen); return true; }
  if (btn.matches('[data-daily-jadwal]')) {
    // dari agenda → menuju jadwal (hari terpilih = tanggal agenda ini)
    const ev = loadJadwalEvents().find((x) => x.id === btn.dataset.dailyJadwal);
    if (ev) { jadwalSelIso = ev.date; activeView = 'jadwal'; state.selectedView = 'jadwal'; saveState(); renderShell(); }
    return true;
  }
  if (btn.matches('[data-daily-delete]')) {
    const list = loadDailyTasks();
    const target = list.find((x) => x.id === btn.dataset.dailyDelete);
    if (!target || !askConfirm(`Hapus kegiatan "${target.title}"?`)) return true;
    const plain = list.filter((x) => x && x.id !== btn.dataset.dailyDelete);
    plain.__dailyLog = list.__dailyLog || {};
    saveDailyTasks(plain);
    if (dailyDetailId === btn.dataset.dailyDelete) dailyDetailId = null;
    if (dailyFocusKey === `task:${btn.dataset.dailyDelete}`) dailyStopFocus();
    renderShell();
    return true;
  }
  if (btn.matches('[data-daily-back]')) {
    dailyDetailId = null;
    if (dailyDetailFrom) { activeView = dailyDetailFrom; dailyDetailFrom = null; saveState(); }
    renderShell();
    return true;
  }
  if (btn.matches('[data-daily-edit]')) {
    const t = dailyDetailOf(btn.dataset.dailyEdit);
    if (t) {
      dailyTab = 'today';
      dailyDetailId = null; // form ubah ada di halaman daftar
      activeView = 'task';
      dailyEditingTaskId = t.id;
      dailyEditingRoutineId = null;
      dailyAddKind = 'sekali';
      dailyAdding = true;
      dailyDraft = {
        title: t.title, icon: t.icon || '📌', time: t.time || '', priority: t.priority || 'med',
        category: t.category || 'Umum', kind: 'sekali', days: 'everyday', date: t.date,
      };
      renderShell();
      setTimeout(() => document.querySelector('#dailyAddForm [name=title]')?.focus(), 30);
    }
    return true;
  }
  if (btn.matches('[data-daily-rt-toggle]')) {
    const r = dailyRoutineById(btn.dataset.dailyRtToggle);
    if (r) {
      const iso = dailyTodayIso();
      const next = !dailyIsRoutineDone(r, iso);
      if (next) dailyEndFocusOf('rutin', r.id);
      dailySetRoutineDone(r, iso, next);
      showToast(next ? `Kegiatan "${r.title}" selesai hari ini.` : `Kegiatan "${r.title}" dibatalkan.`);
      renderShell();
    }
    return true;
  }
  if (btn.matches('[data-daily-focus-start]')) {
    const parts = String(btn.dataset.dailyFocusStart).split(':');
    if (parts.length >= 2) dailyStartFocus(parts[0], parts.slice(1).join(':'));
    return true;
  }
  if (btn.matches('[data-daily-focus-pause]')) {
    const f = dailyFocusItem();
    if (f) { if (f.item.focusPausedSince) dailyResumeFocus(); else dailyPauseFocus(); }
    return true;
  }
  if (btn.matches('[data-daily-focus-stop]')) { dailyStopFocus(); return true; }
  return false;
}
