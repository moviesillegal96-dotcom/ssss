package com.allinone.app;

import org.json.JSONException;
import org.json.JSONObject;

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
}
