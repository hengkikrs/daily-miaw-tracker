// Tracker Daily — reminders
// Jam tiap kebiasaan dan pengingat di HP (Web Push).
// Alur: aplikasi mengirim jadwal ke /api/push → server mengirim notifikasi pada jamnya →
// tombol "Selesai" di notifikasi dicatat server → aplikasi mengambilnya dan mencentang.
// Bagian yang jalan saat aplikasi tertutup: public/sw.js. Penjelasan: docs/modules/reminders.md.
// Teks berpasangan [Indonesia, Inggris], dipilih lewat sdT() (self-dev.js).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

const REMIND_STORE_KEY = 'miaw-tracker.reminders.v1'; // ada isinya = pengingat menyala di perangkat ini

let remindUser = '';          // akun pemilik variabel di bawah
let remindSent = '';          // jadwal terakhir yang diterima server
let remindDeviceSent = false; // perangkat ini sudah didaftarkan ulang sejak halaman dibuka
let remindAck = [];           // centang yang sudah diterapkan, tinggal dikabarkan ke server
let remindSeen = new Set();   // supaya centang yang sama tidak diterapkan dua kali
let remindRunning = null;
let remindAgain = false;
let remindPulledAt = 0;
let remindBusy = false;       // tombol di panel sedang bekerja
let remindOpenItem = null;    // pengingat yang diketuk, menunggu data siap
let habitTimeEdit = null;     // { category, id } kebiasaan yang jamnya sedang diubah

/* ================= Jam kebiasaan ================= */
function habitTime(habit) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(habit.time) ? habit.time : '';
}

function habitIsWeekly(categoryKey) { return categoryKey === 'weekly' || categoryKey === 'specificWeekly'; }

// Mingguan: 0 = Minggu … 6 = Sabtu. Bulanan: tanggal 1–31. Harian: tidak dipakai.
function habitDay(habit, categoryKey) {
  const day = Number(habit.day);
  if (habitIsWeekly(categoryKey)) return Number.isInteger(day) && day >= 0 && day <= 6 ? day : 1;
  return Number.isInteger(day) && day >= 1 && day <= 31 ? day : 1;
}

function weekdayName(day) {
  // 4 Januari 2026 hari Minggu
  return new Date(2026, 0, 4 + day).toLocaleDateString(dateLocale(), { weekday: 'long' });
}

function habitWhenText(habit, categoryKey) {
  const time = habitTime(habit);
  if (!time) return '';
  if (habitIsWeekly(categoryKey)) return `${weekdayName(habitDay(habit, categoryKey))} ${time}`;
  if (categoryKey === 'monthly') return `${sdT(['Tgl', 'Day'])} ${habitDay(habit, categoryKey)}, ${time}`;
  return time;
}

function habitDayOptions(categoryKey, selected) {
  const days = habitIsWeekly(categoryKey) ? [1, 2, 3, 4, 5, 6, 0] : Array.from({ length: 31 }, (_, i) => i + 1);
  return days.map((d) => `<option value="${d}" ${d === selected ? 'selected' : ''}>${habitIsWeekly(categoryKey) ? weekdayName(d) : d}</option>`).join('');
}

function habitDayLabel(categoryKey) {
  return habitIsWeekly(categoryKey) ? sdT(['Hari', 'Day']) : sdT(['Tanggal', 'Date']);
}

function habitTodayFor(categoryKey) {
  const now = new Date();
  return habitIsWeekly(categoryKey) ? now.getDay() : now.getDate();
}

// Kolom jam (wajib) dan hari di form tambah. Hari hanya tampil untuk mingguan & bulanan.
function habitWhenFields() {
  return `
    <label class="habit-time-field">
      <span>${sdT(['Jam', 'Time'])}</span>
      <input name="time" type="time" required />
    </label>
    <label class="habit-day-field" hidden>
      <span></span>
      <select name="day" disabled></select>
    </label>`;
}

function habitFormCategory(form) {
  const categoryKey = form.elements.category.value;
  const field = form.querySelector('.habit-day-field');
  const select = form.elements.day;
  field.hidden = categoryKey === 'daily';
  select.disabled = field.hidden;
  if (field.hidden) return;
  field.querySelector('span').textContent = habitDayLabel(categoryKey);
  select.innerHTML = habitDayOptions(categoryKey, habitTodayFor(categoryKey));
}

