// Tracker Daily — dashboard
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';


/* ============ DASHBOARD BARU (statistik lintas modul: Activity, Goals & Habit, Organization) ============ */
// Progres per-goal: delegasi ke sumber kebenaran tunggal di goals.js (goalProgress).
function goalPctOf(g) { return goalProgress(g).pct; }
function dashSparkline(values, W, H, color) {
  if (!values.length) return '';
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [values.length === 1 ? W / 2 : (i / (values.length - 1)) * (W - 8) + 4, H - 4 - (v / max) * (H - 10)]);
  const path = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${pts[0][0].toFixed(1)},${H - 2} ${path} ${pts[pts.length - 1][0].toFixed(1)},${H - 2}`;
  return `<svg viewBox="0 0 ${W} ${H}" class="dash-spark" aria-hidden="true"><polygon points="${area}" fill="${color}" opacity="0.12"/><path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function dashCompute() {
  const todayIso = taskTodayIso();
  const monthKey = todayIso.slice(0, 7);
  const y = activeYear;
  // ACTIVITY — sumber "hari ini" disamakan dgn halaman Daily Task (kegiatan + rutinitas).
  ensureYear(y);
  const tasks = loadTasks(); // project task (untuk daftar "akan datang")
  const dailyItems = loadDailyTasks().filter((t) => t && t.id);
  const tasksToday = dailyItems.filter((t) => t.date === todayIso);
  const doneToday = tasksToday.filter((t) => t.done).length;
  const monthTasks = dailyItems.filter((t) => (t.date || '').slice(0, 7) === monthKey);
  const doneMonth = monthTasks.filter((t) => t.done).length;
  const schedToday = loadJadwalEvents().filter((e) => e.date === todayIso);
  const todayList = dailyTodayList();
  const today = dailySummaryOf(todayList);
  // Rutinitas aktif dari store (bukan konstanta seed) agar rutinitas kustom ikut terhitung.
  const rt = loadDailyRoutines().filter((r) => dailyRoutineApplies(r, todayIso));
  const rtDone = rt.filter((r) => dailyIsRoutineDone(r, todayIso)).length;
  const activityPct = dailyDaySummary(todayIso).pct;
  // GOALS & HABIT
  const goals = loadGoals();
  // Agregat milestone — sama persis dengan angka di halaman Goals & Progress.
  const avgGoal = goalProgressAll(goals).pct;
  const projects = loadProjects();
  const projActive = projects.filter((p) => p.status === 'active').length;
  const monthStats = calculateMonthStats(y, activeMonth);
  const habitAvg = monthStats.average;
  // ORGANIZATION
  ensureDocStore();
  const notes = loadNotes().filter((n) => !n.archived);
  const docs = docList();
  const notesThis = notes.filter((n) => localIso(new Date(Number(n.updated) || 0)).slice(0, 7) === monthKey).length;
  const docsThis = docs.filter((d) => localIso(new Date(Number(d.createdAt) || 0)).slice(0, 7) === monthKey).length;
  return { todayIso, monthKey, today, todayList, activityTotal: dailyDaySummary(todayIso).total, tasks, tasksToday, doneToday, monthTasks, doneMonth, schedToday, rt, rtDone, activityPct, goals, avgGoal, projects, projActive, monthStats, habitAvg, notes, docs, notesThis, docsThis };
}

// Rata-rata kemajuan (halaman Perkembangan) hanya menghitung bagian yang memang ada isinya,
// jadi orang yang tidak memakai Goals tidak otomatis dapat nilai rendah.
function dashScoreParts(d) {
  return [
    { label: 'Kegiatan hari ini', pct: d.activityPct, has: d.activityTotal > 0 },
    { label: 'Goals', pct: d.avgGoal, has: d.goals.length > 0 },
    { label: 'Kebiasaan', pct: d.habitAvg, has: d.monthStats.started },
  ].filter((p) => p.has);
}

function dashScore(parts) {
  return parts.length ? clamp(Math.round(parts.reduce((s, p) => s + p.pct, 0) / parts.length), 0, 100) : 0;
}

