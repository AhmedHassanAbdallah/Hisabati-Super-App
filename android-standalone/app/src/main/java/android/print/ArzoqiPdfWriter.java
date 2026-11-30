package android.print;

import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;

import java.io.File;

/*
 * أرزقي | Arzoqi — حفظ المستند PDF مباشرة (من غير نافذة الطباعة).
 *
 * بيستخدم نفس الـ PrintDocumentAdapter اللي بتستخدمه «طباعة» بالظبط (WebView.createPrintDocumentAdapter)
 * وبنفس مقاس الورقة والهوامش، فالملف الناتج هو نفس اللي بيطلع من الطباعة / «حفظ كـ PDF» بالحرف.
 *
 * الكلاس ده لازم يكون في الحزمة android.print علشان الـ constructors بتاعة LayoutResultCallback و
 * WriteResultCallback مش ظاهرة برّه الحزمة دي في الـ SDK. لو الجهاز رفض لأي سبب، MainActivity بترجع
 * لنافذة الطباعة العادية (اللي فيها «حفظ كـ PDF»).
 */
public final class ArzoqiPdfWriter {

    public interface Done {
        void onDone(File file, int pages);
        void onFail(String why);
    }

    private ArzoqiPdfWriter() { }

    public static void write(final PrintDocumentAdapter adapter, final PrintAttributes attrs, final File out, final Done done) {
        final CancellationSignal cancel = new CancellationSignal();
        adapter.onStart();
        adapter.onLayout(null, attrs, cancel, new PrintDocumentAdapter.LayoutResultCallback() {
            @Override
            public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                final int pages = info == null ? 0 : info.getPageCount();
                final ParcelFileDescriptor pfd;
                try {
                    File dir = out.getParentFile();
                    if (dir != null && !dir.exists()) dir.mkdirs();
                    pfd = ParcelFileDescriptor.open(out, ParcelFileDescriptor.MODE_CREATE
                            | ParcelFileDescriptor.MODE_TRUNCATE | ParcelFileDescriptor.MODE_READ_WRITE);
                } catch (Exception e) {
                    finish(adapter);
                    done.onFail("open: " + e);
                    return;
                }
                adapter.onWrite(new PageRange[]{PageRange.ALL_PAGES}, pfd, cancel, new PrintDocumentAdapter.WriteResultCallback() {
                    @Override
                    public void onWriteFinished(PageRange[] written) {
                        close(pfd);
                        finish(adapter);
                        done.onDone(out, pages);
                    }

                    @Override
                    public void onWriteFailed(CharSequence error) {
                        close(pfd);
                        finish(adapter);
                        done.onFail("write: " + error);
                    }

                    @Override
                    public void onWriteCancelled() {
                        close(pfd);
                        finish(adapter);
                        done.onFail("write cancelled");
                    }
                });
            }

            @Override
            public void onLayoutFailed(CharSequence error) {
                finish(adapter);
                done.onFail("layout: " + error);
            }

            @Override
            public void onLayoutCancelled() {
                finish(adapter);
                done.onFail("layout cancelled");
            }
        }, null);
    }

    private static void close(ParcelFileDescriptor pfd) {
        try { pfd.close(); } catch (Exception ignored) { }
    }

    private static void finish(PrintDocumentAdapter adapter) {
        try { adapter.onFinish(); } catch (Exception ignored) { }
    }
}
