package com.allinone.app;

import org.json.JSONObject;

/** Checks the string and JSON work that puts attached files into a backup and takes them out again. */
public class BackupCheck {
    private static int checks = 0, bad = 0;

    private static void is(String what, Object got, Object want) {
        checks++;
        if (got == null ? want != null : !got.equals(want)) {
            bad++;
            System.out.println("  FAIL " + what + "\n    got  " + got + "\n    want " + want);
        }
    }

    public static void main(String[] args) throws Exception {
        String state = "{\"app\":\"all-in-one\",\"name\":\"A1O\",\"state\":{\"v\":1}}";

        // --- tail: the page's text has to follow the files object, comma and all
        is("tail keeps the rest", Backup.tail(state), ",\"app\":\"all-in-one\",\"name\":\"A1O\",\"state\":{\"v\":1}}");
        is("tail skips leading space", Backup.tail("  " + state), ",\"app\":\"all-in-one\",\"name\":\"A1O\",\"state\":{\"v\":1}}");
        is("tail refuses a non-object", Backup.tail("[1,2]"), null);
        is("tail refuses an empty object", Backup.tail("{}"), null);
        is("tail refuses an empty object with space", Backup.tail("{  }"), null);
        is("tail refuses null", Backup.tail(null), null);
        is("tail refuses empty text", Backup.tail(""), null);

        // --- a whole written backup parses, and holds both the files and the page's own keys
        StringBuilder sb = new StringBuilder(Backup.head());
        sb.append(Backup.entryHead(true, "abc123", "foto lebaran.jpg", "image/jpeg")).append("QUJD").append(Backup.entryTail());
        sb.append(Backup.entryHead(false, "def456", "sur\"at.pdf", "application/pdf")).append("REVG").append(Backup.entryTail());
        sb.append("}").append(Backup.tail(state));
        String whole = sb.toString();
        JSONObject o = new JSONObject(whole);
        is("written backup keeps app", o.getString("app"), "all-in-one");
        is("written backup keeps state", o.getJSONObject("state").getInt("v"), 1);
        is("two files written", o.getJSONObject("files").length(), 2);
        is("name survives", o.getJSONObject("files").getJSONObject("abc123").getString("n"), "foto lebaran.jpg");
        is("type survives", o.getJSONObject("files").getJSONObject("abc123").getString("m"), "image/jpeg");
        is("bytes survive", o.getJSONObject("files").getJSONObject("abc123").getString("b"), "QUJD");
        is("a quote in a name survives", o.getJSONObject("files").getJSONObject("def456").getString("n"), "sur\"at.pdf");

        // --- one file alone, the common case
        String one = Backup.head() + Backup.entryHead(true, "x1", "a.png", "image/png") + "QQ==" + Backup.entryTail() + "}" + Backup.tail(state);
        is("one file parses", new JSONObject(one).getJSONObject("files").length(), 1);

        // --- reading it back
        is("filesIn finds them", Backup.filesIn(whole).length(), 2);
        is("filesIn on a plain backup", Backup.filesIn(state), null);
        is("filesIn on an empty files object", Backup.filesIn("{\"files\":{},\"app\":\"a\"}"), null);
        is("filesIn on broken text", Backup.filesIn("not json"), null);
        JSONObject back = new JSONObject(Backup.withoutFiles(whole));
        is("stripped text has no files", back.has("files"), false);
        is("stripped text keeps app", back.getString("app"), "all-in-one");
        is("stripped text keeps state", back.getJSONObject("state").getInt("v"), 1);
        is("a plain backup is handed over as it is", Backup.withoutFiles(state), state);
        is("broken text is handed over as it is", Backup.withoutFiles("not json"), "not json");

        // --- an id that is not ours must not be able to break out of the attachment folder
        is("ids are quoted", Backup.entryHead(true, "../../etc", "a", "b").startsWith("\"../../etc\":"), true);

        System.out.println("Backup: " + checks + " checks, " + (bad == 0 ? "all fine" : bad + " FAILED"));
        if (bad > 0) System.exit(1);
    }
}
