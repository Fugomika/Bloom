package dev.fugomika.bloom;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Date;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class TaskWidget extends AppWidgetProvider {
    static final String TOGGLE = "dev.fugomika.bloom.TOGGLE";
    static final String REFRESH = "dev.fugomika.bloom.REFRESH";
    static final ExecutorService IO = Executors.newSingleThreadExecutor();

    interface Job { void run() throws Exception; }

    /** Runs network work off the main thread, then re-syncs and redraws every widget. */
    static void run(Context context, Job job, Runnable after) {
        Context c = context.getApplicationContext();
        IO.execute(() -> {
            String error = "";
            try {
                if (job != null) job.run();
            } catch (Exception e) {
                error = message(c, e);
            }
            try {
                if (Api.loggedIn(c)) {
                    Api.sync(c);
                    Api.prefs(c).edit().putLong("synced", System.currentTimeMillis()).apply();
                }
            } catch (Exception e) {
                if (error.isEmpty()) error = message(c, e);
            }
            Api.prefs(c).edit().putString("error", error).commit();
            redraw(c);
            if (after != null) after.run();
        });
    }

    // Raw exception text like "Unable to resolve host …" means nothing on a home screen
    static String message(Context c, Exception e) {
        if (e instanceof Api.Failure || !(e instanceof java.io.IOException)) return String.valueOf(e.getMessage());
        long synced = Api.prefs(c).getLong("synced", 0);
        return synced == 0 ? "Tidak ada internet, tap ↻ untuk coba lagi"
                : "Tidak ada internet · data terakhir " + new java.text.SimpleDateFormat("HH:mm", java.util.Locale.US).format(new Date(synced));
    }

    static void redraw(Context c) {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        int[] ids = manager.getAppWidgetIds(new ComponentName(c, TaskWidget.class));
        for (int id : ids) manager.updateAppWidget(id, views(c, id));
    }

    private static RemoteViews views(Context c, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        JSONArray tasks = Api.cached(c);
        int total = 0, done = 0;
        String today = Api.day(new Date());
        for (int i = 0; i < tasks.length(); i++) {
            JSONObject t = tasks.optJSONObject(i);
            if (!today.equals(t.optString("due"))) continue;
            total++;
            if (t.optBoolean("done")) done++;
        }
        boolean in = Api.loggedIn(c);
        v.setTextViewText(R.id.title, in ? "Hari ini  " + done + "/" + total : "Bloom: tap untuk login");
        String error = Api.prefs(c).getString("error", "");
        v.setTextViewText(R.id.status, error);
        v.setViewVisibility(R.id.status, error.isEmpty() ? View.GONE : View.VISIBLE);

        v.setRemoteAdapter(R.id.list, Rows.build(c));
        int immutable = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        v.setOnClickPendingIntent(R.id.title, PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), immutable));
        v.setOnClickPendingIntent(R.id.add, PendingIntent.getActivity(c, 1, new Intent(c, in ? AddActivity.class : MainActivity.class), immutable));
        v.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(c, 2, new Intent(c, TaskWidget.class).setAction(REFRESH), immutable));
        // Must be mutable: each row fills in its own task id
        v.setPendingIntentTemplate(R.id.list, PendingIntent.getBroadcast(c, 3, new Intent(c, TaskWidget.class).setAction(TOGGLE),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE));
        return v;
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        redraw(c);
        PendingResult result = goAsync();
        run(c, null, result::finish);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        if (REFRESH.equals(intent.getAction())) {
            PendingResult result = goAsync();
            run(c, null, result::finish);
        } else if (TOGGLE.equals(intent.getAction())) {
            String id = intent.getStringExtra("id");
            boolean done = intent.getBooleanExtra("done", false);
            JSONArray tasks = Api.cached(c);
            for (int i = 0; i < tasks.length(); i++) {
                JSONObject t = tasks.optJSONObject(i);
                if (t.optString("id").equals(id)) {
                    try { t.put("done", done); } catch (org.json.JSONException ignored) { }
                }
            }
            // Optimistic: tick immediately, the sync afterwards restores server truth if the PATCH failed
            Api.cache(c, tasks);
            redraw(c);
            PendingResult result = goAsync();
            run(c, () -> Api.setDone(c, id, done), result::finish);
        } else {
            super.onReceive(c, intent);
        }
    }
}
