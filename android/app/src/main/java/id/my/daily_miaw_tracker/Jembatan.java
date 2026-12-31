package id.my.daily_miaw_tracker;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import java.util.List;
import java.util.stream.Collectors;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * window.MiawAndroid untuk situs (dipakai oleh public/js/modules/android-app.js).
 * Hanya halaman milik kita yang boleh memakainya; lihat Halaman.
 */
final class Jembatan {
    interface Layar {
        void izin(String jenis);
        void simpan(String nama, String jenis, String isiBase64);
        void tema(boolean gelap);
        void beres();
    }

    private final Context c;
    private final Layar layar;
    private final boolean latar;
    private final Handler utama = new Handler(Looper.getMainLooper());
    volatile boolean situsKita;

    Jembatan(Context c, boolean latar, Layar layar) {
        this.c = c.getApplicationContext();
        this.latar = latar;
        this.layar = layar;
    }

    @JavascriptInterface
    public int versi() { return BuildConfig.VERSION_CODE; }

    /** Benar bila halaman ini hanya dibuka diam-diam untuk menyimpan centang. */
    @JavascriptInterface
    public boolean latar() { return latar; }

    @JavascriptInterface
    public void pasang(String akun, String jadwal) {
        if (situsKita && !akun.isEmpty()) Alarm.pasang(c, akun, jadwal);
    }

    @JavascriptInterface
    public void matikan() { if (situsKita) Alarm.mati(c); }

    @JavascriptInterface
    public void coba() { if (situsKita) Alarm.coba(c); }

    /** Centang dari jendela alarm milik akun ini yang belum masuk ke situs. */
    @JavascriptInterface
    public String centang(String akun) {
        if (!situsKita) return "[]";
        return Janji.tulis(new Catatan(c).daftar(Catatan.CENTANG).stream().filter(j -> j.akun.equals(akun)).collect(Collectors.toList()));
    }

    /** Situs sudah menyimpannya. */
    @JavascriptInterface
    public void terima(String daftar) {
        if (!situsKita) return;
        List<Janji> sudah = Janji.baca(daftar);
        synchronized (Alarm.class) { new Catatan(c).buang(Catatan.CENTANG, sudah); }
    }

    @JavascriptInterface
    public String keadaan() {
        try {
            JSONObject o = Izin.keadaan(c);
            if (situsKita) o.put("akun", new Catatan(c).akun());
            return o.toString();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    @JavascriptInterface
    public void izin(String jenis) { if (situsKita) utama.post(() -> layar.izin(jenis)); }

    @JavascriptInterface
    public void simpan(String nama, String jenis, String isiBase64) { if (situsKita) utama.post(() -> layar.simpan(nama, jenis, isiBase64)); }

    @JavascriptInterface
    public void tampilan(String bahasa, boolean gelap) {
        if (!situsKita) return;
        new Catatan(c).tampilan(bahasa, gelap);
        utama.post(() -> layar.tema(gelap));
    }

    @JavascriptInterface
    public void beres() { utama.post(layar::beres); }
}
