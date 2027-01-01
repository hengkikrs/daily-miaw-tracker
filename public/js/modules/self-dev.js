// Tracker Daily — self-dev
// Tab Pengembangan Diri: daftar metode, lembar kerja yang tersimpan otomatis,
// dan jembatan ke Kegiatan, Jadwal, Goals, serta Kebiasaan.
// Classic script — urutan load: lihat <script> di public/index.html (sesudah self-dev-data.js).
//
// Satu lembar = { id, method, title, data: {…isian}, tasks: {…}, done, createdAt, updatedAt }.
// Semua tombol memakai data-sd="aksi"; semua isian memakai data-sd-in / data-sd-item.
'use strict';

const SELFDEV_STORE_KEY = 'miaw-tracker.selfdev.v1';
const POMO_STORE_KEY = 'miaw-tracker.pomodoro.v1'; // timer yang sedang berjalan, hanya di perangkat ini
const SD_BOX_DAYS = [0, 1, 2, 4, 7, 14]; // jeda ulang kartu per kotak Leitner (hari)

let sdPage = 'list'; // list | method | sheet
let sdTab = 'methods'; // methods | sheets
let sdMethodId = null;
let sdSheetId = null;
let sdCat = 'all';
let sdQuery = '';
let sdNeed = '';
let sdReview = null; // sesi mengulang kartu: { id, show, count }
let sdBreath = null; // latihan napas yang sedang berjalan
let sdTicker = null; // satu interval untuk timer pomodoro
let sdAudio = null;

/* ---------- bahasa ---------- */
function sdT(pair) {
  return Array.isArray(pair) ? pair[APP_LANG === 'en' ? 1 : 0] || pair[0] : String(pair || '');
}
function sdDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-').map(Number);
  return `${d} ${String(MONTHS[m - 1] || '').slice(0, 3)} ${y}`;
}

/* ---------- penyimpanan ---------- */
function loadSelfDev() {
  const list = readStoreJson(SELFDEV_STORE_KEY, []);
  return Array.isArray(list) ? list.filter((s) => s && s.id && sdMethod(s.method)) : [];
}

function saveSelfDev(list) {
  try {
    localStorage.setItem(scopedKey(SELFDEV_STORE_KEY), JSON.stringify(list));
  } catch {
    showToast(sdT(['Penyimpanan browser penuh, perubahan terakhir belum tersimpan.', 'Browser storage is full, the last change was not saved.']));
  }
  queueRemoteSave();
}

function sdMethod(id) { return SD_METHODS.find((m) => m.id === id) || null; }
function sdCatOf(m) { return SD_CATS.find((c) => c.id === m.cat) || SD_CATS[0]; }
function sdMethodName(id) { const m = sdMethod(id); return m ? sdT(m.name) : ''; }
function sdFind(id) { return loadSelfDev().find((s) => s.id === id) || null; }
function sdRows(s, key) { const v = s && s.data ? s.data[key] : null; return Array.isArray(v) ? v : []; }
function sdText(s, key) { const v = s && s.data ? s.data[key] : ''; return typeof v === 'string' ? v.trim() : ''; }
function sdFields(m) { return m.fields || [['tool']]; }

// Ubah lembar yang sedang dibuka lalu simpan.
function sdEdit(fn) {
  const list = loadSelfDev();
  const s = list.find((x) => x.id === sdSheetId);
  if (!s) return null;
  if (!s.data || typeof s.data !== 'object') s.data = {};
  fn(s);
  s.updatedAt = Date.now();
  saveSelfDev(list);
  return s;
}

function sdCreate(methodId) {
  const m = sdMethod(methodId);
  const list = loadSelfDev();
  const id = m.single ? `sd-${m.id}` : uid('sd');
  const same = list.find((s) => s.id === id);
  if (same) return same;
  const s = { id, method: m.id, title: '', data: {}, done: false, createdAt: Date.now(), updatedAt: Date.now() };
  if (m.id === 'challenge') s.data.start = taskTodayIso();
  if (m.id === 'timeblock') s.data.date = taskTodayIso();
  list.unshift(s);
  saveSelfDev(list);
  return s;
}

function sdHasContent(value) {
  if (typeof value === 'string') return Boolean(value.trim());
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === 'object') return Object.values(value).some(sdHasContent);
  return typeof value === 'number' || value === true;
}

// Lembar yang ditinggalkan tanpa diisi tidak perlu disimpan.
function sdDropIfUntouched() {
  const s = sdSheetId ? sdFind(sdSheetId) : null;
  if (!s || s.title) return;
  const data = { ...(s.data || {}) };
  if (s.method === 'challenge') delete data.start;
  if (s.method === 'timeblock') delete data.date;
  if (sdHasContent(data)) return;
  saveSelfDev(loadSelfDev().filter((x) => x.id !== s.id));
}

function sdReset() {
  if (sdPage === 'sheet') sdDropIfUntouched();
  sdStopBreath();
  sdPage = 'list';
  sdMethodId = null;
  sdSheetId = null;
  sdReview = null;
}

function sdOpen(kind, id) {
  if (sdPage === 'sheet' && sdSheetId !== id) sdDropIfUntouched();
  sdStopBreath();
  sdReview = null;
  activeView = 'metode';
  if (kind === 'sheet' && sdFind(id)) {
    sdSheetId = id;
    sdMethodId = sdFind(id).method;
    sdPage = 'sheet';
  } else if (sdMethod(id)) {
    sdMethodId = id;
    sdSheetId = null;
    sdPage = 'method';
  } else {
    sdPage = 'list';
  }
  saveState();
  renderShell();
  window.scrollTo(0, 0);
}

/* ---------- judul & ringkasan lembar ---------- */
function sdTitle(s) {
  if (s.title) return s.title;
  const m = sdMethod(s.method);
  if (m.single) return sdT(m.name);
  const first = sdFields(m).find((f) => f[0] === 'text' && sdText(s, f[1]));
  return first ? sdText(s, first[1]) : `${sdT(m.name)}, ${sdDate(localIso(new Date(s.createdAt || Date.now())))}`;
}

function sdSummary(s) {
  const m = sdMethod(s.method);
  const names = (rows) => rows.map((r) => r.text).filter(Boolean).join(', ');
  if (m.id === 'pareto') {
    const calc = sdParetoCalc(s);
    return calc.vital.length ? sdT([`Dahulukan: ${names(calc.vital)}`, `Do first: ${names(calc.vital)}`]) : '';
  }
  if (m.id === 'ishikawa') {
    const root = [1, 2, 3, 4, 5, 6].flatMap((i) => sdRows(s, `c${i}`)).filter((r) => r.star);
    return root.length ? sdT([`Penyebab utama: ${names(root)}`, `Main causes: ${names(root)}`]) : '';
  }
  if (m.id === 'fivewhys') return sdRoot(s) ? sdT([`Akar masalah: ${sdRoot(s)}`, `Root cause: ${sdRoot(s)}`]) : '';
  if (m.id === 'decision') {
    const best = sdDecisionRank(s)[0];
    return best ? sdT([`Teratas: ${best.text} (${best.pct}%)`, `Top: ${best.text} (${best.pct}%)`]) : '';
  }
  if (m.id === 'wheel') {
    const low = sdWheelLow(s);
    return low.length ? sdT([`Terendah: ${low.map((x) => `${x.name} ${x.n}`).join(', ')}`, `Lowest: ${low.map((x) => `${x.name} ${x.n}`).join(', ')}`]) : '';
  }
  if (m.id === 'leitner') return sdT([`${sdRows(s, 'cards').length} kartu, ${sdDueCards(s).length} perlu diulang`, `${sdRows(s, 'cards').length} cards, ${sdDueCards(s).length} due`]);
  if (m.id === 'challenge') return sdT([`${sdChallenge(s).count} dari 30 hari`, `${sdChallenge(s).count} of 30 days`]);
  if (m.id === 'timeblock') return sdT([`${sdRows(s, 'rows').length} blok, ${sdDate(sdText(s, 'date'))}`, `${sdRows(s, 'rows').length} blocks, ${sdDate(sdText(s, 'date'))}`]);
  if (m.id === 'pomodoro') { const all = sdPomoTotals(s); return sdT([`${all.n} sesi, ${all.min} menit`, `${all.n} sessions, ${all.min} minutes`]); }
  if (m.id === 'breath') { const n = Object.values(s.data.log || {}).reduce((a, b) => a + (Number(b) || 0), 0); return sdT([`${n} kali latihan`, `${n} sessions`]); }
  const key = m.result || (sdFields(m).find((f) => sdHasContent(s.data[f[1]])) || [])[1];
  return key ? (sdText(s, key) || names(sdRows(s, key))).slice(0, 110) : '';
}

// Isi lembar sebagai teks biasa (untuk ditanyakan ke MiawAI).
function sdPlain(s) {
  const m = sdMethod(s.method);
  const out = [`${sdT(['Metode', 'Method'])}: ${sdT(m.name)}`, `${sdT(['Judul', 'Title'])}: ${sdTitle(s)}`];
  sdFields(m).forEach((f) => {
    if (f[0] === 'tool' || f[0] === 'why') return;
    const rows = sdRows(s, f[1]).map((r) => `- ${r.text}${r.star ? ' *' : ''}${r.done ? ' ✓' : ''}${f[0] === 'meters' ? ` (${r.n || 0}%)` : ''}`);
    const value = rows.length ? `\n${rows.join('\n')}` : sdText(s, f[1]);
    if (value) out.push(`${sdT(f[2])}: ${value}`);
  });
  [1, 2, 3, 4, 5].forEach((i) => { if (m.id === 'fivewhys' && sdText(s, `w${i}`)) out.push(`${sdT(['Kenapa', 'Why'])} ${i}: ${sdText(s, `w${i}`)}`); });
  if (m.id === 'pareto') sdRows(s, 'rows').forEach((r) => out.push(`- ${r.text}: ${r.n || 0}`));
  if (m.id === 'mindmap') sdRows(s, 'branches').forEach((b) => out.push(`- ${b.text}: ${sdRows(s, `k_${b.id}`).map((r) => r.text).join(', ') || '-'}`));
  if (m.id === 'decision') sdDecisionRank(s).forEach((r) => out.push(`- ${r.text}: ${r.pct}%`));
  if (m.id === 'wheel') SD_WHEEL.forEach(([k, name]) => out.push(`- ${sdT(name)}: ${sdWheelValue(s, k) || '-'}/10`));
  if (m.id === 'timeblock') sdRows(s, 'rows').forEach((r) => out.push(`- ${r.t} (${r.d} ${sdT(['menit', 'min'])}): ${r.text}`));
  if (sdSummary(s)) out.push(`${sdT(['Hasil', 'Result'])}: ${sdSummary(s)}`);
  return out.join('\n').slice(0, 3500);
}

// Metode yang cocok dengan kata yang dicari, termasuk kata sehari-hari dari SD_NEEDS.
// Beberapa kata sekaligus: tampilkan yang paling banyak cocok, mis. "mudah marah".
function sdFindMethods(query) {
  const all = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const words = all.length > 1 ? all.filter((w) => w.length > 2) : all;
  if (!words.length) return SD_METHODS;
  const hits = SD_METHODS.map((m) => {
    const needs = SD_NEEDS.filter((n) => n.use.includes(m.id)).map((n) => `${n.name.join(' ')} ${n.words}`);
    const text = [...m.name, ...m.short, ...m.when, ...sdCatOf(m).name, ...needs].join(' ').toLowerCase();
    return { m, n: words.filter((w) => text.includes(w)).length };
  });
  const best = Math.max(...hits.map((h) => h.n));
  return best ? hits.filter((h) => h.n === best).map((h) => h.m) : [];
}

function sdSearchItems(q) {
  const query = String(q || '').trim().toLowerCase();
  return [
    ...loadSelfDev().filter((s) => `${sdTitle(s)} ${sdMethodName(s.method)} ${sdPlain(s)}`.toLowerCase().includes(query))
      .map((s) => ({ key: `sheet:${s.id}`, icon: uiIcon(sdMethod(s.method).icon), title: sdTitle(s), sub: sdMethodName(s.method) })),
    ...(query ? sdFindMethods(query) : [])
      .map((m) => ({ key: `method:${m.id}`, icon: uiIcon(m.icon), title: sdT(m.name), sub: sdT(m.short) })),
  ];
}

/* ================= Tampilan ================= */
function renderSelfDevView() {
  if (sdPage === 'sheet' && sdFind(sdSheetId)) return sdSheetPage(sdFind(sdSheetId));
  if (sdPage === 'method' && sdMethod(sdMethodId)) return sdMethodPage(sdMethod(sdMethodId));
  sdPage = 'list';
  return sdListPage();
}

