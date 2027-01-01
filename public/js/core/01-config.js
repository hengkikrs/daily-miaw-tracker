// Tracker Daily — 01-config.js
// Dipisah dari public/app.js (FASE A: ekstraksi murni, tanpa perubahan identifier).
// Simbol: STORAGE_KEY, THEME_KEY, CLIENT_ID_KEY, AUTH_SESSION_KEY, SCHEMA_VERSION, REMOTE_SYNC_DEBOUNCE_MS, OTP_RESEND_SECONDS, MONTHS, MONTHS_ID, MONTHS_EN, CATEGORY_ORDER, CATEGORY_CONFIG, DEFAULT_HABITS, CATEGORY_DEFAULT_POINTS, DEFAULT_HABIT_POINTS, HABIT_NAME_TRANSLATIONS, DATA_STORE_KEYS, NAV_GROUP_OF, PW_RULE_OK, OAUTH_VERIFIER_KEY, PW_RULE_LABELS
// Dimuat sebagai classic script SEBELUM app.js — lihat urutan <script> di public/index.html.
'use strict';

const STORAGE_KEY = 'miaw-tracker.state.v1';
const THEME_KEY = 'miaw-tracker.theme';
const CLIENT_ID_KEY = 'miaw-tracker.client-id';
const AUTH_SESSION_KEY = 'miaw-tracker.auth-session.v1';
const SCHEMA_VERSION = 1;
const REMOTE_SYNC_DEBOUNCE_MS = 150;
const REMOTE_RETRY_MS = 30000;      // coba lagi setelah gagal tersambung
const REMOTE_REFRESH_MS = 1000;     // jeda minimal memeriksa server saat kembali ke tab
const KEEPALIVE_MAX_CHARS = 50000;  // batas browser untuk kiriman saat halaman ditutup: 64 KB
const NET_LIMIT_MS = 10000;         // batas menunggu jawaban server
const LOAD_LIMIT_MS = 60000;        // batas mengunduh seluruh data akun
const SAVE_TRIES = 5;               // ulangan bila perangkat lain terus lebih dulu menyimpan
const OTP_RESEND_SECONDS = 60;
// Nama bulan: dua bahasa (lihat 06-lang.js — applyLang menukar isi MONTHS).
const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
let MONTHS = MONTHS_ID;
const CATEGORY_ORDER = ['daily', 'weekly', 'specificWeekly', 'monthly'];
const CATEGORY_CONFIG = {
  daily: {
    label: 'Kebiasaan Harian',
    shortLabel: 'Harian',
    slotUnit: 'hari',
    color: 'teal',
    description: 'Riwayat centang tiap tanggal di bulan ini.',
  },
  weekly: {
    label: 'Kebiasaan Mingguan',
    shortLabel: 'Mingguan',
    slotUnit: 'minggu',
    color: 'blue',
    description: 'Dicentang pada hari yang kamu pilih.',
  },
  specificWeekly: {
    label: 'Kebiasaan Mingguan Lain',
    shortLabel: 'Mingguan Lain',
    slotUnit: 'minggu',
    color: 'amber',
    description: 'Juga dicentang pada hari yang kamu pilih.',
  },
  monthly: {
    label: 'Kebiasaan Bulanan',
    shortLabel: 'Bulanan',
    slotUnit: 'bulan',
    color: 'rose',
    description: 'Dicentang pada tanggal yang kamu pilih.',
  },
};
const DEFAULT_HABITS = {
  daily: [
    'Minum air minimal 1.5 L',
    'Workout 45 Menit',
    'Baca Al-Quran 2 lembar',
    'Evaluasi hari ini',
    'Tidur jam 22.00 maksimal 23.00',
  ],
  weekly: [],
  specificWeekly: [],
  monthly: [],
};
// Jam kebiasaan contoh (hanya mode lokal).
const DEFAULT_HABIT_TIMES = {
  'Minum air minimal 1.5 L': '08:00',
  'Workout 45 Menit': '17:00',
  'Baca Al-Quran 2 lembar': '05:30',
  'Evaluasi hari ini': '21:00',
  'Tidur jam 22.00 maksimal 23.00': '22:00',
};
const CATEGORY_DEFAULT_POINTS = {
  daily: 50,
  weekly: 65,
  specificWeekly: 70,
  monthly: 85,
};
const DEFAULT_HABIT_POINTS = {
  'Minum air minimal 1.5 L': 35,
  'Workout 45 Menit': 85,
  'Baca Al-Quran 2 lembar': 55,
  'Evaluasi hari ini': 30,
  'Tidur jam 22.00 maksimal 23.00': 75,
  'Bangun jam 4': 80,
  'Shalat Tahajud': 85,
  'Baca Al-Waqiah & Al-Mulk': 60,
  'Shalat Wajib & Rawatib & Doa': 75,
  'Shalat Dhuha': 55,
  'Minum Creatine & Susu Protein (Pagi & Sore)': 45,
  'Makan minimal 3x sehari (300 gr nasi)': 60,
  'Mandi 2x sehari pagi & sore': 35,
  'Sikat gigi setiap malam': 25,
  'Domestik 30 menit': 50,
  'Game (Sudoku 2x Easy, Geografi 100, ML 1x)': 35,
  'Belajar editing video & AI max 2 jam': 70,
  'Belajar bahasa inggris max 2 jam': 70,
  'Sadaqah subuh': 30,
  'Baca Buku 50 Halaman': 75,
  'Bangun jam 4, cuci muka dan shalat tahajud': 90,
  'Shalat wajib, rawatib dan dhuha': 80,
  'Baca Al-Quran minimal 1 halaman, Al Waqiah (subuh) dan Al Mulk (malam)': 75,
  'Pekerjaan domestik 30 menit': 50,
  'Mandi pagi dan sore, sikat gigi malam, dan bersihin muka sebelum tidur': 45,
  'Makan 3x (8, 12, 17) dan minum air 1.5 L': 65,
  'Belajar English 30 menit aja': 45,
  'Catat Pengeluaran hari ini': 35,
};
const HABIT_NAME_TRANSLATIONS = {
  'Drink enough water': 'Minum air yang cukup',
  'Move for 20 minutes': 'Bergerak selama 20 menit',
  'Read 10 pages': 'Membaca 10 halaman',
  'Sleep before target time': 'Tidur sebelum target waktu',
  'Journal check-in': 'Menulis jurnal singkat',
  'Mindful breathing': 'Latihan napas sadar',
  'Plan tomorrow': 'Merencanakan hari esok',
  'Tidy one space': 'Merapikan satu area',
  'Weekly review': 'Evaluasi mingguan',
  'Meal prep': 'Persiapan makanan',
  'Budget check': 'Cek anggaran',
  'Workspace reset': 'Rapikan ruang kerja',
  'Sunday reset routine': 'Rutinitas reset hari Minggu',
  'Long walk session': 'Sesi jalan kaki panjang',
  'Deep clean zone': 'Bersih-bersih area khusus',
  'Call family or friend': 'Menghubungi keluarga atau teman',
  'Pay bills': 'Membayar tagihan',
  'Health checkpoint': 'Pemeriksaan kesehatan',
  'Learning milestone': 'Target belajar bulanan',
  'Digital backup': 'Cadangan data digital',
};
const DATA_STORE_KEYS = ['miaw-tracker.state.v1', 'miaw-tracker.jadwal.v1', 'miaw-tracker.tasks.v1', 'miaw-tracker.goals.v1', 'miaw-tracker.projects.v1', 'proj-' + 'tracker.projects.v1', 'miaw-tracker.notes.v1', 'miaw-tracker.daily-tasks.v1', 'miaw-tracker.daily-tasks.v1.routines', 'miaw-tracker.daily-tasks.v1.log', 'miaw-tracker.selfdev.v1', 'miaw-tracker.pomodoro.v1', 'miaw-tracker.reminders.v1', 'miaw-tracker.sync-base.v1', 'miaw-tracker.sync-base.v1.rev'];
const NAV_GROUP_OF = {
  task: 'activity', jadwal: 'activity',
  habits: 'goals', goals: 'goals', progress: 'goals', project: 'goals', 'project-task': 'goals',
  catatan: 'organization', dokumen: 'organization',
};
// Menu keuangan sudah dihapus. Akun lama bisa masih menyimpan salah satunya
// sebagai halaman terakhir, jadi alihkan ke dashboard.
const REMOVED_VIEWS = ['transaksi', 'akun', 'budget', 'tabungan', 'laporan-keuangan'];
function savedView(view) { return !view || REMOVED_VIEWS.includes(view) ? 'dashboard' : view; }
const PW_RULE_OK = 'Password memenuhi semua kriteria.';
const OAUTH_VERIFIER_KEY = 'miaw-tracker.oauth-verifier.v1';
const PW_RULE_LABELS = {
  len: 'Minimal 8 karakter',
  upper: 'Minimal 1 huruf besar (A-Z)',
  other: 'Minimal 1 angka / karakter non-huruf',
};
