package com.inven.easy;

import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Puente JS → Android para guardar la frase del día del widget
 * y recibir la acción de los botones Gasto / Ingreso.
 */
@CapacitorPlugin(name = "HomeWidget")
public class HomeWidgetPlugin extends Plugin {

    public static final String PREFS = "inveneasy_widget";

    @PluginMethod
    public void update(PluginCall call) {
        String quote = call.getString("quote", "");
        String accessToken = call.getString("accessToken", "");
        String refreshToken = call.getString("refreshToken", "");
        String userId = call.getString("userId", "");
        String supabaseUrl = call.getString("supabaseUrl", "");
        String supabaseKey = call.getString("supabaseAnonKey", "");

        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        SharedPreferences.Editor editor = prefs.edit();
        editor.putString("quote", quote);

        // Sesión para que el cuadro rápido del widget guarde directo en Supabase.
        if (accessToken != null && !accessToken.trim().isEmpty()) {
            editor.putString("access_token", accessToken);
            if (refreshToken != null) editor.putString("refresh_token", refreshToken);
            if (userId != null) editor.putString("user_id", userId);
            if (supabaseUrl != null && !supabaseUrl.trim().isEmpty()) editor.putString("supabase_url", supabaseUrl);
            if (supabaseKey != null && !supabaseKey.trim().isEmpty()) editor.putString("supabase_key", supabaseKey);
        }
        editor.apply();

        InvenEasyWidgetProvider.updateAllWidgets(context);
        if (prefs.getBoolean("widget_enabled", true)) {
            WidgetNotification.show(context, quote);
        } else {
            WidgetNotification.hide(context);
        }
        call.resolve();
    }

    @PluginMethod
    public void setEnabled(PluginCall call) {
        Boolean enabledValue = call.getBoolean("enabled", true);
        boolean enabled = enabledValue == null || enabledValue;

        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putBoolean("widget_enabled", enabled).apply();

        InvenEasyWidgetProvider.updateAllWidgets(context);
        if (enabled) {
            WidgetNotification.show(context, prefs.getString("quote", ""));
        } else {
            WidgetNotification.hide(context);
        }
        call.resolve();
    }

    @PluginMethod
    public void isEnabled(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSObject result = new JSObject();
        result.put("enabled", prefs.getBoolean("widget_enabled", true));
        call.resolve(result);
    }

    @PluginMethod
    public void clearSession(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit()
            .remove("access_token")
            .remove("refresh_token")
            .remove("user_id")
            .remove("pending_action")
            .apply();
        call.resolve();
    }

    @PluginMethod
    public void consumeAction(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String action = prefs.getString("pending_action", null);
        if (action != null) {
            prefs.edit().remove("pending_action").apply();
        }
        JSObject result = new JSObject();
        result.put("action", action);
        call.resolve(result);
    }
}
