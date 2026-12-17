package com.allinone.app;

import android.util.Base64;
import android.util.Base64OutputStream;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;

/**
 * Putting the kept copies of attached files inside a backup file.
 *
 * The page hands over the backup as finished JSON text. Rather than build a second, much larger string in the
 * page -- the bytes of every attachment would have to pass through JavaScript -- the file is written here: the
 * opening brace, a "files" object whose bytes are streamed straight from disk as base64, and then the page's own
 * text from its second character on. Reading one back takes the "files" object out again and hands the page the
 * rest, so the page only ever sees the state it wrote.
 *
 * Everything in here is plain string and JSON work, so it can be checked without a phone.
 */
final class Backup {
    /** Backup text bigger than this is refused rather than read in part, which would restore a broken state. */
    static final int MAX_READ = 80 * 1024 * 1024;

    private Backup() {
    }

    /** The start of a backup that carries files. */
    static String head() {
        return "{\"files\":{";
    }

    /** What goes before one file's bytes: its id, name and type, then the opening quote of the base64. */
    static String entryHead(boolean first, String id, String name, String mime) {
        return (first ? "" : ",") + JSONObject.quote(id) + ":{"
                + "\"n\":" + JSONObject.quote(name == null ? "" : name) + ","
                + "\"m\":" + JSONObject.quote(mime == null ? "" : mime) + ","
                + "\"b\":\"";
    }

    /** What closes one file's entry, after its base64. */
    static String entryTail() {
        return "\"}";
    }

    /**
     * The page's own backup text from its second character on, so it can follow the "files" object.
     * Null when the text is not an object, in which case it has to be written out on its own.
     */
    static String tail(String stateText) {
        if (stateText == null) return null;
        int i = 0;
        while (i < stateText.length() && Character.isWhitespace(stateText.charAt(i))) i++;
        if (i >= stateText.length() || stateText.charAt(i) != '{') return null;
        String rest = stateText.substring(i + 1);
        // An empty object would leave "{"files":{…},}" behind, which is not valid JSON.
        int j = 0;
        while (j < rest.length() && Character.isWhitespace(rest.charAt(j))) j++;
        if (j >= rest.length() || rest.charAt(j) == '}') return null;
        return "," + rest;
    }

    /** The files an backup carries, or null when it has none. */
    static JSONObject filesIn(String text) {
        try {
            JSONObject o = new JSONObject(text);
            JSONObject f = o.optJSONObject("files");
            return f != null && f.length() > 0 ? f : null;
        } catch (JSONException e) {
            return null;
        }
    }

    /** The same backup without its files, which is what the page is given. Unchanged text when it carries none. */
    static String withoutFiles(String text) {
        try {
            JSONObject o = new JSONObject(text);
            if (!o.has("files")) return text;
            o.remove("files");
            return o.toString();
        } catch (JSONException e) {
            return text;
        }
    }

    /**
     * Writes the whole backup: the files the page still points at, then the page's own text. The bytes of each
     * copy go straight from disk through base64 into the file, so nothing the size of an attachment is ever held
     * in memory. Returns how many copies went in.
     */
    static int write(OutputStream out, String stateText, String idsJson, File attDir) throws IOException {
        String tail = tail(stateText);
        if (tail == null || attDir == null) {
            out.write(stateText.getBytes(StandardCharsets.UTF_8));
            return 0;
        }
        out.write(head().getBytes(StandardCharsets.UTF_8));
        JSONArray ids;
        try {
            ids = new JSONArray(idsJson == null ? "[]" : idsJson);
        } catch (JSONException e) {
            ids = new JSONArray();
        }
        int n = 0;
        for (int i = 0; i < ids.length(); i++) {
            String id = ids.optString(i, "");
            File f = Attachments.file(attDir, id);
            if (f == null) continue;
            String[] about = Attachments.about(attDir, id);
            out.write(entryHead(n == 0, id, about[0], about[1]).getBytes(StandardCharsets.UTF_8));
            // The base64 stream must not close the backup when this one file ends.
            Base64OutputStream b64 = new Base64OutputStream(new NoClose(out), Base64.NO_WRAP | Base64.NO_CLOSE);
            try (InputStream in = new FileInputStream(f)) {
                byte[] buf = new byte[65536];
                for (int k; (k = in.read(buf)) > 0; ) b64.write(buf, 0, k);
            }
            b64.close();
            out.write(entryTail().getBytes(StandardCharsets.UTF_8));
            n++;
        }
        out.write('}');
        out.write(tail.getBytes(StandardCharsets.UTF_8));
        return n;
    }

    /** Puts the copies a backup carries back where the app keeps them. Returns how many are there afterwards. */
    static int take(String text, File attDir) {
        JSONObject files = filesIn(text);
        if (files == null || attDir == null) return 0;
        int ok = 0;
        for (Iterator<String> it = files.keys(); it.hasNext(); ) {
            String id = it.next();
            JSONObject f = files.optJSONObject(id);
            if (f == null) continue;
            byte[] bytes;
            try {
                bytes = Base64.decode(f.optString("b", ""), Base64.DEFAULT);
            } catch (IllegalArgumentException e) {
                continue;
            }
            if (Attachments.restore(attDir, id, bytes, f.optString("n", ""), f.optString("m", ""))) ok++;
        }
        return ok;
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
}
