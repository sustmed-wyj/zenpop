package com.zenpop.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class ZenPopWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "zenpop_widget";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, ZenPopWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        for (int id : ids) {
            updateSingleWidget(context, manager, id);
        }
    }

    private static void updateSingleWidget(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId
    ) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String partnerTitle = prefs.getString("partnerTitle", "等待另一半上线");
        String partnerPlace = prefs.getString("partnerPlace", "打开 ZenPop 同步最新位置");
        String batteryText = prefs.getString("batteryText", "轻点打开地图");
        String daysText = prefs.getString("daysText", "");
        String updatedText = prefs.getString("updatedText", "");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.zenpop_widget);
        views.setTextViewText(R.id.widget_partner_title, partnerTitle);
        views.setTextViewText(R.id.widget_partner_place, partnerPlace);
        views.setTextViewText(R.id.widget_battery, batteryText);
        views.setTextViewText(R.id.widget_days, daysText);
        views.setTextViewText(R.id.widget_updated, updatedText);

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
