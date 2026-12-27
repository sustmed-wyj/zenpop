package com.zenpop.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONObject;

import java.io.OutputStream;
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
 * Zero-GMS Foreground Location Service using standard Android LocationManager (GPS + Network).
 * Works reliably on Chinese Android phones (Huawei/Xiaomi/OPPO/vivo) without Google Play Services.
 * Optional direct Supabase REST upsert keeps position fresh even when WebView is suspended.
 */
public class BackgroundLocationService extends Service implements LocationListener {
    public static final String CHANNEL_ID = "zenpop_location_channel";
    public static final int NOTIF_ID = 5201;

    public static final String ACTION_START = "com.zenpop.app.bg.START";
    public static final String ACTION_UPDATE = "com.zenpop.app.bg.UPDATE";
    public static final String ACTION_STOP = "com.zenpop.app.bg.STOP";

    public static volatile boolean isRunning = false;
    public static volatile long currentIntervalMs = 15000L;

    public interface NativeLocationCallback {
        void onLocation(double lat, double lng, float speedKmh, float accuracy, long timeMs);
    }

    public static volatile NativeLocationCallback callback = null;

    private LocationManager locationManager;
    private ExecutorService executor;
    private long lastUploadAtMs = 0L;

    private String supabaseUrl = "";
    private String supabaseAnonKey = "";
    private String roomCode = "";
    private String userId = "";
    private String displayName = "我";
    private String emoji = "😎";
    private String colorFrom = "#6366f1";
    private String colorTo = "#ec4899";
    private String shareStatus = "off";
    private String privacyMode = "precise";
    private int blurRadiusMeters = 0;
    private boolean hasFrozenCoord = false;
    private double frozenLat = 0.0;
    private double frozenLng = 0.0;

    @Override
    public void onCreate() {
        super.onCreate();
        locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        executor = Executors.newSingleThreadExecutor();
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            return START_STICKY;
        }
        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            stopTracking();
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        readConfigFromIntent(intent);

