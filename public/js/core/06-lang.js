// Tracker Daily — 06-lang.js
// Pemilihan bahasa EN/ID + mesin terjemahan DOM.
// Pendekatan: aplikasi merender teks Indonesia; saat EN aktif, satu lapisan
// pasca-render menerjemahkan text node & atribut memakai kamus I18N_EN
// (lihat 06b-i18n-dict.js). Tidak ada modul lain yang perlu diubah.
// Simbol: APP_LANG, LANG_KEY, t, applyLang, toggleLang, initLang, translateDom, watchI18n
'use strict';

const LANG_KEY = 'miaw-tracker.lang';

// Label chrome (dipakai langsung oleh renderShell/akun) — sumber kebenaran ganda
// dengan kamus DOM: kunci 'nav.*'/'page.*'/'acct.*'/'theme.*'.
const APP_STRINGS = {
  'nav.dashboard': { en: 'Home', id: 'Beranda' },
  'nav.month': { en: 'Monthly Tracker', id: 'Pelacakan Bulanan' },
  'nav.activity': { en: 'Activity', id: 'Aktivitas' },
  'nav.daily': { en: 'Daily activities', id: 'Kegiatan Harian' },
  'nav.jadwal': { en: 'Schedule', id: 'Jadwal' },
  'nav.goals': { en: 'Goals & Habits', id: 'Goals & Kebiasaan' },
  'nav.goals-sub': { en: 'Goals', id: 'Goals' },
  'nav.project': { en: 'Projects', id: 'Proyek' },
  'nav.project-task': { en: 'Project tasks', id: 'Tugas Proyek' },
  'nav.habit': { en: 'Habits', id: 'Kebiasaan' },
  'nav.selfdev': { en: 'Self-development', id: 'Pengembangan Diri' },
  'nav.organization': { en: 'Notes & Documents', id: 'Catatan & Dokumen' },
  'nav.notes': { en: 'Notes', id: 'Catatan' },
  'nav.docs': { en: 'Documents', id: 'Dokumen' },
  'nav.export': { en: 'Export & Reports', id: 'Ekspor & Laporan' },
  'nav.ai': { en: 'MiawAI', id: 'MiawAI' },
  'nav.account': { en: 'Account', id: 'Akun' },
  'bar.task': { en: 'Activities', id: 'Kegiatan' },
  'bar.menu': { en: 'Menu', id: 'Menu' },
  'page.login': { en: 'Sign in', id: 'Masuk' },
  'page.login-sub': { en: 'Login required to open the tracker', id: 'Login diperlukan untuk membuka tracker' },
  'page.dashboard': { en: 'Home', id: 'Beranda' },
  'page.dashboard-sub': { en: 'What matters today, all in one place', id: 'Yang penting hari ini, dalam satu halaman' },
  'page.habits': { en: 'Habits', id: 'Kebiasaan' },
  'page.account': { en: 'Account', id: 'Akun' },
  'page.account-sub': { en: 'Profile & security settings', id: 'Pengaturan profil dan keamanan' },
  'page.task': { en: 'Daily activities', id: 'Kegiatan Harian' },
  'page.task-sub': { en: 'Everything to do today', id: 'Semua yang perlu dikerjakan hari ini' },
  'page.jadwal': { en: 'Schedule', id: 'Jadwal' },
  'page.jadwal-sub': { en: 'Events with a date and time', id: 'Acara yang punya tanggal dan jam' },
  'page.progress': { en: 'Progress', id: 'Perkembangan' },
  'page.progress-sub': { en: 'Your consistency and growth', id: 'Konsistensi dan pertumbuhanmu' },
  'page.project': { en: 'Projects', id: 'Proyek' },
  'page.project-sub': { en: 'The work behind your goals', id: 'Pekerjaan untuk mencapai goal' },
  'page.project-task': { en: 'Project tasks', id: 'Tugas Proyek' },
  'page.project-task-sub': { en: 'All tasks from every project', id: 'Semua tugas dari tiap proyek' },
  'page.goals': { en: 'Goals', id: 'Goals' },
  'page.goals-sub': { en: 'Results you want to reach', id: 'Hasil yang ingin kamu capai' },
  'page.selfdev': { en: 'Self-development', id: 'Pengembangan Diri' },
  'page.selfdev-sub': { en: 'Pick a method and put it to work', id: 'Pilih satu metode, lalu langsung terapkan' },
  'page.notes': { en: 'Notes', id: 'Catatan' },
  'page.notes-sub': { en: 'Ideas, journals, and things to remember', id: 'Ide, jurnal, dan hal yang ingin diingat' },
  'page.docs': { en: 'Documents', id: 'Dokumen' },
  'page.docs-sub': { en: 'Important links and files', id: 'Tautan dan berkas penting' },
  'page.ai': { en: 'MiawAI', id: 'MiawAI' },
  'page.ai-sub': { en: 'AI assistant for your tracker', id: 'Asisten AI untuk tracker-mu' },
  'page.reports': { en: 'Export & Reports', id: 'Ekspor & Laporan' },
  'page.reports-sub': { en: 'Summary to download, plus data backup', id: 'Rangkuman untuk diunduh dan cadangan data' },
  'acct.profile': { en: 'Account Profile', id: 'Profil Akun' },
  'acct.profile-sub': { en: 'Data used to sign in and appear in the app.', id: 'Data yang dipakai untuk masuk dan tampil di aplikasi.' },
  'acct.name': { en: 'Name', id: 'Nama' },
  'acct.username': { en: 'Username', id: 'Username' },
  'acct.email': { en: 'Email in use', id: 'Email yang digunakan' },
  'acct.phone': { en: 'Phone Number', id: 'Nomor Telepon' },
  'acct.save': { en: 'Save Profile', id: 'Simpan Profil' },
  'acct.security': { en: 'Security', id: 'Keamanan' },
  'acct.security-sub': { en: 'Password used to sign in to this account.', id: 'Password digunakan untuk masuk ke akun ini.' },
  'acct.changepw': { en: 'Change Password', id: 'Ubah Password' },
  'acct.tutorial': { en: 'Tutorial', id: 'Tutorial' },
  'acct.tutorial-sub': { en: 'A short guide to filling in the tracker, from daily activities to reports.', id: 'Panduan singkat mengisi tracker, dari kegiatan harian sampai laporan.' },
  'acct.replay': { en: 'Replay Tutorial', id: 'Putar Ulang Tutorial' },
  'acct.appearance': { en: 'Appearance', id: 'Tampilan' },
  'acct.appearance-sub': { en: 'Pick a website theme that suits your taste. Choice is saved per device.', id: 'Pilih tema website sesuai selera. Pilihan tersimpan di perangkat ini.' },
  'theme.light': { en: 'Light Pastel', id: 'Pastel Terang' },
  'theme.dark': { en: 'Dark Pastel', id: 'Pastel Gelap' },
  'theme.ocean': { en: 'Ocean', id: 'Samudra' },
  'theme.sunset': { en: 'Sunset', id: 'Senja' },
  'theme.mono': { en: 'Neutral', id: 'Netral' },
  'theme.auto': { en: 'Follow device', id: 'Ikuti perangkat' },
};

