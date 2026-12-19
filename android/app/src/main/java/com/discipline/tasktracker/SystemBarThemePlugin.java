package com.discipline.tasktracker;

import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SystemBarTheme")
public class SystemBarThemePlugin extends Plugin {

    private static final int DEFAULT_DARK_COLOR = Color.parseColor("#0f172a");

    private int lastColor = DEFAULT_DARK_COLOR;
    private boolean lastIsDark = true;

    @PluginMethod
    public void setTheme(PluginCall call) {
        String hex = call.getString("color", "#0f172a");
        boolean isDark = call.getBoolean("isDark", true);

        int parsedColor;
        try {
            parsedColor = Color.parseColor(hex);
        } catch (IllegalArgumentException e) {
            parsedColor = DEFAULT_DARK_COLOR;
        }

        lastColor = parsedColor;
        lastIsDark = isDark;

        Activity activity = getActivity();
        if (activity == null) {
            JSObject ret = new JSObject();
            ret.put("handlesInsets", true);
            call.resolve(ret);
            return;
        }

        final int finalColor = parsedColor;
        activity.runOnUiThread(() -> {
            applyBarTheme(activity, finalColor, isDark);
            JSObject ret = new JSObject();
            ret.put("handlesInsets", true);
            call.resolve(ret);
        });
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> applyBarTheme(activity, lastColor, lastIsDark));
        }
    }

    static void applyBarTheme(Activity activity, int color, boolean isDark) {
        Window window = activity.getWindow();
        if (window == null) {
            return;
        }

        window.getDecorView().setBackgroundColor(color);

        if (Build.VERSION.SDK_INT < 35) {
            window.setStatusBarColor(color);
            window.setNavigationBarColor(color);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }

        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        }
    }
}
