/*
 * «كل الأقسام زي الكهرباء»: مقارنة كل قسم موحّد (app.html) بقسم الكهرباء نفسه + نفس الرحلة بالضغط على الشاشة.
 *  [1] نفس الصفحات والقوايم وزرار (+) والعناوين، ونفس الألوان والخط والمقاسات (فاتح وليلي) — الفرق في المسميات بس.
 *  [2] فاتورة كاملة من الشاشة: الأسعار ← الأماكن ← الكارت الثابت ← الحساب ← المعاينة ← واتساب ← النوتة ← الدفعة ← الخامات ← الحذف،
 *      وكل رقم ظاهر = رقم الحساب، وكله بيفضل محفوظ بعد إعادة الفتح.
 * usage: node tests/sections-same.e2e.js http://127.0.0.1:8790/ [Section ...]
 */
const { chromium } = require('playwright');
const { UNIFIED, pageUrl, pool } = require('./_sections.js');
const BASE = (process.argv[2] || 'http://127.0.0.1:8790/').replace(/\/?$/, '/');
const ONLY = process.argv.slice(3);
let passed = 0, failed = 0;
const newCheck = log => (name, cond, x) => { if (cond) { passed++; log('  ✔ ' + name); } else { failed++; log('  ✘ ' + name + (x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 1800) : '')); } };

const open = async (b, sec) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-EG', serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { localStorage.setItem('arzaqi_guide_off', '1'); } catch (e) {} window.print = () => {}; });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
  await p.goto(pageUrl(BASE, sec)); await p.waitForFunction(() => typeof computeInvoice === 'function' && document.querySelector('.bottom-nav .ic'));
  return p;
};
// «صورة» الهوية: القوايم والعناوين والستايل المحسوب لأهم العناصر
const snapshot = theme => {
  setTheme(theme); setMatItemUnit('عدد');
  const txt = e => (e ? e.innerText.replace(/\s+/g, ' ').trim() : null), all = s => [...document.querySelectorAll(s)];
  const PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'color', 'backgroundColor', 'backgroundImage', 'borderRadius', 'boxShadow', 'borderTopColor', 'borderTopWidth', 'paddingTop', 'paddingRight', 'minHeight', 'marginTop', 'marginBottom', 'gap'];
  const SEL = ['body', '.app-header', '.app-header h1', '.app-header .sub', '.icon-btn', '.home-sum', '.hs-label', '.hs-value', '.hs-stats > *', '#qPoints', '#qItems', '#view-ledger .hero', '.hero-value', '.hero-stat', '.steps', '.step', '.bottom-nav', '.nav-item.active', '.nav-item:not(.active)', '.nav-plus',
    '.card', '.card-title h2', '.t-ic', '.field label', '.field input[type=text]', '.stepper', '.segmented', '.segmented button.on', '.btn-primary', '.btn-accent', '.btn-ghost', '.btn-wa', '.btn-danger', '.sheet', '.sheet-head h3', '.create-opt', '.create-opt.dark',
    '.editor-bar', '.eb-next', '.fab', '.more-h', '.switch', '.hint', '.app-toast', '#appToast', '#printPreviewModal', '.preview-toolbar', '.tb-btn', '#printSheet', '.dev-card', '.copyright',
    '#openMatLib', '#matLibSub', '#btnNewMatList', '#libAdd', '#libPage', '#matItemSheet', '#matChips .chip', '#miUnits', '#miUnits .u-t', '#miUnits .chip.on', '#miUnits .chip:not(.on)', '#miUnits .u-add', '#itemUnits', '#miWireChips', '#miDescChips', '#miCores', '#miCoresField', '#miDesc', '#miCount', '#miSuggest', '#miKeep', '#miAgain'];
  const style = {};
  SEL.forEach(s => { const e = document.querySelector(s); if (!e) { style[s] = null; return; } const c = getComputedStyle(e); style[s] = PROPS.map(k => c[k]).join(' | '); });
  const tokens = {}; const root = getComputedStyle(document.documentElement);
  ['--primary', '--primary-ink', '--accent', '--bg', '--surface', '--text', '--muted', '--line', '--success', '--danger', '--radius', '--orange-400', '--orange-600'].forEach(k => { tokens[k] = root.getPropertyValue(k).trim(); });
  return {
    style, tokens, tiles: all('.q-tile').map(e => Math.round(e.getBoundingClientRect().height)).join('/'),
    nav: all('.bottom-nav button').map(e => e.id + ':' + e.textContent.trim() + ':' + (e.querySelector('svg') || {}).innerHTML),
    views: all('main > .view, main .view').map(e => e.id),
    create: all('#createSheet .create-opt').map(e => e.id), createText: ['cItems', 'cMat', 'cPay', 'cCust'].map(id => txt(document.querySelector(`#${id} b`)) || document.querySelector(`#${id} b`).textContent),
    home: all('#view-home .hs-label, #view-home .hs-stats span, #view-home h2, #view-home h3').map(e => e.textContent.trim()),
    docs: all('#view-docs [role=tab]').map(e => e.firstChild.textContent.trim()).concat(all('#invFilter .chip').map(e => e.dataset.f)),
    ledger: all('#view-ledger .hero-label, #view-ledger .hero-stat span, #view-ledger .btn').map(e => e.textContent.replace(/\s+/g, ' ').trim()),
    actions: all('#actionsSheet .action-item').map(e => e.querySelector('span:last-child').firstChild.textContent.trim()),
    more: all('#view-more .more-h, #view-more .card-title h2').map(e => e.textContent.trim()),
    steps: all('.steps .step').map(e => e.id), stepText: all('.steps .step').map(e => e.textContent.replace(document.getElementById('navRoomsLabel').textContent, '…').replace(/\s+/g, ' ').trim())
  };
};