let APP_LANG = 'id';
let i18nApplying = false;

function t(key) {
  const row = APP_STRINGS[key];
  if (!row) return key;
  return row[APP_LANG] || row.id || key;
}

/* ---------- kamus DOM (I18N_EN dari 06b-i18n-dict.js) ---------- */
function dictEn() {
  return (typeof I18N_EN === 'object' && I18N_EN) ? I18N_EN : {};
}

// Aturan pola untuk teks dinamis (angka + satuan). Dipakai SETELAH lapis kata.
const I18N_RULES = [
  [/^⚠️ (.+)$/, (m) => `⚠️ ${translateString(m[1])}`],
  [/^Masukkan kode yang dikirim ke (.+)\.$/i, (m) => `Enter the code we sent to ${m[1]}.`],
  [/^Kode belum masuk\? Tunggu (\d+) detik untuk kirim ulang\.$/i,
    (m) => `Code not received yet? Wait ${m[1]} second${m[1] === '1' ? '' : 's'} to resend.`],
  [/^Langkah (\d+) dari (\d+)$/i, 'Step $1 of $2'],
  [/^Belum ada kebiasaan di (.+)$/i, 'No habits in $1'],
  [/^Tidak ada hasil untuk (.+)$/i, 'No results for $1'],
  [/^Belum ada catatan untuk (.+)$/i, 'No notes for $1'],
  [/^Tidak ada hasil untuk “(.+)”\.$/i, 'No results for “$1”.'],
    [/^Target "(.+)" tercapai!$/i, (m) => `Target "${m[1]}" achieved!`],
  [/^Belum \((.+)\)$/i, 'None ($1)'],
  [/^Semua \((\d+)\)$/i, 'All ($1)'],
  [/^Kirim ulang \((\d+)\)$/i, 'Resend ($1)'],
  [/^Target "(.+)" dibuat\.$/i, 'Target "$1" created.'],
  [/^Kategori “(.+)” dibuat\.$/i, 'Category “$1” created.'],
  [/^(\d+) dokumen diimpor\.$/i, '$1 documents imported.'],
  [/^Kegiatan "(.+)" selesai hari ini\.$/i, 'Activity "$1" done for today.'],
  [/^Hapus semua centang (.+)\? Nama kebiasaan tetap disimpan\.$/i, (m) => `Clear all ticks for ${m[1]}? Habit names are kept.`],
  [/^Berkas terlalu besar \((.+)\)\. Maks 2 MB\.$/i, 'File too large ($1). Max 2 MB.'],
  [/^Hapus "(.+)" dari (.+)\?$/i, 'Delete "$1" from $2?'],
  [/^Hapus dokumen “(.+)”\?$/i, 'Delete document “$1”?'],
  [/^Sampai (\d.*)$/, (m) => `Until ${m[1]}`],
  [/^Lewat deadline$/, () => 'Past the deadline'],
  [/^(\d+)\/(\d+) langkah selesai \+ (\d+)\/(\d+) goal tanpa langkah$/, (m) => `${m[1]}/${m[2]} step${m[2] === '1' ? '' : 's'} done + ${m[3]}/${m[4]} goal${m[4] === '1' ? '' : 's'} without steps`],
  [/^Goal:$/, () => 'Goal:'],
  [/^Ringkasan (\S+ \d{4})$/, (m) => `${m[1]} summary`],
  [/^Tren Kebiasaan (\d{4})$/, (m) => `Habit trend ${m[1]}`],
  [/^Detail Bulan (\S+)$/, (m) => `${m[1]} in detail`],
  [/^Kebiasaan (January|February|March|April|May|June|July|August|September|October|November|December)$/, (m) => `${m[1]} habits`],
  [/^(\d+)\/(\d+) goal selesai$/, (m) => `${m[1]}/${m[2]} goals done`],
  [/^(\d+) goals?$/, (m) => `${m[1]} goal${m[1] === '1' ? '' : 's'}`],
  [/^([≤>]? ?[\d–]+) bulan(?: \u00b7 (\d+) goal)?$/, (m) => `${m[1]} month${m[1] === '1' ? '' : 's'}${m[2] ? ` \u00b7 ${m[2]} goal${m[2] === '1' ? '' : 's'}` : ''}`],
  [/^(\d+) ?\/ ?(\d+) (langkah|tugas|kegiatan)( selesai| hari ini)?((?: \u00b7 \d+%)?)$/, (m) => `${m[1]}/${m[2]} ${{ langkah: 'step', tugas: 'task', kegiatan: 'activit' }[m[3]]}${m[3] === 'kegiatan' ? (m[2] === '1' ? 'y' : 'ies') : (m[2] === '1' ? '' : 's')}${{ ' selesai': ' done', ' hari ini': ' today' }[m[4]] || ''}${m[5]}`],
  [/^(\d+)% dari periode ini$/, (m) => `${m[1]}% of this period`],
  [/^(\d+) belum selesai$/, (m) => `${m[1]} not done yet`],
  [/^(\d+) catatan total$/, (m) => `${m[1]} note${m[1] === '1' ? '' : 's'} in total`],
  [/^(.*?)Minggu (\d): (.+)$/, (m) => `${m[1]}Week ${m[2]}: ${m[3]}`],
  [/^Buka ([\uE000-\uE0FF].*)$/, (m) => `Open ${m[1]}`],
  [/^Hapus proyek "(.+)"\? Tugas di dalamnya tidak ikut terhapus\.$/i, (m) => `Delete project "${m[1]}"? Its tasks are not deleted.`],
  [/^Hapus tugas "(.+)"\?$/i, (m) => `Delete task "${m[1]}"?`],
  [/^Tugas "(.+)" dihapus\.$/i, (m) => `Task "${m[1]}" deleted.`],
  [/^Hapus kegiatan "(.+)"\?$/i, (m) => `Delete activity "${m[1]}"?`],
  [/^Hapus kegiatan berulang "(.+)" beserta riwayatnya\?$/i, (m) => `Delete repeating activity "${m[1]}" and its history?`],
  [/^Kegiatan "(.+)" dihapus\.$/i, (m) => `Activity "${m[1]}" deleted.`],
  [/^Kegiatan "(.+)" dibatalkan\.$/i, (m) => `Activity "${m[1]}" undone.`],
  [/^Hapus dokumen “(.+)”\? Berkas yang tersimpan ikut terhapus\.$/i, (m) => `Delete document “${m[1]}”? The saved file is deleted too.`],
  [/^Hapus kategori “(.+)”\?(?: (\d+) dokumen di dalamnya dipindah ke Referensi\.)?$/i, (m) => `Delete category “${m[1]}”?${m[2] ? ` Its ${m[2]} documents move to References.` : ''}`],
  [/^Dipindahkan ke “(.+)”\.$/i, (m) => `Moved to “${m[1]}”.`],
  [/^(\d+) langkah belum selesai dan akan ikut ditandai selesai\. Lanjutkan\?$/i, (m) => `${m[1]} unfinished steps will be marked as done too. Continue?`],
  [/^Pulihkan cadangan tanggal (.+)\? Isinya digabung dengan data yang ada sekarang\.$/i, (m) => `Restore the backup from ${m[1]}? It is merged with your current data.`],
  [/^(\d+) kegiatan dipindah ke hari ini\.$/i, (m) => `${m[1]} activit${m[1] === '1' ? 'y' : 'ies'} moved to today.`],
  [/^(\d+) kebiasaan disalin dari (.+)\.$/i, (m) => `${m[1]} habits copied from ${m[2]}.`],
  // riwayat proyek tersimpan dalam bahasa Indonesia
  [/^(Task|Milestone|Langkah|Link) "(.+)" (ditambahkan|dihapus|diubah|selesai|dibuka lagi)$/i, (m) => `${{ langkah: 'Step' }[m[1].toLowerCase()] || m[1]} "${m[2]}" ${{ ditambahkan: 'added', dihapus: 'deleted', diubah: 'edited', selesai: 'done' }[m[3].toLowerCase()] || 'reopened'}`],
  [/^Mulai (\d.+)$/i, (m) => `From ${m[1]}`],
  [/^Status diubah ke (.+)$/i, (m) => `Status changed to ${translateString(m[1])}`],
  [/^Status proyek: (.+)$/i, (m) => `Project status: ${translateString(m[1])}`],
  [/^(\d+) lagi$/i, (m) => `${m[1]} to go`],
  [/^(\d+)\/(\d+) centang$/i, (m) => `${m[1]}/${m[2]} ticks`],
  [/^(\d+)% \((\d+)\/(\d+) centang\)$/i, (m) => `${m[1]}% (${m[2]}/${m[3]} ticks)`],
  [/^Salin dari (.+)$/i, (m) => `Copy from ${m[1]}`],
  [/^Setiap bulan dimulai dengan lembar baru\. Kamu punya (\d+) kebiasaan di (.+)\. Mau dipakai lagi\?$/i, (m) => `Each month starts with a fresh sheet. You have ${m[1]} habits in ${m[2]}. Use them again?`],
  [/^(\d+) dari (\d+) selesai hari ini$/i, (m) => `${m[1]} of ${m[2]} done today`],
  [/^Tandai selesai: (.+)$/i, (m) => `Mark as done: ${m[1]}`],
  [/^Lihat semua \((\d+)\)$/i, (m) => `View all (${m[1]})`],
  [/^(\d+)(?: kegiatan)? terlewat$/i, (m) => `${m[1]} missed`],
  [/^(\d+)x beruntun$/i, (m) => `${m[1]} in a row`],
  [/^Salin (\d+) kebiasaan dari (.+) ke (.+)\?$/i, (m) => `Copy ${m[1]} habits from ${m[2]} to ${m[3]}?`],
  [/^(?:(\d+) kebiasaan sudah ada di bulan tujuan dan akan dilewati\. )?Centangnya tidak ikut disalin\.$/i, (m) => `${m[1] ? `${m[1]} habits already exist in that month and are skipped. ` : ''}Ticks are not copied.`],
  [/^Miaw-keren! (\d+) kebiasaan disalin ke (.+?)\.(?: (\d+) dilewati.*)?$/i, (m) => `Miaw-nice! ${m[1]} habits copied to ${m[2]}.${m[3] ? ` ${m[3]} skipped (already there).` : ''}`],
  [/^Salin ke (.+)$/i, (m) => `Copy to ${m[1]}`],
  [/^Salin (\d+) Kebiasaan$/i, (m) => `Copy ${m[1]} habit${m[1] === '1' ? '' : 's'}`],
  [/^(.+) \u00b7 Tanpa deskripsi$/, (m) => `${m[1]} \u00b7 No description`],
  [/^(.+) \u00b7 Jangka (Pendek|Menengah|Panjang)$/, (m) => `${m[1]} \u00b7 ${{ Pendek: 'Short', Menengah: 'Medium', Panjang: 'Long' }[m[2]]} term`],
  [/^Strip tingkat penyelesaian harian (.+)$/i, 'Daily completion for $1'],
  [/^(\d+) kebiasaan harian masuk rumus harian$/i, '$1 daily habits count toward the daily formula'],
  [/^Hapus jadwal "(.+)"\?$/i, 'Delete event "$1"?'],
  [/^Untuk akun (.+)\. Setelah disimpan kamu langsung masuk\.$/i, 'For $1. You’ll be signed in right after saving.'],
  [/^Lewat (\d+) hari$/i, '$1 days overdue'],
  [/^nilai (.+) dari (.+) poin$/i, 'value $1 of $2 points'],
  [/^tugas \((\d+)\)$/i, 'tasks ($1)'],
  [/^(.+)% dari$/i, '$1% of'],
  [/^Baru \((\d+) hari(?:s)?\)$/i, (m) => `New (${m[1]} days)`],
  [/^Diperbarui (\d+) jam lalu$/i, (m) => `Last updated ${m[1]} hour${m[1] === '1' ? '' : 's'} ago`],
  [/^Diperbarui (\d+) hari lalu$/i, (m) => `Last updated ${m[1]} day${m[1] === '1' ? '' : 's'} ago`],
  [/^Diperbarui (\d+) menit lalu$/i, (m) => `Last updated ${m[1]} minute${m[1] === '1' ? '' : 's'} ago`],
  [/^Diperbarui (.+)$/i, 'Last updated $1'],
  [/^(?:Kebiasaan|Habits) paling konsisten \((.+)\)$/i, 'Most consistent habits ($1)'],
  [/^(\d+) hari lalu$/i, (m) => `${m[1]} day${m[1] === '1' ? '' : 's'} ago`],
  [/^(\d+) hari sebelum$/i, '$1 day before'],
  [/^(\d+) jam(?: (\d+) mnt)?$/i, (m) => (m[2] ? `${m[1]}h ${m[2]}m` : `${m[1]}h`)],
  [/^(\d+) mnt$/i, (m) => `${m[1]}m`],
  [/^(\d+) menit sebelum$/i, '$1 minutes before'],
  [/^(\d+) dari (\d+)$/, '$1 of $2'],
  [/^Sisa (\d+) hari$/i, '$1 days left'],
  [/^(\d+) Kebiasaan Harian Paling Konsisten$/i, '$1 Most Consistent Daily Habits'],
  [/^(\d+) Kebiasaan Harian yang Perlu Ditingkatkan$/i, '$1 Daily Habits Needing Improvement'],
  [/^Isi laporan mengikuti data tiap menu pada periode (.+)\.$/i, 'Report content follows each menu\u2019s data for the period $1.'],
  [/^(\d+) September 2026: nilai (\d+) \((\d+) dari (\d+) poin\)$/i, '$1 September 2026: value $2 ($3 of $4 points)'],
  [/^Prioritas (tinggi|sedang|rendah): (\d+) (?:tugas|tasks?|todos?) \((.+)\)$/i, (m) => `Priority ${m[1] === 'tinggi' ? 'high' : m[1] === 'sedang' ? 'medium' : 'low'}: ${m[2]} task${m[2] === '1' ? '' : 's'} (${m[3]})`],
  [/^(\d+) target aktif\/selesai \u00b7 (\d+) tercapai$/i, '$1 active/completed targets \u00b7 $2 achieved'],
];

