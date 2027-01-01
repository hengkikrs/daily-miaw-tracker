// Tracker Daily — habit-copy-next
// Fitur: copy habit bulan ini ke bulan berikutnya.
// - Pilih semua (default) atau pilih sebagian via checkbox per habit.
// - Centang tidak ikut dicopy (bulan baru mulai bersih); nama, kategori,
//   poin, dan status aktif/paused ikut.
// - Habit yang sudah ada di bulan tujuan (nama sama per kategori) tidak diduplikat.
// Classic script — 'use strict'; urutan load setelah habit-legacy.js (lihat index.html).
'use strict';

// State UI panel copy (bukan bagian state persisten).
let habitCopyOpen = false;
let habitCopySelection = null; // Map "categoryKey|habitId" -> true; null = semua terpilih

function habitCopyTargetPeriod() {
  const hp = habitPeriod();
  let year = hp.year;
  let monthIndex = hp.monthIndex + 1;
  if (monthIndex > 11) {
    monthIndex = 0;
    year += 1;
  }
  return { year, monthIndex };
}

function habitCopySourceHabits() {
  const hp = habitPeriod();
  const monthData = ensureMonth(hp.year, hp.monthIndex);
  return getAllHabits(monthData, true);
}

function habitCopyKey(categoryKey, habitId) {
  return `${categoryKey}|${habitId}`;
}

function habitCopySelectedCount() {
  const habits = habitCopySourceHabits();
  if (habitCopySelection === null) return habits.length;
  return habits.filter((habit) => habitCopySelection.get(habitCopyKey(habit.category, habit.id))).length;
}

function habitCopyToggleOpen() {
  habitCopyOpen = !habitCopyOpen;
  habitCopySelection = null; // default: pilih semua
  renderShell();
}

function habitCopyToggleItem(categoryKey, habitId) {
  if (habitCopySelection === null) {
    // beralih dari "semua" ke mode eksplisit: isi dulu semua, lalu matikan satu
    habitCopySelection = new Map();
    habitCopySourceHabits().forEach((habit) => {
      habitCopySelection.set(habitCopyKey(habit.category, habit.id), true);
    });
  }
  const key = habitCopyKey(categoryKey, habitId);
  habitCopySelection.set(key, !habitCopySelection.get(key));
  renderShell();
}

function habitCopySetAll() {
  habitCopySelection = null;
  renderShell();
}

function habitCopySetNone() {
  habitCopySelection = new Map();
  habitCopySourceHabits().forEach((habit) => {
    habitCopySelection.set(habitCopyKey(habit.category, habit.id), false);
  });
  renderShell();
}

