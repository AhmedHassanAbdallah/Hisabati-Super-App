/*
 * «بند اتفاق» الاختياري في الفواتير النهائية (Shared-Assets/brand/invoice.js) — في كل الأقسام الـ 14 (بشكلها القديم والموحّد app.html).
 *  - بيظهر بس في الفواتير اللي ليها حساب (مش عروض الأسعار/المقايسات ولا كشوف الحساب)، ومقفول افتراضيًا.
 *  - لما يتفعل: المبلغ الكامل والمدفوع والباقي بالحروف، تاريخ السداد وآخر ميعاد، والنص بيتعدّل وبيتحفظ لكل فاتورة.
 *  - قبل التفعيل بيظهر تنبيه إن النص نموذج مساعد مش استشارة قانونية؛ «إلغاء» بيسيبه مقفول.
 *  - أدوات التحكم ما بتتطبعش، والبند نفسه بيتطبع بس لو متفعّل.
 * usage: node tests/agreement.e2e.js http://127.0.0.1:8790/
 */
const { chromium } = require('playwright');
const { pageUrl, unified, pool } = require('./_sections.js');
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
  const agreeOn = async () => { await p.locator('[data-az-agree-on]').click(); await p.locator('[data-az-aw="ok"]').click(); };
  await mk({});
  ok(await p.locator('.az-agree-ui').count() === 1, 'toggle shown on billable invoice');
  ok(!(await p.locator('.az-agree').isVisible()), 'clause hidden by default');
  // تنبيه قبل التفعيل: «إلغاء» و Esc و الضغط برا يسيبوه مقفول، «فهمت» يفعّله
  const W = '.az-agree-warn', WT = 'النص ده نموذج جاهز بيساعد يثبّت الاتفاق، مش استشارة قانونية. لو مبلغ كبير أو اتفاق حساس، الأفضل تراجع الصيغة مع محامي، وتقدر تعدّلها براحتك في كل فاتورة.';
  await p.locator('[data-az-agree-on]').click();
  ok(await p.locator(W).isVisible() && (await p.locator(W + ' p').innerText()).trim() === WT, 'warning popup shown with the disclaimer text');
  ok(!(await p.locator('[data-az-agree-on]').isChecked()) && !(await p.locator('.az-agree').isVisible()), 'not enabled while warning is open');
  await p.locator('[data-az-aw="no"]').click();
  ok(!(await p.locator(W).count()) && !(await p.locator('[data-az-agree-on]').isChecked()) && !(await p.locator('.az-agree').isVisible()), 'cancel → stays off');
  await p.locator('[data-az-agree-on]').click(); await p.keyboard.press('Escape');
  ok(!(await p.locator(W).count()) && !(await p.locator('[data-az-agree-on]').isChecked()), 'Esc → stays off');
  await p.locator('[data-az-agree-on]').click(); await p.mouse.click(5, 5);
  ok(!(await p.locator(W).count()) && !(await p.locator('[data-az-agree-on]').isChecked()), 'tap outside → stays off');
  ok(!(await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('arzaqi_inv_extra_v1') || '{}')))).includes('"on":true'), 'nothing saved as on before accepting');
  await p.locator('[data-az-agree-on]').click();
  await p.emulateMedia({ media: 'print' }); ok(await p.locator(W).isHidden(), 'warning never printed'); await p.emulateMedia({ media: 'screen' });
  await p.locator('[data-az-aw="ok"]').click();
  ok(!(await p.locator(W).count()) && await p.locator('[data-az-agree-on]').isChecked(), 'accept → enabled');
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
  ok(!(await p.locator('.az-agree-warn').count()), 'turning off asks nothing');
  await p.emulateMedia({ media: 'print' });
  ok(await p.locator('.az-agree').isHidden() && await p.locator('.az-side .az-sign').isVisible(), 'off: clause not printed, side signatures back');
  await p.emulateMedia({ media: 'screen' });
  // variants
  await agreeOn();
  await mk({ docKey: 'inv:2', totals: { lines: [], total: 3000, paid: 3000 } }); await agreeOn();
  t = await p.locator('.az-agree-txt').innerText(); ok(t.includes('تم سداد كامل المبلغ') && !(await p.locator('[data-az-agree-f="dueDate"]').count()), 'fully paid variant');
  await mk({ docKey: 'inv:3', totals: { lines: [], total: 3000, paid: 0 } }); await agreeOn();
  t = await p.locator('.az-agree-txt').innerText(); ok(t.includes('ولم يتم سداد أي مبلغ'), 'nothing paid variant');
  await mk({ docKey: 'inv:4', currency: '', sym: 'ر.س', totals: { lines: [], total: 1500.5, paid: 0 } }); await agreeOn();
  t = await p.locator('.az-agree-txt').innerText(); ok(t.includes('ألف وخمسمائة ريال سعودي وخمسون هللةً'), 'currency from money() symbol');
  // excluded docs
  await mk({ docKey: 'quote:1', billable: false, docLabel: 'عرض سعر' }); ok(await p.locator('.az-agree-ui').count() === 0, 'no toggle on quote');
  await mk({ docKey: 'est:1', billable: false, docLabel: 'مقايسة تأسيس سباكة' }); ok(await p.locator('.az-agree-ui').count() === 0, 'no toggle on estimate');
  await mk({ docKey: 'rep:1', billable: true, docLabel: 'تقرير داخلي' }); ok(await p.locator('.az-agree-ui').count() === 0, 'no toggle on internal report');
  // فاتورة من غير حساب مدفوعات (زي فاتورة مصنعية لجزء من مشروع المحارة) → البند موجود بصيغة من غير «اتدفع»
  await mk({ docKey: 'invl:1', billable: false, docLabel: 'فاتورة مصنعية', totals: { lines: [], total: 4000 } }); await agreeOn();
  t = await p.locator('.az-agree-txt').innerText(); ok(t.includes('أربعة آلاف جنيه مصري') && t.includes('بسداد المبلغ المستحق عليه كاملًا') && !t.includes('تم سداد'), 'non-billable invoice: open wording');
  // فاتورة فاضية (لسه مفيش بنود) → البند برضه موجود
  await mk({ docKey: 'inv:0', totals: { lines: [], total: 0, paid: 0 } }); ok(await p.locator('.az-agree-ui').count() === 1, 'toggle on empty invoice too');
  // الاسم اتكتب بإيده في رأس الفاتورة → يظهر في البند والتوقيع
  await mk({ docKey: 'inv:5', business: { name: '' } }); await p.evaluate(() => { try { localStorage.removeItem('arzaqi_profile_v1'); } catch (e) {} });
  await mk({ docKey: 'inv:5', business: { name: '' } }); await agreeOn();
  await p.locator('.az-biz-name').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('أحمد حسن عبدالله');
  t = await p.locator('.az-agree-txt').innerText();
  ok(t.includes('بالأعمال/ أحمد حسن عبدالله') && (await p.locator('[data-az-agree-n="biz"]').innerText()) === 'أحمد حسن عبدالله', 'name typed in header → clause + signature');
  // «التوقيع» في نفس سطر صفة الطرف، والخط تحتها بمسافة للإمضا
  const lay = await p.evaluate(() => [...document.querySelectorAll('.az-agree-party')].map(x => { const l = x.querySelector('.az-ap-who span').getBoundingClientRect(), s = x.querySelector('.az-ap-sig span').getBoundingClientRect(), i = x.querySelector('.az-ap-sig i').getBoundingClientRect(); return { sameRow: Math.abs(l.top - s.top) < 4, leftOf: s.right <= l.left + 1, near: Math.round(x.querySelector('.az-ap-who').getBoundingClientRect().left - x.querySelector('.az-ap-sig').getBoundingClientRect().right), gap: i.bottom - s.bottom, word: x.querySelector('.az-ap-sig span').textContent }; }));
  ok(lay.length === 2 && lay.every(x => x.sameRow && x.leftOf && x.near <= 20 && x.gap >= 36 && x.word === 'التوقيع'), 'signature beside (and close to) its party, line below with writing space ' + JSON.stringify(lay));
  const sep = await p.evaluate(() => { const b = document.querySelectorAll('.az-agree-party')[1]; const st = getComputedStyle(b); return parseFloat(st.borderRightWidth) || parseFloat(st.borderLeftWidth); });
  ok(sep >= 1, 'thin vertical divider between the two parties');
  await mk({ docKey: 'statement:c1' }); ok(await p.locator('.az-agree-ui').count() === 0, 'no toggle on statement');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  }
  const EL = unified(C.Electrical);   // نفس خطوات الكهرباء على الأقسام الموحّدة
  await pool(Object.entries(Object.assign({}, C, EL)), async ([sec, fn], log) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(FORCE);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(pageUrl(BASE, sec)); await p.waitForTimeout(1100);
    await p.evaluate(f => (0, eval)('(' + f + ')')(), fn.toString()); await p.waitForTimeout(900);
    const why = []; let ok = true;
    const tg = p.locator('[data-az-agree-on]:visible');
    if (!(await tg.count())) { ok = false; why.push('no toggle'); }
    else {
      await tg.first().scrollIntoViewIfNeeded(); await tg.first().click(); await p.waitForTimeout(200);
      const w = p.locator('.az-agree-warn [data-az-aw="ok"]');
      if (!(await w.isVisible())) { ok = false; why.push('no warning popup'); } else { await w.click(); await p.waitForTimeout(250); }
      if (!(await p.locator('[data-az-agree-ui]:visible').count())) { ok = false; why.push('preview closed by popup'); }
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
    log((ok ? '✔ ' : '✘ ') + sec + ' ' + why.join(' ; ')); if (!ok) fails++;
    await ctx.close();
  });
  // بيانات حقيقية من غير أي تعديل: كل الأقسام بتعرض الاختيار في الفاتورة، ومش في عرض السعر
  const REAL = Object.assign({}, C, {
    Plastering: () => { const S = UI.S; S.db().clients.push({ id: 'c1', name: 'م. خالد' }); const pr = S.newProject({ clientId: 'c1' }); Docs.openDoc('inv_labor', { pid: pr.id }); },
    Gypsum: () => { openPrint({ id: 'g1', type: 'labor_inv', number: 1, date: '2026-12-09', doc: { rows: [], totals: { subtotal: 900, paid: 0 } }, client: { name: 'م. خالد' } }); }
  });
  const QUOTE = {
    Plastering: () => { const S = UI.S; S.db().clients.push({ id: 'c1', name: 'م. خالد' }); const pr = S.newProject({ clientId: 'c1' }); Docs.openDoc('quote', { pid: pr.id }); },
    Metalwork: () => { const A = window.MetalApp; A.db.customers.push({ id: 'c1', name: 'م. خالد' }); A.db.jobs.push({ id: 'j1', number: 'MTL-0001', customerId: 'c1', title: '', date: '2026-11-22', items: [], materials: [], consumables: [], payments: [], discount: {} }); A.openPreview({ doc: 'quote', jobId: 'j1' }); },
    Plumbing: () => { DB.docs.push(NORMALIZERS.docs({ id: 'd1', docType: 'quote', number: 'Q-1', clientName: 'م. خالد', lines: [] })); settings.currentDocId = 'd1'; openDocPreview(false); }
  };
  await pool(Object.entries(Object.assign({}, REAL, EL)).concat(Object.entries(QUOTE).map(([k, f]) => [k + ':quote', f])), async ([sec, fn], log) => {
    const isQ = sec.endsWith(':quote'), dir = sec.split(':')[0];
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.print = () => {}; });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(pageUrl(BASE, dir)); await p.waitForTimeout(1100);
    await p.evaluate(f => (0, eval)('(' + f + ')')(), fn.toString()); await p.waitForTimeout(900);
    const n = await p.locator('[data-az-agree-on]:visible').count(), inv = await p.locator('.az-inv:visible').count();
    const good = inv > 0 && (isQ ? n === 0 : n === 1) && !errs.length;
    log((good ? '✔ ' : '✘ ') + 'real ' + sec + ' toggle=' + n + ' inv=' + inv + (errs.length ? ' errs=' + errs.join('|') : '')); if (!good) fails++;
    await ctx.close();
  });
  await b.close(); console.log(fails ? 'FAIL ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
