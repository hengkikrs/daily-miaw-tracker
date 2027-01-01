// Miaw Tracker — service worker untuk pengingat kebiasaan.
// Hanya mengurus notifikasi: menampilkannya, mencatat ketukan "Mulai" dan "Selesai", dan membuka aplikasi.
// Tidak menyimpan halaman (tanpa cache), jadi pembaruan situs selalu langsung terpakai.
'use strict';

const QUEUE_DB = 'miaw-pengingat';
const QUEUE_STORE = 'centang';
const RUN_STORE = 'mulai';
const RUN_MAX = 24 * 3600; // detik; sama dengan HABIT_SPENT_MAX di js/core/05-storage.js
const ICON = '/icons/icon-192.png';
const BADGE = '/icons/badge-96.png';

const TEXT = {
  id: {
    ask: (time) => `Jam ${time}. Ketuk Mulai saat mengerjakannya.`,
    askTap: (time) => `Jam ${time}. Ketuk untuk memulai.`,
    running: (time) => `Dimulai jam ${time}. Ketuk Selesai kalau sudah.`,
    average: (span) => `Rata-rata selesai ${span}.`,
    start: 'Mulai',
    done: 'Selesai',
    open: 'Buka aplikasi',
    seconds: 'Lihat detiknya',
    units: ['jam', 'mnt', 'dtk'],
    saved: 'Sudah dicentang.',
    savedIn: (span) => `Selesai dalam ${span}. Sudah dicentang.`,
    offline: 'Belum ada internet. Centangnya dicatat begitu tersambung.',
    testTitle: 'Pengingat sudah menyala',
    test: 'Pengingat kebiasaanmu nanti muncul seperti ini.',
  },
  en: {
    ask: (time) => `${time}. Tap Start when you begin.`,
    askTap: (time) => `${time}. Tap to begin.`,
    running: (time) => `Started at ${time}. Tap Done when you finish.`,
    average: (span) => `Takes ${span} on average.`,
    start: 'Start',
    done: 'Done',
    open: 'Open app',
    seconds: 'See the timer',
    units: ['hr', 'min', 'sec'],
    saved: 'Ticked.',
    savedIn: (span) => `Done in ${span}. Ticked.`,
    offline: 'No internet yet. It will be ticked once you are connected.',
    testTitle: 'Reminders are on',
    test: 'Your habit reminders will look like this.',
  },
};

function textOf(data) { return TEXT[data.lang] || TEXT.id; }

// "12 mnt 30 dtk": sama dengan habitSpanText() di js/modules/habit-timer.js
function spanOf(seconds, { units }) {
  const parts = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60];
  const from = parts[0] ? 0 : 1;
  return parts.slice(from, from + 2).map((n, i) => (n ? `${n} ${units[from + i]}` : '')).filter(Boolean).join(' ');
}

function clockOf(ms) {
  const time = new Date(ms);
  return [time.getHours(), time.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':');
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

/* ---------- Catatan kecil di browser: antrean centang dan hitungan yang berjalan ---------- */
function store(name, mode, work) {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(QUEUE_DB, 2);
    opening.onupgradeneeded = () => {
      const has = opening.result.objectStoreNames;
      if (!has.contains(QUEUE_STORE)) opening.result.createObjectStore(QUEUE_STORE, { keyPath: 'token' });
      if (!has.contains(RUN_STORE)) opening.result.createObjectStore(RUN_STORE, { keyPath: 'tag' });
    };
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction(name, mode);
      const request = work(tx.objectStore(name));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

// Antrean centang bertahan walau internet putus.
function queue(mode, work) { return store(QUEUE_STORE, mode, work); }

// Kirim semua centang yang tertunda. Mengembalikan yang belum terkirim.
async function flush() {
  const waiting = await queue('readonly', (items) => items.getAll());
  const left = [];
  for (const item of waiting) {
    let status = 0;
    try {
      const response = await fetch('/api/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'check', token: item.token }),
      });
      status = response.status;
    } catch (error) { /* internet putus: dicoba lagi nanti */ }
    // 400 = tokennya tidak berlaku lagi, percuma diulang
    if (status === 200 || status === 400) {
      await queue('readwrite', (items) => items.delete(item.token));
      (await self.registration.getNotifications({ tag: item.tag })).forEach((n) => n.close());
    } else left.push(item);
  }
  return left;
}

/* ---------- Notifikasi ---------- */
function tagOf(data) { return `${data.id}|${data.day}`; }

function show(title, data, options) {
  return self.registration.showNotification(title, { icon: ICON, badge: BADGE, lang: data.lang || 'id', data, ...options });
}

// Browser tidak bisa menonaktifkan tombol notifikasi atau menjalankan detik di dalamnya. Jadi sebelum
// mulai hanya ada Mulai; setelahnya Selesai, dan jamnya memakai waktu mulai.
function showReminder(data, { quiet = false } = {}) {
  const text = textOf(data);
  if (data.k !== 'habit') return show(text.testTitle, data, { body: text.test, tag: 'contoh' });
  const buttons = (self.Notification && Notification.maxActions) > 0;
  const ask = data.start ? text.running(clockOf(data.start)) : buttons ? text.ask(data.time) : text.askTap(data.time);
  return show(data.name, data, {
    body: data.avg ? `${ask} ${text.average(spanOf(data.avg, text))}` : ask,
    tag: tagOf(data),
    requireInteraction: true,
    ...(quiet ? { silent: true } : { vibrate: [120, 60, 120] }),
    ...(data.start ? { timestamp: data.start } : {}),
    actions: data.start
      ? [{ action: 'done', title: text.done }, { action: 'open', title: text.seconds }]
      : [{ action: 'start', title: text.start }, { action: 'open', title: text.open }],
  });
}

// Yang sudah dimulai di aplikasi sebelum jamnya tiba langsung tampil sebagai sedang berjalan.
async function remind(data) {
  const run = data.k === 'habit' ? (await runs()).find((item) => item.tag === tagOf(data)) : null;
  await showReminder(run ? { ...data, start: run.start } : data);
}

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data.json(); } catch (error) { /* tetap tampilkan sesuatu: browser mewajibkannya */ }
  event.waitUntil(remind(data).catch(() => showReminder(data)));
});

