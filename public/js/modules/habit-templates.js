// Tracker Daily — habit-templates
// Contoh kebiasaan siap pakai per kategori (Kesehatan … Rumah) di halaman Kebiasaan: pilih beberapa,
// lalu tambahkan sekaligus. Tampil sendiri bila bulan ini masih kosong; selain itu lewat tombol.
// Tombolnya memakai data-habit-tpl (open, cat, pick, add); jadwalnya disimpan lewat createHabit().
// Teks berpasangan [Indonesia, Inggris], dipilih lewat sdT() (self-dev.js).
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

// often: daily | weekly | monthly; days seperti habit.days (0 = Minggu, atau tanggal 1–31)
const HABIT_TEMPLATES = [
  {
    id: 'sehat', name: ['Kesehatan', 'Health'], items: [
      { name: ['Minum air putih 1,5 liter', 'Drink 1.5 litres of water'], often: 'daily', times: ['06:00', '09:00', '12:00', '15:00', '18:00', '20:00'] },
      { name: ['Olahraga 30 menit', 'Exercise for 30 minutes'], often: 'weekly', days: [1, 3, 5], times: ['16:30'] },
      { name: ['Jalan kaki 15 menit', 'Walk for 15 minutes'], often: 'daily', times: ['06:15'] },
      { name: ['Sarapan', 'Eat breakfast'], often: 'daily', times: ['07:00'] },
      { name: ['Makan sayur dan buah', 'Eat vegetables and fruit'], often: 'daily', times: ['12:30'] },
      { name: ['Sikat gigi pagi dan malam', 'Brush teeth morning and night'], often: 'daily', times: ['06:30', '21:30'] },
      { name: ['Tidur sebelum jam 22.00', 'Sleep before 10 pm'], often: 'daily', times: ['21:45'] },
      { name: ['Timbang berat badan', 'Check my weight'], often: 'weekly', days: [0], times: ['06:30'] },
    ],
  },
  {
    id: 'ibadah', name: ['Ibadah', 'Worship'], items: [
      { name: ['Salat lima waktu', 'Five daily prayers'], often: 'daily', times: ['04:45', '12:00', '15:15', '18:00', '19:15'], note: ['Jamnya perkiraan, sesuaikan dengan kotamu.', 'Times are approximate, adjust them to your city.'] },
      { name: ['Baca Al-Qur’an', 'Read the Qur’an'], often: 'daily', times: ['05:15'] },
      { name: ['Salat Duha', 'Duha prayer'], often: 'daily', times: ['08:00'] },
      { name: ['Salat Tahajud', 'Tahajjud prayer'], often: 'daily', times: ['03:30'] },
      { name: ['Puasa Senin dan Kamis', 'Fast on Monday and Thursday'], often: 'weekly', days: [1, 4], times: ['03:45'] },
      { name: ['Sedekah', 'Give to charity'], often: 'weekly', days: [5], times: ['07:30'] },
      { name: ['Ibadah mingguan', 'Weekly worship'], often: 'weekly', days: [0], times: ['08:00'] },
      { name: ['Berdoa sebelum tidur', 'Pray before sleep'], often: 'daily', times: ['21:30'] },
    ],
  },
  {
    id: 'belajar', name: ['Belajar', 'Learning'], items: [
      { name: ['Baca buku 20 menit', 'Read a book for 20 minutes'], often: 'daily', times: ['20:00'] },
      { name: ['Belajar bahasa asing 15 menit', 'Learn a language for 15 minutes'], often: 'daily', times: ['19:30'] },
      { name: ['Belajar keterampilan baru', 'Learn a new skill'], often: 'weekly', days: [6, 0], times: ['09:00'] },
      { name: ['Ulangi pelajaran hari ini', 'Review today’s lesson'], often: 'weekly', days: [1, 2, 3, 4, 5], times: ['19:00'] },
      { name: ['Tulis hal baru yang dipelajari', 'Write down what I learned'], often: 'weekly', days: [5], times: ['20:30'] },
    ],
  },
  {
    id: 'kerja', name: ['Kerja dan fokus', 'Work and focus'], items: [
      { name: ['Tulis 3 tugas terpenting', 'Write my 3 most important tasks'], often: 'weekly', days: [1, 2, 3, 4, 5], times: ['08:00'] },
      { name: ['Kerja fokus 25 menit tanpa HP', 'Focus for 25 minutes without my phone'], often: 'weekly', days: [1, 2, 3, 4, 5], times: ['09:00'] },
      { name: ['Balas pesan dan email', 'Reply to messages and email'], often: 'weekly', days: [1, 2, 3, 4, 5], times: ['10:30', '15:30'] },
      { name: ['Rapikan meja kerja', 'Tidy my desk'], often: 'weekly', days: [5], times: ['16:30'] },
      { name: ['Evaluasi minggu ini', 'Review my week'], often: 'weekly', days: [5], times: ['16:00'] },
      { name: ['Cadangkan berkas penting', 'Back up important files'], often: 'monthly', days: [1], times: ['10:00'] },
    ],
  },
  {
    id: 'pikiran', name: ['Pikiran dan istirahat', 'Mind and rest'], items: [
      { name: ['Tulis jurnal 5 menit', 'Write a journal for 5 minutes'], often: 'daily', times: ['21:00'] },
      { name: ['Catat 3 hal yang disyukuri', 'Write 3 things I am grateful for'], often: 'daily', times: ['21:15'] },
      { name: ['Tarik napas tenang 5 menit', 'Breathe calmly for 5 minutes'], often: 'daily', times: ['12:45'] },
      { name: ['Tanpa HP sebelum tidur', 'No phone before sleep'], often: 'daily', times: ['21:00'] },
      { name: ['Libur media sosial', 'A day off social media'], often: 'weekly', days: [0], times: ['08:00'] },
      { name: ['Waktu untuk hobi', 'Time for my hobby'], often: 'weekly', days: [6], times: ['15:00'] },
    ],
  },
  {
    id: 'keluarga', name: ['Keluarga dan teman', 'Family and friends'], items: [
      { name: ['Makan bersama keluarga', 'Eat with my family'], often: 'daily', times: ['18:30'] },
      { name: ['Main bersama anak 20 menit', 'Play with my child for 20 minutes'], often: 'daily', times: ['17:00'] },
      { name: ['Telepon orang tua', 'Call my parents'], often: 'weekly', days: [3, 0], times: ['19:00'] },
      { name: ['Sapa teman lama', 'Say hi to an old friend'], often: 'monthly', days: [1, 15], times: ['19:30'] },
    ],
  },
  {
    id: 'rumah', name: ['Rumah', 'Home'], items: [
      { name: ['Rapikan tempat tidur', 'Make the bed'], often: 'daily', times: ['06:00'] },
      { name: ['Cuci piring', 'Wash the dishes'], often: 'daily', times: ['19:45'] },
      { name: ['Sapu dan pel lantai', 'Sweep and mop the floor'], often: 'weekly', days: [1, 4], times: ['07:00'] },
      { name: ['Cuci baju', 'Do the laundry'], often: 'weekly', days: [3, 6], times: ['07:00'] },
      { name: ['Buang sampah', 'Take out the trash'], often: 'weekly', days: [2, 5], times: ['06:30'] },
      { name: ['Siram tanaman', 'Water the plants'], often: 'daily', times: ['16:30'] },
      { name: ['Bersihkan kamar mandi', 'Clean the bathroom'], often: 'weekly', days: [0], times: ['09:00'] },
      { name: ['Kerja bakti', 'Neighbourhood clean-up'], often: 'weekly', days: [0], times: ['07:00'] },
      { name: ['Ganti seprai', 'Change the bed sheets'], often: 'monthly', days: [1, 15], times: ['08:00'] },
    ],
  },
];

