// Tracker Daily — 05-storage
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';


/* ================= Penyimpanan browser penuh ================= */
// Browser memberi sekitar 5 MB, dan berkas di Dokumen cepat menghabiskannya. Tulisan yang ditolak
// dipegang di memori: tetap tampil, tetap terkirim ke akun, dan penggunanya selalu diberi tahu.
const storeHeld = new Map(); // kunci lengkap → teks JSON yang belum muat di browser
let storeWarnTimer = null;

function storeRead(key) {
  const full = scopedKey(key);
  return storeHeld.has(full) ? storeHeld.get(full) : localStorage.getItem(full);
}

// Mengembalikan false bila nilainya baru ada di memori.
function storePut(key, value) {
  const full = scopedKey(key);
  const text = JSON.stringify(value);
  try {
    localStorage.setItem(full, text);
  } catch {
    // lepas dulu catatan versi (hanya cadangan), lalu coba sekali lagi
    releaseSyncBase();
    try {
      localStorage.setItem(full, text);
    } catch (error) {
      console.warn(error);
      storeHeld.set(full, text);
      return false;
    }
  }
  storeHeld.delete(full);
  return true;
}

// Untuk perubahan dari pengguna: simpan, beri tahu bila penuh, lalu antre ke server.
function storeSave(key, value) {
  if (!storePut(key, value)) storeWarnFull();
  queueRemoteSave();
}

// Ditunda sebentar supaya menggantikan pesan "tersimpan" yang dipasang pemanggilnya.
function storeWarnFull() {
  clearTimeout(storeWarnTimer);
  storeWarnTimer = setTimeout(() => showToast('Penyimpanan browser penuh. Hapus dokumen berukuran besar supaya data bisa tersimpan.'), 0);
}

// Ruang baru saja dibebaskan: pindahkan yang masih di memori ke browser.
function storeFlush() {
  storeHeld.forEach((text, full) => {
    try {
      localStorage.setItem(full, text);
      storeHeld.delete(full);
    } catch { /* masih penuh */ }
  });
}

function createFreshState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    selectedYear: runtimeYear,
    selectedView: 'dashboard',
    selectedMonth: new Date().getMonth(),
    years: {},
  };
}

function loadState() {
  try {
    const parsed = JSON.parse(storeRead(STORAGE_KEY));
    if (parsed && parsed.schemaVersion === SCHEMA_VERSION && parsed.years) {
      return parsed;
    }
  } catch {
    // Fall back to a fresh state below.
  }

  // data inti hilang/rusak: catatan versi tidak berlaku lagi (lihat 05c-sync-merge.js)
  if (scopedKey(STORAGE_KEY) !== STORAGE_KEY) dropSyncBase();
  return createFreshState();
}

function saveState() {
  state.selectedYear = activeYear;
  state.selectedView = activeView;
  state.selectedMonth = activeMonth;
  state.openNavGroups = [...openNavGroups];
  if (storePut(STORAGE_KEY, state)) {
    storeFlush();
    // tandai data ini turunan versi server yang mana (tab lain bisa memegang versi berbeda)
    try { if (syncRev && syncKept) localStorage.setItem(scopedKey(SYNC_REV_KEY), String(syncRev)); } catch { dropSyncBase(); }
  } else storeWarnFull();
  queueRemoteSave();
}

