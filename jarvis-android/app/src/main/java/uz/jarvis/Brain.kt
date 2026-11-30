package uz.jarvis

import android.content.Context
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * Jarvisning "miyasi": Claude API + telefonni boshqarish uchun asboblar (tool use).
 */
class Brain(private val ctx: Context) {

    companion object {
        const val MODEL = "claude-sonnet-5-5"
        private const val MAX_STEPS = 15

        private val SYSTEM = """
Sen Jarvis — foydalanuvchining Android telefonidagi shaxsiy ovozli yordamchisan (Redmi Note 13 Pro).
Foydalanuvchi o'zbek tilida (ba'zan rus yoki ingliz) buyruq beradi. Sen telefon ilovalarini asboblar orqali boshqarasan.

Qoidalar:
- Ilovani ochish uchun open_app, so'ng read_screen bilan ekranni ko'r. Har bir bosish/yozishdan keyin read_screen bilan natijani tekshir.
- Ekranda matn bo'lsa tap_text, bo'lmasa read_screen'dagi @(x,y) koordinatalari bilan tap_xy ishlat.
- Xabar yuborishda: ilovani och, suhbatni top, type_text bilan yoz, so'ng "Yuborish"/"Send" tugmasini bos.
- PUL O'TKAZISH, TO'LOV, O'CHIRISH, pochta/xabarni boshqa odamga yuborish kabi qaytarib bo'lmaydigan amallardan oldin to'xta va foydalanuvchidan ovoz bilan tasdiq so'ra (faqat savol bilan javob ber, amalni bajarma). Foydalanuvchi aniq buyurgan oddiy xabarni yuborish tasdiqsiz mumkin.
- Parollar, bank kodlari, SMS kodlarini hech kimga yuborma.
- Javobing QISQA bo'lsin (1-2 jumla), o'zbek lotin alifbosida, chunki u ovoz bilan o'qiladi. Emoji va markdown ishlatma.
- Bajara olmasang, nima to'sqinlik qilganini ochiq ayt.
""".trimIndent()
    }

    private val client = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(90, TimeUnit.SECONDS)
        .build()

    fun run(userText: String): String {
        val key = Prefs.claudeKey(ctx)
        if (key.isBlank()) {
            val g = Prefs.geminiKey(ctx)
            if (g.isBlank()) return "Claude yoki Gemini API kaliti kiritilmagan."
            return runGemini(g, userText)
        }

        val messages = JSONArray()
        messages.put(JSONObject().put("role", "user").put("content", userText))

        return try {
            for (step in 0 until MAX_STEPS) {
                val resp = call(key, messages)
                val content = resp.getJSONArray("content")
                messages.put(JSONObject().put("role", "assistant").put("content", content))

                if (resp.optString("stop_reason") != "tool_use") {
                    val sb = StringBuilder()
                    for (i in 0 until content.length()) {
                        val b = content.getJSONObject(i)
                        if (b.optString("type") == "text") sb.append(b.optString("text")).append(' ')
                    }
                    return sb.toString().trim().ifBlank { "Tayyor." }
                }

                val results = JSONArray()
                for (i in 0 until content.length()) {
                    val b = content.getJSONObject(i)
                    if (b.optString("type") != "tool_use") continue
                    val name = b.getString("name")
                    val input = b.optJSONObject("input") ?: JSONObject()
                    val out = execute(name, input)
                    JarvisService.log("  $name(${input}) -> ${out.take(120)}")
                    results.put(
                        JSONObject()
                            .put("type", "tool_result")
                            .put("tool_use_id", b.getString("id"))
                            .put("content", out)
                    )
                }
                messages.put(JSONObject().put("role", "user").put("content", results))
            }
            "Vazifa juda uzoq cho'zildi, to'xtatdim."
        } catch (e: Exception) {
            JarvisService.log("Xato: ${e.message}")
            "Xatolik: ${e.message?.take(150)}"
        }
    }

    // ---------------------------------------------------------------- Gemini (tekin)

    private fun runGemini(key: String, userText: String): String {
        val contents = JSONArray()
        contents.put(
            JSONObject().put("role", "user")
                .put("parts", JSONArray().put(JSONObject().put("text", userText)))
        )
        return try {
            for (step in 0 until MAX_STEPS) {
                val resp = callGemini(key, contents)
                val cand = resp.optJSONArray("candidates")?.optJSONObject(0)
                    ?: return "Gemini javob bermadi: ${resp.toString().take(150)}"
                val content = cand.optJSONObject("content")
                    ?: return "Gemini bo'sh javob berdi."
                val parts = content.optJSONArray("parts") ?: JSONArray()
                contents.put(content)

                val calls = ArrayList<JSONObject>()
                val sb = StringBuilder()
                for (i in 0 until parts.length()) {
                    val p = parts.getJSONObject(i)
                    if (p.has("functionCall")) calls.add(p.getJSONObject("functionCall"))
                    else if (p.has("text") && !p.optBoolean("thought", false)) sb.append(p.optString("text")).append(' ')
                }
                if (calls.isEmpty()) return sb.toString().trim().ifBlank { "Tayyor." }

                val responseParts = JSONArray()
                for (c in calls) {
                    val name = c.getString("name")
                    val args = c.optJSONObject("args") ?: JSONObject()
                    val out = execute(name, args)
                    JarvisService.log("  $name($args) -> ${out.take(120)}")
                    responseParts.put(
                        JSONObject().put(
                            "functionResponse",
                            JSONObject().put("name", name)
                                .put("response", JSONObject().put("result", out))
                        )
                    )
                }
                contents.put(JSONObject().put("role", "user").put("parts", responseParts))
            }
            "Vazifa juda uzoq cho'zildi, to'xtatdim."
        } catch (e: Exception) {
            JarvisService.log("Xato: ${e.message}")
            "Xatolik: ${e.message?.take(150)}"
        }
    }

