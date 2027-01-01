// Tracker Daily — habit-times
// Centang satu kebiasaan per tanggal dan per jam (mis. minum air 05:30, 07:30, …), kolom jam di form,
// dan tulisan jamnya. Pilihan hari: habit-days.js.
// Bentuk data & aturannya: normalizeHabitTimes() dan normalizeHabitDays() di core/05-storage.js.
// Teks berpasangan [Indonesia, Inggris], dipilih lewat sdT() (self-dev.js).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

const HABIT_FILL_UNTIL = '21:30';
const HABIT_FILL_STEPS = [60, 90, 120, 180, 240, 360]; // menit

/* ================= Data ================= */
function habitTimes(habit) {
  if (habit.times && habit.times.length > 1) return habit.times;
  return habitTime(habit) ? [habit.time] : [];
}

// Satu kebiasaan pada satu tanggal. slot = kotak tanggal/minggu/bulan di habit.slots.
function habitAt(cat, iso) {
  const { year, monthIndex, day } = habitIsoParts(iso);
  return { cat, year, monthIndex, date: day, slot: remindSlot({ cat, day: iso }) };
}

function habitIsDone(habit, at) {
  return Boolean(habit.slots[at.slot] || (habit.days && habit.dates?.[at.date]));
}

// Jam yang sudah dicentang pada tanggal itu.
function habitDoneTimes(habit, at) {
  const times = habitTimes(habit);
  if (habitIsDone(habit, at)) return times;
  return times.filter((time) => (habit.days ? habit.dates?.[`${at.date}|${time}`] : habit.ticks?.[`${at.slot}|${time}`]));
}

// Tanggal yang dicentang untuk tanggal ini; null bila minggu/bulan itu tidak punya jadwal.
function habitSpot(habit, at) {
  if (!habit.days) return at;
  // harinya sudah diganti setelah pengingat dikirim: pakai hari pertama yang belum selesai
  const dates = habitDates(habit, at.cat, at.slot, at.year, at.monthIndex);
  if (!dates.length || dates.includes(at.date)) return dates.length ? at : null;
  return { ...at, date: dates.find((date) => !habitIsDone(habit, { ...at, date })) || dates[0] };
}

// Satu-satunya jalan mengubah centang. time kosong = seluruh jam pada tanggal itu.
// spent = lama mengerjakan dalam detik. Tanpa spent, hitungan yang sedang berjalan untuk centang itu
// yang dipakai; 0 = centang tanpa waktu. Mengembalikan detik yang tercatat.
function habitSetDone(habit, at, on, time = '', spent = undefined) {
  const spot = habitSpot(habit, at);
  if (!spot) return 0;
  const times = habitTimes(habit);
  let done = on ? times : [];
  if (time && times.length > 1) {
    const now = new Set(habitDoneTimes(habit, spot));
    if (on) now.add(time); else now.delete(time);
    done = times.filter((t) => now.has(t));
  }
  habitWriteDone(habit, spot, times.length > 1 ? done.length === times.length : on, done);
  return habitSettle(habit, spot, times.length > 1 ? time : '', spent);
}

function habitWriteDone(habit, at, full, done = []) {
  const many = Boolean(habit.days);
  const field = many ? 'dates' : 'ticks';
  const key = String(many ? at.date : at.slot);
  const dates = many ? habitDates(habit, at.cat, at.slot, at.year, at.monthIndex) : [];
  const marks = { ...habit[field] };
  // minggu yang tadinya lengkap diurai dulu per tanggal
  if (habit.slots[at.slot]) dates.forEach((date) => { marks[date] = true; });
  Object.keys(marks).forEach((k) => { if (k.split('|')[0] === key) delete marks[k]; });
  if (!full) done.forEach((time) => { marks[`${key}|${time}`] = true; });
  else if (many) marks[key] = true;
  habit.slots[at.slot] = many ? dates.every((date) => marks[date]) : full;
  if (habit.slots[at.slot]) dates.forEach((date) => { delete marks[date]; });
  if (Object.keys(marks).length) habit[field] = marks;
  else delete habit[field];
}