async function habitCopyExecute() {
  const source = habitPeriod();
  const target = habitCopyTargetPeriod();
  const all = habitCopySourceHabits();
  const selected = (habitCopySelection === null)
    ? all
    : all.filter((habit) => habitCopySelection.get(habitCopyKey(habit.category, habit.id)));

  if (selected.length === 0) {
    showToast('Pilih minimal satu kebiasaan untuk disalin.');
    return;
  }

  // Susun data target sebelum konfirmasi (untuk ringkasan + deteksi duplikat).
  const targetMonthData = ensureMonth(target.year, target.monthIndex);
  const existingNames = new Set();
  CATEGORY_ORDER.forEach((categoryKey) => {
    targetMonthData.categories[categoryKey].forEach((habit) => {
      existingNames.add(`${categoryKey}::${habit.name.toLowerCase()}`);
    });
  });

  const toCopy = selected.map((habit) => ({
    categoryKey: habit.category,
    name: habit.name,
    points: habit.points,
    when: habitWhen(habit),
    active: habit.active,
    isDuplicate: existingNames.has(`${habit.category}::${habit.name.toLowerCase()}`),
  }));
  const duplicateCount = toCopy.filter((item) => item.isDuplicate).length;

  const summaryLines = toCopy.slice(0, 12).map((item) => (
    `- ${item.name} (${CATEGORY_CONFIG[item.categoryKey].shortLabel}${item.isDuplicate ? ' - sudah ada' : ''})`
  ));
  const moreCount = toCopy.length - summaryLines.length;
  if (moreCount > 0) summaryLines.push(`- dan ${moreCount} lainnya`);

  const confirmText = [
    `Salin ${toCopy.length} kebiasaan dari ${MONTHS[source.monthIndex]} ${source.year} ke ${MONTHS[target.monthIndex]} ${target.year}?`,
    '',
    summaryLines.join('\n'),
    '',
    duplicateCount > 0
      ? `${duplicateCount} kebiasaan sudah ada di bulan tujuan dan akan dilewati. Centangnya tidak ikut disalin.`
      : 'Centangnya tidak ikut disalin.',
  ].join('\n');

  if (!askConfirm(confirmText)) return;

  let copiedCount = 0;
  let skippedCount = 0;
  toCopy.forEach((item) => {
    if (item.isDuplicate) {
      skippedCount += 1;
      return;
    }
    targetMonthData.categories[item.categoryKey].push(
      createHabit(item.name, item.categoryKey, target.year, target.monthIndex, item.points, item.when),
    );
    // createHabit selalu active:true — pulihkan status paused bila sumbernya dijeda.
    const created = targetMonthData.categories[item.categoryKey][
      targetMonthData.categories[item.categoryKey].length - 1
    ];
    created.active = item.active;
    copiedCount += 1;
  });
  targetMonthData.copyAsk = false;

  saveState();

  if (copiedCount > 0) {
    showToast(`Miaw-keren! ${copiedCount} kebiasaan disalin ke ${MONTHS[target.monthIndex]} ${target.year}.${skippedCount > 0 ? ` ${skippedCount} dilewati (sudah ada).` : ''}`);
  } else {
    showToast('Semua kebiasaan terpilih sudah ada di bulan tujuan — tidak ada yang disalin.');
  }

  habitCopyOpen = false;
  habitCopySelection = null;
  renderShell();
}

// Bulan terakhir (maks. 12 bulan ke belakang) yang punya daftar kebiasaan.
function habitCopyPrevSource(year, monthIndex) {
  for (let i = 1; i <= 12; i += 1) {
    const d = new Date(year, monthIndex - i, 1);
    const months = (state.years[String(d.getFullYear())] || {}).months || {};
    const data = months[String(d.getMonth())];
    if (!data) continue;
    const habits = getAllHabits(ensureMonth(d.getFullYear(), d.getMonth()), true);
    if (habits.length) return { year: d.getFullYear(), monthIndex: d.getMonth(), habits };
  }
  return null;
}

function habitNameKey(habit) { return `${habit.categoryKey}::${habit.name.toLowerCase()}`; }

// Kebiasaan bulan terakhir yang belum ada di bulan ini, selama penggunanya belum memilih.
// monthData.copyAsk: true = belum memilih (pengingat daftar lama tetap jalan), false = sudah memilih.
function habitLeftBehind(year, monthIndex) {
  const monthData = ensureMonth(year, monthIndex);
  if (monthData.emptied || monthData.copyAsk === false) return null;
  const prev = habitCopyPrevSource(year, monthIndex);
  if (!prev) return null;
  const here = new Set(getAllHabits(monthData, true).map(habitNameKey));
  const habits = prev.habits.filter((habit) => !here.has(habitNameKey(habit)));
  // bulan yang diisi sebelum ada copyAsk: satu nama yang sama berarti daftarnya memang sudah dipindahkan
  const settled = here.size && monthData.copyAsk !== true && habits.length < prev.habits.length;
  return habits.length && !settled ? { ...prev, habits } : null;
}

// Dipanggil sebelum menambah kebiasaan. Yang pertama di bulan kosong belum berarti daftar bulan lalu
// ditinggalkan, jadi tawaran menyalin dan pengingatnya dipertahankan sampai pengguna memilih.
function habitKeepAsking(year, monthIndex) {
  const monthData = ensureMonth(year, monthIndex);
  const now = currentTrackingDate();
  if (year * 12 + monthIndex < now.year * 12 + now.monthIndex) return;
  if (!getAllHabits(monthData, true).length && habitLeftBehind(year, monthIndex)) monthData.copyAsk = true;
}

