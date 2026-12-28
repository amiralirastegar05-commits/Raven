package com.raven.skyline;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.Locale;

@SuppressWarnings("deprecation")
public final class GameActivity extends Activity {
    // Only an origin for the existing localStorage save. Never navigated or fetched.
    private static final String SAVE_ORIGIN = "https://appassets.androidplatform.net/index.html";
    private static final int PICK_IMAGE = 14;
    // Myket "rate & review" intent — the page is only opened after the player agrees in the game UI.
    private static final String MYKET_PACKAGE = "com.webapp.raven";
    private static final String MYKET_COMMENT = "myket://comment?id=" + MYKET_PACKAGE;
    private static final String MYKET_WEB = "https://myket.ir/app/" + MYKET_PACKAGE;
    private WebView game;
    private boolean wantsJson;
    private String progressToWrite;
    public final class LocalFiles {
        @android.webkit.JavascriptInterface
        public void exportProgress(final String data) {
            if (data == null || data.length() > 4000000 || !data.startsWith("{\"format\":\"RAVEN-XL\"")) return;
            runOnUiThread(new Runnable() { public void run() {
                if (progressToWrite != null) return;
                progressToWrite = data;
                Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                save.setType("application/json");
                save.addCategory(Intent.CATEGORY_OPENABLE);
                save.putExtra(Intent.EXTRA_TITLE, "Raven-progress.json");
                save.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
                try { startActivityForResult(save, 3729); }
                catch(ActivityNotFoundException ex) { progressToWrite = null; }
            }});
        }

        /** The rating page. The web layer only calls this after the player taps "open Myket". */
        @android.webkit.JavascriptInterface
        public void rate() {
            runOnUiThread(new Runnable() { public void run() { openMyketComment(); } });
        }
    }

    /** Hands the myket://comment intent to the store; falls back to the web page when Myket is missing. */
    private void openMyketComment() {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(MYKET_COMMENT)));
        } catch (ActivityNotFoundException noStore) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(MYKET_WEB)));
            } catch (ActivityNotFoundException noBrowser) {
                Toast.makeText(this, "Myket is not installed", Toast.LENGTH_LONG).show();
            }
        }
    }
    private ValueCallback<Uri[]> imageCallback;
    private long lastBack;
    private Toast tip;

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
                return;
            }
        }
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain","utf-8",404,"Not Found",
            Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(7,18,31));
        game.setHorizontalScrollBarEnabled(false);
        game.setVerticalScrollBarEnabled(false);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        game.setLongClickable(false);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setSupportZoom(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(false);
        settings.setTextZoom(100);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setDefaultTextEncodingName("UTF-8");
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setBlockNetworkLoads(true);

        game.addJavascriptInterface(new LocalFiles(), "RavenLocal");
        game.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                String scheme=request.getUrl().getScheme();
                if ("data".equals(scheme)||"blob".equals(scheme)) return null;
                return missing();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                return handleUrl(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return handleUrl(Uri.parse(url));
            }
        });
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (imageCallback != null) imageCallback.onReceiveValue(null);
                imageCallback = cb;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                wantsJson = java.util.Arrays.toString(params.getAcceptTypes()).contains("json");
                i.setType(wantsJson ? "*/*" : "image/*");
                i.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try { startActivityForResult(i, PICK_IMAGE); }
                catch (ActivityNotFoundException ex) { cb.onReceiveValue(null); imageCallback = null; }
                return true;
            }
        });
        setContentView(game);
        immersive();
        try (InputStreamReader reader = new InputStreamReader(getAssets().open("index.html"), StandardCharsets.UTF_8)) {
            StringBuilder doc = new StringBuilder(3600000);
            char[] chunk = new char[16384];
            int n;
            while ((n = reader.read(chunk)) != -1) doc.append(chunk, 0, n);
            game.loadDataWithBaseURL(SAVE_ORIGIN, doc.toString(), "text/html", "UTF-8", null);
        } catch (IOException e) {
            Toast.makeText(this, "Local game file unavailable", Toast.LENGTH_LONG).show();
            finish();
        }
    }

    /** myket://comment?id=… leaves the WebView; the packaged page never navigates anywhere else. */
    private boolean handleUrl(Uri url) {
        if (url != null && "myket".equalsIgnoreCase(url.getScheme())) {
            String host = url.getHost();
            if (host == null || "comment".equalsIgnoreCase(host)) openMyketComment();
            return true;
        }
        return true;
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent result) {
        super.onActivityResult(requestCode,resultCode,result);
        if (requestCode == 3729) {
            final String text = progressToWrite;
            progressToWrite = null;
            Uri dest = resultCode == RESULT_OK && result != null ? result.getData() : null;
            if (text != null && dest != null && "content".equals(dest.getScheme())) {
                try (java.io.OutputStream out = getContentResolver().openOutputStream(dest, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(text.getBytes(StandardCharsets.UTF_8));
                    Toast.makeText(this, "Raven • Saved", Toast.LENGTH_SHORT).show();
                } catch (Exception err) {
                    Toast.makeText(this, "Save failed", Toast.LENGTH_SHORT).show();
                }
            }
            return;
        }
        if (requestCode != PICK_IMAGE || imageCallback == null) return;
        ValueCallback<Uri[]> callback = imageCallback;
        imageCallback = null;
        Uri uri = resultCode == RESULT_OK && result != null ? result.getData() : null;
        Uri[] images = null;
        if (uri != null && "content".equals(uri.getScheme())) {
            try {
                String type = getContentResolver().getType(uri);
                if (wantsJson || (type != null && type.startsWith("image/"))) images = new Uri[]{uri};
            } catch (SecurityException ignored) {}
        }
        callback.onReceiveValue(images);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }
    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
        immersive();
    }
    @Override protected void onPause() {
        if (game != null) game.onPause();
        super.onPause();
    }
    @Override public void onBackPressed() {
        if (game == null) { super.onBackPressed(); return; }
        game.evaluateJavascript(
          "(function(){const q=s=>document.querySelector(s);"+
          "const b=q('.s-layout button[aria-label=cancel]')||q('.s-layout button[aria-label=toolbar]')||q('.s-hq header button')||q('.rv-splash')||q('.rv-picker .rv-back')||q('.rv-head .rv-back');"+
          "if(b){b.click();return 1;}"+
          "if(q('.nf-game')){const a=q('.nf-briefing footer button:last-child')||q('.nf-pause .anim-pop>div:last-child button:first-child')||q('.nf-game button[aria-label=pause]');if(a)a.click();return 1;}"+
          "return 0;})()", new ValueCallback<String>() {
          @Override public void onReceiveValue(String result) {
            if (isFinishing() || isDestroyed()) return;
            if ("1".equals(result)) { lastBack=0; return; }
            long now = SystemClock.elapsedRealtime();
            if (lastBack != 0 && now - lastBack < 2000) { finish(); return; }
            lastBack = now;
            if (tip != null) tip.cancel();
            tip = Toast.makeText(GameActivity.this, "fa".equals(Locale.getDefault().getLanguage()) ?
                "برای خروج دوباره بازگشت را بزن" : "Press back again to exit", Toast.LENGTH_SHORT);
            tip.show();
          }
        });
    }
    @Override protected void onDestroy() {
        if (tip != null) tip.cancel();
        if (imageCallback != null) {imageCallback.onReceiveValue(null);imageCallback=null;}
        if (game != null) {
            game.stopLoading();
            if (game.getParent() instanceof android.view.ViewGroup) {
                ((android.view.ViewGroup)game.getParent()).removeView(game);
            }
            game.destroy(); game = null;
        }
        super.onDestroy();
    }
}
