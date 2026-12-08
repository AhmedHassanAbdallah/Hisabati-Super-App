/*
 * أرزقي | Arzoqi — لحسابات المصنعية: تطبيق أندرويد مستقل بالكامل
 * تصميم وتطوير: أحمد حسن عبدالله  |  واتساب: +201015421255
 * © 2026 أحمد حسن عبدالله - جميع الحقوق محفوظة.
 *
 * كل ملفات أرزقي (الواجهة الرئيسية + الأقسام الـ 12) جوه التطبيق وبتشتغل من غير إنترنت.
 * الأقسام نفسها ما اتعدلتش: التطبيق بيقدّم لكل قسم نفس "الجسر" اللي تطبيقه الأصلي كان بيقدّمه
 * (HesabatyApp / HesabatiPlumbingApp / HesabatiHvacApp / HFloorApp / PlasterApp) بنفس الوظائف:
 *   الطباعة وحفظ PDF، حفظ النسخ الاحتياطية في التنزيلات، فتح واتساب وفيسبوك، رقم الإصدار.
 * وبيضيف:
 *   - كل قسم بيتفتح كصفحة كاملة، وفوقه شريط "الرئيسية" للرجوع للصفحة الرئيسية.
 *   - تسجيل الدخول بجوجل وصلاحية درايف بشكل أصلي (HisabatiNative) — جوجل بتمنعه جوه WebView.
 *   - زرار الرجوع: يقفل نافذة القسم الأول، وبعدها يرجع للصفحة السابقة، وبعدها يخرج.
 */
package com.ahmedhassan.hisabati.offline;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentSender;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.print.ArzoqiPdfWriter;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.text.TextUtils;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

public class MainActivity extends Activity {

    private static final String TAG = "Hisabati";
    /** نطاق داخلي لعرض ملفات التطبيق (مش بيتصل بالإنترنت) */
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String BASE = "https://" + APP_HOST + "/";
    private static final String HOME_URL = BASE + "Main-App/index.html";
    /** صفحة التطبيق على جوجل بلاي: التحديثات بتيجي من المتجر بس */
    private static final String STORE_URL = "https://play.google.com/store/apps/details?id=com.ahmedhassan.arzaqi";
    /** ألوان الإطار (2.9.8): نفس خلفية الأقسام الجديدة — فاتح أو ليلي زي الموبايل */
    private static final int BG_LIGHT = Color.parseColor("#f4f7f6"), BG_DARK = Color.parseColor("#0b1213");
    private static final int FG_LIGHT = Color.parseColor("#0e1f1d"), FG_DARK = Color.parseColor("#e8f0ef");
    private static final int LINE_LIGHT = Color.parseColor("#e3eae9"), LINE_DARK = Color.parseColor("#233233");
    private int chromeBg = BG_LIGHT;
    /** شاشة الافتتاح في كل فتحة (2.9.9): الصفحة بتسأل takeSplash() مرة واحدة لكل فتحة */
    private volatile boolean splashPending;
    private long stoppedAt;
    /** رايحين لتطبيق تاني بطلب من المستخدم (ملف، طباعة، مشاركة، واتساب، جوجل): الرجوع ما يعتبرش فتحة جديدة */
    private boolean awayForTask;
    private static final long REOPEN_AFTER_MS = 3 * 60 * 1000L;
    private TextView homeBtn;
    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_STORAGE = 1002;
    private static final int REQ_AUTH = 1003;
    private static final int REQ_PDF_STORAGE = 1004;

    /** فولدرات الأقسام وأسماؤها (لشريط "كل المهن") */
    private static final String[][] SECTIONS = {
            {"Electrical", "الكهرباء"}, {"Plumbing", "السباكة والصحي"}, {"HVAC", "التكييف والتبريد"},
            {"Painting", "النقاشة والدهانات"}, {"Flooring", "الأرضيات والتشطيبات"},
            {"Gypsum", "الجبس والديكورات"}, {"Plastering", "المحارة والواجهات"},
            {"Metalwork", "الحدادة وتصنيع الحديد"}, {"Carpentry", "النجارة والأثاث"},
            {"Masonry", "البناء وأعمال المباني"},
            {"LowCurrent", "التيار الخفيف وأنظمة الدش"},
            {"Aluminium", "الألوميتال وUPVC"},
            {"Marble", "الرخام والجرانيت"},
            {"Automotive", "ميكانيكا السيارات والموتوسيكلات"}
    };
    /** أسماء الجسور زي ما كل قسم بيدوّر عليها في تطبيقه الأصلي */
    private static final String[] SECTION_BRIDGES = {"HesabatyApp", "HesabatiPlumbingApp", "HesabatiHvacApp", "HFloorApp", "PlasterApp"};
    private static final Pattern SAFE_PATH = Pattern.compile("^[A-Za-z0-9/_.-]{1,200}$");

