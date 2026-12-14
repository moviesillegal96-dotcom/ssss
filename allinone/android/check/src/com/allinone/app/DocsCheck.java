package com.allinone.app;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Runs the real Docs code: what an attached file ends up called, and what the page is told about it. */
public class DocsCheck {
    static int checks = 0;
    static final List<String> failures = new ArrayList<>();

    static void eq(String what, Object expected, Object actual) {
        checks++;
        if (expected == null ? actual != null : !expected.equals(actual)) {
            failures.add(what + " — expected <" + expected + "> but was <" + actual + ">");
        }
    }

    static void ok(String what, boolean cond) {
        eq(what, true, cond);
    }

    public static void main(String[] args) {
        // The name the file app gives is the one to use.
        eq("name from the file app", "Kisi kisi kimia.pdf",
                Docs.name("Kisi kisi kimia.pdf", "content://com.android.providers.downloads.documents/document/42"));
        eq("spaces around it are trimmed", "Soal.pdf", Docs.name("  Soal.pdf  ", "content://x/1"));

        // Without one, the tail of the address stands in.
        eq("tail of a file address", "remed.pdf", Docs.name(null, "file:///storage/emulated/0/Download/remed.pdf"));
        eq("escapes in the tail are read back", "Bab 3.pdf", Docs.name("", "content://media/document/Bab%203.pdf"));
        eq("a provider's id is cut back to the last part", "1000000042",
                Docs.name(null, "content://com.android.providers.downloads.documents/document/msf%3A1000000042"));
        eq("a query is not part of the name", "nota.pdf", Docs.name(null, "content://x/nota.pdf?take=1"));
        eq("a trailing slash is not a name", "folder", Docs.name(null, "content://x/folder/"));
        eq("nothing at all still gives a name", "File", Docs.name(null, null));
        eq("an empty address still gives a name", "File", Docs.name("", ""));

        // A name cannot wreck the row it sits in.
        ok("a very long name is cut", Docs.name(new String(new char[400]).replace('\0', 'a'), "x").length() <= 80);
        ok("a name stays on one line", !Docs.name("dua\nbaris.pdf", "x").contains("\n"));

        // What the page is told.
        JSONObject o = new JSONObject(Docs.picked("content://x/7", "Buku.pdf", "application/pdf"));
        eq("address reaches the page", "content://x/7", o.getString("u"));
        eq("name reaches the page", "Buku.pdf", o.getString("n"));
        eq("type reaches the page", "application/pdf", o.getString("m"));
        eq("no type is an empty type, not a missing one", "", new JSONObject(Docs.picked("content://x/7", "a.pdf", null)).getString("m"));

        // A name with quotes and newlines has to survive the trip into a page.
        JSONObject odd = new JSONObject(Docs.picked("content://x/8", "he said \"hi\"\nagain.pdf", "application/pdf"));
        eq("quotes survive", "he said \"hi\" again.pdf", odd.getString("n"));
        ok("the call itself stays valid", JSONObject.quote(Docs.picked("content://x/8", "a\"b", "")).length() > 0);

        // A copy A1O keeps for itself is named in the answer, with the size; without one, neither shows.
        JSONObject k = new JSONObject(Docs.picked("content://x/9", "Bab 1.pdf", "application/pdf", "a1b2c3", 2048));
        eq("the kept copy is named", "a1b2c3", k.getString("k"));
        eq("the size comes along", 2048, k.getInt("size"));
        ok("no copy means no k", !new JSONObject(Docs.picked("content://x/9", "a.pdf", "", null, -1)).has("k"));
        ok("an unknown size is left out", !new JSONObject(Docs.picked("content://x/9", "a.pdf", "", null, -1)).has("size"));
        ok("a copy of nothing is still left out", !new JSONObject(Docs.picked("content://x/9", "a.pdf", "", "", 5)).has("k"));

        // A picture of the file is named only where there is both a copy and a picture of it.
        ok("a picture is flagged", new JSONObject(Docs.picked("content://x/9", "a.pdf", "application/pdf", "ab12", 10, true)).optInt("t") == 1);
        ok("no picture, no flag", !new JSONObject(Docs.picked("content://x/9", "a.pdf", "application/pdf", "ab12", 10, false)).has("t"));
        ok("a picture without a copy is not claimed", !new JSONObject(Docs.picked("content://x/9", "a.pdf", "application/pdf", null, 10, true)).has("t"));

        // A picker that came back empty says so, so the page does not sit waiting.
        ok("an empty pick is reported", new JSONObject(Docs.nothingPicked()).optBoolean("cancel"));

        // Opening.
        eq("a known type is used as it is", "application/pdf", Docs.openType("application/pdf"));
        eq("no type means anything", "*/*", Docs.openType(null));
        eq("an empty type means anything", "*/*", Docs.openType("   "));

        System.out.println(failures.isEmpty()
                ? "Docs: " + checks + " checks, all fine"
                : "Docs: " + failures.size() + " of " + checks + " failed");
        for (String f : failures) System.out.println("  - " + f);
        if (!failures.isEmpty()) System.exit(1);
    }
}
