package uz.jarvis

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.content.Intent
import android.graphics.Path
import android.graphics.Rect
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Jarvisning "qo'li": boshqa ilovalarning ekranini o'qiydi, bosadi, yozadi.
 * Foydalanuvchi Sozlamalar > Maxsus imkoniyatlar'dan yoqishi kerak.
 */
class JarvisAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile
        var instance: JarvisAccessibilityService? = null
    }

    override fun onServiceConnected() {
        instance = this
        JarvisService.log("Accessibility xizmati ulandi")
    }

    override fun onUnbind(intent: Intent?): Boolean {
        instance = null
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        instance = null
        super.onDestroy()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {}
    override fun onInterrupt() {}

    // ---------------------------------------------------------------- ilova ochish

    fun openApp(name: String): String {
        val pm = packageManager
        val main = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val apps = pm.queryIntentActivities(main, 0)
        val q = name.trim().lowercase()
        val match = apps.firstOrNull { it.loadLabel(pm).toString().lowercase() == q }
            ?: apps.firstOrNull { it.loadLabel(pm).toString().lowercase().contains(q) }
        if (match == null) {
            val labels = apps.map { it.loadLabel(pm).toString() }.distinct().sorted().take(80)
            return "Ilova topilmadi: $name. O'rnatilgan ilovalar: ${labels.joinToString(", ")}"
        }
        val launch = pm.getLaunchIntentForPackage(match.activityInfo.packageName)
            ?: return "Ilovani ochib bo'lmadi: $name"
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
        return try {
            startActivity(launch)
            "Ochildi: ${match.loadLabel(pm)}"
        } catch (e: Exception) {
            "Ochib bo'lmadi (Xiaomi: Ilova sozlamalari > Boshqa ruxsatlar > 'Fonda ochiq turganda oynalar ko'rsatish' ni yoqing): ${e.message}"
        }
    }

    // ---------------------------------------------------------------- ekranni o'qish

    fun readScreen(): String {
        val root = rootInActiveWindow
            ?: return "Ekranni o'qib bo'lmadi (ilova ruxsat bermayapti yoki ekran bo'sh)."
        val sb = StringBuilder("Ilova: ${root.packageName}\n")
        var count = 0

        fun walk(n: AccessibilityNodeInfo?) {
            if (n == null || count >= 120) return
            val text = n.text?.toString()?.replace("\n", " ")?.take(80)
            val desc = n.contentDescription?.toString()?.replace("\n", " ")?.take(80)
            val hasLabel = !text.isNullOrBlank() || !desc.isNullOrBlank()
            if ((hasLabel || n.isEditable) && n.isVisibleToUser) {
                val r = Rect()
                n.getBoundsInScreen(r)
                sb.append("- ")
                if (!text.isNullOrBlank()) sb.append("\"").append(text).append("\"")
                if (!desc.isNullOrBlank() && desc != text) sb.append(" [").append(desc).append("]")
                if (n.isEditable) sb.append(" (yozish maydoni)")
                if (n.isClickable) sb.append(" (bosiladi)")
                sb.append(" @(").append(r.centerX()).append(",").append(r.centerY()).append(")\n")
                count++
            }
            for (i in 0 until n.childCount) walk(n.getChild(i))
        }
        walk(root)
        return sb.toString()
    }

    // ---------------------------------------------------------------- harakatlar

    fun tapText(text: String): String {
        val root = rootInActiveWindow ?: return "Ekran mavjud emas"
        val nodes = root.findAccessibilityNodeInfosByText(text)
        val node = nodes.firstOrNull { it.isVisibleToUser } ?: return "Topilmadi: \"$text\""
        var target: AccessibilityNodeInfo? = node
        while (target != null && !target.isClickable) target = target.parent
        if (target != null && target.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
            return "Bosildi: \"$text\""
        }
        val r = Rect()
        node.getBoundsInScreen(r)
        return if (tapXY(r.centerX().toFloat(), r.centerY().toFloat())) {
            "Koordinata orqali bosildi: \"$text\""
        } else {
            "Bosib bo'lmadi: \"$text\""
        }
    }

    fun tapXY(x: Float, y: Float): Boolean {
        val path = Path().apply { moveTo(x, y) }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0, 60))
            .build()
        return dispatchGesture(gesture, null, null)
    }

    fun typeText(text: String): String {
        val root = rootInActiveWindow ?: return "Ekran mavjud emas"
        var field: AccessibilityNodeInfo? = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
        if (field == null || !field.isEditable) field = findEditable(root)
        if (field == null) return "Yozish maydoni topilmadi. Avval maydonni bosing."
        field.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
        }
        return if (field.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)) {
            "Yozildi: \"$text\""
        } else {
            "Yozib bo'lmadi"
        }
    }

    private fun findEditable(n: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
        if (n == null) return null
        if (n.isEditable && n.isVisibleToUser) return n
        for (i in 0 until n.childCount) {
            val r = findEditable(n.getChild(i))
            if (r != null) return r
        }
        return null
    }

    fun scroll(down: Boolean): String {
        val root = rootInActiveWindow ?: return "Ekran mavjud emas"
        val node = findScrollable(root) ?: return "Aylantiriladigan joy yo'q"
        val action = if (down) AccessibilityNodeInfo.ACTION_SCROLL_FORWARD
        else AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
        return if (node.performAction(action)) "Aylantirildi" else "Aylantirib bo'lmadi"
    }

    private fun findScrollable(n: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
        if (n == null) return null
        if (n.isScrollable && n.isVisibleToUser) return n
        for (i in 0 until n.childCount) {
            val r = findScrollable(n.getChild(i))
            if (r != null) return r
        }
        return null
    }

    fun press(key: String): String {
        val action = when (key) {
            "back" -> GLOBAL_ACTION_BACK
            "home" -> GLOBAL_ACTION_HOME
            "recents" -> GLOBAL_ACTION_RECENTS
            "notifications" -> GLOBAL_ACTION_NOTIFICATIONS
            else -> return "Noma'lum tugma: $key"
        }
        return if (performGlobalAction(action)) "Bajarildi: $key" else "Bajarib bo'lmadi: $key"
    }
}
