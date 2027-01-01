package id.my.daily_miaw_tracker;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.HapticFeedbackConstants;
import android.view.LayoutInflater;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.Chronometer;
import android.widget.ImageView;
import android.widget.TextView;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/** Jendela alarm: kebiasaan yang waktunya tiba. Selesai baru bisa ditekan setelah Mulai, lalu detiknya berjalan. */
public final class AlarmActivity extends Activity {
    private static final long TAHAN_SENTUHAN = 700; // supaya ketikan di aplikasi lain tidak menekan tombol tanpa sengaja
    private static final long LAMA_TERANG = 60_000;
    private static final long JEDA_TUTUP = 650;

    private static AlarmActivity kini;
    private static boolean terlihat;

    private final Handler nanti = new Handler(Looper.getMainLooper());
    private final List<Janji> isi = new ArrayList<>();
    /** Yang dimulai di jendela ini; tetap tampil di sini selama jendelanya terbuka. */
    private final List<Janji> jalan = new ArrayList<>();
    private final List<Janji> tercentang = new ArrayList<>();
    private long tampilSejak;
    private boolean diam;

    @Override
    protected void attachBaseContext(Context c) { super.attachBaseContext(Catatan.bertema(c)); }

    @Override
    protected void onCreate(Bundle simpanan) {
        super.onCreate(simpanan);
        kini = this;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O_MR1) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        setContentView(R.layout.alarm);
        setFinishOnTouchOutside(false);
        findViewById(R.id.tunda).setOnClickListener(v -> { Alarm.tunda(this, belumMulai()); finish(); });
        findViewById(R.id.tutup).setOnClickListener(v -> tutup());
        mulai(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        mulai(intent);
    }

