// Tracker Daily — habit-timer
// Mulai dan Selesai untuk kebiasaan: detik yang berjalan, lama mengerjakan, dan rata-ratanya.
// Bentuk data & aturannya: normalizeHabitSpent() di core/05-storage.js; menulis centang: habit-times.js.
// Tombol memakai data-habit-timer="start|done|cancel", jamnya digambar ulang lewat data-habit-clock.
// Teks berpasangan [Indonesia, Inggris], dipilih lewat sdT() (self-dev.js).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

let habitTicker = null; // satu interval untuk semua detik yang sedang tampil

/* ================= Tulisan ================= */
// Dua satuan terbesar: "45 dtk", "12 mnt 30 dtk", "1 jam 5 mnt"
function habitSpanText(seconds) {
  const all = Math.max(1, Math.round(seconds));
  const [hours, minutes, rest] = [Math.floor(all / 3600), Math.floor((all % 3600) / 60), all % 60];
  const [hour, minute, second] = [['jam', 'hr'], ['mnt', 'min'], ['dtk', 'sec']];
  const parts = hours ? [[hours, hour], [minutes, minute]] : [[minutes, minute], [rest, second]];
  return parts.filter(([n]) => n).map(([n, unit]) => `${n} ${sdT(unit)}`).join(' ');
}

// "00:42", "12:05", "1:02:05"
function habitClockText(start) {
  const all = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const two = (n) => String(n).padStart(2, '0');
  const hours = Math.floor(all / 3600);
  return `${hours ? `${hours}:` : ''}${two(Math.floor((all % 3600) / 60))}:${two(all % 60)}`;
}

function habitClockHtml(start) {
  return `<b class="habit-clock" role="timer" data-habit-clock="${Number(start)}">${habitClockText(start)}</b>`;
}

// Dipanggil setiap halaman selesai digambar; intervalnya berhenti sendiri bila tidak ada yang berjalan.
function habitClockTick() {
  const clocks = document.querySelectorAll('[data-habit-clock]');
  clocks.forEach((el) => { el.textContent = habitClockText(Number(el.dataset.habitClock)); });
  if (clocks.length && !habitTicker) habitTicker = setInterval(habitClockTick, 1000);
  if (!clocks.length && habitTicker) {
    clearInterval(habitTicker);
    habitTicker = null;
  }
}

/* ================= Data ================= */
function habitSecondsSince(start) {
  const seconds = Math.max(1, Math.round((Date.now() - start) / 1000));
  return seconds <= HABIT_SPENT_MAX ? seconds : 0;
}

function habitSpentKey(at, time = '') { return time ? `${at.date}|${time}` : String(at.date); }

// Kunci hitungan yang sedang berjalan untuk centang ini. Mingguan dan bulanan satu hari dicentang
// per minggu atau bulan, jadi boleh dimulai di hari lain pada kotak yang sama.
function habitRunKey(habit, at, time = '') {
  return Object.keys(habit.run || {}).find((key) => {
    const [date, when = ''] = key.split('|');
    return when === time && (habit.days ? Number(date) === at.date : habitSlotOfDate(at.cat, Number(date)) === at.slot);
  });
}

// Mulai menghitung. false bila sudah dicentang, sudah berjalan, atau waktu mulainya tidak masuk akal.
function habitStart(habit, at, time = '', start = Date.now()) {
  const spot = habitSpot(habit, at);
  if (!spot || habitRunKey(habit, spot, time) || !(start > 0) || !habitSecondsSince(start)) return false;
  if (time ? habitDoneTimes(habit, spot).includes(time) : habitIsDone(habit, spot)) return false;
  habit.run = { ...habit.run, [habitSpentKey(spot, time)]: Math.min(start, Date.now()) };
  return true;
}

// Dipanggil habitSetDone setelah centang ditulis: hitungan yang centangnya kini ada menjadi lama mengerjakan.
function habitSettle(habit, spot, time, spent) {
  const found = {};
  const own = habitRunKey(habit, spot, time);
  if (spent !== undefined) {
    if (own) delete habit.run[own];
    if (habitSpentOk(habitSpentKey(spot, time), spent)) found[habitSpentKey(spot, time)] = spent;
  }
  Object.entries(habit.run || {}).forEach(([key, start]) => {
    const seconds = habitSecondsSince(start);
    if (seconds && habitKeyDone(habit, spot.cat, key)) found[key] = seconds;
  });
  if (Object.keys(found).length) habit.spent = { ...habit.spent, ...found };
  normalizeHabitSpent(habit, spot.cat, spot.year, spot.monthIndex);
  return Object.values(found)[0] || 0;
}