function habitTimeChip(habit, categoryKey) {
  const when = habitWhenText(habit, categoryKey);
  const label = when ? sdT(['Ubah jam', 'Change the time']) : sdT(['Beri jam', 'Set a time']);
  return `<button type="button" class="habit-time ${when ? '' : 'is-empty'}" data-action="edit-time" data-category="${categoryKey}" data-habit-id="${escapeHtml(habit.id)}" title="${label}" aria-label="${label}: ${escapeHtml(habit.name)}">${uiIcon('clock')}<span>${when || label}</span></button>`;
}

function openHabitTime(category, id) {
  habitTimeEdit = { category, id };
  renderShell();
  dom.content.querySelector('#habitTimeForm [name="time"]')?.focus();
}

function closeHabitTime() {
  habitTimeEdit = null;
  renderShell();
}

function habitTimeDialog() {
  const habit = habitTimeEdit && findHabit(habitTimeEdit.category, habitTimeEdit.id);
  if (!habit) return '';
  const cat = habitTimeEdit.category;
  return `<div class="doc-modal-wrap" role="dialog" aria-modal="true" aria-labelledby="habitTimeTitle" data-remind="close-time">
    <form class="doc-modal habit-time-modal" id="habitTimeForm" data-remind="keep">
      <div class="doc-modal-head"><b id="habitTimeTitle">${escapeHtml(habit.name)}</b></div>
      <div class="habit-time-pair">
        ${cat === 'daily' ? '' : `<label class="doc-field"><span>${habitDayLabel(cat)}</span><select name="day">${habitDayOptions(cat, habit.day === undefined ? habitTodayFor(cat) : habitDay(habit, cat))}</select></label>`}
        <label class="doc-field"><span>${sdT(['Jam', 'Time'])}</span><input name="time" type="time" value="${habitTime(habit)}" required /></label>
      </div>
      <div class="doc-modal-foot">
        <button type="button" class="secondary-button" data-remind="close-time">${sdT(['Batal', 'Cancel'])}</button>
        <button type="submit" class="primary-button">${sdT(['Simpan jam', 'Save time'])}</button>
      </div>
    </form>
  </div>`;
}

function setHabitTime(habit, time, day) {
  if (!habitTime({ time })) return false;
  habit.time = time;
  if (day !== null && day !== undefined && day !== '') habit.day = Number(day);
  return true;
}

function saveHabitTime(form) {
  const habit = habitTimeEdit && findHabit(habitTimeEdit.category, habitTimeEdit.id);
  const data = new FormData(form);
  if (!habit || !setHabitTime(habit, data.get('time'), data.get('day'))) return;
  habitTimeEdit = null;
  saveState();
  renderShell();
  showToast(sdT(['Jam kebiasaan disimpan.', 'Habit time saved.']));
}

// Kebiasaan lama yang belum punya jam. Bulan yang sudah lewat tidak perlu dilengkapi.
function habitsWithoutTime(monthData, year, monthIndex) {
  const now = currentTrackingDate();
  if (year * 12 + monthIndex < now.year * 12 + now.monthIndex) return [];
  return getAllHabits(monthData).filter((habit) => !habitTime(habit));
}

function habitTimesFormHtml(monthData, year, monthIndex) {
  const list = habitsWithoutTime(monthData, year, monthIndex);
  if (!list.length) return '';
  return `
    <form id="habitTimesForm" class="panel habit-times">
      <h2>${sdT([`${list.length} kebiasaan belum punya jam`, `${list.length} ${list.length === 1 ? 'habit has' : 'habits have'} no time yet`])}</h2>
      <p>${sdT(['Isi jam mengerjakannya, supaya pengingat tahu kapan harus muncul.', 'Set when you do each one, so the reminder knows when to appear.'])}</p>
      <ul>${list.map((habit) => {
        const cat = habit.categoryKey;
        const key = escapeHtml(`${cat}|${habit.id}`);
        return `<li>
          ${habitArt(habit.name, 'habit-art')}
          <strong>${escapeHtml(habit.name)}</strong>
          <span>${cat === 'daily' ? '' : `<select name="day|${key}" aria-label="${habitDayLabel(cat)}: ${escapeHtml(habit.name)}">${habitDayOptions(cat, habitTodayFor(cat))}</select>`}
          <input type="time" name="time|${key}" aria-label="${sdT(['Jam', 'Time'])}: ${escapeHtml(habit.name)}" /></span>
        </li>`;
      }).join('')}</ul>
      <button type="submit" class="primary-button">${sdT(['Simpan jam', 'Save times'])}</button>
    </form>`;
}

