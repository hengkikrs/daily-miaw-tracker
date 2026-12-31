// Tracker Daily — pencarian global (⌘K / Ctrl+K)
// Classic script — urutan load: lihat <script> di public/index.html.
// Overlay mandiri: listener terikat pada elemennya sendiri (dihapus bersama elemen),
// jadi tidak perlu didaftarkan ke dispatcher global.
'use strict';

let gsQuery = '';
let gsOpen = false;

function openGlobalSearch() {
  gsOpen = true;
  gsQuery = '';
  renderGlobalSearch();
}

function closeGlobalSearch() {
  gsOpen = false;
  const w = document.getElementById('gsWrap');
  if (w) w.remove();
}

// Hasil pencarian per kelompok: { label, items: [{ key, icon, title, sub }] }.
function globalSearchResults(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const hit = (...parts) => parts.some((s) => String(s || '').toLowerCase().includes(q));
  const join = (...parts) => parts.filter(Boolean).join(' · ');
  const goals = loadGoals();
  const goalTitle = (id) => (goals.find((g) => g.id === id) || {}).title || '';
  const now = currentTrackingDate();
  return [
    { label: 'Goals', items: goals.filter((g) => hit(g.title, g.description, g.category, ...(g.milestones || []).map((m) => m.text)))
      .map((g) => ({ key: `goal:${g.id}`, icon: uiIcon('target'), title: g.title, sub: join(g.category, `${goalProgress(g).pct}%`) })) },
    { label: 'Proyek', items: loadProjects().filter((p) => hit(p.name, p.description, goalTitle(p.goalId)))
      .map((p) => ({ key: `project:${p.id}`, icon: escapeHtml(p.icon || '📁'), title: p.name, sub: goalTitle(p.goalId) })) },
    { label: 'Tugas proyek', items: loadTasks().filter((t) => hit(t.title, t.project, t.tag))
      .map((t) => ({ key: `ptask:${t.id}`, icon: uiIcon('steps'), title: t.title, sub: join(t.project || 'Tanpa proyek', t.done ? 'Selesai' : '') })) },
    { label: 'Kegiatan harian', items: loadDailyTasks().filter((t) => t && t.id && hit(t.title, t.category))
      .map((t) => ({ key: `daily:${t.id}`, icon: uiIcon('check'), title: t.title, sub: join(taskDateRead(t.date), t.done ? 'Selesai' : '') })) },
    { label: 'Kegiatan berulang', items: loadDailyRoutines().filter((r) => hit(r.title, r.category))
      .map((r) => ({ key: `routine:${r.id}`, icon: uiIcon('restore'), title: r.title, sub: dailyDaysLabel(r.days) })) },
    { label: 'Kebiasaan', items: getAllHabits(ensureMonth(now.year, now.monthIndex), true).filter((h) => hit(h.name))
      .map((h) => ({ key: 'habits', icon: uiIcon('heart'), title: h.name, sub: CATEGORY_CONFIG[h.categoryKey].shortLabel })) },
    { label: 'Jadwal', items: loadJadwalEvents().filter((e) => hit(e.title, e.category))
      .map((e) => ({ key: `jadwal:${e.id}`, icon: uiIcon('calendar'), title: e.title, sub: join(taskDateRead(e.date), e.time) })) },
    { label: 'Catatan', items: loadNotes().filter((n) => hit(n.title, notePlain(n.body), n.category, ...(n.tags || [])))
      .map((n) => ({ key: `note:${n.id}`, icon: uiIcon('note'), title: n.title || 'Tanpa judul', sub: join(n.category, n.archived ? 'Diarsipkan' : '') })) },
    { label: 'Dokumen', items: (Array.isArray(state.documents) ? state.documents : []).filter((d) => hit(d.name, d.category, d.desc, ...(d.tags || [])))
      .map((d) => ({ key: `doc:${d.id}`, icon: uiIcon(d.kind === 'file' ? 'file' : 'link'), title: d.name, sub: d.category || '' })) },
    { label: 'Pengembangan diri', items: sdSearchItems(q) },
  ].filter((g) => g.items.length);
}