// ===== Sinkron penuh: gabungkan store terpisah (jadwal/goals/projects/notes/daily) ke snapshot =====
function readStoreJson(key, fallback) {
  try {
    const raw = storeRead(key);
    if (raw == null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null ? fallback : parsed;
  } catch { return fallback; }
}

function buildStoresPayload() {
  const daily = loadDailyTasks();
  const dailyRows = Array.isArray(daily) ? daily.filter((x) => x && x.id) : [];
  return {
    jadwal: readStoreJson(JADWAL_STORE_KEY, []),
    goals: readStoreJson(GOALS_STORE_KEY, []),
    projects: readStoreJson(PROJ_STORE_KEY, []),
    notes: readStoreJson(NOTES_STORE_KEY, []),
    selfDev: readStoreJson(SELFDEV_STORE_KEY, []),
    dailyTasks: dailyRows,
    dailyLog: (daily && daily.__dailyLog) || {},
    // null bila pengguna belum pernah mengubah daftar rutinitas → jangan menimpa bawaan di perangkat lain
    dailyRoutines: Array.isArray(daily && daily.__routines) ? daily.__routines : null,
    savedAt: Date.now(),
  };
}

// Yang tidak muat di browser tetap dipegang di memori (storePut), jadi hasilnya selalu utuh.
function applyStoresPayload(stores) {
  if (!stores || typeof stores !== 'object') return;
  if (Array.isArray(stores.jadwal)) storePut(JADWAL_STORE_KEY, stores.jadwal);
  if (Array.isArray(stores.goals)) storePut(GOALS_STORE_KEY, stores.goals);
  if (Array.isArray(stores.projects)) storePut(PROJ_STORE_KEY, stores.projects);
  if (Array.isArray(stores.notes)) storePut(NOTES_STORE_KEY, stores.notes);
  if (Array.isArray(stores.selfDev)) storePut(SELFDEV_STORE_KEY, stores.selfDev);
  if (Array.isArray(stores.dailyTasks)) {
    storePut(DAILY_TASK_STORE_KEY, stores.dailyTasks);
    storePut(`${DAILY_TASK_STORE_KEY}.log`, stores.dailyLog && typeof stores.dailyLog === 'object' ? stores.dailyLog : {});
    // daftar rutinitas kustom (hanya bila memang ada di snapshot → [] tetap tersimpan)
    if (Array.isArray(stores.dailyRoutines)) storePut(`${DAILY_TASK_STORE_KEY}.routines`, stores.dailyRoutines);
  }
}

function cloneStateSnapshot() {
  if (typeof structuredClone === 'function') return structuredClone(state);
  return JSON.parse(JSON.stringify(state));
}

function isValidRemoteState(value) {
  return Boolean(
    value
    && typeof value === 'object'
    && value.schemaVersion === SCHEMA_VERSION
    && value.years
    && typeof value.years === 'object',
  );
}

function hasYearData(value) {
  return Boolean(value?.years && Object.keys(value.years).length);
}

function ensureYear(year) {
  const key = String(year);
  if (!state.years[key]) state.years[key] = { months: {} };

  for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
    ensureMonth(year, monthIndex);
  }

  return state.years[key];
}

function ensureMonth(year, monthIndex) {
  const yearKey = String(year);
  if (!state.years[yearKey]) state.years[yearKey] = { months: {} };
  const yearData = state.years[yearKey];
  const monthKey = String(monthIndex);

  if (!yearData.months[monthKey]) {
    yearData.months[monthKey] = createMonth(year, monthIndex);
  }

  normalizeMonth(yearData.months[monthKey], year, monthIndex);
  return yearData.months[monthKey];
}

const HABIT_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const HABIT_TIMES_MAX = 18;

function cleanHabitTimes(times) {
  return [...new Set((Array.isArray(times) ? times : []).filter((t) => HABIT_TIME.test(t)))].sort().slice(0, HABIT_TIMES_MAX);
}

// Kebiasaan dengan beberapa jam sehari menyimpan habit.times (urut); habit.time selalu jam pertamanya.
// habit.ticks["<slot>|JJ:MM"] = jam yang sudah dicentang selama harinya belum lengkap. Begitu semua
// jamnya tercentang, slots[slot] menjadi true dan catatannya dibuang. Dijalankan juga setelah
// penggabungan antar perangkat, jadi centang dari dua HP bisa saling melengkapi.
function normalizeHabitTimes(habit) {
  if (habit.times !== undefined) {
    let list = cleanHabitTimes(habit.times);
    // jam yang diubah lewat versi lama aplikasi hanya tertulis di habit.time
    if (list.length && HABIT_TIME.test(habit.time) && !list.includes(habit.time)) list = cleanHabitTimes([habit.time, ...list.slice(1)]);
    if (list.length) [habit.time] = list;
    if (list.length > 1) habit.times = list;
    else delete habit.times;
  }
  if (habit.ticks === undefined) return;
  const times = habit.times || [habit.time];
  const kept = {};
  new Set(Object.keys(habit.ticks || {}).map((key) => key.split('|')[0])).forEach((slot) => {
    if (habit.slots[slot] !== false) return;
    const ticked = times.filter((time) => habit.ticks[`${slot}|${time}`] === true);
    if (ticked.length === times.length) habit.slots[slot] = true;
    else ticked.forEach((time) => { kept[`${slot}|${time}`] = true; });
  });
  if (Object.keys(kept).length) habit.ticks = kept;
  else delete habit.ticks;
}

/* Hari kebiasaan. Mingguan: 0 = Minggu … 6 = Sabtu; bulanan: tanggal 1–31; harian tidak memakainya.
   habit.day selalu hari pertama; habit.days hanya ada bila harinya lebih dari satu (mis. Senin dan Rabu).
   Kebiasaan berhari banyak dicentang per tanggal: habit.dates["<tanggal>"] = tanggal itu selesai,
   habit.dates["<tanggal>|JJ:MM"] = satu jamnya selesai. Begitu semua tanggal dalam satu kotak
   minggu/bulan selesai, slots[slot] menjadi true dan catatannya dibuang. */