function saveHabitTimes(form) {
  const data = new FormData(form);
  let saved = 0;
  data.forEach((time, field) => {
    if (!field.startsWith('time|') || !time) return;
    const [, category, id] = field.split('|');
    const habit = findHabit(category, id);
    if (habit && setHabitTime(habit, time, data.get(`day|${category}|${id}`))) saved += 1;
  });
  if (!saved) {
    showToast(sdT(['Isi minimal satu jam dulu.', 'Fill in at least one time first.']));
    form.querySelector('input[type="time"]')?.focus();
    return;
  }
  saveState();
  renderShell();
  showToast(sdT([`Jam ${saved} kebiasaan disimpan.`, `${saved} habit ${saved === 1 ? 'time' : 'times'} saved.`]));
}

/* ================= Keadaan perangkat ================= */
function remindIsIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

function remindInstalled() {
  return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
}

function remindDeviceOn() {
  return isLoggedIn() && localStorage.getItem(scopedKey(REMIND_STORE_KEY)) !== null;
}

function remindStatus() {
  if (!canSyncRemote()) return 'none';
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!supported) return remindIsIos() && !remindInstalled() ? 'ios' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return remindDeviceOn() && Notification.permission === 'granted' ? 'on' : 'off';
}

function remindPanelHtml() {
  const status = remindStatus();
  if (status === 'none') return '';
  const iosNote = remindIsIos()
    ? `<p class="remind-note">${sdT(['Di iPhone, ketuk notifikasinya lalu ketuk Tandai selesai. Apple belum mengizinkan tombol langsung di notifikasi untuk aplikasi web.', 'On iPhone, tap the notification, then tap Mark as done. Apple does not allow buttons on notifications from web apps yet.'])}</p>`
    : '';
  if (status === 'on') {
    return `<section class="panel remind-panel is-on">
      <p class="remind-state">${uiIcon('bell')}<span>${sdT(['Pengingat menyala di perangkat ini', 'Reminders are on for this device'])}</span></p>
      <div class="remind-actions">
        <button type="button" class="small-button" data-remind="test" ${remindBusy ? 'disabled' : ''}>${sdT(['Kirim contoh', 'Send a sample'])}</button>
        <button type="button" class="small-button" data-remind="off" ${remindBusy ? 'disabled' : ''}>${sdT(['Matikan', 'Turn off'])}</button>
      </div>
      <details><summary>${sdT(['Notifikasinya tidak muncul?', 'Not seeing notifications?'])}</summary>
        <p>${sdT(['Pastikan mode Jangan Ganggu mati dan notifikasi untuk browser atau Miaw Tracker diizinkan di pengaturan HP. Di beberapa HP Android, matikan juga penghemat baterai untuk browsernya.', 'Make sure Do Not Disturb is off and notifications for your browser or Miaw Tracker are allowed in the phone settings. On some Android phones, also turn off battery saving for the browser.'])}</p>
        ${iosNote}
      </details>
    </section>`;
  }
  const intro = remindIsIos()
    ? ['Saat jamnya tiba, notifikasi muncul di HP. Ketuk notifikasinya, lalu ketuk Tandai selesai.', 'When it is time, a notification appears on your phone. Tap it, then tap Mark as done.']
    : ['Saat jamnya tiba, notifikasi muncul di HP. Ketuk Selesai di notifikasi itu dan kebiasaannya langsung tercentang, tanpa membuka aplikasi.', 'When it is time, a notification appears on your phone. Tap Done on it and the habit is ticked, without opening the app.'];
  const body = {
    off: `<p>${sdT(intro)}</p>
      <button type="button" class="primary-button" data-remind="on" ${remindBusy ? 'disabled' : ''}>${uiIcon('bell')} ${remindBusy ? sdT(['Menyalakan…', 'Turning on…']) : sdT(['Nyalakan pengingat', 'Turn on reminders'])}</button>`,
    ios: `<p>${sdT(['Di iPhone, pengingat baru bisa menyala setelah Miaw Tracker dipasang di Layar Utama:', 'On iPhone, reminders only work after Miaw Tracker is added to the Home Screen:'])}</p>
      <ol>
        <li>${sdT(['Buka halaman ini di Safari, lalu ketuk tombol Bagikan.', 'Open this page in Safari, then tap the Share button.'])}</li>
        <li>${sdT(['Pilih “Tambah ke Layar Utama”.', 'Choose “Add to Home Screen”.'])}</li>
        <li>${sdT(['Buka Miaw Tracker dari Layar Utama, masuk lagi, lalu nyalakan pengingat di halaman ini.', 'Open Miaw Tracker from the Home Screen, sign in again, then turn on reminders on this page.'])}</li>
      </ol>${iosNote}`,
    denied: `<p>${sdT(['Notifikasi diblokir di perangkat ini. Ketuk ikon di sebelah alamat situs, buka Izin, izinkan Notifikasi, lalu muat ulang halaman.', 'Notifications are blocked on this device. Tap the icon next to the site address, open Permissions, allow Notifications, then reload the page.'])}</p>`,
    unsupported: `<p>${sdT(['Browser ini belum bisa menampilkan pengingat. Buka Miaw Tracker lewat Chrome, Edge, atau Firefox versi terbaru.', 'This browser cannot show reminders. Open Miaw Tracker in a recent Chrome, Edge, or Firefox.'])}</p>`,
  }[status];
  return `<section class="panel remind-panel"><h2>${uiIcon('bell')} ${sdT(['Pengingat di HP', 'Phone reminders'])}</h2>${body}</section>`;
}