// Lapis 2 — kamus kata/frasa untuk teks dinamis hasil interpolasi
// ("0 dari 280 poin harian", "1 September — belum ada transaksi").
// Frasa lebih panjang menang; hanya diterapkan pada string yang tampak UI
// (mengandung angka, pendek, atau ≥2 kata cocok) agar konten pengguna utuh.
const I18N_WORDS = {
  'belum ada': 'no', 'tidak ada': 'no', 'hari lalu': 'days ago', 'jam lalu': 'hours ago',
  'menit lalu': 'minutes ago', 'hari lagi': 'days left', 'hari masuk': 'days in',
  'hari keluar': 'days out', 'terbesar': 'largest', 'kegiatan hari ini': 'activities today',
  'kegiatan bulan ini': 'activities this month', 'kebiasaan harian': 'daily habits',
  'kebiasaan aktif': 'active habits', 'poin harian': 'daily points', 'poin selesai': 'points completed',
  'poin didapat': 'points earned', 'task selesai': 'tasks done', 'target aktif': 'active targets',
  'goals aktif': 'active goals', 'blok data': 'data blocks',
  'bulan lalu': 'last month', 'bulan ini': 'this month', 'hari ini': 'today', 'tahun ini': 'this year',
  'minggu ini': 'this week', 'rutinitas': 'routines', 'kegiatan': 'activities', 'kebiasaan': 'habits',
  'milestone': 'milestones', 'langkah': 'steps', 'task': 'tasks', 'poin': 'points',
  'slot': 'slots', 'target': 'targets', 'goal': 'goals', 'catatan': 'notes', 'dokumen': 'documents',
  'jadwal': 'schedules', 'bulan': 'months', 'tahun': 'years', 'kategori': 'categories',
  'tercapai': 'achieved', 'aktif': 'active', 'selesai': 'done', 'dari': 'of', 'dan': 'and',
  'masuk': 'in', 'keluar': 'out', 'tugas': 'tasks',
  'hari': 'days', 'jam': 'hours', 'menit': 'minutes', 'minggu': 'weeks', 'skor': 'score',
  'buka': 'open', 'lihat': 'view', 'pilih': 'pick', 'belum': 'not yet', 'dengan': 'with', 'tambah': 'add',
  'periode ini': 'this period',
  'bulan depan': 'next month',
  'ringkasan': 'summary', 'capaian': 'achievement',
  'tanggal': 'date', 'fokus': 'focus', 'ini': 'this', 'tinggi': 'high', 'sedang': 'medium', 'rendah': 'low',
  // kategori (label tampilan; nilai tersimpan tidak diubah)
  'makanan': 'food', 'transportasi': 'transport', 'belanja': 'shopping', 'tagihan': 'bills',
  'hiburan': 'entertainment', 'gaji': 'salary', 'kesehatan': 'health', 'pendidikan': 'education',
  'lainnya': 'other', 'kebutuhan pokok': 'essentials', 'umum': 'general', 'pribadi': 'personal',
  'karier': 'career', 'keuangan': 'finance', 'bisnis': 'business', 'belajar': 'study',
  'liburan': 'holiday', 'jurnal': 'journal', 'referensi': 'references', 'proyek': 'project',
  'laporan': 'report',
  'diperbarui': 'last updated', 'paling konsisten': 'most consistent',
  'umum': 'general', 'kemarin': 'yesterday', 'terakhir': 'last', 'rata-rata': 'average',
  'rekap': 'recap', 'kuliah': 'lecture', 'pekerjaan': 'work', 'diarsipkan': 'archived',
  'siap diunduh': 'ready to download', 'pada': 'at',
  // hari & sapaan
  'senin': 'Monday', 'selasa': 'Tuesday', 'rabu': 'Wednesday', 'kamis': 'Thursday',
  'jumat': 'Friday', 'sabtu': 'Saturday', 'minggu': 'weeks', 'min': 'Sun', 'sen': 'Mon',
  'sel': 'Tue', 'rab': 'Wed', 'kam': 'Thu', 'jum': 'Fri', 'sab': 'Sat',
  'selamat pagi': 'good morning', 'selamat siang': 'good afternoon',
  'selamat sore': 'good evening', 'selamat malam': 'good night',
  'masih berjalan': 'still active',
  'per bulan': 'per month', 'per hari': 'per day',
};

