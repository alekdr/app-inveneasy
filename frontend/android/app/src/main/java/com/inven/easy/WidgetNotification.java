package com.inven.easy;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;

/**
 * Notificación fija con la frase del día, igual que el widget de inicio.
 * Se actualiza cuando HomeWidgetPlugin recibe datos nuevos desde JS.
 */
public class WidgetNotification {

    private static final String CHANNEL_ID = "inveneasy_widget_summary";
    private static final int NOTIFICATION_ID = 4201;

    public static void hide(Context context) {
        NotificationManager manager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) manager.cancel(NOTIFICATION_ID);
    }

    public static void show(Context context, String quote) {
        NotificationManager manager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;

        SharedPreferences prefs = context.getSharedPreferences(HomeWidgetPlugin.PREFS, Context.MODE_PRIVATE);
        if (!prefs.getBoolean("widget_enabled", true)) {
            hide(context);
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.widget_notification_channel),
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription(context.getString(R.string.widget_description));
            channel.setShowBadge(false);
            manager.createNotificationChannel(channel);
        }

        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title = context.getString(R.string.app_name) + " · " + context.getString(R.string.widget_subtitle);
        String body = quote == null || quote.trim().isEmpty()
            ? context.getString(R.string.widget_notification_empty)
            : "“" + quote + "”";

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_inveneasy)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(pendingIntent)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC);

        try {
            manager.notify(NOTIFICATION_ID, builder.build());
        } catch (SecurityException ignored) {
            // Sin permiso POST_NOTIFICATIONS (Android 13+): no se muestra
        }
    }
}