// "Tidak usah": bulan ini memakai daftar baru saja.
function habitCopySkip(year, monthIndex) {
  ensureMonth(year, monthIndex).copyAsk = false;
  saveState();
  renderShell();
}

// Isi dari bulan terakhir, tanpa centang. Penyimpanannya diurus pemanggil.
function habitFillFromPrev(year, monthIndex) {
  const prev = habitCopyPrevSource(year, monthIndex);
  if (!prev) return null;
  const target = ensureMonth(year, monthIndex);
  let copied = 0;
  prev.habits.forEach((habit) => {
    const list = target.categories[habit.categoryKey];
    if (list.some((x) => x.name.toLowerCase() === habit.name.toLowerCase())) return;
    copied += 1;
    const created = createHabit(habit.name, habit.categoryKey, year, monthIndex, habit.points, habitWhen(habit));
    created.active = habit.active;
    list.push(created);
  });
  target.copyAsk = false;
  return { ...prev, copied };
}

function habitCopyFromPrev(year, monthIndex) {
  const prev = habitFillFromPrev(year, monthIndex);
  if (!prev) return;
  saveState();
  showToast(`${prev.copied} kebiasaan disalin dari ${MONTHS[prev.monthIndex]} ${prev.year}.`);
  renderShell();
}

function habitCopyPanelHtml() {
  if (!habitCopyOpen) {
    return `
      <button class="small-button habit-copy-open" type="button" data-action="habit-copy-open" title="Salin kebiasaan ke bulan berikutnya"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4V5a1 1 0 0 1 1-1h10v1"/></svg><span>Salin ke Bulan Berikutnya</span></button>
    `;
  }

  const target = habitCopyTargetPeriod();
  const habits = habitCopySourceHabits();
  const selectedCount = habitCopySelectedCount();
  const allSelected = habitCopySelection === null;

  const itemsHtml = habits.length === 0
    ? '<p class="habit-copy-empty">Belum ada kebiasaan di bulan ini.</p>'
    : habits.map((habit) => {
      const key = habitCopyKey(habit.category, habit.id);
      const checked = allSelected || Boolean(habitCopySelection?.get(key));
      return `
        <label class="habit-copy-item">
          <input
            type="checkbox"
            data-action="habit-copy-item"
            data-category="${habit.category}"
            data-habit-id="${escapeHtml(habit.id)}"
            ${checked ? 'checked' : ''}
          />
          <span>${escapeHtml(habit.name)}</span>
          <small>${CATEGORY_CONFIG[habit.category].shortLabel}${habit.active ? '' : ' - dijeda'}</small>
        </label>
      `;
    }).join('');

  return `
    <div class="habit-copy-panel" data-copy-panel>
      <div class="habit-copy-head">
        <strong>Salin ke ${MONTHS[target.monthIndex]} ${target.year}</strong>
        <button class="icon-action" type="button" data-action="habit-copy-open" aria-label="Tutup panel copy">
          <svg viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
        </button>
      </div>
      <div class="habit-copy-allrow">
        <button class="small-button" type="button" data-action="habit-copy-all" ${allSelected ? 'disabled' : ''}>Pilih Semua</button>
        <button class="small-button" type="button" data-action="habit-copy-none" ${!allSelected && selectedCount === 0 ? 'disabled' : ''}>Kosongkan</button>
        <span class="habit-copy-count">${selectedCount}/${habits.length} dipilih</span>
      </div>
      <div class="habit-copy-list">${itemsHtml}</div>
      <p class="habit-copy-note">Centangnya tidak ikut disalin. Kebiasaan yang sudah ada di bulan tujuan dilewati.</p>
      <button class="primary-button" type="button" data-action="habit-copy-run" ${habits.length === 0 || selectedCount === 0 ? 'disabled' : ''}>
        Salin ${selectedCount} Kebiasaan
      </button>
    </div>
  `;
}
