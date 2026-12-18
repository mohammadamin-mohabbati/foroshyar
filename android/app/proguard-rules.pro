# ProGuard/R8 — فروش‌یار
# منطق برنامه (JS/Next.js) داخل WebView است و توسط Next.js مبهم‌سازی شده؛
# R8 فقط لایه نیتیو (پل Capacitor + androidx) را بهینه و مبهم می‌کند.

# کلاس‌های اپ — نگه‌داشتن کامل (نقطه ورود BridgeActivity)
-keep class ir.mohabbati.froshyar.** { *; }

# پل Capacitor — ثبت پلاگین‌ها و اتصال JS با رفلکسشن انجام می‌شود
-keep class com.getcapacitor.** { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod *;
}

# پلاگین‌های کوردوا (لایه سازگاری)
-keep class org.apache.cordova.** { *; }
-dontwarn org.apache.cordova.**

# هشدارهای مرجع‌های اختیاری
-dontwarn com.google.android.play.core.**
-dontwarn android.support.**

# حفظ اطلاعات خطا برای گزارش کرش خواناتر
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
