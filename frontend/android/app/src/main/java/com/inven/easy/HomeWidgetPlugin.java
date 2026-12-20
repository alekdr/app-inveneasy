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

        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit()
            .putString("quote", quote)
            .apply();

        InvenEasyWidgetProvider.updateAllWidgets(context);
        WidgetNotification.show(context, quote);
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
