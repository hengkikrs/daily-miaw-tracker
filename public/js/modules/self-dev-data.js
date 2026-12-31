// Tracker Daily — self-dev-data
// Katalog metode Pengembangan Diri: hanya data, tanpa DOM & tanpa penyimpanan.
// Classic script — urutan load: lihat <script> di public/index.html (sebelum self-dev.js).
//
// Setiap teks ditulis berpasangan [Indonesia, Inggris]; dipilih lewat sdT() di self-dev.js.
// Isian tiap metode (fields): [jenis, kunci, label, contoh isian, opsi]
//   text | area | date    satu isian; opsi.task = bisa langsung dijadikan kegiatan
//   list                  daftar; opsi: check, rank, max, task, date, tone, hint
//   meters                daftar dengan nilai 0–100
//   why                   isian berantai "kenapa" (5 Mengapa)
//   tool                  tempat alat khusus metode itu
// tool = alat khusus yang digambar di self-dev.js (grafik, diagram, timer, …).
'use strict';

const SD_CATS = [
  { id: 'focus', icon: 'clock', tone: 'peach', name: ['Fokus & waktu', 'Focus & time'] },
  { id: 'solve', icon: 'search', tone: 'aqua', name: ['Pecahkan masalah', 'Solve problems'] },
  { id: 'goal', icon: 'target', tone: 'mint', name: ['Tujuan & rencana', 'Goals & plans'] },
  { id: 'habit', icon: 'flame', tone: 'butter', name: ['Kebiasaan', 'Habits'] },
  { id: 'learn', icon: 'bulb', tone: 'sky', name: ['Belajar', 'Learning'] },
  { id: 'reflect', icon: 'heart', tone: 'rose', name: ['Refleksi & ketenangan', 'Reflection & calm'] },
];

// "Bingung mulai dari mana?" — dari keadaan ke metode.
const SD_NEEDS = [
  { id: 'focus', name: ['Sulit fokus', 'Hard to focus'], use: ['pomodoro', 'frog', 'timeblock'] },
  { id: 'busy', name: ['Tugas menumpuk', 'Too many tasks'], use: ['eisenhower', 'ivylee', 'gtd'] },
  { id: 'repeat', name: ['Masalah yang sama terulang', 'The same problem keeps coming back'], use: ['ishikawa', 'fivewhys', 'pareto'] },
  { id: 'choose', name: ['Bingung memilih', 'Hard to choose'], use: ['decision', 'impact', 'premortem'] },
  { id: 'aim', name: ['Tujuan belum jelas', 'Unclear goals'], use: ['smart', 'woop', 'grow'] },
  { id: 'habit', name: ['Kebiasaan sering putus', 'Habits that never stick'], use: ['tiny', 'stacking', 'challenge'] },
  { id: 'study', name: ['Belajar cepat lupa', 'I forget what I study'], use: ['leitner', 'feynman', 'cornell'] },
  { id: 'tired', name: ['Jenuh atau kehilangan arah', 'Tired or lost'], use: ['wheel', 'gratitude', 'breath'] },
];

