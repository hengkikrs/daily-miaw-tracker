package id.my.daily_miaw_tracker;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Menjadwalkan, membunyikan, dan mencatat alarm. Alurnya:
 * jadwal dari situs → AlarmManager → AlarmReceiver → periksa() → bunyikan() → jendela AlarmActivity
 * + notifikasi berbunyi → mulai()/tunda()/tutup() → notifikasi dengan detik berjalan → selesai().
 */
final class Alarm {
    static final String KANAL_ALARM = "alarm";
    private static final String KANAL_SENYAP = "senyap";
    private static final String KANAL_JALAN = "jalan";
    private static final int NOTIF_ALARM = 1;
    private static final int NOTIF_SENYAP = 2;
    private static final int NOTIF_JALAN = 3;
    private static final long MENIT = 60_000;
    private static final long BATAS_TELAT = 180 * MENIT;  // mis. HP mati: lebih lama dari ini tidak diingatkan lagi
    private static final long TANPA_BUNYI = 10 * MENIT;   // terlambat lebih dari ini cukup notifikasi senyap
    private static final long LAMA_BUNYI = MENIT;
    private static final long LAMA_TUNDA = 10 * MENIT;

    private Alarm() { }

    /* ---------- Dari situs ---------- */

    static synchronized void pasang(Context c, String akun, String jadwal) {
        periksa(c); // yang jatuh tempo menurut jadwal lama dibunyikan dulu
        Catatan catatan = new Catatan(c);
        if (catatan.nyala() && catatan.akun().equals(akun) && catatan.jadwalTeks().equals(jadwal)) return;
        if (!catatan.akun().equals(akun)) mati(c);
        catatan.nyalakan(akun, jadwal, System.currentTimeMillis());
        rapikan(c);
        jadwalkan(c);
        SinkronJob.berkala(c);
    }

    static synchronized void mati(Context c) {
        new Catatan(c).matikan();
        notif(c).cancelAll();
        jadwalkan(c);
        AlarmActivity.segarkan();
        SinkronJob.berhenti(c);
    }

    static synchronized void coba(Context c) {
        new Catatan(c).cobaPada(System.currentTimeMillis() + 5000);
        jadwalkan(c);
    }

    /** Kebiasaan yang dicentang atau dihapus di situs tidak perlu tampil lagi. */
    private static void rapikan(Context c) {
        Catatan catatan = new Catatan(c);
        Jadwal jadwal = catatan.jadwal();
        for (String kunci : new String[] {Catatan.TAMPIL, Catatan.SENYAP, Catatan.TUNDA, Catatan.JALAN}) {
            List<Janji> semua = catatan.daftar(kunci);
            List<Janji> usang = semua.stream().filter(j -> !j.contoh() && !jadwal.berlaku(j)).collect(Collectors.toList());
            if (usang.isEmpty()) continue;
            catatan.daftar(kunci, Catatan.tanpa(semua, usang));
            if (kunci.equals(Catatan.SENYAP)) usang.forEach(j -> notif(c).cancel(j.induk(), NOTIF_SENYAP));
            if (kunci.equals(Catatan.JALAN)) usang.forEach(j -> notif(c).cancel(j.kunci(), NOTIF_JALAN));
        }
        if (catatan.daftar(Catatan.TAMPIL).isEmpty()) notif(c).cancel(NOTIF_ALARM);
        AlarmActivity.segarkan();
    }

    /* ---------- Waktunya ---------- */

    static synchronized void periksa(Context c) {
        Catatan catatan = new Catatan(c);
        long kini = System.currentTimeMillis();
        ZoneId zona = ZoneId.systemDefault();
        List<Janji> baru = new ArrayList<>();
        if (catatan.nyala()) {
            long dari = Math.max(Math.min(catatan.terakhir(), kini), kini - BATAS_TELAT);
            baru.addAll(Catatan.tanpa(catatan.jadwal().antara(dari, kini, zona), catatan.daftar(Catatan.SELESAI)));
            List<Janji> tunda = catatan.daftar(Catatan.TUNDA).stream().filter(j -> j.tundaSampai <= kini).collect(Collectors.toList());
            catatan.buang(Catatan.TUNDA, tunda);
            baru.addAll(Catatan.tanpa(tunda, baru));
            baru = Catatan.tanpa(baru, catatan.daftar(Catatan.JALAN)); // sudah dimulai: tidak perlu diingatkan
            catatan.terakhir(kini);
        }
        if (catatan.cobaPada() > 0 && catatan.cobaPada() <= kini) {
            catatan.cobaPada(0);
            baru.add(contoh(c));
        }
        if (!baru.isEmpty()) {
            boolean telat = baru.stream().allMatch(j -> !j.contoh() && j.tundaSampai == 0 && j.waktu(zona) < kini - TANPA_BUNYI);
            if (telat) senyapkan(c, baru);
            else bunyikan(c, baru);
        }
        jadwalkan(c);
    }

