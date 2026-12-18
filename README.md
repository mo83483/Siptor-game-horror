# SIPTOR: THE LAST STREAM — Chapter 1 (vertical slice)

Three.js (WebGL) game wrapped as an Android app with Capacitor.

## بناء الـ APK (من غير ما تنزّل أي حاجة)
1. اعمل repository جديد على GitHub، وارفع كل محتويات الفولدر ده (بما فيها فولدر `.github` المخفي).
2. افتح تبويب **Actions** ← **Build Android APK** ← **Run workflow**.
3. بعد حوالي 8 إلى 12 دقيقة نزّل الملف `app-debug.apk` من قسم **Artifacts**.
4. ثبّته على الموبايل (فعّل "التثبيت من مصادر غير معروفة").

## تجربة على الكمبيوتر
```
npm install
npm run dev
```
تحكم الكيبورد: WASD حركة، Shift جري، C انحناء، E تفاعل، F كشاف، Esc إيقاف. السحب بالماوس على يمين الشاشة للتلفّت.

## الملفات
- `public/assets/siptor.glb`, `monster.glb`: الموديلات بعظام (سيبتور ~16k مثلث، الوحش 50k).
- `public/assets/anims_siptor.glb`, `anims_monster.glb`: الأنيميشن المجهّز لكل شخصية.
- `src/core`: الإعدادات، الصوت (بالكود)، التحكم باللمس.
- `src/world/level.js`: الماب (استوديو ← ممر ← قاعة).
- `src/entities/glitch.js`: ذكاء الوحش (7 حالات).
- `src/game.js`: اللاعب والتفاعلات والأحداث.