    private WebView webView;
    private LinearLayout sectionBar;
    private TextView sectionTitle;
    private ImageView sectionIcon;
    private ValueCallback<Uri[]> filePathCallback;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Map<String, String> sectionVersions = new HashMap<>();
    private volatile String currentUrl = HOME_URL;
    private boolean clearHistoryOnLoad;
    private String pendingAuthId;
    private String[] pendingSave; // {name, mime, text}
    /** زرار «حفظ PDF»: الصفحة بتطلبه قبل ما تنده نفس دالة الطباعة بتاعة القسم بالظبط */
    private volatile long pdfArmedAt;
    private File pendingPdf; // مستني صلاحية التخزين (أندرويد 9 وأقدم)

    /* ================================================================
       الواجهة
       ================================================================ */
    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        chromeBg = nightOf(getResources().getConfiguration()) == Configuration.UI_MODE_NIGHT_YES ? BG_DARK : BG_LIGHT;

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(chromeBg);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);

        root.addView(buildSectionBar(), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)));

        webView = new WebView(this);
        webView.setBackgroundColor(chromeBg);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(webView, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(root);
        applyChrome(nightOf(getResources().getConfiguration()) == Configuration.UI_MODE_NIGHT_YES);

        // أندرويد 15+ بيرسم التطبيق تحت شريط الحالة: نسيب مسافة قد الأشرطة والكيبورد
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportMultipleWindows(false);
        s.setMediaPlaybackRequiresUserGesture(true);

        SectionBridge bridge = new SectionBridge();
        for (String name : SECTION_BRIDGES) webView.addJavascriptInterface(bridge, name);
        webView.addJavascriptInterface(new NativeBridge(), "HisabatiNative");
        webView.setWebViewClient(new AppClient());
        webView.setWebChromeClient(new AppChromeClient());

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }

        if (savedInstanceState != null) webView.restoreState(savedInstanceState);
        else if (!openFromIntent(getIntent())) { splashPending = true; webView.loadUrl(HOME_URL); }
        lastNight = nightOf(getResources().getConfiguration());
    }

    /* ================================================================
       الوضع الليلي والفاتح = وضع الموبايل
       الثيم (values / values-night) بيخلي الـ WebView يبلّغ الصفحات بوضع الموبايل (prefers-color-scheme)، وكل الصفحات
       في «تلقائي» بتمشي معاه. ولو الموبايل اتغير والتطبيق مفتوح: بنتأكد إن الصفحة شافت التغيير، ولو لأ بنعيد بناء الشاشة
       (الصفحة اللي انت فيها بترجع زي ما هي عن طريق saveState/restoreState، والبيانات محفوظة في التخزين أصلاً).
       ================================================================ */
    private int lastNight = -1;
    private static int nightOf(Configuration c) { return c.uiMode & Configuration.UI_MODE_NIGHT_MASK; }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        int night = nightOf(newConfig);
        if (night != lastNight) applyChrome(night == Configuration.UI_MODE_NIGHT_YES);
        if (lastNight != -1 && night != lastNight && webView != null) {
            final boolean dark = night == Configuration.UI_MODE_NIGHT_YES;
            handler.postDelayed(() -> {
                if (webView == null || isFinishing()) return;
                webView.evaluateJavascript("matchMedia('(prefers-color-scheme: dark)').matches", v -> {
                    boolean page = "true".equals(v);
                    Log.i(TAG, "HISABATI_THEME system=" + (dark ? "dark" : "light") + " page=" + (page ? "dark" : "light") + (page == dark ? " live" : " recreate"));
                    if (page != dark) recreate();
                });
            }, 450);
        }
        lastNight = night;
    }

    /** شريط الحالة والتنقل وشريط «الرئيسية» فوق القسم: بنفس ألوان الصفحة (فاتح/ليلي) */
    @SuppressWarnings("deprecation")
    private void applyChrome(boolean dark) {
        chromeBg = dark ? BG_DARK : BG_LIGHT;
        int fg = dark ? FG_DARK : FG_LIGHT, line = dark ? LINE_DARK : LINE_LIGHT;
        getWindow().setStatusBarColor(chromeBg);
        getWindow().setNavigationBarColor(chromeBg);
        View decor = getWindow().getDecorView();
        int f = decor.getSystemUiVisibility();
        int lightFlags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 26 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
        decor.setSystemUiVisibility(dark ? (f & ~lightFlags) : (f | lightFlags));
        if (sectionBar != null) {
            sectionBar.setBackgroundColor(chromeBg);
            sectionTitle.setTextColor(fg);
            homeBtn.setTextColor(fg);
            GradientDrawable bg = new GradientDrawable();
            bg.setColor(dark ? Color.parseColor("#121b1c") : Color.WHITE);
            bg.setStroke(dp(1), line);
            bg.setCornerRadius(dp(12));
            homeBtn.setBackground(bg);
        }
        if (webView != null) webView.setBackgroundColor(chromeBg);
    }

    private View buildSectionBar() {
        sectionBar = new LinearLayout(this);
        sectionBar.setOrientation(LinearLayout.HORIZONTAL);
        sectionBar.setGravity(Gravity.CENTER_VERTICAL);
        sectionBar.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        sectionBar.setPadding(dp(10), 0, dp(10), 0);
        sectionBar.setBackgroundColor(chromeBg);
        sectionBar.setVisibility(View.GONE);

        TextView home = new TextView(this);
        homeBtn = home;
        home.setText("⌂  الرئيسية");
        home.setTextColor(FG_LIGHT);
        home.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        home.setTypeface(Typeface.DEFAULT_BOLD);
        home.setGravity(Gravity.CENTER);
        home.setPadding(dp(12), 0, dp(12), 0);
        home.setContentDescription("الرجوع للرئيسية");
        home.setOnClickListener(v -> goHome());
        sectionBar.addView(home, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(38)));

        sectionIcon = new ImageView(this);
        LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(dp(26), dp(26));
        ip.setMarginStart(dp(10));
        sectionBar.addView(sectionIcon, ip);

        sectionTitle = new TextView(this);
        sectionTitle.setTextColor(FG_LIGHT);
        sectionTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        sectionTitle.setTypeface(Typeface.DEFAULT_BOLD);
        sectionTitle.setSingleLine(true);
        sectionTitle.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tp.setMarginStart(dp(8));
        sectionBar.addView(sectionTitle, tp);
        return sectionBar;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    /** القسم المفتوح من الرابط (أو null للواجهة الرئيسية) */
    private static String sectionDir(String url) {
        if (url == null || !url.startsWith(BASE + "Trade-Modules/")) return null;
        String rest = url.substring((BASE + "Trade-Modules/").length());
        int slash = rest.indexOf('/');
        return slash > 0 ? rest.substring(0, slash) : null;
    }

    private void updateSectionBar(String url) {
        String dir = sectionDir(url);
        if (dir == null) { sectionBar.setVisibility(View.GONE); return; }
        String name = dir;
        for (String[] sec : SECTIONS) if (sec[0].equals(dir)) name = sec[1];
        sectionTitle.setText(name);
        try (InputStream in = getAssets().open("www/Trade-Modules/" + dir + "/icons/icon-192.png")) {
            Bitmap b = BitmapFactory.decodeStream(in);
            sectionIcon.setImageBitmap(b);
        } catch (IOException e) { sectionIcon.setImageDrawable(null); }
        sectionBar.setVisibility(View.VISIBLE);
    }

    /** "كل المهن": يرجع للواجهة الرئيسية ويمسح سجل الرجوع بتاع القسم */
    private void goHome() {
        clearHistoryOnLoad = true;
        webView.loadUrl(HOME_URL);
    }

    /** للاختبار الآلي على المحاكي: am start ... -e path Trade-Modules/Electrical/ */
    private boolean openFromIntent(Intent intent) {
        if (intent == null) return false;
        String path = intent.getStringExtra("path");
        if (path == null || !SAFE_PATH.matcher(path).matches() || path.contains("..")) return false;
        webView.loadUrl(BASE + path);
        return true;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        openFromIntent(intent);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
        js("window.onAppResume && window.onAppResume()");
    }

    @Override
    protected void onStop() {
        stoppedAt = SystemClock.elapsedRealtime();
        super.onStop();
    }

    /** رجوع للتطبيق بعد ما كان في الخلفية فترة = فتحة جديدة: الصفحة الرئيسية وشاشة الافتتاح */
    @Override
    protected void onRestart() {
        super.onRestart();
        boolean away = awayForTask;
        awayForTask = false;
        if (!away && stoppedAt > 0 && SystemClock.elapsedRealtime() - stoppedAt > REOPEN_AFTER_MS && webView != null) {
            splashPending = true;
            Log.i(TAG, "HISABATI_REOPEN home+splash");
            goHome();
        }
    }

    @Override
    protected void onPause() {
        webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (webView != null) webView.destroy();
        super.onDestroy();
    }

    /* ---------- زرار الرجوع ---------- */
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() { handleBack(); } // أندرويد 12 وأقدم

    private void handleBack() {
        if (webView == null) { finish(); return; }
        // قسم المحارة بيقفل نوافذه بنفسه عن طريق onAndroidBack (زي تطبيقه الأصلي)
        webView.evaluateJavascript("(window.onAndroidBack && window.onAndroidBack()) ? 'handled' : 'no'", value -> {
            if (value != null && value.contains("handled")) return;
            if (webView.canGoBack()) webView.goBack();
            else finish();
        });
    }

    private void js(final String code) {
        if (webView == null) return;
        handler.post(() -> { if (webView != null) webView.evaluateJavascript(code, null); });
    }

    private void toast(final String msg) {
        handler.post(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show());
    }

    /* ================================================================
       عرض الملفات من داخل التطبيق
       ================================================================ */
    private class AppClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            return intercept(request.getUrl());
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return handleLink(request.getUrl());
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            currentUrl = url;
            updateSectionBar(url);
        }

        @Override
        public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
            currentUrl = url;
            updateSectionBar(url);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (clearHistoryOnLoad && url != null && url.startsWith(HOME_URL)) {
                clearHistoryOnLoad = false;
                view.clearHistory();
            }
            Log.i(TAG, "HISABATI_PAGE " + url);
            // تشخيص للاختبار الآلي بس (بيقرا، ما بيغيرش أي حاجة في الصفحة)
            view.evaluateJavascript("(function(){var n=['HesabatyApp','HesabatiPlumbingApp','HesabatiHvacApp','HFloorApp','PlasterApp']"
                    + ".filter(function(k){return window[k]&&typeof window[k].versionName==='function'}).length;"
                    + "return JSON.stringify({title:document.title,bridges:n,body:document.body?document.body.childElementCount:0,dark:matchMedia('(prefers-color-scheme: dark)').matches,splash:!!document.querySelector('.az-splash')})})()",
                    v -> Log.i(TAG, "HISABATI_CHECK " + url + " " + v));
            final boolean sysDark = nightOf(getResources().getConfiguration()) == Configuration.UI_MODE_NIGHT_YES;
            view.evaluateJavascript("matchMedia('(prefers-color-scheme: dark)').matches",
                    v -> Log.i(TAG, "HISABATI_THEME system=" + (sysDark ? "dark" : "light") + " page=" + ("true".equals(v) ? "dark" : "light") + " load"));
            // للاختبار الآلي: طلبات جيت هب ما بتطلعش برّه التطبيق (الرد من جوه: مفيش إصدار أحدث)
            if (url != null && url.contains("/Trade-Modules/Electrical/")) {
                view.evaluateJavascript("fetch('https://api.github.com/repos/x/y/releases/latest',{cache:'no-store'})"
                        + ".then(function(r){return r.json()}).then(function(j){console.log('HISABATI_GH tag='+j.tag_name+' assets='+j.assets.length)})"
                        + ".catch(function(e){console.log('HISABATI_GH error '+e)})", null);
            }
        }
    }

    /** أي رابط خارج التطبيق (واتساب، فيسبوك) يفتح في التطبيق المناسب */
    private boolean handleLink(Uri uri) {
        if (uri == null) return false;
        if (APP_HOST.equals(uri.getHost())) return false;
        openExternalUri(uri);
        return true;
    }

    private static boolean isGithub(String host) {
        if (host == null) return false;
        host = host.toLowerCase(java.util.Locale.ROOT);
        return host.equals("github.com") || host.endsWith(".github.com") || host.endsWith(".github.io")
                || host.endsWith("githubusercontent.com");
    }

    private void openStore() {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            openExternalUri(Uri.parse(STORE_URL));
        }
    }

    private void openExternalUri(Uri uri) {
        awayForTask = true;
        // روابط جيت هب القديمة جوه الأقسام (تحميل APK/الإصدارات) بتفتح صفحة التطبيق على جوجل بلاي
        if (uri != null && isGithub(uri.getHost())) { openStore(); return; }
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, uri);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            toast("لا يوجد تطبيق لفتح هذا الرابط");
        }
    }

    private WebResourceResponse intercept(Uri uri) {
        String host = uri.getHost();
        if (host == null) return null;
        try {
            if (APP_HOST.equals(host)) {
                String path = uri.getPath();
                if (path == null || path.isEmpty() || path.equals("/")) path = "/Main-App/index.html";
                if (path.endsWith("/")) path = path + "index.html";
                // الملفات كلها جوه التطبيق: مفيش داعي لـ Service Worker (وكده كمان مفيش نسخ قديمة متخزنة)
                if (path.endsWith("/service-worker.js")) return notFound();
                return asset("www" + path, mimeFor(path), false);
            }
            // فحص التحديثات القديم في الأقسام: مفيش اتصال بجيت هب، والرد «مفيش إصدار أحدث»
            // (تحديثات التطبيق بتيجي من جوجل بلاي بس)
            if (isGithub(host)) {
                Map<String, String> h = new HashMap<>();
                h.put("Access-Control-Allow-Origin", "*");
                h.put("Cache-Control", "no-store");
                byte[] body = "{\"tag_name\":\"0\",\"assets\":[]}".getBytes(StandardCharsets.UTF_8);
                return new WebResourceResponse("application/json", "utf-8", 200, "OK", h, new ByteArrayInputStream(body));
            }
        } catch (Exception ignored) { }
        return null;
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse asset(String path, String mime, boolean cors) {
        try {
            InputStream in = getAssets().open(path);
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache");
            if (cors) headers.put("Access-Control-Allow-Origin", "*");
            String enc = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") ? "utf-8" : null;
            return new WebResourceResponse(mime, enc, 200, "OK", headers, in);
        } catch (IOException e) {
            return path.startsWith("www/") ? notFound() : null;
        }
    }

    private static String mimeFor(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".ico")) return "image/x-icon";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".ttf")) return "font/ttf";
        if (p.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    /* ================================================================
       اختيار الملفات (اللوجو + استعادة النسخة الاحتياطية) + رسائل الصفحة
       ================================================================ */
    private class AppChromeClient extends WebChromeClient {
        @Override
        public boolean onConsoleMessage(ConsoleMessage m) {
            int level = m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? Log.ERROR : Log.INFO;
            Log.println(level, "HisabatiWeb", m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
            return true;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (filePathCallback != null) filePathCallback.onReceiveValue(null);
            filePathCallback = callback;
            Intent intent;
            try {
                intent = params.createIntent();
            } catch (Exception e) {
                intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
            }
            // ملفات النسخة الاحتياطية بتظهر بأنواع مختلفة على بعض الأجهزة
            String t = intent.getType();
            if (t != null && t.contains("json")) intent.setType("*/*");
            try {
                awayForTask = true;
                startActivityForResult(Intent.createChooser(intent, "اختيار ملف"), REQ_FILE_CHOOSER);
            } catch (ActivityNotFoundException e) {
                filePathCallback = null;
                toast("لا يوجد تطبيق لاختيار الملفات");
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE_CHOOSER) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
                filePathCallback = null;
            }
            return;
        }
        if (requestCode == REQ_AUTH) {
            String id = pendingAuthId;
            pendingAuthId = null;
            if (id == null) return;
            // حتى لو الشاشة رجعت «إلغاء»، جوجل بتحط سبب الخطأ الحقيقي في الـ Intent — نقراه علشان نعرض كوده بدل «اتلغى»
            // شاشة جوجل اتقفلت من غير ما ترجّع أي نتيجة (ده اللي كان بيظهر «كود 8»): غالباً بصمة التطبيق المتثبّت
            // مش متسجّلة في Google Cloud — نرجّع أول جزء من البصمة علشان نعرف النسخة المتثبّتة اتوقّعت بأنهي مفتاح
            if (data == null) {
                Log.w(TAG, "google auth: no result (resultCode " + resultCode + ", sha1 " + appSha1() + ")");
                deliverAuth(id, null, null, "auth-failed-nodata-" + resultCode + "@" + shortSha());
                return;
            }
            try {
                AuthorizationResult r = Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(data);
                if (r.getAccessToken() != null) deliverAuth(id, r.getAccessToken(), TextUtils.join(" ", r.getGrantedScopes()), null);
                else deliverAuth(id, null, null, resultCode == RESULT_OK ? "auth-failed" : "access_denied");
            } catch (ApiException e) {
                deliverAuth(id, null, null, withSha(authError(e)));
            } catch (Exception e) {
                Log.w(TAG, "google auth result unreadable (resultCode " + resultCode + ")", e);
                deliverAuth(id, null, null, resultCode == RESULT_OK ? "auth-failed" : "access_denied");
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    /* ================================================================
       جسر الأقسام — نفس وظائف التطبيقات الأصلية بالظبط
       ================================================================ */
    private class SectionBridge {
        /** رقم إصدار القسم المفتوح (من version.json بتاعه)، علشان القسم ما يفتكرش إن فيه تحديث */
        @JavascriptInterface
        public String versionName() {
            String dir = sectionDir(currentUrl);
            if (dir != null) {
                String v = sectionVersion(dir);
                if (v != null) return v;
            }
            return appVersion();
        }

        @JavascriptInterface
        public int sdk() { return Build.VERSION.SDK_INT; }

        @JavascriptInterface
        public void openExternal(final String url) {
            handler.post(() -> openExternalUri(Uri.parse(url)));
        }

        @JavascriptInterface
        public void print(final String title) {
            handler.post(() -> doPrint(title));
        }

        @JavascriptInterface
        public void saveFile(final String name, final String mime, final String text) {
            handler.post(() -> doSaveFile(name, mime, text));
        }

        /** تحديثات الأقسام بتوصل مع تحديث تطبيق أرزقي نفسه */
        @JavascriptInterface
        public void downloadUpdate(final String url, final String version) {
            handler.post(() -> {
                toast("التحديثات بتوصل مع تحديث تطبيق أرزقي | Arzoqi");
                js("window.onAppUpdateProgress && window.onAppUpdateProgress(0,'failed')");
                openStore();
            });
        }
    }

    private String sectionVersion(String dir) {
        synchronized (sectionVersions) {
            if (sectionVersions.containsKey(dir)) return sectionVersions.get(dir);
            String v = null;
            try (InputStream in = getAssets().open("www/Trade-Modules/" + dir + "/version.json")) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[4096];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                v = new JSONObject(out.toString("UTF-8")).optString("version", null);
            } catch (Exception ignored) { }
            sectionVersions.put(dir, v);
            return v;
        }
    }

    private String appVersion() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            return pi.versionName;
        } catch (Exception e) {
            return "0";
        }
    }

    /* ---------- الطباعة / حفظ PDF ---------- */
    private static final PrintAttributes PAGE = new PrintAttributes.Builder()
            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
            .build();

    private void doPrint(String title) {
        long armed = pdfArmedAt;
        pdfArmedAt = 0;
        if (armed > 0 && SystemClock.uptimeMillis() - armed < 8000) { doSavePdf(title); return; }
        showPrintDialog(title);
    }

    private void showPrintDialog(String title) {
        try {
            PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
            String job = (title == null || title.trim().isEmpty()) ? "أرزقي" : title.trim();
            // هوامش الورقة في الـ PDF بتتلوّن بلون خلفية الـ WebView نفسه (الكحلي) مش بلون الصفحة،
            // فده اللي كان بيعمل الإطار الغامق حوالين الفاتورة. بنخليها بيضا طول ما الطباعة شغالة،
            // وبنرجّعها لما نظام الطباعة يخلص (onFinish).
            webView.setBackgroundColor(Color.WHITE);
            final PrintDocumentAdapter inner = webView.createPrintDocumentAdapter(job);
            PrintDocumentAdapter adapter = new PrintDocumentAdapter() {
                @Override public void onStart() { inner.onStart(); }
                @Override public void onLayout(PrintAttributes o, PrintAttributes n, android.os.CancellationSignal c,
                                               LayoutResultCallback cb, Bundle extras) { inner.onLayout(o, n, c, cb, extras); }
                @Override public void onWrite(android.print.PageRange[] pages, android.os.ParcelFileDescriptor dest,
                                              android.os.CancellationSignal c, WriteResultCallback cb) { inner.onWrite(pages, dest, c, cb); }
                @Override public void onFinish() {
                    inner.onFinish();
                    handler.post(() -> webView.setBackgroundColor(chromeBg));
                }
            };
            awayForTask = true;
            pm.print(job, adapter, PAGE);
        } catch (Exception e) {
            webView.setBackgroundColor(chromeBg);
            toast("تعذر فتح الطباعة على هذا الجهاز");
        }
    }

    /* ---------- «حفظ PDF»: نفس مستند الطباعة بالظبط، بيتحفظ في التنزيلات ويتشارك ---------- */
    private static String pdfName(String title) {
        String t = title == null ? "" : title.replaceAll("[\\\\/:*?\"<>|\\r\\n\\t]+", " ").replaceAll("\\s+", " ").trim();
        if (t.isEmpty()) t = "أرزقي";
        if (t.length() > 80) t = t.substring(0, 80).trim();
        String stamp = new java.text.SimpleDateFormat("yyyy-MM-dd HH.mm", java.util.Locale.US).format(new java.util.Date());
        return t + " " + stamp + ".pdf";
    }

    private void doSavePdf(String title) {
        final String job = (title == null || title.trim().isEmpty()) ? "أرزقي" : title.trim();
        final File dir = PdfShareProvider.dir(this);
        // ملفات المشاركة القديمة (أكتر من يوم) ملهاش لازمة
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 86400000L) f.delete();
        final File out = new File(dir, pdfName(job));
        try {
            webView.setBackgroundColor(Color.WHITE); // زي الطباعة بالظبط: الهوامش بيضا
            PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(job);
            PrintAttributes attrs = new PrintAttributes.Builder()
                    .setMediaSize(PAGE.getMediaSize())
                    .setMinMargins(PAGE.getMinMargins())
                    .setResolution(new PrintAttributes.Resolution("arzoqi", "PDF", 300, 300))
                    .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                    .build();
            ArzoqiPdfWriter.write(adapter, attrs, out, new ArzoqiPdfWriter.Done() {
                @Override public void onDone(File file, int pages) {
                    handler.post(() -> {
                        webView.setBackgroundColor(chromeBg);
                        Log.i(TAG, "HISABATI_PDF ok pages=" + pdfPages(file, pages) + " bytes=" + file.length() + " name=" + file.getName());
                        publishPdf(file);
                    });
                }
                @Override public void onFail(String why) {
                    handler.post(() -> pdfFallback(job, why));
                }
            });
        } catch (Throwable e) {
            pdfFallback(job, String.valueOf(e));
        }
    }

    /** عدد صفحات الملف اللي اتكتب فعلاً (للسجل والاختبار) */
    private static int pdfPages(File f, int reported) {
        try (android.os.ParcelFileDescriptor pfd = android.os.ParcelFileDescriptor.open(f, android.os.ParcelFileDescriptor.MODE_READ_ONLY);
             android.graphics.pdf.PdfRenderer r = new android.graphics.pdf.PdfRenderer(pfd)) {
            return r.getPageCount();
        } catch (Throwable e) {
            return reported;
        }
    }

    /** لو الجهاز ما سمحش بالحفظ المباشر: نافذة الطباعة العادية وفيها «حفظ كـ PDF» */
    private void pdfFallback(String job, String why) {
        Log.w(TAG, "HISABATI_PDF fallback " + why);
        webView.setBackgroundColor(chromeBg);
        toast("اختار «حفظ كـ PDF» من نافذة الطباعة");
        showPrintDialog(job);
    }

    /** بيحط نسخة في التنزيلات ← Arzoqi، وبعدها بيعرض «مشاركة» و«فتح» */
    private void publishPdf(File file) {
        String where = null;
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver cr = getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, file.getName());
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf");
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Arzoqi");
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new IOException("insert failed");
                try (OutputStream o = cr.openOutputStream(uri); InputStream in = new java.io.FileInputStream(file)) {
                    if (o == null) throw new IOException("stream failed");
                    copy(in, o);
                }
                v.clear();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                cr.update(uri, v, null, null);
                where = "التنزيلات ← Arzoqi";
            } else if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED) {
                File d = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Arzoqi");
                if (!d.exists() && !d.mkdirs()) throw new IOException("mkdir failed");
                try (InputStream in = new java.io.FileInputStream(file); OutputStream o = new FileOutputStream(new File(d, file.getName()))) { copy(in, o); }
                where = "التنزيلات ← Arzoqi";
            } else {
                pendingPdf = file;
                requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_PDF_STORAGE);
                return;
            }
        } catch (Exception e) {
            Log.w(TAG, "HISABATI_PDF save " + e);
        }
        Log.i(TAG, "HISABATI_PDF saved=" + (where != null));
        showPdfDone(file, where);
    }

    private static void copy(InputStream in, OutputStream o) throws IOException {
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
    }

    private void showPdfDone(final File file, String where) {
        if (isFinishing()) return;
        String msg = (where != null ? "اتحفظ في: " + where : "الملف جاهز للمشاركة") + "\n\n" + file.getName();
        new AlertDialog.Builder(this)
                .setTitle(where != null ? "✔ اتحفظ ملف PDF" : "ملف PDF جاهز")
                .setMessage(msg)
                .setPositiveButton("مشاركة", (d, w) -> sharePdf(file))
                .setNeutralButton("فتح", (d, w) -> openPdf(file))
                .setNegativeButton("تمام", null)
                .show();
    }

    private void sharePdf(File file) {
        try {
            Uri uri = PdfShareProvider.uriFor(file);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("application/pdf");
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(android.content.ClipData.newRawUri(file.getName(), uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(send, "ابعت الـ PDF عن طريق");
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            awayForTask = true;
            startActivity(chooser);
        } catch (Exception e) {
            toast("⚠ تعذرت المشاركة");
        }
    }

    private void openPdf(File file) {
        awayForTask = true;
        try {
            Intent view = new Intent(Intent.ACTION_VIEW);
            view.setDataAndType(PdfShareProvider.uriFor(file), "application/pdf");
            view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(view);
        } catch (ActivityNotFoundException e) {
            toast("مفيش تطبيق لفتح ملفات PDF — تقدر تبعته بـ «مشاركة»");
        }
    }

    /* ---------- حفظ النسخة الاحتياطية في التنزيلات ---------- */
    private void doSaveFile(String name, String mime, String text) {
        String safeName = name == null ? "arzaqi.json" : name.replaceAll("[\\\\/:*?\"<>|]", "_");
        byte[] bytes = (text == null ? "" : text).getBytes(StandardCharsets.UTF_8);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver cr = getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime == null ? "application/json" : mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Arzoqi");
                Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new IOException("insert failed");
                try (OutputStream out = cr.openOutputStream(uri)) {
                    if (out == null) throw new IOException("stream failed");
                    out.write(bytes);
                }
                toast("✔ تم الحفظ في التنزيلات ← Arzoqi\n" + safeName);
                return;
            }
            if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                pendingSave = new String[]{name, mime, text};
                requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_STORAGE);
                return;
            }
            File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Arzoqi");
            if (!dir.exists() && !dir.mkdirs()) throw new IOException("mkdir failed");
            try (FileOutputStream out = new FileOutputStream(new File(dir, safeName))) { out.write(bytes); }
            toast("✔ تم الحفظ في التنزيلات ← Arzoqi\n" + safeName);
        } catch (Exception e) {
            try {
                File f = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), safeName);
                try (FileOutputStream out = new FileOutputStream(f)) { out.write(bytes); }
                toast("✔ تم الحفظ في:\n" + f.getAbsolutePath());
            } catch (Exception e2) {
                toast("⚠ تعذر حفظ الملف");
            }
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_PDF_STORAGE && pendingPdf != null) {
            File f = pendingPdf;
            pendingPdf = null;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) publishPdf(f);
            else showPdfDone(f, null);
            return;
        }
        if (requestCode == REQ_STORAGE && pendingSave != null) {
            String[] p = pendingSave;
            pendingSave = null;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) doSaveFile(p[0], p[1], p[2]);
            else toast("⚠ لازم توافق على صلاحية التخزين علشان تحفظ النسخة");
        }
    }

    /* ================================================================
       جسر الواجهة الرئيسية: تسجيل الدخول بجوجل وصلاحية درايف
       ================================================================ */
    private class NativeBridge {
        @JavascriptInterface
        public boolean isNative() { return true; }

        /** بصمة SHA-1 الكاملة لتوقيع النسخة المتثبّتة — بتتعرض في الإعدادات ولما تسجيل الدخول بجوجل يفشل */
        @JavascriptInterface
        public String appSigningSha1() { return appSha1(); }

        /** نسخ نص للحافظة (زرار «نسخ البصمة») — من غير أي إذن */
        @JavascriptInterface
        public void copyText(final String text) {
            handler.post(() -> {
                try {
                    android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(android.content.ClipData.newPlainText("SHA-1", text == null ? "" : text));
                } catch (Exception e) {
                    Log.w(TAG, "copy failed", e);
                }
            });
        }

        @JavascriptInterface
        public String appVersion() { return MainActivity.this.appVersion(); }

        /** زرار «حفظ PDF»: الطباعة الجاية (خلال ثواني) تتحفظ PDF مباشرة بدل نافذة الطباعة */
        @JavascriptInterface
        public void armPdf() { pdfArmedAt = SystemClock.uptimeMillis(); }

        @JavascriptInterface
        public boolean canSavePdf() { return true; }

        /** شاشة الافتتاح: true مرة واحدة لكل فتحة للتطبيق */
        @JavascriptInterface
        public boolean takeSplash() { boolean v = splashPending; splashPending = false; return v; }

        /** بيرجّع التوكن للصفحة عن طريق window.__hisabatiAuthResult(id, token, scopes, error) */
        @JavascriptInterface
        public void googleAuthorize(final String id, final String scopes, final boolean interactive) {
            handler.post(() -> authorize(id, scopes, interactive));
        }
    }

    private void authorize(String id, String scopes, boolean interactive) {
        awayForTask = true;
        List<Scope> list = new ArrayList<>();
        // AuthorizationClient بيطلب صلاحيات OAuth بس: «openid» مش صلاحية وصول (وطلبها بيرجّع خطأ داخلي 8 على بعض الأجهزة)،
        // و«email»/«profile» بتتطلب باسمها الكامل — نفس الصلاحيات المسجّلة في Data access بالظبط.
        for (String sc : (scopes == null ? "" : scopes).split(" ")) {
            if (sc.isEmpty() || sc.equals("openid")) continue;
            if (sc.equals("email")) sc = "https://www.googleapis.com/auth/userinfo.email";
            else if (sc.equals("profile")) sc = "https://www.googleapis.com/auth/userinfo.profile";
            list.add(new Scope(sc));
        }
        AuthorizationRequest req = AuthorizationRequest.builder().setRequestedScopes(list).build();
        Identity.getAuthorizationClient(this).authorize(req)
                .addOnSuccessListener(r -> {
                    if (r.hasResolution()) {
                        if (!interactive || r.getPendingIntent() == null) { deliverAuth(id, null, null, "consent-required"); return; }
                        try {
                            pendingAuthId = id;
                            IntentSender sender = r.getPendingIntent().getIntentSender();
                            startIntentSenderForResult(sender, REQ_AUTH, null, 0, 0, 0);
                        } catch (IntentSender.SendIntentException e) {
                            pendingAuthId = null;
                            deliverAuth(id, null, null, "popup_failed_to_open");
                        }
                    } else {
                        deliverAuth(id, r.getAccessToken(), TextUtils.join(" ", r.getGrantedScopes()), null);
                    }
                })
                .addOnFailureListener(e -> deliverAuth(id, null, null, withSha(authError(e))));
    }

    private static String authError(Exception e) {
        if (e instanceof ApiException) {
            int c = ((ApiException) e).getStatusCode();
            Log.w(TAG, "google auth status " + c + " " + e.getMessage());
            if (c == CommonStatusCodes.NETWORK_ERROR) return "offline";
            if (c == CommonStatusCodes.DEVELOPER_ERROR) return "android-not-configured";
            if (c == CommonStatusCodes.CANCELED) return "access_denied";
            return "auth-failed-" + c;
        }
        Log.w(TAG, "google auth failed", e);
        return "auth-failed";
    }

    /** بصمة SHA-1 لشهادة توقيع النسخة المتثبّتة (للتشخيص بس — نفس البصمة اللي بتتسجّل في Google Cloud) */
    private String appSha1() {
        try {
            android.content.pm.Signature[] sigs;
            if (Build.VERSION.SDK_INT >= 28) {
                PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
                sigs = pi.signingInfo.getApkContentsSigners();
            } else {
                PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_SIGNATURES);
                sigs = pi.signatures;
            }
            byte[] d = java.security.MessageDigest.getInstance("SHA-1").digest(sigs[0].toByteArray());
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < d.length; i++) { if (i > 0) sb.append(':'); sb.append(String.format(java.util.Locale.US, "%02X", d[i])); }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }
    private String shortSha() { String s = appSha1(); return s.length() >= 8 ? s.substring(0, 8) : "?"; }
    private String withSha(String err) { return err != null && err.startsWith("auth-failed") ? err + "@" + shortSha() : err; }

    private void deliverAuth(String id, String token, String scopes, String error) {
        js("window.__hisabatiAuthResult && window.__hisabatiAuthResult(" + q(id) + "," + q(token) + "," + q(scopes) + "," + q(error) + ")");
    }

    private static String q(String s) { return s == null ? "null" : JSONObject.quote(s); }
}
