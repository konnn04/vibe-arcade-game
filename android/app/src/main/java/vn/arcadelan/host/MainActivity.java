package vn.arcadelan.host;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.LayerDrawable;
import android.graphics.drawable.StateListDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Scanner;
import org.json.JSONArray;

/** Bật/tắt máy chủ, cho biết và chia sẻ địa chỉ để máy khác truy cập. */
public class MainActivity extends Activity {
    // Cùng bảng màu với giao diện web
    private static final int INK = 0xFF1B1530, CARD = 0xFF3A2C6E, CREAM = 0xFFFFF4DC, SOFT = 0xFFCFC4EA, GOLD = 0xFFFFB61E, TEAL = 0xFF12B5A6, RED = 0xFFFF4B3E;
    private final Handler h = new Handler(Looper.getMainLooper());
    private TextView status, address, hint;
    private GradientDrawable dot;
    private LinearLayout update;
    private TextView updateText;
    private Button toggle, play, screen, browser, share, copy;
    private final Runnable tick = new Runnable() { @Override public void run() { refresh(); h.postDelayed(this, 1000); } };

    @Override protected void attachBaseContext(Context c) { super.attachBaseContext(Lang.wrap(c)); }
    @Override protected void onCreate(Bundle s) {
        super.onCreate(s);
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1);
        int sw = getResources().getConfiguration().screenWidthDp;
        boolean wide = sw >= 640;
        LinearLayout page = column(), left = wide ? column() : page, right = wide ? column() : page;

        header(left);
        update = card(left);
        updateText = text(update, 17, CREAM, true);
        button(update, getString(R.string.update_get), GOLD, 0, () -> { UpdateCheck u = UpdateCheck.found; if (u != null) open(u.url); });

        LinearLayout card = card(left);
        LinearLayout line = row(card);
        View d = new View(this);
        dot = shape(RED, 6, 0);
        d.setBackground(dot);
        LinearLayout.LayoutParams dl = new LinearLayout.LayoutParams(dp(12), dp(12));
        dl.rightMargin = dp(10);
        line.addView(d, dl);
        status = text(line, 17, CREAM, true);
        address = text(card, sw < 360 ? 20 : 24, GOLD, true);
        address.setTextIsSelectable(true);
        hint = text(card, 15, SOFT, false);
        LinearLayout send = row(card);
        share = button(send, getString(R.string.share), GOLD, R.drawable.ic_share, this::share);
        weigh(share, 3);
        copy = button(send, getString(R.string.copy), CREAM, 0, this::copy);
        weigh(copy, 2);
        ((LinearLayout.LayoutParams) copy.getLayoutParams()).leftMargin = dp(10);

        play = button(right, getString(R.string.play_here), GOLD, 0, this::play);
        screen = button(right, getString(R.string.use_screen), CREAM, R.drawable.ic_screen, () -> startActivity(new Intent(this, ScreenActivity.class)));
        browser = button(right, getString(R.string.open_browser), CREAM, 0, () -> open("http://localhost:" + HostService.port));
        toggle = button(right, "", CREAM, 0, () -> { if (HostService.running) stopService(new Intent(this, HostService.class)); else host(); h.postDelayed(this::refresh, 400); });
        about(right);