// Langkah awal untuk pengguna baru: hilang sendiri setelah semuanya dicoba.
function dashStartHtml(d) {
  if (state.hideStart) return '';
  const steps = [
    { ok: d.monthStats.totalHabits > 0 || Boolean(habitCopyPrevSource(activeYear, activeMonth)), view: 'habits', title: 'Tulis satu kebiasaan', text: 'Hal kecil yang ingin kamu ulang tiap hari.' },
    { ok: loadDailyTasks().some((t) => t && t.id) || d.rt.length > 0, view: 'task', title: 'Isi kegiatan hari ini', text: 'Apa saja yang perlu selesai hari ini.' },
    { ok: d.goals.length > 0, view: 'goals', title: 'Tetapkan satu goal', text: 'Hasil yang ingin dicapai dalam beberapa bulan.' },
    { ok: loadSelfDev().length > 0, view: 'metode', title: 'Coba satu metode', text: 'Pareto, Pomodoro, 5 Mengapa, dan lainnya.' },
  ];
  const left = steps.filter((s) => !s.ok); // yang sudah selesai tidak perlu ditampilkan lagi
  if (!left.length) return '';
  return `<section class="panel dash-start">
      <div class="rep-card-head"><h2>Mulai dari sini</h2><button type="button" class="small-button" data-dash-hidestart>Sembunyikan</button></div>
      <div class="dash-start-list">
        ${left.map((s) => `<button type="button" class="dash-start-step" data-dash-go="${s.view}">
          <span class="dash-start-mark">${steps.indexOf(s) + 1}</span>
          <span><b>${s.title}</b><small>${s.text}</small></span>
        </button>`).join('')}
      </div>
    </section>`;
}

function dashGoTo(view) {
  resetSubPages();
  activeView = view; state.selectedView = view; saveState(); renderShell(); closeSidebar();
}

function dashCard({ icon, title, pct, tone, stats, cta, view }) {
  return `
    <article class="dash-mod tone-${tone}">
      <header class="dash-mod-head">
        <span class="dash-mod-ico">${icon}</span>
        <h2>${title}</h2>
        ${pct === null ? '' : `<span class="dash-mod-pct">${pct}<small>%</small></span>`}
      </header>
      ${pct === null ? '' : `<div class="dash-mod-bar"><span style="width:${clamp(pct, 0, 100)}%"></span></div>`}
      <div class="dash-mod-stats">${stats}</div>
      <button type="button" class="dash-mod-cta" data-dash-go="${view}">${cta} →</button>
    </article>`;
}

