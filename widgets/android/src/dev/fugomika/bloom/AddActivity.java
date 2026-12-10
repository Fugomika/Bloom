package dev.fugomika.bloom;

import android.app.Activity;
import android.os.Bundle;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.Toast;

public class AddActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setTitle("Task untuk hari ini");
        EditText input = new EditText(this);
        input.setHint("Ketik lalu Enter");
        input.setSingleLine();
        input.setImeOptions(EditorInfo.IME_ACTION_DONE);
        input.setMinWidth((int) (280 * getResources().getDisplayMetrics().density));
        input.setOnEditorActionListener((v, action, event) -> {
            String title = input.getText().toString().trim();
            if (title.isEmpty() || !input.isEnabled()) return true;
            input.setEnabled(false);
            TaskWidget.run(this, () -> {
                Api.add(this, title);
                runOnUiThread(this::finish);
            }, () -> runOnUiThread(() -> {
                String error = Api.prefs(this).getString("error", "");
                if (!isFinishing()) {
                    input.setEnabled(true);
                    Toast.makeText(this, error, Toast.LENGTH_LONG).show();
                }
            }));
            return true;
        });
        android.widget.FrameLayout box = new android.widget.FrameLayout(this);
        int pad = (int) (20 * getResources().getDisplayMetrics().density);
        box.setPadding(pad, 0, pad, pad / 2);
        box.addView(input);
        setContentView(box);
        input.requestFocus();
    }
}
