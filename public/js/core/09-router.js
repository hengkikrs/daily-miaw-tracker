// Tracker Daily — 09-router
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

// Judul halaman per bahasa (lihat 06-lang.js). Peta view -> [kunci judul, kunci subjudul].
const PAGE_META = {
  dashboard: ['page.dashboard', 'page.dashboard-sub'],
  habits: ['page.habits', null],
  account: ['page.account', 'page.account-sub'],
  task: ['page.task', 'page.task-sub'],
  jadwal: ['page.jadwal', 'page.jadwal-sub'],
  progress: ['page.progress', 'page.progress-sub'],
  project: ['page.project', 'page.project-sub'],
  'project-task': ['page.project-task', 'page.project-task-sub'],
  goals: ['page.goals', 'page.goals-sub'],
  metode: ['page.selfdev', 'page.selfdev-sub'],
  catatan: ['page.notes', 'page.notes-sub'],
  dokumen: ['page.docs', 'page.docs-sub'],
  miawai: ['page.ai', 'page.ai-sub'],
  reports: ['page.reports', 'page.reports-sub'],
};

/* ================= Hari berganti selagi halaman terbuka ================= */
// Tab dan aplikasi HP bisa terbuka berhari-hari, jadi "hari ini" tidak boleh hanya dihitung saat dimuat.
let shownIso = ''; // tanggal yang dipakai tampilan terakhir

function dayChanged() {
  return Boolean(shownIso) && shownIso !== taskTodayIso();
}

// Dipanggil sebelum menggambar: pindahkan semua acuan "hari ini" ke tanggal sekarang.
function followToday() {
  if (dayChanged()) {
    const was = habitIsoParts(shownIso);
    const today = habitIsoParts(taskTodayIso());
    runtimeYear = today.year;
    if (activeYear === was.year && activeMonth === was.monthIndex) {
      activeYear = today.year;
      activeMonth = today.monthIndex;
    }
    if (jadwalSelIso === shownIso) jadwalSelIso = taskTodayIso();
    if (taskAddDraft.date === shownIso && !taskAddDraft.title) taskAddDraft.date = taskTodayIso();
  }
  shownIso = taskTodayIso();
}

// Halaman kembali dilihat, atau tengah malam lewat saat masih terbuka.
function refreshDay() {
  if (isLoggedIn() && document.visibilityState !== 'hidden' && dayChanged() && syncCanRender()) renderShell();
}

// Kotak centang yang digambar kemarin akan mengisi tanggal kemarin: gambar ulang dulu, baru dicentang lagi.
function tickIsStale(iso, message = null) {
  if (!dayChanged() || iso !== shownIso) return false;
  renderShell();
  showToast(message ? sdT(message) : 'Hari sudah berganti. Centang sekali lagi untuk hari ini.');
  return true;
}

// Pembungkus: setiap render ulang shell (login, logout, pindah view, menu Akun)
// langsung diterjemahkan saat bahasa EN aktif, tanpa bergantung MutationObserver.
function renderShell() {
  renderShellInner();
  renderTabHelp();
  pomoTick();
  habitClockTick();
  if (typeof APP_LANG !== 'undefined' && APP_LANG === 'en') translateDom();
}

