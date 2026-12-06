#!/usr/bin/env node
// © 2026 أحمد حسن عبدالله - جميع الحقوق محفوظة.
// تشفير (Obfuscation) كود الواجهة اللي بيتحط جوه تطبيق الأندرويد بس — APK/AAB.
// بيشتغل على نسخة الأصول اللي Gradle بيجهّزها (build/generated/hisabati-web/www)، فملفات المشروع الأصلية ما بتتغيرش أبداً.
//
// Usage: node tools/obfuscator/obfuscate-web.js <www-dir>
//
// اختيارات آمنة: من غير تغيير أسماء المتغيرات العامة (الـ HTML بينادي الدوال بأسمائها)، ولا خصائص الكائنات
// (مفاتيح البيانات والنسخ الاحتياطي)، ولا self-defending/debug-protection (ممكن يوقّفوا التطبيق).
// كل ملف ليه بادئة مختلفة للأسماء العامة اللي المشفّر بيضيفها، علشان الملفات اللي في نفس الصفحة ما تتعارضش.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const JavaScriptObfuscator = require('javascript-obfuscator');

const ROOT = process.argv[2];
if (!ROOT || !fs.statSync(ROOT).isDirectory()) { console.error('usage: obfuscate-web.js <www-dir>'); process.exit(2); }

const SKIP_DIRS = new Set(['tests', 'test', 'tools', 'android', 'node_modules', 'docs', '.github']);
const SKIP_FILE = /(^|\/)(service-worker|sw)\.js$|\.min\.js$/;   // الـ service workers: بتتسجّل بالاسم وبتتقرا لوحدها
const INLINE_MIN = 1500;   // سكربتات الـ HTML الصغيرة (تشغيل/إعدادات) بتفضل زي ما هي

function options(file) {
  const h = crypto.createHash('sha1').update(file).digest('hex');
  return {
    compact: true,
    target: 'browser',
    seed: parseInt(h.slice(0, 8), 16),
    identifierNamesGenerator: 'hexadecimal',
    identifiersPrefix: 'z' + h.slice(0, 6),
    renameGlobals: false,
    renameProperties: false,
    transformObjectKeys: false,
    stringArray: true,
    stringArrayThreshold: 0.75,
    stringArrayEncoding: ['base64'],
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayIndexShift: true,
    stringArrayWrappersCount: 1,
    stringArrayWrappersType: 'variable',
    splitStrings: false,
    numbersToExpressions: false,
    controlFlowFlattening: false,
    deadCodeInjection: false,
    selfDefending: false,
    debugProtection: false,
    disableConsoleOutput: false,
    unicodeEscapeSequence: false,
    simplify: true,
    sourceMap: false,
    ignoreImports: true,
  };
}

// جوه <script> في HTML: أي «</script» أو «<!--» في نص الكود الناتج لازم يتهرّب
const htmlSafe = code => code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

function obfuscate(code, file) {
  return JavaScriptObfuscator.obfuscate(code, options(file)).getObfuscatedCode();
}

let files = 0, inline = 0, before = 0, after = 0;
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    const rel = path.relative(ROOT, p).split(path.sep).join('/');
    if (ent.isDirectory()) { if (!SKIP_DIRS.has(ent.name)) walk(p); continue; }
    if (ent.name.endsWith('.js') && !SKIP_FILE.test(rel)) {
      const src = fs.readFileSync(p, 'utf8');
      const out = obfuscate(src, rel);
      fs.writeFileSync(p, out); files++; before += src.length; after += out.length;
    } else if (ent.name.endsWith('.html')) {
      const src = fs.readFileSync(p, 'utf8'); let n = 0;
      const out = src.replace(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi, (m, attrs, body) => {
        if (body.length < INLINE_MIN) return m;
        const type = (attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1];
        if (type && !/^(text|application)\/javascript$/i.test(type)) return m;   // JSON/قوالب ما بتتلمسش
        n++; return '<script' + attrs + '>' + htmlSafe(obfuscate(body, rel + '#' + n)) + '</script>';
      });
      if (n) { fs.writeFileSync(p, out); inline += n; before += src.length; after += out.length; }
    }
  }
}
walk(ROOT);
console.log(`obfuscated ${files} js files + ${inline} inline scripts (${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB)`);