// Ganti jam dan hari. Yang sudah lengkap tetap lengkap; centang hari ini ikut pindah bila jam atau
// harinya hanya digeser; hari lain yang belum lengkap tetap belum lengkap.
function setHabitWhen(habit, cat, when, year, monthIndex) {
  const times = cleanHabitTimes(when.times);
  const days = cleanHabitDays(when.days, cat);
  if (!times.length || (cat !== 'daily' && !days.length)) return false;
  const old = { ...habit, slots: [...habit.slots] };
  const oldTimes = habitTimes(old);
  const oldDays = cat === 'daily' ? [0] : habitDays(old, cat);
  const shift = (from, to) => {
    const gone = from.filter((x) => !to.includes(x));
    const fresh = to.filter((x) => !from.includes(x));
    return (x) => (gone.includes(x) ? fresh[gone.indexOf(x)] : x);
  };
  const [timeNow, dayNow] = [shift(oldTimes, times), shift(oldDays, days)];
  const now = new Date();
  const today = now.getFullYear() === year && now.getMonth() === monthIndex ? now.getDate() : 0;
  const slotNow = today ? habitAt(cat, localIso(now)).slot : -1;

  [habit.time] = times;
  if (times.length > 1) habit.times = times; else delete habit.times;
  if (days.length) [habit.day] = days;
  if (days.length > 1) habit.days = days; else delete habit.days;
  delete habit.ticks;
  delete habit.dates;

  old.slots.forEach((on, slot) => {
    if (on && (slot !== slotNow || !habitDates(old, cat, slot, year, monthIndex).length)) return;
    habit.slots[slot] = false;
    oldDays.forEach((day) => {
      const from = { cat, year, monthIndex, slot, date: habitDayDate(cat, day, slot, year, monthIndex) };
      const next = cat === 'daily' ? day : dayNow(day);
      const at = { ...from, date: next === undefined ? 0 : habitDayDate(cat, next, slot, year, monthIndex) };
      if (!at.date || (old.days && !from.date)) return;
      const isNow = old.days || habit.days ? at.date === today : slot === slotNow;
      if (habitIsDone(old, from) && (!isNow || !oldTimes.length)) { habitWriteDone(habit, at, true); return; }
      if (!isNow && oldTimes.join() !== times.join()) return;
      const moved = habitDoneTimes(old, from).map(timeNow);
      const kept = times.filter((t) => moved.includes(t));
      if (kept.length) habitWriteDone(habit, at, kept.length === times.length, kept);
    });
  });
  habitMoveSpent(habit, old, { cat, year, monthIndex, today, timeNow, dayNow });
  return true;
}

// Jadwal yang dibawa saat kebiasaan disalin ke bulan lain.
function habitWhen(habit) { return { times: habitTimes(habit), day: habit.day, days: habit.days }; }

/* ================= Tulisan ================= */
// "05:30" atau "05:30 +8" bila ada beberapa jam
function habitTimeText(habit) {
  const times = habitTimes(habit);
  return times.length > 1 ? `${times[0]} +${times.length - 1}` : times[0] || '';
}

function habitTimesRead(times) {
  if (times.length < 2) return times[0] || '';
  const [first, last] = [times[0], times[times.length - 1]];
  return sdT([`${times.length} kali, ${first} sampai ${last}`, `${times.length} times, ${first} to ${last}`]);
}

/* ================= Centang per jam ================= */
function habitDosesHtml(habit, cat, iso) {
  const done = habitDoneTimes(habit, habitAt(cat, iso));
  return `<span class="habit-doses" role="group" aria-label="${sdT(['Jam', 'Times'])}: ${escapeHtml(habit.name)}" data-no-i18n>${habitTimes(habit).map((time) => `<label class="habit-dose"><input type="checkbox" ${habitTickAttr(cat, habit.id, iso)} data-time="${time}" ${done.includes(time) ? 'checked' : ''} aria-label="${escapeHtml(habit.name)} ${time}" /><span>${uiIcon('check')}${time}</span></label>`).join('')}</span>`;
}

function habitDoseCount(done, all) {
  return `<span class="dose-count${done === all ? ' is-full' : ''}" data-no-i18n role="img" aria-label="${sdT([`${done} dari ${all} selesai`, `${done} of ${all} done`])}">${done === all ? uiIcon('check') : `${done}/${all}`}</span>`;
}

/* ================= Kolom jam di form ================= */
function habitTimeInput(time, index, count) {
  const label = count > 1 ? sdT([`Jam ke-${index + 1}`, `Time ${index + 1}`]) : sdT(['Jam', 'Time']);
  return `<span class="habit-time-one"><input name="time" type="time" value="${time}" aria-label="${label}" ${index ? '' : 'required'} />${count > 1 ? `<button type="button" data-habit-time="remove" data-index="${index}" aria-label="${sdT(['Hapus', 'Remove'])}: ${label}">${uiIcon('close')}</button>` : ''}</span>`;
}

function habitStepText(minutes) {
  const hours = String(minutes / 60);
  return sdT([`tiap ${hours.replace('.', ',')} jam`, minutes === 60 ? 'every hour' : `every ${hours} hours`]);
}