function escapeRx(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function matchCase(src, out) {
  if (!src || !out) return out;
  if (src === src.toUpperCase() && src !== src.toLowerCase()) return out.toUpperCase();
  if (src[0] === src[0].toUpperCase()) return out[0].toUpperCase() + out.slice(1);
  return out;
}

const I18N_WORD_KEYS = Object.keys(I18N_WORDS).sort((a, b) => b.length - a.length);

// Bentuk tunggal untuk hasil terjemahan (dipakai setelah angka 1).
const EN_SINGULAR = {
  tasks: 'task', points: 'point', days: 'day', months: 'month', years: 'year',
  weeks: 'week', hours: 'hour', minutes: 'minute', slots: 'slot', milestones: 'milestone', steps: 'step',
  activities: 'activity', routines: 'routine', habits: 'habit',
  notes: 'note', documents: 'document', targets: 'target', goals: 'goal', reports: 'report',
  categories: 'category', schedules: 'schedule', lines: 'line', projects: 'project',
};

// Terjemahan tingkat kata: null bila tak ada yang cocok.
// Spasi/newline dinormalkan lebih dulu supaya frasa ("kegiatan hari ini")
// tetap cocok walau di DOM terpecah baris.
function translateWords(raw) {
  const s = raw.replace(/\s+/g, ' ');
  let out = s;
  let hits = 0;
  for (const key of I18N_WORD_KEYS) {
    const rx = new RegExp('(^|[^\\p{L}])(' + escapeRx(key) + ')(?![\\p{L}])', 'giu');
    out = out.replace(rx, (m, pre, word) => { hits += 1; return pre + matchCase(word, I18N_WORDS[key]); });
  }
  if (!hits || out === s) return null;
  // Bentuk tunggal setelah angka 1 ("1 tasks" -> "1 task", "1 days" -> "1 day").
  out = out.replace(/(^|[^\p{L}])1\s+([A-Za-z]+)/gu, (m, pre, w) => {
    const sing = EN_SINGULAR[w.toLowerCase()];
    return sing ? pre + '1 ' + matchCase(w, sing) : m;
  });
  // Kalimat panjang (prosa pengguna: catatan, deskripsi goal/project) dibiarkan utuh —
  // hanya UI pendek/berangka yang diterjemahkan tingkat kata.
  const words = s.split(/\s+/).length;
  if (words > 8 && s.length > 60) return null;
  if (/\d/.test(s) || s.length <= 30 || hits >= 2) return out;
  return null;
}

function translateString(s) {
  if (!s) return s;
  const own = protectUserText(s);
  if (!own) return translateUi(s);
  if (own.whole) return s;
  return translateUi(own.text).replace(/[\uE000-\uE0FF]/g, (c) => own.kept[c.charCodeAt(0) - 0xE000]);
}

// Tulisan pengguna (judul, nama, isi) tidak pernah diterjemahkan. Semua teksnya
// diindeks menurut kata pertama; indeks dibuat ulang hanya bila datanya berubah.
const USER_TEXT_FIELDS = new Set(['title', 'name', 'text', 'description', 'desc', 'notes', 'note', 'memo', 'content']);
const USER_LABEL_FIELDS = new Set(['category', 'project', 'tag', 'tags']);
const USER_TEXT_SKIP = new Set(['activity', 'transactions', 'accounts', 'budgets', 'savings', 'savingsTx', 'repHist', 'deleted', 'slots']);
let userTextCache = { sig: null, index: new Map() };

function userTextIndex() {
  const raws = [GOALS_STORE_KEY, PROJ_STORE_KEY, DAILY_TASK_STORE_KEY, JADWAL_STORE_KEY, NOTES_STORE_KEY, SELFDEV_STORE_KEY, STORAGE_KEY].map((key) => storeRead(key) || '');
  if (userTextCache.sig && raws.every((raw, i) => raw === userTextCache.sig[i])) return userTextCache.index;
  const dict = dictEn();
  const index = new Map();
  const add = (value, isLabel) => {
    const flat = String(value).replace(/\s+/g, ' ').trim();
    if (!flat || flat.length > 200) return;
    const known = Boolean(dict[flat] || I18N_WORDS[flat.toLowerCase()]);
    // label bawaan (kategori) dan isi contoh mode lokal tetap diterjemahkan
    if (known && (isLabel || demoSeedEnabled())) return;
    const first = flat.match(/[\p{L}\p{N}]+/u);
    if (!first) return;
    const list = index.get(first[0].toLowerCase()) || [];
    if (!list.some((x) => x.flat === flat)) list.push({ flat, known });
    index.set(first[0].toLowerCase(), list);
  };
  const walk = (node) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!node || typeof node !== 'object') return;
    Object.entries(node).forEach(([key, value]) => {
      if (USER_TEXT_SKIP.has(key)) return;
      if (typeof value === 'string') {
        if (USER_TEXT_FIELDS.has(key)) add(value, false);
        else if (USER_LABEL_FIELDS.has(key)) add(value, true);
      } else walk(value);
    });
  };
  raws.forEach((raw) => { try { walk(JSON.parse(raw || 'null')); } catch { /* data rusak: abaikan */ } });
  index.forEach((list) => list.sort((a, b) => b.flat.length - a.flat.length));
  userTextCache = { sig: raws, index };
  return index;
}

