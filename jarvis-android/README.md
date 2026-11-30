# Jarvis — Android ovozli yordamchi (Redmi Note 13 Pro uchun)

"Jarvis" deb chaqirasiz → buyruq aytasiz (o'zbekcha) → Claude tushunadi → ilovalarni o'zi ochib, bosib, yozib bajaradi → ovoz bilan javob beradi.

## O'rnatish
1. GitHub > **Actions > Build Jarvis APK** tugagach, **Releases > jarvis-voice-latest** dan `jarvis.apk` ni telefonga yuklab oling va o'rnating.
2. Kalitlar:
   - Claude API kaliti: console.anthropic.com
   - Picovoice AccessKey (bepul): console.picovoice.ai (wake word "Jarvis" uchun)
3. Ilovada tartib bilan 1 → 5 tugmalarni bosing.

## Xiaomi/HyperOS uchun muhim
- **Accessibility yoqilmayapti ("Cheklangan sozlama")**: Sozlamalar > Ilovalar > Jarvis > yuqori o'ngdagi ⋮ > *Cheklangan sozlamalarga ruxsat berish*, keyin Accessibility'dan yoqing.
- Ilova sozlamalari > **Batareya: Cheklovsiz**, **Autostart: yoqilgan**, **Boshqa ruxsatlar > Fonda ochiq turganda oynalar ko'rsatish: yoqilgan**. Aks holda Xiaomi uni o'chirib qo'yadi yoki ilova ocha olmaydi.
- Ilovani so'nggi ilovalar ro'yxatida qulflab qo'ying (kartani pastga tortib qulf belgisi).

## Tuzilishi
- `JarvisService` — wake word (Porcupine "JARVIS") + STT (Android SpeechRecognizer, uz-UZ) + TTS
- `Brain` — Claude API, tool use tsikli
- `JarvisAccessibilityService` — ilova ochish, ekran o'qish, bosish, yozish, aylantirish

## Keyingi bosqich
Telegram bot: tashqaridan buyruq berish (matn/ovozli xabar) → telefondagi Jarvis'ga yetkazish.
