package id.my.daily_miaw_tracker;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Semua yang diingat aplikasi di HP ini. */
@SuppressLint("ApplySharedPref") // commit(): prosesnya bisa langsung dihentikan sistem setelah alarm
final class Catatan {
    /** Kebiasaan yang sedang tampil di jendela alarm. */
    static final String TAMPIL = "tampil";
    /** Tersisa sebagai notifikasi senyap karena jendelanya ditutup tanpa dicentang. */
    static final String SENYAP = "senyap";
    static final String TUNDA = "tunda";
    /** Sudah dimulai dan belum selesai; detiknya berjalan di notifikasi. */
    static final String JALAN = "jalan";
    /** Centang yang belum diambil situs. */
    static final String CENTANG = "centang";
    /** Sudah dicentang di sini; mencegah alarm muncul lagi sebelum situs mengirim jadwal baru. */
    static final String SELESAI = "selesai";
    private static final int PALING_BANYAK = 200;

    private final SharedPreferences isi;

    Catatan(Context c) { isi = c.getSharedPreferences("miaw", Context.MODE_PRIVATE); }

    boolean nyala() { return isi.getBoolean("nyala", false); }

    String akun() { return isi.getString("akun", ""); }

    String jadwalTeks() { return isi.getString("jadwal", "{}"); }

    Jadwal jadwal() { return Jadwal.baca(jadwalTeks()); }

    long terakhir() { return isi.getLong("terakhir", 0); }

    long cobaPada() { return isi.getLong("coba", 0); }

    void nyalakan(String akun, String jadwal, long sekarang) {
        isi.edit().putBoolean("nyala", true).putString("akun", akun).putString("jadwal", jadwal).putLong("terakhir", sekarang).commit();
    }

    /** Centang yang belum diambil tetap disimpan untuk akunnya. */
    void matikan() {
        isi.edit().remove("nyala").remove("akun").remove("jadwal").remove("coba").remove(TAMPIL).remove(SENYAP).remove(TUNDA).remove(JALAN).remove(SELESAI).commit();
    }

    void terakhir(long waktu) { isi.edit().putLong("terakhir", waktu).commit(); }

    void cobaPada(long waktu) { isi.edit().putLong("coba", waktu).commit(); }

    List<Janji> daftar(String kunci) { return Janji.baca(isi.getString(kunci, "[]")); }

    void daftar(String kunci, List<Janji> nilai) {
        List<Janji> simpan = nilai.size() > PALING_BANYAK ? nilai.subList(nilai.size() - PALING_BANYAK, nilai.size()) : nilai;
        isi.edit().putString(kunci, Janji.tulis(simpan)).commit();
    }

    /** Tambahkan ke daftar, menggantikan yang sama. */
    void tambah(String kunci, List<Janji> baru) {
        List<Janji> semua = tanpa(daftar(kunci), baru);
        semua.addAll(baru);
        daftar(kunci, semua);
    }

    void buang(String kunci, List<Janji> yang) { daftar(kunci, tanpa(daftar(kunci), yang)); }

    static List<Janji> tanpa(List<Janji> dari, List<Janji> yang) {
        List<Janji> sisa = new ArrayList<>(dari);
        sisa.removeIf(j -> memuat(yang, j));
        return sisa;
    }

    static boolean memuat(List<Janji> daftar, Janji j) {
        return daftar.stream().anyMatch(x -> x.kunci().equals(j.kunci()));
    }

    /** Bahasa dan tema mengikuti pilihan di situs, bukan pengaturan HP. */
    void tampilan(String bahasa, boolean gelap) { isi.edit().putString("bahasa", bahasa).putBoolean("gelap", gelap).commit(); }

    static Context bertema(Context c) {
        SharedPreferences isi = c.getSharedPreferences("miaw", Context.MODE_PRIVATE);
        if (!isi.contains("bahasa")) return c;
        Configuration k = new Configuration(c.getResources().getConfiguration());
        k.setLocale(new Locale(isi.getString("bahasa", "id")));
        k.uiMode = (k.uiMode & ~Configuration.UI_MODE_NIGHT_MASK) | (isi.getBoolean("gelap", false) ? Configuration.UI_MODE_NIGHT_YES : Configuration.UI_MODE_NIGHT_NO);
        return c.createConfigurationContext(k);
    }
}
