/*
 * «بيانات الصنايعي» + «مهنتي» + «أسعاري» (2.9.7)
 *  - بيانات الصنايعي (الاسم/المسمى/التليفون/العنوان/اللوجو) في أول الإعدادات، وبتظهر في الترحيب وفي المستندات.
 *  - اختيار المهنة: كارت «مهنتك» في الرئيسية في كل فتحة (دوسة بتفتح قسمها).
 *  - «أسعاري»: نفس خانات الأسعار اللي جوه كل قسم، بتتحفظ في arzaqi_prices_v1، والـ 14 قسم بيبدأوا بيها أي فاتورة جديدة؛
 *    والشكل القديم لكل قسم لسه بيقرا منها، وقوايم أسعاره بتتفتح بالطلب.
 * usage: node tests/prices.e2e.js http://127.0.0.1:8790/
 */
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://127.0.0.1:8790/').replace(/\/?$/, '/');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) { ok++; console.log('  ✔ ' + name); } else { bad++; console.log('  ✘ ' + name + (info !== undefined ? '  →  ' + JSON.stringify(info) : '')); } };
const PRICES = {
  electrical: { point: 85, profileMeter: 175, plasterProfile: 40 },
  metalwork: { laser: 1250, hand: 95 },
  carpentry: { parts_units: 900, parts_doors: 450, piece: 700, lm: 2200 },
  masonry: { walls_sqm: 160, walls_brick: 2.5 },
  gypsum: { board_m2: 210, board_lm: 120 },
  plastering: { int_cement: 95, gr_coarse: 140 }
};
const NOGUIDE = () => { try { localStorage.setItem('arzaqi_guide_off', '1'); } catch (e) {} };