function renderShellInner() {
  followToday();
  renderI18nStatic();
  if (!isLoggedIn() || authRecovery) {
    dom.content.innerHTML = '';
    dom.pageTitle.textContent = t('page.login');
    dom.pageSubtitle.textContent = t('page.login-sub');
    renderAuthPanel();
    renderAuthScreen();
    return;
  }

  document.body.classList.remove('auth-required');
  if (dom.authScreen) dom.authScreen.innerHTML = '';

  renderYearOptions();
  renderMonthList();
  renderAuthPanel();

  document.querySelectorAll('[data-view]').forEach((button) => {
    const on = activeView === button.dataset.view;
    button.classList.toggle('active', on);
    if (on) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
  });
  // halaman yang tidak ada di bar bawah: tandai Menu
  document.getElementById('bottomMenuBtn')?.classList.toggle('active', !document.querySelector(`.bottom-bar [data-view="${activeView}"]`));
  syncNavGroups();

  if (activeView === 'dashboard') {
    dom.pageTitle.textContent = t('page.dashboard');
    dom.pageSubtitle.textContent = t('page.dashboard-sub');
    dom.content.innerHTML = renderDashboard(activeYear);
    return;
  }

  if (activeView === 'habits') {
    const period = habitPeriod();
    ensureYear(period.year);
    dom.pageTitle.textContent = t('page.habits');
    dom.pageSubtitle.textContent = `${MONTHS[period.monthIndex]} ${period.year}`;
    const scrolled = habitScrollKeep();
    dom.content.innerHTML = renderHabitsTab(period.year, period.monthIndex);
    habitScrollRestore(scrolled, period);
    return;
  }

  if (activeView === 'account') {
    dom.pageTitle.textContent = t('page.account');
    dom.pageSubtitle.textContent = t('page.account-sub');
    dom.content.innerHTML = renderAccountTab();
    return;
  }

  if (activeView === 'task') {
    dom.pageTitle.textContent = t('page.task');
    dom.pageSubtitle.textContent = t('page.task-sub');
    if (dailyDetailId) {
      const dd = renderDailyDetail();
      if (dd) { dom.content.innerHTML = dd; return; }
      dailyDetailId = null;
    }
    dom.content.innerHTML = renderDailyTaskView();
    return;
  }

  if (activeView === 'jadwal') {
    dom.pageTitle.textContent = t('page.jadwal');
    dom.pageSubtitle.textContent = t('page.jadwal-sub');
    dom.content.innerHTML = renderJadwalView();
    return;
  }

  if (activeView === 'progress') {
    dom.pageTitle.textContent = t('page.progress');
    dom.pageSubtitle.textContent = t('page.progress-sub');
    dom.content.innerHTML = renderProgressView();
    return;
  }

  if (activeView === 'project') {
    dom.pageTitle.textContent = t('page.project');
    dom.pageSubtitle.textContent = t('page.project-sub');
    dom.content.innerHTML = renderProjectView();
    return;
  }

  if (activeView === 'project-task') {
    dom.pageTitle.textContent = t('page.project-task');
    dom.pageSubtitle.textContent = t('page.project-task-sub');
    if (taskDetailId) {
      const detail = renderTaskDetail();
      if (detail) { dom.content.innerHTML = detail; if (focusTaskId) setTimeout(tickFocusDisplay, 0); return; }
      taskDetailId = null;
    }
    dom.content.innerHTML = renderProjectTaskView();
    return;
  }

  if (activeView === 'goals') {
    dom.pageTitle.textContent = t('page.goals');
    dom.pageSubtitle.textContent = t('page.goals-sub');
    dom.content.innerHTML = renderGoalsView();
    return;
  }

  if (activeView === 'metode') {
    dom.pageTitle.textContent = t('page.selfdev');
    dom.pageSubtitle.textContent = t('page.selfdev-sub');
    dom.content.innerHTML = renderSelfDevView();
    return;
  }

  if (activeView === 'catatan') {
    dom.pageTitle.textContent = t('page.notes');
    dom.pageSubtitle.textContent = t('page.notes-sub');
    dom.content.innerHTML = renderNotesView();
    return;
  }

  if (activeView === 'dokumen') {
    ensureDocStore();
    dom.pageTitle.textContent = t('page.docs');
    dom.pageSubtitle.textContent = t('page.docs-sub');
    dom.content.innerHTML = renderDocsView();
    return;
  }

  if (activeView === 'miawai') {
    dom.pageTitle.textContent = t('page.ai');
    dom.pageSubtitle.textContent = t('page.ai-sub');
    dom.content.innerHTML = renderMiawAIView();
    return;
  }

  if (activeView === 'reports') {
    ensureDocStore();
    dom.pageTitle.textContent = t('page.reports');
    dom.pageSubtitle.textContent = t('page.reports-sub');
    dom.content.innerHTML = renderLaporanView();
    return;
  }

  dom.pageTitle.textContent = `${MONTHS[activeMonth]} ${activeYear}`;
  dom.pageSubtitle.textContent = 'Lembar pelacak bulanan dan analitik';
  dom.content.innerHTML = renderMonth(activeYear, activeMonth);
}

function rerenderWithScroll(scrollKey, scrollLeft) {
  renderShell();
  if (!scrollKey) return;
  requestAnimationFrame(() => {
    const scroller = document.querySelector(`[data-scroll-key="${scrollKey}"]`);
    if (scroller) scroller.scrollLeft = scrollLeft;
  });
}

function openSidebar() {
  dom.sidebar.classList.add('open');
  dom.overlay.classList.add('show');
}

function closeSidebar() {
  dom.sidebar.classList.remove('open');
  dom.overlay.classList.remove('show');
}
