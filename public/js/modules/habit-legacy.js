// Tracker Daily — habit-legacy
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';


function renderMonth(year, monthIndex) {
  const monthData = ensureMonth(year, monthIndex);
  const stats = calculateMonthStats(year, monthIndex);
  const leaderboards = calculateLeaderboards(monthData, year, monthIndex);
  const dailyRates = calculateDailyRates(monthData, year, monthIndex);
  const focusDayIndex = focusedDayIndex(year, monthIndex);
  const todayPoints = dailyPointSummary(dailyRates, year, monthIndex);
  const dailyAverage = dailyRates.length === 0
    ? 0
    : dailyRates.reduce((sum, day) => sum + day.progress, 0) / dailyRates.length;

  return `
    <div class="month-layout">
      <section class="metric-grid" aria-label="Metrik ringkasan bulanan">
        ${renderMetric('Rata-rata Global Bulan', `${roundPercent(stats.average)}%`, 'Rata-rata progres berbobot semua kebiasaan aktif', 'teal')}
        ${renderMetric('Kebiasaan Aktif', String(stats.totalHabits), `${stats.activeDailyHabits} kebiasaan harian masuk rumus harian`, 'blue')}
        ${renderMetric('Rata-rata Harian', `${roundPercent(dailyAverage)}%`, 'Rata-rata poin harian yang selesai', 'amber')}
        ${renderMetric('Poin Bulan', pointScore(stats.average), `${stats.earnedPoints} dari ${stats.possiblePoints} poin selesai`, 'rose')}
        ${renderMetric(todayPoints.label, pointScore(todayPoints.progress), `${todayPoints.dateText} - ${todayPoints.earnedPoints} dari ${todayPoints.possiblePoints} poin`, 'violet')}
      </section>

      ${renderPointCalendar(dailyRates, year, monthIndex, todayPoints.dayIndex)}

      <section class="panel control-panel">
        <form id="habitForm" class="habit-form">
          <label>
            <span>Kategori</span>
            <select name="category">
              ${CATEGORY_ORDER.map((categoryKey) => (
                `<option value="${categoryKey}">${CATEGORY_CONFIG[categoryKey].label}</option>`
              )).join('')}
            </select>
          </label>
          <label class="habit-name-field">
            <span>Nama kebiasaan</span>
            <input name="name" type="text" maxlength="80" placeholder="Tambah kebiasaan baru" autocomplete="off" required />
          </label>
          ${habitWhenFields()}
          <label class="habit-points-field">
            <span>Poin</span>
            <input name="points" type="number" min="1" max="100" step="1" placeholder="Auto" />
          </label>
          <button class="primary-button" type="submit">Tambah Kebiasaan</button>
          <button class="danger-button" type="button" data-action="reset-month">Reset Centang</button>
          ${habitCopyPanelHtml()}
        </form>
      </section>

      ${renderHabitSection('daily', monthData, year, monthIndex, dailyRates, focusDayIndex)}
      ${renderHabitSection('weekly', monthData, year, monthIndex, null, focusDayIndex)}
      ${renderHabitSection('specificWeekly', monthData, year, monthIndex, null, focusDayIndex)}
      ${renderHabitSection('monthly', monthData, year, monthIndex, null, focusDayIndex)}

      <section class="analytics-grid">
        ${renderLeaderboard('Miaw-keren!', '5 Kebiasaan Harian Paling Konsisten', leaderboards.top, 'top')}
        ${renderLeaderboard('Miaw-no!', '5 Kebiasaan Harian yang Perlu Ditingkatkan', leaderboards.bottom, 'bottom')}
      </section>
    </div>
  `;
}

// Nada pastel per baris (pil poin, tepi kotak centang, ikon).
const HABIT_ROW_TONES = ['mint', 'peach', 'lav', 'butter', 'aqua', 'rose'];

