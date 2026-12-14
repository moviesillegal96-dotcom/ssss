package com.allinone.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/**
 * Hands one kept attachment to whatever app opens it.
 *
 * It is not exported, so no app can go looking through it; the only way in is the one-off permission A1O grants
 * on the address it sends out, for that one file, read only. Written by hand because A1O carries no support
 * library to borrow a FileProvider from.
 */
public class AttachProvider extends ContentProvider {
    /** Stays as it is even when the package is renamed at build time, so both sides always agree. */
    static final String AUTHORITY = "com.allinone.app.files";

    static Uri uriFor(String id) {
        return Uri.parse("content://" + AUTHORITY + "/att/" + id);
    }

    private static String idOf(Uri uri) {
        return uri == null ? null : uri.getLastPathSegment();
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!"r".equals(mode) && !"rt".equals(mode)) throw new FileNotFoundException("read only");
        File f = Attachments.file(getContext(), idOf(uri));
        if (f == null) throw new FileNotFoundException("gone");
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public String getType(Uri uri) {
        String m = Attachments.about(getContext(), idOf(uri))[1];
        return m == null || m.isEmpty() ? "application/octet-stream" : m;
    }

    /** What the opening app asks to show a name and a size in its own title bar. */
    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] args, String sort) {
        String id = idOf(uri);
        File f = Attachments.file(getContext(), id);
        if (f == null) return null;
        String[] cols = projection != null ? projection : new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor c = new MatrixCursor(cols, 1);
        Object[] row = new Object[cols.length];
        for (int i = 0; i < cols.length; i++) {
            if (OpenableColumns.DISPLAY_NAME.equals(cols[i])) row[i] = Attachments.about(getContext(), id)[0];
            else if (OpenableColumns.SIZE.equals(cols[i])) row[i] = f.length();
            else row[i] = null;
        }
        c.addRow(row);
        return c;
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        return null;
    }

    @Override
    public int delete(Uri uri, String selection, String[] args) {
        return 0;
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] args) {
        return 0;
    }
}
