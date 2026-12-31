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

    final String id;      // "<id kebiasaan>" atau "<id kebiasaan>@JJ:MM"
    final String nama;
    final String kategori;
    final String tanggal; // 2026-12-31
    final String jam;     // 07:30
    final String akun;    // pemilik centang; kosong untuk yang lain
    final long tundaSampai;

    Janji(String id, String nama, String kategori, String tanggal, String jam, String akun, long tundaSampai) {
        this.id = id;
        this.nama = nama;
        this.kategori = kategori;
        this.tanggal = tanggal;
        this.jam = jam;
        this.akun = akun;
        this.tundaSampai = tundaSampai;
    }

    Janji milik(String akunBaru) { return new Janji(id, nama, kategori, tanggal, jam, akunBaru, 0); }

    Janji ditunda(long sampai) { return new Janji(id, nama, kategori, tanggal, jam, akun, sampai); }

    String kunci() { return id + "|" + tanggal; }

    /** Kebiasaan yang sama pada jam berapa pun. */
    String induk() { return id.split("@")[0]; }

    boolean contoh() { return CONTOH.equals(id); }

    long waktu(ZoneId zona) {
        return LocalDate.parse(tanggal).atTime(LocalTime.parse(jam)).atZone(zona).toInstant().toEpochMilli();
    }

    JSONObject json() throws JSONException {
        return new JSONObject().put("habit", id).put("name", nama).put("cat", kategori).put("day", tanggal)
            .put("time", jam).put("uid", akun).put("snooze", tundaSampai);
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
                    o.getString("time"), o.optString("uid"), o.optLong("snooze")));
            }
        } catch (JSONException e) {
            return new ArrayList<>();
        }
        return daftar;
    }
}