// null: tidak ada tulisan pengguna · { whole } : seluruhnya milik pengguna ·
// { text, kept } : bagian milik pengguna diganti penanda selama penerjemahan.
function protectUserText(s) {
  const index = userTextIndex();
  if (!index.size) return null;
  let text = s.replace(/\s+/g, ' ').trim();
  const kept = [];
  for (const word of new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])) {
    for (const { flat, known } of index.get(word) || []) {
      if (flat === text) return { whole: true };
      if (known || flat.length < 3 || kept.length > 200) continue;
      const rx = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRx(flat)}(?![\\p{L}\\p{N}])`, 'gu');
      if (!rx.test(text)) continue;
      const mark = String.fromCharCode(0xE000 + kept.length);
      kept.push(flat);
      text = text.replace(rx, (m, pre) => pre + mark);
    }
  }
  if (!kept.length) return null;
  const lead = s.match(/^\s*/)[0];
  const tail = s.match(/\s*$/)[0];
  return { text: lead + text + tail, kept };
}

function translateUi(s) {
  const dict = dictEn();
  const trimmed = s.trim();
  if (!trimmed) return s;
  const lead = s.match(/^\s*/)[0];
  const tail = s.match(/\s*$/)[0];
  const flat = trimmed.replace(/\s+/g, ' ');

  // Lapis 1 — kecocokan persis (teks utuh maupun versi spasi-dinormalkan).
  const hit = dict[trimmed] || dict[flat];
  if (hit) return lead + hit + tail;

  // Prefix simbol/emoji ("💡 3 target ...", "🧾 Rekap ...") dipisah supaya
  // aturan berpola tetap cocok; simbolnya ditempel ulang apa adanya.
  const symMatch = flat.match(/^[^\p{L}\p{N}]+/u);
  const symLead = symMatch ? symMatch[0] : '';
  const body = symLead ? flat.slice(symLead.length).trim() : flat;

  const coreOut = translateCore(body, dict);
  if (coreOut) return lead + symLead + coreOut + tail;

  // Lapis terakhir — kamus kata atas teks utuh (termasuk prefix simbol).
  const worded = translateWords(flat);
  if (worded) return lead + worded + tail;
  return s;
}

// Terjemahkan satu potongan tanpa prefix simbol: panah → aturan pola → kata.
function translateCore(text, dict) {
  if (!text) return null;

  // Panah "→" yang ditempel template (`${cta} →`) berada di luar kamus.
  const arrow = text.match(/\s*→$/);
  if (arrow) {
    const core = text.slice(0, arrow.index).trim();
    const coreHit = dict[core] || translateWords(core);
    if (coreHit) return coreHit + ' →';
  }

  const exact = dict[text];
  if (exact) return exact;

  // Aturan pola (angka/satuan/tanggal) dijalankan SEBELUM kamus kata supaya
  // kalimat berformat tetap utuh (mis. "Diperbarui 3 jam lalu").
  for (const [rx, rep] of I18N_RULES) {
    const m = text.match(rx);
    if (m) {
      // Aturan berbentuk fungsi dianggap hasil final (tidak dilewatkan kamus
      // kata lagi, supaya kata yang sama di dua bahasa tidak pluralisasi ulang).
      if (typeof rep === 'function') return rep(m);
      return translateWords(text.replace(rx, rep)) || text.replace(rx, rep);
    }
  }

  return translateWords(text);
}

const I18N_SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'SVG', 'PATH', 'CANVAS']);
const I18N_ATTRS = ['placeholder', 'title', 'aria-label'];
const i18nDone = new WeakMap(); // hasil terakhir per node, supaya tidak diterjemahkan dua kali

function i18nSkipNode(el) {
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    if (I18N_SKIP_TAGS.has(n.tagName)) return true;
    if (n.dataset && n.dataset.noI18n !== undefined) return true;
    if (n.isContentEditable) return true;
  }
  return false;
}

// Terjemahkan seluruh text node + atribut di dalam root (default: <body>).
function translateDom(root) {
  const scope = root || document.body;
  if (!scope || APP_LANG !== 'en') return;
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  let node = walker.nextNode();
  while (node) {
    if (!i18nSkipNode(node.parentElement)) nodes.push(node);
    node = walker.nextNode();
  }
  const dict = dictEn();
  if (!Object.keys(dict).length) return;
  i18nApplying = true;
  try {
    for (const n of nodes) {
      if (i18nDone.get(n) === n.nodeValue) continue;
      const out = translateString(n.nodeValue);
      if (out !== n.nodeValue) n.nodeValue = out;
      i18nDone.set(n, out);
    }
    const els = scope.querySelectorAll('[placeholder],[title],[aria-label]');
    els.forEach((el) => {
      if (i18nSkipNode(el.tagName === 'TEXTAREA' ? el.parentElement : el)) return; // isi textarea milik pengguna, placeholder-nya bukan
      I18N_ATTRS.forEach((a) => {
        const v = el.getAttribute(a);
        const done = i18nDone.get(el) || {};
        if (!v || done[a] === v) return;
        const out = translateString(v);
        if (out !== v) el.setAttribute(a, out);
        i18nDone.set(el, { ...done, [a]: out });
      });
    });
  } finally {
    i18nApplying = false;
  }
}

// Format tanggal mengikuti bahasa yang sedang aktif.
function dateLocale() { return APP_LANG === 'en' ? 'en-GB' : 'id-ID'; }

// "5 mnt lalu", "1 hari lalu" / "5 minutes ago", "1 day ago"
function agoText(count, unit) {
  if (APP_LANG !== 'en') return `${count} ${unit} lalu`;
  return `${count} ${{ jam: 'hour', hari: 'day' }[unit] || 'minute'}${count === 1 ? '' : 's'} ago`;
}

function justNowText() { return APP_LANG === 'en' ? 'just now' : 'baru saja'; }

// Dialog konfirmasi memakai bahasa yang sedang aktif.
function askConfirm(text) {
  return window.confirm(APP_LANG === 'en' ? text.split('\n').map(translateString).join('\n') : text);
}

let i18nObserver = null;
// Amati perubahan DOM (render ulang modul, toast, modal) lalu terjemahkan.
// Mutasi yang tiba saat pass terjemahan lain berjalan TIDAK dibuang — antre
// dan diproses di frame berikutnya, supaya node hasil render ulang tidak lolos.
function watchI18n() {
  if (i18nObserver) return;
  const pending = new Set();
  const flush = () => {
    i18nApplying = false;
    const batch = [...pending];
    pending.clear();
    batch.forEach((el) => { if (el.isConnected) translateDom(el); });
  };
  i18nObserver = new MutationObserver((records) => {
    if (APP_LANG !== 'en') return;
    records.forEach((r) => {
      if (r.type === 'characterData') { if (r.target.parentElement) pending.add(r.target.parentElement); return; }
      r.addedNodes.forEach((n) => {
        if (n.nodeType === 1) pending.add(n);
        else if (n.nodeType === 3 && n.parentElement) pending.add(n.parentElement);
      });
    });
    if (!pending.size) return;
    // Diterjemahkan langsung (microtask) — requestAnimationFrame bisa tertunda
    // atau tidak jalan sama sekali saat tab tidak aktif, sehingga overlay/dialog
    // (mis. tutorial) tampil tanpa terjemahan.
    flush();
  });
  i18nObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function applyLang(lang) {
  APP_LANG = lang === 'en' ? 'en' : 'id';
  localStorage.setItem(LANG_KEY, APP_LANG);
  document.documentElement.lang = APP_LANG;
  // Nama bulan ikut bahasa (MONTHS dipakai lintas modul).
  if (typeof MONTHS_ID !== 'undefined' && typeof MONTHS_EN !== 'undefined') {
    MONTHS = APP_LANG === 'en' ? MONTHS_EN : MONTHS_ID;
  }
}

function toggleLang() {
  applyLang(APP_LANG === 'id' ? 'en' : 'id');
}

function initLang() {
  const saved = localStorage.getItem(LANG_KEY);
  APP_LANG = saved === 'en' ? 'en' : 'id';
  document.documentElement.lang = APP_LANG;
  if (typeof MONTHS_ID !== 'undefined' && typeof MONTHS_EN !== 'undefined') {
    MONTHS = APP_LANG === 'en' ? MONTHS_EN : MONTHS_ID;
  }
  watchI18n();
}
