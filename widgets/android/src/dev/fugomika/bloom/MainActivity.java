package dev.fugomika.bloom;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

public class MainActivity extends Activity {
    private String message = "";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        render();
    }

    private void render() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setFitsSystemWindows(true);
        root.setBackgroundResource(R.drawable.sky);
        int pad = (int) (24 * getResources().getDisplayMetrics().density);
        LinearLayout form = new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(pad, pad, pad, pad);
        root.addView(form);

        text(form, "Bloom Widget", 24);
        if (!Api.loggedIn(this)) {
            text(form, "Buat password di bloom.fugomika.dev → Customize → Password untuk Widget.", 14);
            EditText email = field(form, "Email", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
            EditText password = field(form, "Password widget", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
            button(form, "Masuk", v -> {
                v.setEnabled(false);
                String e = email.getText().toString().trim(), p = password.getText().toString();
                submit(() -> Api.login(this, e, p));
            });
        } else {
            text(form, "Sudah login. Pasang widget di home screen, lalu tap task untuk mencentang.", 14);
            button(form, "Pasang widget", v -> {
                AppWidgetManager manager = AppWidgetManager.getInstance(this);
                if (manager.isRequestPinAppWidgetSupported()) manager.requestPinAppWidget(new ComponentName(this, TaskWidget.class), null, null);
                else { message = "Tahan home screen → Widgets → Bloom Widget"; render(); }
            });
            button(form, "Sync sekarang", v -> submit(null));
            button(form, "Logout", v -> { Api.logout(this); TaskWidget.redraw(this); message = ""; render(); });
        }
        text(form, message, 13);
        setContentView(root);
    }

    private void submit(TaskWidget.Job job) {
        TaskWidget.run(this, job, () -> runOnUiThread(() -> {
            message = Api.prefs(this).getString("error", "");
            render();
        }));
    }

    private void text(LinearLayout parent, String value, int size) {
        TextView v = new TextView(this);
        v.setText(value);
        v.setTextSize(size);
        v.setPadding(0, 8, 0, 8);
        parent.addView(v);
    }

    private EditText field(LinearLayout parent, String hint, int type) {
        EditText v = new EditText(this);
        v.setHint(hint);
        v.setInputType(type);
        parent.addView(v);
        return v;
    }

    private void button(LinearLayout parent, String label, View.OnClickListener action) {
        Button v = new Button(this);
        v.setText(label);
        v.setOnClickListener(action);
        parent.addView(v);
    }
}
