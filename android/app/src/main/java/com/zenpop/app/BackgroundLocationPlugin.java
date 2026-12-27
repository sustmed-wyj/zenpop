package com.zenpop.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "BackgroundLocation")
public class BackgroundLocationPlugin extends Plugin {

    @Override
    public void load() {
        BackgroundLocationService.callback = (lat, lng, speedKmh, accuracy, timeMs) -> {
            JSObject ret = new JSObject();
            ret.put("lat", lat);
            ret.put("lng", lng);
            ret.put("speedKmh", speedKmh);
            ret.put("accuracyMeters", accuracy);
            ret.put("timestampMs", timeMs);
            notifyListeners("locationUpdate", ret);
        };
    }

    @PluginMethod
    public void start(PluginCall call) {
        Context ctx = getContext();
        Intent intent = buildServiceIntent(ctx, BackgroundLocationService.ACTION_START, call);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ctx.startForegroundService(intent);
        } else {
            ctx.startService(intent);
        }
        JSObject res = new JSObject();
        res.put("running", true);
        call.resolve(res);
    }

    @PluginMethod
    public void updateConfig(PluginCall call) {
        if (!BackgroundLocationService.isRunning) {
            JSObject res = new JSObject();
            res.put("running", false);
            call.resolve(res);
            return;
        }
        Context ctx = getContext();
        Intent intent = buildServiceIntent(ctx, BackgroundLocationService.ACTION_UPDATE, call);
        ctx.startService(intent);
        JSObject res = new JSObject();
        res.put("running", true);
        call.resolve(res);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Context ctx = getContext();
        Intent intent = new Intent(ctx, BackgroundLocationService.class);
        intent.setAction(BackgroundLocationService.ACTION_STOP);
        ctx.startService(intent);
        JSObject res = new JSObject();
        res.put("running", false);
        call.resolve(res);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context ctx = getContext();
        boolean ignoring = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                ignoring = pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
            }
        }
        JSObject res = new JSObject();
        res.put("running", BackgroundLocationService.isRunning);
        res.put("intervalMs", BackgroundLocationService.currentIntervalMs);
        res.put("ignoringBatteryOptimizations", ignoring);
        call.resolve(res);
    }

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
                call.resolve();
            } catch (Exception ex) {
                call.reject("无法打开电池设置");
            }
        }
    }

    @PluginMethod
    public void updateWidget(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(
            ZenPopWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit()
            .putString("partnerTitle", call.getString("partnerTitle", "等待另一半上线"))
            .putString("partnerPlace", call.getString("partnerPlace", "打开 ZenPop 同步最新位置"))
            .putString("batteryText", call.getString("batteryText", "轻点打开地图"))
            .putString("daysText", call.getString("daysText", ""))
            .putString("updatedText", call.getString("updatedText", ""))
            .apply();
        ZenPopWidgetProvider.updateAllWidgets(ctx);
        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    private Intent buildServiceIntent(Context ctx, String action, PluginCall call) {
        Intent intent = new Intent(ctx, BackgroundLocationService.class);
        intent.setAction(action);
        intent.putExtra("intervalMs", call.getLong("intervalMs", 15000L));
        intent.putExtra("supabaseUrl", call.getString("supabaseUrl", ""));
        intent.putExtra("supabaseAnonKey", call.getString("supabaseAnonKey", ""));
        intent.putExtra("roomCode", call.getString("roomCode", ""));
        intent.putExtra("userId", call.getString("userId", ""));
        intent.putExtra("displayName", call.getString("displayName", "我"));
        intent.putExtra("emoji", call.getString("emoji", "😎"));
        intent.putExtra("colorFrom", call.getString("colorFrom", "#6366f1"));
        intent.putExtra("colorTo", call.getString("colorTo", "#ec4899"));
        intent.putExtra("shareStatus", call.getString("shareStatus", "off"));
        intent.putExtra("privacyMode", call.getString("privacyMode", "precise"));
        intent.putExtra("blurRadiusMeters", call.getInt("blurRadiusMeters", 0));
        if (call.hasOption("frozenLat") && call.hasOption("frozenLng")) {
            intent.putExtra("hasFrozenCoord", true);
            intent.putExtra("frozenLat", call.getDouble("frozenLat", 0.0));
            intent.putExtra("frozenLng", call.getDouble("frozenLng", 0.0));
        } else {
            intent.putExtra("hasFrozenCoord", false);
        }
        return intent;
    }
}