// موبايل 360: البلاطات بنفس الارتفاع (مفيش عنوان بينزل سطر تاني)
const narrow = async p => { await p.setViewportSize({ width: 360, height: 780 }); const h = await p.$$eval('.q-tile', e => e.map(x => Math.round(x.getBoundingClientRect().height)).join('/')); await p.setViewportSize({ width: 390, height: 844 }); return h; };
// رأس الفاتورة وبند الاتفاق في كل حالات بيانات الصنايعي: مفيش بيانات / عنوان متغيّر / اسم القسم / «بيانات الصنايعي» / الاتنين
const heads = async p => p.evaluate(() => {
  const keep = JSON.stringify(appData), prof = localStorage.getItem('arzaqi_profile_v1'), out = {}, D = DEFAULT_TITLE;
  const inv = quickNewInvoice('items') || getCurrentInvoice(); getCurrentInvoice().clientName = 'عميل'; getCurrentInvoice().items = [{ name: 'بند', qty: 1, unit: 'عدد', price: 10 }];
  const P = { name: 'م. الصفحة الرئيسية', trade: 'صنايعي', phone: '01000000001' };
  [['فاضي', '', D, null], ['عنوان', '', 'شركة النور', null], ['اسم', 'ورشة القسم', D, null], ['بيانات', '', D, P], ['بيانات+عنوان', '', 'شركة النور', P], ['بيانات+اسم', 'ورشة القسم', D, P]].forEach(([k, name, title, pr]) => {
    appData.techName = name; appData.invoiceTitle = title; pr ? localStorage.setItem('arzaqi_profile_v1', JSON.stringify(pr)) : localStorage.removeItem('arzaqi_profile_v1');
    openSinglePagePreview(false);
    const s = document.getElementById('printSheet');
    out[k] = [[...s.querySelectorAll('.az-biz-name, .az-trade, .az-phone')].map(e => e.innerText.trim().split(D).join('«العنوان»')), (s.querySelector('[data-az-agree]').textContent.match(/القائم بالأعمال\/ (.*?) الموقّع/) || [])[1]];
  });
  prof === null ? localStorage.removeItem('arzaqi_profile_v1') : localStorage.setItem('arzaqi_profile_v1', prof);
  return out;
});