function renderHabitSection(categoryKey, monthData, year, monthIndex, dailyRates = null, focusDayIndex = 0) {
  const config = CATEGORY_CONFIG[categoryKey];
  const habits = monthData.categories[categoryKey];
  const slotCount = slotCountFor(categoryKey, year, monthIndex);
  const slotIndexes = Array.from({ length: slotCount }, (_, index) => index);
  const activeCount = habits.filter((habit) => habit.active).length;
  const sectionId = `${categoryKey}-${year}-${monthIndex}`;
  const isDaily = categoryKey === 'daily';
  const isCollapsed = !mobileOpenSections.has(categoryKey);
  // kolom yang ditandai: hari untuk harian, minggu ke berapa untuk mingguan
  const focusSlot = isDaily ? focusDayIndex : habitIsWeekly(categoryKey) ? Math.floor(focusDayIndex / 7) : 0;

  return `
    <section class="panel tracker-section tone-${config.color} ${isCollapsed ? 'mobile-collapsed' : ''}" aria-labelledby="${sectionId}" data-category="${categoryKey}">
      <div class="section-heading">
        <div>
          <h2 id="${sectionId}">${config.label} ${art('sparkle', 'habit-head-spark')}</h2>
          <p>${config.description}</p>
        </div>
        <div class="section-head-actions">
          <span class="section-chip">${activeCount} aktif</span>
          <button class="small-button mobile-section-toggle" type="button" data-action="toggle-mobile-section" data-category="${categoryKey}" aria-expanded="${!isCollapsed}">
            ${isCollapsed ? 'Buka tabel' : 'Tutup tabel'}
          </button>
        </div>
      </div>

      ${isDaily ? art('cat-sleep', 'habit-table-cat') : ''}
      <div class="grid-scroller" data-scroll-key="${categoryKey}">
        <table class="habit-table${isDaily ? ' daily-table' : ''}${habits.some((habit) => habit.days) ? ' has-dates' : ''}">
          <thead>
            <tr>
              <th class="habit-col">Kebiasaan</th>
              <th class="points-col">Poin</th>
              ${slotIndexes.map((slotIndex) => `
                <th class="slot-col ${slotIndex === focusSlot ? 'is-focus-slot' : ''}" data-slot-index="${slotIndex}" title="${escapeHtml(slotTitle(categoryKey, slotIndex, year, monthIndex))}">
                  <span class="slot-head tone-${HABIT_ROW_TONES[(slotIndex + 1) % HABIT_ROW_TONES.length]}">${escapeHtml(slotLabel(categoryKey, slotIndex, year, monthIndex))}</span>
                </th>
              `).join('')}
              <th class="progress-col">Progres</th>
              <th class="action-col"></th>
            </tr>
            ${isDaily ? renderDailyRateRow(dailyRates, focusDayIndex) : ''}
          </thead>
          <tbody>
            ${habits.length === 0 ? renderEmptyHabitRow(slotCount) : habits.map((habit, rowIndex) => (
              renderHabitRow(habit, categoryKey, year, monthIndex, slotIndexes, focusSlot, rowIndex)
            )).join('')}
          </tbody>
        </table>
      </div>
      ${isDaily ? '<p class="habit-scroll-hint">Geser untuk melihat tanggal lain <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></p>' : ''}
    </section>
  `;
}

function renderDailyRateRow(dailyRates, focusDayIndex) {
  return `
    <tr class="rate-row">
      <th class="habit-col">Tercapai per hari</th>
      <td class="points-col"></td>
      ${dailyRates.map((day, dayIndex) => `
        <td class="rate-cell ${dayIndex === focusDayIndex ? 'is-focus-slot' : ''}" data-slot-index="${dayIndex}" title="${day.earnedPoints} dari ${day.possiblePoints} poin harian">
          ${compactPercent(day.progress)}
        </td>
      `).join('')}
      <td class="progress-col"></td>
      <td class="action-col"></td>
    </tr>
  `;
}

function renderEmptyHabitRow(slotCount) {
  return `
    <tr>
      <td class="empty-row" colspan="${slotCount + 4}">Belum ada kebiasaan untuk kategori ini.</td>
    </tr>
  `;
}

