package com.inven.easy;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HomeWidgetPlugin.class);
        super.onCreate(savedInstanceState);
        handleWidgetIntent(getIntent());
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleWidgetIntent(intent);
    }

    private void handleWidgetIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra("inven_action");
        if (!"expense".equals(action) && !"income".equals(action)) return;
        Context context = getApplicationContext();
        SharedPreferences prefs = context.getSharedPreferences(HomeWidgetPlugin.PREFS, Context.MODE_PRIVATE);
        prefs.edit().putString("pending_action", action).apply();
    }
}
