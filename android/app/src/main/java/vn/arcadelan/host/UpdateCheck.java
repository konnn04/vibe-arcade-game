package vn.arcadelan.host;

import android.os.SystemClock;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Scanner;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/** Hỏi GitHub Releases xem có bản mới không. Không có mạng thì thôi. */
final class UpdateCheck {
    static volatile boolean enabled = true;
    /** Bản mới hơn bản đang cài, chưa có thì null. */
    static volatile UpdateCheck found;
    private static long next;
    private static final Pattern VER = Pattern.compile("^v?(\\d+)\\.(\\d+)\\.(\\d+)");

    final String version, url;
    UpdateCheck(String version, String url) { this.version = version; this.url = url; }

    /** Gọi bao nhiêu lần cũng được: 12 giờ mới hỏi lại, lỗi mạng thì 10 phút. */
    static synchronized void run() {
        long now = SystemClock.elapsedRealtime();
        if (!enabled || now < next) return;
        next = now + 10 * 60_000L;
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(BuildConfig.SOURCE.replace("https://github.com/", "https://api.github.com/repos/") + "/releases/latest").openConnection();
                c.setConnectTimeout(8000); c.setReadTimeout(8000);
                c.setRequestProperty("Accept", "application/vnd.github+json");
                c.setRequestProperty("User-Agent", "arcade-lan");
                try (InputStream in = c.getInputStream(); Scanner s = new Scanner(in, "UTF-8").useDelimiter("\\A")) {
                    found = parse(s.next(), BuildConfig.VERSION_NAME, BuildConfig.SOURCE);
                } finally { c.disconnect(); }
                synchronized (UpdateCheck.class) { next = SystemClock.elapsedRealtime() + 12 * 3600_000L; }
            } catch (Exception e) { /* không có internet hoặc GitHub bận, lát nữa thử lại */ }
        }).start();
    }

    static UpdateCheck parse(String json, String current, String source) throws Exception {
        JSONObject o = new JSONObject(json);
        Matcher a = VER.matcher(o.getString("tag_name")), b = VER.matcher(current);
        if (!a.find() || !b.find() || !newer(a, b)) return null;
        // Tải thẳng APK nếu có, chỉ nhận link trong đúng repo của app
        String url = source + "/releases/latest";
        JSONArray files = o.optJSONArray("assets");
        for (int i = 0; files != null && i < files.length(); i++) {
            String u = files.getJSONObject(i).optString("browser_download_url");
            if (u.startsWith(source + "/releases/download/") && u.endsWith(".apk")) url = u;
        }
        return new UpdateCheck(a.group(1) + "." + a.group(2) + "." + a.group(3), url);
    }
    /** Chỉ so ba số đầu, giống host/update.go. */
    private static boolean newer(Matcher a, Matcher b) {
        for (int i = 1; i <= 3; i++) {
            int d = Integer.compare(Integer.parseInt(a.group(i)), Integer.parseInt(b.group(i)));
            if (d != 0) return d > 0;
        }
        return false;
    }
}
