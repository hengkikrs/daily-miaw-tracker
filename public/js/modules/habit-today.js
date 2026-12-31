// Tracker Daily — habit-today
// Daftar kebiasaan hari ini yang langsung bisa dicentang (Kebiasaan, Kegiatan Harian, Beranda)
// dan satu dialog untuk mengubah kebiasaan: nama, jam, poin, jeda, hapus.
// Kotak centang memakai data-habit-tick="kategori|id" + data-iso; dialog memakai data-habit-edit.
// Teks berpasangan [Indonesia, Inggris], dipilih lewat sdT() (self-dev.js).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

let habitEdit = null; // { category, id } kebiasaan yang sedang diubah

/* ================= Daftar hari ini ================= */
function habitIsoParts(iso) {
  const [year, month, day] = String(iso).split('-').map(Number);
  return { year, monthIndex: month - 1, day };
}

// Harian selalu; mingguan pada harinya; bulanan pada tanggalnya (tanggal 31 jatuh di hari terakhir bulan pendek).
function habitDueOn(habit, categoryKey, iso) {
  if (categoryKey === 'daily') return true;
  const { year, monthIndex, day } = habitIsoParts(iso);
  if (habitIsWeekly(categoryKey)) return habitDay(habit, categoryKey) === new Date(year, monthIndex, day).getDay();
  return Math.min(habitDay(habit, categoryKey), daysInMonth(year, monthIndex)) === day;
}

function habitsForDay(iso) {
  const { year, monthIndex } = habitIsoParts(iso);
  const list = getAllHabits(ensureMonth(year, monthIndex))
    .map((habit) => {
      const slot = remindSlot({ cat: habit.categoryKey, day: iso });
      const times = habitTimes(habit);
      const done = habitDoneTimes(habit, slot);
      // urut menurut jam berikutnya yang belum dicentang
      return { habit, cat: habit.categoryKey, slot, done: Boolean(habit.slots[slot]), next: times.find((t) => !done.includes(t)) || times[0] || '' };
    })
    .sort((a, b) => (a.next || '99').localeCompare(b.next || '99'));
  return {
    due: list.filter((x) => habitDueOn(x.habit, x.cat, iso)),
    other: list.filter((x) => !habitDueOn(x.habit, x.cat, iso)),
  };
}

// Bentuk baris yang sama dengan kegiatan, untuk digabung di daftar "Hari ini".
function habitDayRows(iso) {
  return habitsForDay(iso).due.map(({ habit, cat, slot, done, next }) => ({
    src: 'kebiasaan', id: `${cat}|${habit.id}`, iso, time: next, doses: habitTimes(habit).length > 1 ? { count: habitDoseCount(habit, slot), list: habitDosesHtml(habit, cat, iso, slot) } : null, title: habit.name, art: habitArt(habit.name, 'task-art'), sub: '', from: sdT(['Kebiasaan', 'Habit']), kind: 'task', done, prio: '',
  }));
}

function habitTickAttr(cat, id, iso) {
  return `data-habit-tick="${escapeHtml(`${cat}|${id}`)}" data-iso="${iso}"`;
}

function habitTick(input) {
  const [cat, id] = input.dataset.habitTick.split('|');
  const { year, monthIndex } = habitIsoParts(input.dataset.iso);
  const habit = (ensureMonth(year, monthIndex).categories[cat] || []).find((h) => h.id === id);
  if (!habit) return;
  const { habitTick: key, time = '' } = input.dataset;
  habitSetDone(habit, remindSlot({ cat, day: input.dataset.iso }), input.checked, time);
  saveState();
  renderShell();
  // halaman digambar ulang: kembalikan fokus supaya pengguna keyboard tidak terlempar ke atas
  [...dom.content.querySelectorAll('[data-habit-tick]')].find((el) => el.dataset.habitTick === key && (el.dataset.time || '') === time)?.focus({ preventScroll: true });
}

function habitScheduleText(habit, cat) {
  const time = habitTimesRead(habitTimes(habit));
  if (cat === 'daily') return time || sdT(['Belum ada jam', 'No time set']);
  const day = habitDay(habit, cat);
  const when = habitIsWeekly(cat)
    ? sdT([`Tiap ${weekdayName(day)}`, `Every ${weekdayName(day)}`])
    : sdT([`Tiap tanggal ${day}`, `Every month on day ${day}`]);
  return time ? `${when}, ${time}` : when;
}

