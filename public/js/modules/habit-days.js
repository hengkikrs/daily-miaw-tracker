// Tracker Daily — habit-days
// Beberapa hari untuk satu kebiasaan mingguan (mis. Senin dan Rabu) atau bulanan (mis. tanggal 5 dan 20):
// pilihan hari di form, tulisan jadwalnya, dan centang per tanggal.
// Bentuk data & aturannya: normalizeHabitDays() di core/05-storage.js; menulis centang: habit-times.js.
// Teks berpasangan [Indonesia, Inggris], dipilih lewat sdT() (self-dev.js).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

/* ================= Tulisan ================= */
// Tiga hari atau lebih yang berurutan: "Senin sampai Jumat"
function habitDaysRun(days) {
  const at = days.map((day) => (day + 6) % 7);
  return days.length > 2 && at[at.length - 1] - at[0] === days.length - 1;
}

function habitListText(items) {
  return new Intl.ListFormat(dateLocale(), { type: 'conjunction' }).format(items.map(String));
}

// Jadwal lengkap: "Tiap Senin dan Rabu", "Tiap tanggal 5 dan 20"
function habitDaysText(habit, cat) {
  if (habit.day === undefined) return habitIsWeekly(cat) ? sdT(['Seminggu sekali', 'Once a week']) : sdT(['Sebulan sekali', 'Once a month']);
  const days = habitDays(habit, cat);
  if (habitIsWeekly(cat)) {
    if (days.length === 7) return sdT(['Setiap hari', 'Every day']);
    const [first, last] = [weekdayName(days[0]), weekdayName(days[days.length - 1])];
    if (habitDaysRun(days)) return sdT([`Tiap ${first} sampai ${last}`, `Every ${first} to ${last}`]);
    const names = habitListText(days.map((day) => weekdayName(day, days.length > 3 ? 'short' : 'long')));
    return sdT([`Tiap ${names}`, `Every ${names}`]);
  }
  const dates = habitListText(days);
  return sdT([`Tiap tanggal ${dates}`, `Every month on ${days.length > 1 ? 'days' : 'day'} ${dates}`]);
}

// Bentuk pendek untuk tabel: "Sen, Rab", "Sen–Jum", "Tgl 5 dan 20", "5 hari"
function habitDaysShort(habit, cat) {
  const days = habitDays(habit, cat);
  const weekly = habitIsWeekly(cat);
  if (weekly && days.length < 7 && habitDaysRun(days)) return `${weekdayName(days[0], 'short')}–${weekdayName(days[days.length - 1], 'short')}`;
  if (days.length > 3) return weekly ? sdT([`${days.length} hari`, `${days.length} days`]) : sdT([`${days.length} tanggal`, `${days.length} dates`]);
  if (weekly) return days.length === 1 ? weekdayName(days[0]) : days.map((day) => weekdayName(day, 'short')).join(', ');
  return `${sdT(['Tgl', 'Day'])} ${habitListText(days)}`;
}

/* ================= Pilihan hari di form ================= */
function habitDaysPicker(cat, selected) {
  const weekly = habitIsWeekly(cat);
  const days = weekly ? [1, 2, 3, 4, 5, 6, 0] : Array.from({ length: 31 }, (_, i) => i + 1);
  return `<legend>${habitDayLabel(cat)} <small>${sdT(['boleh lebih dari satu', 'you can pick more than one'])}</small></legend>
      <div class="habit-days">${days.map((day) => `<label class="habit-dose"><input type="checkbox" name="day" value="${day}" ${selected.includes(day) ? 'checked' : ''} ${weekly ? `aria-label="${weekdayName(day)}"` : ''} /><span>${weekly ? weekdayName(day, 'short') : day}</span></label>`).join('')}</div>
      ${weekly ? '' : `<p>${sdT(['Di bulan yang lebih pendek, tanggal 29–31 jatuh di hari terakhir.', 'In shorter months, days 29–31 fall on the last day.'])}</p>`}`;
}

