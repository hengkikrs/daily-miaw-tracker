package id.my.daily_miaw_tracker;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Penerima alarm dari sistem dan tombol di notifikasi. */
public final class AlarmReceiver extends BroadcastReceiver {
    static final String BUNYI = "bunyi";
    static final String MULAI = "mulai";
    static final String SELESAI = "selesai";
    static final String TUNDA = "tunda";
    static final String DIAM = "diam";
    static final String DAFTAR = "daftar";

    @Override
    public void onReceive(Context c, Intent intent) {
        String aksi = String.valueOf(intent.getAction());
        String daftar = String.valueOf(intent.getStringExtra(DAFTAR));
        switch (aksi) {
            case MULAI -> Alarm.mulai(c, Janji.baca(daftar));
            case SELESAI -> Alarm.selesai(c, Janji.baca(daftar));
            case TUNDA -> Alarm.tunda(c, Janji.baca(daftar));
            case DIAM -> Alarm.lewat(c);
            // alarm berbunyi, HP baru menyala, jam atau zona waktu diubah, aplikasi diperbarui
            default -> {
                Alarm.periksa(c);
                Alarm.tampilkanJalan(c); // notifikasinya hilang saat HP menyala ulang
                SinkronJob.lanjutkan(c);
            }
        }
    }
}
