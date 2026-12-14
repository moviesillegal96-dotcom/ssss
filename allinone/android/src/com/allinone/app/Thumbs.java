package com.allinone.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/**
 * A small picture of an attachment, so a note can show what the file is without opening it.
 *
 * A picture is scaled down; a PDF has its first page drawn by Android's own reader. Anything else gets none, and
 * the note simply shows the file's name. A thumbnail is never worth failing an attachment over: everything here
 * returns false rather than throwing, and the copy itself is already safe by then.
 */
final class Thumbs {
    private static final int SIDE = 480;
    private static final int QUALITY = 72;

    private Thumbs() {
    }

    static File file(Context c, String id) {
        File f = Attachments.file(c, id);
        return f == null ? null : new File(Attachments.dir(c), id + ".thumb");
    }

    static boolean has(Context c, String id) {
        File t = file(c, id);
        return t != null && t.isFile() && t.length() > 0;
    }

    /** Draws one for a kept file. Returns whether there is now a picture to show. */
    static boolean make(Context c, String id, String mime) {
        File src = Attachments.file(c, id);
        if (src == null) return false;
        String m = mime == null ? "" : mime.toLowerCase();
        Bitmap bmp = null;
        try {
            if (m.startsWith("image/")) bmp = fromImage(src);
            else if (m.contains("pdf")) bmp = fromPdf(src);
        } catch (Throwable ignored) {
            bmp = null;                       // a thumbnail is a nicety; the attachment itself is already kept
        }
        if (bmp == null) return false;
        File out = new File(Attachments.dir(c), id + ".thumb");
        try (OutputStream os = new FileOutputStream(out)) {
            bmp.compress(Bitmap.CompressFormat.JPEG, QUALITY, os);
        } catch (IOException e) {
            out.delete();
            return false;
        } finally {
            bmp.recycle();
        }
        return out.length() > 0;
    }

    /** Reads the picture at roughly the size wanted, so a huge photo never has to fit in memory whole. */
    private static Bitmap fromImage(File f) {
        BitmapFactory.Options probe = new BitmapFactory.Options();
        probe.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(f.getPath(), probe);
        int big = Math.max(probe.outWidth, probe.outHeight);
        if (big <= 0) return null;
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inSampleSize = Math.max(1, Integer.highestOneBit(big / SIDE));
        Bitmap raw = BitmapFactory.decodeFile(f.getPath(), o);
        if (raw == null) return null;
        return scale(raw);
    }

    /** The first page, the way Android's own PDF reader draws it. */
    private static Bitmap fromPdf(File f) throws IOException {
        ParcelFileDescriptor fd = ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
        PdfRenderer r = null;
        PdfRenderer.Page page = null;
        try {
            r = new PdfRenderer(fd);
            if (r.getPageCount() < 1) return null;
            page = r.openPage(0);
            int w = page.getWidth(), h = page.getHeight();
            if (w <= 0 || h <= 0) return null;
            double k = (double) SIDE / Math.max(w, h);
            int tw = Math.max(1, (int) Math.round(w * k)), th = Math.max(1, (int) Math.round(h * k));
            Bitmap bmp = Bitmap.createBitmap(tw, th, Bitmap.Config.ARGB_8888);
            new Canvas(bmp).drawColor(Color.WHITE);           // a page is drawn on white, not on nothing
            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
            return bmp;
        } finally {
            if (page != null) page.close();
            if (r != null) r.close();
            fd.close();
        }
    }

    private static Bitmap scale(Bitmap raw) {
        int big = Math.max(raw.getWidth(), raw.getHeight());
        if (big <= SIDE) return raw;
        double k = (double) SIDE / big;
        Bitmap out = Bitmap.createScaledBitmap(raw, Math.max(1, (int) (raw.getWidth() * k)), Math.max(1, (int) (raw.getHeight() * k)), true);
        if (out != raw) raw.recycle();
        return out;
    }
}