    private void mulai(Intent intent) {
        String daftar = intent.getStringExtra(AlarmReceiver.DAFTAR);
        if (daftar != null) Alarm.buka(this, Janji.baca(daftar));
        intent.removeExtra(AlarmReceiver.DAFTAR);
        tampilSejak = SystemClock.uptimeMillis();
        diam = false;
        tercentang.clear();
        jalan.clear();
        nanti.removeCallbacksAndMessages(null);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        nanti.postDelayed(() -> getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON), LAMA_TERANG);
        gambar();
    }

    /** Isi berubah dari luar: dicentang lewat notifikasi atau di situs. */
    static void segarkan() {
        AlarmActivity layar = kini;
        if (layar != null) layar.runOnUiThread(() -> { if (layar.tercentang.isEmpty()) layar.gambar(); });
    }

    static boolean terlihat() { return terlihat; }

    private void gambar() {
        Catatan catatan = new Catatan(this);
        List<Janji> berjalan = catatan.daftar(Catatan.JALAN);
        berjalan.removeIf(j -> !Catatan.memuat(jalan, j)); // yang selesai lewat notifikasi atau di situs ikut hilang
        jalan.clear();
        jalan.addAll(berjalan);
        isi.clear();
        isi.addAll(catatan.daftar(Catatan.TAMPIL));
        isi.addAll(Catatan.tanpa(jalan, isi));
        if (isi.isEmpty()) { finish(); return; }
        isi.sort((a, b) -> (b.tanggal + b.jam).compareTo(a.tanggal + a.jam));

        Janji terbaru = isi.get(0);
        this.<TextView>findViewById(R.id.jam).setText(terbaru.jam);
        Locale bahasa = getResources().getConfiguration().getLocales().get(0);
        this.<TextView>findViewById(R.id.tanggal).setText(LocalDate.parse(terbaru.tanggal).format(DateTimeFormatter.ofPattern(getString(R.string.pola_tanggal), bahasa)));
        findViewById(R.id.tunda).setEnabled(!belumMulai().isEmpty());

        ViewGroup daftar = findViewById(R.id.daftar);
        daftar.removeAllViews();
        for (Janji j : isi) {
            View baris = LayoutInflater.from(this).inflate(R.layout.baris, daftar, false);
            baris.setTag(j.kunci());
            baris.<ImageView>findViewById(R.id.gambar).setImageResource(Gambar.untuk(j.nama));
            baris.<TextView>findViewById(R.id.nama).setText(j.nama);
            TextView keterangan = baris.findViewById(R.id.keterangan);
            boolean bedaJam = !j.jam.equals(terbaru.jam) || !j.tanggal.equals(terbaru.tanggal);
            String teks = Alarm.gabung(bedaJam ? j.jam : "", Alarm.rataRata(this, j.rata));
            keterangan.setText(teks);
            keterangan.setVisibility(teks.isEmpty() ? View.GONE : View.VISIBLE);
            hitungan(baris, j);
            daftar.addView(baris);
        }
    }

    private List<Janji> belumMulai() { return Catatan.tanpa(isi, jalan); }

    /** Tombol satu kebiasaan: Mulai dan Selesai yang terkunci, atau detik yang berjalan dan Selesai. */
    private void hitungan(View baris, Janji j) {
        boolean berjalan = Catatan.memuat(jalan, j);
        Button mulai = baris.findViewById(R.id.mulai);
        Button selesai = baris.findViewById(R.id.selesai);
        Chronometer detik = baris.findViewById(R.id.detik);
        mulai.setVisibility(berjalan ? View.GONE : View.VISIBLE);
        detik.setVisibility(berjalan ? View.VISIBLE : View.GONE);
        selesai.setEnabled(berjalan);
        selesai.setContentDescription(getString(R.string.centang, j.nama));
        mulai.setOnClickListener(v -> {
            jalan.add(j);
            Alarm.mulai(this, Collections.singletonList(j)); // menggambar ulang jendela ini
        });
        selesai.setOnClickListener(v -> centang(j));
        if (!berjalan) return;
        long sejak = jalan.stream().filter(x -> x.kunci().equals(j.kunci())).mapToLong(x -> x.mulai).findFirst().orElse(System.currentTimeMillis());
        detik.setBase(SystemClock.elapsedRealtime() - (System.currentTimeMillis() - sejak)); // Chronometer memakai jam sejak HP menyala
        detik.start();
    }

    private void centang(Janji j) {
        if (Catatan.memuat(tercentang, j) || !Catatan.memuat(jalan, j)) return;
        tercentang.add(j);
        Alarm.selesai(this, Collections.singletonList(j));
        getWindow().getDecorView().performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        View baris = this.<ViewGroup>findViewById(R.id.daftar).findViewWithTag(j.kunci());
        baris.setSelected(true);
        baris.<Chronometer>findViewById(R.id.detik).stop();
        Button selesai = baris.findViewById(R.id.selesai);
        selesai.setText(R.string.tercatat);
        selesai.setEnabled(false);
        // tandanya sempat terbaca, lalu barisnya hilang; jendelanya menutup sendiri bila sudah kosong
        nanti.postDelayed(() -> {
            tercentang.clear();
            jalan.removeIf(x -> x.kunci().equals(j.kunci()));
            gambar();
        }, JEDA_TUTUP);
    }

    private void tutup() {
        Alarm.tutup(this);
        finish();
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent sentuhan) {
        if (SystemClock.uptimeMillis() - tampilSejak < TAHAN_SENTUHAN) return true;
        if (!diam) {
            diam = true;
            Alarm.diam(this);
        }
        return super.dispatchTouchEvent(sentuhan);
    }

    @Override
    public void onBackPressed() { tutup(); }

    /** Pengguna menekan tombol Beranda atau pindah aplikasi. */
    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (!isFinishing() && !getSystemService(KeyguardManager.class).isKeyguardLocked()) tutup();
    }

    @Override
    protected void onStart() {
        super.onStart();
        terlihat = true;
    }

    @Override
    protected void onStop() {
        super.onStop();
        terlihat = false;
        // layar dimatikan lewat tombol daya: berhenti berbunyi
        if (SystemClock.uptimeMillis() - tampilSejak > 2000) Alarm.diam(this);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        nanti.removeCallbacksAndMessages(null);
        if (kini == this) kini = null;
    }
}
