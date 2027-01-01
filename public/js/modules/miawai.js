// Tracker Daily — miawai
// Dipisah dari public/app.js (refactor modular; tidak ada identifier yang di-rename).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';


function miawSiteContext() {
  try {
    const todayIso = taskTodayIso();
    const day = dailyDayList(todayIso).slice(0, 20).map((it) => `${it.title}${it.time ? ` ${it.time}` : ''}${it.done ? ' ✓' : ''}`).join('; ');
    const sheets = loadSelfDev().slice(0, 10).map((s) => `${sdMethodName(s.method)}: ${sdTitle(s)}${sdSummary(s) ? ` (${sdSummary(s)})` : ''}`).join('; ');
    const goals = loadGoals().slice(0, 12).map((g) => `${g.title} [${(GOAL_TERMS[g.term] || {}).label || g.term || '-'}] ${g.status || ''}`).join('; ');
    const projs = loadProjects().slice(0, 12).map((p) => `${p.name || p.title} (${p.status || ''})`).join('; ');
    const tasks = loadTasks().slice(0, 15).map((t) => `${t.title}${t.done ? ' ✓' : ''} @${t.project || '-'}`).join('; ');
    const habitLines = [];
    const today = currentTrackingDate();
    getAllHabits(ensureMonth(today.year, today.monthIndex), true).forEach((h) => {
      habitLines.push(`${(CATEGORY_CONFIG[h.category] || {}).shortLabel || 'kategori'}/${h.name}${h.active === false ? ' (nonaktif)' : ''}`);
    });
    const habits = [...new Set(habitLines)].slice(0, 25).join('; ');
    return [
      'KONTEKS SINGKAT DATA USER (pakai hanya untuk menjawab seputar website, kebiasaan, goals, dan pengembangan diri; jangan dijawab langsung, jawab pesan setelah ini):',
      `Tanggal hari ini: ${todayIso}`,
      `Kegiatan hari ini: ${day || '(belum ada)'}`,
      `Goals: ${goals || '(belum ada)'}`,
      `Proyek: ${projs || '(belum ada)'}`,
      `Tugas proyek: ${tasks || '(belum ada)'}`,
      `Kebiasaan: ${habits || '(belum ada)'}`,
      `Lembar metode pengembangan diri: ${sheets || '(belum ada)'}`,
    ].join('\n');
  } catch (e) {
    return 'Konteks data tidak tersedia.';
  }
}

function miawBubble(msg) {
  const who = msg.role === 'user' ? 'you' : 'ai';
  const files = (msg.files && msg.files.length) ? `<span class="miaw-msg-files">${uiIcon('link')} ${msg.files.map(escapeHtml).join(', ')}</span>` : '';
  const inner = (!msg.content && msg.role === 'assistant')
    ? '<span class="miaw-typing"><i></i><i></i><i></i></span>'
    : (msg.role === 'user' ? escapeHtml(msg.content).replace(/\n/g, '<br/>') : miawSimpleMarkdown(msg.content));
  const avatar = msg.role === 'assistant' ? `<span class="miaw-avatar">${art('cat-peek')}</span>` : '';
  return `<div class="miaw-msg miaw-${who}">${avatar}<div class="miaw-bubble">${files}<div class="miaw-text"${msg.failed && msg.role === 'assistant' ? '' : ' data-no-i18n'}>${inner}</div></div></div>`;
}

function miawSimpleMarkdown(text) {
  const esc = escapeHtml(text || '');
  const lines = esc.split('\n');
  const html = [];
  let list = null;
  const closeList = () => { if (list) { html.push(`</${list}>`); list = null; } };
  const inline = (s) => s
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>');
  for (const raw of lines) {
    const ln = raw.trim();
    let m;
    if ((m = ln.match(/^[-•*] +(.*)$/))) {
      if (list !== 'ul') { closeList(); html.push('<ul>'); list = 'ul'; }
      html.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = ln.match(/^(\d+)[.)] +(.*)$/))) {
      if (list !== 'ol') { closeList(); html.push('<ol>'); list = 'ol'; }
      html.push(`<li>${inline(m[2])}</li>`);
    } else if ((m = ln.match(/^#{1,4} +(.*)$/))) {
      closeList();
      html.push(`<strong class="miaw-h">${inline(m[1])}</strong><br/>`);
    } else if (!ln) {
      closeList();
    } else {
      closeList();
      html.push(`${inline(ln)}<br/>`);
    }
  }
  closeList();
  let out = html.join('');
  out = out.replace(/<br\/>(<\/(?:ul|ol)>)/g, '$1');
  out = out.replace(/(<\/(?:ul|ol)>)<br\/>/g, '$1');
  out = out.replace(/(<\/(?:ul|ol)>)\s*<br\/>\s*<strong class="miaw-h">/g, '$1<strong class="miaw-h">');
  out = out.replace(/<br\/>\s*<(ul|ol)>/g, '<$1>');
  return out.replace(/(<\/(?:ul|ol)>)<br\/>\s*(?![\s\S]*<\/(?:ul|ol)>)/g, '$1');
}