        if (ACTION_START.equals(action) || !isRunning) {
            Notification notification = buildNotification("后台实时共享守护中 · 点击返回 ZenPop");
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            } else {
                startForeground(NOTIF_ID, notification);
            }
            isRunning = true;
            restartLocationUpdates();
        } else if (ACTION_UPDATE.equals(action)) {
            restartLocationUpdates();
        }

        return START_STICKY;
    }

    private void readConfigFromIntent(Intent intent) {
        if (intent.hasExtra("intervalMs")) {
            currentIntervalMs = Math.max(4000L, intent.getLongExtra("intervalMs", 15000L));
        }
        if (intent.hasExtra("supabaseUrl")) {
            supabaseUrl = safe(intent.getStringExtra("supabaseUrl"));
        }
        if (intent.hasExtra("supabaseAnonKey")) {
            supabaseAnonKey = safe(intent.getStringExtra("supabaseAnonKey"));
        }
        if (intent.hasExtra("roomCode")) {
            roomCode = safe(intent.getStringExtra("roomCode"));
        }
        if (intent.hasExtra("userId")) {
            userId = safe(intent.getStringExtra("userId"));
        }
        if (intent.hasExtra("displayName")) {
            displayName = safe(intent.getStringExtra("displayName"));
        }
        if (intent.hasExtra("emoji")) {
            emoji = safe(intent.getStringExtra("emoji"));
        }
        if (intent.hasExtra("colorFrom")) {
            colorFrom = safe(intent.getStringExtra("colorFrom"));
        }
        if (intent.hasExtra("colorTo")) {
            colorTo = safe(intent.getStringExtra("colorTo"));
        }
        if (intent.hasExtra("shareStatus")) {
            shareStatus = safe(intent.getStringExtra("shareStatus"));
        }
        if (intent.hasExtra("privacyMode")) {
            privacyMode = safe(intent.getStringExtra("privacyMode"));
        }
        if (intent.hasExtra("blurRadiusMeters")) {
            blurRadiusMeters = intent.getIntExtra("blurRadiusMeters", 0);
        }
        if (intent.hasExtra("hasFrozenCoord")) {
            hasFrozenCoord = intent.getBooleanExtra("hasFrozenCoord", false);
            frozenLat = intent.getDoubleExtra("frozenLat", 0.0);
            frozenLng = intent.getDoubleExtra("frozenLng", 0.0);
        }
    }

    private String safe(String s) {
        return s == null ? "" : s;
    }

    private void restartLocationUpdates() {
        if (locationManager == null) return;
        boolean hasFine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
        boolean hasCoarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
        if (!hasFine && !hasCoarse) {
            return;
        }

        try {
            locationManager.removeUpdates(this);
        } catch (Exception ignored) {
        }

        float minDistanceMeters = currentIntervalMs >= 40000L ? 15f : 5f;
        try {
            if (hasFine && locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(
                        LocationManager.GPS_PROVIDER,
                        currentIntervalMs,
                        minDistanceMeters,
                        this,
                        Looper.getMainLooper()
                );
            }
        } catch (Exception ignored) {
        }

        try {
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(
                        LocationManager.NETWORK_PROVIDER,
                        currentIntervalMs,
                        minDistanceMeters,
                        this,
                        Looper.getMainLooper()
                );
            }
        } catch (Exception ignored) {
        }
    }

    private void stopTracking() {
        isRunning = false;
        if (locationManager != null) {
            try {
                locationManager.removeUpdates(this);
            } catch (Exception ignored) {
            }
        }
    }

    @Override
    public void onLocationChanged(Location location) {
        if (location == null) return;
        double lat = location.getLatitude();
        double lng = location.getLongitude();
        float speedKmh = location.hasSpeed() ? Math.max(0f, location.getSpeed() * 3.6f) : 0f;
        long timeMs = location.getTime() > 0 ? location.getTime() : System.currentTimeMillis();

        NativeLocationCallback cb = callback;
        if (cb != null) {
            cb.onLocation(lat, lng, speedKmh, location.getAccuracy(), timeMs);
        }

        long now = System.currentTimeMillis();
        if (now - lastUploadAtMs >= Math.max(4000L, currentIntervalMs - 1000L)) {
            lastUploadAtMs = now;
            uploadToSupabaseIfConfigured(lat, lng, speedKmh, timeMs);
        }
    }

    private void uploadToSupabaseIfConfigured(double realLat, double realLng, float speedKmh, long timeMs) {
        if (supabaseUrl.isEmpty() || supabaseAnonKey.isEmpty() || roomCode.isEmpty() || userId.isEmpty()) {
            return;
        }
        if ("off".equals(shareStatus)) {
            return;
        }
        if ("frozen".equals(privacyMode) && !hasFrozenCoord) {
            return;
        }
        if (executor == null || executor.isShutdown()) {
            return;
        }

        double outLat = realLat;
        double outLng = realLng;
        float outSpeed = speedKmh;
        String placeName = "后台在线";
        String placeEmoji = "📍";

        if ("frozen".equals(privacyMode) && hasFrozenCoord) {
            outLat = frozenLat;
            outLng = frozenLng;
            outSpeed = 0f;
            placeName = "位置已冻结";
            placeEmoji = "🧊";
        } else if ("blurred".equals(privacyMode) && blurRadiusMeters > 0) {
            long bucket = timeMs / (5 * 60 * 1000L);
            double angle = Math.abs((roomCode + ":" + bucket).hashCode() % 360) * Math.PI / 180.0;
            double distM = blurRadiusMeters * 0.32;
            outLat = realLat + (Math.sin(angle) * distM) / 111320.0;
            outLng = realLng + (Math.cos(angle) * distM) / (111320.0 * Math.cos(realLat * Math.PI / 180.0));
            outSpeed = 0f;
            placeName = "附近区域";
            placeEmoji = "🟡";
        }

        final double fLat = outLat;
        final double fLng = outLng;
        final float fSpeed = outSpeed;
        final String fPlace = placeName;
        final String fPlaceEmoji = placeEmoji;

        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                String base = supabaseUrl.endsWith("/")
                        ? supabaseUrl.substring(0, supabaseUrl.length() - 1)
                        : supabaseUrl;
                URL url = new URL(base + "/rest/v1/user_locations?on_conflict=room_code,user_id");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(6000);
                conn.setDoOutput(true);
                conn.setRequestProperty("apikey", supabaseAnonKey);
                conn.setRequestProperty("Authorization", "Bearer " + supabaseAnonKey);
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setRequestProperty("Prefer", "resolution=merge-duplicates");

                int[] bat = readBattery();
                JSONObject body = new JSONObject();
                body.put("room_code", roomCode);
                body.put("user_id", userId);
                body.put("display_name", displayName.isEmpty() ? "我" : displayName);
                body.put("emoji", emoji.isEmpty() ? "😎" : emoji);
                body.put("color_from", colorFrom);
                body.put("color_to", colorTo);
                body.put("lat", fLat);
                body.put("lng", fLng);
                body.put("speed_kmh", fSpeed);
                body.put("battery", bat[0]);
                body.put("is_charging", bat[1] == 1);
                body.put("privacy_mode", privacyMode);
                body.put("share_status", shareStatus);
                body.put("source", "gps");
                body.put("blur_radius_m", blurRadiusMeters);
                body.put("place_name", fPlace);
                body.put("place_emoji", fPlaceEmoji);
                String isoNow = toIsoUtc(System.currentTimeMillis());
                String isoCap = toIsoUtc(timeMs);
                body.put("captured_at", isoCap);
                body.put("sent_at", isoNow);
                body.put("presence_at", isoNow);
                body.put("updated_at", isoCap);

                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(bytes);
                }
                conn.getResponseCode();
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    private int[] readBattery() {
        int level = 100;
        int charging = 0;
        try {
            IntentFilter filter = new IntentFilter(Intent.ACTION_BATTERY_CHANGED);
            Intent status = registerReceiver(null, filter);
            if (status != null) {
                int rawLevel = status.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = status.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
                if (rawLevel >= 0 && scale > 0) {
                    level = Math.round((rawLevel * 100f) / scale);
                }
                int plugged = status.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0);
                charging = plugged != 0 ? 1 : 0;
            }
        } catch (Exception ignored) {
        }
        return new int[]{level, charging};
    }

    private String toIsoUtc(long timeMs) {
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
        return sdf.format(new Date(timeMs));
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "ZenPop 实时位置守护",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("在息屏或后台时持续为另一半/好友更新位置");
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(String text) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
                this,
                0,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("ZenPop 正在共享位置")
                .setContentText(text)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setContentIntent(pendingIntent)
                .build();
    }

    @Override
    public void onDestroy() {
        stopTracking();
        if (executor != null) {
            executor.shutdownNow();
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onStatusChanged(String provider, int status, Bundle extras) {}

    @Override
    public void onProviderEnabled(String provider) {}

    @Override
    public void onProviderDisabled(String provider) {}
}