function cleanHabitDays(days, categoryKey) {
  if (categoryKey === 'daily') return [];
  const monthly = categoryKey === 'monthly';
  const list = (Array.isArray(days) ? days : []).filter((d) => d !== null && d !== undefined && d !== '').map(Number)
    .filter((d) => Number.isInteger(d) && (monthly ? d >= 1 && d <= 31 : d >= 0 && d <= 6));
  // minggu dimulai dari Senin
  return [...new Set(list)].sort((a, b) => (monthly ? a - b : ((a + 6) % 7) - ((b + 6) % 7)));
}

function habitDays(habit, categoryKey) {
  if (habit.days) return habit.days;
  const own = cleanHabitDays([habit.day], categoryKey);
  return own.length ? own : [1];
}

// Tanggal jatuhnya satu hari pada kotak minggu/bulan itu. 0 = harinya tidak ada, mis. tidak ada
// Senin di sisa bulan tanggal 29–31. Tanggal 31 jatuh di hari terakhir bulan pendek.
function habitDayDate(categoryKey, day, slot, year, monthIndex) {
  if (categoryKey === 'daily') return slot + 1;
  const last = daysInMonth(year, monthIndex);
  if (categoryKey === 'monthly') return Math.min(day, last);
  const start = slot * 7 + 1;
  const date = start + ((day - new Date(year, monthIndex, start).getDay() + 7) % 7);
  return date <= last ? date : 0;
}

// Semua tanggal kebiasaan ini pada kotak itu, urut.
function habitDates(habit, categoryKey, slot, year, monthIndex) {
  // data lama tanpa hari: bebas kapan saja, batasnya akhir minggu/bulan
  if (categoryKey !== 'daily' && habit.day === undefined) {
    const last = daysInMonth(year, monthIndex);
    return [categoryKey === 'monthly' ? last : Math.min(slot * 7 + 7, last)];
  }
  const dates = habitDays(habit, categoryKey).map((day) => habitDayDate(categoryKey, day, slot, year, monthIndex));
  return [...new Set(dates)].filter(Boolean).sort((a, b) => a - b);
}

// Dijalankan juga setelah penggabungan antar perangkat, sama seperti normalizeHabitTimes.
function normalizeHabitDays(habit, categoryKey, year, monthIndex) {
  if (habit.days === undefined && habit.dates === undefined) return;
  let days = cleanHabitDays(habit.days, categoryKey);
  const own = cleanHabitDays([habit.day], categoryKey);
  // hari yang diubah lewat versi lama aplikasi hanya tertulis di habit.day
  if (days.length && own.length && !days.includes(own[0])) days = cleanHabitDays([...own, ...days.slice(1)], categoryKey);
  if (days.length) [habit.day] = days;
  if (days.length > 1) habit.days = days;
  else delete habit.days;

  const marks = habit.dates || {};
  const times = habit.times || [];
  const kept = {};
  habit.slots.forEach((on, slot) => {
    if (on) return;
    const dates = habitDates(habit, categoryKey, slot, year, monthIndex);
    const full = dates.filter((d) => marks[d] === true || (times.length > 1 && times.every((t) => marks[`${d}|${t}`] === true)));
    if (dates.length && full.length === dates.length) { habit.slots[slot] = true; return; }
    full.forEach((d) => { kept[d] = true; });
    dates.filter((d) => !full.includes(d)).forEach((d) => {
      times.forEach((t) => { if (marks[`${d}|${t}`] === true) kept[`${d}|${t}`] = true; });
    });
  });
  if (habit.days) delete habit.ticks;
  if (habit.days && Object.keys(kept).length) habit.dates = kept;
  else delete habit.dates;
}

// Kotak (habit.slots) tempat satu tanggal dicatat.
function habitSlotOfDate(categoryKey, date) {
  if (categoryKey === 'daily') return date - 1;
  return categoryKey === 'monthly' ? 0 : Math.floor((date - 1) / 7);
}

/* Lama mengerjakan (lihat habit-timer.js). Kuncinya "<tanggal>", atau "<tanggal>|JJ:MM" bila jamnya beberapa.
   habit.spent[kunci] = detik dari Mulai sampai Selesai; centang tanpa Mulai tidak punya catatan ini.
   habit.run[kunci] = waktu tombol Mulai ditekan (milidetik), selama belum selesai.
   Catatan yang centangnya sudah tidak ada, dan Mulai yang lewat dari sehari, dibuang. Dijalankan juga
   setelah penggabungan antar perangkat, sama seperti normalizeHabitTimes. */
