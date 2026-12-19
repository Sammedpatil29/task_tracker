package com.discipline.tasktracker;

import android.graphics.Color;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SystemBarThemePlugin.class);
        super.onCreate(savedInstanceState);
        SystemBarThemePlugin.applyBarTheme(this, Color.parseColor("#0f172a"), true);
    }
}
