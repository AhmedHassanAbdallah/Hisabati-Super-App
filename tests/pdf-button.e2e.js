/*
 * زرار «حفظ PDF» جنب زرار «طباعة» في كل المستندات القابلة للطباعة (الأقسام الـ 14 + نوتة العمال).
 *  - زرار الطباعة اسمه «طباعة» بس، و«حفظ PDF» جنبه في نفس الشريط.
 *  - «حفظ PDF» بيقول لتطبيق أندرويد يحفظ (HisabatiNative.armPdf) وبعدين بينده نفس دالة الطباعة بالظبط.
 *  - «طباعة» بتطبع عادي من غير ما تطلب PDF.
 *  - المستند نفسه ما بيتغيرش في الحالتين، والزرار ما بيظهرش في الطباعة.
 * usage: node tests/pdf-button.e2e.js http://127.0.0.1:8790/
 */
const { chromium } = require('playwright');
const { pageUrl, unified, pool } = require('./_sections.js');
const BASE = (process.argv[2] || 'http://127.0.0.1:8790/').replace(/\/?$/, '/');
let ok = 0, bad = 0;
const newCheck = log => (name, cond, info) => { if (cond) { ok++; log('  ✔ ' + name); } else { bad++; log('  ✘ ' + name + (info !== undefined ? '  →  ' + JSON.stringify(info) : '')); } };
const check = newCheck(l => console.log(l));
const C = {
  Electrical: () => { quickNewInvoice('items'); openSinglePagePreview(false); },
  Plumbing: () => { DB.docs.push(NORMALIZERS.docs({ id: 'd1', docType: 'invoice', number: 'INV-1', clientName: 'م. خالد', lines: [] })); settings.currentDocId = 'd1'; openDocPreview(false); },
  HVAC: () => { DB.docs.push(NORMALIZERS.docs({ id: 'd1', docType: 'invoice', number: 'INV-1', clientName: 'م. خالد', lines: [] })); settings.currentDocId = 'd1'; openDocPreview(false); },
  Painting: () => { quickNewInvoice('measure'); openProjectDoc('invoice'); },
  Flooring: () => { Store.db.customers.push({ id: 'c1', name: 'م. خالد' }); Docs.printStatement(Store.db.customers[Store.db.customers.length - 1]); },
  Gypsum: () => { DB().customers.push({ id: 'c1', name: 'م. خالد' }); makeStatement('c1'); },
  Plastering: () => { UI.S.db().clients.push({ id: 'c1', name: 'م. خالد' }); Docs.openDoc('statement', { cid: 'c1' }); },
  Metalwork: () => { const A = window.MetalApp; A.db.customers.push({ id: 'c1', name: 'م. خالد', phone: '010' }); A.db.jobs.push({ id: 'j1', number: 'MTL-0001', customerId: 'c1', title: '', date: '2026-11-22', items: [], materials: [], consumables: [], payments: [], discount: {} }); A.openPreview({ doc: 'invoice', jobId: 'j1' }); },
  Carpentry: () => { const A = window.CarpApp; A.db.customers.push({ id: 'c1', name: 'م. خالد', phone: '010' }); A.db.jobs.push({ id: 'j1', number: 'CRP-0001', customerId: 'c1', title: '', date: '2026-11-22', status: 'active', items: [], costs: [], payments: [], discount: {} }); A.openPreview({ doc: 'invoice', jobId: 'j1' }); },
  Masonry: () => { const A = window.MasonApp; A.db.customers.push({ id: 'c1', name: 'م. خالد', phone: '010' }); A.db.jobs.push({ id: 'j1', number: 'BLD-0001', customerId: 'c1', title: '', date: '2026-11-22', status: 'active', items: [], costs: [], payments: [], discount: {} }); A.openPreview({ doc: 'invoice', jobId: 'j1' }); },
  LowCurrent: () => { const A = window.LowApp; A.db.customers.push({ id: 'c1', name: 'م. خالد', phone: '010' }); A.db.jobs.push({ id: 'j1', number: 'LC-0001', customerId: 'c1', title: '', date: '2026-11-22', status: 'active', items: [], costs: [], payments: [], discount: {} }); A.openPreview({ doc: 'invoice', jobId: 'j1' }); },
  Aluminium: () => { const A = window.AluApp; A.db.customers.push({ id: 'c1', name: 'م. خالد', phone: '010' }); A.db.jobs.push({ id: 'j1', number: 'ALU-0001', customerId: 'c1', title: '', date: '2026-11-22', status: 'active', items: [], costs: [], payments: [], discount: {} }); A.openPreview({ doc: 'invoice', jobId: 'j1' }); },
  Marble: () => { const A = window.MarbleApp; A.db.customers.push({ id: 'c1', name: 'م. خالد', phone: '010' }); A.db.jobs.push({ id: 'j1', number: 'MRB-0001', customerId: 'c1', title: '', date: '2026-11-22', status: 'active', items: [], costs: [], payments: [], discount: {} }); A.openPreview({ doc: 'invoice', jobId: 'j1' }); },
  Automotive: () => { const A = window.AutoApp; A.db.customers.push({ id: 'c1', name: 'م. خالد', phone: '010' }); A.db.vehicles.push({ id: 'v1', customerId: 'c1', cls: 'car', make: 'تويوتا', model: 'كورولا', plate: 'أ ب ج 123' }); A.db.jobs.push({ id: 'j1', number: 'WO-0001', customerId: 'c1', vehicleId: 'v1', date: '2026-11-25', status: 'repair', labor: [], parts: [], outside: [], costs: [], payments: [], findings: [], recs: [], checkin: {}, next: {}, discount: {} }); A.openPreview({ doc: 'invoice', jobId: 'j1' }); },
};
const INIT = () => {
  window.__azLog = [];
  window.HisabatiNative = { armPdf: () => window.__azLog.push('arm') };
  window.print = () => window.__azLog.push('print');
};
(async () => {
  const b = await chromium.launch();
  // الأقسام بشكلها القديم + نفس خطوات الكهرباء على الـ 13 قسم الموحّدين
  await pool(Object.entries(Object.assign({}, C, unified(C.Electrical))), async ([sec, fn], log) => {
    const check = newCheck(log); log('\n[' + sec + ']');
    const ctx = await b.newContext({ viewport: { width: 360, height: 780 } });
    await ctx.addInitScript(INIT);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(pageUrl(BASE, sec)); await p.waitForTimeout(1200);
    await p.evaluate(() => { const o = document.querySelector('.azg-root'); if (o) o.remove(); });
    await p.evaluate(fn); await p.waitForTimeout(900);
    const info = await p.evaluate(() => {
      const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
      const pdf = [...document.querySelectorAll('.tb-pdf, [data-pdf]')].find(vis);
      const prt = pdf && (pdf.getAttribute('data-az-pdf') ? document.querySelector(pdf.getAttribute('data-az-pdf')) : pdf.parentNode.querySelector('.tb-print:not(.tb-pdf), [data-print]'));
      const old = [...document.querySelectorAll('button')].filter(vis).map(x => x.textContent.trim()).filter(t => /طباعة \/ (PDF|حفظ)/.test(t));
      const r = pdf ? pdf.getBoundingClientRect() : null, rp = prt ? prt.getBoundingClientRect() : null;
      const sheet = document.querySelector('#printSheet, .print-sheet, #singlePage, .sp-page, #invoicePreview, #docSheet') ;
      return { pdf: pdf && pdf.textContent.trim(), prt: prt && prt.textContent.trim(), same: !!(pdf && prt && pdf.parentNode === prt.parentNode),
        inView: !!(r && rp && r.left >= 0 && r.right <= innerWidth && rp.left >= 0 && rp.right <= innerWidth && Math.abs(r.top - rp.top) < 4), old,
        doc: sheet ? sheet.innerHTML.length : 0 };
    });
    check('زرار الطباعة اسمه «طباعة» بس', info.prt === 'طباعة', info.prt);
    check('زرار «حفظ PDF» ظاهر جنبه في نفس الشريط', info.pdf === 'حفظ PDF' && info.same, info);
    check('الزرارين جوه الشاشة وفي نفس السطر (عرض 360)', info.inView, info);
    check('مفيش زرار لسه مكتوب عليه «طباعة / PDF»', info.old.length === 0, info.old);
    const snap = () => p.evaluate(() => { const s = document.querySelector('#printSheet, .print-sheet, #singlePage, .sp-page, #invoicePreview'); return s ? s.innerHTML : document.body.innerHTML.length; });
    const before = await snap();
    await p.evaluate(() => { window.__azLog.length = 0; [...document.querySelectorAll('.tb-pdf, [data-pdf]')].find(el => el.getBoundingClientRect().width > 0).click(); });
    await p.waitForTimeout(700);
    const l1 = await p.evaluate(() => window.__azLog.slice());
    check('«حفظ PDF» طلب الحفظ وبعدين نده نفس الطباعة', JSON.stringify(l1) === '["arm","print"]', l1);
    await p.evaluate(() => { window.__azLog.length = 0; const pdf = [...document.querySelectorAll('.tb-pdf, [data-pdf]')].find(el => el.getBoundingClientRect().width > 0);
      const prt = pdf.getAttribute('data-az-pdf') ? document.querySelector(pdf.getAttribute('data-az-pdf')) : pdf.parentNode.querySelector('.tb-print:not(.tb-pdf), [data-print]'); prt.click(); });
    await p.waitForTimeout(700);
    const l2 = await p.evaluate(() => window.__azLog.slice());
    check('«طباعة» بتطبع عادي من غير PDF', JSON.stringify(l2) === '["print"]', l2);
    const after = await snap();
    check('المستند ما اتغيرش', before === after, [typeof before === 'string' ? before.length : before, typeof after === 'string' ? after.length : after]);
    await p.emulateMedia({ media: 'print' });
    const hidden = await p.evaluate(() => [...document.querySelectorAll('.tb-pdf')].every(el => getComputedStyle(el).display === 'none' || el.getBoundingClientRect().width === 0));
    check('زرار «حفظ PDF» مش بيظهر في الطباعة', hidden);
    check('من غير أخطاء JavaScript', errs.length === 0, errs);
    await ctx.close();
  });

  console.log('\n[نوتة العمال]');
  {
    const ctx = await b.newContext({ viewport: { width: 360, height: 780 } });
    await ctx.addInitScript(INIT);
    const p = await ctx.newPage();
    await p.goto(`${BASE}Trade-Modules/Metalwork/`); await p.waitForTimeout(1200);
    await p.evaluate(() => { const o = document.querySelector('.azg-root'); if (o) o.remove(); ArzoqiCrew.open({ key: 'job:t1', name: 'عميل تجربة', sec: 'الحدادة' }); });
    await p.waitForTimeout(500);
    const labels = await p.evaluate(() => [...document.querySelectorAll('.azc-bar .azc-ib')].map(x => x.getAttribute('aria-label')));
    check('في النوتة: «طباعة» و«حفظ PDF» جنب بعض', labels.includes('طباعة') && labels.includes('حفظ PDF') && labels.indexOf('حفظ PDF') === labels.indexOf('طباعة') + 1, labels);
    await p.evaluate(() => { window.__azLog.length = 0; document.querySelector('.azc-bar [data-act="pdf"]').click(); });
    await p.waitForTimeout(400);
    const l = await p.evaluate(() => window.__azLog.slice());
    check('«حفظ PDF» في النوتة طلب الحفظ وبعدين طبع', JSON.stringify(l) === '["arm","print"]', l);
    await ctx.close();
  }
  await b.close();
  console.log(`\nالنتيجة: ${ok} نجح · ${bad} فشل`);
  process.exit(bad ? 1 : 0);
})();