/* ================= Menghubungi server ================= */
async function remindAsk(body, keepalive = false) {
  const token = keepalive ? authSession?.access_token : await getAccessToken();
  if (!token) throw new Error('Sesi tidak tersedia.');
  const response = await fetch('/api/push', {
    method: 'POST',
    keepalive,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ lang: APP_LANG === 'en' ? 'en' : 'id', ...body }),
  });
  if (!response.ok) throw new Error(`push ${response.status}`);
  return response.json();
}

// Kebiasaan bulan ini dan bulan depan. Bulan yang belum diisi memakai daftar bulan
// terakhir, supaya pengingat tidak berhenti tiap tanggal 1.
function remindPlan() {
  const now = currentTrackingDate();
  const plan = {};
  const add = (year, monthIndex) => {
    const monthData = state.years[String(year)]?.months?.[String(monthIndex)];
    if (!monthData?.categories) return false;
    const habits = getAllHabits(monthData, true);
    if (!habits.length && !monthData.emptied) return false;
    plan[`${year}-${String(monthIndex + 1).padStart(2, '0')}`] = habits
      .filter((habit) => habit.active && habitTime(habit))
      .map((habit) => ({
        id: habit.id,
        name: habit.name,
        cat: habit.categoryKey,
        time: habit.time,
        day: habitDay(habit, habit.categoryKey),
        done: habit.slots.map((on) => (on ? 1 : 0)).join(''),
      }));
    return true;
  };
  if (!add(now.year, now.monthIndex)) {
    const prev = habitCopyPrevSource(now.year, now.monthIndex);
    if (prev) add(prev.year, prev.monthIndex);
  }
  const next = new Date(now.year, now.monthIndex + 1, 1);
  add(next.getFullYear(), next.getMonth());
  return { plan, tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
}

function remindPlanText(data) { return JSON.stringify([data, APP_LANG]); }

async function remindSubscription() {
  if (!('serviceWorker' in navigator)) return null;
  const worker = await navigator.serviceWorker.getRegistration('/');
  return worker?.pushManager ? worker.pushManager.getSubscription() : null;
}

function remindDeviceOf(subscription) {
  const { endpoint, keys } = subscription.toJSON();
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth };
}

async function remindSubscribe() {
  await navigator.serviceWorker.register('/sw.js');
  const worker = await navigator.serviceWorker.ready;
  const response = await fetch('/api/push');
  if (!response.ok) throw new Error(`push ${response.status}`);
  const { key } = await response.json();
  const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const old = await worker.pushManager.getSubscription();
  if (old) {
    const used = new Uint8Array(old.options.applicationServerKey || []);
    if (used.length === bytes.length && used.every((b, i) => b === bytes[i])) return old;
    await old.unsubscribe();
  }
  return worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
}

function remindCheckUser() {
  const user = authSession?.user?.id || '';
  if (user === remindUser) return;
  remindUser = user;
  remindSent = '';
  remindDeviceSent = false;
  remindAck = [];
  remindSeen = new Set();
  remindPulledAt = 0;
}