// Angka dan grafik: hanya digambar bila dibuka, supaya halaman tetap ringkas.
function dashMoreHtml(d, year) {
  const focusMonthData = ensureMonth(year, activeMonth);
  const focusDailyRates = calculateDailyRates(focusMonthData, year, activeMonth);
  const yearStats = calculateYearStats(year);
  const bestMonth = yearStats.bestMonth;

  // ===== kartu modul (ringkas) =====
  const activityCard = dashCard({
    icon: art('d-clock'), title: 'Aktivitas', pct: d.activityTotal ? d.activityPct : null, tone: 'activity', view: 'task', cta: 'Buka Kegiatan Harian',
    stats: `
      <div class="dash-stat"><span>Kegiatan hari ini</span><b>${d.doneToday}/${d.tasksToday.length}</b></div>
      <div class="dash-stat"><span>Kegiatan berulang</span><b>${d.rtDone}/${d.rt.length}</b></div>
      <div class="dash-stat"><span>Selesai bulan ini</span><b>${d.doneMonth}/${d.monthTasks.length}</b></div>
      <div class="dash-stat"><span>Agenda hari ini</span><b>${d.schedToday.length}</b></div>`,
  });
  const goalHabit = dashScoreParts(d).filter((p) => p.label !== 'Kegiatan hari ini');
  const goalsCard = dashCard({
    icon: art('d-mountain'), title: 'Goals &amp; Kebiasaan', pct: goalHabit.length ? dashScore(goalHabit) : null, tone: 'goals', view: 'goals', cta: 'Buka Goals',
    stats: `
      <div class="dash-stat"><span>Kemajuan goals</span><b>${d.goals.length ? `${d.avgGoal}%` : '–'}</b></div>
      <div class="dash-stat"><span>Kebiasaan ${MONTHS[activeMonth]}</span><b>${d.monthStats.started ? habitPercent(d.habitAvg) : '–'}</b></div>
      <div class="dash-stat"><span>Goals aktif</span><b>${d.goals.filter((g) => g.status !== 'selesai').length}</b></div>
      <div class="dash-stat"><span>Proyek aktif</span><b>${d.projActive}</b></div>`,
  });
  const orgCard = dashCard({
    icon: art('d-paper'), title: 'Catatan &amp; Dokumen', pct: null, tone: 'org', view: 'catatan', cta: 'Buka Catatan',
    stats: `
      <div class="dash-stat"><span>Catatan aktif</span><b>${d.notes.length}</b></div>
      <div class="dash-stat"><span>Dokumen</span><b>${d.docs.length}</b></div>
      <div class="dash-stat"><span>Catatan bulan ini</span><b>${d.notesThis}</b></div>
      <div class="dash-stat"><span>Dokumen baru</span><b>${d.docsThis}</b></div>`,
  });
  // ===== grafik =====
  const nowDate = new Date();
  const trend = renderTrendChart(yearStats.months, year === nowDate.getFullYear() ? nowDate.getMonth() : 11);

  // habit per kategori bulan fokus
  const catRows = calculateCategoryBreakdown(focusMonthData, year, activeMonth)
    .filter((c) => c.totalHabits > 0)
    .map((c) => `
      <div class="dash-cat">
        <span>${CATEGORY_CONFIG[c.categoryKey].shortLabel}</span>
        <div class="dash-cat-bar"><span style="width:${clamp(c.average, 0, 100)}%"></span></div>
        <b>${habitPercent(c.average)}</b>
      </div>`).join('');

  // Ranking habit bulan berjalan: 5 paling sering & 5 paling jarang dikerjakan.
  const rankRows = (d.monthStats.rows || [])
    .slice()
    .sort((a, b) => b.checkedSlots - a.checkedSlots || b.progress - a.progress);
  const pctOf = (r) => (r.totalSlots ? Math.round((r.checkedSlots / r.totalSlots) * 100) : 0);
  const barOf = (r) => `<i class="dhb-bar"><b style="width:${pctOf(r)}%"></b></i>`;
  const rowHtml = (r) => `<div class="dh-row">${habitArt(r.name, 'dh-art')}<span class="dh-name">${escapeHtml(r.name)}</span><span class="dh-val"><b class="dh-n">${r.checkedSlots}<small>/${r.totalSlots}</small></b>${barOf(r)}</span></div>`;
  let habitRankRows;
  if (!rankRows.length) {
    const prev = habitCopyPrevSource(year, activeMonth);
    habitRankRows = prev
      ? `<p class="task-empty">Bulan ini masih kosong. Kamu punya ${prev.habits.length} kebiasaan di ${MONTHS[prev.monthIndex]} ${prev.year}.</p><button class="secondary-button dash-inline-btn" type="button" data-action="habit-copy-prev">Salin dari ${MONTHS[prev.monthIndex]} ${prev.year}</button>`
      : '<p class="task-empty">Belum ada kebiasaan. Tulis yang pertama di halaman Kebiasaan.</p>';
  } else if (rankRows.length <= 5) {
    habitRankRows = `<div class="dh-list">${rankRows.map((r) => rowHtml(r)).join('')}</div>`;
  } else {
    const top5 = rankRows.slice(0, 5);
    const topIds = new Set(top5.map((r) => r.id));
    const rare5 = rankRows.filter((r) => !topIds.has(r.id)).slice(-5).reverse();
    habitRankRows = `<div class="dh-cols">
      <div><h2 class="dh-h good">Paling sering</h2>${top5.map((r) => rowHtml(r)).join('')}</div>
      <div><h2 class="dh-h faint">Paling jarang</h2>${rare5.map((r) => rowHtml(r)).join('')}</div>
    </div>`;
  }

  return `
      <section class="panel dash-hab-rank">
        <div class="rep-card-head"><h2>Kebiasaan ${MONTHS[activeMonth]}</h2><small>jumlah centang bulan ini</small></div>
        ${habitRankRows}
      </section>

      <div class="dash-mods">
        ${activityCard}
        ${goalsCard}
        ${orgCard}
      </div>

      <div class="dash-two">
        <section class="panel dash-chart-card">
          <div class="rep-card-head"><h2>Tren Kebiasaan ${year}</h2><small>persen tercapai per bulan</small></div>
          ${trend}
        </section>
        <section class="panel dash-chart-card">
          <div class="rep-card-head"><h2>Kebiasaan per Kategori</h2><small>dari target sebulan penuh</small></div>
          <div class="dash-cats">${catRows || '<p class="task-empty">Belum ada kebiasaan aktif.</p>'}</div>
          ${catRows ? `<div class="dash-strip-wrap">${renderDailyPercentStrip(focusDailyRates, year, activeMonth)}</div>` : ''}
        </section>
      </div>

      <section class="panel dash-chart-card">
        <div class="rep-card-head"><h2>Detail Bulan ${MONTHS[activeMonth]}</h2><small>ringkasan kebiasaan</small></div>
        <div class="dash-mini-kpis">
          <div><span>Centang terisi</span><b>${d.monthStats.checkedSlots}/${d.monthStats.totalSlots}</b></div>
          <div><span>Poin didapat</span><b>${d.monthStats.earnedPoints}/${d.monthStats.possiblePoints}</b></div>
          <div><span>Bulan terbaik</span><b>${bestMonth ? bestMonth.monthName.slice(0, 3) : '–'}</b></div>
          <div><span>Metode dicoba</span><b>${new Set(loadSelfDev().map((x) => x.method)).size}</b></div>
        </div>
      </section>

      <section class="panel dash-progress-embed">
        <div class="rep-card-head"><h2>Perkembangan</h2><small>hari beruntun, aktivitas, dan tren</small></div>
        ${renderProgressView(true)}
      </section>`;
}

