package com.inven.easy;

import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Puente JS → Android para guardar el resumen del día que muestra
 * el widget de inicio.
 */
@CapacitorPlugin(name = "HomeWidget")
public class HomeWidgetPlugin extends Plugin {

    public static final String PREFS = "inveneasy_widget";

    @PluginMethod
    public void update(PluginCall call) {
        String habits = call.getString("habits", "0/0");
        String tasks = call.getString("tasks", "0");
        String expense = call.getString("expense", "");

        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit()
            .putString("habits", habits)
            .putString("tasks", tasks)
            .putString("expense", expense)
            .apply();

        InvenEasyWidgetProvider.updateAllWidgets(context);
        call.resolve();
    }
}