function sdCardHtml(m, count, first = false) {
  return `<button type="button" class="sd-card sd-${sdCatOf(m).tone}" data-sd="method" data-id="${m.id}">
      <span class="sd-ico">${uiIcon(m.icon)}</span>
      <span class="sd-card-main">${first ? `<em>${sdT(['Coba ini dulu', 'Try this first'])}</em>` : ''}<b>${escapeHtml(sdT(m.name))}</b><span>${escapeHtml(sdT(m.short))}</span>${count ? `<em>${sdT([`${count} lembar`, `${count} sheet${count > 1 ? 's' : ''}`])}</em>` : ''}</span>
    </button>`;
}

function sdSheetRowHtml(s) {
  const m = sdMethod(s.method);
  return `<button type="button" class="sd-sheet-row sd-${sdCatOf(m).tone}" data-sd="open" data-id="${escapeHtml(s.id)}">
      <span class="sd-ico">${uiIcon(m.icon)}</span>
      <span class="sd-card-main"><b>${escapeHtml(sdTitle(s))}</b><span>${escapeHtml([m.single ? '' : sdT(m.name), sdSummary(s)].filter(Boolean).join(' · '))}</span></span>
      <span class="sd-sheet-side">${s.done ? `<i class="sd-tag">${uiIcon('check')} ${sdT(['Selesai', 'Done'])}</i>` : ''}<small>${sdDate(localIso(new Date(s.updatedAt || Date.now())))}</small></span>
    </button>`;
}

function sdListPage() {
  const sheets = loadSelfDev().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const tabs = `<div class="goal-chips sd-tabs">
      <button type="button" class="goal-chip${sdTab === 'methods' ? ' on' : ''}" data-sd="tab" data-id="methods">${sdT(['Semua metode', 'All methods'])}</button>
      <button type="button" class="goal-chip${sdTab === 'sheets' ? ' on' : ''}" data-sd="tab" data-id="sheets">${sdT(['Lembar saya', 'My sheets'])} (${sheets.length})</button>
    </div>`;
  if (sdTab === 'sheets') {
    return `<div class="sd-page" data-no-i18n>${tabs}
      ${sheets.length ? `<div class="sd-sheets">${sheets.map(sdSheetRowHtml).join('')}</div>`
    : `<div class="task-empty"><span>${art('cat-peek')}</span><b>${sdT(['Belum ada lembar', 'No sheets yet'])}</b><p>${sdT(['Pilih satu metode, tekan “Mulai pakai”, dan hasilnya tersimpan di sini.', 'Pick a method, press “Start using it”, and your work is kept here.'])}</p><button type="button" class="primary-button" data-sd="tab" data-id="methods">${sdT(['Lihat metode', 'See methods'])}</button></div>`}
    </div>`;
  }
  const need = SD_NEEDS.find((n) => n.id === sdNeed);
  return `<div class="sd-page" data-no-i18n>${tabs}
      <section class="panel sd-need">
        <h2>${sdT(['Bingung mulai dari mana?', 'Not sure where to start?'])}</h2>
        <p>${sdT(['Pilih yang paling mirip dengan keadaanmu sekarang.', 'Pick what sounds most like you right now.'])}</p>
        <div class="goal-chips">${SD_NEEDS.map((n) => `<button type="button" class="goal-chip${sdNeed === n.id ? ' on' : ''}" data-sd="need" data-id="${n.id}" aria-pressed="${sdNeed === n.id}">${sdT(n.name)}</button>`).join('')}</div>
        ${need ? `<div class="sd-grid sd-need-grid">${need.use.map((id, i) => sdCardHtml(sdMethod(id), 0, i === 0)).join('')}</div>` : ''}
      </section>
      ${sheets.length ? `<section class="sd-block"><h2>${sdT(['Lanjutkan', 'Continue'])}</h2><div class="sd-sheets">${sheets.slice(0, 3).map(sdSheetRowHtml).join('')}</div></section>` : ''}
      <label class="task-search sd-search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input type="search" data-sd-search placeholder="${sdT(['Cari metode, cth. menunda, cemas, belajar…', 'Search methods, e.g. anxious, focus, study…'])}" value="${escapeHtml(sdQuery)}" autocomplete="off" /></label>
      <div class="goal-chips sd-cats">
        <button type="button" class="goal-chip${sdCat === 'all' ? ' on' : ''}" data-sd="cat" data-id="all">${sdT(['Semua', 'All'])} ${SD_METHODS.length}</button>
        ${SD_CATS.map((c) => `<button type="button" class="goal-chip${sdCat === c.id ? ' on' : ''}" data-sd="cat" data-id="${c.id}">${sdT(c.name)} ${SD_METHODS.filter((m) => m.cat === c.id).length}</button>`).join('')}
      </div>
      <div id="sdMethods">${sdMethodsHtml()}</div>
    </div>`;
}

function sdMethodsHtml() {
  const found = sdFindMethods(sdQuery);
  const counts = {};
  loadSelfDev().forEach((s) => { counts[s.method] = (counts[s.method] || 0) + 1; });
  const groups = SD_CATS.filter((c) => sdCat === 'all' || sdCat === c.id)
    .map((c) => ({ c, list: found.filter((m) => m.cat === c.id) }))
    .filter((g) => g.list.length);
  if (!groups.length) return `<div class="task-empty"><span>${art('cat-peek')}</span><b>${sdT(['Metode tidak ditemukan', 'No method found'])}</b><p>${sdT(['Coba kata lain atau pilih “Semua”.', 'Try another word or choose “All”.'])}</p></div>`;
  return groups.map(({ c, list }) => `<section class="sd-block"><h2>${sdT(c.name)}</h2><div class="sd-grid">${list.map((m) => sdCardHtml(m, counts[m.id] || 0)).join('')}</div></section>`).join('');
}

function sdHowHtml(m) {
  return `<h3>${sdT(['Kapan dipakai', 'When to use it'])}</h3><p>${escapeHtml(sdT(m.when))}</p>
    <h3>${sdT(['Langkahnya', 'Steps'])}</h3><ol>${m.steps.map((x) => `<li>${escapeHtml(sdT(x))}</li>`).join('')}</ol>
    <h3>${sdT(['Contoh', 'Example'])}</h3><p class="sd-example">${escapeHtml(sdT(m.example))}</p>`;
}

function sdTopHtml(title, sub, side = '') {
  return `<div class="task-detail-top">
      <button type="button" class="task-back" data-sd="back" aria-label="${sdT(['Kembali', 'Back'])}">←</button>
      <span class="proj-detail-title"><b>${escapeHtml(title)}</b><span>${escapeHtml(sub)}</span></span>${side}
    </div>`;
}

function sdMethodPage(m) {
  const mine = loadSelfDev().filter((s) => s.method === m.id).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const others = SD_METHODS.filter((x) => x.cat === m.cat && x.id !== m.id).slice(0, 4);
  return `<div class="sd-page" data-no-i18n>
      ${sdTopHtml(sdT(m.name), sdT(sdCatOf(m).name))}
      <section class="panel sd-about sd-${sdCatOf(m).tone}">
        <div class="sd-lead"><span class="sd-ico">${uiIcon(m.icon)}</span><p>${escapeHtml(sdT(m.short))}</p></div>
        ${sdHowHtml(m)}
        <button type="button" class="primary-button sd-start" data-sd="start" data-id="${m.id}">${m.single ? sdT([`Buka ${m.name[0]}`, `Open ${m.name[1]}`]) : sdT(['Mulai pakai', 'Start using it'])}</button>
      </section>
      ${mine.length && !m.single ? `<section class="sd-block"><h2>${sdT(['Lembar yang sudah dibuat', 'Your sheets'])}</h2><div class="sd-sheets">${mine.map(sdSheetRowHtml).join('')}</div></section>` : ''}
      <section class="sd-block"><h2>${sdT(['Metode lain yang mirip', 'Similar methods'])}</h2><div class="sd-grid">${others.map((x) => sdCardHtml(x, 0)).join('')}</div></section>
    </div>`;
}

function sdSheetPage(s) {
  const m = sdMethod(s.method);
  return `<div class="sd-page sd-sheet sd-${sdCatOf(m).tone}" data-no-i18n>
      ${sdTopHtml(sdT(m.name), sdT(['Tersimpan otomatis', 'Saved automatically']), m.single ? '' : `<button type="button" class="icon-button proj-menu-btn" data-sd="delete" aria-label="${sdT(['Hapus lembar', 'Delete sheet'])}" title="${sdT(['Hapus lembar', 'Delete sheet'])}">${uiIcon('trash')}</button>`)}
      ${m.single ? '' : `<input class="sd-title" data-sd-title maxlength="80" autocomplete="off" aria-label="${sdT(['Judul lembar', 'Sheet title'])}" placeholder="${sdT(['Judul lembar (boleh dikosongkan)', 'Sheet title (optional)'])}" value="${escapeHtml(s.title || '')}" />`}
      <details class="panel sd-help"><summary>${uiIcon('bulb')} ${sdT(['Cara pakai dan contoh', 'How to use it, with an example'])}</summary>${sdHowHtml(m)}</details>
      <div id="sdBody">${sdBodyHtml(s, m)}</div>
    </div>`;
}

function sdBodyHtml(s, m) {
  const view = m.sentence || m.id === 'fivewhys' ? '<div id="sdView" class="sd-view"></div>' : '';
  const html = `<div class="sd-fields${m.layout ? ` sd-${m.layout}` : ''}">${sdFields(m).map((f) => sdFieldHtml(s, m, f)).join('')}</div>`;
  return `${html}${view ? view.replace('></div>', `>${sdViewHtml(s, m)}</div>`) : ''}${sdApplyHtml(s, m)}`;
}

/* ---------- isian umum ---------- */
function sdFieldHtml(s, m, f) {
  const [type, key, label, ph, o = {}] = f;
  if (type === 'tool') return `<div class="sd-tool sd-wide">${sdToolHtml(s, m)}</div>`;
  if (type === 'why') return sdWhyHtml(s, key);
  if (type === 'list') return sdListHtml(s, m, f);
  if (type === 'meters') return sdMetersHtml(s, f);
  const value = escapeHtml(s.data[key] || '');
  const attrs = `id="sd_${key}" data-sd-in="${key}"`;
  const input = type === 'area'
    ? `<textarea ${attrs} rows="${o.rows || 2}" maxlength="4000" placeholder="${escapeHtml(sdT(ph))}">${value}</textarea>`
    : type === 'date'
      ? `<input ${attrs} type="date" value="${value}" />`
      : `<input ${attrs} type="text" maxlength="160" autocomplete="off" placeholder="${escapeHtml(sdT(ph))}" value="${value}" />`;
  const wide = o.wide || (m.layout && m.layout !== 'cornell');
  return `<div class="sd-field${wide ? ' sd-wide' : ''}"><label for="sd_${key}">${escapeHtml(sdT(label))}</label><div class="sd-field-row">${input}${o.task ? sdTaskBtn((s.tasks || {})[key], key, '') : ''}</div></div>`;
}

// Tombol "jadikan kegiatan", atau tandanya bila sudah ada di Kegiatan Harian.
function sdTaskBtn(taskId, key, id) {
  const t = taskId ? loadDailyTasks().find((x) => x && x.id === taskId) : null;
  if (t) return `<span class="sd-tag" title="${sdT(['Sudah ada di Kegiatan Harian', 'Already in Daily activities'])}">${uiIcon('check')} ${t.done ? sdT(['Selesai', 'Done']) : sdT(['Di Kegiatan', 'In activities'])}</span>`;
  return `<button type="button" class="sd-mini" data-sd="task" data-key="${key}" data-id="${escapeHtml(id)}" title="${sdT(['Masukkan ke Kegiatan Harian hari ini', 'Add to today’s activities'])}">+ ${sdT(['Kegiatan', 'Activity'])}</button>`;
}

function sdAddFormHtml(key, ph, extra = '') {
  return `<form class="sd-add" data-sd-add="${key}" autocomplete="off">
      <input name="text" maxlength="160" placeholder="${escapeHtml(ph)}" aria-label="${escapeHtml(ph)}" />${extra}
      <button type="submit" class="sd-add-btn" aria-label="${sdT(['Tambah', 'Add'])}">+</button>
    </form>`;
}

function sdDelBtn(key, id) {
  return `<button type="button" class="sd-x" data-sd="del" data-key="${key}" data-id="${escapeHtml(id)}" aria-label="${sdT(['Hapus', 'Delete'])}">${uiIcon('close')}</button>`;
}

function sdItemInput(key, it) {
  return `<textarea rows="1" class="sd-item-text" data-sd-item="${key}" data-id="${escapeHtml(it.id)}" maxlength="160" aria-label="${sdT(['Isi', 'Text'])}">${escapeHtml(it.text || '')}</textarea>`;
}

