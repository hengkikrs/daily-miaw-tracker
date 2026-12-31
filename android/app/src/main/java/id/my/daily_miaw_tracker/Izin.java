package id.my.daily_miaw_tracker;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import org.json.JSONException;
import org.json.JSONObject;

/** Izin yang dibutuhkan alarm dan halaman pengaturannya. */
final class Izin {
    static final int MINTA = 7;

    private Izin() { }

    static JSONObject keadaan(Context c) throws JSONException {
        Alarm.siapkanKanal(c);
        NotificationManager n = Alarm.notif(c);
        boolean kanal = n.getNotificationChannel(Alarm.KANAL_ALARM).getImportance() >= NotificationManager.IMPORTANCE_HIGH;
        return new JSONObject()
            .put("nyala", new Catatan(c).nyala())
            .put("notif", n.areNotificationsEnabled() && kanal)
            .put("jendela", Settings.canDrawOverlays(c))
            .put("kunci", Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || n.canUseFullScreenIntent())
            .put("tepat", Alarm.tepatWaktu(c))
            .put("merek", Build.MANUFACTURER);
    }

    static void minta(Activity a, String jenis) {
        Uri paket = Uri.fromParts("package", a.getPackageName(), null);
        switch (jenis) {
            case "notif" -> {
                boolean bisaTanya = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                    && a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED;
                boolean pernah = a.getPreferences(Context.MODE_PRIVATE).getBoolean("notif", false);
                if (bisaTanya && (!pernah || a.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
                    a.getPreferences(Context.MODE_PRIVATE).edit().putBoolean("notif", true).apply();
                    a.requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, MINTA);
                } else {
                    buka(a, new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, a.getPackageName()));
                }
            }
            case "jendela" -> buka(a, new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, paket));
            case "kunci" -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) buka(a, new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, paket));
            }
            case "tepat" -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) buka(a, new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, paket));
            }
            case "suara" -> buka(a, new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, a.getPackageName()).putExtra(Settings.EXTRA_CHANNEL_ID, Alarm.KANAL_ALARM));
            default -> buka(a, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, paket));
        }
    }

    private static void buka(Activity a, Intent i) {
        try {
            a.startActivity(i);
        } catch (ActivityNotFoundException | SecurityException e) {
            a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", a.getPackageName(), null)));
        }
    }
}
