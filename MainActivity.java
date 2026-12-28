package br.jarvis.app;

import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.database.Cursor;
import android.app.Notification;
import android.provider.AlarmClock;
import android.provider.CalendarContract;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import org.json.JSONArray;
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

    // Só lê as notificações que estão na barra; nada é apagado nem enviado.
    public static class Avisos extends NotificationListenerService {
        static Avisos atual;
        @Override public void onListenerConnected() { atual = this; }
        @Override public void onListenerDisconnected() { atual = null; }
    }

    void abrirTela(Intent i) {
        try { startActivity(i); } catch (Exception ignored) { }
    }

    class Ponte {
        @JavascriptInterface public String agenda(long inicio, long fim) {
            if (checkSelfPermission(android.Manifest.permission.READ_CALENDAR) != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{android.Manifest.permission.READ_CALENDAR}, 2));
                return "null";
            }
            Uri.Builder u = CalendarContract.Instances.CONTENT_URI.buildUpon();
            ContentUris.appendId(u, inicio);
            ContentUris.appendId(u, fim);
            JSONArray lista = new JSONArray();
            try (Cursor c = getContentResolver().query(u.build(), new String[]{"title", "begin", "end", "allDay"}, "visible=1", null, "begin ASC")) {
                while (c != null && c.moveToNext() && lista.length() < 30) {
                    lista.put(new JSONObject().put("t", c.getString(0)).put("i", c.getLong(1)).put("f", c.getLong(2)).put("d", c.getInt(3) == 1));
                }
            } catch (Exception e) { return "null"; }
            return lista.toString();
        }
        @JavascriptInterface public void evento(String titulo, long inicio) {
            Intent i = new Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI).putExtra("title", titulo);
            if (inicio > 0) i.putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, inicio).putExtra(CalendarContract.EXTRA_EVENT_END_TIME, inicio + 3600000L);
            abrirTela(i);
        }
        @JavascriptInterface public void alarme(int hora, int minuto) {
            abrirTela(new Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR, hora)
                .putExtra(AlarmClock.EXTRA_MINUTES, minuto).putExtra(AlarmClock.EXTRA_MESSAGE, "JARVIS"));
        }
        @JavascriptInterface public void timer(int segundos) {
            abrirTela(new Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH, segundos));
        }
        @JavascriptInterface public String notificacoes() {
            if (Avisos.atual == null) {
                abrirTela(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                return "SEM_PERMISSAO";
            }
            StringBuilder s = new StringBuilder();
            int n = 0;
            for (StatusBarNotification a : Avisos.atual.getActiveNotifications()) {
                CharSequence t = a.getNotification().extras.getCharSequence(Notification.EXTRA_TITLE);
                CharSequence x = a.getNotification().extras.getCharSequence(Notification.EXTRA_TEXT);
                if (a.isOngoing() || t == null || n++ >= 8) continue;
                String app = a.getPackageName();
                try { app = getPackageManager().getApplicationLabel(getPackageManager().getApplicationInfo(app, 0)).toString(); } catch (Exception ignored) { }
                s.append("\n• ").append(app).append(": ").append(t).append(x == null ? "" : ". " + x);
            }
            return s.toString();
        }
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