function sdListHtml(s, m, f) {
  const [, key, label, ph, o = {}] = f;
  const items = sdRows(s, key);
  const targets = m.move ? sdFields(m).filter((x) => x[0] === 'list' && x[1] !== key && !(x[4] || {}).wide) : [];
  const rows = items.map((it, i) => `<li class="sd-item${it.done ? ' done' : ''}">
        ${o.check ? `<input type="checkbox" data-sd-check="${key}" data-id="${escapeHtml(it.id)}" ${it.done ? 'checked' : ''} aria-label="${sdT(['Tandai selesai', 'Mark as done'])}" />` : ''}
        ${o.rank ? `<span class="sd-rank">${i + 1}</span>` : ''}
        ${sdItemInput(key, it)}
        <span class="sd-item-tools">
          ${o.star ? `<button type="button" class="sd-star${it.star ? ' on' : ''}" data-sd="star" data-key="${key}" data-id="${escapeHtml(it.id)}" aria-pressed="${Boolean(it.star)}" aria-label="${sdT(['Tandai penting', 'Mark as key'])}" title="${sdT(['Tandai penting', 'Mark as key'])}">${uiIcon('star')}</button>` : ''}
          ${o.date ? `<input type="date" class="sd-item-date" data-sd-idate="${key}" data-id="${escapeHtml(it.id)}" value="${escapeHtml(it.date || '')}" aria-label="${sdT(['Tanggal', 'Date'])}" />` : ''}
          ${o.rank && i ? `<button type="button" class="sd-x" data-sd="up" data-key="${key}" data-id="${escapeHtml(it.id)}" aria-label="${sdT(['Naikkan', 'Move up'])}" title="${sdT(['Naikkan', 'Move up'])}">↑</button>` : ''}
          ${targets.length ? `<select class="sd-move" data-sd-move="${key}" data-id="${escapeHtml(it.id)}" aria-label="${sdT(['Pindahkan ke', 'Move to'])}"><option value="">${sdT(['Pindah…', 'Move…'])}</option>${targets.map((x) => `<option value="${x[1]}">${escapeHtml(sdT(x[2]))}</option>`).join('')}</select>` : ''}
          ${o.task && !it.done ? sdTaskBtn(it.task, key, it.id) : ''}
          ${sdDelBtn(key, it.id)}
        </span></li>`).join('');
  const over = o.limit && items.length > o.limit;
  return `<section class="sd-list${o.wide || (key === 'actions' && m.layout) ? ' sd-wide' : ''} sd-${o.tone || 'plain'}">
      <h3>${escapeHtml(sdT(label))}${o.hint ? `<small>${escapeHtml(sdT(o.hint))}</small>` : ''}</h3>
      ${rows ? `<ul class="sd-items">${rows}</ul>` : ''}
      ${over ? `<p class="sd-note">${sdT([`Sudah lebih dari ${o.limit}. Selesaikan dulu yang ada.`, `More than ${o.limit}. Finish what is here first.`])}</p>` : ''}
      ${o.max && items.length >= o.max ? (o.max > 1 ? `<p class="sd-note">${sdT([`Sudah ${o.max}, cukup untuk hari ini.`, `That is ${o.max}, enough for today.`])}</p>` : '') : sdAddFormHtml(key, sdT(ph))}
    </section>`;
}

function sdMetersHtml(s, f) {
  const [, key, label, ph] = f;
  const items = sdRows(s, key);
  const avg = items.length ? Math.round(items.reduce((a, r) => a + (Number(r.n) || 0), 0) / items.length) : 0;
  return `<section class="sd-list sd-wide sd-mint">
      <h3>${escapeHtml(sdT(label))}<small id="sdAvg">${items.length ? sdT([`Rata-rata ${avg}%`, `Average ${avg}%`]) : sdT(['2 sampai 4 sudah cukup', '2 to 4 is enough'])}</small></h3>
      ${items.length ? `<ul class="sd-items">${items.map((it) => `<li class="sd-item sd-meter">${sdItemInput(key, it)}
        <span class="sd-item-tools"><input type="range" min="0" max="100" step="5" value="${Number(it.n) || 0}" data-sd-num="${key}" data-id="${escapeHtml(it.id)}" aria-label="${sdT(['Kemajuan', 'Progress'])}" /><output>${Number(it.n) || 0}%</output>${sdDelBtn(key, it.id)}</span></li>`).join('')}</ul>` : ''}
      ${sdAddFormHtml(key, sdT(ph))}
    </section>`;
}

/* ---------- 5 Mengapa ---------- */
function sdWhys(s) { return [1, 2, 3, 4, 5].map((i) => sdText(s, `w${i}`)); }
function sdRoot(s) { return sdWhys(s).filter(Boolean).pop() || ''; }
function sdWhyLabel(s, i) {
  const before = i === 1 ? sdText(s, 'problem') : sdText(s, `w${i - 1}`);
  return before ? sdT([`Kenapa “${before}”?`, `Why “${before}”?`]) : sdT([`Kenapa? (${i})`, `Why? (${i})`]);
}
function sdWhyHtml(s, key) {
  const filled = sdWhys(s);
  return `<div class="sd-whys sd-wide">${[1, 2, 3, 4, 5].map((i) => `<div class="sd-field sd-why"${i > 1 && !filled[i - 2] && !filled[i - 1] ? ' hidden' : ''} data-sd-why="${i}">
      <label for="sd_${key}${i}">${escapeHtml(sdWhyLabel(s, i))}</label>
      <div class="sd-field-row"><input id="sd_${key}${i}" data-sd-in="${key}${i}" type="text" maxlength="160" autocomplete="off" placeholder="${sdT(['Karena …', 'Because …'])}" value="${escapeHtml(s.data[`${key}${i}`] || '')}" /></div></div>`).join('')}</div>`;
}

/* ---------- bagian yang digambar ulang saat mengetik ---------- */
function sdViewHtml(s, m) {
  if (m.id === 'fivewhys') {
    return sdRoot(s) ? `<p class="sd-result">${uiIcon('target')} <span><b>${sdT(['Akar masalah sementara:', 'Root cause so far:'])}</b> ${escapeHtml(sdRoot(s))}</span></p>` : '';
  }
  if (m.sentence) {
    const keys = [...sdT(m.sentence).matchAll(/\{(\w+)\}/g)].map((x) => x[1]);
    if (!keys.some((k) => sdText(s, k))) return '';
    const text = escapeHtml(sdT(m.sentence)).replace(/\{(\w+)\}/g, (_, k) => (sdText(s, k) ? `<b>${escapeHtml(sdText(s, k))}</b>` : '<i>…</i>'));
    return `<p class="sd-result">${uiIcon('note')} <span>${text}</span></p>`;
  }
  if (m.tool === 'pareto') return sdParetoView(s);
  if (m.tool === 'ishikawa') return sdFishView(s);
  if (m.tool === 'mindmap') return sdMindView(s);
  if (m.tool === 'decision') return sdDecisionView(s);
  if (m.tool === 'wheel') return sdWheelView(s);
  return '';
}

function sdRefreshView() {
  const s = sdFind(sdSheetId);
  const box = document.getElementById('sdView');
  if (s && box) box.innerHTML = sdViewHtml(s, sdMethod(s.method));
}

// Gambar ulang isi lembar tanpa menggeser halaman; fokus dikembalikan ke isian yang sama.
function sdRefresh(focus) {
  const s = sdFind(sdSheetId);
  const body = document.getElementById('sdBody');
  if (!s || !body) { renderShell(); return; }
  body.innerHTML = sdBodyHtml(s, sdMethod(s.method));
  if (focus) body.querySelector(focus)?.focus();
}

/* ---------- menerapkan hasil ---------- */
function sdApplyHtml(s, m) {
  if (m.single) return '';
  const goal = m.goal ? loadGoals().find((g) => g.id === s.goalId) : null;
  const buttons = [
    m.goal ? (goal
      ? `<button type="button" class="secondary-button" data-sd="goto-goal">${uiIcon('target')} ${sdT(['Buka goal', 'Open the goal'])}</button>`
      : `<button type="button" class="primary-button" data-sd="goal">${uiIcon('target')} ${sdT(['Jadikan goal', 'Turn into a goal'])}</button>`) : '',
    m.habit && !s.habit ? `<label class="sd-habit-time"><span>${sdT(['Jam kebiasaan', 'Habit time'])}</span><input type="time" id="sdHabitTime" /></label>` : '',
    m.habit ? `<button type="button" class="${s.habit ? 'secondary-button' : 'primary-button'}" data-sd="habit">${uiIcon(s.habit ? 'check' : 'heart')} ${s.habit ? sdT(['Sudah jadi kebiasaan', 'Already a habit']) : sdT(['Jadikan kebiasaan harian', 'Turn into a daily habit'])}</button>` : '',
    `<button type="button" class="secondary-button" data-sd="ask">${uiIcon('sparkle')} ${sdT(['Minta saran MiawAI', 'Ask MiawAI'])}</button>`,
    `<button type="button" class="secondary-button" data-sd="done" aria-pressed="${Boolean(s.done)}">${uiIcon(s.done ? 'restore' : 'check')} ${s.done ? sdT(['Buka lagi', 'Reopen']) : sdT(['Tandai selesai', 'Mark as done'])}</button>`,
  ];
  return `<section class="panel sd-apply"><h2>${sdT(['Terapkan hasilnya', 'Put it to work'])}</h2><div class="sd-apply-row">${buttons.join('')}</div></section>`;
}

function sdAddDaily(title, date) {
  const store = loadDailyTasks();
  const id = `dt${Date.now()}${Math.random().toString(36).slice(2, 5)}`;
  store.push({ id, title, icon: '', time: '', priority: 'med', category: 'Umum', date: date || taskTodayIso(), done: false, routine: false, activity: [{ text: 'Kegiatan ditambahkan', at: Date.now() }] });
  saveDailyTasks(store);
  return id;
}

function sdMakeTask(key, itemId) {
  let title = '';
  let when = '';
  sdEdit((s) => {
    if (itemId) {
      const it = sdRows(s, key).find((x) => x.id === itemId);
      if (!it || !it.text) return;
      title = it.text;
      when = it.date || '';
      it.task = sdAddDaily(title, when);
    } else if (sdText(s, key)) {
      title = sdText(s, key);
      s.tasks = { ...(s.tasks || {}), [key]: sdAddDaily(title) };
    }
  });
  if (!title) { showToast(sdT(['Isi dulu, lalu tekan + Kegiatan.', 'Fill it in first, then press + Activity.'])); return; }
  sdRefresh();
  showToast(when && when !== taskTodayIso()
    ? sdT([`Masuk ke Kegiatan Harian tanggal ${sdDate(when)}.`, `Added to activities on ${sdDate(when)}.`])
    : sdT(['Masuk ke Kegiatan Harian hari ini.', 'Added to today’s activities.']));
}

function sdMakeGoal() {
  const s = sdFind(sdSheetId);
  const m = s && sdMethod(s.method);
  if (!m || !m.goal) return;
  const title = sdText(s, m.goal.title);
  const label = (key) => sdT((sdFields(m).find((f) => f[1] === key) || [])[2] || '');
  if (!title) {
    showToast(sdT([`Isi “${label(m.goal.title)}” dulu.`, `Fill in “${label(m.goal.title)}” first.`]));
    document.getElementById(`sd_${m.goal.title}`)?.focus();
    return;
  }
  const deadline = sdText(s, m.goal.deadline) || goalSuggestDeadline('pendek');
  const steps = (m.goal.steps || []).flatMap((key) => sdRows(s, key)).filter((it) => it.text);
  const goal = {
    id: `g${Date.now()}`,
    title,
    description: (m.goal.desc || []).filter((k) => sdText(s, k)).map((k) => `${label(k)} ${sdText(s, k)}`).join('\n'),
    deadline,
    term: goalTermOf({ deadline }),
    project: '',
    category: 'Personal',
    status: 'aktif',
    createdAt: taskTodayIso(),
    milestones: steps.map((it) => ({ id: uid('m'), text: it.text, target: it.date || deadline, done: Boolean(it.done) || Number(it.n) >= 100 })),
  };
  goalSyncStatus(goal);
  const goals = loadGoals();
  goals.push(goal);
  saveGoals(goals);
  sdEdit((x) => { x.goalId = goal.id; });
  sdRefresh();
  showToast(sdT(['Goal dibuat. Pantau di tab Goals.', 'Goal created. Track it in the Goals tab.']));
}

