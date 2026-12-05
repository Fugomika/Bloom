package dev.fugomika.bloom;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import java.util.UUID;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class Api {
    static final class Failure extends IOException {
        final int status;
        Failure(int status, String message) { super(message); this.status = status; }
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("bloom", Context.MODE_PRIVATE);
    }

    static boolean loggedIn(Context c) { return prefs(c).contains("session"); }

    static String day(Date d) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(d); }

    static JSONArray cached(Context c) {
        try { return new JSONArray(prefs(c).getString("tasks", "[]")); }
        catch (JSONException e) { return new JSONArray(); }
    }

    static void cache(Context c, JSONArray tasks) { prefs(c).edit().putString("tasks", tasks.toString()).apply(); }

    static synchronized void logout(Context c) { prefs(c).edit().clear().commit(); }

    static synchronized void login(Context c, String email, String password) throws Exception {
        authenticate(c, "password", new JSONObject().put("email", email).put("password", password));
    }

    static void sync(Context c) throws Exception {
        Calendar cutoff = Calendar.getInstance();
        cutoff.add(Calendar.DATE, -14);
        String path = "/rest/v1/tasks?select=id,title,due,done,at&or=(due.gte." + day(cutoff.getTime()) + ",due.eq.,due.is.null)&order=at.desc";
        String body = send("GET", path, session(c).getString("access"), null);
        cache(c, new JSONArray(body));
    }

    static void setDone(Context c, String id, boolean done) throws Exception {
        send("PATCH", "/rest/v1/tasks?id=eq." + java.net.URLEncoder.encode(id, "UTF-8"), session(c).getString("access"), new JSONObject().put("done", done));
    }

    static void add(Context c, String title) throws Exception {
        JSONObject s = session(c);
        JSONObject task = new JSONObject()
                .put("id", UUID.randomUUID().toString().substring(0, 8))
                .put("title", title).put("pri", "medium").put("due", day(new Date()))
                .put("done", false).put("at", System.currentTimeMillis());
        send("POST", "/rest/v1/tasks", s.getString("access"), new JSONObject(task.toString()).put("user_id", s.getString("user")));
        cache(c, cached(c).put(task));
    }

    // Supabase rotates refresh tokens; synchronized so the widget and activities never refresh twice
    private static synchronized JSONObject session(Context c) throws Exception {
        String stored = prefs(c).getString("session", null);
        if (stored == null) throw new Failure(401, "Belum login");
        JSONObject s = new JSONObject(crypt(Cipher.DECRYPT_MODE, stored));
        if (s.getLong("expires") - System.currentTimeMillis() > 60_000) return s;
        try {
            return authenticate(c, "refresh_token", new JSONObject().put("refresh_token", s.getString("refresh")));
        } catch (Failure e) {
            if (e.status == 400 || e.status == 401) logout(c);
            throw e;
        }
    }

    private static JSONObject authenticate(Context c, String grant, JSONObject body) throws Exception {
        JSONObject r = new JSONObject(send("POST", "/auth/v1/token?grant_type=" + grant, Config.ANON_KEY, body));
        JSONObject s = new JSONObject()
                .put("access", r.getString("access_token"))
                .put("refresh", r.getString("refresh_token"))
                .put("expires", System.currentTimeMillis() + r.getLong("expires_in") * 1000)
                .put("user", r.getJSONObject("user").getString("id"));
        prefs(c).edit().putString("session", crypt(Cipher.ENCRYPT_MODE, s.toString())).commit();
        return s;
    }

    private static SecretKey key() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias("bloom")) return (SecretKey) store.getKey("bloom", null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder("bloom", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build());
        return generator.generateKey();
    }

    private static String crypt(int mode, String input) throws GeneralSecurityException, IOException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        if (mode == Cipher.ENCRYPT_MODE) {
            cipher.init(mode, key());
            byte[] out = cipher.doFinal(input.getBytes(StandardCharsets.UTF_8));
            return Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(out, Base64.NO_WRAP);
        }
        String[] parts = input.split(":");
        cipher.init(mode, key(), new GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
    }

    private static String send(String method, String path, String token, JSONObject body) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(Config.URL + path).openConnection();
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(8000);
        conn.setRequestMethod(method);
        conn.setRequestProperty("apikey", Config.ANON_KEY);
        conn.setRequestProperty("Authorization", "Bearer " + token);
        conn.setRequestProperty("Content-Type", "application/json");
        if (body != null) {
            conn.setDoOutput(true);
            try (OutputStream out = conn.getOutputStream()) { out.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
        }
        int status = conn.getResponseCode();
        String text = "";
        try (InputStream in = status < 300 ? conn.getInputStream() : conn.getErrorStream()) {
            if (in != null) {
                java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
                byte[] buffer = new byte[4096];
                for (int n; (n = in.read(buffer)) > 0; ) bytes.write(buffer, 0, n);
                text = bytes.toString("UTF-8");
            }
        }
        if (status < 300) return text;
        String message = "HTTP " + status;
        try {
            JSONObject error = new JSONObject(text);
            message = error.optString("error_description", error.optString("msg", error.optString("message", message)));
        } catch (JSONException ignored) { }
        throw new Failure(status, message);
    }
}
