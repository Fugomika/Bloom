package dev.fugomika.bloom;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public class MainActivity extends Activity {
    private String message = "";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        render();
    }

    private void render() {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundResource(R.drawable.sky);

        ImageView meadow = art(R.drawable.art_meadow);
        meadow.setScaleType(ImageView.ScaleType.CENTER_CROP);
        root.addView(meadow, new FrameLayout.LayoutParams(-1, dp(190), Gravity.BOTTOM));
        root.addView(art(R.drawable.art_cloud), place(110, 66, Gravity.TOP | Gravity.START, -18, 70));
        root.addView(art(R.drawable.art_cloud), place(84, 50, Gravity.TOP | Gravity.END, 6, 168));
        root.addView(art(R.drawable.art_bee), place(66, 48, Gravity.BOTTOM | Gravity.END, 22, 176));

        ScrollView scroll = new ScrollView(this);
        scroll.setClipToPadding(false);
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setPadding(dp(24), dp(28), dp(24), dp(180));
        scroll.addView(column);
        root.addView(scroll);

        column.addView(art(R.drawable.art_sun), centered(148, 148));
        TextView title = text(column, "Bloom", 44);
        title.setTypeface(Typeface.create("sans-serif-black", Typeface.NORMAL));
        title.setGravity(Gravity.CENTER);

        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setBackgroundResource(R.drawable.panel);
        panel.setPadding(dp(20), dp(18), dp(20), dp(26));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(12);
        column.addView(panel, params);

        if (!Api.loggedIn(this)) {
            text(panel, "Buat password di bloom.fugomika.dev → Customize → Password untuk Widget.", 14);
            EditText email = field(panel, "Email", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
            EditText password = field(panel, "Password widget", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
            button(panel, "Masuk", R.drawable.btn_petal, v -> {
                v.setEnabled(false);
                String e = email.getText().toString().trim(), p = password.getText().toString();
                submit(() -> Api.login(this, e, p));
            });
        } else {
            TextView hello = text(panel, "Kamu sudah masuk", 20);
            hello.setTypeface(Typeface.create("sans-serif-black", Typeface.NORMAL));
            text(panel, "Pasang widget di home screen, lalu tap task untuk mencentang.", 14);
            button(panel, "Pasang widget", R.drawable.btn_petal, v -> {
                AppWidgetManager manager = AppWidgetManager.getInstance(this);
                if (manager.isRequestPinAppWidgetSupported()) manager.requestPinAppWidget(new ComponentName(this, TaskWidget.class), null, null);
                else { message = "Tahan home screen → Widgets → Bloom Widget"; render(); }
            });
            button(panel, "Sync sekarang", R.drawable.btn_white, v -> submit(null));
            button(panel, "Logout", R.drawable.btn_coral, v -> { Api.logout(this); TaskWidget.redraw(this); message = ""; render(); });
        }
        if (!message.isEmpty()) text(panel, message, 13).setTextColor(0xFFC93338);

        // targetSdk 35 draws edge to edge: keep content clear of the bars and keyboard, let the meadow run underneath
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
            scroll.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return insets;
        });
        setContentView(root);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private ImageView art(int drawable) {
        ImageView v = new ImageView(this);
        v.setImageResource(drawable);
        v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        return v;
    }

    private FrameLayout.LayoutParams place(int width, int height, int gravity, int x, int y) {
        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(dp(width), dp(height), gravity);
        boolean bottom = (gravity & Gravity.VERTICAL_GRAVITY_MASK) == Gravity.BOTTOM;
        p.setMargins(dp(x), bottom ? 0 : dp(y), dp(x), bottom ? dp(y) : 0);
        return p;
    }

    private LinearLayout.LayoutParams centered(int width, int height) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(width), dp(height));
        p.gravity = Gravity.CENTER_HORIZONTAL;
        return p;
    }

    private void submit(TaskWidget.Job job) {
        TaskWidget.run(this, job, () -> runOnUiThread(() -> {
            message = Api.prefs(this).getString("error", "");
            render();
        }));
    }

    private TextView text(LinearLayout parent, String value, int size) {
        TextView v = new TextView(this);
        v.setText(value);
        v.setTextSize(size);
        v.setTextColor(0xFF14241D);
        v.setPadding(0, dp(4), 0, dp(4));
        parent.addView(v);
        return v;
    }

    private EditText field(LinearLayout parent, String hint, int type) {
        EditText v = new EditText(this);
        v.setHint(hint);
        v.setInputType(type);
        v.setTextColor(0xFF14241D);
        v.setHintTextColor(0xFF6B7A72);
        v.setBackgroundResource(R.drawable.field);
        v.setPadding(dp(14), dp(13), dp(14), dp(13));
        add(parent, v);
        return v;
    }

    private void button(LinearLayout parent, String label, int background, View.OnClickListener action) {
        Button v = new Button(this);
        v.setText(label);
        v.setAllCaps(false);
        v.setTextSize(16);
        v.setTextColor(0xFF14241D);
        v.setTypeface(Typeface.create("sans-serif-black", Typeface.NORMAL));
        v.setStateListAnimator(null);
        v.setBackgroundResource(background);
        v.setPadding(dp(16), dp(12), dp(16), dp(16));
        v.setOnClickListener(action);
        add(parent, v);
    }

    private void add(LinearLayout parent, View child) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.topMargin = dp(12);
        parent.addView(child, p);
    }
}