// '' = sekali saja, menit = jarak yang sama terus, 'own' = jaraknya diatur sendiri
function habitStepOf(times) {
  const list = times.filter(Boolean).map(habitMinutes);
  if (times.length < 2) return '';
  const step = list[1] - list[0];
  return list.length === times.length && HABIT_FILL_STEPS.includes(step) && list.every((m, i) => !i || m - list[i - 1] === step) ? String(step) : 'own';
}

function habitStepOptions(times) {
  const step = habitStepOf(times);
  const option = (value, label) => `<option value="${value}" ${value === step ? 'selected' : ''}>${label}</option>`;
  return option('', sdT(['sekali saja', 'just once']))
    + HABIT_FILL_STEPS.map((m) => option(String(m), habitStepText(m))).join('')
    + (step === 'own' ? option('own', sdT(['jam sendiri', 'own times'])) : '');
}

function habitTimesField(times = []) {
  const list = times.length ? times : [''];
  const until = list.length > 1 && habitStepOf(list) !== 'own' ? list[list.length - 1] : HABIT_FILL_UNTIL;
  return `<fieldset class="habit-times-field" data-no-i18n>
      <legend>${sdT(['Jam', 'Time'])}</legend>
      <div class="habit-times-list">${list.map((t, i) => habitTimeInput(t, i, list.length)).join('')}</div>
      <button type="button" class="habit-time-add" data-habit-time="add">${uiIcon('plus')} ${sdT(['Tambah jam', 'Add a time'])}</button>
      <div class="habit-times-fill">
        <label><span>${sdT(['Ulangi', 'Repeat'])}</span><select data-habit-time="fill">${habitStepOptions(list)}</select></label>
        <label><span>${sdT(['sampai jam', 'until'])}</span><input type="time" data-habit-time="fill" value="${until}" /></label>
      </div>
    </fieldset>`;
}

const habitMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const habitClock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

function habitFieldTimes(field) {
  return [...field.querySelectorAll('input[name="time"]')].map((input) => input.value);
}

function habitDrawTimes(field, times) {
  field.querySelector('.habit-times-list').innerHTML = times.map((t, i) => habitTimeInput(t, i, times.length)).join('');
  field.querySelector('select[data-habit-time]').innerHTML = habitStepOptions(times);
}

function habitTimesFull() {
  showToast(sdT([`Paling banyak ${HABIT_TIMES_MAX} jam sehari.`, `At most ${HABIT_TIMES_MAX} times a day.`]));
}

// Tombol tambah/hapus jam dan pilihan "Ulangi … sampai …". Hanya mengubah form; disimpan saat Simpan ditekan.
function handleHabitTime(el) {
  const field = el.closest('.habit-times-field');
  const times = habitFieldTimes(field);
  const act = el.dataset.habitTime;
  const focus = (index) => field.querySelectorAll('input[name="time"]')[index]?.focus();
  if (act === 'add') {
    if (times.length >= HABIT_TIMES_MAX) { habitTimesFull(); return; }
    // jaraknya mengikuti dua jam terakhir: 05:30, 07:30 → 09:30
    const known = times.filter(Boolean).map(habitMinutes);
    const last = known[known.length - 1];
    const gap = known.length > 1 && last > known[known.length - 2] ? last - known[known.length - 2] : 120;
    const next = known.length && last + gap < 24 * 60 ? habitClock(last + gap) : '';
    habitDrawTimes(field, [...times, next]);
    focus(times.length);
  }
  if (act === 'remove') {
    const index = Number(el.dataset.index);
    habitDrawTimes(field, times.filter((_, i) => i !== index));
    focus(Math.max(0, index - 1));
  }
  if (act === 'fill') {
    const [every, until] = [field.querySelector('select[data-habit-time]'), field.querySelector('input[data-habit-time]')];
    if (every.value === 'own') return;
    if (!every.value) { if (el === every && times.length > 1) habitDrawTimes(field, times.slice(0, 1)); return; }
    if (!times[0] || !until.value) {
      every.value = habitStepOf(times);
      showToast(sdT(['Isi jam pertamanya dulu.', 'Set the first time first.']));
      if (times[0]) until.focus(); else focus(0);
      return;
    }
    const list = [];
    for (let m = habitMinutes(times[0]); m <= habitMinutes(until.value); m += Number(every.value)) list.push(habitClock(m));
    if (list.length > HABIT_TIMES_MAX) habitTimesFull();
    habitDrawTimes(field, list.length ? list.slice(0, HABIT_TIMES_MAX) : [times[0]]);
  }
}
