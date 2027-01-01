// Tracker Daily — habit-analytics
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

/* Periode yang sedang dilihat di halaman Kebiasaan (TASK-010).
   null = ikuti bulan berjalan; angka = bulan pilihan pengguna (riwayat).
   Dipisah dari activeYear/activeMonth agar tidak mengubah konteks bulan
   modul lain (Finance, Dashboard, Kalender). */
let habitNavYear = null;
let habitNavMonth = null;

function habitPeriod() {
  if (habitNavYear === null || habitNavMonth === null) {
    const cur = currentTrackingDate();
    return { year: cur.year, monthIndex: cur.monthIndex };
  }
  return { year: habitNavYear, monthIndex: habitNavMonth };
}

function habitSetPeriod(year, monthIndex) {
  habitNavYear = year;
  habitNavMonth = monthIndex;
}

// Nada pastel bergilir: petak bulan & baris kebiasaan.
const HABIT_MONTH_TONES = ['peach', 'lav', 'aqua', 'butter', 'rose', 'mint'];

// Strip navigasi tahun + 12 bulan untuk halaman Kebiasaan (pengganti widget sidebar).
function habitPeriodStripHtml() {
  const period = habitPeriod();
  const years = buildYearOptions();
  const months = MONTHS.map((month, monthIndex) => {
    const isOn = monthIndex === period.monthIndex;
    // Angka yang sama dengan Dashboard dan laporan: dihitung dari yang sudah lewat, bukan sebulan penuh.
    const stats = calculateMonthStats(period.year, monthIndex);
    const average = stats.pace;
    const tone = isOn ? 'mint' : HABIT_MONTH_TONES[monthIndex % HABIT_MONTH_TONES.length];
    return `<button type="button" class="habit-period-month tone-${tone}${isOn ? ' on' : ''}" data-habit-period="${monthIndex}" aria-pressed="${isOn}"><span>${month.slice(0, 3)}</span><em>${stats.hasPace ? compactPercent(average) : '–'}</em><i class="habit-period-bar" aria-hidden="true"><i style="width:${clamp(average, 0, 100)}%"></i></i>${isOn ? art('sprig', 'habit-period-sprig') : ''}</button>`;
  }).join('');
  return `
    <section class="panel habit-period-panel">
      ${art('cat-peek', 'habit-period-cat')}
      <div class="habit-period-head">
        <div>
          <span class="habit-period-tag">Riwayat kebiasaan</span>
          <h2>${MONTHS[period.monthIndex]} ${period.year} ${art('swirl', 'habit-period-swirl')}</h2>
          <p>Pilih bulan untuk melihat riwayat centang.</p>
        </div>
        <label class="habit-period-year">
          <span>Tahun</span>
          <select id="habitPeriodYear" aria-label="Tahun kebiasaan">
            ${years.map((y) => `<option value="${y}" ${y === period.year ? 'selected' : ''}>${y}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="habit-period-months" role="group" aria-label="Pilih bulan">${months}</div>
      <p class="habit-period-note">Persentase dihitung dari semua kebiasaan yang terjadwal sampai hari ini.</p>
    </section>`;
}


// Handler klik untuk pindah bulan di halaman Kebiasaan.
function handleHabitPeriodAction(btn) {
  if (!btn || !btn.dataset || btn.dataset.habitPeriod === undefined) return false;
  const idx = Number(btn.dataset.habitPeriod);
  if (!Number.isInteger(idx) || idx < 0 || idx > 11) return false;
  const period = habitPeriod();
  habitSetPeriod(period.year, idx);
  renderShell();
  return true;
}


function calculateHabitProgress(habit, categoryKey, year, monthIndex) {
  // satu centang per hari terjadwal: kebiasaan Senin dan Rabu dihitung dua kali seminggu
  let totalSlots = 0;
  let checkedSlots = 0;
  for (let slot = 0; slot < slotCountFor(categoryKey, year, monthIndex); slot += 1) {
    const { done, all } = habitSlotCount(habit, categoryKey, slot, year, monthIndex);
    checkedSlots += done;
    totalSlots += all;
  }
  const points = habitPoints(habit, categoryKey);
  const earnedPoints = checkedSlots * points;
  const possiblePoints = totalSlots * points;
  const progress = totalSlots === 0 ? 0 : (checkedSlots / totalSlots) * 100;

  return {
    points,
    earnedPoints,
    possiblePoints,
    checkedSlots,
    totalSlots,
    progress,
  };
}

function calculateDailyRates(monthData, year, monthIndex) {
  const dayCount = daysInMonth(year, monthIndex);
  const activeDailyHabits = monthData.categories.daily.filter((habit) => habit.active);

  return Array.from({ length: dayCount }, (_, dayIndex) => {
    const checked = activeDailyHabits.filter((habit) => Boolean(habit.slots[dayIndex])).length;
    const earnedPoints = activeDailyHabits.reduce((sum, habit) => (
      sum + (habit.slots[dayIndex] ? habitPoints(habit, 'daily') : 0)
    ), 0);
    const possiblePoints = activeDailyHabits.reduce((sum, habit) => (
      sum + habitPoints(habit, 'daily')
    ), 0);
    return {
      checked,
      total: activeDailyHabits.length,
      earnedPoints,
      possiblePoints,
      progress: possiblePoints === 0 ? 0 : (earnedPoints / possiblePoints) * 100,
    };
  });
}

function dailyPointSummary(dailyRates, year, monthIndex) {
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === monthIndex;
  const dayIndex = isCurrentMonth ? today.getDate() - 1 : focusedDayIndex(year, monthIndex);
  const day = dailyRates[dayIndex] || {
    checked: 0,
    total: 0,
    earnedPoints: 0,
    possiblePoints: 0,
    progress: 0,
  };

  return {
    ...day,
    dayIndex,
    isCurrentMonth,
    label: isCurrentMonth ? 'Poin Hari Ini' : 'Poin Tanggal Fokus',
    dateText: `${dayIndex + 1} ${MONTHS[monthIndex]} ${year}`,
  };
}

// Capaian kebiasaan "sampai hari ini": yang sudah dicentang dibagi semua yang terjadwal sampai
// hari ini, termasuk hari ini. Tanggal yang belum tiba tidak dihitung gagal, dan kebiasaan yang
// baru dibuat di tengah bulan tidak dinilai untuk hari sebelum dibuat.
function habitPace(year, monthIndex) {
  const now = new Date();
  const gap = (year * 12 + monthIndex) - (now.getFullYear() * 12 + now.getMonth());
  if (gap > 0) return { pct: 0, has: false };
  const today = gap < 0 ? 31 : now.getDate();
  let got = 0;
  let max = 0;
  getAllHabits(ensureMonth(year, monthIndex)).forEach((habit) => {
    const cat = habit.categoryKey;
    const points = habitPoints(habit, cat);
    const born = new Date(Number(habit.createdAt) || 0);
    const start = born.getFullYear() === year && born.getMonth() === monthIndex ? born.getDate() : 1;
    const count = slotCountFor(cat, year, monthIndex);
    const current = gap < 0 ? count : habitAt(cat, localIso(now)).slot;
    for (let slot = 0; slot < count && slot <= current; slot += 1) {
      const done = habitSlotCount(habit, cat, slot, year, monthIndex).done * points;
      const missed = habit.slots[slot] ? [] : habitDates(habit, cat, slot, year, monthIndex)
        .filter((date) => date >= start && date <= today && !habitIsDone(habit, { slot, date }));
      got += done;
      max += done + missed.length * points;
    }
  });
  return { pct: max ? (got / max) * 100 : 0, has: max > 0 };
}

function calculateMonthStats(year, monthIndex) {
  const monthData = ensureMonth(year, monthIndex);
  const habits = getAllHabits(monthData);
  const rows = habits.map((habit) => {
    const progressData = calculateHabitProgress(habit, habit.categoryKey, year, monthIndex);
    return { ...habit, ...progressData };
  });

  const totalHabits = rows.length;
  const earnedPoints = rows.reduce((sum, row) => sum + row.earnedPoints, 0);
  const possiblePoints = rows.reduce((sum, row) => sum + row.possiblePoints, 0);
  const average = possiblePoints === 0
    ? 0
    : (earnedPoints / possiblePoints) * 100;

  const checkedSlots = rows.reduce((sum, row) => sum + row.checkedSlots, 0);
  const totalSlots = rows.reduce((sum, row) => sum + row.totalSlots, 0);
  const activeDailyHabits = monthData.categories.daily.filter((habit) => habit.active).length;
  const pace = habitPace(year, monthIndex);

  return {
    pace: pace.pct,
    hasPace: pace.has,
    monthIndex,
    monthName: MONTHS[monthIndex],
    totalHabits,
    average,
    earnedPoints,
    possiblePoints,
    checkedSlots,
    totalSlots,
    activeDailyHabits,
    rows,
  };
}

function calculateYearStats(year) {
  ensureYear(year);
  const months = MONTHS.map((_, monthIndex) => calculateMonthStats(year, monthIndex));
  // hanya bulan yang sudah berjalan dan berisi kebiasaan yang ikut dirata-rata
  const tracked = months.filter((month) => month.hasPace);
  const yearAverage = tracked.length === 0
    ? 0
    : tracked.reduce((sum, month) => sum + month.pace, 0) / tracked.length;
  const bestMonth = tracked.reduce((best, month) => (
    month.pace > 0 && (!best || month.pace > best.pace) ? month : best
  ), null);
  const totalHabits = months.reduce((sum, month) => sum + month.totalHabits, 0);
  const checkedSlots = months.reduce((sum, month) => sum + month.checkedSlots, 0);
  const totalSlots = months.reduce((sum, month) => sum + month.totalSlots, 0);
  const earnedPoints = months.reduce((sum, month) => sum + month.earnedPoints, 0);
  const possiblePoints = months.reduce((sum, month) => sum + month.possiblePoints, 0);

  return {
    months,
    yearAverage,
    bestMonth,
    totalHabits,
    earnedPoints,
    possiblePoints,
    checkedSlots,
    totalSlots,
  };
}

function calculateCategoryBreakdown(monthData, year, monthIndex) {
  return CATEGORY_ORDER.map((categoryKey) => {
    const rows = monthData.categories[categoryKey]
      .filter((habit) => habit.active)
      .map((habit) => calculateHabitProgress(habit, categoryKey, year, monthIndex));
    const totalHabits = rows.length;
    const earnedPoints = rows.reduce((sum, row) => sum + row.earnedPoints, 0);
    const possiblePoints = rows.reduce((sum, row) => sum + row.possiblePoints, 0);
    const average = possiblePoints === 0
      ? 0
      : (earnedPoints / possiblePoints) * 100;
    const checkedSlots = rows.reduce((sum, row) => sum + row.checkedSlots, 0);
    const totalSlots = rows.reduce((sum, row) => sum + row.totalSlots, 0);

    return {
      categoryKey,
      totalHabits,
      average,
      earnedPoints,
      possiblePoints,
      checkedSlots,
      totalSlots,
    };
  });
}

function scoreClass(score) {
  if (score >= 85) return 'score-great';
  if (score >= 60) return 'score-good';
  if (score >= 35) return 'score-watch';
  return 'score-low';
}

function renderDailyPercentStrip(dailyRates, year, monthIndex) {
  if (!dailyRates.length) {
    return '<div class="daily-strip empty">Belum ada kebiasaan harian.</div>';
  }

  const now = new Date();
  const isFuture = (index) => new Date(year, monthIndex, index + 1) > now;
  return `
    <div class="daily-strip" aria-label="Strip tingkat penyelesaian harian ${MONTHS[monthIndex]}">
      ${dailyRates.map((day, index) => isFuture(index) ? `
        <div class="day-score is-future"><strong aria-hidden="true">–</strong><span>${index + 1}</span></div>` : `
        <div class="day-score ${scoreClass(day.progress)}" title="${index + 1} ${MONTHS[monthIndex]} ${year}: ${roundPercent(day.progress)}%">
          <strong>${compactPercent(day.progress)}</strong>
          <span>${index + 1}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function renderPointCalendar(dailyRates, year, monthIndex, focusDayIndex = focusedDayIndex(year, monthIndex)) {
  if (!dailyRates.length) {
    return `
      <section class="panel point-calendar-panel">
        <div class="section-heading">
          <div>
            <h2>Kalender Poin ${MONTHS[monthIndex]}</h2>
            <p>Belum ada kebiasaan harian aktif untuk bulan ini.</p>
          </div>
        </div>
      </section>
    `;
  }

  const firstDayOffset = new Date(year, monthIndex, 1).getDay();
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === monthIndex;
  const weekDays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  return `
    <section class="panel point-calendar-panel" aria-label="Kalender poin harian ${MONTHS[monthIndex]} ${year}">
      <div class="section-heading">
        <div>
          <h2>Kalender Poin ${MONTHS[monthIndex]}</h2>
          <p>Setiap tanggal menunjukkan poin harian yang didapat dari kebiasaan harian aktif.</p>
        </div>
      </div>
      <div class="point-calendar">
        ${weekDays.map((day) => `<div class="point-weekday">${day}</div>`).join('')}
        ${Array.from({ length: firstDayOffset }, () => '<div class="point-day is-empty"></div>').join('')}
        ${dailyRates.map((day, index) => {
          const isToday = isCurrentMonth && today.getDate() - 1 === index;
          const isFocus = focusDayIndex === index;
          return `
            <div class="point-day ${scoreClass(day.progress)} ${isToday ? 'is-today' : ''} ${isFocus ? 'is-focus' : ''}" title="${index + 1} ${MONTHS[monthIndex]} ${year}: nilai ${pointScore(day.progress)} (${day.earnedPoints} dari ${day.possiblePoints} poin)">
              <span>${index + 1}</span>
              <strong>${pointScore(day.progress)}</strong>
              <small>Nilai</small>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

function renderMetric(label, value, note, tone) {
  return `
    <article class="metric-card tone-${tone}">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
      <p>${escapeHtml(note)}</p>
    </article>
  `;
}

function renderTrendChart(monthStats, lastIndex = monthStats.length - 1) {
  // bulan setelah lastIndex belum terjadi: labelnya tampil, garisnya tidak
  // ui94: di layar HP chart digambar dengan geometri sempit supaya muat tanpa scroll samping
  const narrow = isNarrowLayout();
  const width = narrow ? 330 : 760;
  const height = narrow ? 190 : 260;
  const left = narrow ? 30 : 42;
  const right = narrow ? 12 : 22;
  const top = narrow ? 20 : 24;
  const bottom = narrow ? 32 : 44;
  const ticks = narrow ? [0, 50, 100] : [0, 25, 50, 75, 100];
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const xStep = plotWidth / (monthStats.length - 1);
  const points = monthStats.map((month, index) => {
    const x = left + (index * xStep);
    const y = top + plotHeight - ((clamp(month.pace, 0, 100) / 100) * plotHeight);
    return { x, y, month };
  });
  const past = points.slice(0, lastIndex + 1);
  const polyline = past.map((point) => `${point.x},${point.y}`).join(' ');
  const area = `${left},${top + plotHeight} ${polyline} ${past[past.length - 1].x},${top + plotHeight}`;

  return `
    <div class="chart-scroll">
      <svg class="trend-chart${narrow ? ' trend-chart--narrow' : ''}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafik tren penyelesaian tahunan">
        <g class="chart-grid">
          ${ticks.map((tick) => {
            const y = top + plotHeight - ((tick / 100) * plotHeight);
            return `
              <line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}"></line>
              <text x="8" y="${y + 4}">${tick}%</text>
            `;
          }).join('')}
        </g>
        <polygon class="chart-area" points="${area}"></polygon>
        <polyline class="chart-line" points="${polyline}"></polyline>
        ${points.map((point, index) => `
          <g class="chart-point">
            ${index <= lastIndex ? `<circle cx="${point.x}" cy="${point.y}" r="5"></circle>` : ''}
            ${index <= lastIndex && (!narrow || index % 2 === 0) ? `<text x="${point.x}" y="${point.y - 12}" text-anchor="middle">${compactPercent(point.month.pace)}</text>` : ''}
            <text class="chart-month" x="${point.x}" y="${height - 14}" text-anchor="middle">${MONTHS[index].slice(0, 3)}</text>
          </g>
        `).join('')}
      </svg>
    </div>
  `;
}

function renderHabitsTab(year, monthIndex) {
  const monthData = ensureMonth(year, monthIndex);
  const dailyRates = calculateDailyRates(monthData, year, monthIndex);
  const focusDayIndex = focusedDayIndex(year, monthIndex);
  const totalHabits = CATEGORY_ORDER.reduce((s, k) => s + ((monthData.categories || {})[k] || []).length, 0);
  const prev = totalHabits === 0 ? habitCopyPrevSource(year, monthIndex) : null;
  const now = currentTrackingDate();
  const past = year * 12 + monthIndex < now.year * 12 + now.monthIndex;
  const emptyState = totalHabits === 0
    ? `<section class="panel habit-empty"><div class="empty-state">
        ${art('cat-wave', 'habit-empty-cat')}
        <h2>Belum ada kebiasaan di ${MONTHS[monthIndex]} ${year}</h2>
        ${prev
          ? `<p>Setiap bulan dimulai dengan lembar baru. Kamu punya ${prev.habits.length} kebiasaan di ${MONTHS[prev.monthIndex]} ${prev.year}. Mau dipakai lagi?</p>
        <button class="primary-button" type="button" data-action="habit-copy-prev">Salin dari ${MONTHS[prev.monthIndex]} ${prev.year}</button>`
          : past
            ? '<p>Tulis satu kebiasaan kecil di bawah ini. Setelah itu centang setiap kali kamu melakukannya.</p>'
            : '<p>Pilih dari contoh di bawah ini, atau tulis kebiasaanmu sendiri.</p>'}
      </div></section>`
    : '';

  // "Mingguan lain" kembar dengan mingguan: hanya ditawarkan bila sudah pernah dipakai.
  const used = (key) => (monthData.categories[key] || []).length > 0;
  const often = { daily: 'Setiap hari', weekly: 'Setiap minggu', specificWeekly: 'Mingguan lain', monthly: 'Setiap bulan' };
  const choices = CATEGORY_ORDER.filter((key) => key !== 'specificWeekly' || used(key));

  return `
    <div class="month-layout current-habits-view">
      ${habitTodayHtml(year, monthIndex)}
      ${habitTimesFormHtml(monthData, year, monthIndex)}
      ${emptyState}
      ${totalHabits || past ? '' : habitTemplatesHtml(!prev)}

      <details class="panel control-panel habit-add"${!totalHabits && !prev && past ? ' open' : ''}>
        <summary><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>${totalHabits || past ? 'Tambah kebiasaan' : 'Tulis kebiasaan sendiri'}</span></summary>
        <form id="habitForm" class="habit-form">
          <label class="habit-name-field">
            <span>Nama kebiasaan</span>
            <input name="name" type="text" maxlength="80" placeholder="cth. Minum air putih setelah bangun" autocomplete="off" required />
          </label>
          <label class="habit-often-field">
            <span>Seberapa sering?</span>
            <select name="category">
              ${choices.map((key) => `<option value="${key}">${often[key]}</option>`).join('')}
            </select>
          </label>
          ${habitWhenFields()}
          <button class="primary-button" type="submit">Simpan kebiasaan</button>
        </form>
      </details>
      ${totalHabits && !past ? habitTemplatesHtml(false) : ''}

      ${remindPanelHtml()}
      ${habitPeriodStripHtml()}
      ${CATEGORY_ORDER.filter(used).map((key) => renderHabitSection(key, monthData, year, monthIndex, key === 'daily' ? dailyRates : null, focusDayIndex)).join('')}

      ${totalHabits ? `<section class="panel habit-tools">
        <h2>Atur bulan ini</h2>
        ${habitCopyPanelHtml()}
        <button class="danger-button" type="button" data-action="reset-month"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/></svg><span>Hapus semua centang</span></button>
      </section>` : ''}
      ${habitEditDialog()}
    </div>
  `;
}

/* ============ MODUL MiawAI (asisten seputar website, Habit & Goals) ============ */
const MIAW_MODELS = [
  // Harus sama dengan MODELS di api/miawai-chat.js (semuanya gratis).
  { id: 'gemma-4-26b', label: 'Gemma 4' },
  { id: 'glm-4.7-flash', label: 'GLM 4.7 Flash' },
];
const MIAW_FILE_MAX = 60000; // chars per file sent to model
let miawModel = 'gemma-4-26b';
let miawMessages = [];   // {role, content, files?:[names]} — sesi ini saja; refresh = obrolan baru
let miawBusy = false;
let miawFiles = [];       // {name, text} terlampir ke pesan berikutnya
let miawDraft = '';
