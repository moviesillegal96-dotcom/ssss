package com.allinone.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.util.Base64OutputStream;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.BufferedOutputStream;
import org.json.JSONArray;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Hosts the All in One planner (assets/index.html) in a full-screen WebView.
 *
 * The bundled assets are served from https://appassets.androidplatform.net/ (intercepted, never
 * fetched from the network), so the page has a normal https origin and its storage persists.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/index.html";
    private static final int REQ_NOTIFICATIONS = 4;
    private static final int REQ_SAVE_FILE = 5;
    private static final int REQ_PICK_FILE = 6;
    private static final int REQ_PICK_DOC = 7;

    /** The activity on screen, so answers given from a notification reach the page right away. */
    private static MainActivity current;

    private String pendingSave;
    private String pendingFiles;
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        current = this;

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        web.setWebViewClient(new AssetClient());
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        setContentView(web);

        web.loadUrl(START_URL);
        Notifier.fireDue(this);
    }

    /** A tap on a notification while the app is already running. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent != null && intent.hasExtra("open")) {
            callJs("window.onNativeOpen && window.onNativeOpen(" + JSONObject.quote(intent.getStringExtra("open")) + ")");
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        current = this;
        callJs("window.onNativeResults && window.onNativeResults()");
    }

    /** Called after a notification button was pressed. */
    static void resultsChanged() {
        MainActivity a = current;
        if (a != null) a.callJs("window.onNativeResults && window.onNativeResults()");
    }

    /** Serves files from the APK's assets folder for the virtual https host. */
    private class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!HOST.equals(url.getHost())) return null;
            String path = url.getPath();
            if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache");
            // An attachment and its little picture are served from the page's own address, so a note can simply
            // put one in an <img>. Nothing else on the phone is reachable this way: only ids we wrote ourselves.
            if (path.startsWith("/att/") || path.startsWith("/thumb/")) {
                boolean small = path.startsWith("/thumb/");
                String id = path.substring(path.lastIndexOf('/') + 1);
                File f = small ? Thumbs.file(MainActivity.this, id) : Attachments.file(MainActivity.this, id);
                if (f == null || !f.isFile()) return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers, null);
                try {
                    String m = small ? "image/jpeg" : Docs.openType(Attachments.about(MainActivity.this, id)[1]);
                    return new WebResourceResponse(m, null, 200, "OK", headers, new FileInputStream(f));
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers, null);
                }
            }
            try {
                InputStream in = getAssets().open(path.substring(1));
                String mime = mimeType(path);
                String encoding = mime.startsWith("text/") ? "UTF-8" : null;
                return new WebResourceResponse(mime, encoding, 200, "OK", headers, in);
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers, null);
            }
        }

        @SuppressWarnings("deprecation") // the WebResourceRequest overload needs API 24; this one works on all versions
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String link) {
            Uri url = Uri.parse(link);
            if (HOST.equals(url.getHost())) return false;
            // Links saved in the notes (TikTok, Instagram, ...) open in their own app or the browser.
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, url));
            } catch (ActivityNotFoundException ignored) {
            }
            return true;
        }
    }

    private static String mimeType(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode != REQ_NOTIFICATIONS) return;
        Notifier.fireDue(this);
        callJs("window.onNotifPermission && window.onNotifPermission()");
    }

    /** Native features the page can call as window.AndroidBridge.* */
    private class Bridge {
        /** Hands over the notification queue: {queue: [...], done: [...], snooze, on}. */
        @JavascriptInterface
        public void aioSchedule(String json) {
            Notifier.setQueue(MainActivity.this, json);
        }

        /** Answers given from notifications since the last call, as {key: 1 | 2}. */
        @JavascriptInterface
        public String aioTakeResults() {
            return Notifier.takeResults(MainActivity.this);
        }

        @JavascriptInterface
        public String aioStatus() {
            try {
                return new JSONObject()
                        .put("sdk", Build.VERSION.SDK_INT)
                        .put("notif", Notifier.notificationsEnabled(MainActivity.this))
                        .put("exact", Notifier.exactAlarms(MainActivity.this)).toString();
            } catch (JSONException e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void aioAskNotifications() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT >= 33
                            && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                        // Android stops showing its dialog after two refusals; from then on only Settings can allow it.
                        android.content.SharedPreferences sp = getSharedPreferences("aio-ui", MODE_PRIVATE);
                        if (sp.getBoolean("askedNotifications", false)
                                && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
                            openAppSettings();
                        } else {
                            sp.edit().putBoolean("askedNotifications", true).apply();
                            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFICATIONS);
                        }
                    } else if (!Notifier.notificationsEnabled(MainActivity.this)) {
                        openAppSettings();
                    }
                }
            });
        }

        @JavascriptInterface
        public void aioOpenSettings() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openAppSettings();
                }
            });
        }

        /** Lets the user choose where to save a text file (the backup). */
        @JavascriptInterface
        public void aioSaveFile(final String name, final String text) {
            aioSaveBackup(name, text, null);
        }

        /**
         * Saves a backup that carries the app's copies of the attached files, so a restore on another phone
         * still has the photos and documents. The page passes the ids it still points at; their bytes are
         * written straight from disk, never through the page. With no ids this is the plain backup.
         */
        @JavascriptInterface
        public void aioSaveBackup(final String name, final String text, final String idsJson) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingSave = text;
                    pendingFiles = idsJson;
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("application/json").putExtra(Intent.EXTRA_TITLE, name);
                    try {
                        startActivityForResult(i, REQ_SAVE_FILE);
                    } catch (ActivityNotFoundException e) {
                        pendingSave = null;
                        pendingFiles = null;
                        callJs("window.onFileSaved && window.onFileSaved(false)");
                    }
                }
            });
        }

        /**
         * Lets the user pick any document (a PDF, say) to attach to a note. The file is not copied: the app keeps
         * lasting read permission on it and remembers where it is, so it opens from wherever it lives on the phone.
         * What was picked goes to window.onDocPicked as {u: uri, n: name, m: type}.
         */
        @JavascriptInterface
        public void aioPickDoc() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                    try {
                        startActivityForResult(i, REQ_PICK_DOC);
                    } catch (ActivityNotFoundException e) {
                        toastJs("Nggak ada aplikasi file di HP ini");
                    }
                }
            });
        }

        /**
         * Opens an attachment in whatever app on the phone handles it. A kept copy is served by A1O's own
         * provider, so it opens whatever happened to the file it came from; one that was only linked is opened
         * where it lives, and can be gone.
         */
        @JavascriptInterface
        public void aioOpenDoc(final String uri, final String mime, final String kept) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    boolean own = kept != null && !kept.isEmpty() && Attachments.file(MainActivity.this, kept) != null;
                    if (!own && (kept != null && !kept.isEmpty())) {
                        toastJs("Salinan file-nya nggak ketemu lagi");
                        return;
                    }
                    try {
                        Uri u = own ? AttachProvider.uriFor(kept) : Uri.parse(uri);
                        Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, Docs.openType(mime))
                                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                    } catch (ActivityNotFoundException e) {
                        toastJs("Nggak ada aplikasi yang bisa buka file ini");
                    } catch (SecurityException e) {
                        toastJs("File-nya nggak bisa dibuka lagi — mungkin udah dipindah atau dihapus");
                    }
                }
            });
        }

        /** Throws away every kept copy the page no longer points at. Given the ids still in use, as JSON. */
        @JavascriptInterface
        public void aioKeepOnly(String idsJson) {
            Attachments.keepOnly(MainActivity.this, idsJson);
        }

        /** How many kept copies there are and how much room they take, for Lainnya > Info & tes. */
        @JavascriptInterface
        public String aioAttachInfo() {
            return Attachments.summary(MainActivity.this);
        }

        /** Lets the user choose a backup file; its text goes to window.onFilePicked. */
        @JavascriptInterface
        public void aioPickFile() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                    try {
                        startActivityForResult(i, REQ_PICK_FILE);
                    } catch (ActivityNotFoundException ignored) {
                    }
                }
            });
        }
    }

    private void openAppSettings() {
        Intent i;
        if (Build.VERSION.SDK_INT >= 26 && !Notifier.notificationsEnabled(this)) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
        }
        try {
            startActivity(i);
        } catch (ActivityNotFoundException ignored) {
        }
    }

    private void saveFile(Uri uri) {
        boolean ok = false;
        try (OutputStream raw = getContentResolver().openOutputStream(uri)) {
            if (raw != null && pendingSave != null) {
                OutputStream out = new BufferedOutputStream(raw, 65536);
                String tail = pendingFiles == null ? null : Backup.tail(pendingSave);
                if (tail == null) {
                    out.write(pendingSave.getBytes(StandardCharsets.UTF_8));
                } else {
                    writeWithFiles(out, tail);
                }
                out.flush();
                ok = true;
            }
        } catch (IOException | RuntimeException ignored) {
        }
        pendingSave = null;
        pendingFiles = null;
        callJs("window.onFileSaved && window.onFileSaved(" + ok + ")");
    }

    /** The backup, with the bytes of every kept copy the page still points at streamed in as base64. */
    private void writeWithFiles(OutputStream out, String tail) throws IOException {
        out.write(Backup.head().getBytes(StandardCharsets.UTF_8));
        boolean first = true;
        JSONArray ids;
        try {
            ids = new JSONArray(pendingFiles);
        } catch (JSONException e) {
            ids = new JSONArray();
        }
        for (int i = 0; i < ids.length(); i++) {
            String id = ids.optString(i, "");
            File f = Attachments.file(this, id);
            if (f == null) continue;
            String[] about = Attachments.about(this, id);
            out.write(Backup.entryHead(first, id, about[0], about[1]).getBytes(StandardCharsets.UTF_8));
            first = false;
            // The base64 stream must not close the backup when this one file ends.
            Base64OutputStream b64 = new Base64OutputStream(new NoClose(out), Base64.NO_WRAP | Base64.NO_CLOSE);
            try (InputStream in = new FileInputStream(f)) {
                byte[] buf = new byte[65536];
                for (int n; (n = in.read(buf)) > 0; ) b64.write(buf, 0, n);
            }
            b64.close();
            out.write(Backup.entryTail().getBytes(StandardCharsets.UTF_8));
        }
        out.write('}');
        out.write(tail.getBytes(StandardCharsets.UTF_8));
    }

    /** Lets a wrapper stream be closed without closing the backup underneath it. */
    private static final class NoClose extends OutputStream {
        private final OutputStream out;

        NoClose(OutputStream out) {
            this.out = out;
        }

        @Override
        public void write(int b) throws IOException {
            out.write(b);
        }

        @Override
        public void write(byte[] b, int off, int len) throws IOException {
            out.write(b, off, len);
        }

        @Override
        public void flush() throws IOException {
            out.flush();
        }

        @Override
        public void close() {
        }
    }

    private void readFile(Uri uri) {
        StringBuilder sb = new StringBuilder();
        boolean whole = false;
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return;
            BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            char[] buf = new char[8192];
            int n;
            while ((n = r.read(buf)) > 0) {
                if (sb.length() + n > Backup.MAX_READ) break;
                sb.append(buf, 0, n);
            }
            whole = n <= 0;
        } catch (IOException e) {
            return;
        }
        // Half a backup would restore a broken state, so it is refused rather than handed over.
        if (!whole) {
            callJs("window.onFilePicked && window.onFilePicked('', 'besar')");
            return;
        }
        String text = sb.toString();
        int kept = takeFiles(text);
        if (kept > 0) text = Backup.withoutFiles(text);
        callJs("window.onFilePicked && window.onFilePicked(" + JSONObject.quote(text) + ", null, " + kept + ")");
    }

    /** Puts the copies a backup carries back into the app's own folder. Returns how many are there afterwards. */
    private int takeFiles(String text) {
        JSONObject files = Backup.filesIn(text);
        if (files == null) return 0;
        int ok = 0;
        for (java.util.Iterator<String> it = files.keys(); it.hasNext(); ) {
            String id = it.next();
            JSONObject f = files.optJSONObject(id);
            if (f == null) continue;
            byte[] bytes;
            try {
                bytes = Base64.decode(f.optString("b", ""), Base64.DEFAULT);
            } catch (IllegalArgumentException e) {
                continue;
            }
            if (Attachments.restore(this, id, bytes, f.optString("n", ""), f.optString("m", ""))) ok++;
        }
        return ok;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        Uri uri = resultCode == RESULT_OK && data != null ? data.getData() : null;
        if (requestCode == REQ_SAVE_FILE) {
            if (uri != null) saveFile(uri);
            else callJs("window.onFileSaved && window.onFileSaved(false)");
        } else if (requestCode == REQ_PICK_FILE && uri != null) {
            readFile(uri);
        } else if (requestCode == REQ_PICK_DOC) {
            if (uri != null) takeDoc(uri);
            else callJs("window.onDocPicked && window.onDocPicked(" + JSONObject.quote(Docs.nothingPicked()) + ")");
        }
    }

    /**
     * Copies a picked document into the app's own folder and tells the page about it. The copy is what makes an
     * attachment last: the file it came from can be moved, renamed or deleted afterwards. Only a file too big for
     * the limit, or one that cannot be read, falls back to pointing at where it lives.
     */
    private void takeDoc(Uri uri) {
        try {
            getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (SecurityException ignored) {
            // Some file apps hand out a one-off permission; only the copy below makes the attachment last.
        }
        String name = null;
        try (Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) name = c.getString(0);
        } catch (Exception ignored) {
            // Some providers answer no query at all; the address still gives something to call the file.
        }
        String mime = null;
        try {
            mime = getContentResolver().getType(uri);
        } catch (Exception ignored) {
        }
        long size = -1;
        try (Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.SIZE}, null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) size = c.getLong(0);
        } catch (Exception ignored) {
        }
        String kept = null;
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            kept = Attachments.keep(this, in, Docs.name(name, uri.toString()), mime, size);
        } catch (Exception ignored) {
            // Unreadable: the page is still told about the file, it just has to open it where it lives.
        }
        boolean thumb = kept != null && Thumbs.make(this, kept, mime);
        String json = Docs.picked(uri.toString(), name, mime, kept, size, thumb);
        callJs("window.onDocPicked && window.onDocPicked(" + JSONObject.quote(json) + ")");
    }

    private void toastJs(String msg) {
        callJs("window.toast && toast(" + JSONObject.quote(msg) + ")");
    }

    private void callJs(final String script) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web != null) web.evaluateJavascript(script, null);
            }
        });
    }

    /** Back closes what is open inside the page first; from the first screen it leaves the app. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.onAndroidBack && window.onAndroidBack()) ? 'handled' : 'exit'",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (!"\"handled\"".equals(value)) finish();
                    }
                });
    }

    @Override
    protected void onDestroy() {
        if (current == this) current = null;
        if (web != null) web.destroy();
        web = null;
        super.onDestroy();
    }
}
