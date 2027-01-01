// Tracker Daily — progress
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';


function progTaskDone(t) { return t.done === true || t.status === 'done' || t.status === 'selesai'; }

// Hari berturut-turut SEMUA kebiasaan harian yang aktif tercentang, menembus batas
// bulan dan tahun. Hari ini yang belum lengkap tidak memutus hitungan.
// Bulan berjalan yang daftarnya belum diisi juga tidak: harinya dilewati sampai pengguna memilih.
function habitStreakNow() {
  const now = new Date();
  const waiting = Boolean(habitLeftBehind(now.getFullYear(), now.getMonth()));
  let streak = 0;
  for (let i = 0; i < 3650; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const month = ((state.years[String(d.getFullYear())] || {}).months || {})[String(d.getMonth())];
    const all = ((month && month.categories && month.categories.daily) || []).filter((h) => h.active !== false);
    if (!all.length) {
      if (waiting && i < now.getDate()) continue;
      break;
    }
    const iso = localIso(d);
    const slot = d.getDate() - 1;
    // kebiasaan yang baru dibuat setelah hari itu tidak ikut dituntut
    const due = all.filter((h) => h.slots[slot] || !h.createdAt || localIso(new Date(Number(h.createdAt))) <= iso);
    if (!due.length) continue;
    if (due.every((h) => h.slots[slot])) streak += 1;
    else if (i > 0) break;
  }
  return streak;
}

// Jumlah kegiatan, tugas proyek, dan rutinitas yang selesai pada tanggal/bulan itu (awalan ISO).
function progDoneCount(prefix) {
  const on = (t) => t && t.id && progTaskDone(t) && String(t.completedAt || t.date || '').startsWith(prefix);
  const daily = loadDailyTasks();
  const log = daily.__dailyLog || {};
  return loadTasks().filter(on).length
    + daily.filter(on).length
    + Object.keys(log).filter((k) => log[k] && k.startsWith(prefix)).length;
}

// Kebiasaan aktif yang selesai pada tanggal itu, semua jenis. Mingguan dan bulanan masuk ke tanggal
// jadwalnya; yang sudah dicentang sebelum jadwalnya tiba masuk ke hari ini.
function progHabitsDoneOn(dt) {
  const iso = localIso(dt);
  const ahead = iso === localIso(new Date());
  const date = dt.getDate();
  return getAllHabits(ensureMonth(dt.getFullYear(), dt.getMonth())).reduce((sum, h) => {
    const at = habitAt(h.categoryKey, iso);
    return sum + habitDates(h, at.cat, at.slot, at.year, at.monthIndex)
      .filter((d) => (d === date || (ahead && d > date)) && habitIsDone(h, { ...at, date: d })).length;
  }, 0);
}

function progHabitStats() {
  const month = ensureMonth(activeYear, activeMonth);
  const habits = getAllHabits(month);
  let done = 0;
  let total = 0;
  let earned = 0;
  let possible = 0;
  const byCat = { daily: { e: 0, p: 0, label: 'Harian' }, weekly: { e: 0, p: 0, label: 'Mingguan' }, specificWeekly: { e: 0, p: 0, label: 'Mingguan khusus' }, monthly: { e: 0, p: 0, label: 'Bulanan' } };
  habits.forEach((h) => {
    const st = calculateHabitProgress(h, h.categoryKey, activeYear, activeMonth);
    done += st.checkedSlots;
    total += st.totalSlots;
    earned += st.earnedPoints;
    possible += st.possiblePoints;
    if (byCat[h.categoryKey]) {
      byCat[h.categoryKey].e += st.earnedPoints;
      byCat[h.categoryKey].p += st.possiblePoints;
    }
  });
  const pct = calculateMonthStats(activeYear, activeMonth).average;
  const streak = habitStreakNow();
  return { pct, done, total, earned, possible, byCat, streak, count: habits.length };
}

function progGoalStats() {
  const goals = loadGoals();
  const byCat = {};
  goals.forEach((g) => { byCat[g.category] = (byCat[g.category] || 0) + 1; });
  // pct/msTotal/msDone dari sumber kebenaran tunggal (goals.js) — bukan hitung ulang.
  const agg = goalProgressAll(goals);
  return {
    count: goals.length,
    active: goals.filter((g) => g.status === 'aktif').length,
    done: goals.filter((g) => g.status === 'selesai').length,
    pct: agg.pct,
    msTotal: agg.total,
    msDone: agg.done,
    byCat,
  };
}