function gsResultsHtml() {
  if (!gsQuery.trim()) return '<div class="gs-empty">Ketik apa saja: goal, tugas, kebiasaan, catatan, dokumen, atau nama metode.</div>';
  const groups = globalSearchResults(gsQuery);
  if (!groups.length) return `<div class="gs-empty">Tidak ada hasil untuk “${escapeHtml(gsQuery)}”.</div>`;
  return groups.map((g) => `<div class="gs-group"><div class="gs-group-name">${g.label} <em>${g.items.length}</em></div>${g.items.slice(0, 6).map((it) => `
    <button type="button" class="gs-row" data-gs-open="${escapeHtml(it.key)}"><span class="gs-row-ico">${it.icon}</span><span class="gs-row-main"><b>${escapeHtml(it.title)}</b><small>${escapeHtml(it.sub)}</small></span><span class="gs-row-go">→</span></button>`).join('')}</div>`).join('');
}

// Buka item yang dipilih, bukan hanya halamannya.
function handleGsOpen(el) {
  const key = el.getAttribute('data-gs-open') || '';
  const cut = key.indexOf(':');
  const kind = cut < 0 ? key : key.slice(0, cut);
  const id = cut < 0 ? '' : key.slice(cut + 1);
  closeGlobalSearch();
  resetSubPages();
  if (kind === 'ptask') { openTaskDetail(id); return; }
  if (kind === 'daily') { openDailyDetail(id); return; }
  if (kind === 'routine') { openDailyDetail(`r:${id}`); return; }
  if (kind === 'method' || kind === 'sheet') { sdOpen(kind, id); return; }
  if (kind === 'goal') { goalsPage = 'detail'; goalsDetailId = id; activeView = 'goals'; }
  else if (kind === 'project') { projPage = 'detail'; projDetailId = id; projTab = 'overview'; activeView = 'project'; }
  else if (kind === 'note') { notePage = 'detail'; noteId = id; activeView = 'catatan'; }
  else if (kind === 'habits') { habitNavYear = null; habitNavMonth = null; activeView = 'habits'; }
  else if (kind === 'doc') {
    docResetUi();
    docSearch = ((state.documents || []).find((d) => d.id === id) || {}).name || '';
    activeView = 'dokumen';
  } else if (kind === 'jadwal') {
    const ev = loadJadwalEvents().find((e) => e.id === id);
    if (ev && ev.date) {
      const now = new Date();
      const [y, m] = ev.date.split('-').map(Number);
      jadwalMode = 'kalender';
      jadwalSelIso = ev.date;
      jadwalMonthOffset = (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth());
    }
    activeView = 'jadwal';
  } else activeView = 'dashboard';
  if (NAV_GROUP_OF[activeView]) openNavGroups.add(NAV_GROUP_OF[activeView]);
  saveState();
  renderShell();
}

function renderGlobalSearch() {
  const old = document.getElementById('gsWrap');
  if (old) old.remove();
  const wrap = document.createElement('div');
  wrap.id = 'gsWrap';
  wrap.className = 'gs-wrap';
  wrap.innerHTML = `
    <div class="gs-backdrop" data-gs-close></div>
    <div class="gs-card" role="dialog" aria-modal="true" aria-label="Pencarian global">
      <div class="gs-inputrow">
        <span class="gs-ico" aria-hidden="true">${uiIcon('search')}</span>
        <input id="gsInput" type="search" placeholder="Cari di seluruh tracker…" autocomplete="off" value="${escapeHtml(gsQuery)}" aria-label="Pencarian global" />
        <kbd>Esc</kbd>
      </div>
      <div class="gs-results">${gsResultsHtml()}</div>
    </div>`;
  wrap.addEventListener('click', (event) => {
    if (event.target.closest('[data-gs-close]')) { closeGlobalSearch(); return; }
    const open = event.target.closest('[data-gs-open]');
    if (open) handleGsOpen(open);
  });
  wrap.addEventListener('input', (event) => {
    if (event.target.id === 'gsInput') {
      // hanya daftar hasil yang diganti; kotak ketik tidak dibuat ulang supaya kursor tidak melompat
      gsQuery = event.target.value;
      wrap.querySelector('.gs-results').innerHTML = gsResultsHtml();
    }
  });
  wrap.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeGlobalSearch();
  });
  document.body.appendChild(wrap);
  const inp = document.getElementById('gsInput');
  if (inp) inp.focus();
}

const gsBtn = document.getElementById('globalSearchBtn');
if (gsBtn) gsBtn.addEventListener('click', openGlobalSearch);

// Pintasan keyboard global: Ctrl/Cmd+K membuka pencarian.
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && (event.key === 'k' || event.key === 'K')) {
    event.preventDefault();
    if (gsOpen) closeGlobalSearch();
    else openGlobalSearch();
  }
});
