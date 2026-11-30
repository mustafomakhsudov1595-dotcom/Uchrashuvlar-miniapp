package uz.jarvis

import android.content.Context

object Prefs {
    private fun sp(ctx: Context) = ctx.getSharedPreferences("jarvis", Context.MODE_PRIVATE)

    fun claudeKey(ctx: Context): String = sp(ctx).getString("claude_key", "") ?: ""
    fun picoKey(ctx: Context): String = sp(ctx).getString("pico_key", "") ?: ""

    fun save(ctx: Context, claude: String, pico: String) {
        sp(ctx).edit().putString("claude_key", claude.trim()).putString("pico_key", pico.trim()).apply()
    }
}