// Jam atau hari kebiasaan diganti (setHabitWhen): catatan waktunya ikut pindah bersama centangnya.
function habitMoveSpent(habit, old, { cat, year, monthIndex, today, timeNow, dayNow }) {
  const move = (key, running) => {
    const [date, time = ''] = key.split('|');
    const dateOf = (day) => habitDayDate(cat, day, habitSlotOfDate(cat, Number(date)), year, monthIndex);
    let [newDate, newTime] = [Number(date), time];
    if (cat !== 'daily' && (old.days || habit.days)) {
      const next = dayNow(old.days ? old.days.find((day) => dateOf(day) === newDate) : habitDays(old, cat)[0]);
      newDate = (next !== undefined && dateOf(next)) || newDate;
    }
    const was = time || habitTimes(old)[0] || '';
    if (!habit.times) newTime = running ? '' : time;
    else if (running || Number(date) === today) newTime = timeNow(was) || was;
    return habitSpentKey({ date: newDate }, newTime);
  };
  ['spent', 'run'].forEach((field) => {
    if (habit[field]) habit[field] = Object.fromEntries(Object.entries(habit[field]).map(([key, value]) => [move(key, field === 'run'), value]));
  });
  normalizeHabitSpent(habit, cat, year, monthIndex);
}

/* ================= Rata-rata ================= */
// Dari semua centang yang dikerjakan dengan Mulai dan Selesai, di bulan mana pun. Tiap bulan punya
// daftarnya sendiri, jadi kebiasaan yang sama dikenali dari kategori dan namanya.
function habitAverage(habit, cat) {
  const name = habitNameKey({ categoryKey: cat, name: habit.name });
  let [count, total] = [0, 0];
  Object.values(state.years).forEach((year) => Object.values(year.months || {}).forEach((month) => {
    (month.categories?.[cat] || []).forEach((other) => {
      if (!other.spent || habitNameKey({ categoryKey: cat, name: other.name }) !== name) return;
      Object.entries(other.spent).forEach(([key, seconds]) => {
        if (!habitSpentOk(key, seconds)) return;
        count += 1;
        total += seconds;
      });
    });
  }));
  return count ? { count, seconds: Math.max(1, Math.round(total / count)) } : null;
}

function habitAverageText(habit, cat) {
  const average = habitAverage(habit, cat);
  if (!average) return '';
  const span = habitSpanText(average.seconds);
  return sdT([`Rata-rata selesai ${span} dari ${average.count} centang`, `Takes ${span} on average over ${average.count} ${average.count === 1 ? 'tick' : 'ticks'}`]);
}

// Di tabel riwayat, di bawah jam kebiasaannya.
function habitAverageHtml(habit, cat) {
  const text = habitAverageText(habit, cat);
  return text ? `<span class="habit-average" data-no-i18n>${text}</span>` : '';
}

function habitSpentToast(habit, cat, seconds) {
  const average = habitAverage(habit, cat);
  const span = habitSpanText(seconds);
  const more = average && average.count > 1
    ? sdT([` Rata-rata ${habitSpanText(average.seconds)} dari ${average.count} centang.`, ` Average ${habitSpanText(average.seconds)} over ${average.count} ticks.`])
    : '';
  return sdT([`Selesai dalam ${span}.`, `Done in ${span}.`]) + more;
}

/* ================= Tombol ================= */
function habitTimerButton(act, attr, label, icon, off = false) {
  return `<button type="button" class="${act === 'cancel' ? 'secondary-button' : 'primary-button'}" data-habit-timer="${act}" ${attr} ${off ? 'disabled' : ''}>${icon ? uiIcon(icon) : ''} ${label}</button>`;
}

// Mulai dan Selesai untuk satu centang. Selesai baru bisa ditekan setelah Mulai.
function habitTimerHtml(habit, cat, iso, time = '') {
  const key = habitRunKey(habit, habitAt(cat, iso), time);
  const attr = `data-habit="${escapeHtml(`${cat}|${habit.id}`)}" data-iso="${iso}" data-time="${time}" aria-describedby="habit-name-${escapeHtml(habit.id)}"`;
  const done = habitTimerButton('done', attr, sdT(['Selesai', 'Done']), 'check', !key);
  return `<div class="habit-timer${key ? ' is-running' : ''}" role="group" aria-label="${sdT(['Pengatur waktu', 'Timer'])}: ${escapeHtml(habit.name)}">
      ${key
        ? `${habitClockHtml(habit.run[key])}${done}${habitTimerButton('cancel', attr, sdT(['Batal', 'Cancel']), '')}`
        : `${habitTimerButton('start', attr, `${sdT(['Mulai', 'Start'])}${time ? ` ${time}` : ''}`, 'play')}${done}`}
    </div>`;
}