    private fun callGemini(key: String, contents: JSONArray): JSONObject {
        val decls = JSONArray()
        val t = tools()
        for (i in 0 until t.length()) {
            val tool = t.getJSONObject(i)
            val schema = tool.getJSONObject("input_schema")
            val d = JSONObject().put("name", tool.getString("name")).put("description", tool.getString("description"))
            if (schema.getJSONObject("properties").length() > 0) d.put("parameters", schema)
            decls.put(d)
        }
        val body = JSONObject()
            .put("systemInstruction", JSONObject().put("parts", JSONArray().put(JSONObject().put("text", SYSTEM))))
            .put("contents", contents)
            .put("tools", JSONArray().put(JSONObject().put("functionDeclarations", decls)))

        val req = Request.Builder()
            .url("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent")
            .header("x-goog-api-key", key)
            .post(body.toString().toRequestBody("application/json".toMediaType()))
            .build()

        client.newCall(req).execute().use { r ->
            val text = r.body?.string().orEmpty()
            if (!r.isSuccessful) throw IOException("Gemini ${r.code}: ${text.take(200)}")
            return JSONObject(text)
        }
    }

    // ---------------------------------------------------------------- asboblarni bajarish

    private fun execute(name: String, input: JSONObject): String {
        val svc = JarvisAccessibilityService.instance
            ?: return "Accessibility xizmati yoqilmagan. Foydalanuvchi uni Sozlamalardan yoqishi kerak."
        val out = when (name) {
            "open_app" -> svc.openApp(input.optString("name"))
            "read_screen" -> svc.readScreen()
            "tap_text" -> svc.tapText(input.optString("text"))
            "tap_xy" -> if (svc.tapXY(input.optDouble("x").toFloat(), input.optDouble("y").toFloat()))
                "Bosildi" else "Bosib bo'lmadi"
            "type_text" -> svc.typeText(input.optString("text"))
            "scroll" -> svc.scroll(input.optString("direction", "down") == "down")
            "press" -> svc.press(input.optString("key"))
            "wait" -> {
                Thread.sleep((input.optDouble("seconds", 1.0).coerceIn(0.5, 10.0) * 1000).toLong())
                "Kutildi"
            }
            else -> "Noma'lum asbob: $name"
        }
        if (name != "read_screen" && name != "wait") Thread.sleep(1200)
        return out
    }

    // ---------------------------------------------------------------- Claude API

    private fun call(key: String, messages: JSONArray): JSONObject {
        val body = JSONObject()
            .put("model", MODEL)
            .put("max_tokens", 1024)
            .put("system", SYSTEM)
            .put("tools", tools())
            .put("messages", messages)

        val req = Request.Builder()
            .url("https://api.anthropic.com/v1/messages")
            .header("x-api-key", key)
            .header("anthropic-version", "2023-06-01")
            .post(body.toString().toRequestBody("application/json".toMediaType()))
            .build()

        client.newCall(req).execute().use { r ->
            val text = r.body?.string().orEmpty()
            if (!r.isSuccessful) throw IOException("API ${r.code}: ${text.take(200)}")
            return JSONObject(text)
        }
    }

    private fun tool(name: String, desc: String, props: JSONObject = JSONObject(), required: List<String> = emptyList()): JSONObject =
        JSONObject()
            .put("name", name)
            .put("description", desc)
            .put(
                "input_schema",
                JSONObject()
                    .put("type", "object")
                    .put("properties", props)
                    .put("required", JSONArray(required))
            )

    private fun str(desc: String) = JSONObject().put("type", "string").put("description", desc)
    private fun num(desc: String) = JSONObject().put("type", "number").put("description", desc)

    private fun tools(): JSONArray = JSONArray()
        .put(tool("open_app", "Telefondagi ilovani nomi bo'yicha ochadi (masalan WhatsApp, Telegram, Chrome, Sozlamalar).",
            JSONObject().put("name", str("Ilova nomi")), listOf("name")))
        .put(tool("read_screen", "Hozirgi ekrandagi matnlar, tugmalar va ularning koordinatalarini qaytaradi."))
        .put(tool("tap_text", "Ekrandagi matni yoki tavsifi shu so'zni o'z ichiga olgan elementni bosadi.",
            JSONObject().put("text", str("Tugma yoki element matni")), listOf("text")))
        .put(tool("tap_xy", "Ekranning berilgan koordinatasini bosadi (read_screen'dagi @(x,y)).",
            JSONObject().put("x", num("X")).put("y", num("Y")), listOf("x", "y")))
        .put(tool("type_text", "Hozirgi yozish maydoniga matn yozadi (eski matn o'rniga). Avval maydonni bosib fokus bering.",
            JSONObject().put("text", str("Yoziladigan matn")), listOf("text")))
        .put(tool("scroll", "Ekrandagi ro'yxatni aylantiradi.",
            JSONObject().put("direction", JSONObject().put("type", "string").put("enum", JSONArray(listOf("down", "up")))),
            listOf("direction")))
        .put(tool("press", "Tizim tugmasi: back, home, recents yoki notifications.",
            JSONObject().put("key", JSONObject().put("type", "string").put("enum", JSONArray(listOf("back", "home", "recents", "notifications")))),
            listOf("key")))
        .put(tool("wait", "Ilova yuklanishini kutadi.",
            JSONObject().put("seconds", num("Soniya (0.5-10)")), listOf("seconds")))
}
