package uz.jarvis

import ai.picovoice.porcupine.PorcupineManager
import ai.picovoice.porcupine.Porcupine
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import java.util.Locale
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Doimiy ishlaydigan xizmat: "Jarvis" so'zini kutadi -> buyruqni tinglaydi ->
 * Claude'ga yuboradi -> javobni ovoz bilan aytadi.
 */
class JarvisService : Service() {

    companion object {
        const val ACTION_STOP = "uz.jarvis.STOP"
        const val ACTION_TEXT = "uz.jarvis.TEXT"
        const val EXTRA_CMD = "cmd"
        private const val CHANNEL = "jarvis"
        private const val NOTIF_ID = 1

        @Volatile var logger: ((String) -> Unit)? = null
        @Volatile var running = false

        fun log(s: String) {
            Log.d("Jarvis", s)
            logger?.invoke(s)
        }
    }

    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private val busy = AtomicBoolean(false)

    private var porcupine: PorcupineManager? = null
    private var recognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        running = true
        tts = TextToSpeech(this) { status ->
            if (status == TextToSpeech.SUCCESS) {
                val t = tts ?: return@TextToSpeech
                var r = t.setLanguage(Locale("uz"))
                if (r < TextToSpeech.LANG_AVAILABLE) {
                    // O'zbek ovozi yo'q bo'lsa, lotin imlosiga eng yaqin turk tilidan foydalanamiz
                    r = t.setLanguage(Locale("tr"))
                }
                ttsReady = r >= TextToSpeech.LANG_AVAILABLE
                log("TTS tayyor: $ttsReady")
            }
        }
        startWake()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }
        goForeground()

        if (intent?.action == ACTION_TEXT) {
            val cmd = intent.getStringExtra(EXTRA_CMD).orEmpty()
            if (cmd.isNotBlank() && busy.compareAndSet(false, true)) {
                stopWake()
                log("Siz (matn): $cmd")
                handleCommand(cmd)
            }
        }
        return START_STICKY
    }

    private fun goForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL, "Jarvis", NotificationManager.IMPORTANCE_LOW)
        )
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE
        )
        val notif = Notification.Builder(this, CHANNEL)
            .setContentTitle("Jarvis ishlayapti")
            .setContentText("\"Jarvis\" deb chaqiring")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentIntent(open)
            .setOngoing(true)
            .build()
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            } else {
                startForeground(NOTIF_ID, notif)
            }
        } catch (e: Exception) {
            log("Foreground xatosi (mikrofon ruxsati bormi?): ${e.message}")
        }
    }

    // ---------------------------------------------------------------- wake word

    private fun startWake() {
        val key = Prefs.picoKey(this)
        if (key.isBlank()) {
            log("Picovoice kaliti yo'q — faqat matn buyrug'i ishlaydi.")
            return
        }
        try {
            if (porcupine == null) {
                porcupine = PorcupineManager.Builder()
                    .setAccessKey(key)
                    .setKeyword(Porcupine.BuiltInKeyword.JARVIS)
                    .setSensitivity(0.7f)
                    .build(this) { onWake() }
            }
            porcupine?.start()
            log("\"Jarvis\" so'zini kutyapman...")
        } catch (e: Exception) {
            log("Wake word xatosi: ${e.message}")
        }
    }

    private fun stopWake() {
        try {
            porcupine?.stop()
        } catch (e: Exception) {
            log("Wake stop xatosi: ${e.message}")
        }
    }

    private fun onWake() {
        if (!busy.compareAndSet(false, true)) return
        stopWake()
        main.post {
            try {
                ToneGenerator(AudioManager.STREAM_MUSIC, 80).startTone(ToneGenerator.TONE_PROP_BEEP, 150)
            } catch (_: Exception) {
            }
            // mikrofon bo'shashi uchun biroz kutamiz
            main.postDelayed({ listen() }, 300)
        }
    }

    // ---------------------------------------------------------------- tinglash (STT)

    private fun listen() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            say("Telefonda ovozni tanish xizmati topilmadi.") { finishCycle() }
            return
        }
        val r = SpeechRecognizer.createSpeechRecognizer(this)
        recognizer = r
        r.setRecognitionListener(object : RecognitionListener {
            override fun onResults(results: Bundle?) {
                val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull().orEmpty()
                releaseRecognizer()
                if (text.isBlank()) {
                    say("Eshitmadim.") { finishCycle() }
                } else {
                    log("Siz: $text")
                    handleCommand(text)
                }
            }

            override fun onError(error: Int) {
                log("STT xato kodi: $error")
                releaseRecognizer()
                say("Eshitmadim.") { finishCycle() }
            }

            override fun onReadyForSpeech(params: Bundle?) { log("Tinglayapman...") }
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onPartialResults(partialResults: Bundle?) {}
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })
        val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "uz-UZ")
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "uz-UZ")
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        r.startListening(i)
    }

    private fun releaseRecognizer() {
        try {
            recognizer?.destroy()
        } catch (_: Exception) {
        }
        recognizer = null
    }

    // ---------------------------------------------------------------- buyruq -> Claude -> ovoz

    private fun handleCommand(text: String) {
        worker.execute {
            val reply = Brain(this).run(text)
            main.post { say(reply) { finishCycle() } }
        }
    }

    private fun say(text: String, done: () -> Unit) {
        log("Jarvis: $text")
        val t = tts
        if (t == null || !ttsReady) {
            done()
            return
        }
        t.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {}
            override fun onDone(utteranceId: String?) { main.post(done) }
            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) { main.post(done) }
        })
        t.speak(text, TextToSpeech.QUEUE_FLUSH, null, UUID.randomUUID().toString())
    }

    private fun finishCycle() {
        busy.set(false)
        startWake()
    }

    override fun onDestroy() {
        running = false
        try {
            porcupine?.stop()
            porcupine?.delete()
        } catch (_: Exception) {
        }
        porcupine = null
        releaseRecognizer()
        tts?.shutdown()
        worker.shutdownNow()
        super.onDestroy()
    }
}