// Kirim jadwal bila berubah, sekalian ambil centang dari notifikasi.
function remindSync() {
  if (!canSyncRemote() || !remoteHydrated || !state.remindOn) return Promise.resolve();
  if (remindRunning) {
    remindAgain = true;
    return remindRunning;
  }
  remindRunning = runRemindSync(authSession.user.id)
    .catch((error) => console.warn(error))
    .finally(() => {
      remindRunning = null;
      if (remindAgain) { remindAgain = false; remindAfterSync(); }
    });
  return remindRunning;
}

async function runRemindSync(userId) {
  remindCheckUser();
  const data = remindPlan();
  const planText = remindPlanText(data);
  const body = { action: 'sync' };
  if (planText !== remindSent) Object.assign(body, data);
  if (remindDeviceOn() && !remindDeviceSent) {
    // Browser kadang mengganti alamat notifikasinya, jadi didaftarkan ulang tiap aplikasi dibuka.
    if (Notification.permission !== 'granted') localStorage.removeItem(scopedKey(REMIND_STORE_KEY));
    else {
      try { body.device = remindDeviceOf(await remindSubscribe()); } catch (error) { console.warn(error); }
    }
  }
  // Centang baru boleh dihapus dari server setelah tersimpan bersama data utama.
  const ack = syncHasLocalChanges() ? [] : remindAck;
  if (ack.length) body.ack = ack;
  remindPulledAt = Date.now();
  const out = await remindAsk(body);
  if (authSession?.user?.id !== userId) return;
  remindSent = planText;
  if (body.device) remindDeviceSent = true;
  remindAck = remindAck.filter((a) => !ack.includes(a));
  if (!out.devices && !remindDeviceOn()) {
    delete state.remindOn; // tidak ada lagi perangkat yang memakai pengingat
    saveState();
    return;
  }
  if (out.checks.length) remindApply(out.checks, true);
  remindClearShown().catch((error) => console.warn(error));
}

// Kebiasaan yang dicentang di aplikasi: tutup notifikasinya yang masih tampil.
async function remindClearShown() {
  if (!remindDeviceOn()) return;
  const worker = await navigator.serviceWorker.getRegistration('/');
  (await worker?.getNotifications() || []).forEach((shown) => {
    const { k, id, day, cat, name, saved } = shown.data || {};
    // Tanda "sudah dicentang" ditutup sendiri oleh sw.js setelah sempat terbaca.
    if (k !== 'habit' || saved) return;
    const check = { habit: id, day, cat, name };
    if (remindFindHabit(check).habit?.slots[remindSlot(check)]) shown.close();
  });
}

// Dipanggil setiap data utama selesai disinkronkan.
function remindAfterSync() {
  remindCheckUser();
  remindShowOpened();
  if (!state.remindOn) return;
  if (remindAck.length || !remindPulledAt || (remindDeviceOn() && !remindDeviceSent) || remindPlanText(remindPlan()) !== remindSent) remindSync();
}

// Kembali ke aplikasi: mungkin ada kebiasaan yang baru dicentang dari notifikasi.
function remindPull() {
  if (Date.now() - remindPulledAt > 5000) remindSync();
}

// Aplikasi ditinggalkan: kebiasaan yang baru saja dicentang tidak perlu diingatkan lagi.
function remindBeforeHide() {
  if (!canSyncRemote() || !remoteHydrated || !state.remindOn) return;
  const data = remindPlan();
  const planText = remindPlanText(data);
  if (planText === remindSent) return;
  remindAsk({ action: 'sync', ...data }, true).then(() => { remindSent = planText; }).catch((error) => console.warn(error));
}

/* ================= Centang dari notifikasi ================= */
// { habit, unfilled }: unfilled = bulannya belum diisi, jadi pengingat memakai daftar bulan lalu.
function remindFindHabit(check) {
  const [year, month] = String(check.day).split('-').map(Number);
  if (!CATEGORY_CONFIG[check.cat] || !(year > 2000) || !(month >= 1 && month <= 12)) return {};
  const monthData = ensureMonth(year, month - 1);
  const list = monthData.categories[check.cat];
  const habit = list.find((h) => h.id === check.habit) || list.find((h) => h.name.toLowerCase() === String(check.name).toLowerCase());
  return { habit, unfilled: !habit && !monthData.emptied && !getAllHabits(monthData, true).length };
}

