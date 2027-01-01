package id.my.daily_miaw_tracker;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Menghitung kapan kebiasaan jatuh tempo dari jadwal kiriman situs (remindPlan() di reminders.js).
 * Aturannya harus sama dengan slotOn/habitsOf/nextDue di cloudflare/pengingat-worker.js.
 */
final class Jadwal {
    private static final int HARI_KE_DEPAN = 64;

    private static final class Baris {
        String id;
        String nama;
        String kategori;
        String jam;
        String selesai; // satu angka per kotak tanggal/minggu, '1' = sudah dicentang
        int hari;
        int rata;
    }

    private final TreeMap<String, List<Baris>> bulan = new TreeMap<>();

    static Jadwal baca(String teks) {
        Jadwal jadwal = new Jadwal();
        try {
            JSONObject semua = new JSONObject(teks);
            for (Iterator<String> it = semua.keys(); it.hasNext();) {
                String kunci = it.next();
                JSONArray isi = semua.getJSONArray(kunci);
                List<Baris> daftar = new ArrayList<>();
                for (int i = 0; i < isi.length(); i++) {
                    JSONObject o = isi.getJSONObject(i);
                    Baris b = new Baris();
                    b.id = o.getString("id");
                    b.nama = o.getString("name");
                    b.kategori = o.getString("cat");
                    b.jam = o.getString("time");
                    b.selesai = o.getString("done");
                    b.hari = o.getInt("day");
                    b.rata = o.optInt("avg");
                    if (b.jam.matches("([01]\\d|2[0-3]):[0-5]\\d")) daftar.add(b);
                }
                jadwal.bulan.put(kunci, daftar);
            }
        } catch (JSONException e) {
            return new Jadwal();
        }
        return jadwal;
    }

    /** Kotak centang pada tanggal itu, atau -1 bila kebiasaannya tidak jatuh pada tanggal itu. */
    static int kotak(String kategori, int hari, LocalDate tgl) {
        int d = tgl.getDayOfMonth();
        int akhir = tgl.lengthOfMonth();
        if (kategori.equals("daily")) return d - 1;
        if (kategori.equals("monthly")) return d == Math.min(Math.max(hari, 1), akhir) ? 0 : -1;
        int minggu = (d - 1) / 7;
        int mulai = minggu * 7 + 1;
        int tutup = Math.min(mulai + 6, akhir);
        int pertama = tgl.withDayOfMonth(mulai).getDayOfWeek().getValue() % 7; // Minggu = 0
        return d == Math.min(mulai + ((hari - pertama + 7) % 7), tutup) ? minggu : -1;
    }

    private static boolean dicentang(Baris b, int kotak) {
        return kotak < b.selesai.length() && b.selesai.charAt(kotak) == '1';
    }

    private List<Janji> padaHari(LocalDate tgl) {
        String kunci = tgl.toString().substring(0, 7);
        List<Baris> daftar = bulan.get(kunci);
        boolean bulanIni = daftar != null;
        if (!bulanIni) {
            // bulan yang belum diisi memakai daftar bulan terakhir, tanpa centangnya
            Map.Entry<String, List<Baris>> lama = bulan.lowerEntry(kunci);
            if (lama == null) return new ArrayList<>();
            daftar = lama.getValue();
        }
        List<Janji> hasil = new ArrayList<>();
        for (Baris b : daftar) {
            int kotak = kotak(b.kategori, b.hari, tgl);
            if (kotak < 0 || (bulanIni && dicentang(b, kotak))) continue;
            hasil.add(new Janji(b.id, b.nama, b.kategori, tgl.toString(), b.jam, b.rata));
        }
        return hasil;
    }

    /** Yang jatuh tempo setelah "dari" sampai dengan "sampai". */
    List<Janji> antara(long dari, long sampai, ZoneId zona) {
        List<Janji> hasil = new ArrayList<>();
        LocalDate akhir = Instant.ofEpochMilli(sampai).atZone(zona).toLocalDate();
        for (LocalDate d = Instant.ofEpochMilli(dari).atZone(zona).toLocalDate(); !d.isAfter(akhir); d = d.plusDays(1)) {
            for (Janji j : padaHari(d)) {
                long waktu = j.waktu(zona);
                if (waktu > dari && waktu <= sampai) hasil.add(j);
            }
        }
        hasil.sort((a, b) -> a.jam.compareTo(b.jam));
        return hasil;
    }

    /** Waktu jatuh tempo pertama setelah "setelah", atau -1 bila tidak ada. */
    long berikutnya(long setelah, ZoneId zona) {
        LocalDate awal = Instant.ofEpochMilli(setelah).atZone(zona).toLocalDate();
        for (int i = 0; i < HARI_KE_DEPAN; i++) {
            long pertama = -1;
            for (Janji j : padaHari(awal.plusDays(i))) {
                long waktu = j.waktu(zona);
                if (waktu > setelah && (pertama < 0 || waktu < pertama)) pertama = waktu;
            }
            if (pertama >= 0) return pertama;
        }
        return -1;
    }

    /** Masih perlu diingatkan: kebiasaannya masih ada dan belum dicentang di situs. */
    boolean berlaku(Janji j) {
        List<Baris> daftar = bulan.get(j.tanggal.substring(0, 7));
        if (daftar == null) return true;
        for (Baris b : daftar) {
            if (!b.id.equals(j.id)) continue;
            int kotak = kotak(b.kategori, b.hari, LocalDate.parse(j.tanggal));
            return kotak < 0 || !dicentang(b, kotak);
        }
        return false;
    }
}
