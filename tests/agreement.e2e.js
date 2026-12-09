/*
 * «بند اتفاق» الاختياري في الفواتير النهائية (Shared-Assets/brand/invoice.js) — في كل الأقسام الـ 14.
 *  - بيظهر بس في الفواتير اللي ليها حساب (مش عروض الأسعار/المقايسات ولا كشوف الحساب)، ومقفول افتراضيًا.
 *  - لما يتفعل: المبلغ الكامل والمدفوع والباقي بالحروف، تاريخ السداد وآخر ميعاد، والنص بيتعدّل وبيتحفظ لكل فاتورة.
 *  - أدوات التحكم ما بتتطبعش، والبند نفسه بيتطبع بس لو متفعّل.
 * usage: node tests/agreement.e2e.js http://127.0.0.1:8790/
 */
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://127.0.0.1:8790/').replace(/\/?$/, '/');
const B = BASE + 'Trade-Modules/Metalwork/index.html';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✔ ' : '  ✘ ') + m); if (!c) fails++; };
const src = require('fs').readFileSync(require('path').join(__dirname, 'pdf-button.e2e.js'), 'utf8');
const C = eval('(' + src.slice(src.indexOf('const C = {') + 10, src.indexOf('};\nconst INIT') + 1) + ')');
const FORCE = () => {
  const wrap = () => { const A = window.ArzaqiInvoice; if (!A || A.__w) return !!A; const o = A.render; A.render = m => { m = Object.assign({}, m); m.billable = true; m.docKey = 'tst:' + String(m.docKey).replace(/^statement:/, ''); m.totals = Object.assign({}, m.totals, { total: 12500, paid: 5000 }); return o(m); }; A.__w = 1; return true; };
  const wrap2 = () => { const A = window.ArzaqiInvoice; if (!A || A.__w2) return; const o = A.wrapSheet; A.wrapSheet = (sh, m) => o(sh, Object.assign({}, m, { totals: Object.assign({}, m.totals, { total: 12500, paid: 5000 }) })); A.__w2 = 1; };
  setInterval(wrap2, 5);
  if (!wrap()) { const t = setInterval(() => { if (wrap()) clearInterval(t); }, 5); }
  window.print = () => {};
};
Object.assign(C, {
  Flooring: () => { Store.db.customers.push({ id: 'c1', name: 'م. خالد' }); Docs.printDoc({ id: 'fd1', type: 'labor', number: 'F-1', date: '2026-12-09', customerId: 'c1', rows: [], payments: [] }); },
  Gypsum: () => { openPrint({ id: 'g1', type: 'labor_inv', number: 1, date: '2026-12-09', doc: { rows: [], totals: { subtotal: 12500 } }, client: { name: 'م. خالد' } }); },
  Plastering: () => { const S = UI.S; S.db().clients.push({ id: 'c1', name: 'م. خالد' }); const pr = S.newProject({ clientId: 'c1' }); Docs.openDoc('inv_full', { pid: pr.id }); },
});
(async () => {
  const b = await chromium.launch();
  {
  const p = await (await b.newContext({ viewport: { width: 900, height: 1200 }, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(B); await p.waitForTimeout(1200);
  const mk = (o) => p.evaluate((o) => {
    let h = document.getElementById('tstHost'); if (!h) { h = document.createElement('div'); h.id = 'tstHost'; h.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;overflow:auto;padding:10px'; document.body.appendChild(h); }
    const sym = o.sym || 'ج.م'; delete o.sym; const money = v => Number(v).toLocaleString('en-US') + ' ' + sym;
    h.innerHTML = ArzaqiInvoice.render(Object.assign({ section: 'tst', docKey: 'inv:1', docLabel: 'فاتورة', number: 'INV-1', date: '2026-12-09', billable: true, currency: 'جنيه مصري (ج.م)',
      business: { name: 'أحمد للحدادة' }, client: { name: 'محمود علي' }, bodyHTML: '<p>بنود</p>', totals: { lines: [['المصنعية', 12500]], total: 12500, paid: 5000 }, money }, o));
  }, o);
  await mk({});
  ok(await p.locator('.az-agree-ui').count() === 1, 'toggle shown on billable invoice');
  ok(!(await p.locator('.az-agree').isVisible()), 'clause hidden by default');
  await p.locator('[data-az-agree-on]').check();
  ok(await p.locator('.az-agree').isVisible(), 'clause visible after toggle');
  let t = await p.locator('.az-agree-txt').innerText();
    ok(t.includes('اثنا عشر ألفًا وخمسمائة جنيه مصري') && t.includes('خمسة آلاف جنيه مصري') && t.includes('سبعة آلاف وخمسمائة جنيه مصري'), 'amounts in words');
  ok(t.includes('٩ ديسمبر سنة ٢٠٢٦') && t.includes('……'), 'default paid date = invoice date, due blank');
  await p.locator('[data-az-agree-f="dueDate"]').fill('2027-11-16');
  t = await p.locator('.az-agree-txt').innerText();
  ok(t.includes('في موعد أقصاه ١٦ نوفمبر سنة ٢٠٢٧'), 'due date applied');
  ok(await p.locator('.az-side .az-sign').isHidden(), 'side signature hidden when clause on');
  // re-render keeps state
  await mk({}); t = await p.locator('.az-agree-txt').innerText();
  ok(await p.locator('.az-agree').isVisible() && t.includes('١٦ نوفمبر'), 'state persisted across re-render');
  // edit text
  await p.locator('.az-agree-txt').click(); await p.keyboard.press('Control+End'); await p.keyboard.type(' شرط إضافي.');
  await mk({}); t = await p.locator('.az-agree-txt').innerText();
  ok(t.endsWith('شرط إضافي.'), 'custom text persisted');
  ok(await p.locator('.az-agree-stale').isHidden(), 'no stale warning while amounts same');
  await mk({ totals: { lines: [['المصنعية', 13000]], total: 13000, paid: 5000 } });
  ok(await p.locator('.az-agree-stale').isVisible(), 'stale warning when amounts change');
  await p.locator('[data-az-agree-reset]').click();
  t = await p.locator('.az-agree-txt').innerText();
  ok(!t.includes('شرط إضافي') && t.includes('ثلاثة عشر ألف جنيه'), 'reset regenerates text');
  ok(await p.locator('.az-agree-stale').isHidden(), 'stale warning gone after reset');
  // print
  await p.emulateMedia({ media: 'print' });
  ok(await p.locator('.az-agree-ui').isHidden() && await p.locator('.az-agree').isVisible(), 'print: controls hidden, clause printed');
    await p.emulateMedia({ media: 'screen' });
    // off → not printed
  await p.locator('[data-az-agree-on]').uncheck();
  await p.emulateMedia({ media: 'print' });
  ok(await p.locator('.az-agree').isHidden() && await p.locator('.az-side .az-sign').isVisible(), 'off: clause not printed, side signatures back');
  await p.emulateMedia({ media: 'screen' });
  // variants
  await p.locator('[data-az-agree-on]').check();
  await mk({ docKey: 'inv:2', totals: { lines: [], total: 3000, paid: 3000 } }); await p.locator('[data-az-agree-on]').check();
  t = await p.locator('.az-agree-txt').innerText(); ok(t.includes('تم سداد كامل المبلغ') && !(await p.locator('[data-az-agree-f="dueDate"]').count()), 'fully paid variant');
  await mk({ docKey: 'inv:3', totals: { lines: [], total: 3000, paid: 0 } }); await p.locator('[data-az-agree-on]').check();
  t = await p.locator('.az-agree-txt').innerText(); ok(t.includes('ولم يتم سداد أي مبلغ'), 'nothing paid variant');
  await mk({ docKey: 'inv:4', currency: '', sym: 'ر.س', totals: { lines: [], total: 1500.5, paid: 0 } }); await p.locator('[data-az-agree-on]').check();
  t = await p.locator('.az-agree-txt').innerText(); ok(t.includes('ألف وخمسمائة ريال سعودي وخمسون هللةً'), 'currency from money() symbol');
  // excluded docs
  await mk({ docKey: 'quote:1', billable: false }); ok(await p.locator('.az-agree-ui').count() === 0, 'no toggle on quote');
  await mk({ docKey: 'statement:c1' }); ok(await p.locator('.az-agree-ui').count() === 0, 'no toggle on statement');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  }
  for (const [sec, fn] of Object.entries(C)) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(FORCE);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'Trade-Modules/' + sec + '/'); await p.waitForTimeout(1100);
    await p.evaluate(f => (0, eval)('(' + f + ')')(), fn.toString()); await p.waitForTimeout(900);
    const why = []; let ok = true;
    const tg = p.locator('[data-az-agree-on]:visible');
    if (!(await tg.count())) { ok = false; why.push('no toggle'); }
    else {
      await tg.first().scrollIntoViewIfNeeded(); await tg.first().click(); await p.waitForTimeout(300);
      const vis = await p.locator('.az-agree:visible').count();
      const t = vis ? await p.locator('.az-agree-txt').first().innerText() : '';
      if (!t.includes('اثنا عشر ألفًا وخمسمائة')) { ok = false; why.push('text=' + t.slice(0, 120)); }
      const stillOpen = await p.locator('.az-agree-ui:visible').count();
      if (!stillOpen) { ok = false; why.push('preview closed after click'); }
      const d = p.locator('[data-az-agree-f="dueDate"]').first(); await d.fill('2027-11-16'); await p.waitForTimeout(200);
      if (!(await p.locator('.az-agree-txt').first().innerText()).includes('١٦ نوفمبر سنة ٢٠٢٧')) { ok = false; why.push('due not applied'); }
      const ui = await p.locator('.az-agree-ui').first().boundingBox();
      if (!ui || ui.width < 200) { ok = false; why.push('ui box ' + JSON.stringify(ui)); }
      await p.emulateMedia({ media: 'print' });
      const pr = await p.evaluate(() => ({ ui: getComputedStyle(document.querySelector('.az-agree-ui')).display, cl: getComputedStyle(document.querySelector('.az-agree')).display, cur: document.querySelector('.az-agree-txt').innerText.match(/\(فقط [^)]*\)/)[0] }));
      if (pr.ui !== 'none' || pr.cl === 'none') { ok = false; why.push('print ' + JSON.stringify(pr)); }
      why.push(pr.cur);
    }
    if (errs.length) { ok = false; why.push('errs=' + errs.join('|')); }
    console.log((ok ? '✔ ' : '✘ ') + sec + ' ' + why.join(' ; ')); if (!ok) fails++;
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAIL ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