const HABIT_SPENT_KEY = /^([1-9]|[12]\d|3[01])(\|([01]\d|2[0-3]):[0-5]\d)?$/;
const HABIT_SPENT_MAX = 24 * 3600; // detik

function habitSpentOk(key, seconds) {
  return HABIT_SPENT_KEY.test(key) && Number.isFinite(seconds) && seconds >= 1 && seconds <= HABIT_SPENT_MAX;
}

function habitKeyDone(habit, categoryKey, key) {
  const [date, time] = key.split('|');
  const slot = habitSlotOfDate(categoryKey, Number(date));
  if (habit.slots[slot]) return true;
  if (habit.days) return Boolean(habit.dates?.[date] || (time && habit.dates?.[key]));
  return Boolean(time && habit.ticks?.[`${slot}|${time}`]);
}

function normalizeHabitSpent(habit, categoryKey, year, monthIndex) {
  const keep = (field, ok) => {
    if (habit[field] === undefined) return;
    const kept = Object.entries(habit[field] || {})
      .filter(([key, value]) => HABIT_SPENT_KEY.test(key) && Number(key.split('|')[0]) <= daysInMonth(year, monthIndex) && ok(key, value));
    if (kept.length) habit[field] = Object.fromEntries(kept);
    else delete habit[field];
  };
  const times = habit.times || [''];
  keep('spent', (key, seconds) => habitSpentOk(key, seconds) && habitKeyDone(habit, categoryKey, key));
  keep('run', (key, start) => Number.isFinite(start) && Date.now() - start < HABIT_SPENT_MAX * 1000
    && times.includes(key.split('|')[1] || '') && !habitKeyDone(habit, categoryKey, key));
}

function normalizeMonth(monthData, year, monthIndex) {
  if (!monthData.categories) monthData.categories = {};

  CATEGORY_ORDER.forEach((categoryKey) => {
    if (!Array.isArray(monthData.categories[categoryKey])) {
      monthData.categories[categoryKey] = [];
    }

    const expectedSlots = slotCountFor(categoryKey, year, monthIndex);
    monthData.categories[categoryKey].forEach((habit) => {
      if (!habit.id) habit.id = uid(categoryKey.slice(0, 2));
      if (!habit.category) habit.category = categoryKey;
      if (typeof habit.active !== 'boolean') habit.active = true;
      if (HABIT_NAME_TRANSLATIONS[habit.name]) habit.name = HABIT_NAME_TRANSLATIONS[habit.name];
      habit.points = normalizeHabitPoints(habit.points) || suggestHabitPoints(habit.name, categoryKey);
      if (!Array.isArray(habit.slots)) habit.slots = [];
      habit.slots = Array.from({ length: expectedSlots }, (_, index) => Boolean(habit.slots[index]));
      normalizeHabitTimes(habit);
      normalizeHabitDays(habit, categoryKey, year, monthIndex);
      normalizeHabitSpent(habit, categoryKey, year, monthIndex);
    });
  });
}

function getAllHabits(monthData, includeInactive = false) {
  return CATEGORY_ORDER.flatMap((categoryKey) => (
    monthData.categories[categoryKey]
      .filter((habit) => includeInactive || habit.active)
      .map((habit) => ({ ...habit, categoryKey }))
  ));
}

// --- ditambahkan dari app.js (STAGE 2): createHabit, createMonth ---


// when = { times: ['JJ:MM', …] atau time: 'JJ:MM', days: [hari, …] atau day }: jam wajib diisi pengguna; hari hanya untuk mingguan & bulanan.
function createHabit(name, categoryKey, year, monthIndex, points = null, when = {}) {
  const habit = {
    id: uid(categoryKey.slice(0, 2)),
    name,
    category: categoryKey,
    active: true,
    points: normalizeHabitPoints(points) || suggestHabitPoints(name, categoryKey),
    slots: Array(slotCountFor(categoryKey, year, monthIndex)).fill(false),
    createdAt: Date.now(),
  };
  const times = cleanHabitTimes(when.times || [when.time]);
  if (times.length) [habit.time] = times;
  if (times.length > 1) habit.times = times;
  const days = cleanHabitDays(when.days || [when.day], categoryKey);
  if (days.length) [habit.day] = days;
  if (days.length > 1) habit.days = days;
  return habit;
}

function createMonth(year, monthIndex) {
  const categories = {};
  CATEGORY_ORDER.forEach((categoryKey) => {
    categories[categoryKey] = demoSeedEnabled()
      ? DEFAULT_HABITS[categoryKey].map((name) => createHabit(name, categoryKey, year, monthIndex, null, { time: DEFAULT_HABIT_TIMES[name] }))
      : [];
  });
  return { categories };
}
