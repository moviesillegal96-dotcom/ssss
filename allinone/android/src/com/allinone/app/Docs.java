package com.allinone.app;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * The part of attaching a file that is plain logic: what the file is called, what the page is told, and what type
 * it is opened with. It holds no Android class on purpose, so android/check can run it on a desktop JDK — the rest
 * of attaching (the picker, the lasting permission, the view intent) only a real phone can exercise.
 */
final class Docs {
    private Docs() {
    }

    /** The name to show: what the file app gave, else the tail of the address, else a plain word. */
    static String name(String given, String uri) {
        String n = given == null ? "" : given.trim();
        if (!n.isEmpty()) return cut(n);
        String tail = tail(uri);
        return tail.isEmpty() ? "File" : cut(tail);
    }

    /**
     * What is handed to the page once a file is picked: where it came from, what it is called and what type it
     * is, plus the id of A1O's own copy when one could be made, and how big it is.
     */
    static String picked(String uri, String name, String mime, String kept, long size) {
        return picked(uri, name, mime, kept, size, false);
    }

    /** As above, and `t` when there is a little picture of it to show in the note. */
    static String picked(String uri, String name, String mime, String kept, long size, boolean thumb) {
        try {
            JSONObject o = new JSONObject().put("u", uri == null ? "" : uri).put("n", name(name, uri))
                    .put("m", mime == null ? "" : mime);
            if (kept != null && !kept.isEmpty()) o.put("k", kept);
            if (size >= 0) o.put("size", size);
            if (thumb && kept != null && !kept.isEmpty()) o.put("t", 1);
            return o.toString();
        } catch (JSONException e) {
            return "{\"u\":\"\",\"n\":\"File\",\"m\":\"\"}";
        }
    }

    /** The shape used where nothing was copied, kept so the older checks still read. */
    static String picked(String uri, String name, String mime) {
        return picked(uri, name, mime, null, -1);
    }

    /** What is handed to the page when the picker came back empty, so it can say so instead of looking stuck. */
    static String nothingPicked() {
        try {
            return new JSONObject().put("cancel", true).toString();
        } catch (JSONException e) {
            return "{\"cancel\":true}";
        }
    }

    /** The type to open a file with: what Android knows about it, or anything at all. */
    static String openType(String mime) {
        return mime == null || mime.trim().isEmpty() ? "*/*" : mime.trim();
    }

    /** The last part of a content or file address, with its %XX escapes read back. */
    private static String tail(String uri) {
        if (uri == null) return "";
        String s = uri;
        int q = s.indexOf('?');
        if (q >= 0) s = s.substring(0, q);
        int h = s.indexOf('#');
        if (h >= 0) s = s.substring(0, h);
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        int slash = s.lastIndexOf('/');
        if (slash >= 0) s = s.substring(slash + 1);
        s = unescape(s);
        int colon = s.lastIndexOf(':');
        if (colon >= 0 && colon < s.length() - 1) s = s.substring(colon + 1);
        return s.trim();
    }

    private static String unescape(String s) {
        if (s.indexOf('%') < 0) return s;
        StringBuilder out = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '%' && i + 2 < s.length()) {
                int v = hex(s.charAt(i + 1)) * 16 + hex(s.charAt(i + 2));
                if (v >= 32 && v < 127) {
                    out.append((char) v);
                    i += 2;
                    continue;
                }
            }
            out.append(c);
        }
        return out.toString();
    }

    private static int hex(char c) {
        if (c >= '0' && c <= '9') return c - '0';
        if (c >= 'a' && c <= 'f') return c - 'a' + 10;
        if (c >= 'A' && c <= 'F') return c - 'A' + 10;
        return -1;
    }

    /** Keeps a name to one line and a sane length, so a strange one cannot wreck the row it sits in. */
    private static String cut(String s) {
        String one = s.replace('\n', ' ').replace('\r', ' ').replace('\t', ' ').trim();
        return one.length() > 80 ? one.substring(0, 79) + "…" : one;
    }
}
