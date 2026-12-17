package com.allinone.app;

import org.json.JSONObject;

import java.io.File;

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


    /**
     * The real thing, on real bytes: three files are kept the way the app keeps them, a whole backup is written
     * with Backup.write, and Backup.take puts them into a second, empty folder. The bytes have to come back
     * exactly, names and types included. Only the picker and the WebView are left out.
     */
    private static void roundTrip() throws Exception {
        File root = File.createTempFile("a1o", "");
        root.delete();
        File from = new File(root, "att");
        File to = new File(root, "att2");
        from.mkdirs();
        to.mkdirs();

        java.util.Random rnd = new java.util.Random(7);
        byte[] jpg = new byte[163104], png = new byte[252997], pdf = new byte[9];
        rnd.nextBytes(jpg);
        rnd.nextBytes(png);
        System.arraycopy("%PDF-1.4\n".getBytes("UTF-8"), 0, pdf, 0, 9);
        String[] ids = {"mxqwnbkc3hx", "mxqwnhr08fh7", "zz9"};
        String[] names = {"IMG-20261207-WA0133.jpg", "Screenshot_2026_1217_085238.png", "sur\"at &c.pdf"};
        String[] mimes = {"image/jpeg", "image/png", "application/pdf"};
        byte[][] data = {jpg, png, pdf};
        for (int i = 0; i < 3; i++) is("kept " + names[i], Attachments.restore(from, ids[i], data[i], names[i], mimes[i]), true);

        String state = "{\"app\":\"all-in-one\",\"name\":\"A1O\",\"state\":{\"v\":1,\"nts\":[{\"fl\":[{\"k\":\"mxqwnbkc3hx\"}]}]}}";
        File out = new File(root, "a1o-backup.json");
        int wrote;
        try (java.io.OutputStream os = new java.io.BufferedOutputStream(new java.io.FileOutputStream(out))) {
            wrote = Backup.write(os, state, new org.json.JSONArray(java.util.Arrays.asList(ids)).toString(), from);
        }
        is("three copies written", wrote, 3);

        byte[] raw = java.nio.file.Files.readAllBytes(out.toPath());
        String text = new String(raw, "UTF-8");
        is("the backup is valid JSON", new JSONObject(text).getString("app"), "all-in-one");
        is("the backup is bigger than its files", raw.length > jpg.length + png.length, true);
        is("the note still points at its file", new JSONObject(text).getJSONObject("state")
                .getJSONArray("nts").getJSONObject(0).getJSONArray("fl").getJSONObject(0).getString("k"), "mxqwnbkc3hx");

        is("nothing is there before the restore", to.listFiles().length, 0);
        is("three copies restored", Backup.take(text, to), 3);
        for (int i = 0; i < 3; i++) {
            File f = Attachments.file(to, ids[i]);
            is(names[i] + " is there", f != null, true);
            is(names[i] + " is byte for byte the same",
                    java.util.Arrays.equals(java.nio.file.Files.readAllBytes(f.toPath()), data[i]), true);
            is(names[i] + " keeps its name", Attachments.about(to, ids[i])[0], names[i]);
            is(names[i] + " keeps its type", Attachments.about(to, ids[i])[1], mimes[i]);
        }

        // what the page is handed: the state, with the bytes taken back out
        String forPage = Backup.withoutFiles(text);
        is("the page gets no files", new JSONObject(forPage).has("files"), false);
        is("the page gets its state", new JSONObject(forPage).getJSONObject("state").getInt("v"), 1);
        is("the page's text is small again", forPage.length() < raw.length / 100, true);

        // restoring the same backup twice must not lose a copy
        is("a second restore is harmless", Backup.take(text, to), 3);
        is("still byte for byte the same",
                java.util.Arrays.equals(java.nio.file.Files.readAllBytes(Attachments.file(to, ids[0]).toPath()), jpg), true);

        // a backup with no files at all still writes and reads
        File plain = new File(root, "plain.json");
        try (java.io.OutputStream os = new java.io.FileOutputStream(plain)) {
            is("no ids means no files object", Backup.write(os, state, "[]", from), 0);
        }
        String plainText = new String(java.nio.file.Files.readAllBytes(plain.toPath()), "UTF-8");
        is("an empty files object is left out", Backup.filesIn(plainText), null);
        is("it is still valid JSON", new JSONObject(plainText).getString("name"), "A1O");

        // an id that is not ours is skipped, not written
        File odd = new File(root, "odd.json");
        try (java.io.OutputStream os = new java.io.FileOutputStream(odd)) {
            Backup.write(os, state, "[\"../../etc/passwd\",\"MXQW\",\"mxqwnbkc3hx\"]", from);
        }
        String oddText = new String(java.nio.file.Files.readAllBytes(odd.toPath()), "UTF-8");
        is("only the real id is written", new JSONObject(oddText).getJSONObject("files").length(), 1);
        File esc = new File(root, "escaped");
        is("a backup cannot write outside the folder",
                Backup.take("{\"files\":{\"../escaped\":{\"n\":\"x\",\"m\":\"\",\"b\":\"QQ==\"}}}", to), 0);
        is("nothing escaped", esc.exists(), false);

        // bytes that are not base64 are skipped rather than written as rubbish
        is("broken bytes are skipped",
                Backup.take("{\"files\":{\"newone9\":{\"n\":\"x\",\"m\":\"\",\"b\":\"!!!not base64!!!\"}}}", to), 0);

        deep(root);
        System.out.println("  round trip: " + (jpg.length + png.length + pdf.length) + " bytes of real files through a real backup file");
    }


    /**
     * Copying a picked file into the app's own folder: the same code the picker feeds, given a plain stream
     * instead of a content:// one. Covers the size limits, the name and type kept beside it, and that nothing
     * half-written is left behind when a file turns out to be bigger than it said.
     */
    private static void copying() throws Exception {
        File root = File.createTempFile("a1okeep", "");
        root.delete();
        File dir = new File(root, "att");
        dir.mkdirs();

        byte[] doc = new byte[300000];
        new java.util.Random(3).nextBytes(doc);
        String id = Attachments.keep(dir, new java.io.ByteArrayInputStream(doc), "Rapor Jupiter.pdf", "application/pdf", doc.length);
        is("a picked file is copied", id != null, true);
        is("the copy is byte for byte the same",
                java.util.Arrays.equals(java.nio.file.Files.readAllBytes(Attachments.file(dir, id).toPath()), doc), true);
        is("the name is kept beside it", Attachments.about(dir, id)[0], "Rapor Jupiter.pdf");
        is("the type is kept beside it", Attachments.about(dir, id)[1], "application/pdf");
        is("the id is one of ours", id.matches("[a-z0-9]{1,64}"), true);
        is("one copy counts as one file", Attachments.count(dir), 1);
        is("its name is kept in a file beside it, not counted", dir.listFiles().length, 2);

        // a file that says it is small but is not must not slip past the limit
        byte[] big = new byte[(int) Attachments.MAX_ONE + 1024];
        is("a file over the limit is refused outright",
                Attachments.keep(dir, new java.io.ByteArrayInputStream(big), "besar.bin", "application/octet-stream", big.length), null);
        long before = Attachments.total(dir);
        is("a file that lies about its size is refused while being read",
                Attachments.keep(dir, new java.io.ByteArrayInputStream(big), "bohong.bin", "application/octet-stream", 10), null);
        is("nothing half-written is left behind", Attachments.total(dir), before);

        // and one that is kept can be thrown away again
        Attachments.drop(dir, id);
        is("a dropped copy is gone", Attachments.file(dir, id), null);

        deep(root);
    }

    private static void deep(File f) {
        File[] fs = f.listFiles();
        if (fs != null) for (File x : fs) deep(x);
        f.delete();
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


        roundTrip();
        copying();
        System.out.println("Backup: " + checks + " checks, " + (bad == 0 ? "all fine" : bad + " FAILED"));
        if (bad > 0) System.exit(1);
    }
}
