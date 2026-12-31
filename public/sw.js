// Miaw Tracker — service worker untuk pengingat kebiasaan.
// Hanya mengurus notifikasi: menampilkannya, mencatat ketukan "Selesai", dan membuka aplikasi.
// Tidak menyimpan halaman (tanpa cache), jadi pembaruan situs selalu langsung terpakai.
'use strict';

const QUEUE_DB = 'miaw-pengingat';
const QUEUE_STORE = 'centang';
const ICON = '/icons/icon-192.png';
const BADGE = '/icons/badge-96.png';

const TEXT = {
  id: {
    ask: (time) => `Jam ${time}. Ketuk Selesai kalau sudah dikerjakan.`,
    askTap: (time) => `Jam ${time}. Ketuk untuk mencentang.`,
    done: 'Selesai',
    open: 'Buka aplikasi',
    saved: 'Sudah dicentang.',
    offline: 'Belum ada internet. Centangnya dicatat begitu tersambung.',
    testTitle: 'Pengingat sudah menyala',
    test: 'Pengingat kebiasaanmu nanti muncul seperti ini.',
  },
  en: {
    ask: (time) => `${time}. Tap Done if you have done it.`,
    askTap: (time) => `${time}. Tap to tick it off.`,
    done: 'Done',
    open: 'Open app',
    saved: 'Ticked.',
    offline: 'No internet yet. It will be ticked once you are connected.',
    testTitle: 'Reminders are on',
    test: 'Your habit reminders will look like this.',
  },
};

function textOf(data) { return TEXT[data.lang] || TEXT.id; }

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

/* ---------- Antrean centang (bertahan walau internet putus) ---------- */
function queue(mode, work) {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(QUEUE_DB, 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(QUEUE_STORE, { keyPath: 'token' });
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction(QUEUE_STORE, mode);
      const request = work(tx.objectStore(QUEUE_STORE));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

// Kirim semua centang yang tertunda. Mengembalikan yang belum terkirim.
async function flush() {
  const items = await queue('readonly', (store) => store.getAll());
  const left = [];
  for (const item of items) {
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
      await queue('readwrite', (store) => store.delete(item.token));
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

function showReminder(data) {
  const text = textOf(data);
  if (data.k !== 'habit') return show(text.testTitle, data, { body: text.test, tag: 'contoh' });
  const buttons = (self.Notification && Notification.maxActions) > 0;
  return show(data.name, data, {
    body: buttons ? text.ask(data.time) : text.askTap(data.time),
    tag: tagOf(data),
    requireInteraction: true,
    vibrate: [120, 60, 120],
    actions: [{ action: 'done', title: text.done }, { action: 'open', title: text.open }],
  });
}

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data.json(); } catch (error) { /* tetap tampilkan sesuatu: browser mewajibkannya */ }
  event.waitUntil(showReminder(data));
});

function pages() { return self.clients.matchAll({ type: 'window', includeUncontrolled: true }); }

async function tick(data) {
  const text = textOf(data);
  const tag = tagOf(data);
  await queue('readwrite', (store) => store.put({ token: data.token, tag }));
  const left = await flush();
  (await pages()).forEach((page) => page.postMessage({ type: 'check', id: data.id, day: data.day, cat: data.cat, name: data.name }));
  if (left.some((item) => item.token === data.token)) {
    if (self.registration.sync) await self.registration.sync.register('centang').catch(() => {});
    await show(data.name, data, { body: text.offline, tag, silent: true });
    return;
  }
  await show(`✓ ${data.name}`, { ...data, saved: true }, { body: text.saved, tag, silent: true });
  await new Promise((done) => { setTimeout(done, 2500); });
  (await self.registration.getNotifications({ tag })).forEach((n) => n.close());
}

async function openApp(data) {
  const [page] = await pages();
  const habit = data.k === 'habit' && !data.saved;
  if (page) {
    if (habit) page.postMessage({ type: 'open', id: data.id, day: data.day, cat: data.cat, name: data.name });
    await page.focus();
    return;
  }
  const query = new URLSearchParams({ ingat: data.id, tgl: data.day, kat: data.cat, nama: data.name });
  await self.clients.openWindow(habit ? `/?${query}` : '/');
}

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  event.notification.close();
  event.waitUntil(event.action === 'done' && data.token ? tick(data) : openApp(data));
});

self.addEventListener('sync', (event) => {
  if (event.tag !== 'centang') return;
  event.waitUntil(flush().then((left) => { if (left.length) throw new Error('belum terkirim'); }));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'flush') event.waitUntil(flush());
});