function sdMakeHabit() {
  const s = sdFind(sdSheetId);
  const m = s && sdMethod(s.method);
  if (!m || !m.habit) return;
  const name = sdText(s, m.habit).slice(0, 60);
  if (!name) {
    showToast(sdT(['Tulis kebiasaannya dulu.', 'Write the habit first.']));
    document.getElementById(`sd_${m.habit}`)?.focus();
    return;
  }
  const time = document.getElementById('sdHabitTime')?.value;
  if (!habitTime({ time })) {
    showToast(sdT(['Isi jam kebiasaannya dulu.', 'Set a time for the habit first.']));
    document.getElementById('sdHabitTime')?.focus();
    return;
  }
  const now = currentTrackingDate();
  const daily = ensureMonth(now.year, now.monthIndex).categories.daily;
  if (daily.some((h) => h.name.toLowerCase() === name.toLowerCase())) {
    showToast(sdT(['Kebiasaan itu sudah ada di tab Kebiasaan.', 'That habit is already in the Habits tab.']));
  } else {
    habitKeepAsking(now.year, now.monthIndex);
    daily.push(createHabit(name, 'daily', now.year, now.monthIndex, null, { time }));
    saveState();
    showToast(sdT(['Kebiasaan harian ditambahkan. Centang di tab Kebiasaan.', 'Daily habit added. Tick it in the Habits tab.']));
  }
  sdEdit((x) => { x.habit = name; });
  sdRefresh();
}

function sdAskAi() {
  const s = sdFind(sdSheetId);
  if (!s) return;
  miawFiles = [{ name: `${sdMethodName(s.method)}.txt`, text: sdPlain(s) }];
  miawDraft = sdT(['Nilai lembar metode ini, lalu beri 3 saran langkah berikutnya yang konkret.', 'Review this worksheet, then suggest 3 concrete next steps.']);
  activeView = 'miawai';
  saveState();
  renderShell();
  document.getElementById('miawInput')?.focus();
}

/* ================= Alat khusus ================= */
function sdToolHtml(s, m) {
  const view = `<div id="sdView" class="sd-view">${sdViewHtml(s, m)}</div>`;
  if (m.tool === 'pareto') return `${sdParetoRows(s)}${view}`;
  if (m.tool === 'ishikawa') return view;
  if (m.tool === 'mindmap') return `${view}${sdMindEditor(s, m)}`;
  if (m.tool === 'decision') return `${sdDecisionTable(s)}${view}`;
  if (m.tool === 'wheel') return `${view}${sdWheelSliders(s)}`;
  if (m.tool === 'blocks') return sdBlocksHtml(s);
  if (m.tool === 'cards') return sdCardsHtml(s);
  if (m.tool === 'challenge') return sdChallengeHtml(s);
  if (m.tool === 'week') return sdWeekHtml();
  if (m.tool === 'pomodoro') return sdPomoHtml(s);
  if (m.tool === 'breath') return sdBreathHtml(s);
  return '';
}

/* ---------- Pareto ---------- */
function sdParetoCalc(s) {
  const all = sdRows(s, 'rows').filter((r) => r.text && Number(r.n) > 0).map((r) => ({ text: r.text, n: Number(r.n) })).sort((a, b) => b.n - a.n);
  const rows = all.length > 10
    ? [...all.slice(0, 9), { text: sdT(['Lainnya', 'Other']), n: all.slice(9).reduce((a, r) => a + r.n, 0) }]
    : all;
  const total = rows.reduce((a, r) => a + r.n, 0);
  let sum = 0;
  rows.forEach((r) => {
    r.vital = sum < total * 0.8;
    sum += r.n;
    r.pct = total ? (r.n / total) * 100 : 0;
    r.cum = total ? (sum / total) * 100 : 0;
  });
  return { rows, total, vital: rows.length > 1 ? rows.filter((r) => r.vital) : [] };
}

function sdParetoRows(s) {
  const rows = sdRows(s, 'rows');
  const unit = sdText(s, 'unit') || sdT(['jumlah', 'amount']);
  return `<section class="sd-list sd-aqua">
      <h3>${sdT(['Penyebab dan angkanya', 'Causes and their numbers'])}<small>${sdT(['Urutannya bebas, grafik mengurutkan sendiri', 'Any order, the chart sorts them'])}</small></h3>
      ${rows.length ? `<ul class="sd-items">${rows.map((it) => `<li class="sd-item">${sdItemInput('rows', it)}<span class="sd-item-tools"><input type="number" class="sd-num" min="0" step="any" inputmode="decimal" value="${escapeHtml(it.n ?? '')}" data-sd-num="rows" data-id="${escapeHtml(it.id)}" aria-label="${escapeHtml(unit)}" placeholder="0" />${sdDelBtn('rows', it.id)}</span></li>`).join('')}</ul>` : ''}
      ${sdAddFormHtml('rows', sdT(['Penyebab, cth. Media sosial', 'Cause, e.g. Social media']), `<input name="n" type="number" min="0" step="any" inputmode="decimal" class="sd-num" placeholder="${escapeHtml(unit)}" aria-label="${escapeHtml(unit)}" />`)}
    </section>`;
}

function sdCut(text, max) { return text.length > max ? `${text.slice(0, max - 1).trim()}…` : text; }

