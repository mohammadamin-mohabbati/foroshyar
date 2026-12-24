package ir.mohabbati.froshyar;

import android.Manifest;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * ذخیره‌ی واقعی فایل در پوشه‌ی عمومی Download دستگاه — فروش‌یار
 *
 * اندروید ۱۰ به بعد (API 29+): درج در MediaStore.Downloads با پوشه‌ی
 * Download/{subDir} — بدون هیچ دسترسی و کاملاً استاندارد؛ فایل بلافاصله
 * در همه‌ی اپ‌های مدیریت فایل (Files، گالری و…) قابل مشاهده است.
 *
 * اندروید‌های قدیمی‌تر (API 24 تا 28): مسیر کلاسیک Download/{subDir}
 * با مجوز WRITE_EXTERNAL_STORAGE که در همان لحظه از کاربر پرسیده می‌شود.
 *
 * نام تکراری: در اندروید ۱۰+ خود سیستم نسخه‌ی « (1)» می‌سازد و هیچ فایلی
 * بازنویسی نمی‌شود؛ در نسخه‌های قدیمی‌تر هم در این پلاگین نام یکتا ساخته می‌شود.
 */
@CapacitorPlugin(
    name = "SaveFile",
    permissions = {
        @Permission(
            alias = "legacyStorage",
            strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE }
        )
    }
)
public class SaveFilePlugin extends Plugin {

    private static final String DEFAULT_SUBDIR = "ForoshYar";

    @PluginMethod
    public void saveToDownloads(final PluginCall call) {
        final String data = call.getString("data");
        final String fileName = call.getString("fileName");
        String mime = call.getString("mimeType");
        String sub = call.getString("subDir");

        if (data == null || fileName == null || fileName.isEmpty()) {
            call.reject("MISSING_ARGS");
            return;
        }
        final String mimeType = (mime == null || mime.isEmpty())
            ? "application/octet-stream" : mime;
        final String subDir = (sub == null || sub.isEmpty()) ? DEFAULT_SUBDIR : sub;
        final byte[] bytes = Base64.decode(data, Base64.DEFAULT);

        if (Build.VERSION.SDK_INT >= 29) {
            // اندروید ۱۰+ — بدون هیچ مجوزی
            runSave(call, fileName, mimeType, subDir, bytes);
            return;
        }

        // اندروید‌های قدیمی‌تر — ابتدا مجوز ذخیره‌سازی از کاربر پرسیده می‌شود
        if (hasPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)) {
            runSave(call, fileName, mimeType, subDir, bytes);
        } else {
            requestPermissionForAlias("legacyStorage", call, "legacyStorageCallback");
        }
    }

    @PermissionCallback
    private void legacyStorageCallback(PluginCall call) {
        if (call == null) return;
        String fileName = call.getString("fileName");
        if (hasPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)) {
            String data = call.getString("data");
            String mime = call.getString("mimeType");
            String sub = call.getString("subDir");
            final String mimeType = (mime == null || mime.isEmpty())
                ? "application/octet-stream" : mime;
            final String subDir = (sub == null || sub.isEmpty()) ? DEFAULT_SUBDIR : sub;
            runSave(call, fileName, mimeType, subDir, Base64.decode(data, Base64.DEFAULT));
        } else {
            call.reject("PERMISSION_DENIED");
        }
    }

    /** اجرای ذخیره‌سازی روی نخ پس‌زمینه (نوشتن فایل روی نخ اصلی ممنوع) */
    private void runSave(
        final PluginCall call,
        final String fileName,
        final String mimeType,
        final String subDir,
        final byte[] bytes
    ) {
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    String path;
                    if (Build.VERSION.SDK_INT >= 29) {
                        path = saveViaMediaStore(fileName, mimeType, subDir, bytes);
                    } else {
                        path = saveLegacy(fileName, subDir, bytes);
                    }
                    JSObject ret = new JSObject();
                    ret.put("path", path);
                    call.resolve(ret);
                } catch (Exception e) {
                    call.reject("SAVE_FAILED", e.getMessage());
                }
            }
        });
    }

    /** اندروید ۱۰+ — درج در MediaStore.Downloads با RELATIVE_PATH */
    private String saveViaMediaStore(
        String fileName, String mimeType, String subDir, byte[] bytes
    ) throws Exception {
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
        values.put(
            MediaStore.MediaColumns.RELATIVE_PATH,
            Environment.DIRECTORY_DOWNLOADS + "/" + subDir
        );
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);

        Uri uri = getContext().getContentResolver()
            .insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new Exception("MediaStore insert failed");

        OutputStream os = null;
        try {
            os = getContext().getContentResolver().openOutputStream(uri);
            if (os == null) throw new Exception("output stream is null");
            os.write(bytes);
            os.flush();
        } finally {
            if (os != null) os.close();
        }

        ContentValues done = new ContentValues();
        done.put(MediaStore.MediaColumns.IS_PENDING, 0);
        getContext().getContentResolver().update(uri, done, null, null);

        return Environment.DIRECTORY_DOWNLOADS + "/" + subDir + "/" + fileName;
    }

    /** اندروید ۹ و قدیمی‌تر — مسیر کلاسیک با مجوز WRITE_EXTERNAL_STORAGE */
    private String saveLegacy(String fileName, String subDir, byte[] bytes) throws Exception {
        File dir = new File(
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
            subDir
        );
        if (!dir.exists() && !dir.mkdirs()) throw new Exception("cannot create directory");

        File dest = uniqueFile(dir, fileName);
        FileOutputStream fos = null;
        try {
            fos = new FileOutputStream(dest);
            fos.write(bytes);
            fos.flush();
        } finally {
            if (fos != null) fos.close();
        }
        return Environment.DIRECTORY_DOWNLOADS + "/" + subDir + "/" + dest.getName();
    }

    /** ساخت نام یکتا در نسخه‌های قدیمی — هیچ فایل موجودی بازنویسی نمی‌شود */
    private File uniqueFile(File dir, String fileName) {
        File f = new File(dir, fileName);
        if (!f.exists()) return f;

        String base = fileName;
        String ext = "";
        int dot = fileName.lastIndexOf('.');
        if (dot >= 0) {
            base = fileName.substring(0, dot);
            ext = fileName.substring(dot);
        }
        for (int i = 1; f.exists() && i < 1000; i++) {
            f = new File(dir, base + " (" + i + ")" + ext);
        }
        return f;
    }
}
