package com.inven.easy;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Cuadro rápido que se abre desde el widget (sobre la pantalla de inicio)
 * para registrar un gasto o ingreso sin abrir la app.
 * Guarda directo en Supabase con el token de la sesión guardado por la app.
 */
public class QuickTransactionActivity extends Activity {

    private static final String DEFAULT_URL = "https://wpanurtrwzenzembfivt.supabase.co";
    private static final String DEFAULT_KEY = "sb_publishable_kKQoyKCvm_GUNUMdbpI2MA_Zb3FKR24";

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());

    private String type = "expense";
    private EditText amountInput;
    private EditText descriptionInput;
    private TextView errorText;
    private TextView saveButton;
    private boolean saving = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        String action = getIntent() != null ? getIntent().getStringExtra("inven_action") : null;
        if (!"expense".equals(action) && !"income".equals(action)) {
            finish();
            return;
        }
        type = action;

        SharedPreferences checkPrefs = getSharedPreferences(HomeWidgetPlugin.PREFS, Context.MODE_PRIVATE);
        if (!checkPrefs.getBoolean("widget_enabled", true)) {
            finish();
            return;
        }

        Window window = getWindow();
        if (window != null) {
            window.setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT);
            window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE | WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        }

        setContentView(R.layout.activity_quick_transaction);

        SharedPreferences prefs = getSharedPreferences(HomeWidgetPlugin.PREFS, Context.MODE_PRIVATE);
        String token = prefs.getString("access_token", "");
        String userId = prefs.getString("user_id", "");
        if (token.trim().isEmpty() || userId.trim().isEmpty()) {
            // Sin sesión guardada en el teléfono: se abre la app (flujo anterior).
            prefs.edit().putString("pending_action", type).apply();
            Intent mainIntent = new Intent(this, MainActivity.class);
            mainIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            mainIntent.putExtra("inven_action", type);
            startActivity(mainIntent);
            finish();
            return;
        }

        TextView title = findViewById(R.id.quick_title);
        title.setText("expense".equals(type) ? R.string.quick_expense_title : R.string.quick_income_title);
        title.setTextColor("expense".equals(type) ? 0xFFFF8A9A : 0xFF7CE3B0);

        amountInput = findViewById(R.id.quick_amount);
        descriptionInput = findViewById(R.id.quick_description);
        errorText = findViewById(R.id.quick_error);
        saveButton = findViewById(R.id.quick_save);

        findViewById(R.id.quick_cancel).setOnClickListener(v -> finish());
        saveButton.setOnClickListener(v -> save());

        amountInput.requestFocus();
        amountInput.postDelayed(() -> {
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(amountInput, InputMethodManager.SHOW_IMPLICIT);
        }, 150);
    }

    private void save() {
        if (saving) return;

        String raw = amountInput.getText().toString().trim().replace(" ", "").replace(",", ".");
        if (raw.isEmpty()) {
            showError(getString(R.string.quick_error_amount));
            return;
        }
        BigDecimal amount;
        try {
            amount = new BigDecimal(raw);
        } catch (Exception e) {
            showError(getString(R.string.quick_error_amount));
            return;
        }
        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            showError(getString(R.string.quick_error_amount));
            return;
        }

        String description = descriptionInput.getText().toString().trim();
        setSaving(true);
        hideKeyboard();

        executor.execute(() -> {
            SharedPreferences prefs = getSharedPreferences(HomeWidgetPlugin.PREFS, Context.MODE_PRIVATE);
            String url = prefs.getString("supabase_url", DEFAULT_URL);
            String apiKey = prefs.getString("supabase_key", DEFAULT_KEY);
            String token = prefs.getString("access_token", "");
            String refresh = prefs.getString("refresh_token", "");
            String userId = prefs.getString("user_id", "");
            if (url.trim().isEmpty()) url = DEFAULT_URL;
            if (apiKey.trim().isEmpty()) apiKey = DEFAULT_KEY;

            try {
                String body = buildPayload(userId, amount, description);
                HttpResult result = post(url + "/rest/v1/financial_transactions", apiKey, token, body);

                // Token vencido: se renueva con el refresh token y se reintenta una vez.
                if (result.code == 401 && !refresh.trim().isEmpty()) {
                    String[] renewed = refreshSession(url, apiKey, refresh);
                    if (renewed != null) {
                        prefs.edit()
                            .putString("access_token", renewed[0])
                            .putString("refresh_token", renewed[1])
                            .apply();
                        token = renewed[0];
                        result = post(url + "/rest/v1/financial_transactions", apiKey, token, body);
                    }
                }

                final HttpResult finalResult = result;
                main.post(() -> {
                    if (finalResult.code >= 200 && finalResult.code < 300) {
                        String message = "expense".equals(type)
                            ? getString(R.string.quick_saved_expense)
                            : getString(R.string.quick_saved_income);
                        Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                        finish();
                    } else if (finalResult.code == 401) {
                        setSaving(false);
                        showError(getString(R.string.quick_error_session));
                    } else {
                        setSaving(false);
                        showError(getString(R.string.quick_error_save));
                    }
                });
            } catch (Exception e) {
                main.post(() -> {
                    setSaving(false);
                    showError(getString(R.string.quick_error_network));
                });
            }
        });
    }

    private String buildPayload(String userId, BigDecimal amount, String description) throws Exception {
        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        fmt.setTimeZone(TimeZone.getTimeZone("UTC"));

        JSONObject json = new JSONObject();
        json.put("user_id", userId);
        json.put("type", type);
        json.put("amount", amount.doubleValue());
        json.put("category", "Otros");
        json.put("description", description.isEmpty() ? JSONObject.NULL : description);
        json.put("transaction_date", fmt.format(new Date()));
        return json.toString();
    }

    private String[] refreshSession(String url, String apiKey, String refreshToken) {
        try {
            JSONObject body = new JSONObject();
            body.put("refresh_token", refreshToken);
            HttpResult result = post(url + "/auth/v1/token?grant_type=refresh_token", apiKey, null, body.toString());
            if (result.code < 200 || result.code >= 300) return null;
            JSONObject json = new JSONObject(result.body);
            String access = json.optString("access_token", "");
            String newRefresh = json.optString("refresh_token", refreshToken);
            if (access.isEmpty()) return null;
            return new String[] { access, newRefresh };
        } catch (Exception e) {
            return null;
        }
    }

    private static class HttpResult {
        final int code;
        final String body;

        HttpResult(int code, String body) {
            this.code = code;
            this.body = body;
        }
    }

    private static HttpResult post(String urlStr, String apiKey, String bearer, String body) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        try {
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(15000);
            conn.setRequestProperty("apikey", apiKey);
            conn.setRequestProperty("Content-Type", "application/json");
            if (bearer != null && !bearer.trim().isEmpty()) {
                conn.setRequestProperty("Authorization", "Bearer " + bearer);
            }
            conn.setDoOutput(true);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(body.getBytes(StandardCharsets.UTF_8));
            }

            int code = conn.getResponseCode();
            InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            StringBuilder sb = new StringBuilder();
            if (is != null) {
                try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line);
                }
            }
            return new HttpResult(code, sb.toString());
        } finally {
            conn.disconnect();
        }
    }

    private void setSaving(boolean value) {
        saving = value;
        if (saveButton != null) {
            saveButton.setEnabled(!value);
            saveButton.setText(value ? R.string.quick_saving : R.string.quick_save);
        }
    }

    private void showError(String message) {
        if (errorText != null) {
            errorText.setText(message);
            errorText.setVisibility(View.VISIBLE);
        }
    }

    private void hideKeyboard() {
        InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (imm != null && amountInput != null) {
            imm.hideSoftInputFromWindow(amountInput.getWindowToken(), 0);
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        executor.shutdownNow();
    }
}