        if (wide) {
            page.setOrientation(LinearLayout.HORIZONTAL);
            page.setGravity(Gravity.CENTER_VERTICAL);
            for (LinearLayout c : new LinearLayout[] { left, right }) page.addView(c, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            ((LinearLayout.LayoutParams) right.getLayoutParams()).leftMargin = dp(28);
        }
        LinearLayout frame = column();
        frame.setGravity(Gravity.CENTER);
        frame.addView(page, new LinearLayout.LayoutParams(dp(Math.min(sw - 40, wide ? 900 : 460)), ViewGroup.LayoutParams.WRAP_CONTENT));
        // Chừa thanh trạng thái, thanh điều hướng và tai thỏ
        frame.setOnApplyWindowInsetsListener((v, in) -> {
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop() + dp(20), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom() + dp(24));
            return in;
        });
        frame.setPadding(0, dp(20), 0, dp(24));
        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        sv.addView(frame);
        setContentView(sv);
        if (s == null) host();
        refresh();
        screen.requestFocus();
    }

    private void header(LinearLayout box) {
        LinearLayout r = row(box);
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.icon);
        icon.setBackground(shape(GOLD, 16, 3));
        icon.setClipToOutline(true);
        r.addView(icon, new LinearLayout.LayoutParams(dp(60), dp(60)));
        LinearLayout names = column();
        text(names, 28, CREAM, true).setText(R.string.app_name);
        text(names, 14, SOFT, false).setText(getString(R.string.version, BuildConfig.VERSION_NAME));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        lp.leftMargin = dp(14);
        r.addView(names, lp);
        // Gọi lại dịch vụ đang chạy để thông báo cũng đổi ngôn ngữ.
        Button lang = button(r, getString(R.string.lang_button), CREAM, 0, () -> { Lang.toggle(this); if (HostService.running) host(); recreate(); });
        lang.setTextSize(14);
        lang.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
    }
    private void about(LinearLayout box) {
        LinearLayout c = card(box);
        text(c, 17, CREAM, true).setText(R.string.about);
        text(c, 15, SOFT, false).setText(getString(R.string.made_by, BuildConfig.AUTHOR));
        text(c, 15, SOFT, false).setText(R.string.sounds);

        LinearLayout r = row(c);
        weigh(button(r, getString(R.string.source), CREAM, 0, () -> open(BuildConfig.SOURCE)), 1);
        // Chưa có link ủng hộ trong host/about.json thì không hiện nút
        if (!BuildConfig.DONATE.isEmpty()) {
            Button b = button(c, getString(R.string.donate), RED, R.drawable.ic_heart, () -> open(BuildConfig.DONATE));
            b.setTag("donate");
        }
    }

    private void host() { Intent i = new Intent(this, HostService.class); if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i); }
    private static String link() { String ip = HostService.lanIp(); return ip.isEmpty() || !HostService.running ? "" : "http://" + ip + ":" + HostService.port; }

    /** Đang có đúng một phòng thì gửi luôn link vào phòng đó, bạn bè khỏi gõ mã. */
    private void share() {
        String base = link();
        if (base.isEmpty()) return;
        new Thread(() -> {
            String url = base + room(HostService.port);
            runOnUiThread(() -> { if (!isFinishing()) start(Intent.createChooser(shareIntent(this, url), getString(R.string.share))); });
        }).start();
    }
    /** Đang có đúng một phòng thì vào thẳng phòng đó, không thì hiện trang chọn vai trò. */
    private void play() {
        new Thread(() -> {
            String r = room(HostService.port);
            runOnUiThread(() -> { if (!isFinishing()) startActivity(new Intent(this, ScreenActivity.class).putExtra("path", r.isEmpty() ? "/?pad" : r)); });
        }).start();
    }
    static Intent shareIntent(Context c, String url) {
        return new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, c.getString(R.string.app_name)).putExtra(Intent.EXTRA_TEXT, c.getString(R.string.share_text, url, c.getString(R.string.app_name)));
    }
    static String roomQuery(String json) {
        try {
            JSONArray a = new JSONArray(json);
            return a.length() == 1 ? "/?room=" + Uri.encode(a.getJSONObject(0).getString("code")) : "";
        } catch (Exception e) { return ""; }
    }
    private static String room(int port) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL("http://localhost:" + port + "/api/rooms").openConnection();
            c.setConnectTimeout(700); c.setReadTimeout(700);
            try (InputStream in = c.getInputStream(); Scanner sc = new Scanner(in, "UTF-8").useDelimiter("\\A")) { return roomQuery(sc.hasNext() ? sc.next() : ""); } finally { c.disconnect(); }
        } catch (Exception e) { return ""; }
    }
    private void copy() {
        String url = link();
        if (url.isEmpty()) return;
        getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText(getString(R.string.app_name), url));
        // Android 13 trở lên tự báo đã chép
        if (Build.VERSION.SDK_INT < 33) Toast.makeText(this, R.string.copied, Toast.LENGTH_SHORT).show();
    }
    private void open(String url) { start(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
    private void start(Intent i) { try { startActivity(i); } catch (ActivityNotFoundException e) { Toast.makeText(this, R.string.no_app, Toast.LENGTH_LONG).show(); } }

    private void refresh() {
        UpdateCheck.run();
        UpdateCheck u = UpdateCheck.found;
        update.setVisibility(u == null ? View.GONE : View.VISIBLE);
        if (u != null) put(updateText, getString(R.string.update_new, u.version));
        boolean on = HostService.running;
        String url = link();
        put(status, getString(on ? R.string.on : R.string.off));
        dot.setColor(on ? TEAL : RED);
        put(address, url);
        address.setVisibility(url.isEmpty() ? View.GONE : View.VISIBLE);
        hint.setVisibility(on ? View.VISIBLE : View.GONE);
        put(hint, getString(url.isEmpty() ? R.string.no_wifi : R.string.same_wifi));
        put(toggle, getString(on ? R.string.stop : R.string.start));
        for (Button b : new Button[] { play, screen, browser }) enable(b, on);
        for (Button b : new Button[] { share, copy }) enable(b, !url.isEmpty());
    }
    /** Chỉ ghi khi khác, để không mất phần chữ người dùng đang bôi chọn. */
    private static void put(TextView v, String t) { if (!t.contentEquals(v.getText())) v.setText(t); }
    private static void enable(Button b, boolean on) { b.setEnabled(on); b.setAlpha(on ? 1f : 0.45f); }
    @Override protected void onResume() { super.onResume(); h.post(tick); }
    @Override protected void onPause() { super.onPause(); h.removeCallbacks(tick); }

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private LinearLayout column() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    private LinearLayout row(LinearLayout box) {
        LinearLayout l = new LinearLayout(this);
        l.setGravity(Gravity.CENTER_VERTICAL);
        box.addView(l, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return l;
    }
    private LinearLayout card(LinearLayout box) {
        LinearLayout c = column();
        c.setBackground(shape(CARD, 20, 3));
        c.setPadding(dp(18), dp(16), dp(18), dp(18));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(18);
        box.addView(c, lp);
        return c;
    }
    private GradientDrawable shape(int color, int radius, int stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color); g.setCornerRadius(dp(radius));
        if (stroke > 0) g.setStroke(dp(stroke), INK);
        return g;
    }
    private TextView text(LinearLayout box, int size, int color, boolean bold) {
        TextView v = new TextView(this);
        v.setTextSize(size); v.setTextColor(color); v.setPadding(0, dp(3), 0, dp(3));
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        box.addView(v);
        return v;
    }
    /** Nút dày có viền và bóng cứng; bấm thì lún, chọn bằng điều khiển TV thì viền xanh. */
    private Drawable face(int color, boolean down, boolean focus) {
        GradientDrawable f = shape(color, 16, 3);
        if (focus) f.setStroke(dp(4), TEAL);
        LayerDrawable l = new LayerDrawable(new Drawable[] { shape(INK, 16, 0), f });
        l.setLayerInset(0, 0, dp(4), 0, 0);
        l.setLayerInset(1, 0, down ? dp(3) : 0, 0, down ? dp(1) : dp(4));
        return l;
    }
    private Button button(LinearLayout box, String t, int color, int icon, Runnable r) {
        Button b = new Button(this);
        b.setText(t); b.setAllCaps(false); b.setTextSize(17); b.setTextColor(INK); b.setTypeface(Typeface.DEFAULT_BOLD);
        StateListDrawable bg = new StateListDrawable();
        bg.addState(new int[] { android.R.attr.state_pressed }, face(color, true, false));
        bg.addState(new int[] { android.R.attr.state_focused }, face(color, false, true));
        bg.addState(new int[0], face(color, false, false));
        b.setBackground(bg);
        b.setStateListAnimator(null);
        b.setMinHeight(dp(56)); b.setMinimumHeight(dp(56)); b.setMinWidth(0); b.setMinimumWidth(0);
        b.setPadding(dp(14), dp(8), dp(14), dp(12));
        if (icon != 0) {
            Drawable i = getDrawable(icon);
            i.setBounds(0, 0, dp(22), dp(22));
            // Hình và chữ đi liền nhau ở giữa nút
            android.text.SpannableString s = new android.text.SpannableString("  " + t);
            s.setSpan(new android.text.style.ImageSpan(i, Build.VERSION.SDK_INT >= 29 ? android.text.style.ImageSpan.ALIGN_CENTER : android.text.style.ImageSpan.ALIGN_BOTTOM), 0, 1, 0);
            b.setText(s);
            b.setContentDescription(t);
        }
        b.setOnClickListener(v -> r.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(14);
        box.addView(b, lp);
        return b;
    }
    private void weigh(Button b, float w) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, w);
        lp.topMargin = dp(12);
        b.setLayoutParams(lp);
    }
}
