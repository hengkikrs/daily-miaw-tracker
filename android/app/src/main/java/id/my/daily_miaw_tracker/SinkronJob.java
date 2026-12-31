package id.my.daily_miaw_tracker;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

/**
 * Membuka situs tanpa tampilan: menyimpan centang dari jendela alarm ke akun, dan mengambil
 * jadwal terbaru yang mungkin diubah dari perangkat lain.
 */
public final class SinkronJob extends JobService {
    private static final int SEGERA = 1;
    private static final int BERKALA = 2;
    private static final long TIAP = 6 * 60 * 60_000L;
    private static final long PALING_LAMA = 90_000;

    private final Handler nanti = new Handler(Looper.getMainLooper());
    private WebView web;

    static void segera(Context c) {
        jadwal(c).schedule(new JobInfo.Builder(SEGERA, new ComponentName(c, SinkronJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setMinimumLatency(1500).setPersisted(true).build());
    }

    static void berkala(Context c) {
        if (jadwal(c).getPendingJob(BERKALA) != null) return;
        jadwal(c).schedule(new JobInfo.Builder(BERKALA, new ComponentName(c, SinkronJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(TIAP).setPersisted(true).build());
    }

    /** Aplikasi yang dimatikan paksa kehilangan semua tugasnya, jadi dipasang lagi begitu ada kesempatan. */
    static void lanjutkan(Context c) {
        Catatan catatan = new Catatan(c);
        if (catatan.nyala()) berkala(c);
        if (!catatan.daftar(Catatan.CENTANG).isEmpty() && jadwal(c).getPendingJob(SEGERA) == null) segera(c);
    }

    static void berhenti(Context c) { jadwal(c).cancel(BERKALA); }

    private static JobScheduler jadwal(Context c) { return c.getSystemService(JobScheduler.class); }

    @Override
    public boolean onStartJob(JobParameters p) {
        // aplikasinya sedang terbuka: sudah disimpan dari sana
        if (web != null || MainActivity.kabari()) return false;
        web = new WebView(this);
        Jembatan jembatan = new Jembatan(this, true, new Jembatan.Layar() {
            @Override public void izin(String jenis) { }
            @Override public void simpan(String nama, String jenis, String isi) { }
            @Override public void tema(boolean gelap) { }
            @Override public void beres() { tuntas(p); }
        });
        Halaman.siapkan(web, jembatan, new Halaman(jembatan) {
            @Override void gagal() { tuntas(p); }
        });
        web.loadUrl(BuildConfig.SITUS);
        nanti.postDelayed(() -> tuntas(p), PALING_LAMA);
        return true;
    }

    private void tuntas(JobParameters p) {
        if (web == null) return;
        bersihkan();
        // belum tersimpan (mis. internet terputus): sistem mencoba lagi nanti
        jobFinished(p, !new Catatan(this).daftar(Catatan.CENTANG).isEmpty());
    }

    private void bersihkan() {
        nanti.removeCallbacksAndMessages(null);
        if (web != null) web.destroy();
        web = null;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        bersihkan();
        return true;
    }
}
