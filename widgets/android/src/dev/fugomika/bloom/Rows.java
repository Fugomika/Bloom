package dev.fugomika.bloom;

import android.content.Context;
import android.content.Intent;
import android.graphics.Paint;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TreeMap;

final class Rows {
    static RemoteViews.RemoteCollectionItems build(Context context) {
        JSONArray tasks = Api.cached(context);
        TreeMap<String, List<JSONObject>> byDay = new TreeMap<>();
        for (int i = 0; i < tasks.length(); i++) {
            JSONObject t = tasks.optJSONObject(i);
            String due = t.isNull("due") ? "" : t.optString("due");
            byDay.computeIfAbsent(due, k -> new ArrayList<>()).add(t);
        }
        String today = Api.day(new Date());
        // Today first, then history (newest first), then upcoming, then backlog
        List<String> order = new ArrayList<>();
        for (String d : byDay.descendingKeySet()) if (!d.isEmpty() && d.compareTo(today) <= 0) order.add(d);
        for (String d : byDay.keySet()) if (d.compareTo(today) > 0) order.add(d);
        if (byDay.containsKey("")) order.add("");

        RemoteViews.RemoteCollectionItems.Builder rows = new RemoteViews.RemoteCollectionItems.Builder().setViewTypeCount(2);
        long position = 0;
        for (String day : order) {
            List<JSONObject> items = byDay.get(day);
            items.sort((a, b) -> Long.compare(a.optLong("at"), b.optLong("at")));
            long done = items.stream().filter(t -> t.optBoolean("done")).count();
            RemoteViews header = new RemoteViews(context.getPackageName(), R.layout.row_header);
            header.setTextViewText(R.id.text, label(day, today) + "  ·  " + done + "/" + items.size());
            rows.addItem(position++, header);
            for (JSONObject t : items) rows.addItem(position++, task(context, t));
        }
        return rows.build();
    }

    private static String label(String day, String today) {
        if (day.isEmpty()) return "Backlog";
        if (day.equals(today)) return "Hari ini";
        try {
            Date date = new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(day);
            return new SimpleDateFormat("EEEE, d MMM", new Locale("id", "ID")).format(date);
        } catch (ParseException e) {
            return day;
        }
    }

    private static RemoteViews task(Context context, JSONObject t) {
        boolean done = t.optBoolean("done");
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.row_task);
        v.setTextViewText(R.id.box, done ? "☑" : "☐");
        v.setTextViewText(R.id.text, t.optString("title"));
        v.setTextColor(R.id.text, done ? 0xFF8A968F : 0xFF14241D);
        v.setInt(R.id.text, "setPaintFlags", Paint.ANTI_ALIAS_FLAG | (done ? Paint.STRIKE_THRU_TEXT_FLAG : 0));
        v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("id", t.optString("id")).putExtra("done", !done));
        return v;
    }
}
