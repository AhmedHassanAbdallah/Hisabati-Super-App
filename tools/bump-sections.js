#!/usr/bin/env node
/*
 * رفع إصدار قسم (أو كل الأقسام) في كل الأماكن اللي لازم تتطابق:
 * service-worker.js + version.json + APP_VERSION في كود القسم (لو موجود).
 *   node tools/bump-sections.js 1.1.0 "ملاحظة" Plumbing HVAC …
 *   node tools/bump-sections.js --check        يتأكد إن الأرقام متطابقة في كل قسم وفي التطبيق نفسه
 * © 2026 أحمد حسن عبدالله
 */
const fs = require('fs'), path = require('path');
const TM = path.join(__dirname, '..', 'Trade-Modules');
const SW = /((?:SW_)?VERSION\s*=\s*)(["'])(\d+\.\d+\.\d+)\2/, APP = /(APP_VERSION\s*=\s*)(["'])(\d+\.\d+\.\d+)\2/;
const all = fs.readdirSync(TM).filter(d => fs.existsSync(path.join(TM, d, 'service-worker.js')));
const appFile = d => ['index.html', 'js/core.js', 'js/app.js'].map(f => path.join(TM, d, f)).find(f => fs.existsSync(f) && APP.test(fs.readFileSync(f, 'utf8')));
const versions = d => {
  const f = appFile(d);
  return { sw: fs.readFileSync(path.join(TM, d, 'service-worker.js'), 'utf8').match(SW)[3], json: JSON.parse(fs.readFileSync(path.join(TM, d, 'version.json'), 'utf8')).version, app: f ? fs.readFileSync(f, 'utf8').match(APP)[3] : null };
};
if (process.argv[2] === '--check') {
  let bad = 0;
  all.forEach(d => { const v = versions(d); if (v.sw !== v.json || (v.app && v.app !== v.sw)) { bad++; console.error(`✗ ${d}: service-worker ${v.sw} · version.json ${v.json} · APP_VERSION ${v.app}`); } });
  // إصدار التطبيق نفسه: version.json = Main-App/service-worker.js = الرقم اللي بيظهر في الأقسام الموحّدة (section.js)
  const R = path.join(__dirname, '..'), root = JSON.parse(fs.readFileSync(path.join(R, 'version.json'), 'utf8')).version;
  [['Main-App/service-worker.js', SW], ['Shared-Assets/section/section.js', /(SECTION_VERSION\s*=\s*)(["'])(\d+\.\d+\.\d+)\2/]].forEach(([f, re]) => {
    const v = (fs.readFileSync(path.join(R, f), 'utf8').match(re) || [])[3];
    if (v !== root) { bad++; console.error(`✗ ${f}: ${v} · version.json ${root}`); }
  });
  if (!bad) console.log(`✔ أرقام الإصدارات متطابقة في ${all.length} قسم والتطبيق ${root}`);
  process.exit(bad ? 1 : 0);
}
const [ver, note, ...dirs] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(ver || '') || !note || !dirs.length) { console.error('usage: bump-sections.js <x.y.z> "ملاحظة" <قسم …>'); process.exit(2); }
dirs.forEach(d => {
  const sub = (f, re) => { const s = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, s.replace(re, (m, a, q) => a + q + ver + q)); };
  sub(path.join(TM, d, 'service-worker.js'), SW);
  const f = appFile(d); if (f) sub(f, APP);
  const vf = path.join(TM, d, 'version.json'), raw = fs.readFileSync(vf, 'utf8'), v = JSON.parse(raw);
  v.version = ver; if ('date' in v) v.date = process.env.DATE || new Date().toISOString().slice(0, 10);
  if (Array.isArray(v.notes)) v.notes = [note].concat(v.notes.filter(n => n !== note));
  fs.writeFileSync(vf, JSON.stringify(v, null, 2) + (raw.endsWith('\n') ? '\n' : ''));
  console.log(d, '→', ver);
});