function pages() { return self.clients.matchAll({ type: 'window', includeUncontrolled: true }); }

/* ---------- Mulai ---------- */
// { tag, id, day, cat, name, start, user, known }; known = aplikasi sudah tahu hitungan ini berjalan.
async function runs() {
  const all = await store(RUN_STORE, 'readonly', (items) => items.getAll());
  const old = all.filter((run) => Date.now() - run.start > RUN_MAX * 1000);
  if (old.length) await store(RUN_STORE, 'readwrite', (items) => { old.forEach((run) => items.delete(run.tag)); return {}; });
  return all.filter((run) => !old.includes(run));
}

// Pemilik pengingat, dari token yang dibuat server. Aplikasi mengabaikan hitungan milik akun lain.
function userOf(token) {
  try { return JSON.parse(atob(String(token).split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).u; } catch (error) { return ''; }
}

async function begin(data) {
  const tag = tagOf(data);
  const before = (await runs()).find((run) => run.tag === tag);
  const run = before || { tag, id: data.id, day: data.day, cat: data.cat, name: data.name, start: Date.now(), user: userOf(data.token), known: false };
  if (!before) await store(RUN_STORE, 'readwrite', (items) => items.put(run));
  await showReminder({ ...data, start: run.start }, { quiet: true });
  if (!run.known) (await pages()).forEach((page) => page.postMessage({ ...run, type: 'start' }));
}

// Aplikasi mengabarkan keadaannya: samakan catatan dan notifikasi yang sedang tampil.
async function follow({ id, day, start, done }) {
  const tag = tagOf({ id, day });
  await store(RUN_STORE, 'readwrite', (items) => (start ? items.put({ tag, start, known: true }) : items.delete(tag)));
  for (const shown of await self.registration.getNotifications({ tag })) {
    const data = shown.data || {};
    if (data.saved) continue;
    if (done) shown.close();
    else if ((data.start || 0) !== start) await showReminder({ ...data, start }, { quiet: true });
  }
}

async function tell(page) {
  (await runs()).filter((run) => !run.known).forEach((run) => page.postMessage({ ...run, type: 'start' }));
}

/* ---------- Selesai ---------- */
async function tick(data) {
  const text = textOf(data);
  const tag = tagOf(data);
  // Detiknya menempel di belakang token; server membacanya bersama tokennya (doCheck di pengingat-worker.js).
  const past = data.start ? Math.max(1, Math.round((Date.now() - data.start) / 1000)) : 0;
  const secs = past <= RUN_MAX ? past : 0;
  const token = secs ? `${data.token}.${secs}` : data.token;
  await queue('readwrite', (items) => items.put({ token, tag }));
  await store(RUN_STORE, 'readwrite', (items) => items.delete(tag));
  const left = await flush();
  (await pages()).forEach((page) => page.postMessage({ type: 'check', id: data.id, day: data.day, cat: data.cat, name: data.name, secs }));
  if (left.some((item) => item.token === token)) {
    if (self.registration.sync) await self.registration.sync.register('centang').catch(() => {});
    await show(data.name, data, { body: text.offline, tag, silent: true });
    return;
  }
  await show(`✓ ${data.name}`, { ...data, saved: true }, { body: secs ? text.savedIn(spanOf(secs, text)) : text.saved, tag, silent: true });
  await new Promise((done) => { setTimeout(done, 2500); });
  (await self.registration.getNotifications({ tag })).forEach((n) => n.close());
}

async function openApp(data) {
  const [page] = await pages();
  const habit = data.k === 'habit' && !data.saved;
  if (page) {
    if (habit) page.postMessage({ type: 'open', id: data.id, day: data.day, cat: data.cat, name: data.name, start: data.start });
    await page.focus();
    return;
  }
  const query = new URLSearchParams({ ingat: data.id, tgl: data.day, kat: data.cat, nama: data.name });
  if (data.start) query.set('mulai', data.start);
  await self.clients.openWindow(habit ? `/?${query}` : '/');
}

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  if (event.action === 'start' && data.token) { event.waitUntil(begin(data)); return; } // digantikan notifikasi yang berjalan
  event.notification.close();
  event.waitUntil(event.action === 'done' && data.token ? tick(data) : openApp(data));
});

self.addEventListener('sync', (event) => {
  if (event.tag !== 'centang') return;
  event.waitUntil(flush().then((left) => { if (left.length) throw new Error('belum terkirim'); }));
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'flush') event.waitUntil(flush());
  if (data.type === 'run') event.waitUntil(follow(data));
  if (data.type === 'runs' && event.source) event.waitUntil(tell(event.source));
});