// Kartu pembuka: satu angka saja, yaitu berapa yang sudah selesai hari ini.
function dashHeroHtml(d, overdue) {
  const { done, total, pct } = d.today;
  const date = new Date().toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
  const left = total - done;
  const title = !total
    ? sdT(['Mulai dari satu hal kecil', 'Start with one small thing'])
    : left
      ? sdT([`${left} lagi untuk hari ini`, `${left} to go today`])
      : sdT(['Semua selesai. Kerja bagus!', 'All done. Great work!']);
  const chips = [
    overdue ? `<button type="button" class="dash-chip" data-sec="activity" data-dash-go="task">${uiIcon('clock')} ${overdue} ${sdT(['terlewat', 'missed'])}</button>` : '',
    d.goals.length ? `<button type="button" class="dash-chip" data-sec="goals" data-dash-go="goals">${uiIcon('target')} ${sdT(['Goals', 'Goals'])} ${d.avgGoal}%</button>` : '',
    d.monthStats.started ? `<button type="button" class="dash-chip" data-sec="goals" data-dash-go="habits">${uiIcon('heart')} ${sdT(['Kebiasaan bulan ini', 'Habits this month'])} ${habitPercent(d.habitAvg)}</button>` : '',
  ].join('');
  return `<section class="dash-hero${total ? '' : ' no-ring'}" data-no-i18n>
        ${art('cat-peek', 'dash-hero-cat')}
        <div class="dash-hero-main">
          <span class="kicker">${escapeHtml(date)}</span>
          <h2>${title}</h2>
          ${chips ? `<div class="dash-hero-chips">${chips}</div>` : ''}
        </div>
        ${total ? `<aside class="dash-hero-ring" role="img" aria-label="${sdT([`${done} dari ${total} selesai hari ini`, `${done} of ${total} done today`])}">
          <div class="dash-ring-wrap">
            <svg viewBox="0 0 120 120" class="dash-ring" aria-hidden="true">
              <circle cx="60" cy="60" r="50" fill="none" stroke="var(--line)" stroke-width="13"/>
              ${pct ? `<circle class="dash-ring-arc" cx="60" cy="60" r="50" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round"
                stroke-dasharray="${(pct / 100 * 314).toFixed(1)} 314"
                transform="rotate(-90 60 60)"/>` : ''}
            </svg>
            <div class="dash-ring-copy">
              <b class="dash-ring-num">${done}<small>/${total}</small></b>
              <span class="dash-ring-sub">${sdT(['selesai', 'done'])}</span>
            </div>
          </div>
        </aside>` : ''}
      </section>`;
}

const DASH_TODAY_MAX = 8;