// Centang satu pengingat. Bulan yang belum diisi disalin dulu dari bulan lalu.
function remindMark(check) {
  let { habit, unfilled } = remindFindHabit(check);
  if (unfilled) {
    const [year, month] = check.day.split('-').map(Number);
    habitFillFromPrev(year, month - 1);
    habit = remindFindHabit(check).habit;
  }
  const slot = remindSlot(check);
  if (!habit || habit.slots[slot] !== false) return false;
  habit.slots[slot] = true;
  return true;
}

function remindSlot(check) {
  const day = Number(String(check.day).split('-')[2]);
  if (check.cat === 'daily') return day - 1;
  return check.cat === 'monthly' ? 0 : Math.floor((day - 1) / 7);
}

function remindApply(checks, fromServer) {
  let done = 0;
  checks.forEach((check) => {
    const key = `${check.habit}|${check.day}`;
    if (fromServer) remindAck.push({ habit: check.habit, day: check.day });
    if (remindSeen.has(key)) return;
    remindSeen.add(key);
    if (remindMark(check)) done += 1;
  });
  if (!done) {
    if (fromServer) remindSync();
    return;
  }
  saveState();
  if (syncCanRender()) renderShell();
  showToast(sdT([`${done} centang dari notifikasi dicatat.`, `${done} ${done === 1 ? 'tick' : 'ticks'} from notifications recorded.`]));
}

// Pengingat diketuk (bukan tombolnya): tanya langsung, satu ketukan untuk mencentang.
function remindShowOpened() {
  if (!remindOpenItem || !isLoggedIn() || (canSyncRemote() && !remoteHydrated && !remoteSyncFailed)) return;
  const check = remindOpenItem;
  const found = remindFindHabit(check);
  if (!found.habit && !found.unfilled) { remindOpenItem = null; return; } // kebiasaannya sudah dihapus
  const habit = found.habit || { name: check.name, slots: [] };
  const done = habit.slots[remindSlot(check)];
  const [y, m, d] = check.day.split('-').map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
  document.getElementById('remindSheet')?.remove();
  const sheet = document.createElement('div');
  sheet.id = 'remindSheet';
  sheet.className = 'doc-modal-wrap remind-sheet';
  sheet.dataset.remind = 'close';
  sheet.innerHTML = `<div class="doc-modal" role="dialog" aria-modal="true" aria-labelledby="remindSheetTitle" data-remind="keep">
    ${habitArt(habit.name, 'habit-art')}
    <h2 id="remindSheetTitle">${escapeHtml(habit.name)}</h2>
    <p>${escapeHtml(date)}${habitTime(habit) ? `, ${habitTime(habit)}` : ''}</p>
    ${done
      ? `<p class="remind-done">${uiIcon('check')} ${sdT(['Sudah dicentang', 'Already ticked'])}</p><button type="button" class="primary-button" data-remind="close">${sdT(['Tutup', 'Close'])}</button>`
      : `<button type="button" class="primary-button" data-remind="tick">${uiIcon('check')} ${sdT(['Tandai selesai', 'Mark as done'])}</button>
        <button type="button" class="secondary-button" data-remind="close">${sdT(['Belum', 'Not yet'])}</button>`}
  </div>`;
  document.body.appendChild(sheet);
  sheet.querySelector('button').focus();
}

function remindCloseSheet() {
  remindOpenItem = null;
  document.getElementById('remindSheet')?.remove();
}

function remindTick() {
  const check = remindOpenItem;
  remindCloseSheet();
  if (!check || !remindMark(check)) return;
  saveState();
  renderShell();
  showToast('Miaw-keren! Slot dicentang.');
}

