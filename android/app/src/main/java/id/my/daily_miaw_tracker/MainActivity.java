package id.my.daily_miaw_tracker;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;

/** Situs Miaw Tracker di dalam aplikasi. */
public final class MainActivity extends Activity implements Jembatan.Layar {
    private static final int PILIH_BERKAS = 1;
    private static final int SIMPAN_BERKAS = 2;

    private static MainActivity kini;
    static boolean terlihat;

    private WebView web;
    private Jembatan jembatan;
    private ValueCallback<Uri[]> berkasDipilih;
    private byte[] berkasDisimpan;
    private boolean gagal;
    private long matiTerakhir;

    @Override
    protected void attachBaseContext(Context c) { super.attachBaseContext(Catatan.bertema(c)); }

    @Override
    protected void onCreate(Bundle simpanan) {
        super.onCreate(simpanan);
        kini = this;
        setContentView(R.layout.utama);
        findViewById(R.id.coba_lagi).setOnClickListener(v -> { if (web == null) buatWeb(null); else web.reload(); });
        warnai(getResources().getBoolean(R.bool.gelap));
        buatWeb(getIntent().getData());
    }

    private void buatWeb(Uri alamat) {
        jembatan = new Jembatan(this, false, this);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.latar));
        this.<ViewGroup>findViewById(R.id.wadah).addView(web, 0, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        Halaman.siapkan(web, jembatan, new Halaman(jembatan) {
            @Override public void onPageStarted(WebView w, String a, android.graphics.Bitmap ikon) {
                super.onPageStarted(w, a, ikon);
                gagal = false;
            }
            @Override public void onPageFinished(WebView w, String a) { findViewById(R.id.tanpa_internet).setVisibility(gagal ? View.VISIBLE : View.GONE); }
            @Override void keluar(Uri a) { bukaDiLuar(a); }
            @Override void gagal() { gagal = true; findViewById(R.id.tanpa_internet).setVisibility(View.VISIBLE); }
            @Override void mati() {
                buangWeb();
                // mogok lagi dalam semenit: berhenti dulu, jangan memuat ulang tanpa henti
                long kini = SystemClock.elapsedRealtime();
                boolean berulang = matiTerakhir > 0 && kini - matiTerakhir < 60_000;
                matiTerakhir = kini;
                if (berulang) gagal(); else buatWeb(null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> hasil, FileChooserParams minta) {
                if (berkasDipilih != null) berkasDipilih.onReceiveValue(null);
                berkasDipilih = hasil;
                return mulai(minta.createIntent(), PILIH_BERKAS);
            }
        });
        web.loadUrl(Halaman.milikKita(alamat) ? alamat.toString() : BuildConfig.SITUS);
    }

    private void buangWeb() {
        if (web == null) return;
        this.<ViewGroup>findViewById(R.id.wadah).removeView(web);
        web.destroy();
        web = null;
    }

    /** Beri tahu situs yang sedang terbuka bahwa ada centang baru. Salah bila aplikasinya tidak terbuka. */
    static boolean kabari() {
        MainActivity a = kini;
        if (a == null || !terlihat) return false;
        a.runOnUiThread(() -> a.panggil("nativeResume"));
        return true;
    }

    private void panggil(String fungsi) { if (web != null) web.evaluateJavascript("window." + fungsi + "&&" + fungsi + "()", null); }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // kembali dari login Google
        if (Halaman.milikKita(intent.getData()) && web != null) web.loadUrl(intent.getDataString());
    }

    @Override
    protected void onStart() {
        super.onStart();
        terlihat = true;
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        panggil("nativeResume");
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onStop() {
        super.onStop();
        terlihat = false;
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (kini == this) kini = null;
        buangWeb();
    }

    @Override
    public void onBackPressed() {
        if (web == null) { moveTaskToBack(true); return; }
        web.evaluateJavascript("!!(window.nativeBack&&nativeBack())", ditangani -> { if (!"true".equals(ditangani)) moveTaskToBack(true); });
    }

    @Override
    public void onRequestPermissionsResult(int kode, String[] izin, int[] hasil) { panggil("nativeResume"); }

    private boolean mulai(Intent i, int kode) {
        try {
            startActivityForResult(i, kode);
            return true;
        } catch (ActivityNotFoundException e) {
            berkasDipilih = null;
            Toast.makeText(this, R.string.tidak_bisa_dibuka, Toast.LENGTH_LONG).show();
            return false;
        }
    }

    @Override
    protected void onActivityResult(int kode, int hasil, Intent data) {
        if (kode == PILIH_BERKAS && berkasDipilih != null) {
            berkasDipilih.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(hasil, data));
            berkasDipilih = null;
        }
        if (kode == SIMPAN_BERKAS && hasil == RESULT_OK && berkasDisimpan != null) {
            try (OutputStream keluar = getContentResolver().openOutputStream(data.getData())) {
                keluar.write(berkasDisimpan);
                Toast.makeText(this, R.string.tersimpan, Toast.LENGTH_SHORT).show();
            } catch (IOException e) {
                Toast.makeText(this, R.string.gagal_simpan, Toast.LENGTH_LONG).show();
            }
        }
        if (kode == SIMPAN_BERKAS) berkasDisimpan = null;
    }

    private void bukaDiLuar(Uri alamat) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, alamat).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.tidak_bisa_dibuka, Toast.LENGTH_LONG).show();
        }
    }

    @Override
    public void izin(String jenis) { Izin.minta(this, jenis); }

    @Override
    public void simpan(String nama, String jenis, String isiBase64) {
        berkasDisimpan = Base64.decode(isiBase64, Base64.DEFAULT);
        mulai(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(jenis).putExtra(Intent.EXTRA_TITLE, nama), SIMPAN_BERKAS);
    }

    @Override
    public void tema(boolean gelap) { warnai(gelap); }

    @Override
    public void beres() { }

    private void warnai(boolean gelap) {
        int warna = createConfigurationContext(Catatan.bertema(getBaseContext()).getResources().getConfiguration()).getColor(R.color.latar);
        getWindow().setStatusBarColor(warna);
        getWindow().setNavigationBarColor(warna);
        int terang = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(gelap ? 0 : terang);
    }
}