function renderMiawAIView() {
  const modelOpts = MIAW_MODELS.map((m) => `<option value="${m.id}" ${m.id === miawModel ? 'selected' : ''}>${m.label}</option>`).join('');
  const body = miawMessages.length
    ? miawMessages.map(miawBubble).join('')
    : `<div class="miaw-empty">
         <div class="miaw-empty-avatar">${art('cat-laptop')}</div>
         <b class="miaw-empty-title">MiawAI</b>
         <p>Tanya cara memakai website ini, minta saran kebiasaan, atau minta bantuan memecah goal menjadi langkah. Kamu juga bisa melampirkan file teks.</p>
         <div class="miaw-suggests">
           <button type="button" class="miaw-suggest" data-miaw-q="Bagaimana cara membuat goal dan proyek di website ini?"><span>${uiIcon('target')}</span> Cara membuat goal dan proyek</button>
           <button type="button" class="miaw-suggest" data-miaw-q="Bantu aku bikin rencana kebiasaan pagi yang konsisten"><span>${uiIcon('sunrise')}</span> Saran kebiasaan pagi</button>
           <button type="button" class="miaw-suggest" data-miaw-q="Pecah goalsku jadi langkah kecil yang realistis"><span>${uiIcon('steps')}</span> Pecah goal jadi langkah</button>
           <button type="button" class="miaw-suggest" data-miaw-q="Metode pengembangan diri mana yang cocok untuk masalahku sekarang? Tanyakan dulu masalahku."><span>${uiIcon('bulb')}</span> Pilihkan metode</button>
         </div>
       </div>`;
  const files = miawFiles.length
    ? `<div class="miaw-files">${miawFiles.map((f, i) => `<span class="miaw-file">${uiIcon('file')} ${escapeHtml(f.name)}<button type="button" data-miaw-rmfile="${i}" aria-label="Hapus lampiran">${uiIcon('close')}</button></span>`).join('')}</div>`
    : '';
  return `
    <div class="miaw-layout">
      <section class="panel miaw-panel">
        <div class="miaw-topbar">
          <div class="miaw-brand">
            <span class="miaw-brand-avatar">${art('cat-peek')}</span>
            <span class="miaw-brand-text"><b>MiawAI</b><small>Asisten tracker</small></span>
          </div>
          <div class="miaw-tools">
            <label class="miaw-model-pick" title="Pilih model AI">
              <select id="miawModelSel" aria-label="Pilih model AI">${modelOpts}</select>
            </label>
            <button class="miaw-newchat" type="button" data-action="miaw-new" title="Mulai obrolan baru">＋</button>
          </div>
        </div>
        <div class="miaw-chat" id="miawChat">${body}</div>
        ${files}
        <div class="miaw-composer">
          <input type="file" id="miawFile" hidden multiple accept=".txt,.md,.csv,.tsv,.json,.log,.html,.js,.xml,.yml,.yaml,text/plain,text/markdown,text/csv,application/json" />
          <button class="miaw-attach" type="button" data-action="miaw-attach" title="Lampirkan file untuk dianalisis" aria-label="Lampirkan file">${uiIcon('link')}</button>
          <input id="miawInput" type="text" placeholder="Tulis pertanyaan…" value="${escapeHtml(miawDraft)}" autocomplete="off" />
          <button class="miaw-send" type="button" data-action="miaw-send" ${miawBusy ? 'disabled' : ''} aria-label="Kirim pesan">${miawBusy ? '<span class="miaw-spin"></span>' : '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/></svg>'}</button>
        </div>
      </section>
    </div>
  `;
}