(async () => {
  const b = await chromium.launch();
  const list = UNIFIED.filter(d => !ONLY.length || ONLY.includes(d));
  const E = await open(b, 'Electrical');
  const ref = { light: await E.evaluate(snapshot, 'light'), dark: await E.evaluate(snapshot, 'dark') };
  ref.narrow = await narrow(E); ref.heads = await heads(E);
  const H = ref.heads, blank = x => !!x && /^[.…_\s]+$/.test(x);
  newCheck(console.log)('الكهرباء: من غير اسم → العنوان في الرأس ومكان الاسم فاضي في بند الاتفاق، والاسم المكتوب ليه الأولوية', H['فاضي'][0].join() === '«العنوان»' && blank(H['فاضي'][1])
    && H['عنوان'].flat().join() === 'شركة النور,شركة النور' && H['اسم'].flat().join() === 'ورشة القسم,«العنوان»,ورشة القسم' && H['بيانات'].flat().join() === 'م. الصفحة الرئيسية,صنايعي,01000000001,م. الصفحة الرئيسية' && H['بيانات+اسم'][1] === 'ورشة القسم', H);
  await E.context().close();

  const journey = async (p, dir, log) => {
    const check = newCheck(log);
    const T = await p.evaluate(() => ({ tag: AZ_TRADE.tag, doc: AZ_TRADE.docTitle, one: AZ_TRADE.place.one, presets: AZ_TRADE.place.presets, prices: AZ_TRADE.pricing.fields.filter(f => !f.cfg && !f.only).map(f => 'pr_' + f.k), board: AZ_TRADE.board.fields.map(f => [f.k, !!f.price]) }));

    // [1] الهوية
    for (const th of ['light', 'dark']) {
      const s = await p.evaluate(snapshot, th), r = ref[th];
      const diff = Object.keys(r.style).filter(k => r.style[k] !== s.style[k]).map(k => `${k}: ${r.style[k]} ≠ ${s.style[k]}`);
      check(`${th === 'light' ? 'فاتح' : 'ليلي'}: نفس الخط والألوان والمقاسات في ${Object.keys(r.style).filter(k => r.style[k]).length} عنصر`, !diff.length && JSON.stringify(r.tokens) === JSON.stringify(s.tokens), diff.length ? diff : [r.tokens, s.tokens]);
      if (th === 'dark') continue;
      check('«ابدأ بسرعة»: نفس مقاس البلاطات على عرض 390 و360', s.tiles === r.tiles && (await narrow(p)) === ref.narrow, [s.tiles, r.tiles, ref.narrow]);
      ['nav', 'views', 'create', 'createText', 'home', 'docs', 'ledger', 'actions', 'steps', 'stepText'].forEach(k => check(`نفس ${({ nav: 'الشريط اللي تحت', views: 'الصفحات', create: 'زرار (+)', createText: 'مسميات زرار (+)', home: 'الرئيسية', docs: 'صفحة الفواتير', ledger: 'صفحة العملاء', actions: 'قايمة المشاركة', steps: 'خطوات الفاتورة', stepText: 'أسماء الخطوات' })[k]}`, JSON.stringify(r[k]) === JSON.stringify(s[k]), [r[k], s[k]]));
      const extra = s.more.filter(x => !r.more.includes(x)), gone = r.more.filter(x => !s.more.includes(x));
      check('«المزيد»: نفس العناوين + «أدوات القسم التانية» + «إصدار التطبيق»', extra.length === 2 && /^أدوات .* التانية$/.test(extra[0]) && extra[1] === 'إصدار التطبيق' && gone.join() === 'تحديثات التطبيق', { extra, gone });
    }
    await p.evaluate(() => setTheme('light'));
    const tag = await p.evaluate(() => getComputedStyle(document.getElementById('tabHeader')).getPropertyValue('--az-sec-tag').trim());
    check(`اسم القسم بالعربي في الهيدر: ${T.tag}`, tag.includes(T.tag) && !/[A-Za-z]/.test(tag), tag);

    // [2] الرحلة كلها بالضغط على الشاشة
    const num = s => Number(String(s).replace(/[^\d.\-]/g, '').replace(/\.$/, ''));
    const calc = () => p.evaluate(() => { const i = getCurrentInvoice(), t = computeInvoice(i); return { total: t.grandTotal, net: round2(t.netRemaining), rooms: i.rooms.length, fmtTotal: fmt(t.grandTotal), fmtAfter: fmt(round2(t.grandTotal - (i.discountAmount || 0))), fmtNet: fmt(t.netRemaining) }; });
    check('أول فتحة: مفيش فاتورة فاضية ولا اسم حد تاني', await p.evaluate(() => !appData.invoices.length && !document.querySelector('#homeRecent .inv-card') && /أهلاً بيك/.test(document.getElementById('greetLine').textContent)));
    await p.click('#navPlus'); await p.click('#cPoints'); await p.waitForSelector('#pointsPricingCard', { state: 'visible' });
    for (const [i, id] of T.prices.entries()) await p.fill('#' + id, String(50 + i * 15));
    await p.fill('#clientName', 'م. سامي فؤاد'); await p.fill('#clientPhone', '01000000001'); await p.fill('#clientAddress', 'مدينة نصر');
    await p.click('#ebNext');
    for (const c of [0, 1]) {
      await p.click('#addRoomFab'); await p.click(`#roomChips .chip >> nth=${c}`);
      const ids = await p.$$eval('#roomFields input[type=number]', els => els.map(e => e.id));
      for (const [i, id] of ids.entries()) if (!/_own|_waste|_thick|_wallH|_count/.test(id) && await p.isVisible('#' + id)) await p.fill('#' + id, String(/hgt/.test(id) ? 3 : /work/.test(id) ? 350 : [5, 4, 3, 2, 1, 2, 1][(i + c) % 7]));
      if (c) { await p.click('#roomSheet .section-head button'); await p.fill('.ex-name', 'مشال'); await p.fill('.ex-price', '150'); }   // من غير كمية = 1
      const live = await p.evaluate(() => document.getElementById('roomLiveTotal').textContent);
      await p.click('#saveRoomBtn');
      const r = await p.evaluate(() => { const i = getCurrentInvoice(); const r = i.rooms[i.rooms.length - 1]; return { cost: fmt(calculateRoom(r, i).totalCost), name: r.name, ex: (r.extras[0] || {}).qty }; });
      check(`${T.one} «${r.name}»: الإجمالي اللايف = المحفوظ (${r.cost})`, r.name === T.presets[c] && num(live) === num(r.cost) && num(r.cost) > 0 && (!c || r.ex === 1), [live, r]);
    }
    // تعديل: نفس القيم بترجع في الخانات، والتعديل بيتحفظ مكانه، و«إلغاء» ما بيغيرش حاجة ولا بيخلي الإضافة الجاية تمسح القديم
    const rooms = () => p.evaluate(() => { const i = getCurrentInvoice(); return i.rooms.map(r => [r.name, r.note || '', JSON.stringify(r.v), r.extras.length, calculateRoom(r, i).totalCost]); });
    const r0 = await rooms();
    await p.click('#roomsListContainer .room-card >> nth=1 >> .room-actions .btn-soft'); await p.waitForSelector('#roomSheet.open');
    const again = await p.evaluate(() => [document.getElementById('roomName').value, document.getElementById('roomLiveTotal').textContent, document.querySelectorAll('#extraItemsContainer .ex-name').length]);
    await p.fill('#roomNote', 'ملاحظة بعد التعديل'); await p.click('#saveRoomBtn'); await p.waitForTimeout(120);
    const r1 = await rooms();
    check('تعديل: نفس القيم رجعت واتحفظت مكانها', again[0] === r0[1][0] && num(again[1]) === r0[1][4] && again[2] === 1 && r1.length === 2 && r1[1][1] === 'ملاحظة بعد التعديل' && r1[1][2] === r0[1][2] && r1[1][4] === r0[1][4] && JSON.stringify(r1[0]) === JSON.stringify(r0[0]), [r0, again, r1]);
    await p.click('#roomsListContainer .room-card >> nth=0 >> .room-actions .btn-soft'); await p.waitForSelector('#roomSheet.open'); await p.fill('#roomName', 'اسم مش هيتحفظ'); await p.click('#cancelEditBtn'); await p.waitForTimeout(150);
    await p.click('#addRoomFab'); await p.waitForSelector('#roomSheet.open');
    const blank = await p.evaluate(() => [document.getElementById('roomName').value, editingRoomIndex]); await p.click('#cancelEditBtn'); await p.waitForTimeout(150);
    check('«إلغاء» التعديل ما غيّرش حاجة، والإضافة بعده بتبدأ من جديد', JSON.stringify(await rooms()) === JSON.stringify(r1) && blank[0] === '' && blank[1] === null, blank);
    for (const [k, priced] of T.board) { await p.fill('#bd_' + k, '4'); if (priced) await p.fill('#bp_' + k, '120'); }
    let t = await calc();
    const cards = await p.$$eval('#roomsListContainer .room-card', els => els.length);
    check('المكانين والكارت الثابت محسوبين في شريط الإجمالي', t.rooms === 2 && cards === 2 && num(await p.textContent('#ebValue')) === t.total, [cards, await p.textContent('#ebValue'), t]);
    await p.click('#ebNext'); await p.fill('#discountAmount', '20'); await p.fill('#paidAmount', '500'); t = await calc();
    check('الحساب: الصافي = الإجمالي − الخصم − المدفوع', t.net === Math.round((t.total - 520) * 100) / 100 && num(await p.textContent('#ebValue')) === t.net && (await p.textContent('#finalSummaryBox')).includes(t.fmtNet), t);
    await p.click('#view-summary button.btn-accent'); await p.waitForSelector('#printSheet .az-inv', { state: 'visible' });
    const sheet = await p.evaluate(() => document.getElementById('printSheet').innerText);
    const lost = [T.doc, 'م. سامي فؤاد', T.presets[0], T.presets[1], 'مشال', t.fmtAfter, t.fmtNet].filter(x => !sheet.includes(x));
    check('المعاينة: العنوان والعميل والمكانين والإجمالي والصافي', !lost.length, [lost, sheet]);
    const wide = await p.evaluate(() => { const s = document.querySelector('#printSheet'); return [...s.querySelectorAll('table')].filter(x => x.scrollWidth > s.clientWidth + 1).length; });
    check('جداول الفاتورة جوه عرض الورقة', wide === 0, wide);
    const tidy = await p.evaluate(() => { const s = document.querySelector('#printSheet'), x = s.querySelector('.az-w-lbl'), r = document.createRange(); r.selectNodeContents(x);
      const gap = Math.round(x.getBoundingClientRect().right - r.getBoundingClientRect().right);
      const split = [...s.querySelectorAll('.az-totals *')].filter(e => !e.children.length).map(e => e.textContent).filter(v => /\([\d.,]+ [^)×=]{1,8}\)$/.test(v)); return { gap, split }; });
    check('الورقة: كلمة «الضمان» فوق نصها، والرقم مع وحدته في نفس السطر', tidy.gap <= 1 && !tidy.split.length, tidy);
    const wa = await p.evaluate(() => buildWhatsAppText());
    check('واتساب: نفس الأرقام', ['م. سامي فؤاد', T.presets[0], t.fmtTotal, t.fmtNet].every(x => wa.includes(x)) && !/undefined|NaN|null/.test(wa), wa);
    await p.click('.preview-toolbar .tb-btn.close'); await p.waitForTimeout(150);
    // النوتة: ربط الفاتورة بالعميل، ودفعة، وخامات على حسابه
    await p.click('#stepBtn-pricing'); await p.click('#clientLinkBox .btn'); await p.waitForSelector('#clientLinkBox .link-box');
    await p.click('#stepBtn-summary'); await p.click('#ebNext'); await p.waitForTimeout(150);
    const linked = await p.evaluate(() => { const c = customers[0], st = customerStats(c); return { n: customers.length, name: c.name, rem: st.remaining, paid: st.paid, inv: getCurrentInvoice().paidAmount }; });
    check('العميل اتضاف للنوتة والمدفوع اتسجل دفعة', linked.n === 1 && linked.name === 'م. سامي فؤاد' && linked.paid === 500 && linked.inv === 500 && linked.rem === t.net, [linked, t]);
    await p.click('#navPlus'); await p.click('#cPay'); await p.waitForSelector('#pickSheet.open'); await p.click('#pickList button'); await p.waitForSelector('#txnSheet.open'); await p.fill('#txnAmount', '100'); await p.click('#txnSheet .btn-primary'); await p.waitForTimeout(150);
    await p.evaluate(() => closeEverythingThen(() => {})); await p.waitForTimeout(150);
    await p.evaluate(() => createMatList(customers[0].id)); await p.click('#buyer-me'); await p.click('#btnAddMatItem'); await p.click('#matChips .chip'); await p.fill('#miQty', '3'); await p.fill('#miPrice', '40'); await p.click('#saveMatItemBtn'); await p.waitForTimeout(150);
    const m = await p.evaluate(() => { const c = customers[0], st = customerStats(c); return { rem: round2(st.remaining), mat: st.matTotal, list: matLists.length, inv: getCurrentInvoice().paidAmount, due: getCurrentInvoice().materialsDue, name: matLists[0].items[0].name }; });
    check('دفعة 100 وخامات 3×40 على حسابه: الباقي = الصافي − 100 + 120', m.mat === 120 && m.rem === Math.round((t.net + 20) * 100) / 100 && m.inv === 480, [m, t.net]);
    await p.evaluate(() => closeEverythingThen(() => {})); await p.waitForTimeout(150);
    // فاتورة بنود
    await p.click('#navPlus'); await p.click('#cItems'); await p.fill('#clientName', 'عميل بنود'); await p.click('#ebNext'); await p.click('#addRoomFab'); await p.click('#itemChips .chip'); await p.fill('#itemQty', '2'); await p.fill('#itemPrice', '75.5'); await p.click('#saveItemBtn');
    check('فاتورة بنود منفصلة: 2 × 75.5 = 151', num(await p.textContent('#ebValue')) === 151, await p.textContent('#ebValue'));
    await p.evaluate(() => exitEditor()); await p.waitForTimeout(150);
    // إعادة الفتح
    const snap = () => p.evaluate(() => JSON.stringify([appData.invoices.map(i => [i.id, i.clientName, computeInvoice(i).netRemaining]), customers.map(c => [c.name, customerStats(c).remaining]), matLists.length]));
    const before = await snap(); await p.reload(); await p.waitForFunction(() => typeof computeInvoice === 'function' && document.querySelector('#homeRecent .inv-card'));
    check('بعد إعادة الفتح: نفس الفواتير والنوتة والكشوف', before === await snap());
    check('الرئيسية: المتبقي والعملاء والشهر', await p.evaluate(() => document.getElementById('homeDue').textContent === fmt(ledgerTotals().due) && document.getElementById('homeCust').textContent === '1' && document.getElementById('homeMonth').textContent === '2'));
    // كارت الفاتورة: الاسم الطويل بيتقص لوحده وعلامة النوع بتفضل ظاهرة، و«3 قطع» ما بتتقسمش على سطرين (320 و360 و390)
    const card = await p.evaluate(async () => {
      const inv = appData.invoices.find(i => !isItemsMode(i)), keep = inv.clientName, out = []; inv.clientName = 'المهندس عبد الرحمن محمود السيد إبراهيم الشناوي'; renderHome();
      for (const w of [320, 360, 390]) { document.body.style.width = w + 'px'; const c = document.querySelector(`#homeRecent .inv-card[data-id="${inv.id}"]`), b = c.querySelector('.mode-badge').getBoundingClientRect(), i = c.querySelector('.inv-info').getBoundingClientRect();
        out.push(b.width > 10 && b.left >= i.left - 1 && b.right <= i.right + 1 && [...c.querySelectorAll('.m .nw')].every(e => e.offsetHeight > 0 && e.offsetHeight < 1.8 * parseFloat(getComputedStyle(e).lineHeight || 20) && e.getBoundingClientRect().left >= i.left - 1)); }
      inv.clientName = 'م. سامي'; renderHome(); document.body.style.width = '320px';
      const n = document.querySelector(`#homeRecent .inv-card[data-id="${inv.id}"] .n b`); out.push(n.scrollWidth <= n.clientWidth + 1);
      document.body.style.width = ''; inv.clientName = keep; renderHome(); return out;
    });
    check('كارت الفاتورة: علامة النوع ظاهرة مع الاسم الطويل والأرقام مع كلماتها', card.every(Boolean), card);
    // الرقم مع وحدته: «3 نقاط / 5 أجهزة» مش «3 نقطة / 5 جهاز» — وكل وحدة بتتعد في القسم ليها جمع
    const units = await p.evaluate(() => { const plain = ['', 'شبك', 'متر', 'م', 'م²', 'م³', 'م.ط', 'كجم', 'كيلو', 'لتر', 'جوز', 'عدد', 'طن', 'مقطوعية'], T = AZ_TRADE;
      const all = [...T.board.fields.map(f => f.unit), ...T.pricing.fields.map(f => f.unit || ''), ...T.itemUnits, ...T.matUnits, (T.measure || {}).unit || ''];
      return { words: [3, 11, 36.5].map(n => qtyUnit(n, 'نقطة')).join('|'), miss: [...new Set(all)].filter(u => !plain.includes(u) && qtyUnit(3, u) === '3 ' + u) }; });
    check('الرقم مع وحدته مكتوب صح (3 نقاط / 11 نقطة) وكل وحدات القسم ليها جمع', units.words === '3 نقاط|11 نقطة|36.5 نقطة' && !units.miss.length, units);
    // حذف
    await p.click('#homeRecent .inv-card .card-del'); await p.click('#appConfirmYesBtn'); await p.waitForTimeout(150);
    check('حذف فاتورة من الكارت', await p.evaluate(() => appData.invoices.length) === 1);
    // العرض: مفيش سكرول بالعرض في أي صفحة
    const over = [];
    for (const v of ['home', 'docs', 'ledger', 'more']) { await p.click('#navBtn-' + v); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) over.push(v); }
    check('مفيش حاجة طالعة برا عرض الشاشة', !over.length, over);
    const h = await heads(p);
    check('رأس الفاتورة واسم الصنايعي في بند الاتفاق زي الكهرباء في 6 حالات (من غير بيانات، عنوان، اسم، «بيانات الصنايعي»…)', JSON.stringify(h) === JSON.stringify(ref.heads), [h, ref.heads]);
    check('مفيش أخطاء JavaScript', !p.errs.length, p.errs);
  };
  await pool(list, async (dir, log) => {
    log(`\n[${dir}]`);
    const p = await open(b, dir + '/app.html');
    try { await journey(p, dir, log); } catch (e) {   // قسم وقف في النص: نسجل واقف فين، ونكمل باقي الأقسام
      failed++; log('  ✘ ' + e.message.split('\n')[0] + '  → ' + JSON.stringify([await p.evaluate(() => [overlayStack, history.state, currentView, appData.invoices.length]).catch(() => 0), p.errs]));
    }
    await p.context().close();
  });
  await b.close();
  console.log(`\nالنتيجة: ${passed} نجح · ${failed} فشل`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
