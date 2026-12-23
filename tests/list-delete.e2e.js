/*
 * زرار الحذف المباشر (السلة الحمرا) على كروت القوايم في الأقسام: المشاريع/الحسابات/أوامر الشغل، الفواتير والمستندات،
 * المركبات، وكشوف الخامات والملاحظات في النقاشة — دوسة على السلة ← تأكيد ← العنصر يتمسح ونفضل في نفس الصفحة.
 * (زرار حذف العميل من قايمة العملاء ليه اختبار في كل قسم من 3.0.6)
 * usage: node tests/list-delete.e2e.js http://127.0.0.1:8790/
 */
const { chromium } = require('playwright');
const { UNIFIED, pageUrl, pool } = require('./_sections.js');
const BASE = (process.argv[2] || 'http://127.0.0.1:8790/').replace(/\/?$/, '/');
const nativeJob = (app, extra) => `(() => { const A = window.${app}; A.db.customers.push({ id: 'c1', name: 'م. خالد' }); ['j1','j2'].forEach((id, i) => A.db.jobs.push(Object.assign({ id, number: 'N-' + i, customerId: 'c1', title: 'شغلانة ' + i, date: '2026-12-01', status: 'active', items: [], costs: [], materials: [], consumables: [], payments: [], discount: {}, labor: [], parts: [], outside: [], findings: [], recs: [], checkin: {}, next: {} }, ${extra || '{}'}))); })()`;
const CASES = [
  { sec: 'Painting', what: 'مشروع', setup: "quickNewInvoice('measure'); quickNewInvoice('measure'); switchView('docs'); setDocsTab('inv')", sel: '[data-pdel]', count: 'appData.invoices.length' },
  { sec: 'Painting', what: 'كشف خامات', setup: "matLists.push(...normalizeMatLists([{ id: 'm1', clientName: 'كشف 1', items: [] }, { id: 'm2', clientName: 'كشف 2', items: [] }])); saveMatLists(); switchView('docs'); setDocsTab('mat')", sel: '[data-mdel]', count: 'matLists.length' },
  { sec: 'Painting', what: 'ملاحظة', setup: "notes.push(...normalizeNotes([{ id: 'n1', kind: 'note', title: 'ملاحظة 1', body: 'x' }, { id: 'n2', kind: 'note', title: 'ملاحظة 2', body: 'y' }])); saveNotes(); switchView('docs'); setDocsTab('notes')", sel: '[data-ndel]', count: 'notes.length' },
  ...['HVAC', 'Plumbing'].map(sec => ({ sec, what: 'مستند', setup: "['d1','d2'].forEach((id, i) => DB.docs.push(NORMALIZERS.docs({ id, docType: 'invoice', number: 'INV-' + i, clientName: 'م. خالد', lines: [] }))); saveAll(); switchView('docs')", sel: '[data-ddel]', count: 'DB.docs.length' })),
  { sec: 'Plumbing', what: 'مشروع', setup: "['p1','p2'].forEach((id, i) => DB.projects.push(NORMALIZERS.projects({ id, name: 'شقة ' + i, status: 'new' }))); saveAll(); openPage('projects')", sel: '[data-pjdel]', count: 'DB.projects.length' },
  { sec: 'Flooring', what: 'مشروع', setup: "['p1','p2'].forEach((id, i) => Store.db.projects.push({ id, name: 'شقة ' + i, items: [] })); Store.save(); App.switchView('projects')", sel: '[data-delproject]', count: 'Store.db.projects.length' },
  { sec: 'Gypsum', what: 'مشروع', setup: "['p1','p2'].forEach((id, i) => DB().projects.push({ id, name: 'شقة ' + i, items: [], additions: [], discount: 0, status: 'active', created: '2026-12-01' })); persist(); switchView('projects')", sel: '#projList .az-cust-del', count: 'DB().projects.length' },
  { sec: 'Plastering', what: 'مشروع', setup: "UI.S.newProject({ name: 'شقة 1' }); UI.S.newProject({ name: 'شقة 2' }); UI.go('projects')", sel: '[data-act="delProjectRow"]', count: 'UI.S.db().projects.filter(p => !p.scratch).length' },
  ...[['Metalwork', 'MetalApp'], ['Carpentry', 'CarpApp'], ['Masonry', 'MasonApp'], ['LowCurrent', 'LowApp'], ['Aluminium', 'AluApp'], ['Marble', 'MarbleApp'], ['Automotive', 'AutoApp']].map(([sec, app]) =>
    ({ sec, what: 'حساب/مشروع', setup: nativeJob(app) + "; document.getElementById('navBtn-jobs').click()", sel: '[data-act="delJob"][data-jid]', count: `window.${app}.db.jobs.length` })),
  { sec: 'Automotive', what: 'مركبة', setup: "(() => { const A = window.AutoApp; A.db.customers.push({ id: 'c1', name: 'م. خالد' }); A.db.vehicles.push({ id: 'v1', customerId: 'c1', cls: 'car', make: 'تويوتا', model: 'كورولا', plate: '123' }, { id: 'v2', customerId: 'c1', cls: 'car', make: 'هيونداي', model: 'إلنترا', plate: '456' }); document.getElementById('navBtn-vehicles').click(); })()", sel: '[data-act="delVeh"][data-vid]', count: 'window.AutoApp.db.vehicles.length' }
];
// الأقسام الموحّدة: نفس خطوات الكهرباء
['Electrical', ...UNIFIED.map(d => d + '/app.html')].forEach(sec => CASES.push(
  { sec, what: 'فاتورة', setup: "quickNewInvoice('points'); quickNewInvoice('points'); switchView('docs'); setDocsTab('inv')", sel: '#invoiceList .card-del', count: 'appData.invoices.length' },
  { sec, what: 'كشف خامات', setup: "matLists.push(...normalizeMatLists([{ id: 'm1', clientName: 'كشف 1', items: [] }, { id: 'm2', clientName: 'كشف 2', items: [] }])); saveMatLists(); switchView('docs'); setDocsTab('mat')", sel: '#matListBox .card-del', count: 'matLists.length' }));
