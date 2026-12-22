package com.inven.easy;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

/**
 * Widget de inicio: frase del día y botones para registrar gasto o ingreso.
 * Lee los datos que guarda HomeWidgetPlugin en SharedPreferences.
 */
public class InvenEasyWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            try {
                updateWidget(context, appWidgetManager, appWidgetId);
            } catch (Exception ignored) {
                // Evita que el launcher muestre "No se pudo cargar el widget"
            }
        }
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName name = new ComponentName(context, InvenEasyWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(name);
        for (int id : ids) {
            updateWidget(context, manager, id);
        }
    }

    private static PendingIntent actionIntent(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, QuickTransactionActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra("inven_action", action);
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static void updateWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(HomeWidgetPlugin.PREFS, Context.MODE_PRIVATE);
        String quote = prefs.getString("quote", "");
        boolean enabled = prefs.getBoolean("widget_enabled", true);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_inveneasy);

        if (!enabled) {
            views.setViewVisibility(R.id.widget_header, View.GONE);
            views.setViewVisibility(R.id.widget_quote, View.GONE);
            views.setViewVisibility(R.id.widget_quote_default, View.GONE);
            views.setViewVisibility(R.id.widget_actions, View.GONE);
            views.setViewVisibility(R.id.widget_disabled, View.VISIBLE);
            manager.updateAppWidget(appWidgetId, views);
            return;
        }

        views.setViewVisibility(R.id.widget_header, View.VISIBLE);
        views.setViewVisibility(R.id.widget_disabled, View.GONE);
        views.setViewVisibility(R.id.widget_actions, View.VISIBLE);

        if (quote.trim().isEmpty()) {
            views.setViewVisibility(R.id.widget_quote, View.GONE);
            views.setViewVisibility(R.id.widget_quote_default, View.VISIBLE);
        } else {
            views.setViewVisibility(R.id.widget_quote, View.VISIBLE);
            views.setViewVisibility(R.id.widget_quote_default, View.GONE);
            views.setTextViewText(R.id.widget_quote, "“" + quote + "”");
        }

        views.setOnClickPendingIntent(R.id.widget_btn_expense, actionIntent(context, "expense", 1));
        views.setOnClickPendingIntent(R.id.widget_btn_income, actionIntent(context, "income", 2));

        manager.updateAppWidget(appWidgetId, views);
    }
}