function habitDaysField(cat, selected) {
  return `<fieldset class="habit-days-field" data-no-i18n>${habitDaysPicker(cat, selected)}</fieldset>`;
}

// Hari yang dipilih di form; null = belum ada yang dipilih (pengguna sudah diberi tahu).
function habitFormDays(form, cat) {
  const days = cleanHabitDays(new FormData(form).getAll('day'), cat);
  if (cat === 'daily' || days.length) return days;
  showToast(habitIsWeekly(cat) ? sdT(['Pilih minimal satu hari dulu.', 'Pick at least one day first.']) : sdT(['Pilih minimal satu tanggal dulu.', 'Pick at least one date first.']));
  form.querySelector('input[name="day"]')?.focus();
  return null;
}

/* ================= Centang per tanggal ================= */
function habitDateIso(year, monthIndex, date) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
}

// Berapa kali terjadwal pada kotak itu dan berapa yang selesai.
function habitSlotCount(habit, cat, slot, year, monthIndex) {
  const dates = habitDates(habit, cat, slot, year, monthIndex);
  if (habit.slots[slot]) return { done: Math.max(dates.length, 1), all: Math.max(dates.length, 1) };
  return { done: habit.days ? dates.filter((date) => habit.dates?.[date]).length : 0, all: dates.length };
}

// "Sen 4" untuk mingguan, "5" untuk bulanan
function habitDateLabel(cat, year, monthIndex, date) {
  return habitIsWeekly(cat) ? `${weekdayName(new Date(year, monthIndex, date).getDay(), 'short')} ${date}` : String(date);
}

function habitDateFull(year, monthIndex, date) {
  return new Date(year, monthIndex, date).toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
}

// Semua tanggal minggu/bulan ini, untuk kebiasaan yang tidak jatuh hari ini.
function habitDateTicks(habit, cat, iso) {
  const { slot, year, monthIndex } = habitAt(cat, iso);
  return `<span class="habit-doses" role="group" aria-label="${habitDayLabel(cat)}: ${escapeHtml(habit.name)}">${habitDates(habit, cat, slot, year, monthIndex).map((date) => {
    const on = habitDateIso(year, monthIndex, date);
    return `<label class="habit-dose"><input type="checkbox" ${habitTickAttr(cat, habit.id, on)} ${habitIsDone(habit, habitAt(cat, on)) ? 'checked' : ''} aria-label="${escapeHtml(habit.name)} ${escapeHtml(habitDateFull(year, monthIndex, date))}" /><span>${uiIcon('check')}${habitDateLabel(cat, year, monthIndex, date)}</span></label>`;
  }).join('')}</span>`;
}

// Isi satu kotak di tabel riwayat.
function habitCellHtml(habit, cat, slot, year, monthIndex) {
  const config = CATEGORY_CONFIG[cat];
  const box = (checked, label, date) => `<input
            class="slot-check tone-${config.color}"
            type="checkbox"
            aria-label="${escapeHtml(habit.name)} ${escapeHtml(label)}"
            data-action="toggle-slot"
            data-category="${cat}"
            data-habit-id="${escapeHtml(habit.id)}"
            data-slot="${slot}"
            ${date ? `data-date="${date}"` : ''}
            ${checked ? 'checked' : ''}
            ${habit.active ? '' : 'disabled'}
          />`;
  const dates = habitDates(habit, cat, slot, year, monthIndex);
  if (!dates.length && !habit.slots[slot]) return `<span class="slot-none" title="${sdT(['Tidak ada jadwal di minggu ini', 'Nothing scheduled this week'])}">–</span>`;
  if (!habit.days || !dates.length) return box(habit.slots[slot], slotTitle(cat, slot, year, monthIndex));
  return `<span class="slot-dates" data-no-i18n>${dates.map((date) => `<label>${box(habitIsDone(habit, { slot, date }), habitDateFull(year, monthIndex, date), date)}<span>${habitDateLabel(cat, year, monthIndex, date)}</span></label>`).join('')}</span>`;
}