let passed = 0, failed = 0;
(async () => {
  const b = await chromium.launch();
  await pool(CASES, async (c, log) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('arzaqi_guide_off', '1'); } catch (e) {} });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(pageUrl(BASE, c.sec)); await p.waitForTimeout(1200);
    let why = '', ok = false;
    try {
      await p.evaluate(s => (0, eval)(s), c.setup); await p.waitForTimeout(700);
      const before = await p.evaluate(s => (0, eval)(s), c.count);
      const btn = p.locator(c.sel + ':visible');
      const n = await btn.count();
      if (!n) why = 'no trash button';
      else {
        const box = await btn.first().boundingBox();
        await btn.first().click(); await p.waitForTimeout(500);
        const yes = p.locator('#appConfirmYesBtn:visible, #confirmYes:visible, #dlgYes:visible, .confirm-yes:visible, [data-f="yes"]:visible, .dlg .btn-danger:visible, .sheet.open .btn-danger:visible, .ask-yes:visible');
        if (await yes.count()) await yes.first().click(); else why = 'no confirm dialog';
        await p.waitForTimeout(700);
        const after = await p.evaluate(s => (0, eval)(s), c.count);
        const still = await p.locator(c.sel + ':visible').count();
        ok = !why && after === before - 1 && still === n - 1 && box.x >= 0 && box.x + box.width <= 390;
        why = why || `before=${before} after=${after} buttons ${n}→${still}`;
      }
    } catch (e) { why = 'error ' + e.message.split('\n')[0]; }
    if (errs.length) { ok = false; why += ' errs=' + errs.join(' | '); }
    log((ok ? '  ✔ ' : '  ✘ ') + c.sec + ': حذف ' + c.what + ' من الكارت — ' + why);
    ok ? passed++ : failed++;
    await ctx.close();
  });
  await b.close();
  console.log(`\nالنتيجة: ${passed} نجح · ${failed} فشل`);
  process.exit(failed ? 1 : 0);
})();
