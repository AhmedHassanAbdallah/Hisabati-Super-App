/*
 * الإعدادات في الواجهة الرئيسية (2.9.6): اللغة، الحساب، النسخ الاحتياطي (درايف + ملف على الموبايل)،
 * استعادة ضبط المصنع بتحذير، والرجوع من نسخة بعدها، وصفحة «عن المطوّر».
 * usage: node tests/settings.e2e.js http://127.0.0.1:8790/
 */
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const BASE = (process.argv[2] || 'http://127.0.0.1:8790/').replace(/\/?$/, '/');
const HOME = BASE + 'Main-App/';
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) { ok++; console.log('  ✔ ' + name); } else { bad++; console.log('  ✘ ' + name + (info !== undefined ? '  →  ' + JSON.stringify(info) : '')); } };

// بيانات تجربة في أكتر من قسم + صور (IndexedDB) + بياناتي
const SEED = () => {
  localStorage.setItem('hmetal_db_v1', JSON.stringify({ customers: [{ id: 'c1', name: 'عميل الحدادة' }] }));
  localStorage.setItem('ahmed_elec_invoices_v7', JSON.stringify([{ id: 'i1', client: 'عميل الكهرباء' }]));
  localStorage.setItem('arzaqi_profile_v1', JSON.stringify({ name: 'ورشة التجربة', phone: '0100' }));
  localStorage.setItem('arzaqi_guide_v1', JSON.stringify({ electrical: { v: 1 } }));
  localStorage.setItem('hisabati_super_theme_v1', 'dark');
  return new Promise(res => {
    const r = indexedDB.open('hmar_media', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('media');
    r.onsuccess = () => { const db = r.result; const tx = db.transaction('media', 'readwrite'); tx.objectStore('media').put('data:image/png;base64,AAAA', 'p1'); tx.oncomplete = () => { db.close(); res(); }; };
  });
};
const STATE = () => new Promise(res => {
  const keys = Object.keys(localStorage).sort();
  const r = indexedDB.open('hmar_media');
  r.onsuccess = () => {
    const db = r.result;
    if (!db.objectStoreNames.contains('media')) { db.close(); indexedDB.deleteDatabase('hmar_media'); return res({ keys, img: null }); }
    const g = db.transaction('media').objectStore('media').get('p1');
    g.onsuccess = () => { db.close(); res({ keys, img: g.result || null }); };
  };
  r.onupgradeneeded = () => {}; r.onerror = () => res({ keys, img: null });
});

(async () => {
  const b = await chromium.launch();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'azset-'));

  console.log('\n[1] فتح الإعدادات واللغة');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(HOME); await p.waitForTimeout(900);
    await p.click('#settingsBtn'); await p.waitForTimeout(500);
    check('زرار الإعدادات في الرئيسية بيفتح الإعدادات', await p.evaluate(() => document.querySelector('#settingsSheet').classList.contains('open')));
    const t = await p.evaluate(() => document.querySelector('#settingsBody').innerText);
    check('اللغة: العربية (ومعاها ملاحظة إن لغات تانية جاية)', /العربية/.test(t) && /لغات تانية/.test(t));
    check('فيها الحساب والنسخ الاحتياطي (درايف + الموبايل) وضبط المصنع وعن المطوّر',
      ['الحساب', 'على جوجل درايف', 'على الموبايل', 'استعادة ضبط المصنع', 'عن المطوّر'].every(x => t.includes(x)));
    check('من غير تسجيل دخول: زرار تسجيل الدخول بجوجل ظاهر', await p.isVisible('#settingsBody [data-act="signin"]'));
    await p.goBack(); await p.waitForTimeout(400);
    check('زرار الرجوع بيقفل الإعدادات', !(await p.evaluate(() => document.querySelector('#settingsSheet').classList.contains('open'))));
    await p.click('#menuBtn'); await p.waitForTimeout(400);
    await p.click('#drawer [data-goto="settings"]'); await p.waitForTimeout(500);
    check('الإعدادات بتتفتح من القائمة كمان', await p.evaluate(() => document.querySelector('#settingsSheet').classList.contains('open')));

    console.log('\n[2] عن المطوّر');
    await p.click('#settingsBody [data-act="open-dev"]'); await p.waitForTimeout(500);
    const dev = await p.evaluate(() => ({
      wa: [...document.querySelectorAll('#devBody a.dv-btn.wa')].map(a => a.getAttribute('href')),
      fb: (document.querySelector('#devBody a.dv-btn.fb') || {}).href || '',
      txt: document.querySelector('#devBody').innerText
    }));
    check('رقمين الواتساب: القديم الأول والجديد +201017452196 التاني', JSON.stringify(dev.wa) === JSON.stringify(['https://wa.me/201015421255', 'https://wa.me/201017452196']), dev.wa);
    check('صفحة فيسبوك الرسمية', /facebook\.com/.test(dev.fb), dev.fb);
    check('رسالة الدعاء (فضلاً لا أمراً)', /ادعيلي ولأسرتي|تدعيلي ولأسرتي/.test(dev.txt) && /فضلاً لا أمراً/.test(dev.txt));
    check('الأرقام ظاهرة', dev.txt.includes('+20 101 542 1255') && dev.txt.includes('+20 101 745 2196'));
    await p.goBack(); await p.waitForTimeout(400);
    check('الرجوع من «عن المطوّر» بيرجّع للإعدادات', await p.evaluate(() => document.querySelector('#settingsSheet').classList.contains('open') && !document.querySelector('#devSheet').classList.contains('open')));
    check('من غير أخطاء JavaScript', errs.length === 0, errs);
    await ctx.close();
  }

  console.log('\n[3] نسخة على الموبايل ← ضبط المصنع ← رجوع البيانات من الملف');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(HOME); await p.evaluate(SEED); await p.reload(); await p.waitForTimeout(900);
    const before = await p.evaluate(STATE);
    check('بيانات التجربة موجودة', before.keys.includes('hmetal_db_v1') && before.img === 'data:image/png;base64,AAAA', before);

    await p.click('#settingsBtn'); await p.waitForTimeout(500);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#settingsBody [data-act="phone-backup"]')]);
    const file1 = path.join(tmp, 'b1.json'); await dl.saveAs(file1);
    const snap = JSON.parse(fs.readFileSync(file1, 'utf8'));
    check('«احفظ نسخة» نزّل ملف نسخة باسم واضح', /^Arzoqi-backup \d{4}-\d\d-\d\d \d\d\.\d\d\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    check('الملف فيه بيانات الأقسام والصور وبياناتي', snap.format === 'hisabati-super-backup' && snap.localStorage.hmetal_db_v1 && snap.localStorage.arzaqi_profile_v1 && (snap.indexedDB.hmar_media || []).length === 1);
    await p.waitForTimeout(300);
    check('الإعدادات بتقول آخر نسخة على الموبايل', /آخر نسخة على الموبايل/.test(await p.evaluate(() => document.querySelector('#settingsBody').innerText)));

    // التحذير
    await p.evaluate(() => document.querySelector('#settingsBody').scrollTop = 99999);
    await p.click('#settingsBody [data-act="factory-reset"]'); await p.waitForTimeout(300);
    const dlg = await p.evaluate(() => ({ shown: !document.querySelector('#resetDlg').hidden, txt: document.querySelector('#resetDlg').innerText, dis: document.querySelector('#resetYes').disabled, bk: document.querySelector('#resetBackup').checked }));
    check('رسالة تحذير شديدة قبل المسح', dlg.shown && /تحذير مهم جداً/.test(dlg.txt) && /نهائياً/.test(dlg.txt), dlg.txt.slice(0, 80));
    check('التحذير بيقول إيه اللي مش هيتمسح (درايف والتنزيلات)', /مش/.test(dlg.txt) && /جوجل درايف/.test(dlg.txt) && /التنزيلات/.test(dlg.txt));
    check('زرار المسح مقفول لحد ما يكتب «مسح»، و«احفظ نسخة الأول» متعلّم', dlg.dis && dlg.bk);
    await p.fill('#resetWord', 'مس'); check('كلمة ناقصة: لسه مقفول', await p.evaluate(() => document.querySelector('#resetYes').disabled));
    await p.click('#resetNo'); await p.waitForTimeout(300);
    const kept = (await p.evaluate(STATE)).keys;
    check('«إلغاء» ما مسحش حاجة', before.keys.every(k => kept.includes(k)), kept);

    // ضبط المصنع (مع نسخة قبلها)
    await p.click('#settingsBody [data-act="factory-reset"]'); await p.waitForTimeout(300);
    await p.fill('#resetWord', 'مسح');
    check('بعد كتابة «مسح» الزرار اشتغل', !(await p.evaluate(() => document.querySelector('#resetYes').disabled)));
    const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('#resetYes')]);
    const file2 = path.join(tmp, 'b2.json'); await dl2.saveAs(file2);
    check('اتعملت نسخة على الموبايل قبل المسح', JSON.parse(fs.readFileSync(file2, 'utf8')).localStorage.hmetal_db_v1 !== undefined);
    await p.waitForURL(u => true); await p.waitForTimeout(2500);
    const after = await p.evaluate(STATE);
    const left = after.keys.filter(k => /^(hmetal_|ahmed_elec_|arzaqi_|hisabati_super_theme)/.test(k));
    check('كل بيانات الأقسام وبياناتي والإعدادات اتمسحت', left.length === 0, after.keys);
    check('الصور (IndexedDB) اتمسحت', after.img === null);
    const welcome = await p.evaluate(() => !document.querySelector('#confirm').hidden && document.querySelector('#confirmTitle').textContent);
    check('بعد المسح: رسالة «تم ضبط المصنع» وإزاي ترجّع البيانات', /تم ضبط المصنع/.test(welcome || ''), welcome);
    await p.click('#confirmYes'); await p.waitForTimeout(500);
    check('«افتح الإعدادات» بيفتحها', await p.evaluate(() => document.querySelector('#settingsSheet').classList.contains('open')));

    // ملف غلط
    const badf = path.join(tmp, 'bad.json'); fs.writeFileSync(badf, '{"hello":1}');
    await p.setInputFiles('#restoreFile', badf); await p.waitForTimeout(500);
    check('ملف مش نسخة: رسالة ومفيش تأكيد', /مش نسخة احتياطية سليمة/.test(await p.textContent('#toast')) && await p.evaluate(() => document.querySelector('#confirm').hidden));

    // الرجوع من الملف
    await p.setInputFiles('#restoreFile', file2); await p.waitForTimeout(500);
    check('رجّع من ملف: بيسأل الأول', /ترجّع النسخة دي/.test(await p.textContent('#confirmTitle')));
    await p.click('#confirmYes'); await p.waitForTimeout(3000);
    const back = await p.evaluate(STATE);
    check('البيانات رجعت كلها من الملف (الأقسام + الصور + بياناتي)', ['hmetal_db_v1', 'ahmed_elec_invoices_v7', 'arzaqi_profile_v1'].every(k => back.keys.includes(k)) && back.img === 'data:image/png;base64,AAAA', back);
    check('من غير أخطاء JavaScript', errs.length === 0, errs);
    await ctx.close();
  }

  console.log('\n[4] جوه تطبيق أندرويد: النسخة بتروح لجسر الحفظ (التنزيلات ← Arzoqi)');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { window.__saved = []; window.HesabatyApp = { saveFile: (n, m, t) => window.__saved.push([n, m, t.length]) }; });
    const p = await ctx.newPage();
    await p.goto(HOME); await p.evaluate(SEED); await p.reload(); await p.waitForTimeout(900);
    await p.click('#settingsBtn'); await p.waitForTimeout(400);
    await p.click('#settingsBody [data-act="phone-backup"]'); await p.waitForTimeout(800);
    const s = await p.evaluate(() => window.__saved);
    check('saveFile اتنده بملف JSON (اسم عربي في التطبيق)', s.length === 1 && /^أرزقي - نسخة احتياطية .+\.json$/.test(s[0][0]) && s[0][1] === 'application/json' && s[0][2] > 100, s);
    await ctx.close();
  }

  await b.close();
  console.log(`\nالنتيجة: ${ok} نجح · ${bad} فشل`);
  process.exit(bad ? 1 : 0);
})();
