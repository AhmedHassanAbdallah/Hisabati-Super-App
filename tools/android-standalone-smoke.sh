#!/usr/bin/env bash
# اختبار تشغيل "أرزقي" على المحاكي: يتثبت، يفتح الرئيسية، يفتح كل قسم من الأقسام الـ 14
# من جوه التطبيق، ويتأكد إن كل صفحة اتحملت وجسرها موجود ومفيش أخطاء JavaScript ولا انهيار.
set -uo pipefail
PKG="${PKG:-com.ahmedhassan.arzaqi}"   # النسخة التجريبية بتتبني باسم باكدج تاني (android-preview.yml)
# اسم الكلاس في الكود (namespace) مختلف عن اسم الباكدج، فلازم الاسم الكامل
ACT=$PKG/com.ahmedhassan.hisabati.offline.MainActivity
APK="$(ls apk/*.apk | head -1)"
mkdir -p shots
adb install -r "$APK" || exit 1
fail=0

wait_for() { # $1 = نص في السجل
  for i in $(seq 1 45); do
    sleep 2
    adb logcat -d > logcat.txt || true
    grep -q "$1" logcat.txt && return 0
  done
  return 1
}

adb logcat -c || true
adb shell am start -W -n "$ACT"
if wait_for "HISABATI_CHECK https://appassets.androidplatform.net/Main-App/index.html"; then
  echo "✔ الواجهة الرئيسية اتحملت: $(grep -o 'HISABATI_CHECK https://appassets.androidplatform.net/Main-App/[^ ]* .*' logcat.txt | tail -1)"
else
  # أول تشغيل للـ WebView على المحاكي ساعات بيعلق (حصلت مرتين قبل كده والأقسام بعدها اشتغلت عادي):
  # نقفل التطبيق ونفتحه تاني مرة واحدة قبل ما نعتبرها مشكلة — ولو اشتغلت التانية بنكتب تحذير
  echo "::warning::الواجهة الرئيسية ما اتحملتش في أول فتحة — بنعيد فتح التطبيق مرة"
  adb logcat -d > logcat-00-home-first.txt || true
  adb shell am force-stop "$PKG"; sleep 2; adb logcat -c || true
  adb shell am start -W -n "$ACT" >/dev/null
  if wait_for "HISABATI_CHECK https://appassets.androidplatform.net/Main-App/index.html"; then
    echo "✔ الواجهة الرئيسية اتحملت في الفتحة التانية: $(grep -o 'HISABATI_CHECK https://appassets.androidplatform.net/Main-App/[^ ]* .*' logcat.txt | tail -1)"
  else
    echo "::error::الواجهة الرئيسية ما اتحملتش"; fail=1
  fi
fi
adb logcat -d > logcat-00-home.txt || true
# شاشة الافتتاح في كل فتحة (2.9.9): فتح التطبيق من الأيقونة لازم يعرضها
# (الشاشة بنفسها بتكتب HISABATI_SPLASH أول ما تظهر — في وضع تقليل الحركة بتختفي بسرعة قبل ما الصفحة تخلص تحميل)
if grep -q "HISABATI_SPLASH shown" logcat-00-home.txt; then echo "✔ شاشة الافتتاح ظهرت مع فتح التطبيق";
else echo "::error::شاشة الافتتاح ما ظهرتش مع فتح التطبيق"; grep -E "HISABATI_SPLASH|HisabatiWeb" logcat-00-home.txt | tail -5; fail=1; fi
echo "::group::سجل فتح الرئيسية"
grep -E "Hisabati|AndroidRuntime|FATAL|ActivityTaskManager.*$PKG|cr_|chromium" logcat-00-home.txt | tail -120
echo "::endgroup::"
sleep 2; adb exec-out screencap -p > shots/00-home.png || true