function habitTodayRowHtml({ habit, cat, slot, done }, iso, index) {
  const name = escapeHtml(habit.name);
  const many = habitTimes(habit).length > 1;
  const body = `${habitArt(habit.name, 'habit-art')}
        <span><b>${name}</b><small>${escapeHtml(habitScheduleText(habit, cat))}</small></span>`;
  return `<li class="habit-today-row tone-${HABIT_ROW_TONES[index % HABIT_ROW_TONES.length]}${done ? ' done' : ''}${many ? ' has-doses' : ''}">
      ${many
        ? `<div class="habit-today-main">${habitDoseCount(habit, slot)}${body}</div>`
        : `<label class="habit-today-main"><input class="habit-today-check" type="checkbox" ${habitTickAttr(cat, habit.id, iso)} ${done ? 'checked' : ''} />${body}</label>`}
      <button type="button" class="habit-edit-btn" data-action="edit-habit" data-category="${cat}" data-habit-id="${escapeHtml(habit.id)}" aria-label="${sdT(['Ubah', 'Edit'])}: ${name}">${uiIcon('edit')}</button>
      ${many ? habitDosesHtml(habit, cat, iso, slot) : ''}
    </li>`;
}

// Kartu paling atas di halaman Kebiasaan. Hanya untuk bulan berjalan yang sudah ada isinya.
function habitTodayHtml(year, monthIndex) {
  const iso = taskTodayIso();
  const now = habitIsoParts(iso);
  if (now.year !== year || now.monthIndex !== monthIndex) return '';
  const { due, other } = habitsForDay(iso);
  if (!due.length && !other.length) return '';
  const done = due.filter((x) => x.done).length;
  const date = new Date(year, monthIndex, now.day).toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
  const state = !due.length
    ? sdT(['Tidak ada kebiasaan untuk hari ini.', 'No habits for today.'])
    : done === due.length
      ? sdT(['Semua selesai. Kerja bagus!', 'All done. Great work!'])
      : sdT([`${done} dari ${due.length} selesai`, `${done} of ${due.length} done`]);
  const list = (rows, from) => `<ul class="habit-today-list">${rows.map((x, i) => habitTodayRowHtml(x, iso, from + i)).join('')}</ul>`;
  return `
    <section class="panel habit-today" data-no-i18n aria-labelledby="habitTodayTitle">
      <div class="habit-today-head">
        <div><h2 id="habitTodayTitle">${sdT(['Hari ini', 'Today'])}</h2><p>${escapeHtml(date)}</p></div>
        <strong>${state}</strong>
      </div>
      ${due.length ? `<div class="habit-today-bar" aria-hidden="true"><span style="width:${Math.round((done / due.length) * 100)}%"></span></div>${list(due, 0)}` : ''}
      ${other.length ? `<h3>${sdT(['Mingguan dan bulanan lainnya', 'Other weekly and monthly habits'])}</h3>${list(other, due.length)}` : ''}
    </section>`;
}

// Bulan baru selalu mulai kosong: tawarkan daftar bulan lalu di mana pun "Hari ini" tampil.
function habitNewMonthHtml() {
  const { year, monthIndex } = habitIsoParts(taskTodayIso());
  const monthData = ensureMonth(year, monthIndex);
  if (monthData.emptied || getAllHabits(monthData, true).length) return '';
  const prev = habitCopyPrevSource(year, monthIndex);
  if (!prev) return '';
  const n = prev.habits.length;
  const from = MONTHS[prev.monthIndex];
  return `<div class="habit-new-month" data-no-i18n>
      <p>${sdT(['Bulan baru, jadi daftar kebiasaanmu masih kosong.', 'It’s a new month, so your habit list is still empty.'])}</p>
      <button class="primary-button" type="button" data-action="habit-copy-prev">${sdT([`Pakai lagi ${n} kebiasaan dari ${from}`, `Reuse ${n} habit${n === 1 ? '' : 's'} from ${from}`])}</button>
    </div>`;
}

/* ================= Ubah kebiasaan ================= */
function openHabitEdit(category, id, field) {
  habitEdit = { category, id };
  renderShell();
  // tanpa kolom tujuan, fokus ke dialognya saja supaya papan ketik HP tidak langsung menutupi
  (dom.content.querySelector(`#habitEditForm [name="${field || ''}"]`) || dom.content.querySelector('#habitEditForm'))?.focus();
}

function closeHabitEdit() {
  const was = habitEdit;
  habitEdit = null;
  renderShell();
  if (was) [...dom.content.querySelectorAll('[data-action="edit-habit"]')].find((el) => el.dataset.habitId === was.id)?.focus({ preventScroll: true });
}

