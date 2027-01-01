-- Basis data D1 "miaw-pengingat" untuk cloudflare/pengingat-worker.js.
-- Isi seperlunya untuk mengirim pengingat; data utama tetap di Supabase.

-- Jadwal pengingat tiap pengguna (dikirim aplikasi) dan kapan giliran berikutnya.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  tz TEXT NOT NULL,
  lang TEXT NOT NULL,
  plan TEXT NOT NULL,
  next_at INTEGER,
  updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS users_next ON users(next_at) WHERE next_at IS NOT NULL;

-- HP/browser yang mengizinkan notifikasi.
CREATE TABLE IF NOT EXISTS devices (
  endpoint TEXT PRIMARY KEY,
  user TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  seen INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS devices_user ON devices(user);

-- Antrean kirim. hold = waktu paling cepat baris ini boleh diambil (lagi).
CREATE TABLE IF NOT EXISTS outbox (
  endpoint TEXT NOT NULL,
  tag TEXT NOT NULL,
  user TEXT NOT NULL,
  body TEXT NOT NULL,
  at INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  hold INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (endpoint, tag)
);
CREATE INDEX IF NOT EXISTS outbox_hold ON outbox(hold);
CREATE INDEX IF NOT EXISTS outbox_user ON outbox(user);

-- Centang dari notifikasi yang belum diambil aplikasi. secs = lama mengerjakan; kosong bila tanpa Mulai.
-- Basis data yang dibuat sebelum 2 Januari 2027: ALTER TABLE checks ADD COLUMN secs INTEGER;
CREATE TABLE IF NOT EXISTS checks (
  user TEXT NOT NULL,
  habit TEXT NOT NULL,
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  cat TEXT NOT NULL,
  at INTEGER NOT NULL,
  secs INTEGER,
  PRIMARY KEY (user, habit, day)
);
