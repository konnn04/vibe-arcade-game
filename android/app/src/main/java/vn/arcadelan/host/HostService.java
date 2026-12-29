package vn.arcadelan.host;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Giữ server Go chạy nền kể cả khi tắt màn hình. */
public class HostService extends Service {
    static final String STOP = "stop";
    static volatile boolean running;
    /** Cổng 8080 bận thì server tự sang cổng khác, nên đọc lại từ dòng nó in ra. */
    static volatile int port = 8080;
    private static final Pattern PORT = Pattern.compile("http://localhost:(\\d+)");
    private Process process;
    private PowerManager.WakeLock wake;
    private final WifiManager.WifiLock[] wifi = new WifiManager.WifiLock[2];

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int id) {
        if (intent != null && STOP.equals(intent.getAction())) { stopSelf(); return START_NOT_STICKY; }
        Context t = Lang.wrap(this);
        NotificationManager nm = getSystemService(NotificationManager.class);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel("host", t.getString(R.string.channel), NotificationManager.IMPORTANCE_LOW));
            b = new Notification.Builder(this, "host");
        } else b = new Notification.Builder(this);
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = b.setSmallIcon(android.R.drawable.stat_sys_upload_done).setContentTitle(t.getString(R.string.running, t.getString(R.string.app_name))).setContentText(t.getString(R.string.tap)).setContentIntent(open).setOngoing(true).build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(1, n);
        if (process == null) launch();
        return START_STICKY;
    }

    private void launch() {
        wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "arcade:host");
        wake.acquire();
        // Khoá độ trễ thấp chỉ có tác dụng khi app đang mở trước mặt; khoá hiệu năng cao lo phần chạy nền.
        WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        wifi[0] = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "arcade:wifi");
        if (Build.VERSION.SDK_INT >= 29) wifi[1] = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_LOW_LATENCY, "arcade:wifi-fast");
        for (WifiManager.WifiLock l : wifi) if (l != null) l.acquire();
        try {
            String exe = new File(getApplicationInfo().nativeLibraryDir, "libarcade.so").getPath();
            final Process p = new ProcessBuilder(exe, "--no-open", "--no-update-check", "--data", getFilesDir().getPath(), "--ip", lanIp()).redirectErrorStream(true).start();
            process = p;
            running = true;
            new Thread(() -> {
                try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                    for (String l; (l = r.readLine()) != null; ) {
                        Log.i("ArcadeLAN", l);
                        Matcher m = PORT.matcher(l);
                        if (m.find()) port = Integer.parseInt(m.group(1));
                    }
                } catch (Exception ignored) { }
                // Server tự thoát thì dừng dịch vụ để giao diện báo đúng trạng thái.
                if (process == p) stopSelf();
            }).start();
        } catch (Exception e) {
            Log.e("ArcadeLAN", "không khởi động được server", e);
            stopSelf();
        }
    }

    @Override public void onDestroy() {
        running = false;
        Process p = process;
        process = null;
        if (p != null) p.destroy();
        for (WifiManager.WifiLock l : wifi) if (l != null && l.isHeld()) l.release();
        if (wake != null && wake.isHeld()) wake.release();
        super.onDestroy();
    }

    /** Ưu tiên Wi-Fi, cáp mạng hoặc điểm phát sóng; bỏ qua mạng di động và VPN. */
    static String lanIp() {
        String best = "";
        int score = 0;
        try {
            for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!i.isUp() || i.isLoopback()) continue;
                String n = i.getName();
                int s = n.startsWith("wlan") || n.startsWith("eth") ? 3 : n.startsWith("ap") || n.startsWith("swlan") || n.startsWith("softap") ? 2 : 0;
                if (s <= score) continue;
                for (InetAddress a : Collections.list(i.getInetAddresses())) if (a instanceof Inet4Address && a.isSiteLocalAddress()) { best = a.getHostAddress(); score = s; }
            }
        } catch (Exception ignored) { }
        return best;
    }
}