function sdParetoView(s) {
  const { rows, total, vital } = sdParetoCalc(s);
  if (rows.length < 2) return `<p class="sd-note">${sdT(['Isi minimal dua penyebab beserta angkanya, grafiknya muncul di sini.', 'Add at least two causes with numbers and the chart appears here.'])}</p>`;
  const unit = sdText(s, 'unit');
  const slot = 84;
  const left = 46;
  const W = Math.max(620, left + 16 + rows.length * slot);
  const step = (W - left - 16) / rows.length;
  const top = 22;
  const H = 230;
  const y = (pct) => top + H - (pct / 100) * H;
  const x = (i) => left + step * i + step / 2;
  const num = (n) => Number(n).toLocaleString(APP_LANG === 'en' ? 'en-US' : 'id-ID', { maximumFractionDigits: 1 });
  const grid = [0, 20, 40, 60, 80, 100].map((p) => `<line class="sdc-grid" x1="${left}" x2="${W - 16}" y1="${y(p)}" y2="${y(p)}"/><text class="sdc-tick" x="${left - 8}" y="${y(p) + 4}" text-anchor="end">${p}%</text>`).join('');
  const bars = rows.map((r, i) => {
    const h = Math.max(2, (r.pct / 100) * H);
    const w = 24;
    const bx = x(i) - w / 2;
    const by = top + H - h;
    const rr = Math.min(4, h);
    return `<path class="sdc-bar${r.vital ? ' on' : ''}" d="M${bx} ${top + H}V${by + rr}q0 ${-rr} ${rr} ${-rr}h${w - rr * 2}q${rr} 0 ${rr} ${rr}V${top + H}z"/>`;
  }).join('');
  const line = `<polyline class="sdc-line" points="${rows.map((r, i) => `${x(i)},${y(r.cum)}`).join(' ')}"/>${rows.map((r, i) => `<circle class="sdc-dot" cx="${x(i)}" cy="${y(r.cum)}" r="4.5"/>`).join('')}`;
  const names = rows.map((r, i) => `<text class="sdc-name" x="${x(i)}" y="${top + H + 18}" text-anchor="middle">${sdWrap(r.text, 13, 2).map((l, k) => `<tspan x="${x(i)}" dy="${k ? 14 : 0}">${escapeHtml(l)}</tspan>`).join('')}</text><text class="sdc-tick" x="${x(i)}" y="${top + H + 48}" text-anchor="middle">${Math.round(r.pct)}%</text>`).join('');
  const hits = rows.map((r, i) => `<rect class="sdc-hit" x="${x(i) - step / 2}" y="${top}" width="${step}" height="${H + 54}"><title>${escapeHtml(`${r.text}: ${num(r.n)}${unit ? ` ${unit}` : ''} (${Math.round(r.pct)}%). ${sdT(['Jumlah berjalan', 'Running total'])} ${Math.round(r.cum)}%`)}</title></rect>`).join('');
  const share = Math.round((vital[vital.length - 1] || rows[0]).cum);
  const list = vital.map((r) => `<b>${escapeHtml(r.text)}</b>`).join(', ');
  const even = vital.length > rows.length / 2;
  return `<figure class="sd-chart">
      <figcaption><b>${escapeHtml(sdText(s, 'problem') || sdT(['Diagram Pareto', 'Pareto chart']))}</b>
        <span class="sdc-legend"><i class="sdc-key on"></i>${sdT(['Didahulukan', 'Do first'])}<i class="sdc-key"></i>${sdT(['Lainnya', 'The rest'])}<i class="sdc-key line"></i>${sdT(['Jumlah berjalan', 'Running total'])}</span></figcaption>
      <div class="sd-scroll" tabindex="0" role="img" aria-label="${escapeHtml(sdT([`Grafik Pareto dari ${rows.length} penyebab`, `Pareto chart of ${rows.length} causes`]))}"><svg viewBox="0 0 ${W} ${top + H + 56}" style="min-width:${left + 16 + rows.length * 72}px">
        ${grid}${bars}<line class="sdc-ref" x1="${left}" x2="${W - 16}" y1="${y(80)}" y2="${y(80)}"/>${line}${names}${hits}</svg></div>
      <p class="sd-result">${uiIcon('target')} <span>${sdT([`${vital.length} dari ${rows.length} penyebab mencakup ${share}% dari ${num(total)}${unit ? ` ${escapeHtml(unit)}` : ''}. Dahulukan ${list}.`, `${vital.length} of ${rows.length} causes cover ${share}% of ${num(total)}${unit ? ` ${escapeHtml(unit)}` : ''}. Start with ${list}.`])}${even ? ` ${sdT(['Penyebabnya cukup merata, jadi mulai dari yang paling mudah diubah.', 'The causes are fairly even, so start with the easiest to change.'])}` : ''}</span></p>
      <details class="sd-table"><summary>${sdT(['Lihat sebagai tabel', 'See as a table'])}</summary><table><thead><tr><th>${sdT(['Penyebab', 'Cause'])}</th><th>${escapeHtml(unit || sdT(['Jumlah', 'Amount']))}</th><th>%</th><th>${sdT(['Berjalan', 'Running'])}</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${escapeHtml(r.text)}</td><td>${num(r.n)}</td><td>${Math.round(r.pct)}%</td><td>${Math.round(r.cum)}%</td></tr>`).join('')}</tbody></table></details>
    </figure>`;
}

/* ---------- Ishikawa ---------- */
function sdWrap(text, width, maxLines) {
  const lines = [''];
  String(text).split(/\s+/).forEach((word) => {
    const cur = lines[lines.length - 1];
    if (!cur) lines[lines.length - 1] = word;
    else if (`${cur} ${word}`.length <= width) lines[lines.length - 1] = `${cur} ${word}`;
    else lines.push(word);
  });
  const out = lines.slice(0, maxLines).map((l) => sdCut(l, width + 2));
  if (lines.length > maxLines) out[maxLines - 1] = `${sdCut(out[maxLines - 1], width - 1)}…`;
  return out;
}

function sdFishView(s) {
  const m = sdMethod('ishikawa');
  const mid = 210;
  const bases = [300, 505, 710];
  const lists = [1, 2, 3, 4, 5, 6].map((i) => ({ name: sdT(m.fields.find((f) => f[1] === `c${i}`)[2]), rows: sdRows(s, `c${i}`).filter((r) => r.text) }));
  const rib = (cat, col, up) => {
    const base = bases[col];
    const tipX = base - 105;
    const tipY = up ? 44 : mid * 2 - 44;
    const shown = cat.rows.slice().sort((a, b) => Number(Boolean(b.star)) - Number(Boolean(a.star))).slice(0, 4);
    const extra = cat.rows.length - shown.length;
    const bones = shown.map((r, i) => {
      const k = (i + 1) / (shown.length + 1);
      const px = tipX + (base - tipX) * k;
      const py = tipY + (mid - tipY) * k;
      return `<g class="sdf-cause${r.star ? ' on' : ''}"><title>${escapeHtml(r.text)}</title><line x1="${px - 158}" y1="${py}" x2="${px}" y2="${py}"/><text x="${px - 156}" y="${py - 5}">${r.star ? '★ ' : ''}${escapeHtml(sdCut(r.text, r.star ? 22 : 25))}</text></g>`;
    }).join('');
    const label = `${cat.name}${extra > 0 ? ` (+${extra})` : ''}`;
    const w = label.length * 7.2 + 22;
    return `<line class="sdf-rib" x1="${tipX}" y1="${tipY}" x2="${base}" y2="${mid}"/>${bones}<rect class="sdf-cat" x="${tipX - w / 2}" y="${up ? tipY - 30 : tipY}" width="${w}" height="30" rx="9"/><text class="sdf-cat-t" x="${tipX}" y="${up ? tipY - 10 : tipY + 20}" text-anchor="middle">${escapeHtml(label)}</text>`;
  };
  const head = sdWrap(sdText(s, 'problem') || sdT(['Tulis masalahnya di atas', 'Write the problem above']), 17, 4);
  const any = lists.some((c) => c.rows.length);
  return `<figure class="sd-chart sd-fish"><div class="sd-scroll" tabindex="0" role="img" aria-label="${escapeHtml(sdT(['Diagram tulang ikan', 'Fishbone diagram']))}"><svg viewBox="0 0 960 ${mid * 2}" style="min-width:820px">
      <path class="sdf-tail" d="M34 ${mid} 6 ${mid - 34}q14 34 0 68z"/>
      <line class="sdf-spine" x1="30" y1="${mid}" x2="752" y2="${mid}"/>
      ${lists.map((c, i) => rib(c, i % 3, i < 3)).join('')}
      <path class="sdf-head" d="M748 ${mid - 66}q150 -14 200 66q-50 80 -200 66q-22 -66 0 -132z"/>
      <circle class="sdf-eye" cx="908" cy="${mid - 16}" r="4.5"/>
      ${head.map((l, i) => `<text class="sdf-head-t" x="824" y="${mid + 5 + (i - (head.length - 1) / 2) * 18}" text-anchor="middle">${escapeHtml(l)}</text>`).join('')}
    </svg></div>${any ? '' : `<p class="sd-note">${sdT(['Isi penyebab di bawah, tulang ikannya terisi sendiri.', 'Add causes below and the fishbone fills in.'])}</p>`}</figure>`;
}

/* ---------- Peta pikiran ---------- */
const SD_MIND_TONES = ['mint', 'peach', 'butter', 'lav', 'aqua', 'rose'];

// Cabang disimpan di data.branches, isi tiap cabang di data['k_' + id cabang].
function sdMindEditor(s, m) {
  const rows = sdRows(s, 'branches');
  const branches = rows.map((b, i) => `<section class="sd-list sd-${SD_MIND_TONES[i % 6]}">
      <div class="sd-item sd-branch">${sdItemInput('branches', b)}<span class="sd-item-tools">${sdDelBtn('branches', b.id)}</span></div>
      ${sdListHtml(s, m, ['list', `k_${b.id}`, ['Isi cabang', 'Ideas'], ['Tambah ide…', 'Add an idea…'], { task: true }])}
    </section>`).join('');
  return `${rows.length ? `<div class="sd-two">${branches}</div>` : ''}
    ${rows.length < 6 ? `<section class="sd-list sd-plain"><h3>${sdT(['Tambah cabang', 'Add a branch'])}<small>${sdT(['3 sampai 6 cabang sudah cukup', '3 to 6 branches is enough'])}</small></h3>${sdAddFormHtml('branches', sdT(['cth. Tempat, Biaya, Bekal', 'e.g. Place, Cost, Packing']))}</section>` : ''}`;
}

// Layar lebar: topik di tengah, cabang ke kiri dan kanan. HP: pohon dari atas ke bawah.
function sdMindView(s) {
  const narrow = window.innerWidth <= 760;
  const list = sdRows(s, 'branches').filter((b) => b.text)
    .map((b, i) => ({ name: sdCut(b.text, narrow ? 28 : 17), tone: SD_MIND_TONES[i % 6], kids: sdRows(s, `k_${b.id}`).filter((r) => r.text) }));
  const head = sdWrap(sdText(s, 'center') || sdT(['Tulis topiknya di atas', 'Write the topic above']), narrow ? 26 : 15, 3);
  const pillW = (text) => text.length * 7.7 + 26;
  const pill = (b, x, y) => `<rect class="sdm-pill" x="${x}" y="${y - 15}" width="${pillW(b.name)}" height="30" rx="11"/><text class="sdm-name" x="${x + pillW(b.name) / 2}" y="${y + 5}" text-anchor="middle">${escapeHtml(b.name)}</text>`;
  const headH = head.length * 19 + 26;
  const headW = Math.max(120, Math.max(...head.map((l) => l.length)) * 8.6 + 34);
  const headBox = (x, y) => `<rect class="sdm-head" x="${x}" y="${y}" width="${headW}" height="${headH}" rx="17"/>${head.map((l, i) => `<text class="sdm-head-t" x="${x + headW / 2}" y="${y + 26 + i * 19}" text-anchor="middle">${escapeHtml(l)}</text>`).join('')}`;
  let body = '';
  let width = 960;
  let height;
  if (narrow) {
    width = 330;
    let y = headH + 32;
    let trunk = 0;
    list.forEach((b) => {
      const kids = b.kids.map((k, i) => {
        const ky = y + 32 + i * 25;
        return `<path class="sdm-line thin" d="M52 ${y + 15}V${ky - 9}q0 5 5 5h7"/><text class="sdm-kid" x="70" y="${ky}">${escapeHtml(sdCut(k.text, 34))}</text>`;
      }).join('');
      trunk = y - 10;
      body += `<g class="sd-${b.tone}"><path class="sdm-line" d="M18 ${y - 10}q0 10 10 10h6"/>${kids}${pill(b, 34, y)}</g>`;
      y += 44 + b.kids.length * 25;
    });
    height = Math.max(headH + 8, y - 18);
    body = `${trunk ? `<path class="sdm-line sdm-trunk" d="M18 ${headH - 2}V${trunk}"/>` : ''}${body}${headBox(4, 4)}`;
  } else {
    const size = (b) => Math.max(1, b.kids.length) * 25 + 20;
    const sides = [list.filter((_, i) => i % 2 === 0), list.filter((_, i) => i % 2)];
    const tall = sides.map((side) => side.reduce((a, b) => a + size(b), 0));
    height = Math.max(headH + 40, ...tall) + 20;
    const mid = height / 2;
    sides.forEach((side, k) => {
      const dir = k ? -1 : 1;
      let y = mid - tall[k] / 2;
      side.forEach((b) => {
        const by = y + size(b) / 2;
        const inner = 480 + dir * 122; // tepi cabang yang menghadap topik
        const outer = inner + dir * pillW(b.name);
        const kids = b.kids.map((it, i) => {
          const ky = by + (i - (b.kids.length - 1) / 2) * 25;
          return `<path class="sdm-line thin" d="M${outer} ${by}C${outer + dir * 14} ${by} ${outer + dir * 8} ${ky} ${outer + dir * 22} ${ky}"/><text class="sdm-kid" x="${outer + dir * 28}" y="${ky + 4}" text-anchor="${k ? 'end' : 'start'}"><title>${escapeHtml(it.text)}</title>${escapeHtml(sdCut(it.text, Math.floor((330 - pillW(b.name)) / 7.2)))}</text>`;
        }).join('');
        body += `<g class="sd-${b.tone}"><path class="sdm-line" d="M480 ${mid}C${480 + dir * 90} ${mid} ${480 + dir * 70} ${by} ${inner} ${by}"/>${kids}${pill(b, k ? outer : inner, by)}</g>`;
        y += size(b);
      });
    });
    body += headBox(480 - headW / 2, mid - headH / 2);
  }
  const label = `${sdT(['Peta pikiran', 'Mind map'])}: ${head.join(' ')}. ${list.map((b) => `${b.name}: ${b.kids.map((k) => k.text).join(', ') || '-'}`).join('. ')}`;
  return `<figure class="sd-chart"><div class="sd-scroll" tabindex="0" role="img" aria-label="${escapeHtml(label)}"><svg viewBox="0 0 ${width} ${height}"${narrow ? '' : ' style="min-width:800px"'}>${body}</svg></div>${list.length ? '' : `<p class="sd-note">${sdT(['Tambah cabang di bawah, gambarnya bertambah sendiri.', 'Add branches below and the picture grows.'])}</p>`}</figure>`;
}

/* ---------- Matriks keputusan ---------- */
function sdDecisionRank(s) {
  const crits = sdRows(s, 'crits').filter((c) => c.text);
  const max = crits.reduce((a, c) => a + (Number(c.w) || 3) * 5, 0);
  return sdRows(s, 'opts').filter((o) => o.text && max).map((o) => {
    const got = crits.reduce((a, c) => a + (Number(c.w) || 3) * (Number((o.s || {})[c.id]) || 0), 0);
    return { id: o.id, text: o.text, full: crits.every((c) => Number((o.s || {})[c.id])), pct: Math.round((got / max) * 100) };
  }).filter((o) => o.pct > 0).sort((a, b) => b.pct - a.pct);
}

function sdSelect(attrs, value, empty, label) {
  return `<select ${attrs} aria-label="${escapeHtml(label)}">${empty ? '<option value="">–</option>' : ''}${[1, 2, 3, 4, 5].map((n) => `<option value="${n}"${Number(value) === n ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
}

function sdDecisionTable(s) {
  const opts = sdRows(s, 'opts');
  const crits = sdRows(s, 'crits');
  const table = opts.length && crits.length ? `<div class="sd-scroll"><table class="sd-matrix"><thead><tr><th>${sdT(['Pilihan', 'Option'])}</th>${crits.map((c) => `<th>${escapeHtml(c.text)}</th>`).join('')}</tr></thead>
      <tbody>${opts.map((o) => `<tr><th>${escapeHtml(o.text)}</th>${crits.map((c) => `<td>${sdSelect(`data-sd-score="${escapeHtml(o.id)}" data-crit="${escapeHtml(c.id)}"`, (o.s || {})[c.id], true, `${o.text}, ${c.text}`)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="sd-note">${sdT(['Nilai 1 = buruk, 5 = sangat baik.', '1 = poor, 5 = excellent.'])}</p>` : '';
  return `<div class="sd-two">
      <section class="sd-list sd-butter"><h3>${sdT(['Pilihan', 'Options'])}</h3>
        ${opts.length ? `<ul class="sd-items">${opts.map((it) => `<li class="sd-item">${sdItemInput('opts', it)}<span class="sd-item-tools">${sdDelBtn('opts', it.id)}</span></li>`).join('')}</ul>` : ''}
        ${sdAddFormHtml('opts', sdT(['cth. Kos dekat kampus', 'e.g. Room near campus']))}</section>
      <section class="sd-list sd-sky"><h3>${sdT(['Pertimbangan', 'Criteria'])}<small>${sdT(['Angka = seberapa penting (1–5)', 'Number = how important (1–5)'])}</small></h3>
        ${crits.length ? `<ul class="sd-items">${crits.map((it) => `<li class="sd-item">${sdItemInput('crits', it)}<span class="sd-item-tools">${sdSelect(`data-sd-weight="${escapeHtml(it.id)}"`, it.w || 3, false, sdT(['Seberapa penting', 'Importance']))}${sdDelBtn('crits', it.id)}</span></li>`).join('')}</ul>` : ''}
        ${sdAddFormHtml('crits', sdT(['cth. Harga', 'e.g. Price']))}</section>
    </div>${table}`;
}

function sdDecisionView(s) {
  const rank = sdDecisionRank(s);
  if (!rank.length) return `<p class="sd-note">${sdT(['Isi pilihan dan pertimbangan, lalu beri nilai. Urutannya muncul di sini.', 'Add options and criteria, then score them. The ranking appears here.'])}</p>`;
  const tie = rank[1] && rank[0].pct === rank[1].pct;
  return `<div class="sd-bars">${rank.map((r, i) => `<div class="sd-bar-row"><span>${escapeHtml(r.text)}${r.full ? '' : ` <small>${sdT(['(belum lengkap)', '(incomplete)'])}</small>`}</span><i><u class="${i === 0 ? 'on' : ''}" style="width:${r.pct}%"></u></i><b>${r.pct}%</b></div>`).join('')}</div>
    <p class="sd-result">${uiIcon('target')} <span>${tie ? sdT(['Nilai teratas sama kuat. Tambahkan satu pertimbangan lagi.', 'The top scores are tied. Add one more criterion.']) : sdT([`Nilai tertinggi: <b>${escapeHtml(rank[0].text)}</b>.`, `Highest score: <b>${escapeHtml(rank[0].text)}</b>.`])}</span></p>`;
}

/* ---------- Roda kehidupan ---------- */
function sdWheelValue(s, key) { return Number((s.data.scores || {})[key]) || 0; }
function sdWheelLow(s) {
  const all = SD_WHEEL.map(([k, name]) => ({ k, name: sdT(name), n: sdWheelValue(s, k) })).filter((x) => x.n);
  return all.length < 2 ? [] : all.sort((a, b) => a.n - b.n).slice(0, 2);
}
function sdWheelBefore(s) {
  return loadSelfDev().filter((x) => x.method === 'wheel' && x.id !== s.id && (x.createdAt || 0) < (s.createdAt || 0)).sort((a, b) => b.createdAt - a.createdAt)[0] || null;
}

function sdWheelSliders(s) {
  const before = sdWheelBefore(s);
  return `<div class="sd-sliders">${SD_WHEEL.map(([k, name]) => {
    const n = sdWheelValue(s, k);
    const old = before ? sdWheelValue(before, k) : 0;
    return `<label class="sd-slider"><span>${sdT(name)}${old ? ` <small>${sdT([`sebelumnya ${old}`, `was ${old}`])}</small>` : ''}</span><input type="range" min="1" max="10" step="1" value="${n || 5}" data-sd-wheel="${k}" /><output>${n || '–'}</output></label>`;
  }).join('')}</div>`;
}

function sdWheelView(s) {
  const low = sdWheelLow(s).map((x) => x.k);
  const cx = 230;
  const cy = 178;
  const R = 128;
  const at = (deg, r) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)].map((v) => v.toFixed(1)).join(' ');
  const wedges = SD_WHEEL.map(([k, name], i) => {
    const n = sdWheelValue(s, k);
    const a = i * 45;
    const mid = a + 22.5;
    const [lx, ly] = at(mid, R + 14).split(' ');
    const anchor = Math.abs(Math.sin((mid * Math.PI) / 180)) < 0.3 ? 'middle' : mid < 180 ? 'start' : 'end';
    const r = (R * n) / 10;
    return `${n ? `<path class="sdw-wedge${low.includes(k) ? ' on' : ''}" d="M${cx} ${cy}L${at(a, r)}A${r} ${r} 0 0 1 ${at(a + 45, r)}Z"><title>${escapeHtml(`${sdT(name)}: ${n}/10`)}</title></path>` : ''}<text class="sdw-name" x="${lx}" y="${Number(ly) + 4}" text-anchor="${anchor}">${escapeHtml(sdT(name))}${n ? ` ${n}` : ''}</text>`;
  }).join('');
  const lowText = sdWheelLow(s);
  return `<figure class="sd-chart sd-wheel"><svg viewBox="-34 0 528 352" role="img" aria-label="${escapeHtml(sdT(['Roda kehidupan', 'Wheel of life']))}">
      ${[0.2, 0.4, 0.6, 0.8, 1].map((k) => `<circle class="sdc-grid" cx="${cx}" cy="${cy}" r="${R * k}"/>`).join('')}${wedges}</svg>
      ${lowText.length ? `<p class="sd-result">${uiIcon('target')} <span>${sdT([`Paling butuh perhatian: <b>${lowText.map((x) => x.name).join('</b> dan <b>')}</b>. Pilih satu saja untuk bulan ini.`, `Needs the most care: <b>${lowText.map((x) => x.name).join('</b> and <b>')}</b>. Pick just one for this month.`])}</span></p>` : `<p class="sd-note">${sdT(['Geser nilai di bawah, rodanya terisi sendiri.', 'Move the sliders below and the wheel fills in.'])}</p>`}
    </figure>`;
}

/* ---------- Time blocking ---------- */
function sdMinutes(t) { const [h, m] = String(t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); }
function sdClock(min) { const x = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; }

function sdBlocksHtml(s) {
  const rows = sdRows(s, 'rows').slice().sort((a, b) => sdMinutes(a.t) - sdMinutes(b.t));
  const last = rows[rows.length - 1];
  const next = last ? sdClock(sdMinutes(last.t) + (Number(last.d) || 30) + 15) : '08:00';
  const total = rows.reduce((a, r) => a + (Number(r.d) || 0), 0);
  const events = loadJadwalEvents();
  const synced = rows.length && rows.every((r) => events.some((e) => e.id === r.event && e.title === r.text && e.time === r.t && e.date === sdText(s, 'date')));
  return `<div class="sd-field"><label for="sd_date">${sdT(['Untuk tanggal', 'For date'])}</label><div class="sd-field-row"><input id="sd_date" type="date" data-sd-in="date" value="${escapeHtml(sdText(s, 'date'))}" /></div></div>
    <section class="sd-list sd-peach"><h3>${sdT(['Blok waktu', 'Time blocks'])}<small>${rows.length ? sdT([`${Math.floor(total / 60)} jam ${total % 60} menit terisi`, `${Math.floor(total / 60)}h ${total % 60}m planned`]) : sdT(['Jam mulai, lama (menit), lalu isinya', 'Start time, length (minutes), then what'])}</small></h3>
      ${rows.length ? `<ul class="sd-items">${rows.map((r, i) => {
    const clash = i && sdMinutes(rows[i - 1].t) + (Number(rows[i - 1].d) || 0) > sdMinutes(r.t);
    return `<li class="sd-item sd-block-row"><input type="time" value="${escapeHtml(r.t || '')}" data-sd-cell="t" data-id="${escapeHtml(r.id)}" aria-label="${sdT(['Jam mulai', 'Start time'])}" /><input type="number" class="sd-num" min="5" max="720" step="5" value="${Number(r.d) || 30}" data-sd-cell="d" data-id="${escapeHtml(r.id)}" aria-label="${sdT(['Lama (menit)', 'Length (minutes)'])}" />${sdItemInput('rows', r)}<span class="sd-item-tools"><small>${sdT(['selesai', 'ends'])} ${sdClock(sdMinutes(r.t) + (Number(r.d) || 0))}</small>${sdDelBtn('rows', r.id)}</span>${clash ? `<p class="sd-note sd-warn">${sdT(['Bertabrakan dengan blok sebelumnya.', 'Overlaps the previous block.'])}</p>` : ''}</li>`;
  }).join('')}</ul>` : ''}
      <form class="sd-add sd-add-block" data-sd-add="rows" autocomplete="off"><input name="t" type="time" value="${next}" aria-label="${sdT(['Jam mulai', 'Start time'])}" /><input name="d" type="number" class="sd-num" min="5" max="720" step="5" value="60" aria-label="${sdT(['Lama (menit)', 'Length (minutes)'])}" /><input name="text" maxlength="160" placeholder="${sdT(['cth. Menulis laporan', 'e.g. Write the report'])}" aria-label="${sdT(['Isi blok', 'What to do'])}" /><button type="submit" class="sd-add-btn" aria-label="${sdT(['Tambah', 'Add'])}">+</button></form>
    </section>
    ${rows.length ? `<button type="button" class="${synced ? 'secondary-button' : 'primary-button'}" data-sd="to-jadwal"${synced ? ' disabled' : ''}>${uiIcon(synced ? 'check' : 'calendar')} ${synced ? sdT(['Sudah ada di Jadwal', 'Already in the Schedule']) : sdT(['Masukkan ke Jadwal', 'Add to Schedule'])}</button>` : ''}`;
}

function sdBlocksToJadwal() {
  const s = sdFind(sdSheetId);
  const date = sdText(s, 'date') || taskTodayIso();
  const events = loadJadwalEvents();
  const ids = {};
  sdRows(s, 'rows').filter((r) => r.text).forEach((r) => {
    const old = events.find((e) => e.id === r.event);
    if (old) { Object.assign(old, { title: r.text, date, time: r.t || '' }); ids[r.id] = old.id; return; }
    const id = uid('j');
    events.push({ id, title: r.text, date, time: r.t || '', category: 'Pribadi', kind: 'task' });
    ids[r.id] = id;
  });
  saveJadwalEvents(events);
  sdEdit((x) => { x.data.date = date; sdRows(x, 'rows').forEach((r) => { if (ids[r.id]) r.event = ids[r.id]; }); });
  sdRefresh();
  showToast(sdT([`Masuk ke Jadwal tanggal ${sdDate(date)}.`, `Added to the Schedule on ${sdDate(date)}.`]));
}

/* ---------- Kartu ulang (Leitner) ---------- */
function sdDueCards(s) {
  const today = taskTodayIso();
  return sdRows(s, 'cards').filter((c) => !c.due || c.due <= today).sort((a, b) => (a.last || 0) - (b.last || 0));
}

function sdCardsHtml(s) {
  const cards = sdRows(s, 'cards');
  const due = sdDueCards(s);
  if (sdReview) {
    const c = due.find((x) => x.id === sdReview.id) || due[0];
    if (!c) {
      const count = sdReview.count;
      sdReview = null;
      return `<div class="sd-flash sd-flash-end">${art('cat-wave')}<b>${sdT(['Selesai untuk hari ini', 'Done for today'])}</b><p>${sdT([`${count} kartu diulang. Yang ingat akan muncul lagi beberapa hari ke depan.`, `${count} cards reviewed. The ones you knew come back in a few days.`])}</p><button type="button" class="secondary-button" data-sd="review-end">${sdT(['Kembali ke daftar kartu', 'Back to the cards'])}</button></div>`;
    }
    sdReview.id = c.id;
    return `<div class="sd-flash"><small>${sdT([`Sisa ${due.length} kartu`, `${due.length} cards left`])}</small><b>${escapeHtml(c.q)}</b>
        ${sdReview.show ? `<p>${escapeHtml(c.a)}</p><div class="sd-flash-row"><button type="button" class="secondary-button" data-sd="card-no">${sdT(['Lupa', 'Forgot'])}</button><button type="button" class="primary-button" data-sd="card-yes">${sdT(['Ingat', 'Knew it'])}</button></div>`
    : `<button type="button" class="primary-button" data-sd="card-show">${sdT(['Lihat jawaban', 'Show the answer'])}</button>`}
        <button type="button" class="sd-link" data-sd="review-end">${sdT(['Berhenti dulu', 'Stop for now'])}</button></div>`;
  }
  const boxes = [1, 2, 3, 4, 5].map((b) => cards.filter((c) => (c.box || 1) === b).length);
  return `${cards.length ? `<div class="sd-boxes">${boxes.map((n, i) => `<div><b>${n}</b><span>${sdT([['Baru', '2 hari', '4 hari', '7 hari', '14 hari'], ['New', '2 days', '4 days', '7 days', '14 days']])[i]}</span></div>`).join('')}</div>
      <button type="button" class="primary-button" data-sd="review"${due.length ? '' : ' disabled'}>${due.length ? sdT([`Ulangi ${due.length} kartu`, `Review ${due.length} cards`]) : sdT([`Kartu berikutnya ${sdDate(cards.map((c) => c.due).sort()[0])}`, `Next card on ${sdDate(cards.map((c) => c.due).sort()[0])}`])}</button>` : ''}
    <section class="sd-list sd-sky"><h3>${sdT(['Kartu', 'Cards'])}<small>${sdT(['Depan = pertanyaan, belakang = jawaban', 'Front = question, back = answer'])}</small></h3>
      ${cards.length ? `<ul class="sd-items">${cards.map((c) => `<li class="sd-item sd-qa"><textarea rows="1" class="sd-item-text" data-sd-cell="q" data-list="cards" data-id="${escapeHtml(c.id)}" maxlength="300" aria-label="${sdT(['Pertanyaan', 'Question'])}">${escapeHtml(c.q)}</textarea><textarea rows="1" class="sd-item-text" data-sd-cell="a" data-list="cards" data-id="${escapeHtml(c.id)}" maxlength="500" aria-label="${sdT(['Jawaban', 'Answer'])}">${escapeHtml(c.a)}</textarea><span class="sd-item-tools">${sdDelBtn('cards', c.id)}</span></li>`).join('')}</ul>` : ''}
      <form class="sd-add sd-add-card" data-sd-add="cards" autocomplete="off"><input name="text" maxlength="300" placeholder="${sdT(['Depan, cth. Ibu kota Jepang?', 'Front, e.g. Capital of Japan?'])}" aria-label="${sdT(['Pertanyaan', 'Question'])}" /><input name="a" maxlength="500" placeholder="${sdT(['Belakang, cth. Tokyo', 'Back, e.g. Tokyo'])}" aria-label="${sdT(['Jawaban', 'Answer'])}" /><button type="submit" class="sd-add-btn" aria-label="${sdT(['Tambah', 'Add'])}">+</button></form>
    </section>`;
}

function sdAnswerCard(knew) {
  if (!sdReview) return;
  sdEdit((s) => {
    const c = sdRows(s, 'cards').find((x) => x.id === sdReview.id);
    if (!c) return;
    c.box = knew ? Math.min(5, (c.box || 1) + 1) : 1;
    c.due = knew ? taskDateOffset(SD_BOX_DAYS[c.box]) : taskTodayIso(); // yang lupa muncul lagi hari ini
    c.last = Date.now();
  });
  if (knew) sdReview.count += 1;
  sdReview.show = false;
  sdReview.id = null;
  sdRefresh('.sd-flash button');
}

/* ---------- Tantangan 30 hari ---------- */
function sdChallenge(s) {
  const start = sdText(s, 'start') || taskTodayIso();
  const [y, m, d] = start.split('-').map(Number);
  const today = taskTodayIso();
  const days = Array.from({ length: 30 }, (_, i) => {
    const iso = localIso(new Date(y, m - 1, d + i));
    return { n: i + 1, iso, on: Boolean((s.data.days || {})[iso]), later: iso > today, today: iso === today };
  });
  let streak = 0;
  days.filter((x) => !x.later).reverse().some((x, i) => { if (x.on) { streak += 1; return false; } return !(x.today && i === 0); });
  return { days, streak, count: days.filter((x) => x.on).length };
}

function sdChallengeHtml(s) {
  const c = sdChallenge(s);
  return `<div class="sd-stats"><div><b>${c.count}/30</b><span>${sdT(['hari berhasil', 'days done'])}</span></div><div><b>${c.streak}</b><span>${sdT(['hari berturut-turut', 'days in a row'])}</span></div></div>
    <div class="sd-days">${c.days.map((x) => `<button type="button" class="sd-day${x.on ? ' on' : ''}${x.today ? ' now' : ''}" data-sd="day" data-id="${x.iso}" aria-pressed="${x.on}"${x.later ? ' disabled' : ''} title="${sdDate(x.iso)}" aria-label="${sdT(['Hari', 'Day'])} ${x.n}, ${sdDate(x.iso)}">${x.on ? uiIcon('check') : x.n}</button>`).join('')}</div>
    ${c.count === 30 ? `<p class="sd-result">${uiIcon('star')} <span>${sdT(['30 hari penuh. Sekarang jadikan kebiasaan tetap.', 'A full 30 days. Now make it a lasting habit.'])}</span></p>` : ''}`;
}

/* ---------- Refleksi mingguan: angka 7 hari terakhir ---------- */
function sdWeekHtml() {
  let total = 0;
  let done = 0;
  for (let i = 0; i < 7; i += 1) { const d = dailyDaySummary(taskDateOffset(-i)); total += d.total; done += d.done; }
  const pomo = sdFind('sd-pomodoro');
  const since = taskDateOffset(-6);
  const focus = pomo ? Object.entries(pomo.data.log || {}).filter(([iso]) => iso >= since).reduce((a, [, x]) => a + (Number(x.min) || 0), 0) : 0;
  const steps = loadGoals().flatMap((g) => g.milestones || []).filter((x) => x.done).length;
  return `<div class="sd-stats"><div><b>${done}/${total}</b><span>${sdT(['kegiatan selesai, 7 hari', 'activities done, 7 days'])}</span></div><div><b>${focus}</b><span>${sdT(['menit fokus Pomodoro', 'Pomodoro focus minutes'])}</span></div><div><b>${steps}</b><span>${sdT(['langkah goal selesai', 'goal steps done'])}</span></div></div>`;
}

/* ================= Pomodoro ================= */
const POMO_LEN = { focus: 25, short: 5, long: 15 };
const POMO_NAME = { focus: ['Fokus', 'Focus'], short: ['Istirahat', 'Break'], long: ['Istirahat panjang', 'Long break'] };

function pomoLoad() {
  const p = readStoreJson(POMO_STORE_KEY, null);
  return p && POMO_LEN[p.phase] ? p : { phase: 'focus', endAt: 0, left: 0, round: 0, label: '' };
}
function pomoSave(p) {
  try { localStorage.setItem(scopedKey(POMO_STORE_KEY), JSON.stringify(p)); } catch { /* timer tetap jalan di halaman ini */ }
}
function pomoLength(phase) {
  const s = sdFind('sd-pomodoro');
  const n = Number(s && s.data[phase]);
  return (n >= 1 && n <= 180 ? n : POMO_LEN[phase]) * 60000;
}
function pomoLeft(p) { return p.endAt ? Math.max(0, p.endAt - Date.now()) : p.left || pomoLength(p.phase); }
function pomoClock(ms) { const sec = Math.ceil(ms / 1000); return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; }
function sdPomoTotals(s) {
  return Object.values((s.data && s.data.log) || {}).reduce((a, x) => ({ n: a.n + (Number(x.n) || 0), min: a.min + (Number(x.min) || 0) }), { n: 0, min: 0 });
}

function sdBeep() {
  try {
    if (!sdAudio) return;
    [0, 0.28, 0.56].forEach((at, i) => {
      const osc = sdAudio.createOscillator();
      const gain = sdAudio.createGain();
      osc.frequency.value = [660, 784, 988][i];
      gain.gain.setValueAtTime(0.0001, sdAudio.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(0.18, sdAudio.currentTime + at + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, sdAudio.currentTime + at + 0.24);
      osc.connect(gain).connect(sdAudio.destination);
      osc.start(sdAudio.currentTime + at);
      osc.stop(sdAudio.currentTime + at + 0.25);
    });
  } catch { /* perangkat tanpa suara */ }
}

// Browser hanya mengizinkan suara setelah ada klik, jadi disiapkan saat tombol Mulai ditekan.
function sdPrepareSound() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!sdAudio && Ctx) sdAudio = new Ctx();
  if (sdAudio && sdAudio.state === 'suspended') sdAudio.resume();
}

function pomoFinish(p, count) {
  const wasFocus = p.phase === 'focus';
  if (wasFocus && count) {
    const list = loadSelfDev();
    let s = list.find((x) => x.id === 'sd-pomodoro');
    if (!s) { s = { id: 'sd-pomodoro', method: 'pomodoro', title: '', data: {}, done: false, createdAt: Date.now() }; list.unshift(s); }
    const iso = localIso(new Date(p.endAt || Date.now()));
    const log = { ...(s.data.log || {}) };
    const day = log[iso] || { n: 0, min: 0 };
    log[iso] = { n: day.n + 1, min: day.min + Math.round(pomoLength('focus') / 60000) };
    s.data = { ...s.data, log };
    s.updatedAt = Date.now();
    saveSelfDev(list);
  }
  const round = wasFocus ? p.round + 1 : p.round;
  const phase = wasFocus ? (round % 4 === 0 ? 'long' : 'short') : 'focus';
  const next = { phase, endAt: 0, left: 0, round: phase === 'focus' && p.phase === 'long' ? 0 : round, label: p.label || '' };
  pomoSave(next);
  if (count) {
    sdBeep();
    showToast(wasFocus
      ? sdT([`Sesi fokus selesai. Istirahat ${Math.round(pomoLength(phase) / 60000)} menit.`, `Focus session done. Rest for ${Math.round(pomoLength(phase) / 60000)} minutes.`])
      : sdT(['Istirahat selesai. Siap fokus lagi?', 'Break is over. Ready to focus again?']));
  }
  return next;
}

function pomoOnPage() { return activeView === 'metode' && sdPage === 'sheet' && sdSheetId === 'sd-pomodoro'; }

// Dipanggil tiap detik selama timer berjalan, dan sekali tiap halaman digambar ulang.
function pomoTick() {
  let p = pomoLoad();
  let ended = false;
  if (p.endAt && p.endAt <= Date.now()) { p = pomoFinish(p, true); ended = true; }
  const running = Boolean(p.endAt) && isLoggedIn();
  if (running && !sdTicker) sdTicker = setInterval(pomoTick, 1000);
  if (!running && sdTicker) { clearInterval(sdTicker); sdTicker = null; }
  if (ended && pomoOnPage()) { sdRefresh(); }
  const left = pomoLeft(p);
  const clock = document.getElementById('sdClock');
  if (clock) {
    clock.textContent = pomoClock(left);
    document.getElementById('sdArc')?.style.setProperty('--p', String(1 - left / pomoLength(p.phase)));
  }
  let pill = document.getElementById('sdPill');
  const show = running && !pomoOnPage();
  if (show && !pill) {
    pill = document.createElement('button');
    pill.type = 'button';
    pill.id = 'sdPill';
    pill.className = 'sd-pill app-shell';
    pill.dataset.noI18n = '';
    pill.addEventListener('click', () => { resetSubPages(); sdOpen('sheet', sdCreate('pomodoro').id); });
    document.body.appendChild(pill);
  }
  if (pill) {
    pill.hidden = !show;
    if (show) pill.innerHTML = `${uiIcon('hourglass')} ${pomoClock(left)} <span>${escapeHtml(sdT(POMO_NAME[p.phase]))}</span>`;
  }
}

function sdPomoHtml(s) {
  const p = pomoLoad();
  const left = pomoLeft(p);
  const paused = !p.endAt && p.left > 0;
  const today = taskTodayIso();
  const log = s.data.log || {};
  const day = log[today] || { n: 0, min: 0 };
  const week = Array.from({ length: 7 }, (_, i) => { const iso = taskDateOffset(i - 6); return { iso, min: Number((log[iso] || {}).min) || 0 }; });
  const max = Math.max(...week.map((d) => d.min), 1);
  const names = sdT([['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']]);
  const items = dailyDayList(today).filter((it) => it.kind === 'task' && !it.done).map((it) => it.title);
  if (p.label && !items.includes(p.label)) items.unshift(p.label);
  return `<section class="panel sd-pomo sd-pomo-${p.phase}">
      <div class="goal-chips sd-pomo-phase">${Object.keys(POMO_LEN).map((k) => `<button type="button" class="goal-chip${p.phase === k ? ' on' : ''}" data-sd="phase" data-id="${k}">${sdT(POMO_NAME[k])}</button>`).join('')}</div>
      <div class="sd-dial" id="sdArc" style="--p:${1 - left / pomoLength(p.phase)}"><b id="sdClock" role="timer">${pomoClock(left)}</b><span>${sdT([`Sesi ${(p.round % 4) + 1} dari 4`, `Session ${(p.round % 4) + 1} of 4`])}</span></div>
      <label class="sd-field sd-pomo-task"><span>${sdT(['Yang dikerjakan', 'Working on'])}</span><select data-sd-pomotask><option value="">${sdT(['Bebas, tanpa tugas tertentu', 'Anything, no specific task'])}</option>${items.map((x) => `<option${x === p.label ? ' selected' : ''}>${escapeHtml(x)}</option>`).join('')}</select></label>
      <div class="sd-pomo-row">
        <button type="button" class="primary-button" data-sd="${p.endAt ? 'pause' : 'play'}">${p.endAt ? sdT(['Jeda', 'Pause']) : paused ? sdT(['Lanjutkan', 'Resume']) : sdT(['Mulai', 'Start'])}</button>
        ${p.endAt || paused ? `<button type="button" class="secondary-button" data-sd="restart">${sdT(['Ulang dari awal', 'Start over'])}</button>` : ''}
        <button type="button" class="secondary-button" data-sd="skip">${p.phase === 'focus' ? sdT(['Langsung istirahat', 'Skip to break']) : sdT(['Lewati istirahat', 'Skip break'])}</button>
      </div>
      <details class="sd-pomo-set"><summary>${sdT(['Atur lama waktu', 'Change the lengths'])}</summary><div class="sd-two">${Object.keys(POMO_LEN).map((k) => `<label class="sd-field"><span>${sdT(POMO_NAME[k])} (${sdT(['menit', 'minutes'])})</span><input type="number" min="1" max="180" value="${pomoLength(k) / 60000}" data-sd-len="${k}" /></label>`).join('')}</div></details>
    </section>
    <section class="panel sd-pomo-log"><h2>${sdT(['Fokus hari ini', 'Focus today'])}</h2>
      <div class="sd-stats"><div><b>${day.n}</b><span>${sdT(['sesi', 'sessions'])}</span></div><div><b>${day.min}</b><span>${sdT(['menit', 'minutes'])}</span></div></div>
      <div class="sd-week" role="img" aria-label="${sdT(['Menit fokus 7 hari terakhir', 'Focus minutes, last 7 days'])}">${week.map((d) => { const [y, m, dd] = d.iso.split('-').map(Number); return `<div title="${sdDate(d.iso)}: ${d.min} ${sdT(['menit', 'minutes'])}"><small>${d.min || ''}</small><i style="height:${Math.round((d.min / max) * 84)}px"></i><span>${names[new Date(y, m - 1, dd).getDay()]}</span></div>`; }).join('')}</div>
      <p class="sd-note">${sdT(['Timer tetap berjalan walau kamu pindah tab di aplikasi ini.', 'The timer keeps running while you use other tabs in this app.'])}</p>
    </section>`;
}

/* ================= Latihan napas ================= */
function sdBreathHtml(s) {
  const pick = SD_BREATHS.find((b) => b.id === s.data.pattern) || SD_BREATHS[0];
  const total = Object.values(s.data.log || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  const secs = pick.beat.reduce((a, b) => a + b, 0) * pick.rounds;
  return `<section class="panel sd-breath">
      <div class="goal-chips">${SD_BREATHS.map((b) => `<button type="button" class="goal-chip${pick.id === b.id ? ' on' : ''}" data-sd="pattern" data-id="${b.id}">${sdT(b.name)}</button>`).join('')}</div>
      <div class="sd-orb" id="sdOrb"><b id="sdOrbText" aria-live="polite">${sdT(['Siap?', 'Ready?'])}</b><span id="sdOrbLeft"></span></div>
      <p class="sd-note" id="sdOrbNote">${sdT([`${pick.rounds} putaran, sekitar ${Math.max(1, Math.round(secs / 60))} menit`, `${pick.rounds} rounds, about ${Math.max(1, Math.round(secs / 60))} min`])}</p>
      <button type="button" class="primary-button" id="sdOrbBtn" data-sd="breathe">${sdT(['Mulai', 'Start'])}</button>
      ${total ? `<p class="sd-note">${sdT([`Sudah ${total} kali latihan.`, `${total} sessions so far.`])}</p>` : ''}
    </section>`;
}

function sdStopBreath() {
  if (sdBreath) clearInterval(sdBreath.timer);
  sdBreath = null;
}

function sdStartBreath() {
  const s = sdFind(sdSheetId);
  const pick = SD_BREATHS.find((b) => b.id === s.data.pattern) || SD_BREATHS[0];
  sdBreath = { pick, step: -1, left: 0, round: 1, timer: null };
  const names = [['Tarik napas', 'Breathe in'], ['Tahan', 'Hold'], ['Buang napas', 'Breathe out'], ['Tahan', 'Hold']];
  const beat = () => {
    const orb = document.getElementById('sdOrb');
    if (!orb || !sdBreath) { sdStopBreath(); return; }
    if (sdBreath.left <= 0) {
      do {
        sdBreath.step += 1;
        if (sdBreath.step === 4) { sdBreath.step = 0; sdBreath.round += 1; }
      } while (!pick.beat[sdBreath.step]);
      if (sdBreath.round > pick.rounds) {
        sdStopBreath();
        const today = taskTodayIso();
        sdEdit((x) => { x.data.log = { ...(x.data.log || {}), [today]: (Number((x.data.log || {})[today]) || 0) + 1 }; });
        sdRefresh();
        showToast(sdT(['Selesai. Rasakan napasmu kembali biasa.', 'Done. Let your breath return to normal.']));
        return;
      }
      sdBreath.left = pick.beat[sdBreath.step];
      orb.style.setProperty('--beat', `${sdBreath.left}s`);
      if (sdBreath.step === 0) orb.classList.add('big');
      if (sdBreath.step === 2) orb.classList.remove('big');
      document.getElementById('sdOrbText').textContent = sdT(names[sdBreath.step]);
      document.getElementById('sdOrbNote').textContent = sdT([`Putaran ${sdBreath.round} dari ${pick.rounds}`, `Round ${sdBreath.round} of ${pick.rounds}`]);
    }
    document.getElementById('sdOrbLeft').textContent = String(sdBreath.left);
    sdBreath.left -= 1;
  };
  document.getElementById('sdOrbBtn').textContent = sdT(['Berhenti', 'Stop']);
  sdBreath.timer = setInterval(beat, 1000);
  beat();
}

/* ================= Peristiwa ================= */
function handleSelfDevAction(btn) {
  const { sd: action, id = '', key = '' } = btn.dataset;
  const s = sdSheetId ? sdFind(sdSheetId) : null;
  switch (action) {
    case 'tab': sdTab = id; renderShell(); return true;
    case 'need':
      sdNeed = sdNeed === id ? '' : id;
      renderShell();
      document.querySelector('.sd-need-grid')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      document.querySelector(`[data-sd="need"][data-id="${id}"]`)?.focus({ preventScroll: true });
      return true;
    case 'cat': sdCat = id; renderShell(); return true;
    case 'method': sdOpen('method', id); return true;
    case 'open': sdOpen('sheet', id); return true;
    case 'start': sdOpen('sheet', sdCreate(id).id); return true;
    case 'back': {
      const m = sdMethod(sdMethodId);
      if (sdPage === 'sheet' && m) sdOpen('method', m.id); else { sdReset(); renderShell(); window.scrollTo(0, 0); }
      return true;
    }
    case 'delete':
      if (!s || !window.confirm(sdT([`Hapus lembar “${sdTitle(s)}”? Kegiatan atau goal yang sudah dibuat dari lembar ini tetap ada.`, `Delete the sheet “${sdTitle(s)}”? Activities or goals made from it stay.`]))) return true;
      saveSelfDev(loadSelfDev().filter((x) => x.id !== s.id));
      sdSheetId = null;
      sdPage = 'method';
      renderShell();
      showToast(sdT(['Lembar dihapus.', 'Sheet deleted.']));
      return true;
    case 'done':
      sdEdit((x) => { x.done = !x.done; });
      sdRefresh('[data-sd="done"]');
      return true;
    case 'del':
      sdEdit((x) => { x.data[key] = sdRows(x, key).filter((it) => it.id !== id); delete x.data[`k_${id}`]; }); // k_<id>: isi cabang peta pikiran
      sdRefresh(`[data-sd-add="${key}"] [name=text]`);
      return true;
    case 'star':
      sdEdit((x) => { const it = sdRows(x, key).find((r) => r.id === id); if (it) it.star = !it.star; });
      sdRefresh(`[data-sd="star"][data-id="${id}"]`);
      return true;
    case 'up':
      sdEdit((x) => { const rows = sdRows(x, key); const i = rows.findIndex((r) => r.id === id); if (i > 0) [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; });
      sdRefresh(`[data-sd="up"][data-id="${id}"]`);
      return true;
    case 'task': sdMakeTask(key, id); return true;
    case 'goal': sdMakeGoal(); return true;
    case 'goto-goal': goalsPage = 'detail'; goalsDetailId = s.goalId; activeView = 'goals'; openNavGroups.add('goals'); saveState(); renderShell(); return true;
    case 'habit': if (s && s.habit) { activeView = 'habits'; openNavGroups.add('goals'); saveState(); renderShell(); } else sdMakeHabit(); return true;
    case 'ask': sdAskAi(); return true;
    case 'to-jadwal': sdBlocksToJadwal(); return true;
    case 'day':
      sdEdit((x) => { const days = { ...(x.data.days || {}) }; if (days[id]) delete days[id]; else days[id] = true; x.data.days = days; if (!x.data.start) x.data.start = taskTodayIso(); });
      sdRefresh(`[data-sd="day"][data-id="${id}"]`);
      return true;
    case 'review': sdReview = { id: null, show: false, count: 0 }; sdRefresh('.sd-flash button'); return true;
    case 'review-end': sdReview = null; sdRefresh(); return true;
    case 'card-show': sdReview.show = true; sdRefresh('[data-sd="card-yes"]'); return true;
    case 'card-yes': sdAnswerCard(true); return true;
    case 'card-no': sdAnswerCard(false); return true;
    case 'pattern': sdStopBreath(); sdEdit((x) => { x.data.pattern = id; }); sdRefresh(); return true;
    case 'breathe': if (sdBreath) { sdStopBreath(); sdRefresh(); } else sdStartBreath(); return true;
    default: return handlePomoAction(action, id);
  }
}

function handlePomoAction(action, id) {
  const p = pomoLoad();
  if (action === 'play') {
    sdPrepareSound();
    pomoSave({ ...p, endAt: Date.now() + pomoLeft(p), left: 0 });
  } else if (action === 'pause') pomoSave({ ...p, left: Math.max(1000, pomoLeft(p)), endAt: 0 });
  else if (action === 'restart') pomoSave({ ...p, left: 0, endAt: 0 });
  else if (action === 'phase') pomoSave({ ...p, phase: id, left: 0, endAt: 0 });
  else if (action === 'skip') pomoFinish(p, false);
  else return false;
  sdRefresh('.sd-pomo-row .primary-button');
  pomoTick();
  return true;
}

function handleSelfDevSubmit(form) {
  const key = form.dataset.sdAdd;
  const val = (n) => (form[n] ? form[n].value.trim() : '');
  const text = val('text');
  if (!text) { form.querySelector('[name=text]')?.focus(); return; }
  if (key === 'cards' && !val('a')) { form.querySelector('[name=a]')?.focus(); return; }
  sdEdit((s) => {
    const item = { id: uid('i'), text };
    if (key === 'cards') { delete item.text; Object.assign(item, { q: text, a: val('a'), box: 1, due: taskTodayIso() }); }
    if (form.n) item.n = Math.max(0, Number(val('n')) || 0);
    if (form.t) Object.assign(item, { t: val('t') || '08:00', d: Math.max(5, Number(val('d')) || 30) });
    s.data[key] = [...sdRows(s, key), item];
  });
  sdRefresh(`[data-sd-add="${key}"] [name=text]`);
}

// Mengetik: simpan langsung, gambar ulang hanya grafik/ringkasannya.
function handleSelfDevInput(el) {
  const d = el.dataset;
  if (el.matches('[data-sd-search]')) {
    sdQuery = el.value;
    const box = document.getElementById('sdMethods');
    if (box) box.innerHTML = sdMethodsHtml();
    return true;
  }
  if (el.matches('[data-sd-title]')) { sdEdit((s) => { s.title = el.value.trim(); }); return true; }
  if (d.sdIn) {
    const s = sdEdit((x) => { x.data[d.sdIn] = el.value; });
    if (s && s.method === 'fivewhys') {
      document.querySelectorAll('[data-sd-why]').forEach((box) => {
        const i = Number(box.dataset.sdWhy);
        box.hidden = i > 1 && !sdText(s, `w${i - 1}`) && !sdText(s, `w${i}`);
        box.querySelector('label').textContent = sdWhyLabel(s, i);
      });
    }
    sdRefreshView();
    return true;
  }
  if (d.sdItem) {
    sdEdit((s) => { const it = sdRows(s, d.sdItem).find((x) => x.id === d.id); if (it) it.text = el.value.replace(/\n/g, ' '); });
    sdRefreshView();
    return true;
  }
  if (d.sdCell) {
    sdEdit((s) => { const it = sdRows(s, d.list || 'rows').find((x) => x.id === d.id); if (it) it[d.sdCell] = d.sdCell === 'd' ? Number(el.value) || 0 : el.value; });
    return true;
  }
  if (d.sdNum) {
    const s = sdEdit((x) => { const it = sdRows(x, d.sdNum).find((r) => r.id === d.id); if (it) it.n = Math.max(0, Number(el.value) || 0); });
    if (el.type === 'range') {
      el.nextElementSibling.textContent = `${el.value}%`;
      const rows = sdRows(s, d.sdNum);
      const avg = Math.round(rows.reduce((a, r) => a + (Number(r.n) || 0), 0) / rows.length);
      const out = document.getElementById('sdAvg');
      if (out) out.textContent = sdT([`Rata-rata ${avg}%`, `Average ${avg}%`]);
    }
    sdRefreshView();
    return true;
  }
  if (d.sdWheel) {
    sdEdit((s) => { s.data.scores = { ...(s.data.scores || {}), [d.sdWheel]: Number(el.value) }; });
    el.nextElementSibling.textContent = el.value;
    sdRefreshView();
    return true;
  }
  return false;
}

// Pilihan, centang, dan isian yang baru selesai diubah.
function handleSelfDevChange(el) {
  const d = el.dataset;
  if (d.sdCheck) {
    sdEdit((s) => { const it = sdRows(s, d.sdCheck).find((x) => x.id === d.id); if (it) { it.done = el.checked; if (it.task && loadDailyTasks().some((t) => t && t.id === it.task)) dailySetTaskDone(it.task, el.checked); } });
    sdRefresh(`[data-sd-check][data-id="${d.id}"]`);
    return true;
  }
  if (d.sdMove && el.value) {
    sdEdit((s) => {
      const it = sdRows(s, d.sdMove).find((x) => x.id === d.id);
      if (!it) return;
      s.data[d.sdMove] = sdRows(s, d.sdMove).filter((x) => x.id !== d.id);
      s.data[el.value] = [...sdRows(s, el.value), it];
    });
    sdRefresh(`[data-sd-move][data-id="${d.id}"]`);
    return true;
  }
  if (d.sdIdate) { sdEdit((s) => { const it = sdRows(s, d.sdIdate).find((x) => x.id === d.id); if (it) it.date = el.value; }); return true; }
  if (d.sdScore) { sdEdit((s) => { const o = sdRows(s, 'opts').find((x) => x.id === d.sdScore); if (o) { o.s = { ...(o.s || {}) }; if (el.value) o.s[d.crit] = Number(el.value); else delete o.s[d.crit]; } }); sdRefreshView(); return true; }
  if (d.sdWeight) { sdEdit((s) => { const c = sdRows(s, 'crits').find((x) => x.id === d.sdWeight); if (c) c.w = Number(el.value); }); sdRefreshView(); return true; }
  if (el.matches('[data-sd-pomotask]')) { pomoSave({ ...pomoLoad(), label: el.value }); return true; }
  if (d.sdLen) {
    const n = Math.min(180, Math.max(1, Math.round(Number(el.value)) || POMO_LEN[d.sdLen]));
    sdEdit((s) => { s.data[d.sdLen] = n; });
    const p = pomoLoad();
    if (!p.endAt) pomoSave({ ...p, left: 0 });
    sdRefresh();
    pomoTick();
    return true;
  }
  if (d.sdItem || (d.sdCell && d.list === 'cards')) {
    if (!el.value.trim()) { // isi yang dikosongkan berarti dihapus
      const key = d.sdItem || d.list;
      sdEdit((s) => { s.data[key] = sdRows(s, key).filter((x) => x.id !== d.id); });
      sdRefresh();
    } else if (sdFind(sdSheetId)?.method === 'decision') sdRefresh();
    return true;
  }
  if (d.sdCell) { sdRefresh(); return true; }
  if (d.sdIn === 'date' || d.sdIn === 'start') { sdRefresh(); return true; }
  if (d.sdIn === 'unit') { sdRefresh(); return true; }
  return false;
}
