// Tracker Daily — habit-times
// Beberapa jam dalam sehari untuk satu kebiasaan (mis. minum air 05:30, 07:30, …):
// kolom jam di form, centang per jam, dan tulisan jadwalnya.
// Bentuk data & aturannya: normalizeHabitTimes() di core/05-storage.js.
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

// Jam yang sudah dicentang pada kotak tanggal/minggu itu.
function habitDoneTimes(habit, slot) {
  const times = habitTimes(habit);
  return habit.slots[slot] ? times : times.filter((time) => habit.ticks?.[`${slot}|${time}`]);
}

// Satu-satunya jalan mengubah centang. time kosong = seluruh hari itu.
function habitSetDone(habit, slot, on, time = '') {
  const times = habitTimes(habit);
  let done = on ? times : [];
  if (time && times.length > 1) {
    const now = new Set(habitDoneTimes(habit, slot));
    if (on) now.add(time); else now.delete(time);
    done = times.filter((t) => now.has(t));
  }
  habitWriteDone(habit, slot, times.length > 1 ? done.length === times.length : on, done);
}

function habitWriteDone(habit, slot, full, done) {
  const ticks = Object.fromEntries(Object.entries(habit.ticks || {}).filter(([key]) => !key.startsWith(`${slot}|`)));
  if (!full) done.forEach((time) => { ticks[`${slot}|${time}`] = true; });
  habit.slots[slot] = full;
  if (Object.keys(ticks).length) habit.ticks = ticks;
  else delete habit.ticks;
}

// Ganti daftar jam. slot = kotak hari ini (-1 bila sedang mengubah bulan lain): centangnya ikut
// pindah bila jamnya hanya digeser. Hari lain yang belum lengkap tetap belum lengkap.
function setHabitTimes(habit, times, day, slot = -1) {
  const list = cleanHabitTimes(times);
  if (!list.length) return false;
  const old = habitTimes(habit);
  if (old.join() !== list.join()) {
    const done = slot >= 0 ? habitDoneTimes(habit, slot) : [];
    const gone = old.filter((t) => !list.includes(t));
    const fresh = list.filter((t) => !old.includes(t));
    const moved = done.map((t) => (gone.includes(t) ? fresh[gone.indexOf(t)] : t));
    [habit.time] = list;
    if (list.length > 1) habit.times = list; else delete habit.times;
    delete habit.ticks;
    if (slot >= 0 && old.length) {
      const kept = list.filter((t) => moved.includes(t));
      habitWriteDone(habit, slot, kept.length === list.length, kept);
    }
  }
  if (day !== null && day !== undefined && day !== '') habit.day = Number(day);
  return true;
}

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
function habitDosesHtml(habit, cat, iso, slot) {
  const done = habitDoneTimes(habit, slot);
  return `<span class="habit-doses" role="group" aria-label="${sdT(['Jam', 'Times'])}: ${escapeHtml(habit.name)}" data-no-i18n>${habitTimes(habit).map((time) => `<label class="habit-dose"><input type="checkbox" ${habitTickAttr(cat, habit.id, iso)} data-time="${time}" ${done.includes(time) ? 'checked' : ''} aria-label="${escapeHtml(habit.name)} ${time}" /><span>${uiIcon('check')}${time}</span></label>`).join('')}</span>`;
}

function habitDoseCount(habit, slot) {
  const [done, all] = [habitDoneTimes(habit, slot).length, habitTimes(habit).length];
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