function progTaskStats() {
  const tasks = [...loadTasks(), ...loadDailyTasks().filter((t) => t && t.id)];
  const done = tasks.filter(progTaskDone);
  // Project task done: jumlah task selesai milik semua project (Goals and Habit
  // → submenu Project). Sumber: projTasks() = task yang punya field project.
  let ptTotal = 0;
  let ptDone = 0;
  try {
    loadProjects().forEach((p) => {
      const ts = projTasks(p.name);
      ptTotal += ts.length;
      ptDone += ts.filter(progTaskDone).length;
    });
  } catch { /* modul projects belum tersedia — biarkan 0 */ }
  return {
    total: tasks.length,
    done: done.length,
    pct: tasks.length === 0 ? 0 : Math.round((done.length / tasks.length) * 100),
    ptTotal,
    ptDone,
  };
}

function progDonut(segments, size) {
  const r = size / 2 - 9;
  const c = 2 * Math.PI * r;
  const sum = segments.reduce((a, s) => a + s.value, 0) || 1;
  let off = 0;
  const arcs = segments.filter((s) => s.value > 0).map((s) => {
    const frac = s.value / sum;
    const el = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${s.color}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${Math.max(frac * c - 3, 0.1)} ${c}" stroke-dashoffset="${-off * c}" transform="rotate(-90 ${size / 2} ${size / 2})"></circle>`;
    off += frac;
    return el;
  }).join('');
  return `<svg viewBox="0 0 ${size} ${size}" class="prog-donut" width="${size}" height="${size}">${el0(c, r)}${arcs}</svg>`;
  function el0(cc, rr) { return `<circle cx="${size / 2}" cy="${size / 2}" r="${rr}" fill="none" stroke="color-mix(in srgb, var(--muted) 14%, transparent)" stroke-width="14"></circle>`; }
}

function progRing(pct, size, color, centerLabel) {
  const r = size / 2 - 9;
  const c = 2 * Math.PI * r;
  const dash = Math.max((clamp(pct, 0, 100) / 100) * c - 2, 0.1);
  return `<div class="prog-ring-wrap"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="color-mix(in srgb, var(--muted) 14%, transparent)" stroke-width="14"></circle><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${dash} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"></circle></svg><div class="prog-ring-center"><b>${pct}%</b><span>${escapeHtml(centerLabel)}</span></div></div>`;
}

function progBars(data, color) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return `<div class="prog-bars">${data.map((d) => `<div class="prog-bar-col"><span class="prog-bar-num">${d.value > 0 ? d.value : ''}</span><span class="prog-bar-stick"><i style="height:${Math.round((d.value / max) * 100)}%;background:${color}"></i></span><span class="prog-bar-lbl">${escapeHtml(d.label)}</span></div>`).join('')}</div>`;
}

