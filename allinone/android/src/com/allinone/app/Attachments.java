package com.allinone.app;

import android.content.Context;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.Writer;
import java.io.FileWriter;
import java.util.HashSet;
import java.util.Set;

/**
 * The app's own copy of each attached file.
 *
 * Remembering where a file lives is not enough: move it, rename it or clear the app that holds it and the
 * attachment is gone. So the bytes are copied into the app's private folder, and that copy is what a note points
 * at from then on. Each one is two files: the bytes, and a line with the name and type beside them.
 */
final class Attachments {
    /** As much as one file may take. Bigger than this is linked to where it lives instead of copied. */
    static final long MAX_ONE = 25L * 1024 * 1024;
    /** As much as all of them together may take before the app stops copying and says so. */
    static final long MAX_ALL = 300L * 1024 * 1024;

    private Attachments() {
    }

    static File dir(Context c) {
        File d = new File(c.getFilesDir(), "att");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private static boolean safe(String id) {
        if (id == null || id.isEmpty() || id.length() > 64) return false;
        for (int i = 0; i < id.length(); i++) {
            char ch = id.charAt(i);
            if (!(ch >= 'a' && ch <= 'z') && !(ch >= '0' && ch <= '9')) return false;
        }
        return true;
    }

    /** The bytes of one kept file, or null when the id is not one of ours or nothing is there. */
    static File file(Context c, String id) {
        return file(dir(c), id);
    }

    static File file(File dir, String id) {
        if (!safe(id)) return null;
        File f = new File(dir, id);
        return f.isFile() ? f : null;
    }

    /** The name and type kept beside it: [0] name, [1] type. */
    static String[] about(Context c, String id) {
        return about(dir(c), id);
    }

    static String[] about(File dir, String id) {
        String[] out = {"File", ""};
        if (!safe(id)) return out;
        File m = new File(dir, id + ".meta");
        if (!m.isFile()) return out;
        try (BufferedReader r = new BufferedReader(new FileReader(m))) {
            String name = r.readLine(), mime = r.readLine();
            if (name != null && !name.trim().isEmpty()) out[0] = name;
            if (mime != null) out[1] = mime;
        } catch (IOException ignored) {
        }
        return out;
    }

    static long total(Context c) {
        return total(dir(c));
    }

    static long total(File dir) {
        long n = 0;
        File[] fs = dir.listFiles();
        if (fs != null) for (File f : fs) n += f.length();
        return n;
    }

    static int count(Context c) {
        return count(dir(c));
    }

    static int count(File dir) {
        int n = 0;
        File[] fs = dir.listFiles();
        if (fs != null) for (File f : fs) if (!f.getName().endsWith(".meta")) n++;
        return n;
    }

    /**
     * Copies what the stream holds into the app's folder.
     *
     * @return the id of the copy, or null when it is too big, there is no room, or reading failed. Nothing
     * half-written is left behind.
     */
    static String keep(Context c, InputStream in, String name, String mime, long expected) {
        return keep(dir(c), in, name, mime, expected);
    }

    static String keep(File dir, InputStream in, String name, String mime, long expected) {
        if (in == null) return null;
        if (expected > MAX_ONE) return null;
        if (total(dir) + Math.max(0, expected) > MAX_ALL) return null;
        String id = Long.toString(System.currentTimeMillis(), 36) + Long.toString((long) (Math.random() * 1679616), 36);
        id = id.replaceAll("[^a-z0-9]", "");
        File f = new File(dir, id);
        long written = 0;
        try (OutputStream out = new FileOutputStream(f)) {
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) {
                written += n;
                if (written > MAX_ONE) throw new IOException("too big");
                out.write(buf, 0, n);
            }
        } catch (IOException e) {
            f.delete();
            return null;
        }
        try (Writer w = new FileWriter(new File(dir, id + ".meta"))) {
            w.write((name == null ? "File" : name.replace('\n', ' ')) + "\n" + (mime == null ? "" : mime.replace('\n', ' ')) + "\n");
        } catch (IOException e) {
            f.delete();
            return null;
        }
        return id;
    }

    /**
     * Puts a copy back under the id it had, from a backup. Unlike keep() the id is given rather than made, so a
     * note restored from the same backup still points at it. An id that is not ours, or bytes that are too big,
     * are refused; an id already here is left alone, so restoring twice cannot lose a newer copy.
     *
     * @return true when the copy is there afterwards.
     */
    static boolean restore(Context c, String id, byte[] bytes, String name, String mime) {
        return restore(dir(c), id, bytes, name, mime);
    }

    static boolean restore(File dir, String id, byte[] bytes, String name, String mime) {
        if (!safe(id) || bytes == null || bytes.length > MAX_ONE) return false;
        File f = new File(dir, id);
        if (f.isFile() && f.length() > 0) return true;
        if (total(dir) + bytes.length > MAX_ALL) return false;
        try (OutputStream out = new FileOutputStream(f)) {
            out.write(bytes);
        } catch (IOException e) {
            f.delete();
            return false;
        }
        try (Writer w = new FileWriter(new File(dir, id + ".meta"))) {
            w.write((name == null || name.isEmpty() ? "File" : name.replace('\n', ' ')) + "\n"
                    + (mime == null ? "" : mime.replace('\n', ' ')) + "\n");
        } catch (IOException e) {
            f.delete();
            return false;
        }
        return true;
    }

    /** Throws away every kept file the app no longer points at. The page says which ones it still uses. */
    static int keepOnly(Context c, String idsJson) {
        Set<String> live = new HashSet<>();
        try {
            org.json.JSONArray a = new org.json.JSONArray(idsJson);
            for (int i = 0; i < a.length(); i++) live.add(a.optString(i));
        } catch (JSONException e) {
            return -1;                       // a list that cannot be read is no reason to delete anything
        }
        int gone = 0;
        File[] fs = dir(c).listFiles();
        if (fs == null) return 0;
        for (File f : fs) {
            String n = f.getName();
            String id = n.endsWith(".meta") ? n.substring(0, n.length() - 5) : n;
            if (!live.contains(id) && f.delete() && !n.endsWith(".meta")) gone++;
        }
        return gone;
    }

    static void drop(Context c, String id) {
        drop(dir(c), id);
    }

    static void drop(File dir, String id) {
        if (!safe(id)) return;
        new File(dir, id).delete();
        new File(dir, id + ".meta").delete();
    }

    /** What Info & tes shows about the kept files. */
    static String summary(Context c) {
        try {
            return new JSONObject().put("n", count(c)).put("bytes", total(c))
                    .put("maxOne", MAX_ONE).put("maxAll", MAX_ALL).toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    /** Reads a stream whole, for the few places that want the bytes rather than a file. */
    static byte[] all(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[65536];
        for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        return out.toByteArray();
    }
}