// Jam yang ditunjuk tombol di baris "Hari ini": yang sedang berjalan, atau yang berikutnya belum dicentang.
// null = tidak perlu tombol.
function habitTimerTime(habit, cat, iso) {
  const at = habitAt(cat, iso);
  const times = habitTimes(habit);
  if (times.length < 2) return habitIsDone(habit, at) ? null : '';
  const left = times.filter((time) => !habitDoneTimes(habit, at).includes(time));
  return left.find((time) => habitRunKey(habit, at, time)) || left[0] || null;
}

// Hitungan yang barisnya tidak ada di "Hari ini", mis. dimulai kemarin malam.
function habitRunsHtml(iso) {
  const now = habitIsoParts(iso);
  const prev = new Date(now.year, now.monthIndex - 1, 1);
  const rows = [[prev.getFullYear(), prev.getMonth()], [now.year, now.monthIndex]].flatMap(([year, monthIndex]) => {
    const monthData = state.years[String(year)]?.months?.[String(monthIndex)];
    if (!monthData?.categories) return [];
    return getAllHabits(ensureMonth(year, monthIndex)).flatMap((habit) => Object.keys(habit.run || {}).map((key) => {
      const [date, time = ''] = key.split('|');
      const cat = habit.categoryKey;
      const day = habitDateIso(year, monthIndex, Number(date));
      const shown = monthIndex === now.monthIndex && (cat === 'daily' || habit.days
        ? Number(date) === now.day && habitDueOn(habit, cat, iso)
        : habitAt(cat, day).slot === habitAt(cat, iso).slot);
      return shown ? '' : `<li class="habit-today-row has-timer">
          <div class="habit-today-main">${habitArt(habit.name, 'habit-art')}<span><b id="habit-name-${escapeHtml(habit.id)}">${escapeHtml(habit.name)}</b><small>${escapeHtml(habitDateFull(year, monthIndex, Number(date)))}${time ? `, ${time}` : ''}</small></span></div>
          ${habitTimerHtml(habit, cat, day, time)}
        </li>`;
    }));
  }).join('');
  return rows ? `<section class="panel habit-today" data-no-i18n><div class="habit-today-head"><h2>${sdT(['Masih berjalan', 'Still running'])}</h2></div><ul class="habit-today-list">${rows}</ul></section>` : '';
}

function handleHabitTimer(btn) {
  const { habitTimer: act, habit: ref, iso, time = '' } = btn.dataset;
  if (act === 'start' && tickIsStale(iso, ['Hari sudah berganti. Ketuk Mulai sekali lagi untuk hari ini.', 'It is a new day. Tap Start once more for today.'])) return;
  const [cat, id] = ref.split('|');
  const { year, monthIndex } = habitIsoParts(iso);
  const habit = (ensureMonth(year, monthIndex).categories[cat] || []).find((h) => h.id === id);
  if (!habit) return;
  const at = habitAt(cat, iso);
  const key = habitRunKey(habit, at, time);
  let spent = 0;
  if (act === 'start') habitStart(habit, at, time);
  else if (!key) { renderShell(); return; } // dibatalkan atau diselesaikan di perangkat lain
  else if (act === 'done') spent = habitSetDone(habit, at, true, time);
  else {
    delete habit.run[key];
    normalizeHabitSpent(habit, cat, year, monthIndex);
  }
  saveState();
  renderShell();
  remindTellRun(habit, at, time);
  if (act === 'done') showToast(spent ? habitSpentToast(habit, cat, spent) : 'Miaw-keren! Sudah dicentang.');
  // halaman digambar ulang: kembalikan fokus ke baris yang sama
  const next = act === 'start' ? 'done' : 'start';
  [...dom.content.querySelectorAll(`[data-habit-timer="${next}"]`)].find((el) => el.dataset.habit === ref && el.dataset.iso === iso)?.focus({ preventScroll: true });
}
