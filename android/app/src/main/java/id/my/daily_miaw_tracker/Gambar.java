package id.my.daily_miaw_tracker;

import java.util.regex.Pattern;

/** Gambar kebiasaan ditebak dari namanya. Salinan HABIT_ART_RULES di public/js/core/06c-art.js; urutannya penting. */
final class Gambar {
    private static final Object[][] ATURAN = {
        {"minum|air\\b|water|drink", R.drawable.art_water},
        {"shalat|sholat|salat|solat|tahajud|dhuha|doa|pray|masjid|sadaqah|sedekah", R.drawable.art_mosque},
        {"tidur|sleep|istirahat", R.drawable.art_moon},
        {"bangun|pagi|wake|morning", R.drawable.art_sun},
        {"angkat|beban|gym|push|dumb", R.drawable.art_dumbbell},
        {"workout|olahraga|lari|jalan|joging|jogging|run|walk|exercise|senam|gerak|move", R.drawable.art_shoe},
        {"baca|qur|buku|read|book|belajar|bahasa|study|learn|waqiah|mulk", R.drawable.art_book},
        {"pengeluaran|uang|budget|anggaran|tabung|keuangan|tagihan|money|bill|saving", R.drawable.art_coin},
        {"evaluasi|jurnal|catat|rencana|review|journal|plan|tulis|write", R.drawable.art_note},
        {"makan|meal|sayur|buah|food|protein|sarapan", R.drawable.art_food},
        {"mandi|gigi|muka|shower|skincare", R.drawable.art_shower},
        {"rumah|domestik|bersih|rapi|tidy|clean|home", R.drawable.art_home},
        {"kod|code|editing|video|kerja|work|digital", R.drawable.art_code},
        {"keluarga|teman|family|friend|napas|meditasi|breath", R.drawable.art_heart},
    };

    private Gambar() { }

    static int untuk(String nama) {
        for (Object[] a : ATURAN) {
            if (Pattern.compile((String) a[0], Pattern.CASE_INSENSITIVE).matcher(nama).find()) return (int) a[1];
        }
        return R.drawable.art_sprout;
    }
}