let habitTplOpen = null;           // null = ikuti keadaan: terbuka bila belum pernah punya kebiasaan
let habitTplCat = HABIT_TEMPLATES[0].id;
let habitTplPicked = new Set();    // "<kategori>|<urutan>"

function habitTplOf(key) {
  const [cat, index] = key.split('|');
  return HABIT_TEMPLATES.find((c) => c.id === cat)?.items[Number(index)];
}

// Nama yang sudah ada di bulan yang sedang dibuka, supaya contoh yang sama tidak masuk dua kali.
function habitTplTaken() {
  const { year, monthIndex } = habitPeriod();
  return new Set(getAllHabits(ensureMonth(year, monthIndex), true).map((habit) => habit.name.toLowerCase()));
}

function habitTplRow(item, key, taken) {
  const has = item.name.some((name) => taken.has(name.toLowerCase()));
  const plan = { day: item.days?.[0], days: item.days, time: item.times[0], times: item.times };
  const when = has ? sdT(['Sudah ada di daftarmu', 'Already in your list'])
    : `${item.often === 'daily' ? `${sdT(['Setiap hari', 'Every day'])}, ` : ''}${habitScheduleText(plan, item.often)}`;
  return `<li><label class="habit-tpl-item${has ? ' is-taken' : ''}">
      <input type="checkbox" class="habit-today-check" data-habit-tpl="pick" data-key="${key}" ${has || habitTplPicked.has(key) ? 'checked' : ''} ${has ? 'disabled' : ''} />
      ${habitArt(item.name[0], 'habit-art')}
      <span><b>${sdT(item.name)}</b><small>${escapeHtml(when)}</small>${item.note && !has ? `<small>${sdT(item.note)}</small>` : ''}</span>
    </label></li>`;
}