function renderHabitRow(habit, categoryKey, year, monthIndex, slotIndexes, focusDayIndex = 0, rowIndex = 0) {
  const progressData = calculateHabitProgress(habit, categoryKey, year, monthIndex);
  const rowClass = `tone-${HABIT_ROW_TONES[rowIndex % HABIT_ROW_TONES.length]}${habit.active ? '' : ' is-paused'}`;

  return `
    <tr class="${rowClass}" data-habit-id="${escapeHtml(habit.id)}" data-category="${categoryKey}">
      <th class="habit-col" scope="row">
        <div class="habit-title">
          ${habitArt(habit.name, 'habit-art')}
          <strong>${escapeHtml(habit.name)}</strong>
          ${habit.active ? '' : '<span class="habit-meta">Dijeda</span>'}
          ${habitTimeChip(habit, categoryKey)}
          ${habitAverageHtml(habit, categoryKey)}
        </div>
      </th>
      <td class="points-col">
        <span class="points-pill">${progressData.points}</span>
      </td>
      ${slotIndexes.map((slotIndex) => `
        <td class="slot-cell ${slotIndex === focusDayIndex ? 'is-focus-slot' : ''}" data-slot-index="${slotIndex}">
          ${habitCellHtml(habit, categoryKey, slotIndex, year, monthIndex)}
        </td>
      `).join('')}
      <td class="progress-col">
        <div class="progress-stack">
          <span class="progress-bar" aria-hidden="true"><span style="width:${clamp(progressData.progress, 0, 100)}%"></span></span>
          <strong>${compactPercent(progressData.progress)}</strong>
          <small>${progressData.earnedPoints}/${progressData.possiblePoints} poin</small>
        </div>
      </td>
      <td class="action-col">
        <button class="small-button" type="button" data-action="edit-habit" data-category="${categoryKey}" data-habit-id="${escapeHtml(habit.id)}" aria-label="Ubah kebiasaan">${uiIcon('edit')} Ubah</button>
      </td>
    </tr>
  `;
}

function calculateLeaderboards(monthData, year, monthIndex) {
  const dailyRows = monthData.categories.daily
    .filter((habit) => habit.active)
    .map((habit) => ({
      ...habit,
      ...calculateHabitProgress(habit, 'daily', year, monthIndex),
    }));

  const byHigh = [...dailyRows].sort((a, b) => (
    b.progress - a.progress || a.name.localeCompare(b.name)
  ));
  const byLow = [...dailyRows].sort((a, b) => (
    a.progress - b.progress || a.name.localeCompare(b.name)
  ));

  return {
    top: byHigh.slice(0, 5),
    bottom: byLow.slice(0, 5),
  };
}

function renderLeaderboard(kicker, title, rows, type) {
  const empty = `
    <div class="leader-empty">
      <strong>${type === 'top' ? 'Miaw-menunggu.' : 'Belum ada daftar Miaw-no.'}</strong>
      <span>Tambahkan kebiasaan harian aktif untuk membuat papan ini.</span>
    </div>
  `;

  return `
    <section class="panel leaderboard ${type}">
      <div class="section-heading">
        <div>
          <span class="kicker">${escapeHtml(kicker)}</span>
          <h2>${escapeHtml(title)}</h2>
          <p>${type === 'top' ? 'Persentase penyelesaian harian tertinggi.' : 'Persentase penyelesaian harian terendah. Tetap miaw-langkah maju.'}</p>
        </div>
      </div>
      ${rows.length === 0 ? empty : `
        <ol class="leader-list">
          ${rows.map((row, index) => `
            <li>
              <span class="rank">${index + 1}</span>
              <div>
                <strong>${escapeHtml(row.name)}</strong>
                <span>${row.earnedPoints}/${row.possiblePoints} poin - ${row.checkedSlots}/${row.totalSlots} hari</span>
              </div>
              <em>${roundPercent(row.progress)}%</em>
            </li>
          `).join('')}
        </ol>
      `}
    </section>
  `;
}

function findHabit(categoryKey, habitId) {
  const hp = habitPeriod();
  const monthData = ensureMonth(hp.year, hp.monthIndex);
  return monthData.categories[categoryKey].find((habit) => habit.id === habitId);
}