# كل قسم بصفحته اللي بتفتح من الرئيسية (page في trades.js: app.html = الشكل الموحّد)
for d in Electrical Plumbing HVAC Painting Flooring Gypsum Plastering Metalwork Carpentry Masonry LowCurrent Aluminium Marble Automotive; do
  page=app.html; [ "$d" = Electrical ] && page=
  adb logcat -c || true
  adb shell am start -W -n "$ACT" -e path "Trade-Modules/$d/$page" >/dev/null
  if wait_for "HISABATI_CHECK https://appassets.androidplatform.net/Trade-Modules/$d/"; then
    line="$(grep -o "HISABATI_CHECK https://appassets.androidplatform.net/Trade-Modules/$d/.*" logcat.txt | tail -1)"
    echo "✔ $d: $line"
    echo "$line" | grep -q '\\"bridges\\":5' || echo "$line" | grep -q '"bridges":5' || { echo "::error::$d: الجسور مش موجودة"; fail=1; }
    echo "$line" | grep -qE 'body\\?"?:0' && { echo "::error::$d: الصفحة فاضية"; fail=1; }
  else
    echo "::error::$d ما اتحملش"; fail=1
  fi
  sleep 3
  adb exec-out screencap -p > "shots/$d.png" || true
  adb logcat -d > "logcat-$d.txt" || true
  if grep "HisabatiWeb" "logcat-$d.txt" | grep -q "Uncaught"; then
    echo "::error::$d: خطأ JavaScript"; grep "HisabatiWeb" "logcat-$d.txt" | grep "Uncaught" | head -5; fail=1
  fi
done

# تحديثات أندرويد من جوجل بلاي بس (2.9.4): فحص التحديثات القديم في الأقسام ما بيوصلش لجيت هب
if grep -q "HISABATI_GH tag=0 assets=0" logcat-Electrical.txt; then echo "✔ مفيش اتصال بجيت هب: $(grep -o 'HISABATI_GH.*' logcat-Electrical.txt | tail -1)";
else echo "::error::طلبات جيت هب لسه بتطلع برّه التطبيق"; grep "HISABATI_GH" logcat-Electrical.txt | tail -3; fail=1; fi

# الطباعة / حفظ PDF: معاينة الطباعة لازم تبقى ورقة بيضا من غير إطار بلون خلفية التطبيق (حصلت في 2.2.1)
adb logcat -c || true
adb shell am start -W -n "$ACT" -e path "Shared-Assets/brand/print-check.html" >/dev/null
ok=1
for t in 1 2 3; do
  sleep 8
  adb exec-out screencap -p > shots/print-preview.png || true
  if python3 tools/print-frame-check.py shots/print-preview.png; then ok=0; break; fi
done
[ $ok -eq 0 ] || fail=1
adb logcat -d > logcat-print.txt || true
adb shell input keyevent KEYCODE_BACK; sleep 2
adb shell input keyevent KEYCODE_BACK; sleep 2
adb shell dumpsys activity activities | grep -q "mResumedActivity.*$PKG" || adb shell am start -W -n "$ACT" >/dev/null

# «حفظ PDF» (2.9.5): نفس مستند الطباعة بيتحفظ PDF مباشرة في التنزيلات ← Arzoqi، وبتظهر «مشاركة / فتح»
adb logcat -c || true
adb shell am start -W -n "$ACT" -e path "Shared-Assets/brand/pdf-check.html" >/dev/null
if wait_for "HISABATI_PDF saved="; then
  echo "✔ حفظ PDF: $(grep -o 'HISABATI_PDF ok.*' logcat.txt | tail -1) · $(grep -o 'HISABATI_PDF saved=.*' logcat.txt | tail -1)"
  grep -q "HISABATI_PDF ok pages=1 " logcat.txt || { echo "::error::ملف الـ PDF مش صفحة واحدة"; fail=1; }
  grep -q "HISABATI_PDF saved=true" logcat.txt || { echo "::error::ملف الـ PDF ما اتحفظش في التنزيلات"; fail=1; }
  sleep 2; adb exec-out screencap -p > shots/pdf-saved.png || true
  f="$(adb shell ls /sdcard/Download/Arzoqi/ 2>/dev/null | tr -d '\r' | grep 'Arzoqi pdf check' | tail -1)"
  if [ -n "$f" ] && adb pull "/sdcard/Download/Arzoqi/$f" shots/pdf-check.pdf >/dev/null && head -c 5 shots/pdf-check.pdf | grep -q '%PDF-'; then
    echo "✔ الملف في التنزيلات ← Arzoqi: $f ($(stat -c %s shots/pdf-check.pdf) بايت)"
  else echo "::error::ملف الـ PDF مش موجود في التنزيلات ← Arzoqi"; adb shell ls -l /sdcard/Download/Arzoqi/ || true; fail=1; fi
else
  echo "::error::«حفظ PDF» ما اشتغلش"; grep -E "HISABATI_PDF|AndroidRuntime" logcat.txt | tail -10; fail=1
