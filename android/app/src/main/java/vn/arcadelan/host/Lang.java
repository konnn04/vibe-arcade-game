package vn.arcadelan.host;

import android.content.Context;
import android.content.res.Configuration;
import java.util.Locale;

/** Ngôn ngữ người dùng đã chọn; chưa chọn thì theo máy. */
final class Lang {
    private Lang() { }

    static Context wrap(Context c) {
        String l = c.getSharedPreferences("app", Context.MODE_PRIVATE).getString("lang", null);
        if (l == null) return c;
        Configuration cfg = new Configuration(c.getResources().getConfiguration());
        cfg.setLocale(new Locale(l));
        return c.createConfigurationContext(cfg);
    }
    static String current(Context c) {
        return c.getResources().getConfiguration().locale.getLanguage().equals("vi") ? "vi" : "en";
    }
    static void toggle(Context c) {
        c.getSharedPreferences("app", Context.MODE_PRIVATE).edit().putString("lang", current(c).equals("vi") ? "en" : "vi").commit();
    }
}