// fresh = belum pernah punya kebiasaan, jadi contohnya langsung terbuka.
function habitTemplatesHtml(fresh) {
  const open = habitTplOpen === null ? fresh : habitTplOpen;
  if (!open) {
    return `<section class="habit-tpl-closed" data-no-i18n>
      <button type="button" class="secondary-button" data-habit-tpl="open">${uiIcon('sparkle')} ${sdT(['Pilih dari contoh kebiasaan', 'Pick from sample habits'])}</button>
    </section>`;
  }
  const taken = habitTplTaken();
  const cat = HABIT_TEMPLATES.find((c) => c.id === habitTplCat);
  const count = habitTplPicked.size;
  return `<section class="panel habit-tpl" data-no-i18n aria-labelledby="habitTplTitle">
      <div class="habit-tpl-head">
        <h2 id="habitTplTitle">${sdT(['Contoh kebiasaan', 'Sample habits'])}</h2>
        ${fresh ? '' : `<button type="button" class="icon-action" data-habit-tpl="open" aria-label="${sdT(['Tutup contoh', 'Close samples'])}">${uiIcon('close')}</button>`}
        <p>${sdT(['Centang yang ingin kamu mulai. Jam, hari, dan namanya bisa diubah nanti.', 'Tick the ones you want to start. You can change the time, days, and name later.'])}</p>
      </div>
      <div class="goal-chips habit-tpl-cats" role="group" aria-label="${sdT(['Kategori', 'Category'])}">${HABIT_TEMPLATES.map((c) => {
        const n = [...habitTplPicked].filter((key) => key.startsWith(`${c.id}|`)).length;
        return `<button type="button" class="goal-chip${c.id === cat.id ? ' on' : ''}" data-habit-tpl="cat" data-id="${c.id}" aria-pressed="${c.id === cat.id}">${sdT(c.name)}${n ? ` <b>${n}</b>` : ''}</button>`;
      }).join('')}</div>
      <ul class="habit-tpl-list">${cat.items.map((item, i) => habitTplRow(item, `${cat.id}|${i}`, taken)).join('')}</ul>
      <div class="habit-tpl-foot">
        <button type="button" class="primary-button" data-habit-tpl="add" ${count ? '' : 'disabled'}>${count ? sdT([`Tambahkan ${count} kebiasaan`, `Add ${count} habit${count === 1 ? '' : 's'}`]) : sdT(['Pilih minimal satu', 'Pick at least one'])}</button>
      </div>
    </section>`;
}

function habitTplAdd() {
  const { year, monthIndex } = habitPeriod();
  const month = ensureMonth(year, monthIndex);
  const taken = habitTplTaken();
  const items = [...habitTplPicked].map(habitTplOf).filter((item) => item && !item.name.some((name) => taken.has(name.toLowerCase())));
  if (!items.length) return;
  habitKeepAsking(year, monthIndex);
  items.forEach((item) => {
    month.categories[item.often].push(createHabit(sdT(item.name), item.often, year, monthIndex, null, { times: item.times, days: item.days }));
  });
  habitTplPicked = new Set();
  habitTplOpen = null;
  saveState();
  renderShell();
  window.scrollTo(0, 0);
  showToast(sdT([`${items.length} kebiasaan ditambahkan.`, `${items.length} habit${items.length === 1 ? '' : 's'} added.`]));
}

function handleHabitTemplate(el) {
  const act = el.dataset.habitTpl;
  if (act === 'add') { habitTplAdd(); return; }
  if (act === 'cat') habitTplCat = el.dataset.id;
  if (act === 'pick') { if (el.checked) habitTplPicked.add(el.dataset.key); else habitTplPicked.delete(el.dataset.key); }
  if (act === 'open') habitTplOpen = !dom.content.querySelector('.habit-tpl');
  const { key = '', id = '' } = el.dataset;
  const scroll = dom.content.querySelector('.habit-tpl-cats')?.scrollLeft || 0;
  renderShell();
  const cats = dom.content.querySelector('.habit-tpl-cats');
  if (cats) cats.scrollLeft = scroll;
  // halaman digambar ulang: kembalikan fokus ke tombol yang sama
  const again = [...dom.content.querySelectorAll('[data-habit-tpl]')].find((x) => x.dataset.habitTpl === act && (x.dataset.key || '') === key && (x.dataset.id || '') === id);
  (again || dom.content.querySelector('[data-habit-tpl="cat"]'))?.focus({ preventScroll: true });
}