    private static Janji contoh(Context c) {
        LocalDateTime kini = LocalDateTime.now();
        return new Janji(Janji.CONTOH, Catatan.bertema(c).getString(R.string.contoh), "daily", kini.toLocalDate().toString(),
            kini.toLocalTime().toString().substring(0, 5), 0);
    }

    static synchronized void jadwalkan(Context c) {
        Catatan catatan = new Catatan(c);
        long pada = Long.MAX_VALUE;
        if (catatan.nyala()) {
            long berikut = catatan.jadwal().berikutnya(catatan.terakhir(), ZoneId.systemDefault());
            if (berikut > 0) pada = berikut;
            for (Janji j : catatan.daftar(Catatan.TUNDA)) pada = Math.min(pada, j.tundaSampai);
        }
        if (catatan.cobaPada() > 0) pada = Math.min(pada, catatan.cobaPada());

        AlarmManager jam = c.getSystemService(AlarmManager.class);
        PendingIntent bunyi = siaran(c, AlarmReceiver.BUNYI, null);
        if (pada == Long.MAX_VALUE) jam.cancel(bunyi);
        else if (tepatWaktu(c)) jam.setAlarmClock(new AlarmManager.AlarmClockInfo(pada, bukaAplikasi(c)), bunyi);
        else jam.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, pada, bunyi);
    }

    static boolean tepatWaktu(Context c) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    private static void bunyikan(Context c, List<Janji> baru) {
        Catatan catatan = new Catatan(c);
        List<Janji> tampil = catatan.daftar(Catatan.TAMPIL);
        List<Janji> senyap = catatan.daftar(Catatan.SENYAP);
        String hariIni = LocalDate.now().toString();
        tampil.removeIf(x -> !x.tanggal.equals(hariIni)); // sisa kemarin yang tidak ditanggapi
        for (Janji j : baru) {
            // jam sebelumnya dari kebiasaan yang sama digantikan jam yang baru
            tampil.removeIf(x -> x.induk().equals(j.induk()));
            if (senyap.removeIf(x -> x.induk().equals(j.induk()))) notif(c).cancel(j.induk(), NOTIF_SENYAP);
        }
        tampil.addAll(baru);
        catatan.daftar(Catatan.TAMPIL, tampil);
        catatan.daftar(Catatan.SENYAP, senyap);

        Context t = Catatan.bertema(c);
        boolean satu = tampil.size() == 1;
        String nama = tampil.stream().map(j -> j.nama).collect(Collectors.joining(", "));
        PendingIntent jendela = PendingIntent.getActivity(c, 0, jendela(c), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = dasar(c, KANAL_ALARM)
            .setContentTitle(satu ? nama : t.getString(R.string.beberapa, tampil.size()))
            .setContentText(satu ? gabung(t.getString(R.string.waktunya, tampil.get(0).jam), rataRata(t, tampil.get(0).rata)) : nama)
            .setCategory(Notification.CATEGORY_ALARM)
            .setFullScreenIntent(jendela, true)
            .setContentIntent(jendela)
            .setDeleteIntent(siaran(c, AlarmReceiver.DIAM, null))
            .setTimeoutAfter(LAMA_BUNYI)
            .setOngoing(true)
            .setActions(satu
                ? new Notification.Action[] {aksi(c, t.getString(R.string.mulai), siaran(c, AlarmReceiver.MULAI, tampil)), aksi(c, t.getString(R.string.tunda), siaran(c, AlarmReceiver.TUNDA, tampil))}
                : new Notification.Action[] {aksi(c, t.getString(R.string.tunda), siaran(c, AlarmReceiver.TUNDA, tampil))}) // masing-masing dimulai di jendelanya
            .build();
        n.flags |= Notification.FLAG_INSISTENT; // ulangi bunyi dan getar sampai ditanggapi
        notif(c).cancel(NOTIF_ALARM);
        notif(c).notify(NOTIF_ALARM, n);
        // Tanpa izin "tampil di atas aplikasi lain", sistem hanya membuka jendela saat HP terkunci.
        if (Settings.canDrawOverlays(c) || MainActivity.terlihat) c.startActivity(jendela(c));
    }

    /** Notifikasi biasa tanpa bunyi, supaya masih bisa dicentang nanti. */
    private static void senyapkan(Context c, List<Janji> daftar) {
        Catatan catatan = new Catatan(c);
        Context t = Catatan.bertema(c);
        List<Janji> sisa = daftar.stream().filter(j -> !j.contoh()).collect(Collectors.toList());
        List<Janji> senyap = catatan.daftar(Catatan.SENYAP);
        for (Janji j : sisa) {
            senyap.removeIf(x -> x.induk().equals(j.induk()));
            senyap.add(j);
            Intent buka = jendela(c).setAction(j.kunci()).putExtra(AlarmReceiver.DAFTAR, Janji.tulis(Collections.singletonList(j)));
            notif(c).notify(j.induk(), NOTIF_SENYAP, dasar(c, KANAL_SENYAP)
                .setContentTitle(j.nama)
                .setContentText(gabung(t.getString(R.string.belum, j.jam), rataRata(t, j.rata)))
                .setContentIntent(PendingIntent.getActivity(c, 0, buka, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
                .setOnlyAlertOnce(true)
                .addAction(aksi(c, t.getString(R.string.mulai), siaran(c, AlarmReceiver.MULAI, Collections.singletonList(j))))
                .build());
        }
        catatan.daftar(Catatan.SENYAP, senyap);
    }

    /** Satu notifikasi per hitungan. Detiknya digambar Android sendiri, jadi tetap berjalan walau aplikasi tertutup. */
    static synchronized void tampilkanJalan(Context c) {
        Catatan catatan = new Catatan(c);
        long kini = System.currentTimeMillis();
        List<Janji> semua = catatan.daftar(Catatan.JALAN);
        List<Janji> basi = semua.stream().filter(j -> kini - j.mulai > Janji.HITUNG_PALING_LAMA).collect(Collectors.toList());
        basi.forEach(j -> notif(c).cancel(j.kunci(), NOTIF_JALAN));
        catatan.buang(Catatan.JALAN, basi);
        Context t = Catatan.bertema(c);
        for (Janji j : Catatan.tanpa(semua, basi)) {
            notif(c).notify(j.kunci(), NOTIF_JALAN, dasar(c, KANAL_JALAN)
                .setContentTitle(j.nama)
                .setContentText(j.rata > 0 ? rataRata(t, j.rata) : t.getString(R.string.sedang))
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setWhen(j.mulai)
                .setUsesChronometer(true)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(bukaAplikasi(c))
                .addAction(aksi(c, t.getString(R.string.selesai), siaran(c, AlarmReceiver.SELESAI, Collections.singletonList(j))))
                .build());
        }
    }

    /* ---------- Tanggapan pengguna ---------- */

    static synchronized void mulai(Context c, List<Janji> daftar) {
        Catatan catatan = new Catatan(c);
        long kini = System.currentTimeMillis();
        // dicatat dulu: lepas() menggambar ulang jendelanya
        catatan.tambah(Catatan.JALAN, Catatan.tanpa(daftar, catatan.daftar(Catatan.JALAN)).stream().map(j -> j.dimulai(kini)).collect(Collectors.toList()));
        lepas(c, daftar);
        tampilkanJalan(c);
    }

    /** Hanya yang sudah dimulai. Waktunya dari catatan, bukan dari tombolnya. */
    static synchronized void selesai(Context c, List<Janji> daftar) {
        Catatan catatan = new Catatan(c);
        long kini = System.currentTimeMillis();
        List<Janji> jalan = catatan.daftar(Catatan.JALAN).stream().filter(j -> Catatan.memuat(daftar, j)).collect(Collectors.toList());
        List<Janji> asli = jalan.stream().filter(j -> !j.contoh() && catatan.nyala()).map(j -> j.selesai(catatan.akun(), kini)).collect(Collectors.toList());
        catatan.buang(Catatan.JALAN, jalan);
        jalan.forEach(j -> notif(c).cancel(j.kunci(), NOTIF_JALAN));
        catatan.tambah(Catatan.CENTANG, asli);
        catatan.tambah(Catatan.SELESAI, asli);
        AlarmActivity.segarkan();
        if (asli.isEmpty()) return;
        MainActivity.kabari();
        SinkronJob.segera(c);
    }

    static synchronized void tunda(Context c, List<Janji> daftar) {
        long sampai = System.currentTimeMillis() + LAMA_TUNDA;
        new Catatan(c).tambah(Catatan.TUNDA, daftar.stream().filter(j -> !j.contoh()).map(j -> j.ditunda(sampai)).collect(Collectors.toList()));
        lepas(c, daftar);
        jadwalkan(c);
    }

    /** Jendela ditutup tanpa dicentang. */
    static synchronized void tutup(Context c) {
        List<Janji> tampil = new Catatan(c).daftar(Catatan.TAMPIL);
        lepas(c, tampil);
        senyapkan(c, tampil);
    }

    /** Hentikan bunyi; jendelanya tetap ada. */
    static void diam(Context c) { notif(c).cancel(NOTIF_ALARM); }

    /** Bunyinya habis sendiri. Kalau jendelanya sedang tidak terlihat, sisakan notifikasi senyap. */
    static synchronized void lewat(Context c) {
        if (!AlarmActivity.terlihat()) tutup(c);
    }

    /** Buka jendela untuk pengingat yang tersisa di notifikasi. */
    static synchronized void buka(Context c, List<Janji> daftar) {
        Catatan catatan = new Catatan(c);
        catatan.tambah(Catatan.TAMPIL, Catatan.tanpa(Catatan.tanpa(daftar, catatan.daftar(Catatan.SELESAI)), catatan.daftar(Catatan.JALAN)));
    }

    private static void lepas(Context c, List<Janji> daftar) {
        Catatan catatan = new Catatan(c);
        notif(c).cancel(NOTIF_ALARM);
        for (Janji j : daftar) {
            if (Catatan.memuat(catatan.daftar(Catatan.SENYAP), j)) notif(c).cancel(j.induk(), NOTIF_SENYAP);
        }
        catatan.buang(Catatan.TAMPIL, daftar);
        catatan.buang(Catatan.SENYAP, daftar);
        AlarmActivity.segarkan();
    }

    /* ---------- Tulisan ---------- */

    /** "12 mnt 30 dtk": dua satuan terbesar, sama dengan habitSpanText() di public/js/modules/habit-timer.js. */
    static String lama(Context t, int detik) {
        int jam = detik / 3600;
        int menit = detik % 3600 / 60;
        int sisa = detik % 60;
        String depan = jam > 0 ? t.getString(R.string.n_jam, jam) : menit > 0 ? t.getString(R.string.n_menit, menit) : "";
        String belakang = jam > 0 ? (menit > 0 ? t.getString(R.string.n_menit, menit) : "") : sisa > 0 ? t.getString(R.string.n_detik, sisa) : "";
        return gabung(depan, belakang);
    }

    static String rataRata(Context t, int detik) { return detik > 0 ? t.getString(R.string.rata_rata, lama(t, detik)) : ""; }

    static String gabung(String a, String b) { return a.isEmpty() || b.isEmpty() ? a + b : a + " " + b; }

    /* ---------- Notifikasi ---------- */

    static NotificationManager notif(Context c) { return c.getSystemService(NotificationManager.class); }

    static void siapkanKanal(Context c) {
        Context t = Catatan.bertema(c);
        NotificationChannel alarm = new NotificationChannel(KANAL_ALARM, t.getString(R.string.kanal_alarm), NotificationManager.IMPORTANCE_HIGH);
        Uri nada = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        // memakai volume dering: HP yang disenyapkan tetap senyap
        alarm.setSound(nada, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        alarm.enableVibration(true);
        alarm.setVibrationPattern(new long[] {0, 600, 300, 600, 1500});
        alarm.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        NotificationChannel senyap = new NotificationChannel(KANAL_SENYAP, t.getString(R.string.kanal_senyap), NotificationManager.IMPORTANCE_LOW);
        // tanpa bunyi, tetapi bukan di kelompok senyap: di sana tombol Selesai tersembunyi sampai notifikasinya dibuka
        NotificationChannel jalan = new NotificationChannel(KANAL_JALAN, t.getString(R.string.sedang), NotificationManager.IMPORTANCE_DEFAULT);
        jalan.setSound(null, null);
        jalan.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        notif(c).createNotificationChannel(alarm);
        notif(c).createNotificationChannel(jalan);
        notif(c).createNotificationChannel(senyap);
    }

    private static Notification.Builder dasar(Context c, String kanal) {
        siapkanKanal(c);
        return new Notification.Builder(c, kanal).setSmallIcon(R.drawable.ic_notif).setColor(c.getColor(R.color.hijau))
            .setVisibility(Notification.VISIBILITY_PUBLIC).setShowWhen(true);
    }

    private static Notification.Action aksi(Context c, String judul, PendingIntent jalankan) {
        return new Notification.Action.Builder(null, judul, jalankan).build();
    }

    private static Intent jendela(Context c) {
        return new Intent(c, AlarmActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    private static PendingIntent bukaAplikasi(Context c) {
        return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent siaran(Context c, String aksi, List<Janji> daftar) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(aksi);
        if (daftar != null) {
            i.putExtra(AlarmReceiver.DAFTAR, Janji.tulis(daftar));
            // pembeda, supaya tombol tiap notifikasi membawa daftarnya sendiri
            i.setData(Uri.fromParts("miaw", daftar.stream().map(Janji::kunci).collect(Collectors.joining(",")), null));
        }
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
}
