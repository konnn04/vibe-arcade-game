package vn.arcadelan.host;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Bật/tắt máy chủ và cho biết địa chỉ để máy khác truy cập. */
public class MainActivity extends Activity {
    private final Handler h = new Handler(Looper.getMainLooper());
    private TextView status, address;
    private Button toggle, screen, browser;
    private final Runnable tick = new Runnable() { @Override public void run() { refresh(); h.postDelayed(this, 1000); } };

    @Override protected void attachBaseContext(Context c) { super.attachBaseContext(Lang.wrap(c)); }
    @Override protected void onCreate(Bundle s) {
        super.onCreate(s);
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        int p = dp(24);
        box.setPadding(p, p * 2, p, p * 2);
        text(box, "Arcade LAN", 34, "#FFB61E");
        status = text(box, "", 17, "#FFF4DC");
        address = text(box, "", 26, "#FFFFFF");
        address.setTextIsSelectable(true);
        screen = button(box, getString(R.string.use_screen), () -> startActivity(new Intent(this, ScreenActivity.class)));
        browser = button(box, getString(R.string.open_browser), () -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("http://localhost:8080"))));
        toggle = button(box, "", () -> { if (HostService.running) stopService(new Intent(this, HostService.class)); else host(); h.postDelayed(this::refresh, 400); });
        // Gọi lại dịch vụ đang chạy để thông báo cũng đổi ngôn ngữ.
        button(box, getString(R.string.lang_button), () -> { Lang.toggle(this); if (HostService.running) host(); recreate(); });
        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        sv.addView(box);
        setContentView(sv);
        if (s == null) host();
        screen.requestFocus();
    }
    private void host() { Intent i = new Intent(this, HostService.class); if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i); }
    private void refresh() {
        boolean on = HostService.running;
        String ip = HostService.lanIp();
        status.setText(!on ? getString(R.string.off) : ip.isEmpty() ? getString(R.string.no_wifi) : getString(R.string.open_addr));
        address.setText(on && !ip.isEmpty() ? "http://" + ip + ":8080" : "");
        toggle.setText(on ? getString(R.string.stop) : getString(R.string.start));
        screen.setEnabled(on);
        browser.setEnabled(on);
    }
    @Override protected void onResume() { super.onResume(); h.post(tick); }
    @Override protected void onPause() { super.onPause(); h.removeCallbacks(tick); }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private TextView text(LinearLayout box, String t, int size, String color) {
        TextView v = new TextView(this);
        v.setText(t); v.setTextSize(size); v.setTextColor(Color.parseColor(color)); v.setGravity(Gravity.CENTER); v.setPadding(0, dp(6), 0, dp(6));
        box.addView(v);
        return v;
    }
    private Button button(LinearLayout box, String t, Runnable r) {
        Button b = new Button(this);
        b.setText(t); b.setAllCaps(false); b.setTextSize(18);
        b.setOnClickListener(v -> r.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(300), dp(60));
        lp.topMargin = dp(12);
        box.addView(b, lp);
        return b;
    }
}
