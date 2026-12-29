package vn.arcadelan.host;

import static org.junit.Assert.*;

import android.content.Intent;
import android.text.Layout;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 34)
public class MainActivityTest {
    @Before public void on() { UpdateCheck.enabled = false; }
    @After public void off() { UpdateCheck.found = null; HostService.running = false; HostService.port = 8080; }

    private static void walk(View v, List<TextView> out) {
        if (v.getVisibility() != View.VISIBLE) return;
        if (v instanceof TextView) out.add((TextView) v);
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) walk(((ViewGroup) v).getChildAt(i), out);
    }
    private static List<TextView> open() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        List<TextView> l = new ArrayList<>();
        walk(a.findViewById(android.R.id.content), l);
        return l;
    }
    private static boolean has(List<TextView> l, String t) { for (TextView v : l) if (v.getText().toString().contains(t)) return true; return false; }

    /** Chữ không bị cắt ngang, không tràn khỏi màn hình ở mọi cỡ máy. */
    @Test public void fitsEveryScreen() {
        HostService.running = true;
        UpdateCheck.found = new UpdateCheck("10.20.30", "https://example.com");
        for (String q : new String[] { "vi-w320dp-h568dp-port-xhdpi", "en-w320dp-h568dp-port-xhdpi", "vi-w412dp-h915dp-port-xxhdpi", "vi-w800dp-h360dp-land-xhdpi", "en-w960dp-h540dp-land-television-xhdpi" }) {
            RuntimeEnvironment.setQualifiers(q);
            List<TextView> l = open();
            int w = RuntimeEnvironment.getApplication().getResources().getDisplayMetrics().widthPixels;
            assertTrue(q, l.size() > 8);
            for (TextView v : l) {
                String n = q + ": " + v.getText();
                int[] at = new int[2];
                v.getLocationInWindow(at);
                Layout y = v.getLayout();
                assertTrue(n, v.getWidth() > 0 && at[0] >= 0 && at[0] + v.getWidth() <= w);
                assertTrue(n + " cao", y.getHeight() <= v.getHeight() - v.getPaddingTop() - v.getPaddingBottom() + 1);
                for (int i = 0; i < y.getLineCount(); i++) {
                    assertTrue(n + " rộng", y.getLineWidth(i) <= y.getWidth() + 1);
                    int e = y.getLineEnd(i);
                    String t = v.getText().toString();
                    if (v instanceof Button && i < y.getLineCount() - 1) assertTrue(n + " gãy giữa chữ", Character.isWhitespace(t.charAt(e - 1)));
                }
            }
        }
    }
    @Test public void showsVersionAndCredit() {
        RuntimeEnvironment.setQualifiers("vi");
        List<TextView> l = open();
        assertTrue(has(l, "Phiên bản " + BuildConfig.VERSION_NAME));
        assertTrue(has(l, RuntimeEnvironment.getApplication().getString(R.string.app_name)));
        assertTrue(has(l, BuildConfig.AUTHOR));
        assertEquals(!BuildConfig.DONATE.isEmpty(), has(l, "Ủng hộ tác giả"));
    }
    @Test public void showsUpdateOnlyWhenFound() {
        RuntimeEnvironment.setQualifiers("vi");
        assertFalse(has(open(), "Tải bản mới"));
        UpdateCheck.found = new UpdateCheck("9.0.0", "https://example.com");
        List<TextView> l = open();
        assertTrue(has(l, "Có bản mới 9.0.0") && has(l, "Tải bản mới"));
    }
    @Test public void readsRelease() throws Exception {
        String src = "https://github.com/a/b", apk = src + "/releases/download/v0.10.0/x.apk";
        String json = "{\"tag_name\":\"v0.10.0\",\"assets\":[{\"browser_download_url\":\"" + apk + "\"},{\"browser_download_url\":\"https://evil.example/y.apk\"}]}";
        assertEquals(apk, UpdateCheck.parse(json, "0.9.9", src).url);
        assertEquals("0.10.0", UpdateCheck.parse(json, "0.9.9", src).version);
        assertNull(UpdateCheck.parse(json, "0.10.0", src));
        assertNull(UpdateCheck.parse(json, "0.10.0-build.4", src));
        assertNull(UpdateCheck.parse(json, "0.11.0", src));
        assertEquals(src + "/releases/latest", UpdateCheck.parse("{\"tag_name\":\"v1.0.0\"}", "0.9.9", src).url);
    }
    @Test public void shareTextHasLink() {
        RuntimeEnvironment.setQualifiers("vi");
        Intent i = MainActivity.shareIntent(RuntimeEnvironment.getApplication(), "http://192.168.1.5:8080/?room=ABCD");
        String name = RuntimeEnvironment.getApplication().getString(R.string.app_name);
        assertEquals(name, i.getStringExtra(Intent.EXTRA_SUBJECT));
        assertTrue(i.getStringExtra(Intent.EXTRA_TEXT).contains(name));
        assertEquals(Intent.ACTION_SEND, i.getAction());
        assertEquals("text/plain", i.getType());
        assertTrue(i.getStringExtra(Intent.EXTRA_TEXT).contains("http://192.168.1.5:8080/?room=ABCD\n"));
    }
    @Test public void roomLinkOnlyWhenOneRoom() {
        assertEquals("/?room=AB12", MainActivity.roomQuery("[{\"code\":\"AB12\",\"players\":1,\"screens\":1}]"));
        assertEquals("", MainActivity.roomQuery("[]"));
        assertEquals("", MainActivity.roomQuery("[{\"code\":\"A\"},{\"code\":\"B\"}]"));
        assertEquals("", MainActivity.roomQuery("hỏng"));
    }
}