// Server memotong tiap pesan pada 6.000 karakter dan hanya membaca 20 pesan terakhir,
// jadi isi lampiran dikirim sebagai beberapa pesan dan konteks selalu diikutkan.
const MIAW_PART_CHARS = 5800;
const MIAW_PARTS_MAX = 10;
const MIAW_HISTORY_MAX = 19;

function miawFileParts(files) {
  const text = files.map((f) => `--- FILE: ${f.name} ---\n${f.text}`).join('\n\n');
  const parts = [];
  for (let i = 0; i < text.length && parts.length < MIAW_PARTS_MAX; i += MIAW_PART_CHARS) parts.push(text.slice(i, i + MIAW_PART_CHARS));
  if (text.length > MIAW_PART_CHARS * MIAW_PARTS_MAX) showToast('Lampiran terlalu panjang, hanya bagian awal yang dibaca.', true);
  return parts;
}

function miawPayload() {
  const list = [];
  miawMessages.filter((m) => m.content && !m.failed).forEach((m) => {
    (m.parts || []).forEach((part) => list.push({ role: 'user', content: part }));
    list.push({ role: m.role, content: m.content });
  });
  return [{ role: 'user', content: miawSiteContext().slice(0, MIAW_PART_CHARS) }, ...list.slice(-MIAW_HISTORY_MAX)];
}

// Pesan yang gagal tetap terlihat, tetapi tidak ikut dikirim pada pertanyaan berikutnya.
function miawFail(text) {
  miawMessages[miawMessages.length - 1].content = `⚠️ ${text}`;
  miawMessages.slice(-2).forEach((m) => { m.failed = true; });
}

function miawErrorText(status, code) {
  if (status === 401) return sdT(['Sesi login-mu berakhir. Masuk lagi, lalu coba lagi.', 'Your session has ended. Sign in again and retry.']);
  if (status === 429) return 'Terlalu banyak pertanyaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.';
  return code && /\s/.test(code) ? code : 'MiawAI sedang tidak tersedia. Coba lagi.';
}

// MiawAI hanya untuk pengguna yang login, jadi tiap permintaan membawa bukti sesinya.
async function miawAsk(model, messages) {
  const token = await getAccessToken();
  const response = await fetch('/api/miawai-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` },
    body: JSON.stringify({ model, messages }),
    cache: 'no-store',
  });
  return { ok: response.ok, status: response.status, data: await response.json().catch(() => null) };
}

async function miawSend(text) {
  const content = String(text || '').trim();
  if (!content || miawBusy) return;
  const files = miawFiles.slice();
  miawFiles = [];
  miawDraft = '';
  const parts = miawFileParts(files);
  const chat = miawMessages; // diganti daftar baru bila obrolan dihapus atau akun berganti
  miawMessages.push({ role: 'user', content, parts, files: files.map((f) => f.name) });
  miawMessages.push({ role: 'assistant', content: '' });
  miawBusy = true;
  renderShell();
  miawScrollBottom();
  try {
    const payload = miawPayload();
    const { ok, status, data } = await miawAsk(miawModel, payload);
    if (miawMessages !== chat) return;
    if (!ok || !data || typeof data.reply !== 'string') {
      miawFail(miawErrorText(status, data && data.error));
    } else {
      miawMessages[miawMessages.length - 1].content = data.reply;
    }
  } catch (e) {
    if (miawMessages === chat) miawFail('Gagal terhubung ke MiawAI. Periksa koneksi lalu coba lagi.');
  } finally {
    if (miawMessages === chat) {
      miawBusy = false;
      renderShell();
      miawScrollBottom();
    }
  }
}

function miawScrollBottom() {
  const el = dom.content.querySelector('#miawChat');
  if (el) el.scrollTop = el.scrollHeight;
}

async function handleMiawFiles(inputEl) {
  const files = [...(inputEl.files || [])].slice(0, 5);
  inputEl.value = '';
  for (const f of files) {
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (!['txt', 'md', 'csv', 'tsv', 'json', 'log', 'html', 'js', 'xml', 'yml', 'yaml'].includes(ext)) {
      showToast(`File ${f.name}: format tidak didukung (teks saja).`);
      continue;
    }
    try {
      const text = await f.text();
      miawFiles.push({ name: f.name, text: text.slice(0, 120000) });
    } catch (e) {
      showToast(`Gagal membaca ${f.name}.`);
    }
  }
  renderShell();
}