fi
adb logcat -d > logcat-pdf.txt || true
adb shell input keyevent KEYCODE_BACK; sleep 2
adb shell dumpsys activity activities | grep -q "mResumedActivity.*$PKG" || adb shell am start -W -n "$ACT" >/dev/null

# الوضع الليلي والفاتح لازم يمشوا مع وضع الموبايل (2.9.1): الصفحة بتشوف prefers-color-scheme زي الموبايل بالظبط،
# وكمان لو الموبايل اتغير والتطبيق مفتوح
theme_check() { # $1 = dark|light ، $2 = وصف
  if wait_for "HISABATI_THEME system=$1 page=$1"; then echo "✔ $2: $(grep -o "HISABATI_THEME system=$1 page=$1.*" logcat.txt | tail -1)";
  else echo "::error::$2: الصفحة ما شافتش وضع الموبايل ($1)"; grep "HISABATI_THEME" logcat.txt | tail -5; fail=1; fi
}
adb shell cmd uimode night yes; sleep 2
adb shell am force-stop "$PKG"; sleep 1; adb logcat -c || true
adb shell am start -W -n "$ACT" >/dev/null
theme_check dark "التطبيق فتح والموبايل ليلي"
sleep 2; adb exec-out screencap -p > shots/theme-dark.png || true
adb logcat -c || true; adb shell cmd uimode night no
theme_check light "الموبايل اتحول فاتح والتطبيق مفتوح"
sleep 2; adb exec-out screencap -p > shots/theme-light.png || true
adb logcat -c || true; adb shell cmd uimode night yes
theme_check dark "الموبايل رجع ليلي والتطبيق مفتوح"
adb shell cmd uimode night no; sleep 2

# النظام أعاد إنشاء الشاشة والتطبيق لسه بيفتح (3.1.0): لازم الرئيسية تظهر بشاشة الافتتاح، مش شاشة فاضية
# (بنغيّر حجم خط الموبايل بعد الفتح بجزء من الثانية — وده اللي حصل لوحده في أول فتحة بعد تشغيل المحاكي)
for s in "0.4 1.15" "0.8 1.0" "1.3 1.3"; do
  read -r after size <<< "$s"
  adb shell am force-stop "$PKG"; sleep 1; adb logcat -c || true
  adb shell "am start -n $ACT >/dev/null; sleep $after; settings put system font_scale $size"
  if wait_for "HISABATI_CHECK https://appassets.androidplatform.net/Main-App/index.html" && grep -q "HISABATI_SPLASH shown" logcat.txt; then
    echo "✔ الخط اتغيّر بعد الفتح بـ $after ث: الرئيسية ظهرت بشاشة الافتتاح (إعادة إنشاء: $(grep -c 'WebView.destroy() called' logcat.txt))"
  else echo "::error::الخط اتغيّر بعد الفتح بـ $after ث: الرئيسية أو شاشة الافتتاح ما ظهرتش"; grep -E "HISABATI_|cr_AwContents|AndroidRuntime" logcat.txt | tail -8; fail=1; fi
done
# والخط كبير (1.3): أطول اسم قسم لازم يبان كله في الشريط العلوي
adb logcat -c || true
adb shell am start -W -n "$ACT" -e path "Trade-Modules/Automotive/app.html" >/dev/null
wait_for "HISABATI_CHECK https://appassets.androidplatform.net/Trade-Modules/Automotive/" || { echo "::error::القسم ما اتحملش والخط كبير"; fail=1; }
sleep 3; adb exec-out screencap -p > shots/font-large.png || true
adb shell settings put system font_scale 1.0; sleep 2

# زرار الرجوع وإعادة الفتح
adb shell input keyevent KEYCODE_BACK; sleep 2
adb shell am start -W -n "$ACT" >/dev/null; sleep 5
adb logcat -d > logcat.txt || true
cat logcat-*.txt >> logcat.txt 2>/dev/null || true
if grep -A4 "FATAL EXCEPTION" logcat.txt | grep -q "$PKG"; then echo "::error::التطبيق وقع"; fail=1; fi
[ $fail -eq 0 ] && echo "✔ التطبيق المستقل اشتغل: الرئيسية + 14 قسم بدون أخطاء" || echo "✘ فيه مشاكل"
exit $fail
