package id.my.daily_miaw_tracker;

import android.annotation.SuppressLint;
import android.graphics.Bitmap;
import android.net.Uri;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Pengaturan WebView yang sama untuk layar utama dan sinkron di latar. */
class Halaman extends WebViewClient {
    private final Jembatan jembatan;

    Halaman(Jembatan jembatan) { this.jembatan = jembatan; }

    static boolean milikKita(Uri alamat) {
        Uri situs = Uri.parse(BuildConfig.SITUS);
        return alamat != null && situs.getScheme().equals(alamat.getScheme()) && situs.getEncodedAuthority().equals(alamat.getEncodedAuthority());
    }

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    static void siapkan(WebView web, Jembatan jembatan, Halaman halaman) {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " MiawAndroid/" + BuildConfig.VERSION_CODE);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web.addJavascriptInterface(jembatan, "MiawAndroid");
        web.setWebViewClient(halaman);
    }

    @Override
    public void onPageStarted(WebView web, String alamat, Bitmap ikon) { jembatan.situsKita = milikKita(Uri.parse(alamat)); }

    @Override
    public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest minta) {
        if (!minta.isForMainFrame() || (milikKita(minta.getUrl()) && !berkasAplikasi(minta.getUrl()))) return false;
        keluar(minta.getUrl());
        return true;
    }

    private static boolean berkasAplikasi(Uri alamat) { return String.valueOf(alamat.getPath()).endsWith(".apk"); }

    @Override
    public void onReceivedError(WebView web, WebResourceRequest minta, WebResourceError galat) {
        if (minta.isForMainFrame()) gagal();
    }

    @Override
    public boolean onRenderProcessGone(WebView web, RenderProcessGoneDetail rincian) {
        mati();
        return true;
    }

    /** Tautan ke luar situs. */
    void keluar(Uri alamat) { }

    /** Halaman tidak bisa dibuka, biasanya karena tidak ada internet. */
    void gagal() { }

    void mati() { gagal(); }
}
