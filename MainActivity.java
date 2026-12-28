package br.jarvis.app;

import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.hardware.camera2.CameraManager;
import android.media.AudioManager;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.webkit.*;
import java.text.Normalizer;
import java.util.*;
import org.json.JSONObject;

public class MainActivity extends Activity {
    static final String HOST = "miguelsilva33silva44-afk.github.io";
    WebView web;
    TextToSpeech tts;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setBackgroundColor(0xFF000000);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            // Só o site do Jarvis abre aqui dentro; o resto vai para o navegador.
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
                return true;
            }
        });
        web.addJavascriptInterface(new Ponte(), "Android");
        tts = new TextToSpeech(this, s -> { if (s == TextToSpeech.SUCCESS) tts.setLanguage(new Locale("pt", "BR")); });
        web.loadUrl("https://" + HOST + "/jarvis/?app=1");
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (code != 1 || result != RESULT_OK || data == null) return;
        ArrayList<String> t = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if (t != null && !t.isEmpty()) web.evaluateJavascript("aoOuvir(" + JSONObject.quote(t.get(0)) + ")", null);
    }

    @Override protected void onDestroy() { tts.shutdown(); super.onDestroy(); }

    static String simples(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase().trim();
    }

    List<ResolveInfo> lista() {
        Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        return getPackageManager().queryIntentActivities(i, 0);
    }

    class Ponte {
        @JavascriptInterface public String abrir(String nome) {
            String alvo = simples(nome);
            ResolveInfo achado = null;
            for (ResolveInfo r : lista()) {
                String n = simples(r.loadLabel(getPackageManager()).toString());
                if (n.equals(alvo)) { achado = r; break; }
                if (achado == null && alvo.length() > 2 && n.contains(alvo)) achado = r;
            }
            if (achado == null) return "";
            Intent i = getPackageManager().getLaunchIntentForPackage(achado.activityInfo.packageName);
            if (i == null) return "";
            startActivity(i);
            return achado.loadLabel(getPackageManager()).toString();
        }
        @JavascriptInterface public String apps() {
            TreeSet<String> nomes = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
            for (ResolveInfo r : lista()) nomes.add(r.loadLabel(getPackageManager()).toString());
            return String.join(", ", nomes);
        }
        @JavascriptInterface public void volume(int direcao) {
            ((AudioManager) getSystemService(AUDIO_SERVICE)).adjustStreamVolume(AudioManager.STREAM_MUSIC, direcao, AudioManager.FLAG_SHOW_UI);
        }
        @JavascriptInterface public int bateria() {
            return ((BatteryManager) getSystemService(BATTERY_SERVICE)).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
        }
        @JavascriptInterface public boolean lanterna(boolean ligar) {
            try {
                CameraManager c = (CameraManager) getSystemService(CAMERA_SERVICE);
                c.setTorchMode(c.getCameraIdList()[0], ligar);
                return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void configuracoes(String tipo) {
            String acao = Settings.ACTION_SETTINGS;
            if (tipo.equals("wifi")) acao = Settings.ACTION_WIFI_SETTINGS;
            if (tipo.equals("bluetooth")) acao = Settings.ACTION_BLUETOOTH_SETTINGS;
            if (tipo.equals("som")) acao = Settings.ACTION_SOUND_SETTINGS;
            if (tipo.equals("tela")) acao = Settings.ACTION_DISPLAY_SETTINGS;
            startActivity(new Intent(acao));
        }
        @JavascriptInterface public void ouvir() {
            runOnUiThread(() -> {
                try {
                    startActivityForResult(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR"), 1);
                } catch (ActivityNotFoundException ignored) { }
            });
        }
        @JavascriptInterface public void falar(String t, float velocidade, float tom) {
            tts.setSpeechRate(velocidade);
            tts.setPitch(tom);
            tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, "jarvis");
        }
        @JavascriptInterface public void calar() { tts.stop(); }
    }
}
