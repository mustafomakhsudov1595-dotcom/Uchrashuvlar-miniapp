package uz.jarvis

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

class MainActivity : Activity() {

    private lateinit var claudeKey: EditText
    private lateinit var picoKey: EditText
    private lateinit var geminiKey: EditText
    private lateinit var cmdBox: EditText
    private lateinit var status: TextView
    private lateinit var logView: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val pad = (16 * resources.displayMetrics.density).toInt()
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad * 2, pad, pad)
        }
        val scroll = ScrollView(this).apply { addView(col) }
        setContentView(scroll)

        fun title(t: String) = TextView(this).apply { text = t; textSize = 22f }.also { col.addView(it) }
        fun label(t: String) = TextView(this).apply { text = t; textSize = 13f; setPadding(0, pad, 0, 0) }.also { col.addView(it) }
        fun button(t: String, onClick: () -> Unit) = Button(this).apply {
            text = t
            setOnClickListener { onClick() }
        }.also { col.addView(it, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT) }
        fun input(hint: String, value: String, password: Boolean) = EditText(this).apply {
            this.hint = hint
            setText(value)
            setSingleLine(true)
            if (password) inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }.also { col.addView(it, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT) }

        title("Jarvis")
        status = TextView(this).also { col.addView(it) }

        label("Anthropic (Claude) API kaliti")
        claudeKey = input("sk-ant-...", Prefs.claudeKey(this), true)
        label("YOKI Google Gemini API kaliti (TEKIN, aistudio.google.com/apikey)")
        geminiKey = input("AIza...", Prefs.geminiKey(this), true)
        label("Picovoice AccessKey (\"Jarvis\" so'zi uchun, console.picovoice.ai — bepul)")
        picoKey = input("Picovoice AccessKey", Prefs.picoKey(this), true)
        button("Kalitlarni saqlash") {
            Prefs.save(this, claudeKey.text.toString(), picoKey.text.toString(), geminiKey.text.toString())
            Toast.makeText(this, "Saqlandi", Toast.LENGTH_SHORT).show()
            refresh()
        }

        label("Sozlash tartibi")
        button("1. Mikrofon va bildirishnoma ruxsati") { askPermissions() }
        button("2. Maxsus imkoniyatlar (Accessibility) — Jarvis'ni yoqing") {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        }
        button("3. Boshqa ilovalar ustida ko'rsatish ruxsati") {
            startActivity(
                Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))
            )
        }
        button("4. Ilova sozlamalari (batareya: Cheklovsiz, Autostart)") {
            startActivity(
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))
            )
        }
        button("5. JARVIS'NI YOQISH") {
            if (!hasMic()) { askPermissions(); return@button }
            Prefs.save(this, claudeKey.text.toString(), picoKey.text.toString(), geminiKey.text.toString())
            startForegroundService(Intent(this, JarvisService::class.java))
            refresh()
        }
        button("To'xtatish") {
            startService(Intent(this, JarvisService::class.java).setAction(JarvisService.ACTION_STOP))
            refresh()
        }

        label("Matn bilan sinab ko'rish (ovozsiz)")
        cmdBox = input("Masalan: Telegramni och", "", false)
        button("Buyruqni yuborish") {
            val cmd = cmdBox.text.toString().trim()
            if (cmd.isEmpty()) return@button
            if (!hasMic()) { askPermissions(); return@button }
            Prefs.save(this, claudeKey.text.toString(), picoKey.text.toString(), geminiKey.text.toString())
            startForegroundService(
                Intent(this, JarvisService::class.java)
                    .setAction(JarvisService.ACTION_TEXT)
                    .putExtra(JarvisService.EXTRA_CMD, cmd)
            )
            refresh()
        }

        label("Jurnal")
        logView = TextView(this).apply { textSize = 12f; setTextIsSelectable(true) }.also { col.addView(it) }
    }

    override fun onResume() {
        super.onResume()
        JarvisService.logger = { line ->
            runOnUiThread {
                val old = logView.text.toString().lines().takeLast(40).joinToString("\n")
                logView.text = if (old.isEmpty()) line else "$old\n$line"
            }
        }
        refresh()
    }

    override fun onPause() {
        JarvisService.logger = null
        super.onPause()
    }

    private fun hasMic() =
        checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private fun askPermissions() {
        val perms = mutableListOf(Manifest.permission.RECORD_AUDIO)
        if (Build.VERSION.SDK_INT >= 33) perms.add(Manifest.permission.POST_NOTIFICATIONS)
        requestPermissions(perms.toTypedArray(), 1)
    }

    override fun onRequestPermissionsResult(code: Int, perms: Array<out String>, res: IntArray) {
        super.onRequestPermissionsResult(code, perms, res)
        refresh()
    }

    private fun refresh() {
        val acc = JarvisAccessibilityService.instance != null
        status.text = "Mikrofon: ${if (hasMic()) "OK" else "yo'q"}\n" +
            "Accessibility: ${if (acc) "OK" else "yoqilmagan"}\n" +
            "Jarvis xizmati: ${if (JarvisService.running) "ishlayapti" else "o'chiq"}\n" +
            "Claude: ${if (Prefs.claudeKey(this).isBlank()) "yo'q" else "bor"}  Gemini: ${if (Prefs.geminiKey(this).isBlank()) "yo'q" else "bor"}  " +
            "Picovoice: ${if (Prefs.picoKey(this).isBlank()) "yo'q" else "bor"}"
    }
}