const SD_METHODS = [
  /* ================= Fokus & waktu ================= */
  {
    id: 'pomodoro', cat: 'focus', icon: 'hourglass', tool: 'pomodoro', single: true,
    name: ['Pomodoro', 'Pomodoro'],
    short: ['Kerja fokus 25 menit, istirahat 5 menit, lalu ulangi.', 'Work for 25 minutes, rest for 5, repeat.'],
    when: ['Saat pekerjaan terasa berat untuk dimulai atau kamu mudah terdistraksi.', 'When a job feels hard to start or you get distracted easily.'],
    steps: [
      ['Pilih satu hal yang mau dikerjakan.', 'Pick one thing to work on.'],
      ['Tekan Mulai dan kerjakan hanya itu sampai waktu habis.', 'Press Start and do only that until time runs out.'],
      ['Istirahat 5 menit. Berdiri, minum, jauhkan ponsel.', 'Rest for 5 minutes. Stand up, drink, leave the phone.'],
      ['Setelah 4 sesi, ambil istirahat panjang 15 menit.', 'After 4 sessions, take a longer 15-minute break.'],
    ],
    example: ['Mengerjakan bab 2 skripsi: 4 sesi pagi hari sama dengan 100 menit kerja fokus.', 'Working on thesis chapter 2: four morning sessions equal 100 minutes of focused work.'],
  },
  {
    id: 'eisenhower', cat: 'focus', icon: 'archive', move: true, layout: 'quad',
    name: ['Matriks Eisenhower', 'Eisenhower matrix'],
    short: ['Pilah tugas dari yang penting dan yang mendesak.', 'Sort tasks by importance and urgency.'],
    when: ['Saat semua tugas terasa penting dan kamu bingung mana yang didahulukan.', 'When everything feels important and you do not know what comes first.'],
    steps: [
      ['Tulis semua tugas, lalu taruh di kotak yang sesuai.', 'Write down every task and put it in the right box.'],
      ['Kerjakan kotak pertama hari ini.', 'Do the first box today.'],
      ['Beri tanggal untuk kotak kedua supaya tidak berubah jadi mendesak.', 'Give the second box a date before it becomes urgent.'],
      ['Titipkan kotak ketiga, hapus kotak keempat.', 'Hand over the third box and drop the fourth.'],
    ],
    example: ['Laporan yang dikumpulkan besok masuk kotak 1. Olahraga rutin masuk kotak 2. Membalas grup masuk kotak 4.', 'A report due tomorrow goes in box 1. Regular exercise goes in box 2. Replying to group chats goes in box 4.'],
    fields: [
      ['list', 'q1', ['Penting & mendesak', 'Important & urgent'], ['cth. Kirim laporan besok', 'e.g. Send tomorrow’s report'], { tone: 'rose', hint: ['Kerjakan sekarang', 'Do now'], task: true, check: true }],
      ['list', 'q2', ['Penting, tidak mendesak', 'Important, not urgent'], ['cth. Olahraga rutin', 'e.g. Exercise regularly'], { tone: 'mint', hint: ['Jadwalkan', 'Schedule it'], task: true, check: true }],
      ['list', 'q3', ['Mendesak, tidak penting', 'Urgent, not important'], ['cth. Balas undangan', 'e.g. Reply to an invitation'], { tone: 'butter', hint: ['Titipkan atau persingkat', 'Hand over or shorten'], task: true, check: true }],
      ['list', 'q4', ['Tidak penting, tidak mendesak', 'Neither'], ['cth. Gulir media sosial', 'e.g. Scroll social media'], { tone: 'tan', hint: ['Tinggalkan', 'Let it go'], check: true }],
    ],
  },
  {
    id: 'timeblock', cat: 'focus', icon: 'calendar', tool: 'blocks',
    name: ['Time blocking', 'Time blocking'],
    short: ['Bagi hari jadi beberapa blok, satu blok untuk satu hal.', 'Split the day into blocks, one block for one thing.'],
    when: ['Saat hari terasa habis tanpa hasil, atau jadwalmu sering bentrok.', 'When the day disappears with nothing done, or plans keep clashing.'],
    steps: [
      ['Pilih tanggalnya.', 'Pick the date.'],
      ['Tulis blok dengan jam mulai dan lamanya.', 'Add blocks with a start time and a length.'],
      ['Sisakan jeda di antara blok untuk hal tak terduga.', 'Leave gaps for surprises.'],
      ['Tekan “Masukkan ke Jadwal” supaya muncul di tab Jadwal.', 'Press “Add to Schedule” to see them in the Schedule tab.'],
    ],
    example: ['08.00 menulis 90 menit, 09.45 membalas pesan 30 menit, 10.30 rapat 60 menit.', '08:00 writing for 90 minutes, 09:45 replies for 30 minutes, 10:30 meeting for 60 minutes.'],
  },
  {
    id: 'frog', cat: 'focus', icon: 'sunrise',
    name: ['Eat the Frog', 'Eat the Frog'],
    short: ['Kerjakan tugas terberat lebih dulu, sebelum yang lain.', 'Do the hardest task first, before anything else.'],
    when: ['Saat ada satu tugas yang terus kamu tunda.', 'When there is one task you keep putting off.'],
    steps: [
      ['Pilih satu tugas yang paling berat sekaligus paling berdampak.', 'Pick the one task that is hardest and matters most.'],
      ['Tentukan langkah pertama yang kecil supaya mudah mulai.', 'Choose a small first step so starting is easy.'],
      ['Kerjakan di jam pertama harimu, sebelum membuka pesan.', 'Do it in the first hour of your day, before checking messages.'],
    ],
    example: ['Tugas terberat: menelepon klien yang kecewa. Langkah pertama: buka catatan pesanannya.', 'Hardest task: call the unhappy client. First step: open their order notes.'],
    result: 'frog',
    fields: [
      ['text', 'frog', ['Tugas terberat hari ini', 'Hardest task today'], ['cth. Selesaikan proposal', 'e.g. Finish the proposal'], { task: true }],
      ['text', 'why', ['Kenapa ini penting?', 'Why does it matter?'], ['cth. Menentukan proyek bulan depan', 'e.g. It decides next month’s project']],
      ['text', 'first', ['Langkah pertama yang kecil', 'Small first step'], ['cth. Buka file dan tulis judulnya', 'e.g. Open the file and write the title'], { task: true }],
      ['text', 'time', ['Jam mulai', 'Start time'], ['cth. 07.30', 'e.g. 07:30']],
    ],
  },
  {
    id: 'ivylee', cat: 'focus', icon: 'steps',
    name: ['Metode Ivy Lee', 'Ivy Lee method'],
    short: ['Enam tugas untuk besok, dikerjakan urut dari atas.', 'Six tasks for tomorrow, done in order from the top.'],
    when: ['Saat daftar tugasmu terlalu panjang dan tidak pernah habis.', 'When your to-do list is too long and never ends.'],
    steps: [
      ['Malam hari, tulis paling banyak enam tugas untuk besok.', 'In the evening, write at most six tasks for tomorrow.'],
      ['Urutkan dari yang paling penting.', 'Order them by importance.'],
      ['Besok, kerjakan nomor 1 sampai selesai baru lanjut ke nomor 2.', 'Tomorrow, finish number 1 before moving to number 2.'],
      ['Yang belum selesai pindah ke daftar berikutnya.', 'Move whatever is left to the next list.'],
    ],
    example: ['1. Kirim faktur. 2. Revisi desain. 3. Telepon ibu. Tiga sudah cukup, tidak harus enam.', '1. Send the invoice. 2. Revise the design. 3. Call mum. Three is fine, six is only the limit.'],
    fields: [
      ['list', 'six', ['Enam tugas, urut dari yang terpenting', 'Six tasks, most important first'], ['Tulis tugas…', 'Write a task…'], { check: true, rank: true, max: 6, task: true }],
    ],
  },
  {
    id: 'r135', cat: 'focus', icon: 'check',
    name: ['Aturan 1-3-5', '1-3-5 rule'],
    short: ['Satu tugas besar, tiga sedang, lima kecil dalam sehari.', 'One big task, three medium, five small in a day.'],
    when: ['Saat kamu sering merencanakan terlalu banyak dalam sehari.', 'When you often plan too much for one day.'],
    steps: [
      ['Pilih satu tugas besar yang harus selesai hari ini.', 'Pick one big task that must be done today.'],
      ['Tambahkan tiga tugas sedang dan lima tugas kecil.', 'Add three medium and five small tasks.'],
      ['Kalau penuh, tugas baru menunggu besok.', 'When it is full, new tasks wait until tomorrow.'],
    ],
    example: ['Besar: rekam video. Sedang: sunting naskah. Kecil: bayar listrik.', 'Big: record the video. Medium: edit the script. Small: pay the power bill.'],
    fields: [
      ['list', 'one', ['1 tugas besar', '1 big task'], ['Tugas besar…', 'Big task…'], { check: true, max: 1, task: true, tone: 'peach' }],
      ['list', 'three', ['3 tugas sedang', '3 medium tasks'], ['Tugas sedang…', 'Medium task…'], { check: true, max: 3, task: true, tone: 'butter' }],
      ['list', 'five', ['5 tugas kecil', '5 small tasks'], ['Tugas kecil…', 'Small task…'], { check: true, max: 5, task: true, tone: 'mint' }],
    ],
  },
  {
    id: 'gtd', cat: 'focus', icon: 'folder', move: true, layout: 'board',
    name: ['GTD (Getting Things Done)', 'GTD (Getting Things Done)'],
    short: ['Keluarkan semua isi kepala, lalu tentukan nasib tiap hal.', 'Empty your head, then decide what happens to each thing.'],
    when: ['Saat kepala terasa penuh dan kamu takut ada yang terlupa.', 'When your head feels full and you fear forgetting something.'],
    steps: [
      ['Tulis semua yang mengganjal di Kotak masuk tanpa dipilah.', 'Write everything on your mind in the Inbox, unsorted.'],
      ['Yang selesai dalam 2 menit, kerjakan langsung.', 'If it takes under 2 minutes, do it now.'],
      ['Sisanya pindahkan: dikerjakan berikutnya, menunggu orang lain, atau suatu hari nanti.', 'Move the rest: next actions, waiting on someone, or someday.'],
      ['Kosongkan kotak masuk seminggu sekali.', 'Empty the inbox once a week.'],
    ],
    example: ['“Perpanjang SIM” pindah ke Berikutnya. “Jawaban HRD” ke Menunggu. “Belajar gitar” ke Suatu hari.', '“Renew licence” goes to Next. “Reply from HR” to Waiting. “Learn guitar” to Someday.'],
    fields: [
      ['list', 'inbox', ['Kotak masuk', 'Inbox'], ['Apa saja yang terpikir…', 'Whatever is on your mind…'], { tone: 'sky' }],
      ['list', 'next', ['Berikutnya', 'Next'], ['Langkah berikutnya…', 'Next action…'], { tone: 'peach', task: true, check: true }],
      ['list', 'wait', ['Menunggu orang lain', 'Waiting'], ['Menunggu siapa/apa…', 'Waiting for…'], { tone: 'butter' }],
      ['list', 'some', ['Suatu hari', 'Someday'], ['Ide nanti…', 'Maybe later…'], { tone: 'lav' }],
    ],
  },
  {
    id: 'kanban', cat: 'focus', icon: 'note', move: true, layout: 'board',
    name: ['Papan Kanban', 'Kanban board'],
    short: ['Lihat alur kerja: akan dikerjakan, sedang, selesai.', 'See your work flow: to do, doing, done.'],
    when: ['Saat banyak hal dimulai bersamaan tapi sedikit yang selesai.', 'When many things get started but few get finished.'],
    steps: [
      ['Tulis pekerjaan di kolom pertama.', 'Write your work in the first column.'],
      ['Pindahkan ke Sedang dikerjakan saat mulai. Batasi paling banyak 3.', 'Move it to Doing when you start. Keep at most 3 there.'],
      ['Selesaikan dulu yang ada sebelum menarik yang baru.', 'Finish what is there before pulling in something new.'],
    ],
    example: ['Sedang dikerjakan: desain poster, balas email. Dua saja, sisanya antre.', 'Doing: poster design, email replies. Just two, the rest wait.'],
    fields: [
      ['list', 'todo', ['Akan dikerjakan', 'To do'], ['Pekerjaan…', 'Work item…'], { tone: 'butter', task: true }],
      ['list', 'doing', ['Sedang dikerjakan', 'Doing'], ['Yang sedang berjalan…', 'In progress…'], { tone: 'peach', limit: 3, task: true }],
      ['list', 'done', ['Selesai', 'Done'], ['Yang sudah selesai…', 'Finished…'], { tone: 'mint' }],
    ],
  },

  /* ================= Pecahkan masalah ================= */
  {
    id: 'pareto', cat: 'solve', icon: 'steps', tool: 'pareto',
    name: ['Diagram Pareto (80/20)', 'Pareto chart (80/20)'],
    short: ['Temukan sedikit penyebab yang membuat sebagian besar masalah.', 'Find the few causes behind most of the problem.'],
    when: ['Saat ada banyak penyebab dan kamu hanya sempat membereskan beberapa.', 'When there are many causes and you can only fix a few.'],
    steps: [
      ['Tulis masalahnya, lalu daftar penyebabnya.', 'Write the problem, then list its causes.'],
      ['Isi angkanya: berapa kali terjadi, berapa menit, atau berapa rupiah.', 'Fill in the number: how many times, minutes, or how much money.'],
      ['Lihat grafiknya. Batang berwarna kuat adalah yang perlu didahulukan.', 'Read the chart. The strong-coloured bars come first.'],
      ['Buat tindakan untuk penyebab itu saja.', 'Plan actions for those causes only.'],
    ],
    example: ['Waktu terbuang seminggu: media sosial 420 menit, rapat 180, mencari file 60, lainnya 40. Dua yang teratas mencakup 86%.', 'Time lost in a week: social media 420 minutes, meetings 180, finding files 60, other 40. The top two cover 86%.'],
    fields: [
      ['text', 'problem', ['Masalah atau hasil yang diamati', 'Problem or result you are looking at'], ['cth. Waktu terbuang minggu ini', 'e.g. Time lost this week']],
      ['text', 'unit', ['Satuan angka', 'Unit'], ['cth. menit, kali, rupiah', 'e.g. minutes, times, dollars']],
      ['tool'],
      ['list', 'actions', ['Tindakan untuk penyebab utama', 'Actions for the main causes'], ['cth. Batasi media sosial 30 menit', 'e.g. Limit social media to 30 minutes'], { check: true, task: true }],
    ],
  },
  {
    id: 'ishikawa', cat: 'solve', icon: 'search', layout: 'quad', tool: 'ishikawa',
    name: ['Diagram Ishikawa (tulang ikan)', 'Ishikawa (fishbone) diagram'],
    short: ['Gali penyebab masalah dari enam sisi, digambar seperti tulang ikan.', 'Explore causes from six sides, drawn like a fishbone.'],
    when: ['Saat masalah punya banyak kemungkinan penyebab dan kamu tidak mau menebak.', 'When a problem may have many causes and you do not want to guess.'],
    steps: [
      ['Tulis masalahnya. Itu menjadi kepala ikan.', 'Write the problem. It becomes the head of the fish.'],
      ['Isi penyebab di tiap sisi. Pertanyaan bantuannya sudah disediakan.', 'Fill in causes on each side. A helper question is provided.'],
      ['Tandai bintang pada penyebab yang paling mungkin.', 'Star the most likely causes.'],
      ['Buat tindakan untuk penyebab yang berbintang.', 'Plan actions for the starred causes.'],
    ],
    example: ['Masalah: sering terlambat. Diri: tidur larut. Cara: tidak menyiapkan baju. Lingkungan: jalan macet pukul 7.', 'Problem: often late. Self: sleeping late. Method: clothes not prepared. Environment: traffic at 7.'],
    fields: [
      ['text', 'problem', ['Masalah (kepala ikan)', 'Problem (head of the fish)'], ['cth. Sering terlambat masuk kerja', 'e.g. Often late for work']],
      ['tool'],
      ['list', 'c1', ['Diri & orang', 'People'], ['Tambah penyebab…', 'Add a cause…'], { star: true, tone: 'rose', hint: ['Apakah ada keahlian, tenaga, atau kesepakatan yang kurang?', 'Is any skill, energy, or agreement missing?'] }],
      ['list', 'c2', ['Cara kerja', 'Method'], ['Tambah penyebab…', 'Add a cause…'], { star: true, tone: 'peach', hint: ['Apakah langkahnya tidak jelas, terbalik, atau terlalu panjang?', 'Are the steps unclear, out of order, or too long?'] }],
      ['list', 'c3', ['Alat', 'Tools'], ['Tambah penyebab…', 'Add a cause…'], { star: true, tone: 'butter', hint: ['Apakah alat atau aplikasinya kurang, rusak, atau lambat?', 'Are tools or apps missing, broken, or slow?'] }],
      ['list', 'c4', ['Bahan & informasi', 'Materials & information'], ['Tambah penyebab…', 'Add a cause…'], { star: true, tone: 'mint', hint: ['Apakah bahan atau informasinya terlambat, salah, atau tidak lengkap?', 'Is the input late, wrong, or incomplete?'] }],
      ['list', 'c5', ['Lingkungan', 'Environment'], ['Tambah penyebab…', 'Add a cause…'], { star: true, tone: 'aqua', hint: ['Apa pengaruh tempat, suasana, cuaca, atau orang sekitar?', 'How do the place, mood, weather, or people around matter?'] }],
      ['list', 'c6', ['Waktu & ukuran', 'Time & measurement'], ['Tambah penyebab…', 'Add a cause…'], { star: true, tone: 'lav', hint: ['Apakah waktunya kurang, atau tidak ada cara mengukur hasilnya?', 'Is time short, or is there no way to measure the result?'] }],
      ['list', 'actions', ['Tindakan untuk penyebab berbintang', 'Actions for starred causes'], ['cth. Siapkan baju malam sebelumnya', 'e.g. Prepare clothes the night before'], { check: true, task: true }],
    ],
  },
  {
    id: 'fivewhys', cat: 'solve', icon: 'bulb', result: 'root',
    name: ['5 Mengapa', '5 Whys'],
    short: ['Tanya “kenapa” berulang sampai ketemu akar masalahnya.', 'Keep asking “why” until you reach the root cause.'],
    when: ['Saat masalah selalu kembali walau sudah pernah diatasi.', 'When a problem returns even after you fixed it.'],
    steps: [
      ['Tulis masalahnya apa adanya.', 'Write the problem as it is.'],
      ['Jawab “kenapa itu terjadi?”, lalu tanyakan lagi atas jawabanmu.', 'Answer “why did that happen?”, then ask again about your answer.'],
      ['Berhenti saat jawabannya adalah sesuatu yang bisa kamu ubah.', 'Stop when the answer is something you can change.'],
      ['Buat tindakan untuk jawaban terakhir.', 'Plan an action for the last answer.'],
    ],
    example: ['Gagal olahraga. Kenapa? Bangun siang. Kenapa? Tidur pukul 1. Kenapa? Menonton di kasur. Akar: ponsel di kamar.', 'Skipped exercise. Why? Woke late. Why? Slept at 1. Why? Watching in bed. Root: phone in the bedroom.'],
    fields: [
      ['text', 'problem', ['Masalah', 'Problem'], ['cth. Tidak jadi olahraga pagi', 'e.g. Skipped morning exercise']],
      ['why', 'w'],
      ['list', 'actions', ['Tindakan untuk akar masalah', 'Actions for the root cause'], ['cth. Isi daya ponsel di luar kamar', 'e.g. Charge the phone outside the bedroom'], { check: true, task: true }],
    ],
  },
  {
    id: 'fivew1h', cat: 'solve', icon: 'note', result: 'what',
    name: ['5W1H', '5W1H'],
    short: ['Enam pertanyaan supaya rencana atau masalah jadi jelas.', 'Six questions that make a plan or problem clear.'],
    when: ['Saat ide masih kabur dan belum bisa dijelaskan ke orang lain.', 'When an idea is still vague and hard to explain.'],
    steps: [
      ['Jawab keenam pertanyaan dengan kalimat pendek.', 'Answer all six questions in short sentences.'],
      ['Bagian yang sulit dijawab adalah yang perlu dicari tahu dulu.', 'Whatever is hard to answer is what you should find out first.'],
      ['Ubah jawaban “bagaimana” jadi langkah.', 'Turn the “how” answers into steps.'],
    ],
    example: ['Apa: kelas memasak kecil. Siapa: tetangga. Kapan: Sabtu pagi. Bagaimana: mulai dari 5 peserta.', 'What: a small cooking class. Who: neighbours. When: Saturday morning. How: start with 5 people.'],
    fields: [
      ['area', 'what', ['Apa?', 'What?'], ['Apa yang dilakukan atau terjadi', 'What is done or happening']],
      ['area', 'why', ['Kenapa?', 'Why?'], ['Alasan atau penyebabnya', 'The reason or cause']],
      ['area', 'who', ['Siapa?', 'Who?'], ['Siapa yang terlibat', 'Who is involved']],
      ['area', 'where', ['Di mana?', 'Where?'], ['Tempat atau salurannya', 'Place or channel']],
      ['area', 'when', ['Kapan?', 'When?'], ['Waktu mulai dan batasnya', 'Start time and limit']],
      ['list', 'how', ['Bagaimana?', 'How?'], ['Langkahnya…', 'A step…'], { check: true, task: true, rank: true }],
    ],
  },
  {
    id: 'pdca', cat: 'solve', icon: 'restore', layout: 'quad',
    name: ['Siklus PDCA', 'PDCA cycle'],
    short: ['Rencanakan, lakukan, periksa, perbaiki, lalu ulangi.', 'Plan, do, check, act, then repeat.'],
    when: ['Saat ingin mencoba perbaikan dalam skala kecil sebelum dijadikan tetap.', 'When you want to test a small improvement before keeping it.'],
    steps: [
      ['Rencanakan satu perubahan dan ukuran berhasilnya.', 'Plan one change and how you will measure success.'],
      ['Lakukan selama 1–2 minggu.', 'Do it for 1–2 weeks.'],
      ['Periksa hasilnya dibanding ukuran tadi.', 'Check the result against that measure.'],
      ['Kalau berhasil jadikan kebiasaan, kalau belum ubah dan ulangi.', 'Keep it if it worked. If not, change it and repeat.'],
    ],
    example: ['Rencana: belajar pagi 30 menit. Periksa: 9 dari 14 hari berhasil. Perbaiki: mulai lebih malam menyiapkan meja.', 'Plan: 30 minutes of morning study. Check: 9 of 14 days. Act: prepare the desk the night before.'],
    fields: [
      ['list', 'plan', ['1. Rencanakan', '1. Plan'], ['Perubahan & ukurannya…', 'Change & measure…'], { tone: 'sky', hint: ['Apa yang diubah, bagaimana tahu berhasil?', 'What changes, how will you know it works?'] }],
      ['list', 'do', ['2. Lakukan', '2. Do'], ['Yang dikerjakan…', 'What you do…'], { tone: 'butter', check: true, task: true, hint: ['Langkah dalam 1–2 minggu', 'Steps for 1–2 weeks'] }],
      ['list', 'chk', ['3. Periksa', '3. Check'], ['Hasil yang terlihat…', 'What you observed…'], { tone: 'lav', hint: ['Apa hasilnya dibanding rencana?', 'What happened compared with the plan?'] }],
      ['list', 'act', ['4. Perbaiki', '4. Act'], ['Yang diteruskan/diubah…', 'Keep or change…'], { tone: 'mint', hint: ['Diteruskan, diubah, atau dihentikan?', 'Keep, change, or stop?'] }],
    ],
  },
  {
    id: 'impact', cat: 'solve', icon: 'flame', move: true, layout: 'quad',
    name: ['Matriks dampak & usaha', 'Impact–effort matrix'],
    short: ['Pilih ide yang hasilnya besar dengan usaha kecil.', 'Pick ideas with big results for little effort.'],
    when: ['Saat punya banyak ide tapi tenaga dan waktu terbatas.', 'When you have many ideas but limited time and energy.'],
    steps: [
      ['Tulis semua ide.', 'Write down every idea.'],
      ['Taruh menurut besarnya dampak dan beratnya usaha.', 'Place each by its impact and effort.'],
      ['Mulai dari “Dampak besar, usaha kecil”.', 'Start with “Big impact, small effort”.'],
    ],
    example: ['Menyiapkan bekal: dampak besar, usaha kecil. Renovasi dapur: dampak besar, usaha besar.', 'Packing lunch: big impact, small effort. Renovating the kitchen: big impact, big effort.'],
    fields: [
      ['list', 'quick', ['Dampak besar, usaha kecil', 'Big impact, small effort'], ['Ide…', 'Idea…'], { tone: 'mint', hint: ['Kerjakan dulu', 'Do first'], task: true, check: true }],
      ['list', 'major', ['Dampak besar, usaha besar', 'Big impact, big effort'], ['Ide…', 'Idea…'], { tone: 'butter', hint: ['Rencanakan bertahap', 'Plan in stages'], task: true, check: true }],
      ['list', 'fill', ['Dampak kecil, usaha kecil', 'Small impact, small effort'], ['Ide…', 'Idea…'], { tone: 'sky', hint: ['Kalau sempat', 'If there is time'], task: true, check: true }],
      ['list', 'drop', ['Dampak kecil, usaha besar', 'Small impact, big effort'], ['Ide…', 'Idea…'], { tone: 'tan', hint: ['Lewati', 'Skip'], check: true }],
    ],
  },
  {
    id: 'decision', cat: 'solve', icon: 'target', tool: 'decision',
    name: ['Matriks keputusan', 'Decision matrix'],
    short: ['Bandingkan pilihan dengan nilai, bukan hanya perasaan.', 'Compare options with scores, not only feelings.'],
    when: ['Saat harus memilih satu dari beberapa pilihan, misalnya kampus, pekerjaan, atau barang.', 'When you must choose one of several options, such as a school, job, or purchase.'],
    steps: [
      ['Tulis pilihan yang ada.', 'Write the options.'],
      ['Tulis pertimbangannya dan seberapa penting (1–5).', 'Write your criteria and how important each is (1–5).'],
      ['Beri nilai tiap pilihan untuk tiap pertimbangan (1–5).', 'Score each option on each criterion (1–5).'],
      ['Lihat urutannya. Kalau hasilnya terasa salah, mungkin ada pertimbangan yang belum ditulis.', 'Look at the ranking. If it feels wrong, a criterion may be missing.'],
    ],
    example: ['Memilih kos: jarak (penting 5), harga (4), kamar mandi dalam (2).', 'Choosing a room: distance (importance 5), price (4), private bathroom (2).'],
    fields: [
      ['text', 'question', ['Apa yang mau diputuskan?', 'What are you deciding?'], ['cth. Kos mana yang diambil', 'e.g. Which room to rent']],
      ['tool'],
    ],
  },
  {
    id: 'premortem', cat: 'solve', icon: 'warn', result: 'plan',
    name: ['Pre-mortem', 'Pre-mortem'],
    short: ['Bayangkan rencanamu gagal, lalu cegah penyebabnya sekarang.', 'Imagine the plan failed, then prevent the causes now.'],
    when: ['Sebelum memulai rencana besar yang berisiko.', 'Before starting a big or risky plan.'],
    steps: [
      ['Bayangkan 3 bulan lagi rencana ini gagal total.', 'Imagine that in 3 months the plan has failed completely.'],
      ['Tulis semua alasan yang mungkin.', 'Write every possible reason.'],
      ['Tandai bintang pada yang paling mungkin terjadi.', 'Star the most likely ones.'],
      ['Buat pencegahannya sekarang.', 'Plan how to prevent them now.'],
    ],
    example: ['Buka usaha kue. Kemungkinan gagal: kehabisan modal. Pencegahan: mulai dengan sistem pesan dulu.', 'Opening a cake shop. Possible failure: running out of money. Prevention: start with pre-orders.'],
    fields: [
      ['text', 'plan', ['Rencana', 'Plan'], ['cth. Buka usaha kue rumahan', 'e.g. Start a home bakery']],
      ['list', 'risks', ['Kenapa bisa gagal?', 'Why might it fail?'], ['Kemungkinan penyebab…', 'Possible cause…'], { star: true, tone: 'rose' }],
      ['list', 'actions', ['Pencegahan', 'Prevention'], ['Yang dilakukan sekarang…', 'What to do now…'], { check: true, task: true, tone: 'mint' }],
    ],
  },

  /* ================= Tujuan & rencana ================= */
  {
    id: 'smart', cat: 'goal', icon: 'target', result: 's',
    name: ['SMART', 'SMART'],
    short: ['Ubah keinginan yang kabur jadi tujuan yang jelas dan terukur.', 'Turn a vague wish into a clear, measurable goal.'],
    when: ['Saat tujuanmu masih berupa kalimat umum seperti “ingin lebih sehat”.', 'When your goal is still general, like “be healthier”.'],
    steps: [
      ['Isi kelima bagian dengan kalimat pendek.', 'Fill in the five parts with short sentences.'],
      ['Cek lagi: bisakah orang lain menilai tujuanmu tercapai atau tidak?', 'Check: could someone else tell whether you reached it?'],
      ['Tekan “Jadikan goal” supaya bisa dipantau di tab Goals.', 'Press “Turn into a goal” to track it in the Goals tab.'],
    ],
    example: ['“Ingin lebih sehat” menjadi “Jalan kaki 30 menit, 4 kali seminggu, sampai 30 Juni”.', '“Be healthier” becomes “Walk 30 minutes, 4 times a week, until 30 June”.'],
    goal: { title: 's', desc: ['m', 'a', 'r'], deadline: 't', steps: ['steps'] },
    fields: [
      ['text', 's', ['Spesifik: apa tepatnya yang ingin dicapai?', 'Specific: what exactly do you want to achieve?'], ['cth. Lari 5 km tanpa berhenti', 'e.g. Run 5 km without stopping']],
      ['text', 'm', ['Terukur: dari mana tahu sudah tercapai?', 'Measurable: how will you know you got there?'], ['cth. Tercatat 5 km di aplikasi lari', 'e.g. 5 km recorded in the running app']],
      ['text', 'a', ['Bisa dicapai: apa yang membuatnya mungkin?', 'Achievable: what makes it possible?'], ['cth. Sekarang sudah kuat 2 km', 'e.g. I can already do 2 km']],
      ['text', 'r', ['Relevan: kenapa ini penting buatmu?', 'Relevant: why does it matter to you?'], ['cth. Supaya tidak mudah lelah', 'e.g. To have more energy']],
      ['date', 't', ['Batas waktu', 'Time limit']],
      ['list', 'steps', ['Langkah kecil', 'Small steps'], ['cth. Lari 3 km minggu depan', 'e.g. Run 3 km next week'], { check: true }],
    ],
  },
  {
    id: 'woop', cat: 'goal', icon: 'sparkle', result: 'wish',
    name: ['WOOP', 'WOOP'],
    short: ['Harapan, hasil, hambatan, lalu rencana “jika … maka …”.', 'Wish, outcome, obstacle, then an “if … then …” plan.'],
    when: ['Saat kamu semangat di awal tapi sering kalah oleh hambatan yang sama.', 'When you start motivated but the same obstacle always wins.'],
    steps: [
      ['Tulis harapan yang menantang tapi mungkin.', 'Write a wish that is challenging but possible.'],
      ['Bayangkan hasil terbaiknya.', 'Imagine the best outcome.'],
      ['Jujur soal hambatan dari dalam dirimu.', 'Be honest about the obstacle inside you.'],
      ['Siapkan rencana “jika hambatan itu muncul, maka aku akan …”.', 'Prepare a plan: “if that obstacle shows up, I will …”.'],
    ],
    example: ['Jika sepulang kerja aku ingin rebahan, maka aku langsung ganti sepatu olahraga di pintu.', 'If I want to lie down after work, I will put on my running shoes at the door.'],
    goal: { title: 'wish', desc: ['outcome', 'if', 'then'] },
    sentence: ['Jika {if}, maka aku akan {then}.', 'If {if}, then I will {then}.'],
    fields: [
      ['text', 'wish', ['Harapan', 'Wish'], ['cth. Olahraga 3 kali seminggu', 'e.g. Exercise 3 times a week']],
      ['text', 'outcome', ['Hasil terbaik kalau tercapai', 'Best outcome'], ['cth. Tidur lebih nyenyak', 'e.g. Sleep better']],
      ['text', 'if', ['Hambatan: jika …', 'Obstacle: if …'], ['cth. aku lelah sepulang kerja', 'e.g. I am tired after work']],
      ['text', 'then', ['Rencana: maka aku akan …', 'Plan: then I will …'], ['cth. jalan kaki 10 menit saja', 'e.g. walk for just 10 minutes'], { task: true }],
    ],
  },
  {
    id: 'okr', cat: 'goal', icon: 'steps', result: 'objective',
    name: ['OKR', 'OKR'],
    short: ['Satu tujuan besar dengan 2–4 hasil yang bisa diukur.', 'One big objective with 2–4 measurable results.'],
    when: ['Saat merencanakan 1–3 bulan ke depan untuk hal yang besar.', 'When planning the next 1–3 months for something big.'],
    steps: [
      ['Tulis satu tujuan yang membuatmu semangat.', 'Write one objective that excites you.'],
      ['Tambahkan 2–4 hasil yang ada angkanya.', 'Add 2–4 results with a number in them.'],
      ['Geser kemajuannya seminggu sekali.', 'Update the progress once a week.'],
      ['Mencapai 70% dari target yang menantang sudah bagus.', 'Reaching 70% of a hard target is already good.'],
    ],
    example: ['Tujuan: percaya diri berbahasa Inggris. Hasil: 20 kali latihan bicara, 300 kosakata, 1 presentasi.', 'Objective: speak English with confidence. Results: 20 speaking sessions, 300 words, 1 presentation.'],
    goal: { title: 'objective', desc: ['why'], deadline: 'until', steps: ['kr'] },
    fields: [
      ['text', 'objective', ['Tujuan', 'Objective'], ['cth. Percaya diri berbahasa Inggris', 'e.g. Speak English with confidence']],
      ['text', 'why', ['Kenapa sekarang?', 'Why now?'], ['cth. Wawancara kerja bulan depan', 'e.g. Job interview next month']],
      ['date', 'until', ['Sampai kapan', 'Until']],
      ['meters', 'kr', ['Hasil yang diukur', 'Key results'], ['cth. 20 kali latihan bicara', 'e.g. 20 speaking sessions']],
    ],
  },
  {
    id: 'grow', cat: 'goal', icon: 'bulb', result: 'goal',
    name: ['Model GROW', 'GROW model'],
    short: ['Melatih diri sendiri lewat empat pertanyaan.', 'Coach yourself with four questions.'],
    when: ['Saat tahu ingin berubah tapi belum tahu caranya.', 'When you know you want change but not how.'],
    steps: [
      ['Tujuan: apa yang kamu mau?', 'Goal: what do you want?'],
      ['Kenyataan: di mana kamu sekarang?', 'Reality: where are you now?'],
      ['Pilihan: apa saja yang bisa dicoba?', 'Options: what could you try?'],
      ['Tekad: mana yang kamu lakukan, dan kapan?', 'Will: what will you do, and when?'],
    ],
    example: ['Tujuan: berani presentasi. Kenyataan: gugup di depan 10 orang. Pilihan: latihan di depan teman, ikut komunitas.', 'Goal: present with confidence. Reality: nervous in front of 10 people. Options: practise with friends, join a club.'],
    goal: { title: 'goal', desc: ['reality'], steps: ['will'] },
    fields: [
      ['text', 'goal', ['Tujuan: apa yang ingin dicapai?', 'Goal: what do you want?'], ['cth. Berani presentasi', 'e.g. Present with confidence']],
      ['area', 'reality', ['Kenyataan: bagaimana keadaannya sekarang?', 'Reality: what is happening now?'], ['Apa yang sudah dicoba? Apa yang menghalangi?', 'What have you tried? What gets in the way?']],
      ['list', 'options', ['Pilihan: apa saja yang bisa dicoba?', 'Options: what could you try?'], ['Pilihan…', 'Option…'], { star: true }],
      ['list', 'will', ['Tekad: yang akan kulakukan', 'Will: what I will do'], ['Langkah nyata…', 'Concrete step…'], { check: true, task: true }],
    ],
  },
  {
    id: 'swot', cat: 'goal', icon: 'eye', layout: 'quad',
    name: ['SWOT pribadi', 'Personal SWOT'],
    short: ['Petakan kekuatan, kelemahan, peluang, dan ancaman.', 'Map your strengths, weaknesses, opportunities, and threats.'],
    when: ['Saat mempertimbangkan karier, sekolah, atau usaha baru.', 'When considering a new career, school, or business.'],
    steps: [
      ['Isi kekuatan dan kelemahan dari dalam dirimu.', 'Fill in strengths and weaknesses from inside you.'],
      ['Isi peluang dan ancaman dari luar.', 'Fill in opportunities and threats from outside.'],
      ['Cari satu kekuatan yang cocok dengan satu peluang. Itu langkah pertamamu.', 'Match one strength with one opportunity. That is your first step.'],
    ],
    example: ['Kekuatan: teliti. Peluang: banyak toko butuh admin. Langkah: tawarkan jasa admin dua hari seminggu.', 'Strength: careful. Opportunity: shops need admins. Step: offer admin help two days a week.'],
    fields: [
      ['list', 's', ['Kekuatan', 'Strengths'], ['Aku pandai…', 'I am good at…'], { tone: 'mint' }],
      ['list', 'w', ['Kelemahan', 'Weaknesses'], ['Aku kesulitan…', 'I struggle with…'], { tone: 'peach' }],
      ['list', 'o', ['Peluang', 'Opportunities'], ['Di luar sana ada…', 'Out there is…'], { tone: 'sky' }],
      ['list', 't', ['Ancaman', 'Threats'], ['Yang bisa menghalangi…', 'What could get in the way…'], { tone: 'rose' }],
      ['list', 'actions', ['Langkah dari peta ini', 'Steps from this map'], ['Kekuatan + peluang = langkah…', 'Strength + opportunity = step…'], { check: true, task: true, wide: true }],
    ],
  },
  {
    id: 'backward', cat: 'goal', icon: 'calendar', result: 'goal',
    name: ['Rencana mundur', 'Backward planning'],
    short: ['Mulai dari tanggal akhir, lalu susun langkah ke belakang.', 'Start from the end date and plan the steps backwards.'],
    when: ['Saat ada tenggat pasti seperti ujian, acara, atau lamaran.', 'When there is a fixed deadline such as an exam, event, or application.'],
    steps: [
      ['Tulis hasil akhir dan tanggalnya.', 'Write the final result and its date.'],
      ['Tanyakan: apa yang harus selesai tepat sebelum itu?', 'Ask: what must be done right before that?'],
      ['Ulangi sampai tiba di hari ini.', 'Repeat until you reach today.'],
    ],
    example: ['Pameran 20 Mei. Sebelumnya: cetak karya 13 Mei, pilih karya 1 Mei, ambil foto April.', 'Exhibition on 20 May. Before that: print on 13 May, choose works on 1 May, shoot in April.'],
    goal: { title: 'goal', desc: ['note'], deadline: 'end', steps: ['steps'] },
    fields: [
      ['text', 'goal', ['Hasil akhir', 'Final result'], ['cth. Pameran foto pertama', 'e.g. First photo exhibition']],
      ['date', 'end', ['Tanggal akhir', 'End date']],
      ['list', 'steps', ['Langkah dari belakang ke depan', 'Steps from the end back to now'], ['Yang harus selesai sebelum itu…', 'What must be done before that…'], { date: true, check: true, task: true }],
      ['text', 'note', ['Catatan', 'Note'], ['Hal yang perlu diingat', 'Anything to remember']],
    ],
  },

  /* ================= Kebiasaan ================= */
  {
    id: 'stacking', cat: 'habit', icon: 'link', result: 'new', habit: 'new',
    name: ['Habit stacking', 'Habit stacking'],
    short: ['Tempelkan kebiasaan baru setelah kebiasaan yang sudah ada.', 'Attach a new habit to one you already have.'],
    when: ['Saat kamu sering lupa menjalankan kebiasaan baru.', 'When you keep forgetting a new habit.'],
    steps: [
      ['Pilih kebiasaan yang pasti kamu lakukan tiap hari.', 'Pick something you already do every day.'],
      ['Tempelkan satu kebiasaan kecil sesudahnya.', 'Attach one small habit right after it.'],
      ['Ucapkan kalimatnya, lalu jadikan kebiasaan supaya bisa dicentang.', 'Say the sentence, then turn it into a habit you can tick.'],
    ],
    example: ['Setelah menyeduh kopi pagi, aku akan membaca dua halaman buku di meja makan.', 'After making my morning coffee, I will read two pages at the dining table.'],
    sentence: ['Setelah {anchor}, aku akan {new} di {place}.', 'After I {anchor}, I will {new} at {place}.'],
    fields: [
      ['text', 'anchor', ['Setelah aku …', 'After I …'], ['cth. menyeduh kopi pagi', 'e.g. make my morning coffee']],
      ['text', 'new', ['Aku akan …', 'I will …'], ['cth. membaca 2 halaman', 'e.g. read 2 pages']],
      ['text', 'place', ['Di mana?', 'Where?'], ['cth. meja makan', 'e.g. the dining table']],
    ],
  },
  {
    id: 'loop', cat: 'habit', icon: 'restore', result: 'habit', habit: 'habit',
    name: ['Lingkaran kebiasaan', 'Habit loop'],
    short: ['Rancang pemicu, rutinitas, dan hadiah supaya kebiasaan bertahan.', 'Design the cue, routine, and reward so a habit lasts.'],
    when: ['Saat ingin membangun kebiasaan baik atau mengganti yang buruk.', 'When building a good habit or replacing a bad one.'],
    steps: [
      ['Tentukan pemicu yang terlihat jelas.', 'Choose a cue you cannot miss.'],
      ['Buat rutinitasnya semudah mungkin.', 'Make the routine as easy as possible.'],
      ['Beri hadiah kecil segera sesudahnya.', 'Give yourself a small reward right after.'],
      ['Untuk mengganti kebiasaan buruk, pertahankan pemicu dan hadiahnya, ganti rutinitasnya.', 'To replace a bad habit, keep the cue and reward and swap the routine.'],
    ],
    example: ['Pemicu: botol minum di meja. Rutinitas: minum tiap ganti tugas. Hadiah: centang dan regangkan badan.', 'Cue: a bottle on the desk. Routine: drink at every task change. Reward: tick it and stretch.'],
    fields: [
      ['text', 'habit', ['Kebiasaan yang diinginkan', 'Habit you want'], ['cth. Minum air 8 gelas', 'e.g. Drink 8 glasses of water']],
      ['text', 'cue', ['Pemicu: apa yang mengingatkan?', 'Cue: what reminds you?'], ['cth. Botol minum di meja kerja', 'e.g. A bottle on your desk']],
      ['text', 'easy', ['Rutinitas: bagaimana supaya mudah?', 'Routine: how do you make it easy?'], ['cth. Isi botol malam sebelumnya', 'e.g. Fill the bottle the night before']],
      ['text', 'reward', ['Hadiah: apa yang membuatnya menyenangkan?', 'Reward: what makes it satisfying?'], ['cth. Centang lalu dengar satu lagu', 'e.g. Tick it, then play one song']],
      ['text', 'block', ['Hambatan yang perlu disingkirkan', 'Obstacle to remove'], ['cth. Minuman manis di kulkas', 'e.g. Sweet drinks in the fridge']],
    ],
  },
  {
    id: 'tiny', cat: 'habit', icon: 'sunrise', result: 'mini', habit: 'mini',
    name: ['Aturan 2 menit', 'Two-minute rule'],
    short: ['Kecilkan kebiasaan sampai bisa selesai dalam dua menit.', 'Shrink a habit until it takes two minutes.'],
    when: ['Saat kebiasaan baru terasa berat bahkan sebelum dimulai.', 'When a new habit feels heavy before you even start.'],
    steps: [
      ['Tulis kebiasaan yang kamu inginkan.', 'Write the habit you want.'],
      ['Kecilkan sampai mustahil gagal: dua menit saja.', 'Shrink it until you cannot fail: just two minutes.'],
      ['Lakukan versi kecilnya selama dua minggu sebelum ditambah.', 'Do the small version for two weeks before adding more.'],
    ],
    example: ['“Rajin membaca” menjadi “baca satu halaman sebelum tidur”.', '“Read more” becomes “read one page before bed”.'],
    fields: [
      ['text', 'big', ['Kebiasaan yang diinginkan', 'Habit you want'], ['cth. Rajin membaca buku', 'e.g. Read more books']],
      ['text', 'mini', ['Versi dua menitnya', 'Two-minute version'], ['cth. Baca satu halaman', 'e.g. Read one page'], { task: true }],
      ['text', 'when', ['Kapan dan di mana?', 'When and where?'], ['cth. Di kasur, sebelum tidur', 'e.g. In bed, before sleep']],
      ['text', 'grow', ['Kalau sudah lancar, naikkan jadi', 'When it is easy, grow it to'], ['cth. 5 halaman', 'e.g. 5 pages']],
    ],
  },
  {
    id: 'challenge', cat: 'habit', icon: 'flame', tool: 'challenge', habit: 'what',
    name: ['Tantangan 30 hari', '30-day challenge'],
    short: ['Satu hal kecil, tiap hari, selama 30 hari.', 'One small thing, every day, for 30 days.'],
    when: ['Saat ingin mencoba sesuatu tanpa janji seumur hidup.', 'When you want to try something without a lifetime promise.'],
    steps: [
      ['Pilih satu hal yang bisa dilakukan tiap hari.', 'Pick one thing you can do every day.'],
      ['Centang kotaknya tiap kali berhasil.', 'Tick the box each day you do it.'],
      ['Kalau bolong sehari, lanjutkan besok. Jangan bolong dua kali berturut-turut.', 'If you miss a day, go on tomorrow. Never miss twice in a row.'],
    ],
    example: ['30 hari tanpa ponsel di meja makan.', '30 days without phones at the dinner table.'],
    fields: [
      ['text', 'what', ['Yang dilakukan tiap hari', 'What you do every day'], ['cth. Menulis jurnal 5 menit', 'e.g. Write a journal for 5 minutes']],
      ['date', 'start', ['Mulai tanggal', 'Start date']],
      ['tool'],
    ],
  },
  {
    id: 'kaizen', cat: 'habit', icon: 'steps', result: 'area',
    name: ['Kaizen (1% lebih baik)', 'Kaizen (1% better)'],
    short: ['Perbaikan kecil yang terus menerus, bukan perubahan besar sekali.', 'Small, steady improvements instead of one big change.'],
    when: ['Saat perubahan besar selalu gagal di tengah jalan.', 'When big changes always fail halfway.'],
    steps: [
      ['Pilih satu bagian hidup yang ingin diperbaiki.', 'Pick one part of life to improve.'],
      ['Tulis perbaikan yang sangat kecil.', 'Write very small improvements.'],
      ['Kerjakan satu per hari, lalu catat hasilnya.', 'Do one a day, then note the result.'],
    ],
    example: ['Area: meja kerja. Hari ini: buang tiga kertas. Besok: rapikan kabel.', 'Area: my desk. Today: throw away three papers. Tomorrow: tidy the cables.'],
    fields: [
      ['text', 'area', ['Bagian yang ingin diperbaiki', 'Area to improve'], ['cth. Meja kerja', 'e.g. My desk']],
      ['list', 'steps', ['Perbaikan kecil', 'Small improvements'], ['cth. Buang 3 kertas lama', 'e.g. Throw away 3 old papers'], { check: true, task: true }],
      ['area', 'result', ['Yang sudah terasa berbeda', 'What already feels different'], ['Tulis perubahan sekecil apa pun', 'Write any change, however small']],
    ],
  },

  /* ================= Belajar ================= */
  {
    id: 'feynman', cat: 'learn', icon: 'bulb', result: 'topic',
    name: ['Teknik Feynman', 'Feynman technique'],
    short: ['Jelaskan dengan bahasa sederhana untuk tahu bagian yang belum paham.', 'Explain it simply to find what you do not understand yet.'],
    when: ['Saat merasa paham setelah membaca, tapi sulit menjelaskannya.', 'When you feel you understand but cannot explain it.'],
    steps: [
      ['Tulis topiknya.', 'Write the topic.'],
      ['Jelaskan seolah kepada anak 12 tahun, tanpa melihat buku.', 'Explain it as if to a 12-year-old, without the book.'],
      ['Catat bagian yang macet, lalu pelajari lagi bagian itu saja.', 'Note where you got stuck and study only that part again.'],
      ['Tulis ulang dengan lebih sederhana.', 'Write it again, simpler.'],
    ],
    example: ['Inflasi: harga naik sehingga uang yang sama membeli lebih sedikit. Macet di: kenapa bank menaikkan bunga?', 'Inflation: prices rise so the same money buys less. Stuck at: why do banks raise interest rates?'],
    fields: [
      ['text', 'topic', ['Topik', 'Topic'], ['cth. Inflasi', 'e.g. Inflation']],
      ['area', 'explain', ['Jelaskan dengan bahasa sederhana', 'Explain it in simple words'], ['Bayangkan menjelaskan ke anak 12 tahun…', 'Imagine telling a 12-year-old…'], { rows: 5 }],
      ['list', 'gaps', ['Bagian yang masih macet', 'Where you got stuck'], ['Yang belum bisa kujelaskan…', 'What I could not explain…'], { check: true, task: true }],
      ['area', 'again', ['Penjelasan kedua, lebih singkat', 'Second explanation, shorter'], ['Tulis lagi setelah mempelajari yang macet', 'Write it again after studying the gaps'], { rows: 4 }],
    ],
  },
  {
    id: 'leitner', cat: 'learn', icon: 'archive', tool: 'cards',
    name: ['Kartu ulang (Leitner)', 'Flashcards (Leitner)'],
    short: ['Kartu tanya-jawab yang muncul lagi tepat sebelum kamu lupa.', 'Question cards that return right before you forget.'],
    when: ['Saat menghafal kosakata, rumus, istilah, atau materi ujian.', 'When memorising words, formulas, terms, or exam material.'],
    steps: [
      ['Buat kartu: pertanyaan di depan, jawaban di belakang.', 'Make cards: question on the front, answer on the back.'],
      ['Tekan “Ulangi kartu” dan jawab dalam hati sebelum melihat.', 'Press “Review cards” and answer in your head first.'],
      ['Yang ingat akan muncul makin jarang, yang lupa muncul lagi hari ini.', 'Cards you know come back less often, forgotten ones return today.'],
      ['Buka tiap hari, cukup beberapa menit.', 'Open it daily, a few minutes is enough.'],
    ],
    example: ['Depan: “ephemeral”. Belakang: “berlangsung sebentar”.', 'Front: “ephemeral”. Back: “lasting a short time”.'],
  },
  {
    id: 'cornell', cat: 'learn', icon: 'note', result: 'topic', layout: 'cornell',
    name: ['Catatan Cornell', 'Cornell notes'],
    short: ['Catatan, kata kunci, dan ringkasan dalam satu halaman.', 'Notes, cues, and a summary on one page.'],
    when: ['Saat mengikuti kelas, rapat, atau membaca buku.', 'When attending a class, a meeting, or reading a book.'],
    steps: [
      ['Selama belajar, tulis di bagian Catatan.', 'While learning, write in Notes.'],
      ['Sesudahnya, tulis pertanyaan atau kata kunci di sisi kiri.', 'Afterwards, write questions or cues on the left.'],
      ['Tutup catatan dan coba jawab dari kata kuncinya.', 'Cover the notes and answer from the cues.'],
      ['Tutup dengan ringkasan 2–3 kalimat.', 'Finish with a 2–3 sentence summary.'],
    ],
    example: ['Kata kunci: “Fotosintesis butuh apa?” Catatan: cahaya, air, CO₂. Ringkasan: tumbuhan mengubah cahaya jadi makanan.', 'Cue: “What does photosynthesis need?” Notes: light, water, CO₂. Summary: plants turn light into food.'],
    fields: [
      ['text', 'topic', ['Topik & tanggal', 'Topic & date'], ['cth. Biologi, bab 3', 'e.g. Biology, chapter 3'], { wide: true }],
      ['area', 'cues', ['Kata kunci & pertanyaan', 'Cues & questions'], ['Ditulis sesudah belajar', 'Written after learning'], { rows: 10 }],
      ['area', 'notes', ['Catatan', 'Notes'], ['Ditulis selama belajar', 'Written while learning'], { rows: 10 }],
      ['area', 'summary', ['Ringkasan', 'Summary'], ['2–3 kalimat dengan bahasamu sendiri', '2–3 sentences in your own words'], { rows: 3, wide: true }],
    ],
  },
  {
    id: 'sq3r', cat: 'learn', icon: 'open', result: 'book',
    name: ['SQ3R (membaca aktif)', 'SQ3R (active reading)'],
    short: ['Tinjau, tanya, baca, ucapkan, ulangi.', 'Survey, question, read, recite, review.'],
    when: ['Saat membaca buku pelajaran atau artikel panjang.', 'When reading a textbook or a long article.'],
    steps: [
      ['Tinjau: lihat judul, gambar, dan ringkasan selama 3 menit.', 'Survey: look at headings, pictures, and summaries for 3 minutes.'],
      ['Tanya: ubah judul jadi pertanyaan.', 'Question: turn headings into questions.'],
      ['Baca untuk menjawab pertanyaan itu.', 'Read to answer those questions.'],
      ['Ucapkan jawabannya tanpa melihat, lalu ulangi besok.', 'Recite the answers without looking, then review tomorrow.'],
    ],
    example: ['Judul “Sistem Pencernaan” jadi “Apa yang terjadi pada makanan di lambung?”', 'The heading “Digestive system” becomes “What happens to food in the stomach?”'],
    fields: [
      ['text', 'book', ['Bacaan', 'Reading'], ['cth. Biologi bab 4', 'e.g. Biology chapter 4']],
      ['area', 'survey', ['Tinjau: ini tentang apa?', 'Survey: what is it about?'], ['Kesan dari judul dan gambar', 'Impression from headings and pictures']],
      ['list', 'qs', ['Tanya: centang yang sudah bisa dijawab tanpa melihat', 'Question: tick what you can answer without looking'], ['Pertanyaan…', 'Question…'], { check: true }],
      ['area', 'recite', ['Ucapkan: jawaban dengan kata sendiri', 'Recite: answers in your own words'], ['Tulis tanpa melihat bacaan', 'Write without looking at the text'], { rows: 4 }],
      ['area', 'review', ['Ulangi: yang masih perlu dibaca lagi', 'Review: what needs another read'], ['Dicek besok', 'Check tomorrow']],
    ],
  },
  {
    id: 'deliberate', cat: 'learn', icon: 'target', result: 'skill',
    name: ['Latihan terarah', 'Deliberate practice'],
    short: ['Latih satu bagian tersulit, cari masukan, ulangi.', 'Practise the hardest part, get feedback, repeat.'],
    when: ['Saat sudah sering berlatih tapi kemampuanmu tidak naik.', 'When you practise a lot but stop improving.'],
    steps: [
      ['Pecah kemampuan jadi bagian kecil, pilih yang paling lemah.', 'Split the skill into parts and pick the weakest.'],
      ['Tentukan target yang bisa diukur untuk satu sesi.', 'Set a measurable target for one session.'],
      ['Cari masukan: rekaman, guru, atau teman.', 'Get feedback: a recording, a teacher, or a friend.'],
      ['Catat hasil tiap sesi.', 'Log each session.'],
    ],
    example: ['Gitar: perpindahan akor F ke C. Target 20 kali bersih per menit. Masukan: rekam suara.', 'Guitar: changing from F to C. Target 20 clean changes a minute. Feedback: record the sound.'],
    fields: [
      ['text', 'skill', ['Kemampuan', 'Skill'], ['cth. Bermain gitar', 'e.g. Playing guitar']],
      ['text', 'part', ['Bagian yang paling lemah', 'Weakest part'], ['cth. Pindah akor F ke C', 'e.g. Changing from F to C'], { task: true }],
      ['text', 'target', ['Target satu sesi', 'Target for one session'], ['cth. 20 kali bersih per menit', 'e.g. 20 clean changes a minute']],
      ['text', 'feedback', ['Dari mana masukannya?', 'Where does feedback come from?'], ['cth. Rekaman ponsel', 'e.g. Phone recording']],
      ['list', 'log', ['Catatan sesi', 'Session log'], ['cth. 14 kali, masih kaku di jari manis', 'e.g. 14 times, ring finger still stiff'], { date: true }],
    ],
  },

  /* ================= Refleksi & ketenangan ================= */
  {
    id: 'wheel', cat: 'reflect', icon: 'sparkle', tool: 'wheel',
    name: ['Roda kehidupan', 'Wheel of life'],
    short: ['Nilai delapan bagian hidup dan lihat mana yang timpang.', 'Score eight areas of life and see what is out of balance.'],
    when: ['Saat merasa ada yang kurang tapi tidak tahu apa. Cocok diulang tiap bulan.', 'When something feels off but you cannot name it. Good to repeat monthly.'],
    steps: [
      ['Geser nilai 1–10 menurut perasaanmu sekarang.', 'Set 1–10 by how you feel right now.'],
      ['Lihat dua bagian terendah.', 'Look at the two lowest areas.'],
      ['Pilih satu langkah kecil untuk salah satunya.', 'Pick one small step for one of them.'],
      ['Ulangi bulan depan dan bandingkan.', 'Repeat next month and compare.'],
    ],
    example: ['Kesehatan 4, pertemanan 3. Langkah: ajak satu teman jalan pagi Minggu ini.', 'Health 4, friendships 3. Step: invite one friend for a morning walk this Sunday.'],
    fields: [
      ['tool'],
      ['list', 'actions', ['Langkah kecil', 'Small steps'], ['Untuk bagian yang terendah…', 'For the lowest area…'], { check: true, task: true }],
    ],
  },
  {
    id: 'ikigai', cat: 'reflect', icon: 'sunrise', layout: 'quad', result: 'sum',
    name: ['Ikigai', 'Ikigai'],
    short: ['Cari titik temu antara yang disukai, dikuasai, dibutuhkan, dan dibayar.', 'Find where what you love, do well, is needed, and pays all meet.'],
    when: ['Saat memikirkan arah karier atau alasan bangun pagi.', 'When thinking about career direction or your reason to get up.'],
    steps: [
      ['Isi keempat kotak sejujurnya.', 'Fill in all four boxes honestly.'],
      ['Cari hal yang muncul di lebih dari satu kotak.', 'Look for things that appear in more than one box.'],
      ['Tulis satu kalimat ikigai-mu, lalu coba dalam skala kecil.', 'Write your ikigai in one sentence, then try it on a small scale.'],
    ],
    example: ['Suka bercerita, pandai menggambar, anak butuh bacaan, buku anak ada pasarnya: membuat buku cerita bergambar.', 'Love stories, draw well, children need books, picture books sell: make picture books.'],
    fields: [
      ['list', 'love', ['Yang kusukai', 'What I love'], ['Lupa waktu saat…', 'I lose track of time when…'], { tone: 'rose' }],
      ['list', 'good', ['Yang kukuasai', 'What I am good at'], ['Orang sering minta tolong soal…', 'People ask me for help with…'], { tone: 'butter' }],
      ['list', 'need', ['Yang dibutuhkan orang', 'What people need'], ['Orang di sekitarku butuh…', 'People around me need…'], { tone: 'mint' }],
      ['list', 'paid', ['Yang bisa menghasilkan', 'What I can be paid for'], ['Orang mau membayar untuk…', 'People would pay for…'], { tone: 'sky' }],
      ['area', 'sum', ['Titik temunya', 'Where they meet'], ['Satu kalimat: aku ingin …', 'One sentence: I want to …'], { wide: true }],
      ['list', 'actions', ['Percobaan kecil', 'Small experiments'], ['cth. Gambar satu cerita pendek', 'e.g. Draw one short story'], { check: true, task: true, wide: true }],
    ],
  },
  {
    id: 'gratitude', cat: 'reflect', icon: 'heart', result: 'three',
    name: ['Jurnal syukur', 'Gratitude journal'],
    short: ['Tiga hal baik hari ini dan kenapa itu terjadi.', 'Three good things today and why they happened.'],
    when: ['Sebelum tidur, terutama setelah hari yang berat.', 'Before bed, especially after a hard day.'],
    steps: [
      ['Tulis tiga hal baik, sekecil apa pun.', 'Write three good things, however small.'],
      ['Tulis kenapa salah satunya terjadi.', 'Write why one of them happened.'],
      ['Kalau ada orang yang berperan, sampaikan terima kasih.', 'If someone played a part, thank them.'],
    ],
    example: ['Teh hangat saat hujan. Bus datang tepat waktu. Adik menelepon tanpa diminta.', 'Hot tea in the rain. The bus came on time. My sibling called just to talk.'],
    fields: [
      ['list', 'three', ['Tiga hal baik hari ini', 'Three good things today'], ['Aku bersyukur untuk…', 'I am grateful for…'], { rank: true, max: 3 }],
      ['area', 'why', ['Kenapa salah satunya terjadi?', 'Why did one of them happen?'], ['cth. Karena aku berani bertanya', 'e.g. Because I dared to ask']],
      ['text', 'thank', ['Siapa yang ingin kuucapkan terima kasih?', 'Who do I want to thank?'], ['cth. Ucapkan terima kasih ke Rani', 'e.g. Thank Rani'], { task: true }],
    ],
  },
  {
    id: 'weekly', cat: 'reflect', layout: 'board', icon: 'calendar', result: 'focus',
    name: ['Refleksi mingguan', 'Weekly review'],
    short: ['Lihat minggu ini, lalu pilih yang diteruskan dan dihentikan.', 'Look at your week, then choose what to keep and stop.'],
    when: ['Seminggu sekali, misalnya Minggu sore selama 15 menit.', 'Once a week, for example 15 minutes on Sunday afternoon.'],
    steps: [
      ['Lihat angka minggu ini di bagian atas.', 'Look at this week’s numbers at the top.'],
      ['Tulis yang berjalan baik dan yang berat.', 'Write what went well and what was hard.'],
      ['Pilih: mulai, hentikan, teruskan.', 'Choose: start, stop, continue.'],
      ['Tentukan satu fokus minggu depan.', 'Set one focus for next week.'],
    ],
    example: ['Teruskan: jalan pagi. Hentikan: rapat tanpa agenda. Fokus: selesaikan portofolio.', 'Continue: morning walks. Stop: meetings without an agenda. Focus: finish the portfolio.'],
    tool: 'week',
    fields: [
      ['tool'],
      ['area', 'good', ['Yang berjalan baik', 'What went well'], ['Kemenangan sekecil apa pun', 'Any win, however small']],
      ['area', 'hard', ['Yang terasa berat', 'What was hard'], ['Apa penyebabnya?', 'What caused it?']],
      ['list', 'start', ['Mulai', 'Start'], ['Yang mau kumulai…', 'I want to start…'], { task: true, tone: 'mint' }],
      ['list', 'stop', ['Hentikan', 'Stop'], ['Yang mau kuhentikan…', 'I want to stop…'], { tone: 'rose' }],
      ['list', 'keep', ['Teruskan', 'Continue'], ['Yang mau kuteruskan…', 'I want to continue…'], { tone: 'butter' }],
      ['text', 'focus', ['Satu fokus minggu depan', 'One focus for next week'], ['cth. Selesaikan portofolio', 'e.g. Finish the portfolio'], { task: true }],
    ],
  },
  {
    id: 'thoughts', cat: 'reflect', icon: 'eye', result: 'balanced',
    name: ['Catatan pikiran', 'Thought record'],
    short: ['Uji pikiran yang mengganggu dengan bukti, lalu cari sudut pandang yang lebih seimbang.', 'Test an upsetting thought against evidence and find a fairer view.'],
    when: ['Saat pikiran buruk terus berputar. Ini alat latihan, bukan pengganti bantuan psikolog atau dokter.', 'When a bad thought keeps circling. This is an exercise, not a replacement for a psychologist or doctor.'],
    steps: [
      ['Tulis kejadian dan pikiran yang muncul.', 'Write what happened and the thought that came up.'],
      ['Kumpulkan bukti yang mendukung dan yang menentang.', 'Gather evidence for and against it.'],
      ['Tulis pikiran yang lebih seimbang.', 'Write a more balanced thought.'],
      ['Bila terasa sangat berat atau berlangsung lama, bicaralah dengan orang tepercaya atau tenaga profesional.', 'If it feels very heavy or lasts long, talk to someone you trust or a professional.'],
    ],
    example: ['Pikiran: “Aku selalu gagal.” Bukti menentang: dua proyek selesai bulan lalu. Seimbang: “Kali ini belum berhasil, dan aku tahu yang perlu diubah.”', 'Thought: “I always fail.” Against: two projects finished last month. Balanced: “This one did not work, and I know what to change.”'],
    fields: [
      ['area', 'event', ['Apa yang terjadi?', 'What happened?'], ['Fakta saja, tanpa penilaian', 'Facts only, no judgement']],
      ['text', 'thought', ['Pikiran yang muncul', 'The thought'], ['cth. Aku selalu gagal', 'e.g. I always fail']],
      ['list', 'pro', ['Bukti yang mendukung', 'Evidence for'], ['Fakta…', 'Fact…'], { tone: 'peach' }],
      ['list', 'con', ['Bukti yang menentang', 'Evidence against'], ['Fakta…', 'Fact…'], { tone: 'mint' }],
      ['area', 'balanced', ['Pikiran yang lebih seimbang', 'A more balanced thought'], ['Apa yang akan kukatakan ke teman?', 'What would I tell a friend?']],
    ],
  },
  {
    id: 'breath', cat: 'reflect', icon: 'heart', tool: 'breath', single: true,
    name: ['Latihan napas', 'Breathing exercise'],
    short: ['Tenangkan diri dalam satu sampai tiga menit.', 'Calm down in one to three minutes.'],
    when: ['Saat tegang, sebelum rapat, atau sebelum tidur.', 'When tense, before a meeting, or before sleep.'],
    steps: [
      ['Duduk nyaman dan pilih polanya.', 'Sit comfortably and pick a pattern.'],
      ['Ikuti lingkaran: membesar tarik napas, mengecil buang napas.', 'Follow the circle: breathe in as it grows, out as it shrinks.'],
      ['Berhenti kalau pusing, lalu bernapas biasa.', 'Stop if you feel dizzy and breathe normally.'],
    ],
    example: ['Napas kotak: tarik 4 hitungan, tahan 4, buang 4, tahan 4. Ulangi empat kali.', 'Box breathing: in for 4, hold 4, out 4, hold 4. Repeat four times.'],
  },
];

// Delapan bagian Roda kehidupan.
const SD_WHEEL = [
  ['health', ['Kesehatan', 'Health']],
  ['work', ['Karier & belajar', 'Career & study']],
  ['money', ['Keuangan', 'Money']],
  ['family', ['Keluarga', 'Family']],
  ['friends', ['Pertemanan', 'Friends']],
  ['growth', ['Diri sendiri', 'Growth']],
  ['fun', ['Kesenangan', 'Fun']],
  ['home', ['Rumah', 'Home']],
];

// Pola napas: [detik tarik, tahan, buang, tahan].
const SD_BREATHS = [
  { id: 'box', name: ['Napas kotak 4-4-4-4', 'Box breathing 4-4-4-4'], beat: [4, 4, 4, 4], rounds: 6 },
  { id: 'calm', name: ['Tenang 4-6', 'Calm 4-6'], beat: [4, 0, 6, 0], rounds: 9 },
  { id: 'sleep', name: ['Menjelang tidur 4-7-8', 'Before sleep 4-7-8'], beat: [4, 7, 8, 0], rounds: 4 },
];