function renderProgressView(embed = false) {
  const H = progHabitStats();
  const T = progTaskStats();
  const G = progGoalStats();
  // skor yang sama dengan Dashboard; di dalam Dashboard tidak diulang
  const overall = embed ? 0 : dashScore(dashScoreParts(dashCompute()));

  // 7 hari terakhir dan 6 bulan terakhir, selalu dihitung mundur dari hari ini
  const now = new Date();
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    days.push({ label: weekdayName(dt.getDay(), 'short'), value: progHabitsDoneOn(dt) + progDoneCount(localIso(dt)) });
  }
  const months = [];
  for (let i = 5; i >= 0; i -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const habitsDone = calculateMonthStats(dt.getFullYear(), dt.getMonth()).checkedSlots;
    months.push({ label: dt.toLocaleDateString(dateLocale(), { month: 'short' }), value: habitsDone + progDoneCount(localIso(dt).slice(0, 7)) });
  }

  const catSegs = Object.keys(GOAL_CATS).filter((c) => G.byCat[c]).map((c) => ({ color: GOAL_CATS[c], value: G.byCat[c], label: c }));
  const legend = catSegs.map((s) => `<div class="prog-legend-row"><span class="task-dot" style="background:${s.color}"></span><b style="flex:1">${escapeHtml(s.label)}</b><span style="color:var(--muted);font-weight:700">${Math.round((s.value / (catSegs.reduce((a, x) => a + x.value, 0) || 1)) * 100)}%</span><span style="width:26px;text-align:right;font-weight:800">${s.value}</span></div>`).join('');

  const habitCatRows = [
    { lbl: 'Harian', keys: ['daily'], col: 'var(--blue)' },
    { lbl: 'Mingguan', keys: ['weekly', 'specificWeekly'], col: 'var(--orange)' },
    { lbl: 'Bulanan', keys: ['monthly'], col: 'var(--violet)' },
  ].map((row) => {
    // Bug lama: baris 'Mingguan' hanya menjumlahkan kategori 'weekly' — kebiasaan
    // 'specificWeekly' (mingguan khusus) tidak pernah masuk, jadi tampak 0/0 pts
    // walau slot mingguannya sudah tercentang.
    const e = row.keys.reduce((a, k) => a + (H.byCat[k] ? H.byCat[k].e : 0), 0);
    const p = row.keys.reduce((a, k) => a + (H.byCat[k] ? H.byCat[k].p : 0), 0);
    const pct = p === 0 ? 0 : Math.round((e / p) * 100);
    if (!p) return '';
    return `<div class="prog-habit-row"><b>${row.lbl}</b><span class="goal-bar"><i style="width:${pct}%;display:block;height:100%;border-radius:999px;background:${row.col}"></i></span><em>${e}/${p} poin</em></div>`;
  }).join('');

  return `<div class="goals-page">
      ${embed ? '' : `<div class="prog-hero">
        ${progRing(overall, 130, 'var(--green)', 'Skor')}
        <div class="prog-hero-stats">
          <div class="prog-stat"><span class="prog-stat-num">${habitPercent(H.pct)}</span><span class="prog-stat-lbl">Kebiasaan</span></div>
          <div class="prog-stat"><span class="prog-stat-num">${T.pct}%</span><span class="prog-stat-lbl">Kegiatan selesai</span></div>
          <div class="prog-stat"><span class="prog-stat-num">${G.pct}%</span><span class="prog-stat-lbl">Goals</span></div>
        </div>
      </div>`}

      <div class="prog-kpis">
        <div class="prog-kpi"><span>${uiIcon('flame')}</span><b>${H.streak > 0 ? H.streak + ' hari' : '—'}</b><em>Kebiasaan beruntun</em></div>
        <div class="prog-kpi"><span>${uiIcon('pin')}</span><b>${T.ptDone}/${T.ptTotal}</b><em>Tugas proyek selesai</em></div>
        <div class="prog-kpi"><span>${uiIcon('target')}</span><b>${G.msDone}/${G.msTotal}</b><em>Langkah goal</em></div>
        <div class="prog-kpi"><span>${uiIcon('star')}</span><b>${H.earned}</b><em>Poin kebiasaan</em></div>
      </div>

      <section class="panel" style="padding:14px 16px">
        <div class="prog-card-head"><h2>Aktivitas 7 Hari</h2><span class="prog-card-sub">centang kebiasaan + kegiatan selesai</span></div>
        ${progBars(days, 'var(--green)')}
      </section>

      <section class="panel" style="padding:14px 16px">
        <div class="prog-card-head"><h2>Tren 6 Bulan</h2><span class="prog-card-sub">total penyelesaian</span></div>
        ${progBars(months, 'var(--chart-3)')}
      </section>

      <section class="panel" style="padding:14px 16px">
        <div class="prog-card-head"><h2>Goals per Kategori</h2><span class="prog-card-sub">${G.count} goal</span></div>
        <div class="prog-donut-row">
          ${progDonut(catSegs.length ? catSegs : [{ color: 'var(--line)', value: 1 }], 120)}
          <div class="prog-legend">${legend || '<div class="prog-legend-row">Belum ada goal</div>'}</div>
        </div>
        <div class="prog-two">
          <div class="prog-mini"><b>${G.active}</b><span>Aktif</span></div>
          <div class="prog-mini"><b>${G.done}</b><span>Selesai</span></div>
          <div class="prog-mini"><b>${Math.max(G.count - G.active - G.done, 0)}</b><span>Tertunda</span></div>
        </div>
      </section>

      <section class="panel" style="padding:14px 16px">
        <div class="prog-card-head"><h2>Kebiasaan ${MONTHS[activeMonth]}</h2><span class="prog-card-sub">${H.done}/${H.total} centang</span></div>
        ${habitCatRows || '<p class="task-empty">Belum ada kebiasaan bulan ini.</p>'}
      </section>
    </div>`;
}

function handleProgressAction(btn) {
  if (btn.matches('[data-progress-tab]')) { progressTab = btn.dataset.progressTab; renderShell(); return true; }
  return false;
}