function renderDashboard(year) {
  const d = dashCompute();
  const overdue = dailyOverdueList().length;
  // yang belum selesai didahulukan, supaya daftar singkat ini berisi hal yang masih perlu dikerjakan
  const agenda = [...d.todayList.filter((it) => !it.done), ...d.todayList.filter((it) => it.done)].slice(0, DASH_TODAY_MAX);
  const upcoming = [...d.tasks.map(dailyProjectItem), ...loadDailyTasks().filter((t) => t && t.id).map(dailyTaskItem)]
    .filter((t) => !t.done && t.date > d.todayIso)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 5);
  const more = Boolean(state.dashMore);

  // goals teratas
  const topGoals = [...d.goals]
    .sort((a, b) => (a.status === 'selesai' ? 1 : 0) - (b.status === 'selesai' ? 1 : 0))
    .slice(0, 4)
    .map((g) => {
      const p = goalPctOf(g);
      return `<div class="dash-goal" data-jadwal-goal="${g.id}" role="button" tabindex="0">
          <span class="dash-goal-name">${escapeHtml(g.title)}</span>
          <div class="dash-cat-bar"><span style="width:${p}%"></span></div>
          <b>${p}%</b>
        </div>`;
    }).join('');

  const goalsPanel = topGoals ? `<section class="panel dash-chart-card">
          <div class="rep-card-head"><h2>Goals Teratas</h2><small>${d.goals.length} goals</small></div>
          <div class="dash-goals">${topGoals}</div>
          <div class="dash-links"><button type="button" class="dash-mod-cta" data-dash-go="goals">Buka Goals →</button></div>
        </section>` : '';
  const upcomingPanel = upcoming.length ? `<section class="panel dash-chart-card">
          <div class="rep-card-head"><h2>Mendatang</h2><small>tugas dan kegiatan</small></div>
          <div class="dash-agenda dash-upcoming">${upcoming.map((t) => `
            <div class="dash-agenda-row" ${t.src === 'proyek' ? 'data-task-open' : 'data-daily-open'}="${t.id}" role="button" tabindex="0">
              <span class="task-prio p-${t.prio}"></span>
              <b>${taskDateRead(t.date)}</b>
              <span class="dash-agenda-title">${escapeHtml(t.title)}</span>
              <small>${escapeHtml(t.sub)}</small>
            </div>`).join('')}</div>
        </section>` : '';

  // akun kosong: panduan mulai lebih dulu; setelah ada isi, daftar hari ini yang di atas
  const todayPanel = `<section class="panel dash-today">
      <div class="rep-card-head"><h2>Hari ini</h2>${d.today.total ? `<small>${d.today.done}/${d.today.total} selesai</small>` : ''}</div>
      ${habitNewMonthHtml()}
      <div class="task-list">${agenda.length ? agenda.map((it) => dailyRowHtml(it)).join('') : '<p class="task-empty">Belum ada kegiatan hari ini.</p>'}</div>
      <div class="dash-links">
        <button type="button" class="dash-mod-cta" data-dash-go="task">${d.todayList.length > agenda.length ? `Lihat semua (${d.todayList.length})` : 'Buka Kegiatan Harian'}</button>
      </div>
    </section>`;

  return `
    <div class="dash-page">
      ${dashHeroHtml(d, overdue)}

      ${d.today.total ? `${todayPanel}${dashStartHtml(d)}` : `${dashStartHtml(d)}${todayPanel}`}

      ${goalsPanel || upcomingPanel ? `<div class="dash-two">${goalsPanel}${upcomingPanel}</div>` : ''}

      <button type="button" class="secondary-button dash-more-btn" data-dash-more aria-expanded="${more}">${more ? 'Sembunyikan angka dan grafik' : 'Lihat angka dan grafik'}</button>
      ${more ? dashMoreHtml(d, year) : ''}
    </div>
  `;
}

function handleDashAction(btn) {
  if (btn.matches('[data-dash-hidestart]')) { state.hideStart = true; saveState(); renderShell(); return true; }
  if (btn.matches('[data-dash-more]')) { state.dashMore = !state.dashMore; saveState(); renderShell(); return true; }
  if (btn.matches('[data-dash-go]')) { dashGoTo(btn.dataset.dashGo); return true; }
  return false;
}