/* ================= Tombol ================= */
async function remindTurnOn() {
  // Izin harus diminta langsung saat tombol diketuk, sebelum menunggu apa pun.
  const asking = Notification.requestPermission();
  remindBusy = true;
  renderShell();
  try {
    if ((await asking) !== 'granted') {
      showToast(sdT(['Pengingat belum menyala karena notifikasi tidak diizinkan.', 'Reminders are still off because notifications were not allowed.']));
      return;
    }
    const device = remindDeviceOf(await remindSubscribe());
    remindCheckUser();
    const data = remindPlan();
    await remindAsk({ action: 'sync', ...data, device });
    localStorage.setItem(scopedKey(REMIND_STORE_KEY), '1');
    remindSent = remindPlanText(data);
    remindDeviceSent = true;
    state.remindOn = true;
    saveState();
    await remindSample(device.endpoint);
  } catch (error) {
    console.warn(error);
    showToast(remindDeviceOn()
      ? sdT(['Pengingat menyala, tetapi contohnya gagal dikirim. Coba ketuk Kirim contoh.', 'Reminders are on, but the sample could not be sent. Try Send a sample.'])
      : sdT(['Pengingat belum menyala. Periksa internet, lalu coba lagi.', 'Reminders could not be turned on. Check your internet, then try again.']));
  } finally {
    remindBusy = false;
    renderShell();
  }
}

async function remindSample(endpoint) {
  await remindAsk({ action: 'test', endpoint });
  showToast(sdT(['Contoh notifikasi dikirim. Biasanya muncul dalam beberapa detik.', 'Sample sent. It usually appears within a few seconds.']));
}

async function remindTest() {
  remindBusy = true;
  renderShell();
  try {
    const device = remindDeviceOf(await remindSubscribe());
    await remindAsk({ action: 'sync', device });
    await remindSample(device.endpoint);
  } catch (error) {
    console.warn(error);
    showToast(sdT(['Contohnya gagal dikirim. Matikan pengingat, nyalakan lagi, lalu coba ulang.', 'The sample could not be sent. Turn reminders off and on, then try again.']));
  } finally {
    remindBusy = false;
    renderShell();
  }
}

// Berhenti di perangkat ini. all = hapus semua data pengingat akun ini di server.
async function remindStop(all = false) {
  if (!canSyncRemote() || (!state.remindOn && !remindDeviceOn())) return;
  const subscription = await remindSubscription();
  localStorage.removeItem(scopedKey(REMIND_STORE_KEY));
  remindDeviceSent = false;
  if (subscription) await subscription.unsubscribe();
  if (!subscription && !all) return;
  const out = await remindAsk(all ? { action: 'off', all: true } : { action: 'off', endpoint: subscription.endpoint });
  if (!out.devices && !all) {
    delete state.remindOn;
    saveState();
  }
}

async function remindTurnOff() {
  remindBusy = true;
  renderShell();
  try {
    await remindStop();
  } catch (error) {
    // langganannya sudah dihentikan di browser ini; server membersihkan sisanya sendiri
    console.warn(error);
  }
  remindBusy = false;
  renderShell();
  showToast(sdT(['Pengingat dimatikan di perangkat ini.', 'Reminders are off for this device.']));
}

function handleReminder(el) {
  const act = el.dataset.remind;
  if (act === 'on') remindTurnOn();
  if (act === 'test') remindTest();
  if (act === 'off') remindTurnOff();
  if (act === 'tick') remindTick();
  if (act === 'close') remindCloseSheet();
  if (act === 'close-time') closeHabitTime();
}

/* ================= Awal ================= */
function remindOpenFrom(data) {
  if (!data || !data.id || !/^\d{4}-\d{2}-\d{2}$/.test(data.day)) return;
  remindOpenItem = { habit: String(data.id), day: data.day, cat: String(data.cat), name: String(data.name || '') };
  remindShowOpened();
}

// Dipanggil sekali dari init(), setelah data akun dimuat.
async function remindInit() {
  const params = new URLSearchParams(location.search);
  if (params.has('ingat')) {
    history.replaceState(null, '', location.pathname);
    remindOpenFrom({ id: params.get('ingat'), day: params.get('tgl'), cat: params.get('kat'), name: params.get('nama') });
  }
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data || {};
    if (data.type === 'open') remindOpenFrom(data);
    if (data.type === 'check' && isLoggedIn() && (remoteHydrated || !canSyncRemote())) {
      remindApply([{ habit: data.id, day: data.day, cat: data.cat, name: data.name }], false);
    }
  });
  try {
    const subscription = await remindSubscription();
    // Sisa akun lain yang pernah masuk di browser ini: jangan sampai pengingatnya muncul di sini.
    if (subscription && isLoggedIn() && !remindDeviceOn()) await subscription.unsubscribe();
    if (subscription) (await navigator.serviceWorker.ready).active?.postMessage({ type: 'flush' });
  } catch (error) {
    console.warn(error);
  }
}
