#!/usr/bin/env node
/*
 * أرزقي | Arzoqi — يولّد صفحة القسم الموحّد (Trade-Modules/<القسم>/app.html) لكل قسم عنده trade.js.
 * الصفحة نفسها ثابتة في كل الأقسام: العنوان والوصف ومفتاح المظهر بس اللي بيختلفوا، وباقي كل حاجة من المحرك.
 * وكمان بيطلّع حساب النقاشة القديم حرفيًا من Painting/index.html (كوده جوه الصفحة مش في ملف لوحده)
 * علشان نقل المشاريع القديمة يحسبها بنفس الكود: Shared-Assets/section/old-painting.js
 *   node tools/section-pages.js          يكتب الصفحات
 *   node tools/section-pages.js --check  يتأكد إنها مطابقة (للاختبارات)
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), TM = path.join(ROOT, 'Trade-Modules');
const check = process.argv.includes('--check');
const load = f => { const w = { window: {} }; vm.runInNewContext(fs.readFileSync(f, 'utf8'), w); return w.window.AZ_TRADE; };
const page = t => `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#011a51">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="author" content="أحمد حسن عبدالله">
  <meta name="copyright" content="© 2026 أحمد حسن عبدالله - جميع الحقوق محفوظة">
  <meta name="description" content="أرزقي | Arzoqi: ${t.copyright} ونوتة العملاء وكشف الخامات - تصميم وتطوير أحمد حسن عبدالله">
  <title>أرزقي | Arzoqi — ${t.copyright}</title>
  <link rel="manifest" href="./manifest.json">
  <link rel="icon" type="image/png" href="./icons/icon-192.png">
  <link rel="apple-touch-icon" href="./icons/icon-192.png">
  <script>
    // تطبيق المظهر المحفوظ قبل ظهور الصفحة (بدون وميض)
    try {
      var _t = (JSON.parse(localStorage.getItem('${t.keys}settings') || '{}') || {}).theme;
      if (_t === 'dark' || _t === 'light') document.documentElement.setAttribute('data-theme', _t);
    } catch (e) {}
  </script>
  <!--
    أرزقي | Arzoqi — ${t.copyright}
    تصميم وتطوير: أحمد حسن عبدالله — © 2026 جميع الحقوق محفوظة.
    الشاشات من المحرك الموحّد لكل الأقسام، والمسميات وطريقة الحساب من trade.js (الصفحة دي مولّدة من tools/section-pages.js)
  -->
  <link rel="stylesheet" href="../../Shared-Assets/section/section.css">
  <link rel="stylesheet" href="../../Shared-Assets/brand/section-theme.css">
  <script src="../../Shared-Assets/brand/invoice.js"></script>
  <link rel="stylesheet" href="../../Shared-Assets/brand/guide.css"><script src="../../Shared-Assets/brand/guide.js"></script>
  <link rel="stylesheet" href="../../Shared-Assets/brand/materials.css"><script src="../../Shared-Assets/brand/materials.js"></script>
</head>
<body>
<script src="./trade.js"></script>
<script src="../../Shared-Assets/section/old-data.js"></script>
<script src="../../Shared-Assets/section/section.js"></script>
<script src="../../Shared-Assets/section/section-guide.js"></script>
</body>
</html>
`;
// سطر التعريف كامل لحد ما الأقواس تتقفل (const X = {...}; أو function f(...) {...})
function cut(src, start) {
  const at = src.indexOf('\n  ' + start);
  if (at < 0) throw new Error('مش لاقي في Painting/index.html: ' + start);
  const lines = src.slice(at + 1).split('\n');
  if (/[;}]\s*(\/\/.*)?$/.test(lines[0]) && !/[{([]\s*$/.test(lines[0])) return lines[0];
  const end = lines.findIndex((l, i) => i > 0 && /^  [}\])]+;?\s*$/.test(l));
  return lines.slice(0, end + 1).join('\n');
}
function paintingMath() {
  const src = fs.readFileSync(path.join(TM, 'Painting', 'index.html'), 'utf8');
  const defs = ['const DEFAULT_TITLE =', 'const DEFAULT_TECH =', 'const WORK_TYPES =', 'const OPENING_KINDS =', 'const PAINTS =', 'const CEIL_TYPES =', 'const POLICIES =',
    'function fmt(', 'function fmtQ(', 'function L(', 'function r4(', 'function nz(', 'function nn(', 'function arr(', 'function normWork(', 'function workUnit(', 'function unitPriceOf(', 'function roomWalls(',
    'function computeOpening(', 'function openingText(', 'function computeWork(', 'function computeInvoice('].map(d => cut(src, d));
  return `/*
 * أرزقي | Arzoqi — حساب قسم النقاشة القديم زي ما هو (منسوخ حرفيًا من Trade-Modules/Painting/index.html).
 * بيتحمّل بس وقت نقل المشاريع القديمة للشكل الموحّد. الملف ده مولّد من tools/section-pages.js — متعدّلوش بإيدك.
 */
(function (root) {
  let CUR = 'ج.م', CUR_DEC = 2, seq = 0;
  const uid = p => p + 'old' + (++seq);
${defs.join('\n')}
  root.OldPainting = { DEFAULT_TITLE, DEFAULT_TECH, WORK_TYPES, normWork, computeWork, computeInvoice, currency(dec, sym) { CUR_DEC = dec; CUR = sym || CUR; } };
})(typeof window !== 'undefined' ? window : this);
`;
}
let bad = 0, n = 0;
{
  const out = path.join(ROOT, 'Shared-Assets', 'section', 'old-painting.js'), js = paintingMath();
  new vm.Script(js);
  if (!check) fs.writeFileSync(out, js);
  else if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== js) { console.error('✗ old-painting.js مش مطابق لحساب Painting/index.html — شغّل node tools/section-pages.js'); bad++; }
}
for (const d of fs.readdirSync(TM).sort()) {
  const f = path.join(TM, d, 'trade.js');
  if (!fs.existsSync(f)) continue;
  const t = load(f), out = path.join(TM, d, 'app.html'), html = page(t);
  if (t.dir !== d) { console.error(`✗ ${d}: dir في trade.js = ${t.dir}`); bad++; }
  n++;
  if (check) { if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== html) { console.error(`✗ ${d}/app.html مش مطابقة — شغّل node tools/section-pages.js`); bad++; } }
  else fs.writeFileSync(out, html);
}
console.log(`${check ? 'checked' : 'written'} ${n} section page(s)`);
process.exit(bad ? 1 : 0);