function habitEditDialog() {
  const habit = habitEdit && findHabit(habitEdit.category, habitEdit.id);
  if (!habit) return '';
  const cat = habitEdit.category;
  const attr = `data-category="${cat}" data-habit-id="${escapeHtml(habit.id)}"`;
  return `<div class="doc-modal-wrap" data-no-i18n role="dialog" aria-modal="true" aria-labelledby="habitEditTitle" data-habit-edit="close">
    <form class="doc-modal habit-edit-modal" id="habitEditForm" data-habit-edit="keep" tabindex="-1">
      <div class="doc-modal-head"><b id="habitEditTitle">${sdT(['Ubah kebiasaan', 'Edit habit'])}</b><button type="button" class="icon-action habit-edit-close" data-habit-edit="close" aria-label="${sdT(['Tutup', 'Close'])}">${uiIcon('close')}</button></div>
      <label class="doc-field"><span>${sdT(['Nama', 'Name'])}</span><input name="name" type="text" maxlength="80" value="${escapeHtml(habit.name)}" autocomplete="off" required /></label>
      ${cat === 'daily' ? '' : `<label class="doc-field"><span>${habitDayLabel(cat)}</span><select name="day">${habitDayOptions(cat, habit.day === undefined ? habitTodayFor(cat) : habitDay(habit, cat))}</select></label>`}
      ${habitTimesField(habitTimes(habit))}
      <label class="doc-field"><span>${sdT(['Poin (1–100)', 'Points (1–100)'])}</span><input name="points" type="number" min="1" max="100" step="1" inputmode="numeric" value="${habitPoints(habit, cat)}" /><small>${sdT(['Makin besar poinnya, makin besar pengaruhnya ke persentase.', 'More points means a bigger effect on the percentage.'])}</small></label>
      <button type="submit" class="primary-button">${sdT(['Simpan', 'Save'])}</button>
      <div class="habit-edit-more">
        <button type="button" class="secondary-button" data-action="toggle-active" ${attr}>${habit.active ? sdT(['Jeda dulu', 'Pause']) : sdT(['Aktifkan lagi', 'Resume'])}</button>
        <button type="button" class="secondary-button danger" data-action="delete-habit" ${attr}>${sdT(['Hapus', 'Delete'])}</button>
      </div>
    </form>
  </div>`;
}

function saveHabitEdit(form) {
  const habit = habitEdit && findHabit(habitEdit.category, habitEdit.id);
  const data = new FormData(form);
  const name = String(data.get('name') || '').trim();
  const { year, monthIndex } = habitPeriod();
  const today = taskTodayIso();
  const slot = today.startsWith(`${year}-${String(monthIndex + 1).padStart(2, '0')}-`) ? remindSlot({ cat: habitEdit?.category, day: today }) : -1;
  if (!habit || !name || !setHabitTimes(habit, data.getAll('time'), data.get('day'), slot)) return;
  habit.name = name.slice(0, 80);
  habit.points = normalizeHabitPoints(data.get('points')) || habit.points;
  saveState();
  closeHabitEdit();
  showToast(sdT(['Kebiasaan disimpan.', 'Habit saved.']));
}

/* ================= Tabel riwayat ================= */
// Tabel lebih lebar dari layar HP: mulai dari kolom hari ini, dan jangan melompat saat digambar ulang.
let habitScrollPeriod = '';

function habitScrollKeep() {
  const seen = { addOpen: dom.content.querySelector('.habit-add')?.open };
  dom.content.querySelectorAll('[data-scroll-key]').forEach((el) => { seen[el.dataset.scrollKey] = el.scrollLeft; });
  return seen;
}

function habitScrollRestore(seen, period) {
  const key = `${period.year}-${period.monthIndex}`;
  dom.content.querySelectorAll('[data-scroll-key]').forEach((el) => {
    const before = habitScrollPeriod === key ? seen[el.dataset.scrollKey] : undefined;
    const focus = el.querySelector('th.is-focus-slot');
    const name = el.querySelector('th.habit-col');
    if (before !== undefined) el.scrollLeft = before;
    else if (focus && name) el.scrollLeft = focus.offsetLeft - name.offsetWidth - focus.offsetWidth;
  });
  // form tambah yang sedang terbuka tetap terbuka, mis. saat data dari perangkat lain masuk
  const add = dom.content.querySelector('.habit-add');
  if (add && seen.addOpen !== undefined) add.open = seen.addOpen;
  habitScrollPeriod = key;
}
