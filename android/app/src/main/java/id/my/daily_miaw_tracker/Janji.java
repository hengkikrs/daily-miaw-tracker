package id.my.daily_miaw_tracker;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Satu kebiasaan pada satu tanggal dan jam. Isinya sama dengan "check" di public/js/modules/reminders.js. */
final class Janji {
    static final String CONTOH = "contoh";
    /** Sama dengan HABIT_SPENT_MAX di public/js/core/05-storage.js. */
    static final long HITUNG_PALING_LAMA = 24 * 60 * 60_000L;

    final String id;      // "<id kebiasaan>" atau "<id kebiasaan>@JJ:MM"
    final String nama;
    final String kategori;
    final String tanggal; // 2026-12-31
    final String jam;     // 07:30
    final String akun;    // pemilik centang; kosong untuk yang lain
    final long tundaSampai;
    final int rata;       // rata-rata lama mengerjakan dari situs (detik); 0 = belum ada
    final long mulai;     // waktu Mulai ditekan; 0 = belum mulai
    final int lama;       // detik dari Mulai sampai Selesai; 0 = tanpa waktu

    Janji(String id, String nama, String kategori, String tanggal, String jam, String akun, long tundaSampai, int rata, long mulai, int lama) {
        this.id = id;
        this.nama = nama;
        this.kategori = kategori;
        this.tanggal = tanggal;
        this.jam = jam;
        this.akun = akun;
        this.tundaSampai = tundaSampai;
        this.rata = rata;
        this.mulai = mulai;
        this.lama = lama;
    }

    Janji(String id, String nama, String kategori, String tanggal, String jam, int rata) {
        this(id, nama, kategori, tanggal, jam, "", 0, rata, 0, 0);
    }

    Janji ditunda(long sampai) { return new Janji(id, nama, kategori, tanggal, jam, akun, sampai, rata, 0, 0); }

    Janji dimulai(long pada) { return new Janji(id, nama, kategori, tanggal, jam, akun, 0, rata, pada, 0); }

    /** Centang milik akun ini. Lamanya dihitung dari Mulai; lebih dari sehari dianggap tanpa waktu. */
    Janji selesai(String pemilik, long pada) {
        long detik = mulai > 0 ? Math.max(1, Math.round((pada - mulai) / 1000.0)) : 0;
        return new Janji(id, nama, kategori, tanggal, jam, pemilik, 0, rata, 0, detik <= HITUNG_PALING_LAMA / 1000 ? (int) detik : 0);
    }

    String kunci() { return id + "|" + tanggal; }

    /** Kebiasaan yang sama pada jam berapa pun. */
    String induk() { return id.split("@")[0]; }

    boolean contoh() { return CONTOH.equals(id); }

    long waktu(ZoneId zona) {
        return LocalDate.parse(tanggal).atTime(LocalTime.parse(jam)).atZone(zona).toInstant().toEpochMilli();
    }

    JSONObject json() throws JSONException {
        return new JSONObject().put("habit", id).put("name", nama).put("cat", kategori).put("day", tanggal)
            .put("time", jam).put("uid", akun).put("snooze", tundaSampai)
            .put("avg", rata).put("start", mulai).put("secs", lama);
    }

    static String tulis(List<Janji> daftar) {
        JSONArray semua = new JSONArray();
        try {
            for (Janji j : daftar) semua.put(j.json());
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        return semua.toString();
    }

    static List<Janji> baca(String teks) {
        List<Janji> daftar = new ArrayList<>();
        try {
            JSONArray semua = new JSONArray(teks);
            for (int i = 0; i < semua.length(); i++) {
                JSONObject o = semua.getJSONObject(i);
                daftar.add(new Janji(o.getString("habit"), o.getString("name"), o.getString("cat"), o.getString("day"),
                    o.getString("time"), o.optString("uid"), o.optLong("snooze"), o.optInt("avg"), o.optLong("start"), o.optInt("secs")));
            }
        } catch (JSONException e) {
            return new ArrayList<>();
        }
        return daftar;
    }
}