(async () => {
  const b = await chromium.launch();

  console.log('\n[1] بيانات الصنايعي');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'Main-App/'); await p.waitForTimeout(900);
    await p.click('#settingsBtn'); await p.waitForTimeout(400);
    const first = await p.evaluate(() => document.querySelector('#settingsBody .set-title').textContent.trim());
    check('أول حاجة في الإعدادات: «بيانات الصنايعي»', /بيانات الصنايعي/.test(first), first);
    await p.click('#settingsBody [data-act="open-profile"]'); await p.waitForTimeout(400);
    check('الفورم فيه الاسم والمسمى الوظيفي والتليفون والعنوان واللوجو', await p.evaluate(() => ['pfName', 'pfTrade', 'pfPhone', 'pfAddress', 'pfLogo'].every(id => document.getElementById(id))
      && /المسمى الوظيفي/.test(document.querySelector('#profileForm').innerText)));
    await p.fill('#pfName', 'م. حسن علي'); await p.fill('#pfTrade', 'مقاول نجارة'); await p.fill('#pfPhone', '01011112222'); await p.fill('#pfAddress', 'المعادي — شارع 9');
    await p.click('#profileForm button[type="submit"]'); await p.waitForTimeout(600);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('arzaqi_profile_v1')));
    check('اتحفظت (ومعاها العنوان)', st.name === 'م. حسن علي' && st.trade === 'مقاول نجارة' && st.address === 'المعادي — شارع 9', st);
    check('الرجوع من الفورم بيرجّع للإعدادات', await p.evaluate(() => document.querySelector('#settingsSheet').classList.contains('open')));
    check('الإعدادات بتعرض البيانات', /م\. حسن علي/.test(await p.textContent('#settingsBody')));
    check('الترحيب في الرئيسية باسمه', /يا م\. حسن علي/.test(await p.textContent('#greet')), await p.textContent('#greet'));
    // في المستندات: الاسم والمسمى والتليفون والعنوان (قسم ما كتبش بياناته)
    await p.goto(BASE + 'Trade-Modules/Metalwork/'); await p.evaluate(NOGUIDE); await p.reload(); await p.waitForTimeout(1200);
    await p.evaluate(() => { const A = window.MetalApp; A.db.customers.push({ id: 'c1', name: 'عميل', phone: '010' }); A.db.jobs.push({ id: 'j1', number: 'MTL-0001', customerId: 'c1', title: '', date: '2026-11-30', items: [], materials: [], consumables: [], payments: [], discount: {} }); A.openPreview({ doc: 'invoice', jobId: 'j1' }); });
    await p.waitForTimeout(800);
    const head = await p.evaluate(() => (document.querySelector('#printSheet .az-head') || {}).innerText || '');
    check('رأس الفاتورة فيه الاسم والمسمى والتليفون والعنوان', ['م. حسن علي', 'مقاول نجارة', '01011112222', 'المعادي — شارع 9'].every(x => head.includes(x)), head);
    check('من غير أخطاء JavaScript', errs.length === 0, errs);
    await ctx.close();
  }

  console.log('\n[2] مهنتي: اختيار المهنة والفتح عليها');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'Main-App/'); await p.evaluate(NOGUIDE); await p.reload(); await p.waitForTimeout(900);
    check('من غير مهنة: زرار «حدد مهنتك» في الرئيسية', /حدد مهنتك/.test(await p.textContent('#myTradeCard')));
    check('ومن غير فتح تلقائي', await p.evaluate(() => window.__hisabatiLauncher.current) == null);
    await p.click('#myTradeCard [data-act="toggle-drop"]'); await p.waitForTimeout(400);
    check('القايمة المنسدلة فيها الـ 14 قسم', await p.evaluate(() => document.querySelectorAll('#tradeDrop [data-act="choose-trade"]').length) === 14);
    await p.click('#tradeDrop [data-v="carpentry"]'); await p.waitForTimeout(1200);
    check('اتحفظت المهنة واتفتح قسمها', await p.evaluate(() => localStorage.getItem('arzaqi_my_trade_v1')) === 'carpentry' && await p.evaluate(() => window.__hisabatiLauncher.current) === 'carpentry');
    await p.evaluate(() => window.__hisabatiLauncher.goHome()); await p.waitForTimeout(900);
    check('الكارت بقى «مهنتك: النجارة» وزرار «تغيير المهنة»', await p.evaluate(() => { const t = document.querySelector('#myTradeCard').innerText; return /مهنتك/.test(t) && /النجارة/.test(t) && /تغيير المهنة/.test(t); }));
    // 2.9.9: تشغيل جديد → الصفحة الرئيسية بكارت المهنة (مش فتح تلقائي للقسم)
    const p2 = await (await b.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() })).newPage();
    await p2.goto(BASE + 'Main-App/'); await p2.waitForTimeout(1500);
    check('تشغيل جديد: الصفحة الرئيسية هي اللي ظهرت (من غير فتح القسم لوحده)', await p2.evaluate(() => window.__hisabatiLauncher.current) == null);
    check('وفيها كارت «مهنتك: النجارة»', /النجارة/.test(await p2.textContent('#myTradeCard')));
    await p2.click('#myTradeCard [data-act="open-my-trade"]'); await p2.waitForTimeout(1200);
    check('دوسة على الكارت بتفتح قسم النجارة', await p2.evaluate(() => window.__hisabatiLauncher.current) === 'carpentry');
    await p2.context().close();
    // من غير مهنة تاني
    await p.click('#settingsBtn'); await p.waitForTimeout(400);
    await p.click('#settingsBody [data-act="open-trade-pick"]'); await p.waitForTimeout(400);
    await p.click('#tradeBody [data-v=""]'); await p.waitForTimeout(500);
    check('«من غير مهنة محددة» بيرجّع الرئيسية بكل الأقسام', await p.evaluate(() => localStorage.getItem('arzaqi_my_trade_v1')) === null);
    check('من غير أخطاء JavaScript', errs.length === 0, errs);
    await ctx.close();
  }

  console.log('\n[3] أسعاري: الحفظ');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'Main-App/'); await p.evaluate(NOGUIDE); await p.reload(); await p.waitForTimeout(900);
    await p.click('#settingsBtn'); await p.waitForTimeout(400);
    await p.click('#settingsBody [data-act="open-prices"]'); await p.waitForTimeout(400);
    check('من غير مهنة: «أسعاري» بيطلب تختار مهنتك الأول', await p.evaluate(() => document.querySelector('#tradeSheet').classList.contains('open')));
    await p.click('#tradeBody [data-v="metalwork"]'); await p.waitForTimeout(600);
    check('بعد الاختيار بيفتح أسعار الحدادة', await p.evaluate(() => document.querySelector('#pricesSheet').classList.contains('open') && /الحدادة/.test(document.querySelector('#pricesBody').innerText)));
    check('فيه خانة لكل نوع شغل', await p.evaluate(() => ['laser', 'hand', 'door', 'roof', 'piece'].every(k => document.querySelector(`#pricesBody [data-price="${k}"]`))));
    await p.fill('#pricesBody [data-price="laser"]', '١٢٥٠'); await p.fill('#pricesBody [data-price="door"]', '900'); await p.fill('#pricesBody [data-price="door"]', '');
    await p.waitForTimeout(300);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('arzaqi_prices_v1')));
    check('بيتحفظ لوحده (والأرقام العربي بتتحول)، والفاضي بيتشال', st.metalwork && st.metalwork.laser === 1250 && !('door' in st.metalwork), st);
    await p.goBack(); await p.waitForTimeout(400);
    check('الرجوع من أسعاري بيرجّع للإعدادات', await p.evaluate(() => document.querySelector('#settingsSheet').classList.contains('open') && !document.querySelector('#pricesSheet').classList.contains('open')));
    // المحارة: نفس خانات كارت الأسعار اللي جوه القسم
    await p.evaluate(() => localStorage.setItem('arzaqi_my_trade_v1', 'plastering'));
    await p.click('#settingsBody [data-act="open-prices"]'); await p.waitForSelector('#pricesBody [data-price="inner"]');
    const pk = await p.$$eval('#pricesBody [data-price]', els => els.map(e => e.dataset.price).join());
    check('أسعار المحارة: نفس خانات الأسعار اللي جوه القسم', pk === 'inner,outer,gyps,graf,ceil,lm,scaffold,day', pk);
    check('من غير أخطاء JavaScript', errs.length === 0, errs);
    await ctx.close();
  }

  console.log('\n[4] الأقسام بتبدأ الفاتورة/البند الجديد بأسعارك');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(P => { try { localStorage.setItem('arzaqi_prices_v1', JSON.stringify(P)); localStorage.setItem('arzaqi_guide_off', '1'); } catch (e) {} }, PRICES);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const open = async d => { await p.goto(BASE + 'Trade-Modules/' + d + '/'); await p.waitForTimeout(1300); };

    await open('Electrical');
    const inv = await p.evaluate(() => { createNewInvoice(false); const i = appData.invoices[0]; return [i.newPointPrice, i.profileMeterPrice, i.plasterProfilePrice]; });
    check('الكهرباء: فاتورة جديدة بسعر النقطة والبروفايل', JSON.stringify(inv) === '[85,175,40]', inv);

    await open('Metalwork');
    await p.click('[data-act="quickKind"][data-kind="laser"]'); await p.waitForTimeout(500);
    check('الحدادة: بند بوابة ليزر جديد بيبدأ بسعرك', await p.inputValue('#f_price') === '1250', await p.inputValue('#f_price'));
    await p.evaluate(() => document.querySelector('#sheet [data-act="closeSheet"], #sheet .sheet-close, [data-act="close"]') && 0);

    await open('Carpentry');
    const carp = await p.evaluate(() => { const blank = window.CarpApp; return null; });
    await p.click('[data-act="quickCat"][data-cat="wardrobe"]'); await p.waitForTimeout(500);
    const it = await p.evaluate(() => { const s = window.CarpApp.state(); return s && s.it ? { m: s.it.method, price: s.it.price, units: s.it.parts && s.it.parts.unitsPrice, doors: s.it.parts && s.it.parts.doorsPrice } : null; });
    check('النجارة: دولاب جديد بيبدأ بأسعار الأجزاء', it && it.units === 900 && it.doors === 450, it);
    await p.evaluate(() => { const b = document.querySelector('[data-act="setMethod"][data-v="lm"]'); if (b) b.click(); });
    await p.waitForTimeout(300);
    const it2 = await p.evaluate(() => { const s = window.CarpApp.state(); return s.it.method + ':' + s.it.price; });
    check('النجارة: تغيير طريقة الحساب بيجيب سعرها', /^lm:2200$/.test(it2), it2);

    await open('Masonry');
    await p.click('[data-act="quickKind"][data-kind="walls"]'); await p.waitForTimeout(600);
    const mas = await p.evaluate(() => { const E = window.MasonApp.editor(); return E && E.it && E.it.labor ? E.it.labor.method + ':' + E.it.labor.price : null; });
    check('البناء: بند حوائط جديد بيبدأ بسعر المتر', mas === 'sqm:160', mas);

    await open('Gypsum');
    await p.evaluate(() => { DB().projects.push({ id: 'p1', name: 'مشروع', items: [], payments: [], expenses: [], scope: 'labor', status: 'active' }); openItemSheet('p1'); });
    await p.waitForTimeout(500);
    check('الجبس: بند جديد (جبسون بورد م²) بيبدأ بسعرك', await p.evaluate(() => (document.querySelector('#itemForm [data-k="laborRate"]') || {}).value) === '210');

    await open('Plastering');
    const pl = await p.evaluate(() => [window.PlasterStore.newItem('int_cement').laborRate, window.PlasterStore.newItem('gr_coarse').laborRate, window.PlasterStore.newItem('int_fine').laborRate]);
    check('المحارة: بند جديد بيبدأ بسعر نوع الشغل (والفاضي فاضي)', JSON.stringify(pl) === '[95,140,""]', pl);
    check('من غير أخطاء JavaScript', errs.length === 0, errs);
    await ctx.close();
  }

  const pool = async (list, fn) => { const q = list.slice(); await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) await fn(q.shift()); })); };

  console.log('\n[5] الأقسام الموحّدة: السعر اللي كتبته في «أسعاري» هو سعر أول فاتورة');
  {
    const UNI = ['Plumbing', 'HVAC', 'Painting', 'Flooring', 'Gypsum', 'Plastering', 'Metalwork', 'Carpentry', 'Masonry', 'LowCurrent', 'Aluminium', 'Marble', 'Automotive'];
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(NOGUIDE);
    await pool(UNI, async dir => {
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(BASE + 'Trade-Modules/' + dir + '/app.html'); await p.waitForFunction(() => window.AZ_TRADE && typeof createNewInvoice === 'function');
      const r = await p.evaluate(() => {
        const T = window.AZ_TRADE, ks = T.pricing.fields.filter(f => !f.cfg && !f.only).map(f => f.k).concat(T.board.fields.filter(f => f.price).map(f => f.price));
        const all = JSON.parse(localStorage.getItem('arzaqi_prices_v1') || '{}'); all[T.id] = Object.fromEntries(ks.map((k, i) => [k, 100 + i]));
        localStorage.setItem('arzaqi_prices_v1', JSON.stringify(all));
        createNewInvoice(false);
        const inv = appData.invoices[0], bad = ks.filter((k, i) => (inv.prices[k] !== 100 + i));
        // تغيير السعر في الفاتورة بتاعها هي بس، والجديدة بترجع لـ«أسعاري»
        inv.prices[ks[0]] = 7; saveToStorage(); createNewInvoice(false);
        return { n: ks.length, bad, next: appData.invoices[0].prices[ks[0]], prev: inv.prices[ks[0]], full: T.pricing.seg ? T.pricing.seg.opts.length : 0 };
      });
      check(`${dir}: ${r.n} سعر وصلوا للفاتورة، والتعديل جوه فاتورة ما بيغيّرش «أسعاري»`, !r.bad.length && r.next === 100 && r.prev === 7, r);
      check(`${dir}: من غير أخطاء`, errs.length === 0, errs);
      await p.close();
    });
    await ctx.close();
  }

  console.log('\n[6] الشكل القديم: قوايم الأسعار بتتفتح بالطلب');
  const LINKS = { Plumbing: 'قوائم الأسعار', HVAC: 'قوائم الأسعار', Painting: 'قوائم الأسعار', Flooring: 'أنواع الأرضيات والأعمال', LowCurrent: 'المصنعية', Aluminium: 'المصنعية والإعدادات', Marble: 'المصنعية', Automotive: 'الأسعار والإعدادات' };
  await pool(Object.entries(LINKS), async ([dir, txt]) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'Trade-Modules/' + dir + '/'); await p.waitForTimeout(800);
    await p.evaluate(d => { localStorage.setItem('arzaqi_guide_test', '1'); sessionStorage.setItem('arzaqi_goto', JSON.stringify({ dir: d, go: 'prices', at: Date.now() })); }, dir);
    await p.reload();
    // بنستنى الطلب يخلص (المفتاحين المؤقتين بيتمسحوا) مش وقت ثابت: الجهاز المضغوط بيتأخر عن 2.6 ثانية
    await p.waitForFunction(() => sessionStorage.getItem('arzaqi_goto') === null && localStorage.getItem('arzaqi_guide_off') === null, null, { timeout: 12000 }).catch(() => {});
    await p.waitForTimeout(700);
    const r = await p.evaluate(t => {
      const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      const heads = [...document.querySelectorAll('h1, h2, h3, .page-title, .tool-title, .pg-title, b, strong')].filter(vis).map(e => e.textContent.trim());
      return { hit: heads.some(h => h.includes(t)), guide: !!document.querySelector('.azg-root.azg-on'), flag: sessionStorage.getItem('arzaqi_goto'), off: localStorage.getItem('arzaqi_guide_off') };
    }, txt);
    check(`${dir}: اتفتحت «${txt}» على طول`, r.hit, r);
    check(`${dir}: من غير الشرح فوقها، والطلب اتمسح`, !r.guide && r.flag === null && r.off === null, r);
    check(`${dir}: من غير أخطاء`, errs.length === 0, errs);
    await ctx.close();
  });

  await b.close();
  console.log(`\nالنتيجة: ${ok} نجح · ${bad} فشل`);
  process.exit(bad ? 1 : 0);
})();