function addHabit(form) {
  const data = new FormData(form);
  const categoryKey = data.get('category');
  const name = String(data.get('name') || '').trim();
  const points = normalizeHabitPoints(data.get('points')) || suggestHabitPoints(name, categoryKey);

  const when = { times: cleanHabitTimes(data.getAll('time')) };

  if (!CATEGORY_CONFIG[categoryKey] || !name) return;
  when.days = habitFormDays(form, categoryKey);
  if (!when.days) return;
  if (!when.times.length) {
    showToast(sdT(['Isi jam kebiasaannya dulu.', 'Set a time for the habit first.']));
    form.querySelector('input[name="time"]')?.focus();
    return;
  }

  const hp = habitPeriod();
  const monthData = ensureMonth(hp.year, hp.monthIndex);
  habitKeepAsking(hp.year, hp.monthIndex);
  monthData.categories[categoryKey].push(createHabit(name, categoryKey, hp.year, hp.monthIndex, points, when));
  form.reset();
  saveState();
  renderShell();
  showToast('Miaw-keren! Kebiasaan ditambahkan.');
}

function toggleSlot(input) {
  const categoryKey = input.dataset.category;
  const habitId = input.dataset.habitId;
  const slotIndex = Number(input.dataset.slot);
  const habit = findHabit(categoryKey, habitId);
  if (!habit || !Number.isInteger(slotIndex)) return;

  const scroller = input.closest('.grid-scroller');
  // kotak mingguan & bulanan tanpa tanggal berlaku untuk seluruh kotaknya
  const { year, monthIndex } = habitPeriod();
  const date = Number(input.dataset.date) || (categoryKey === 'daily' ? slotIndex : slotIndex * 7) + 1;
  const spent = habitSetDone(habit, habitAt(categoryKey, habitDateIso(year, monthIndex, date)), input.checked);
  saveState();
  rerenderWithScroll(scroller?.dataset.scrollKey, scroller?.scrollLeft || 0);
  showToast(spent ? habitSpentToast(habit, categoryKey, spent) : input.checked ? 'Miaw-keren! Sudah dicentang.' : 'Centangnya dibatalkan.');
}

function toggleActive(categoryKey, habitId) {
  const habit = findHabit(categoryKey, habitId);
  if (!habit) return;

  habit.active = !habit.active;
  habitEdit = null;
  saveState();
  renderShell();
  showToast(habit.active ? 'Miaw-keren! Kebiasaan aktif.' : 'Kebiasaan dijeda.');
}

function deleteHabit(categoryKey, habitId) {
  const hp = habitPeriod();
  const monthData = ensureMonth(hp.year, hp.monthIndex);
  const habit = monthData.categories[categoryKey].find((item) => item.id === habitId);
  if (!habit) return;

  if (!askConfirm(`Hapus "${habit.name}" dari ${MONTHS[hp.monthIndex]} ${hp.year}?`)) return;

  monthData.categories[categoryKey] = monthData.categories[categoryKey].filter((item) => item.id !== habitId);
  // sengaja dikosongkan, bukan bulan baru yang daftar lamanya belum dipilih (lihat remindPlan di reminders.js)
  if (!getAllHabits(monthData, true).length && monthData.copyAsk !== true) monthData.emptied = true;
  habitEdit = null;
  saveState();
  renderShell();
  showToast('Kebiasaan dihapus.');
}

function resetMonthChecks() {
  const hp = habitPeriod();
  const monthData = ensureMonth(hp.year, hp.monthIndex);
  if (!askConfirm(`Hapus semua centang ${MONTHS[hp.monthIndex]} ${hp.year}? Nama kebiasaan tetap disimpan.`)) return;

  CATEGORY_ORDER.forEach((categoryKey) => {
    monthData.categories[categoryKey].forEach((habit) => {
      habit.slots = habit.slots.map(() => false);
      delete habit.ticks;
      delete habit.dates;
      delete habit.spent;
    });
  });

  saveState();
  renderShell();
  showToast('Semua centang bulan ini dihapus.');
}
