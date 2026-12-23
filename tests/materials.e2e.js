/*
 * «قايمة خاماتي» (Shared-Assets/brand/materials.js) في الأقسام الـ 14 — كله بالضغط والكتابة على الشاشة:
 *  [1] القايمة: إضافة خامة بكل خاناتها، كذا مقاس وكذا ماركة مرة واحدة، تعديل وحذف وبحث، ومن غير تكرار.
 *  [2] الكشف: كتابة الاسم بتطلّع الخامات اللي بنفس الاسم، والاختيار بيملا كل الخانات — والسعر والمجموع وواتساب والورقة.
 *  [3] الاختيار من القايمة بكمياتها، ووحدات المهنة (عدّ / كمية) ووحدة تانية، وخامات الكشوفات القديمة.
 *  [4] الحفظ: بعد إعادة الفتح، وفي نسخة القسم، وفي النسخة الاحتياطية للتطبيق كله.
 *  [5] الشكل: موبايل 320 و360، وشاشة قصيرة (الكيبورد مفتوح)، والوضع الليلي.
 *  [6] المقاس والتوصيف زي الماركات: كذا واحد مع بعض، و«+ … تاني» لأي حاجة مش موجودة، وبتفضل محفوظة للمرة الجاية — في القايمة والكشف والورقة وواتساب.
 *  [7] الكابل (كهرباء وتكييف): عدد الأطراف الأول وبعده مقاس الطرف، ومكتوب «3 طرف × 2.5 ملم» في كل حتة.
 * usage: node tests/materials.e2e.js http://127.0.0.1:8790/ [Section ...]
 */
const { chromium } = require('playwright');
const { UNIFIED, pageUrl, pool } = require('./_sections.js');
const BASE = (process.argv[2] || 'http://127.0.0.1:8790/').replace(/\/?$/, '/');
const ONLY = process.argv.slice(3);
const QTY = ['متر', 'سم', 'م²', 'م³', 'قدم', 'كجم', 'كيلو', 'جرام', 'طن', 'لتر', 'نقلة'];
let passed = 0, failed = 0;
const newCheck = log => (name, cond, x) => { if (cond) { passed++; log('  ✔ ' + name); } else { failed++; log('  ✘ ' + name + (x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 1200) : '')); } };

async function openPage(b, sec, ctx) {
  if (!ctx) {
    ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-EG', serviceWorkers: 'block', hasTouch: true });
    await ctx.addInitScript(() => { try { localStorage.setItem('arzaqi_guide_off', '1'); } catch (e) {} window.print = () => {}; window.open = u => { window.__opened = u; return null; }; });
  }
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
  await p.goto(pageUrl(BASE, sec)); await ready(p);
  return p;
}
const ready = p => p.waitForFunction(() => typeof computeInvoice === 'function' && window.MatLib && document.querySelector('#openMatLib svg'));
const depth = (p, n) => p.waitForFunction(n => overlayStack.length === n && !(history.state && history.state.ovDepth > n), n);
const vis = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }, s);
const saved = p => p.evaluate(() => (JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}').matLib || []).map(m => [m.name, m.spec, m.brand, m.unit, m.note, m.price]));
const rows = p => p.$$eval('#libBox .lib-row .m-name', e => e.map(x => x.textContent.trim()));
const toast = p => p.$eval('#appToast', e => e.textContent);

async function run(b, sec, log) {
  const check = newCheck(log), p = await openPage(b, sec);
  const T = await p.evaluate(() => ({ units: MAT_UNITS.slice(), names: [...document.querySelectorAll('#matChips .chip')].map(b => [b.dataset.name, b.dataset.unit]),
    rule: (MAT_SIZES.find(r => !r.cores && r.values.length >= 3) || {}).label }));
  const qty = T.units.filter(u => QTY.includes(u)), cnt = T.units.filter(u => !QTY.includes(u));

  // ---------- [1] القايمة ----------
  await p.click('#navBtn-docs'); await p.click('#docsTabMat');
  check('كارت «قايمة خاماتي» في الكشوفات', (await vis(p, '#openMatLib')) && !(await p.$eval('#matLibCount', e => e.textContent)));
  await p.click('#openMatLib'); await depth(p, 1);
  check('القايمة فاضية وبتشرح نفسها', /القايمة لسه فاضية/.test(await p.$eval('#libBox', e => e.textContent)) && !(await vis(p, '#libFind')) && !(await vis(p, '#libOld .card')));
  await p.click('#libAdd'); await depth(p, 2);
  const f = await p.evaluate(() => { const v = s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; };
    return { qty: v('#miQty'), price: v('#miPrice'), keep: v('#miKeep'), live: v('#miLive'), title: matItemTitle.textContent, label: [...document.querySelectorAll('#miPriceField label')].filter(l => l.getClientRects().length).map(l => l.textContent.trim()) }; });
  check('فورم القايمة: من غير كمية، وفيه «آخر سعر»', !f.qty && f.price && !f.keep && !f.live && f.label.length === 1 && /^آخر سعر/.test(f.label[0]), f);
  const g = await p.$$eval('#miUnits .u-group', e => e.map(x => [x.querySelector('.u-t').textContent, [...x.querySelectorAll('[data-u]')].map(b => b.dataset.u)]));
  const by = Object.fromEntries(g);
  check('وحدات المهنة متقسمة عدّ وكمية', JSON.stringify(by['وحدات العدّ']) === JSON.stringify(cnt) && JSON.stringify(by['وحدات الكمية']) === JSON.stringify(qty) && cnt.length > 1 && qty.length > 0 && new Set(T.units).size === T.units.length, [g, T.units]);
  check('كل خامة جاهزة وحدتها من وحدات المهنة', T.names.length > 9 && T.names.every(n => T.units.includes(n[1])), T.names.filter(n => !T.units.includes(n[1])));
  await p.click('#saveMatItemBtn');
  check('من غير اسم مبيتحفظش', /اكتب اسم الخامة/.test(await toast(p)) && !(await saved(p)).length);

  const A = { name: 'خامة أولى ممتازة', brand: 'ماركة ألف', unit: qty[0], note: 'لون أبيض', price: 125.5 };
  const fill = async m => { for (const [id, v] of [['miName', m.name], ['miSpec', m.spec], ['miBrand', m.brand], ['miNote', m.note], ['miPrice', m.price]]) if (v !== undefined) await p.fill('#' + id, String(v)); if (m.unit) await p.click(`#miUnits [data-u="${m.unit}"]`); };
  await fill(Object.assign({ spec: '10 سم' }, A)); await p.click('#miAgain');
  const again = await p.evaluate(() => [miName.value, miSpec.value, miBrand.value, matItemUnit, miPrice.value, overlayStack.length]);
  check('«حفظ وإضافة مقاس تاني»: الاسم والماركة والوحدة بيفضلوا، والمقاس والسعر بيفضوا', JSON.stringify(again) === JSON.stringify([A.name, '', A.brand, A.unit, '', 2]), again);
  for (const [spec, price] of [['2.5 سم', 40], ['5 سم', 70]]) { await fill({ spec, price }); await p.click('#miAgain'); }
  await fill({ spec: '٥ سم', price: 75 }); await p.fill('#miName', 'خامه اولي ممتازة'); await p.click('#saveMatItemBtn'); await depth(p, 1);
  const s1 = await saved(p);
  check('اتحفظت بكل خاناتها، ونفس الخامة بكتابة مختلفة مبتتكررش (سعرها بس بيتحدّث)', s1.length === 3 && JSON.stringify(s1[0]) === JSON.stringify([A.name, '10 سم', A.brand, A.unit, A.note, A.price]) && s1[2][5] === 75, s1);
  check('مترتبة بالمقاس: 2.5 ثم 5 ثم 10', JSON.stringify(await rows(p)) === JSON.stringify([A.name + ' 2.5 سم', A.name + ' 5 سم', A.name + ' 10 سم']), await rows(p));

  // كذا مقاس مرة واحدة من المقاسات الجاهزة
  let multi = 0, sizeName = '';
  if (T.rule) {
    sizeName = await p.evaluate(() => { const r = MAT_SIZES.find(r => !r.cores && r.values.length >= 3); const hit = [...document.querySelectorAll('#matChips .chip')].find(b => sizeRule(b.dataset.name) === r); return hit ? hit.dataset.name : ''; });
    await p.click('#libPlus'); await p.click(`#matChips [data-name="${sizeName}"]`);
    for (const i of [2, 0, 1]) await p.click(`#miWireChips .chip >> nth=${i}`);
    const m = await p.evaluate(() => [miSpec.value, document.querySelectorAll('#miWireChips .chip.on').length, miPriceField.getClientRects().length]);
    check('كذا مقاس مرة واحدة: المختار متعلّم، وخانة السعر بتستخبى', m[0].split('، ').length === 3 && m[1] === 3 && m[2] === 0, m);
    await p.fill('#miBrand', 'ماركة باء'); await p.click('#saveMatItemBtn'); await depth(p, 1); multi = 3;
    const got = (await saved(p)).filter(x => x[0] === sizeName), vals = await p.evaluate(n => sizeRule(n).values.slice(0, 3), sizeName);
    check(`«${sizeName}» اتحفظت 3 خامات، كل مقاس لوحده`, got.length === 3 && vals.every(v => got.some(x => x[1] === v)) && got.every(x => x[2] === 'ماركة باء' && x[5] === 0), got);
  } else check('القسم ده ملوش مقاسات جاهزة', true);

  if (T.rule) {   // مقاسات مكتوبة وبعدها ضغطة على مقاس جاهز: الاتنين بيفضلوا، واللي مش جاهز بيبقى زرار زيهم
    await p.click('#libPlus'); await p.click(`#matChips [data-name="${sizeName}"]`);
    const v0 = await p.$eval('#miWireChips .chip >> nth=0', e => e.dataset.v), v2 = await p.$eval('#miWireChips .chip >> nth=2', e => e.dataset.v);
    await p.fill('#miSpec', `${v0}، 777`); const on1 = await p.$$eval('#miWireChips .chip.on', e => e.map(x => x.dataset.v)); await p.click('#miWireChips .chip >> nth=2');
    const mix = [await p.inputValue('#miSpec'), await p.$$eval('#miWireChips .chip.on', e => e.map(x => x.dataset.v))];
    await p.click('#miWireChips .chip[data-v="777"]'); await p.click('#miWireChips .chip >> nth=2'); const text = await p.inputValue('#miSpec');
    check('المقاسات المكتوبة بتفضل مع المختارة بالضغط، والضغطة التانية بتشيل', on1.join() === v0 && mix[0] === `${v0}، 777، ${v2}` && mix[1].join() === [v0, v2, '777'].join() && text === v0, [on1, mix, text]);
    await p.click('#matItemSheet .close-x'); await depth(p, 1);
  }
  // مقاسات مكتوبة بفواصل: كل مقاس خامة — و«1،5» (كسر) بيفضل مقاس واحد
  await p.click('#libPlus'); await p.fill('#miName', 'خامة بفواصل'); await p.fill('#miSpec', '35، ٥٠، 70 مم');
  const hint = await p.evaluate(() => [miCount.getClientRects().length ? miCount.textContent : '', miPriceField.getClientRects().length]);
  await p.click('#miAgain'); await p.fill('#miSpec', '1،5'); const one = await p.$eval('#miPriceField', e => e.getClientRects().length); await p.click('#saveMatItemBtn'); await depth(p, 1);
  const comma = (await saved(p)).filter(x => x[0] === 'خامة بفواصل').map(x => x[1]);
  check('مقاسات مكتوبة بفواصل: كل مقاس بيتحفظ لوحده', /هيتضاف لقايمتك 3 خامات — كل مقاس لوحده/.test(hint[0]) && hint[1] === 0 && one === 1 && JSON.stringify(comma) === JSON.stringify(['35', '٥٠', '70 مم', '1،5']), [hint, one, comma]);
  for (const _ of comma) { await p.click('#libBox .lib-row:has-text("خامة بفواصل") [data-act="del"]'); await p.click('#appConfirmYesBtn'); }

  // كذا ماركة مرة واحدة: بالكتابة، و«+ ماركة تانية»، ومن الماركات اللي كتبها قبل كده، ومع كذا مقاس
  const B = 'صنف بماركات', J = 'ماركة جيم', of = async n => (await saved(p)).filter(x => x[0] === n);
  const brand = () => p.evaluate(() => { const seen = e => e.getClientRects().length > 0, all = [...document.querySelectorAll('#miBrandChips [data-v]')];
    return { v: miBrand.value, on: all.filter(x => x.classList.contains('on')).map(x => x.dataset.v), all: all.map(x => x.dataset.v), add: seen(miBrandChips) && !!miBrandChips.querySelector('.u-add'), hint: seen(miCount) ? miCount.textContent : '', price: seen(miPriceField), focus: document.activeElement.id }; });
  await p.click('#libPlus'); await p.fill('#miName', B);
  const b0 = await brand();
  check('خانة الماركة بتقول إنها بتاخد أكتر من ماركة، وتحتها الماركات اللي كتبها قبل كده', b0.add && b0.all.includes(A.brand) && !b0.on.length && !b0.hint && b0.price && /ماركة أو أكتر/.test(await p.getAttribute('#miBrand', 'placeholder')), b0);
  await p.fill('#miBrand', J); const b1 = await brand(); await p.tap('#miBrandChips .u-add'); const b2 = await brand(); await p.tap(`#miBrandChips [data-v="${A.brand}"]`); const b3 = await brand();
  check('«+ ماركة تانية» وضغطة على ماركة من ماركاته: الاتنين متعلّمين، والسعر بيستخبى', b1.price && !b1.hint && b2.v === J + '، ' && b2.focus === 'miBrand' && b2.on.join() === J && b3.v === `${J}، ${A.brand}` && b3.on.length === 2 && /هيتضاف لقايمتك خامتين — كل ماركة لوحدها/.test(b3.hint) && !b3.price, [b1, b2, b3]);
  await p.tap(`#miBrandChips [data-v="${J}"]`); const b4 = await brand(); await p.fill('#miBrand', `${A.brand}، ماركه الف`); const b5 = await brand(); await p.fill('#miBrand', 'مارك'); await p.tap(`#miBrandChips [data-v="${A.brand}"]`); const b6 = await brand();
  check('ضغطة تانية بتشيل الماركة، ونفس الماركة بكتابة مختلفة ماركة واحدة، وأول حروفها بتتكمّل', b4.v === A.brand && b4.price && !b5.hint && b5.price && b6.v === A.brand, [b4, b5, b6]);
  await fill({ spec: '10، 16', brand: `${J}، ${A.brand}`, unit: cnt[1], note: 'نفس الملاحظة' });
  const b7 = await brand(); await p.click('#miAgain');
  const b9 = [await p.inputValue('#miName'), await p.inputValue('#miBrand'), await p.inputValue('#miSpec'), await toast(p)], four = await of(B);
  check('كذا مقاس × كذا ماركة: كل واحدة خامة لوحدها بنفس الوحدة والملاحظة', /هيتضاف لقايمتك 4 خامات — كل مقاس بكل ماركة\.$/.test(b7.hint) && !b7.price && four.length === 4 && ['10', '16'].every(s => [J, A.brand].every(b => four.some(x => x[1] === s && x[2] === b))) && four.every(x => x[3] === cnt[1] && x[4] === 'نفس الملاحظة' && x[5] === 0) && /اتحفظ في قايمتك 4 خامات/.test(b9[3]), [b7, four, b9]);
  await p.fill('#miSpec', '16'); const dupSay = (await brand()).hint; await p.click('#miAgain'); const dup = [await toast(p), (await of(B)).length];
  check('والفورم بيفضل بالماركات لمقاس تاني، والموجود مبيتكررش', b9[0] === B && b9[1] === `${J}، ${A.brand}` && b9[2] === '' && /كل اللي اخترته موجود في قايمتك/.test(dupSay) && /الخامات دي موجودة في قايمتك/.test(dup[0]) && dup[1] === 4, [b9, dupSay, dup]);
  await p.click('#matItemSheet .close-x'); await depth(p, 1);
  await p.click(`#libBox .lib-row:has-text("${B} 10") >> nth=0`); await depth(p, 2);
  const e0 = await brand(); await p.tap(`#miBrandChips [data-v="${J}"]`); const e1 = await brand(); await p.tap(`#miBrandChips [data-v="${J}"]`); const e2 = await brand(); await p.click('#matItemSheet .close-x'); await depth(p, 1);
  check('تعديل خامة: ماركة واحدة، والضغط على ماركة تانية بيبدّلها', e0.v === A.brand && !e0.add && e0.on.join() === A.brand && e1.v === J && e1.on.join() === J && !e1.hint && e1.price && e2.v === '' && (await of(B)).length === 4, [e0, e1, e2]);
  multi += 4;
  await p.click('#libPlus'); await p.click(`#matChips [data-name="${B}"]`); const un = [await p.evaluate(() => matItemUnit)];
  await p.fill('#miSpec', '25'); await p.click(`#miUnits [data-u="${qty[0]}"]`); await p.click('#miAgain'); await p.click(`#matChips [data-name="${B}"]`); un.push(await p.evaluate(() => matItemUnit)); await p.click('#matItemSheet .close-x'); await depth(p, 1);
  check('الاسم المسجّل بيبدأ بآخر وحدة اختارها ليه', un.join() === [cnt[1], qty[0]].join() && (await of(B)).length === 5, un); multi += 1;
  if (sec === 'Electrical') check('الكهرباء: قطر 1 مم أول مقاسات السلك وبيتحفظ', (await p.evaluate(() => [sizeRule('سلك').values[0], sizeRule('كابل').values[0]].join())) === '1,1' && (await rows(p)).includes('سلك 1 مم'), await rows(p));

  // البحث: مقاس، ماركة، همزات وتاء مربوطة، أرقام عربي
  const seek = async q => { await p.fill('#libSearch', q); return rows(p); };
  check('البحث بالاسم من غير همزات وبالمقاس بأرقام عربي وبالماركة', (await seek('خامه اولى ٥')).join() === [A.name + ' 2.5 سم', A.name + ' 5 سم'].join() && (await seek('ماركه الف 10')).join() === [A.name + ' 10 سم', B + ' 10'].join() && (await seek('مش موجودة خالص')).length === 0 && /مفيش خامة بالاسم ده/.test(await p.$eval('#libBox', e => e.textContent)));
  await p.fill('#libSearch', '');
  // تعديل وحذف
  await p.click('#libBox .lib-row:has-text("خامة أولى ممتازة 10 سم")'); await depth(p, 2);
  check('التعديل بيفتح بكل الخانات', JSON.stringify(await p.evaluate(() => [miName.value, miSpec.value, miBrand.value, matItemUnit, miNote.value, miPrice.value, miAgain.textContent.trim()])) === JSON.stringify([A.name, '10 سم', A.brand, A.unit, A.note, '125.5', 'ضيف مقاس أو وصف تاني']));
  await p.fill('#miPrice', '130'); await p.click('#saveMatItemBtn'); await depth(p, 1);
  check('التعديل اتحفظ من غير ما يزوّد خامة', (await saved(p)).length === 3 + multi && (await saved(p)).some(x => x[1] === '10 سم' && x[5] === 130));
  await p.click('#libPlus'); await fill({ name: 'خامة للحذف <b onclick="x()">' }); await p.click('#saveMatItemBtn'); await depth(p, 1);
  check('الاسم بيتعرض كلام عادي مش كود', (await p.$$eval('#libBox b[onclick]', e => e.length)) === 0 && (await rows(p)).some(x => x.includes('<b onclick')));
  await p.click('#libBox .lib-row:has-text("خامة للحذف") [data-act="del"]'); await p.click('#appConfirmNoBtn');
  const n0 = (await saved(p)).length;
  await p.click('#libBox .lib-row:has-text("خامة للحذف") [data-act="del"]'); await p.click('#appConfirmYesBtn');
  check('الحذف بتأكيد، ومن غير ما نخرج من الصفحة', n0 === 4 + multi && (await saved(p)).length === 3 + multi && (await vis(p, '#libBox')));
  await p.click('#libPage .icon-btn'); await depth(p, 0);
  check('عدد الخامات على الكارت', (await p.$eval('#matLibCount', e => e.textContent)) === String(3 + multi));

  // ---------- [2] الكشف ----------
  await p.click('#btnNewMatList'); await depth(p, 1);
  await p.fill('#mlName', 'الحاج محمود'); await p.click('#btnAddMatItem'); await depth(p, 2);
  check('الفورم في الكشف: الكمية ظاهرة، ومن غير سعر لحد ما يختار مين هيشتري', (await vis(p, '#miQty')) && !(await vis(p, '#miPrice')) && !(await vis(p, '#miSuggest')));
  check('أسامي خاماته أول الاختيارات السريعة', (await p.$$eval('#matChips .chip.mine', e => e.map(x => x.dataset.name))).includes(A.name) && (await p.$eval('#matChips .chip', e => e.classList.contains('mine'))));
  await p.locator('#miName').pressSequentially('خامة');
  const sug = () => p.$$eval('#miSuggest:not(.hidden) button', e => e.map(x => x.textContent.trim()));
  const sg = await sug();
  check('كتابة الاسم بتطلّع كل الخامات اللي بنفس الاسم بمقاسها وماركتها ووحدتها', sg.length === 3 && sg.every(x => x.includes(A.name) && x.includes(A.brand) && x.includes(A.unit)) && sg[0].includes('2.5 سم') && sg[2].includes('130'), sg);
  await p.fill('#miName', 'خامة 5'); check('الاسم والمقاس مع بعض بيقربوا الاختيار', (await sug()).length === 2, await sug());
  await p.fill('#miName', 'اسم مش عندي'); check('اسم مش في القايمة: مفيش اقتراحات، ومفتاح الحفظ شغال', !(await sug()).length && (await vis(p, '#miKeep')) && (await p.isChecked('#miKeepBox')));
  await p.fill('#miName', B + ' 16'); const two = await sug(); await p.tap(`#miSuggest button:has-text("${J}")`);
  check('الخامة اللي ليها كذا ماركة: كل ماركة اقتراح لوحدها، والاختيار بيحط ماركته', two.length === 2 && two[0].includes(A.brand) && two[1].includes(J) && (await p.inputValue('#miBrand')) === J && !(await vis(p, '#miBrandChips')) && !(await vis(p, '#miCount')) && !/أكتر/.test(await p.getAttribute('#miBrand', 'placeholder')), two);
  await p.fill('#miName', 'أولى'); await p.tap('#miSuggest button:has-text("10 سم")');   // بالصباع زي الموبايل
  const filled = await p.evaluate(() => [miName.value, miSpec.value, miBrand.value, matItemUnit, miNote.value, document.activeElement.id, document.querySelector('#miUnits .on').dataset.u, miSuggest.getClientRects().length, miKnown.getClientRects().length > 0, miKeep.getClientRects().length]);
  check('الاختيار ملا كل الخانات والمؤشر راح للكمية', JSON.stringify(filled) === JSON.stringify([A.name, '10 سم', A.brand, A.unit, A.note, 'miQty', A.unit, 0, true, 0]), filled);
  await p.keyboard.type('4'); await p.click('#saveMatItemBtn'); await depth(p, 1);
  const items = () => p.evaluate(() => curMatList().items.map(x => [x.name, x.spec, x.brand, x.unit, x.note, x.qty, x.price]));
  check('اتضافت للكشف بالكمية', JSON.stringify(await items()) === JSON.stringify([[A.name, '10 سم', A.brand, A.unit, A.note, 4, 0]]), await items());
  await p.click('#buyer-me');
  check('«أنا هجيبها»: آخر سعر من القايمة اتحط لوحده والمجموع صح', (await items())[0][6] === 130 && /520/.test(await p.$eval('#mlTotalVal', e => e.textContent)) && /آخر أسعارك/.test(await toast(p)), [await items(), await toast(p)]);
  await p.click('#btnAddMatItem'); await depth(p, 2); await p.fill('#miName', 'خامة أولى'); await p.click('#miSuggest button:has-text("2.5 سم")');
  check('والسعر بيتملي مع الخانات لما هو اللي هيشتري', (await p.inputValue('#miPrice')) === '40' && /40/.test(await p.$eval('#miLiveTotal', e => e.textContent)));
  await p.fill('#miQty', '3'); await p.click('#miAgain');
  check('«حفظ وإضافة خامة تانية»: الفورم بيفضل مفتوح وفاضي والمؤشر على الاسم', JSON.stringify(await p.evaluate(() => [miName.value, miSpec.value, miBrand.value, miNote.value, miPrice.value, miQty.value, overlayStack.length, document.activeElement.id, curMatList().items.length])) === JSON.stringify(['', '', '', '', '', '1', 2, 'miName', 2]));
  // خامة جديدة مكتوبة في الكشف
  await fill({ name: 'خامة جديدة من الكشف', spec: 'مقاس 7', unit: cnt[1], price: 9 }); await p.click('#miAgain');
  check('خامة مكتوبة في الكشف بتتحفظ في القايمة كمان', /اتحفظت في قايمتك/.test(await toast(p)) && (await saved(p)).some(x => JSON.stringify(x) === JSON.stringify(['خامة جديدة من الكشف', 'مقاس 7', '', cnt[1], '', 9])), await saved(p));
  await p.fill('#miName', 'خامة من غير حفظ'); await p.click('#miKeep'); await p.click('#saveMatItemBtn'); await depth(p, 1);
  check('والمفتاح مقفول: في الكشف بس', !(await saved(p)).some(x => x[0] === 'خامة من غير حفظ') && (await items()).length === 4 && (await p.evaluate(() => settings.matLibAuto)) === false);
  await p.fill('#mlItems [data-price-id]', '140');
  check('السعر اللي بيتكتب في الكشف بيبقى آخر سعر في القايمة', (await saved(p)).some(x => x[1] === '10 سم' && x[5] === 140));

  // ---------- [3] الاختيار من القايمة ----------
  await p.click('#btnPickLib'); await depth(p, 2);
  const row = t => `#libBox .lib-row:has-text("${t}")`;
  check('الموجود في الكشف مكتوب جنبه كميته', /في الكشف: 4/.test(await p.$eval(row('10 سم'), e => e.textContent)) && !(await vis(p, '#libBar')) && !(await vis(p, '#libOld .card')));
  await p.click('#libPlus'); await depth(p, 3); await fill({ name: 'صنف للاختيار', brand: `${A.brand}، ${J}` }); await p.click('#saveMatItemBtn'); await depth(p, 2);
  check('وهو بيختار لكشف وضاف كذا ماركة: اتحفظوا، وهو بيختار منهم بنفسه', (await of('صنف للاختيار')).length === 2 && !(await p.$$('#libBox .lib-row.on')).length && !(await vis(p, '#libBar'))); multi += 2;
  await p.click(row(A.name + ' 5 سم')); await p.click(row('10 سم')); await p.click(row(A.name + ' 2.5 سم'));
  await p.fill(row(A.name + ' 5 سم') + ' input', '2.5'); await p.click(row('10 سم') + ' [data-step="1"]'); await p.click(row(A.name + ' 2.5 سم') + ' [data-step="-1"]');
  check('الكمية بالكتابة وبـ + و−، و− عند 1 بيشيل الاختيار', JSON.stringify(await p.$$eval('#libBox .lib-row.on input', e => e.map(x => x.value))) === JSON.stringify(['2.5', '2']) && /ضيف خامتين للكشف/.test(await p.$eval('#libDone', e => e.textContent)), await p.$$eval('#libBox .lib-row.on input', e => e.map(x => x.value)));
  await p.fill('#libSearch', '5 سم'); await p.fill('#libSearch', '');
  check('والاختيار بيفضل بعد البحث', (await p.$$('#libBox .lib-row.on')).length === 2);
  await p.click('#libDone'); await depth(p, 1);
  const it = await items();
  check('اتضافوا للكشف: الجديد صنف جديد، والموجود كميته زادت', it.length === 5 && it[0][5] === 6 && it[4][1] === '5 سم' && it[4][5] === 2.5 && it[4][6] === 75, it);
  // وحدة تانية
  await p.click('#btnAddMatItem'); await depth(p, 2); await p.fill('#miName', 'خامة بوحدة خاصة'); await p.click('#miUnits .u-add'); await p.fill('#miUnits .u-new input', 'ربطة كبيرة'); await p.keyboard.press('Enter');
  check('وحدة تانية بتتكتب وتتختار', (await p.evaluate(() => matItemUnit)) === 'ربطة كبيرة' && (await p.$eval('#miUnits .on', e => e.dataset.u)) === 'ربطة كبيرة');
  await p.click('#miAgain');
  check('وبتظهر بعد كده مع وحدات المهنة', (await vis(p, '#miUnits [data-u="ربطة كبيرة"]')) && (await p.evaluate(() => matItemUnit)) === 'عدد');
  const pre = T.names.find(n => n[1] !== 'عدد' && !n[0].includes('/'));
  await p.fill('#miName', pre[0]); const u1 = await p.evaluate(() => matItemUnit); await p.fill('#miName', 'أي كلام'); const u2 = await p.evaluate(() => matItemUnit);
  check('اسم خامة من المهنة بيحط وحدته لوحده', u1 === pre[1] && u2 === 'عدد', [pre, u1, u2]);
  await p.click('#matItemSheet .close-x'); await depth(p, 1);
  if (/^Plumbing/.test(sec)) {   // «ماسورة» و«شبك» في وحدات السباكة: مع وحدات العدّ، وفي الورقة وواتساب
    await p.click('#btnAddMatItem'); await depth(p, 2);
    const unit = () => p.evaluate(() => [matItemUnit, document.querySelector('#miUnits .on').dataset.u].join('/')), first = [];
    for (const n of ['مواسير تغذية PPR', 'مواسير صرف PVC']) { await p.click(`#matChips [data-name="${n}"]`); first.push(await unit()); }
    for (const n of ['مواسير تغذية PPR', 'مواسير صرف PVC 4', 'مواسير']) { await p.click('#matItemSheet .close-x'); await depth(p, 1); await p.click('#btnAddMatItem'); await depth(p, 2); await p.fill('#miName', n); first.push(await unit()); }
    check('السباكة: المواسير الجاهزة بتبدأ بـ«ماسورة» بالضغط وبالكتابة', first.length === 5 && first.every(x => x === 'ماسورة/ماسورة'), first);
    for (const [n, u, q] of [['مواسير تغذية PPR', '', '4'], ['أفيز', 'شبك', '5']]) { await p.click(`#matChips [data-name="${n}"]`); if (u) await p.click(`#miUnits [data-u="${u}"]`); await p.fill('#miQty', q); await p.click('#miAgain'); }
    await p.click('#matItemSheet .close-x'); await depth(p, 1);
    const t = await p.evaluate(() => { openMatPreview(false); const r = [mlItems.textContent, document.getElementById('printSheet').textContent, buildMatListText(curMatList())]; r.push([1, 4, 12].map(n => qtyUnit(n, 'ماسورة')).join('|')); return r; });
    await p.evaluate(() => closeOverlay()); await depth(p, 1);
    check('السباكة: «ماسورة» و«شبك» في الكشف والورقة وواتساب، والجمع مظبوط', cnt.includes('ماسورة') && cnt.includes('شبك') && t.slice(0, 3).every(x => x.includes('4 مواسير') && x.includes('5 شبك')) && t[3] === '1 ماسورة|4 مواسير|12 ماسورة', [cnt, t]);
    await p.evaluate(() => { curMatList().items.splice(-2); saveMatLists(); renderMatItems(); });
  }
  // الورقة وواتساب
  const out = await p.evaluate(() => { openMatPreview(false); const t = document.getElementById('printSheet').textContent; const w = buildMatListText(curMatList()); return { t, w }; });
  check('الورقة وواتساب فيهم الاسم والمقاس والماركة والوحدة', [out.t, out.w].every(x => x.includes(A.name) && x.includes('10 سم') && x.includes(A.brand) && x.includes(A.unit)), out.w);
  await p.evaluate(() => closeOverlay()); await depth(p, 1);

  // خامات الكشوفات القديمة: بتتعرض مرة واحدة
  await p.evaluate(() => { matLists.push(normalizeMatLists([{ clientName: 'قديم', buyer: 'me', items: [{ name: 'خامة من كشف قديم', spec: 'كبير', unit: 'علبة', price: 33, qty: 2 }, { name: 'خامة من كشف قديم', spec: 'كبير', unit: 'علبة', qty: 1 }, { name: 'خامة من كشف قديم', spec: 'صغير', unit: 'علبة', qty: 5 }] }])[0]); saveMatLists(); });
  await p.click('#matPage .icon-btn'); await depth(p, 0); await p.click('#openMatLib'); await depth(p, 1);
  const oldText = await p.$eval('#libOld', e => e.textContent), before = (await saved(p)).length;
  const one1 = await p.evaluate(() => { const k = matLists; matLists = [k[k.length - 1]]; matLists = normalizeMatLists([Object.assign({}, matLists[0], { items: matLists[0].items.slice(-1) })]); libSearch.oninput(); const t = libOld.textContent; matLists = k; libSearch.oninput(); return t; });
  check('وصيغة المفرد لو خامة واحدة', /خامة واحدة.*نضيفها؟.*ضيفها للقايمة/.test(one1.replace(/\s+/g, ' ')), one1);
  await p.click('#libOld [data-old="1"]');
  const old = (await saved(p)).filter(x => x[0] === 'خامة من كشف قديم');
  check('خامات الكشوفات اللي فاتت بتتضاف مرة واحدة من غير تكرار', /4 خامات/.test(oldText) && (await saved(p)).length === before + 4 && old.length === 2 && old.some(x => x[1] === 'كبير' && x[5] === 33) && !(await vis(p, '#libOld .card')), [oldText, old]);

  // ---------- [5] الشكل ----------
  const bad = [];
  const fits = async tag => { const r = await p.evaluate(() => { const W = innerWidth, out = []; document.querySelectorAll('#libPage.open *, #matItemSheet.open *').forEach(e => { if (e.closest('#matChips') || e.closest('svg')) return; const c = e.getBoundingClientRect(); if (c.width && (c.left < -1 || c.right > W + 1)) out.push(e.className || e.id || e.tagName); if (e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && !/INPUT/.test(e.tagName)) out.push('✂ ' + e.textContent.trim().slice(0, 30)); }); return out; }); if (r.length) bad.push([tag, r.slice(0, 4)]); };
  for (const [w, h, theme] of [[320, 640, 'light'], [360, 740, 'dark']]) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate(t => setTheme(t), theme);
    await fits(w + ' القايمة'); await p.click('#libPlus'); await depth(p, 2); await p.fill('#miBrand', 'ماركة اسمها طويل جدًا جدًا علشان الشاشة الصغيرة والكلام الكتير، ماركة تانية، '); await p.waitForTimeout(320); await fits(w + ' الفورم'); await p.click('#matItemSheet .close-x'); await depth(p, 1);
  }
  await p.click('#libPage .icon-btn'); await depth(p, 0);
  await p.click('#matListBox .inv-card'); await depth(p, 1);
  // زي الموبايل بالظبط: الفورم مفتوح، دوسة على الاسم، الكيبورد يطلع فالشاشة تقصر، وبعدين الكتابة
  await p.setViewportSize({ width: 360, height: 740 }); await p.click('#btnAddMatItem'); await depth(p, 2); await p.waitForTimeout(320); await p.tap('#miName'); await p.setViewportSize({ width: 360, height: 400 }); await p.waitForTimeout(150); await p.locator('#miName').pressSequentially('خامة');
  const k = await p.evaluate(() => { const s = matItemSheet.getBoundingClientRect(), n = miName.getBoundingClientRect(), r = [...document.querySelectorAll('#miSuggest button')].map(b => b.getBoundingClientRect()); return { name: n.top >= s.top - 1, seen: r.filter(x => x.top >= s.top && x.bottom <= Math.min(s.bottom, innerHeight) + 1).length }; });
  check('والكيبورد مفتوح (شاشة 400): الاسم ظاهر وتحته خامتين على الأقل', k.name && k.seen >= 2, k);
  await fits('الاقتراحات');
  await p.tap('#miSuggest button >> nth=1'); await p.waitForTimeout(100);
  const qv = await p.evaluate(() => { const s = matItemSheet.getBoundingClientRect(), r = miQty.getBoundingClientRect(); return [document.activeElement.id, r.top >= s.top - 1 && r.bottom <= Math.min(s.bottom, innerHeight) + 1, miSuggest.getClientRects().length]; });
  check('وبعد الاختيار خانة الكمية ظاهرة والكيبورد لسه مفتوح', qv[0] === 'miQty' && qv[1] && !qv[2], qv);
  check('مفيش حاجة طالعة أو مقصوصة في 320 و360 والليلي', !bad.length, bad);
  await p.click('#matItemSheet .close-x', { force: true }); await depth(p, 1);
  await p.setViewportSize({ width: 390, height: 844 });

  // ---------- [4] الحفظ ----------
  const full = await saved(p);
  await p.reload(); await ready(p);
  check('كله موجود بعد إعادة الفتح', JSON.stringify(await saved(p)) === JSON.stringify(full) && (await p.evaluate(() => MatLib.all().length)) === full.length && full.length === 8 + multi, full.length);
  await p.evaluate(() => { setTheme('light'); saveSettings(); });
  const copy = await p.evaluate(() => new Promise(done => { window.downloadJSON = o => done(JSON.stringify(o)); exportBackupJSON(); }));
  const q = await openPage(b, sec);
  await q.evaluate(() => { switchView('materials'); MatLib.open(false); }); await q.click('#libAdd'); await q.fill('#miName', 'خامة على الموبايل التاني'); await q.click('#saveMatItemBtn'); await depth(q, 1);
  await q.setInputFiles('input[type=file][onchange*="importBackupJSON"]', { name: 'copy.json', mimeType: 'application/json', buffer: Buffer.from(copy) });
  await q.waitForSelector('#appConfirmModal.open'); await q.click('#appConfirmYesBtn'); await q.waitForFunction(n => (JSON.parse(localStorage.getItem(SETTINGS_KEY)).matLib || []).length >= n, full.length);
  const both = await saved(q);
  check('نسخة القسم فيها القايمة، والاستعادة بتسيب خامات الموبايل التاني', full.every(x => both.some(y => JSON.stringify(y) === JSON.stringify(x))) && both.some(x => x[0] === 'خامة على الموبايل التاني') && both.length === full.length + 1, [both.length, full.length]);
  // خامة اتعدّلت بعد ما اتعملت النسخة، وبعدين رجّع النسخة: القديمة والمعدّلة موجودين الاتنين، وبيفضلوا بعد إعادة الفتح
  await q.evaluate(() => { closeEverythingThen(() => {}); }); await depth(q, 0); await q.evaluate(() => { switchView('materials'); MatLib.open(false); });
  await q.click('#libBox .lib-row:has-text("مقاس 7")'); await q.fill('#miSpec', 'مقاس 7 معدّل'); await q.click('#saveMatItemBtn'); await depth(q, 1);
  await q.setInputFiles('input[type=file][onchange*="importBackupJSON"]', { name: 'copy.json', mimeType: 'application/json', buffer: Buffer.from(copy) });
  await q.waitForSelector('#appConfirmModal.open'); await q.click('#appConfirmYesBtn'); await q.waitForFunction(n => (JSON.parse(localStorage.getItem(SETTINGS_KEY)).matLib || []).length > n, both.length);
  await q.reload(); await ready(q);
  const ver = (await saved(q)).filter(x => x[0] === 'خامة جديدة من الكشف').map(x => x[1]).sort();
  check('والاستعادة فوق خامة متعدّلة مبتضيّعش التعديل', JSON.stringify(ver) === JSON.stringify(['مقاس 7', 'مقاس 7 معدّل']) && (await q.evaluate(() => new Set(MatLib.all().map(m => m.id)).size === MatLib.all().length)), ver);
  // اللي شاف «طريقة الاستخدام» قبل كده: بيظهرله الجديد بس، مرة واحدة
  await q.evaluate(() => { const id = ArzoqiGuide.def.id; localStorage.setItem('arzaqi_guide_v1', JSON.stringify({ [id]: { v: 1 } })); localStorage.setItem('arzaqi_guide_test', '1'); });
  await q.addInitScript(() => localStorage.removeItem('arzaqi_guide_off')); await q.reload();
  await q.waitForFunction(() => window.ArzoqiGuide && ArzoqiGuide.step && !ArzoqiGuide.step.busy);
  const news = await q.evaluate(() => [ArzoqiGuide.step.total, ArzoqiGuide.step.title, ArzoqiGuide.step.el, document.querySelector('.azg-sec').textContent.includes('الجديد في القسم')]);
  await Promise.all([q.waitForNavigation(), q.click('.azg-card [data-azg="finish"]')]); await ready(q); await q.waitForTimeout(1300);
  check('الشرح بيعرض «قايمة خاماتي» بس للي شافه قبل كده، ومرة واحدة', JSON.stringify(news) === JSON.stringify([1, 'قايمة خاماتي', true, true]) && !(await q.evaluate(() => ArzoqiGuide.running)) && (await saved(q)).length === both.length + 1, news);
  // قايمة كبيرة: الصفوف بتتعرض على دفعات، والبحث بيلاقي أي خامة حتى لو مش معروضة
  const big = await q.evaluate(() => { settings.matLib = Array.from({ length: 200 }, (_, i) => ({ id: 'b' + i, name: 'خامة كتير', spec: 'رقم ' + (i + 1), unit: 'عدد' })); saveSettings(); switchView('materials'); MatLib.open(false); return MatLib.all().length; });
  const more = [(await rows(q)).length, await q.$eval('[data-more]', e => e.textContent)]; await q.click('[data-more]'); more.push((await rows(q)).length); await q.fill('#libSearch', 'كتير رقم 200'); more.push((await rows(q)).join());
  await q.click('#libBox .lib-row'); more.push(await q.inputValue('#miSpec')); await q.click('#matItemSheet .close-x');
  check('قايمة كبيرة: دفعات، والبحث في كل الخامات', big > 200 && more[0] === 80 && more[1].includes('اعرض كمان (' + (big - 80) + ')') && more[2] === 160 && more[3] === 'خامة كتير رقم 200' && more[4] === 'رقم 200', [big, more]);
  check('مفيش أخطاء JavaScript', !p.errs.length && !q.errs.length, p.errs.concat(q.errs));
  // النسخة الاحتياطية للتطبيق كله (من غير أي تعديل فيها) بتاخد القايمة وبترجّعها
  await p.goto(BASE + 'Main-App/index.html'); await p.waitForFunction(() => window.HisabatiBackup);
  const back = await p.evaluate(async name => { const o = await HisabatiBackup.collect(); return JSON.stringify(o).includes(name); }, 'خامة من كشف قديم');
  check('النسخة الاحتياطية للتطبيق فيها القايمة', back === true);
  await q.context().close(); await p.context().close();
}

// ---------- [6] المقاس والتوصيف زي الماركات ----------
const seen = (p, s) => p.evaluate(s => [...document.querySelectorAll(s)].some(e => e.getClientRects().length > 0), s);
const lib = p => p.evaluate(() => (JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}').matLib || []).map(m => [m.name, m.spec, m.desc, m.brand].join('|')));
const listed = p => p.evaluate(() => JSON.parse(localStorage.getItem(MATLISTS_KEY)).lists.find(l => l.id === curMatList().id).items.map(m => [m.name, m.spec, m.desc, m.brand, m.qty].join('|')));
const part = (p, box, input) => p.evaluate(([box, input]) => { const c = [...document.querySelectorAll('#' + box + ' .chip')].filter(e => e.getClientRects().length); const say = document.getElementById('miCount');
  return { v: document.getElementById(input).value, all: c.filter(x => x.dataset.v).map(x => x.dataset.v), on: c.filter(x => x.classList.contains('on')).map(x => x.dataset.v), add: (c.find(x => x.classList.contains('u-add')) || { textContent: '' }).textContent, say: say.getClientRects().length ? say.textContent.trim() : '', price: !!document.getElementById('miPriceField').getClientRects().length, focus: document.activeElement.id }; }, [box, input]);
const size = p => part(p, 'miWireChips', 'miSpec'), desc = p => part(p, 'miDescChips', 'miDesc');
const newLib = async p => { await p.evaluate(() => { switchView('materials'); MatLib.open(false); }); await depth(p, 1); };
const add = async p => { await p.click('#libPlus'); await depth(p, 2); };
const shut = async (p, n) => { await p.click('#matItemSheet .close-x'); await depth(p, n); };

async function parts(b, sec, log) {
  const check = newCheck(log), p = await openPage(b, sec);
  await newLib(p); await add(p);
  // خامة من كلام الصنايعي ملهاش أي مقاسات أو أوصاف جاهزة: بيزوّد اللي هو عايزه بـ«+ مقاس تاني» و«+ وصف تاني»
  const X = 'حاجة بتاعتي', Y = 'صنف مختلف';
  await p.fill('#miName', X);
  const a0 = [await size(p), await desc(p)];
  check('خامة ملهاش مقاسات جاهزة: تحت كل خانة «+ مقاس تاني» و«+ وصف تاني»', !a0[0].all.length && a0[0].add === '+ مقاس تاني' && !a0[1].all.length && a0[1].add === '+ وصف تاني' && /^مقاس أو أكتر — مثال: ./.test(await p.getAttribute('#miSpec', 'placeholder')) && /^وصف أو أكتر — مثال: ./.test(await p.getAttribute('#miDesc', 'placeholder')), a0);
  await p.tap('#miWireChips .u-add'); await p.keyboard.type('كبير'); await p.tap('#miWireChips .u-add'); await p.keyboard.type('وسط'); await p.tap('#miWireChips .u-add');
  const a1 = await size(p); await p.keyboard.type('صغير');
  await p.tap('#miDescChips .u-add'); await p.keyboard.type('لونه أخضر'); await p.tap('#miDescChips .u-add'); await p.keyboard.type('لونه بني');
  const a2 = [await size(p), await desc(p)];
  check('اللي بيتكتب بيبقى زرار متعلّم، والمؤشر جاهز للي بعده', a1.v === 'كبير، وسط، ' && a1.focus === 'miSpec' && a1.on.join() === 'كبير,وسط' && a2[0].v === 'كبير، وسط، صغير' && a2[1].v === 'لونه أخضر، لونه بني' && a2[1].on.join() === 'لونه أخضر', [a1, a2]);
  check('وبيقول هيتضاف كام خامة، والسعر بيستخبى', a2[1].say === 'هيتضاف لقايمتك 6 خامات — كل مقاس بكل وصف.' && !a2[1].price, a2[1]);
  await p.fill('#miBrand', 'ماركة 1، ماركة 2'); const a3 = await desc(p);
  await p.tap('#miDescChips [data-v="لونه أخضر"]'); const a4 = await desc(p); await p.click('#saveMatItemBtn'); await depth(p, 1);
  const s1 = await lib(p);
  check('كل مقاس بكل وصف وكل ماركة خامة لوحدها، والضغطة التانية بتشيل', a3.say === 'هيتضاف لقايمتك 12 خامة — كل مقاس بكل وصف وكل ماركة.' && a4.v === 'لونه بني' && a4.say === 'هيتضاف لقايمتك 6 خامات — كل مقاس بكل ماركة.' && s1.length === 6 && ['كبير', 'وسط', 'صغير'].every(z => ['ماركة 1', 'ماركة 2'].every(m => s1.includes([X, z, 'لونه بني', m].join('|')))), [a3, a4, s1]);
  // المرة الجاية: مقاساته وأوصافه بتطلع لنفس الخامة بس
  await add(p); await p.fill('#miName', X); const b1 = [await size(p), await desc(p)]; await p.fill('#miName', Y); const b2 = [await size(p), await desc(p)]; await p.fill('#miName', 'حاجة شبهها'); const b4 = [await size(p), await desc(p)];
  check('المقاسات والأوصاف اللي زوّدها بتطلع المرة الجاية لنفس الخامة واللي من نوعها — مش لخامة تانية', ['كبير', 'وسط', 'صغير'].every(z => b1[0].all.includes(z)) && b1[1].all.join() === 'لونه بني' && !b2[0].all.length && !b2[1].all.length && b4[0].all.length === 3 && b4[1].all.length === 1, [b1, b2, b4]);
  await p.fill('#miName', X); await p.tap('#miWireChips [data-v="كبير"]'); await p.fill('#miDesc', 'لونه أخضر'); await p.fill('#miBrand', 'ماركة 1'); await p.fill('#miPrice', '45'); const b3 = await size(p); await p.click('#saveMatItemBtn'); await depth(p, 1);
  check('مقاس واحد ووصف واحد: خامة واحدة بسعرها', !b3.say && b3.price && (await lib(p)).length === 7 && (await p.evaluate(() => MatLib.all().some(m => m.desc === 'لونه أخضر' && m.price === 45))), b3);
  // من خامة موجودة: «ضيف مقاس أو وصف تاني»
  await p.fill('#libSearch', 'لونه اخضر'); check('البحث في القايمة بالوصف', (await rows(p)).join() === `${X} كبير لونه أخضر`, await rows(p));
  await p.click('#libBox .lib-row'); await depth(p, 2);
  const c0 = [await size(p), await desc(p)]; await p.tap('#miDescChips [data-v="لونه بني"]'); const c1 = await desc(p); await p.tap('#miDescChips [data-v="لونه أخضر"]');
  check('التعديل: مقاس واحد ووصف واحد، والضغط بيبدّل', c0[0].on.join() === 'كبير' && c0[1].on.join() === 'لونه أخضر' && !c0[0].add && !c0[1].add && c1.v === 'لونه بني' && c1.on.join() === 'لونه بني' && !c1.say, [c0, c1]);
  await p.click('#miAgain');
  const c2 = [await p.evaluate(() => [matItemTitle.textContent, saveMatItemBtn.textContent, miName.value, miBrand.value, miPrice.value, deleteMatItemBtn.getClientRects().length, overlayStack.length]), await size(p), await desc(p)];
  await p.tap('#miWireChips .u-add'); await p.keyboard.type('جامبو'); await p.tap('#miDescChips .u-add'); await p.keyboard.type('لونه أحمر'); const c3 = await desc(p); await p.click('#saveMatItemBtn'); await depth(p, 1);
  const s2 = await lib(p);
  check('«ضيف مقاس أو وصف تاني»: المختار بيفضل والجديد بيتزوّد عليه', JSON.stringify(c2[0]) === JSON.stringify(['مقاس أو وصف تاني لنفس الخامة', 'حفظ في القايمة', X, 'ماركة 1', '', 0, 2]) && c2[1].on.join() === 'كبير' && c2[1].add === '+ مقاس تاني' && c2[2].on.join() === 'لونه أخضر' && c3.say === 'هيتضاف لقايمتك 3 خامات — كل مقاس بكل وصف. والموجود مش هيتكرر.' && s2.length === 10 && ['جامبو|لونه أخضر', 'جامبو|لونه أحمر', 'كبير|لونه أحمر'].every(z => s2.includes([X, z, 'ماركة 1'].join('|'))) && (await p.evaluate(() => MatLib.all().some(m => m.desc === 'لونه أخضر' && m.price === 45))), [c2, c3, s2]);
  await p.fill('#libSearch', '');

  // الكيبورد مفتوح (الشاشة بتقصر) وهو بيزوّد حاجة مش موجودة: الخانة وزرار «+ … تاني» تحتها باينين
  await add(p); await p.setViewportSize({ width: 360, height: 740 }); await p.fill('#miName', X); const kb = [];
  for (const [box, input] of [['miWireChips', 'miSpec'], ['miDescChips', 'miDesc'], ['miBrandChips', 'miBrand']]) {
    await p.tap(`#${box} .u-add`); await p.setViewportSize({ width: 360, height: 400 }); await p.waitForTimeout(80); await p.keyboard.type('جديد'); await p.keyboard.press('Enter'); await p.keyboard.type('أجدد');
    kb.push(await p.evaluate(([box, input]) => { const s = matItemSheet.getBoundingClientRect(), ok = e => { const r = e.getBoundingClientRect(); return r.top >= s.top - 1 && r.bottom <= Math.min(s.bottom, innerHeight) + 1; }, i = document.getElementById(input); return [i.value, document.activeElement === i, ok(i), ok(document.querySelector('#' + box + ' .u-add'))].join(); }, [box, input]));
    await p.setViewportSize({ width: 360, height: 740 });
  }
  check('والكيبورد مفتوح: الخانة واختياراتها باينين، وEnter بيزوّد اللي بعده', kb.every(x => x === 'جديد، أجدد,true,true,true'), kb); await p.setViewportSize({ width: 390, height: 844 }); await shut(p, 1);

  // الجاهز للمهنة: مقاسات وأوصاف مع بعض، ومعاهم اللي مش موجود
  const R = await p.evaluate(() => { const names = [...document.querySelectorAll('#matChips .chip:not(.mine)')].map(b => b.dataset.name), out = names.map(n => { document.getElementById('miName').value = n; const r = sizeRule(n); return { n, cores: !!(r && r.cores), size: r ? r.values.slice() : [], label: r ? r.label : '' }; }); document.getElementById('miName').value = ''; return out; });
  await add(p);
  const both = [], word = l => l.split(' ')[0].replace(/^ال/, '');
  for (const r of R) { await p.click(`#matChips [data-name="${r.n}"]`); const z = await size(p), d = await desc(p); both.push(Object.assign(r, { z: z.all, d: d.all, add: z.add })); }
  check('أوصاف جاهزة في المهنة، ومفيش تكرار في أي خامة', both.filter(r => r.d.length > 1).length >= 2 && both.every(r => new Set(r.d).size === r.d.length && r.size.every(v => r.z.includes(v))), both.filter(r => r.size.some(v => !r.z.includes(v))));
  check('«+ … تاني» باسم المقاس في المهنة', both.every(r => r.cores || !r.label ? r.add === '+ مقاس تاني' : r.add === `+ ${word(r.label)} ${/ة$/.test(word(r.label)) ? 'تانية' : 'تاني'}`), both.map(r => [r.label, r.add]));
  const M = both.find(r => r.size.length > 1 && r.d.length > 1 && !r.cores) || both.find(r => r.d.length > 1 && !r.cores);
  await p.click(`#matChips [data-name="${M.n}"]`);
  const sizes = M.size.slice(0, 2), ds = M.d.slice(0, 2); for (const v of sizes) await p.tap(`#miWireChips [data-v="${v}"]`); for (const v of ds) await p.tap(`#miDescChips [data-v="${v}"]`);
  await p.tap('#miWireChips .u-add'); await p.keyboard.type('مقاس مخصوص'); await p.tap('#miDescChips .u-add'); await p.keyboard.type('وصف مخصوص');
  const want = (sizes.length + 1) * 3, d1 = await desc(p); await p.click('#saveMatItemBtn'); await depth(p, 1); const s3 = (await lib(p)).filter(x => x.startsWith(M.n + '|'));
  check(`«${M.n}»: الجاهز والمكتوب مع بعض`, d1.say.includes(`${want} خامات`) && s3.length === want && [...sizes, 'مقاس مخصوص'].every(z => [...ds, 'وصف مخصوص'].every(d => s3.includes([M.n, z, d, ''].join('|')))), [d1, s3]);
  // غيّر الخامة: الجاهز بتاع الأولى بيتشال، واللي كتبه بيفضل
  const O = both.find(r => r !== M && !r.cores && !r.d.includes(ds[0]) && !r.size.includes(sizes[0]));
  if (O) { await add(p); await p.click(`#matChips [data-name="${M.n}"]`); if (sizes.length) await p.tap(`#miWireChips [data-v="${sizes[0]}"]`); await p.tap(`#miDescChips [data-v="${ds[0]}"]`); await p.click(`#matChips [data-name="${O.n}"]`); const e1 = [await p.inputValue('#miSpec'), await p.inputValue('#miDesc')];
    await p.fill('#miSpec', 'مكتوب بإيدي'); await p.fill('#miDesc', 'ده كمان'); await p.click(`#matChips [data-name="${M.n}"]`); const e2 = [await p.inputValue('#miSpec'), await p.inputValue('#miDesc')]; await shut(p, 1);
    check('غيّر الخامة: مقاس ووصف الخامة الأولى بيتشالوا، واللي كتبه بإيده بيفضل', e1.join() === ',' && e2.join() === 'مكتوب بإيدي,ده كمان', [M.n, O.n, e1, e2]); } else check('كل خامات المهنة ليها نفس الأوصاف', true);

  // الكشف: اختيار واحد من نفس الاختيارات، واللي في القايمة بيملا الوصف كمان
  await p.click('#libPage .icon-btn'); await depth(p, 0); await p.click('#btnNewMatList'); await depth(p, 1); await p.click('#btnAddMatItem'); await depth(p, 2);
  await p.fill('#miName', M.n); const f0 = [await size(p), await desc(p)]; await p.tap(`#miDescChips [data-v="${ds[0]}"]`); await p.tap(`#miDescChips [data-v="وصف مخصوص"]`); await p.tap('#miWireChips [data-v="مقاس مخصوص"]'); const f1 = [await size(p), await desc(p)];
  check('في الكشف: نفس الاختيارات ومعاها اللي زوّده، وواحد بس بيتختار', f0[0].all.includes('مقاس مخصوص') && f0[1].all.includes('وصف مخصوص') && !f0[0].add && !f0[1].add && f1[0].on.join() === 'مقاس مخصوص' && f1[1].on.join() === 'وصف مخصوص' && f1[1].v === 'وصف مخصوص' && !f1[1].say, [f0, f1]);
  await p.fill('#miQty', '3'); await p.click('#miAgain'); await p.locator('#miName').pressSequentially(X + ' احمر'); await p.tap('#miSuggest button >> nth=0'); await p.waitForTimeout(50);
  const f2 = await p.evaluate(() => [miName.value, miSpec.value, miDesc.value, miBrand.value, miKnown.getClientRects().length > 0]); await p.click('#saveMatItemBtn'); await depth(p, 1);
  check('الاختيار من القايمة بيملا الوصف مع باقي الخانات', f2[0] === X && f2[2] === 'لونه أحمر' && f2[3] === 'ماركة 1' && f2[4], f2);
  const l1 = await listed(p); check('اتحفظوا في الكشف بالوصف', l1.length === 2 && l1[0] === [M.n, 'مقاس مخصوص', 'وصف مخصوص', '', 3].join('|') && l1[1] === [X, f2[1], 'لونه أحمر', 'ماركة 1', 1].join('|'), l1);
  const out = await p.evaluate(() => { openMatPreview(false); const r = [mlItems.textContent, document.getElementById('printSheet').textContent, buildMatListText(curMatList()), matItemLabel(curMatList().items[0])]; closeOverlay(); return r; }); await depth(p, 1);
  check('الوصف ظاهر في الكشف والورقة وواتساب والنوتة', out.every(t => t.includes('مقاس مخصوص') && t.includes('وصف مخصوص')) && out[1].includes('مقاس مخصوص وصف مخصوص') && out[1].includes('المقاس / المواصفات'), out.slice(2));
  await p.click('#btnPickLib'); await depth(p, 2); await p.click(`#libBox .lib-row:has-text("${X} جامبو لونه أخضر")`); await p.click('#libDone'); await depth(p, 1);
  check('والاختيار بالجملة من القايمة بياخد الوصف', (await listed(p))[2] === [X, 'جامبو', 'لونه أخضر', 'ماركة 1', 1].join('|'), await listed(p));
  // كل خاناته بعد إعادة الفتح، وخامة قديمة (قبل التوصيف) زي ما هي
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem(MATLISTS_KEY)); l.lists.find(x => x.id === curMatList().id).items.push({ id: 'old1', name: 'خامة قديمة', spec: 'لون أبيض 20', brand: 'قديمة', unit: 'عدد', qty: 2, note: '', price: 0 }); localStorage.setItem(MATLISTS_KEY, JSON.stringify(l)); const s = JSON.parse(localStorage.getItem(SETTINGS_KEY)); s.matLib.push({ id: 'oldlib', name: 'خامة قديمة', spec: 'لون أبيض 20', brand: 'قديمة', unit: 'عدد', note: '', price: 12, n: 1 }); localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); });
  await p.reload(); await ready(p);
  const o = await p.evaluate(() => { const items = matLists.find(l => l.items.some(x => x.id === 'old1')).items, it = items.find(x => x.id === 'old1'), m = MatLib.all().find(x => x.id === 'oldlib'); return [it.spec, it.desc, matSpecText(it), m.spec, m.desc, m.price, items.length, items[0].desc]; });
  check('بعد إعادة الفتح: الوصف محفوظ، والخامات القديمة زي ما هي', JSON.stringify(o) === JSON.stringify(['لون أبيض 20', '', 'لون أبيض 20', 'لون أبيض 20', '', 12, 4, 'وصف مخصوص']), o);
  await newLib(p);
  if (sec !== 'Electrical' && !/HVAC/.test(sec)) { check('مفيش «عدد أطراف» في القسم ده', !(await p.evaluate(() => MAT_SIZES.some(r => r.cores)))); await add(p); await p.fill('#miName', 'كابل'); check('ولا بيظهر مع أي اسم', !(await seen(p, '#miCoresField'))); await shut(p, 1); }
  else await cables(p, sec, check);
  // الشكل: كل الاختيارات ظاهرة على شاشة 320 والليلي
  const bad = [];
  for (const [w, theme] of [[320, 'light'], [360, 'dark']]) for (const lb of [true, false]) {
    await p.setViewportSize({ width: w, height: 640 }); await p.evaluate(t => setTheme(t), theme); await p.evaluate(() => closeEverythingThen(() => {})); await depth(p, 0);
    if (lb) { await newLib(p); await add(p); } else { await p.evaluate(() => switchView('materials')); await p.click('#matListBox .inv-card'); await depth(p, 1); await p.click('#btnAddMatItem'); await depth(p, 2); }
    await p.fill('#miName', M.n); await p.fill('#miDesc', 'وصف طويل جدًا جدًا علشان الشاشة الصغيرة والكلام الكتير اللي ممكن يتكتب' + (lb ? '، وصف تاني، ' : '')); await p.fill('#miSpec', 'مقاس مكتوب بكلام طويل علشان نشوف الزرار بيلف ولا لأ' + (lb ? '، ' : '')); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const W = innerWidth, bad = []; document.querySelectorAll('#matItemSheet *').forEach(e => { if (e.closest('#matChips') || e.closest('svg') || !e.getClientRects().length) return; const c = e.getBoundingClientRect(); if (c.width && (c.left < -1 || c.right > W + 1)) bad.push(e.id || e.className || e.tagName); if (!e.children.length && e.textContent.trim() && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && e.tagName !== 'INPUT') bad.push('✂ ' + e.textContent.trim().slice(0, 30)); }); return bad; }); if (r.length) bad.push([w, lb, r.slice(0, 4)]);
  }
  check('الفورم بالمقاسات والأوصاف مظبوط على 320 و360 والليلي', !bad.length, bad);
  // كذا خامة كتير قوي: بيسأل الأول
  await p.evaluate(() => closeEverythingThen(() => {})); await depth(p, 0); await newLib(p); await add(p); await p.fill('#miName', 'خامة كتير'); await p.fill('#miSpec', '1، 2، 3، 4، 5، 6، 7، 8'); await p.fill('#miDesc', 'أ، ب، ت، ث، ج، ح، خ، د'); const n0 = (await lib(p)).length; await p.click('#saveMatItemBtn'); await p.waitForSelector('#appConfirmModal.open'); const ask = await p.$eval('#appConfirmModal', e => e.textContent); await p.click('#appConfirmNoBtn'); const n1 = (await lib(p)).length; await p.click('#saveMatItemBtn'); await p.click('#appConfirmYesBtn'); await depth(p, 1);
  check('أكتر من 60 خامة مرة واحدة: بيسأل الأول', /64 خامة مرة واحدة/.test(ask) && n1 === n0 && (await lib(p)).length === n0 + 64, [ask, n0, n1]);
  check('[6] مفيش أخطاء JavaScript', !p.errs.length, p.errs);
  await p.context().close();
}

// ---------- [7] الكابل: عدد الأطراف الأول وبعده مقاس الطرف ----------
async function cables(p, sec, check) {
  const K = sec === 'Electrical' ? 'كابل' : 'كابل كهرباء', T = '3 طرف × 2.5 ملم', cores = () => p.$$eval('#miCores .chip.on', e => e.map(x => x.dataset.n).join());
  const mine = async () => (await lib(p)).filter(x => x.startsWith(K + '|')).map(x => x.split('|').slice(1, 3).join('/'));
  await add(p); await p.click(`#matChips [data-name="${K}"]`);
  const a = await p.evaluate(() => { const top = s => document.querySelector(s).getBoundingClientRect().top; return { first: top('#miCoresField') < top('#miSpec') && top('#miSpec') < top('#miDesc'), label: miCoresLabel.textContent, size: miSpecLabel.textContent, n: [...document.querySelectorAll('#miCores [data-n]')].map(x => x.textContent), s: [...document.querySelectorAll('#miWireChips [data-v]')].map(x => x.textContent), add: document.querySelector('#miCores .u-add').textContent }; });
  check('الكابل: عدد الأطراف الأول، وبعده مقاس الطرف، وبعده التوصيف', a.first && a.label === 'عدد أطراف الكابل' && a.size === 'مقاس الطرف (ملم)' && ['2 طرف', '3 طرف', '4 طرف', '5 طرف'].every(x => a.n.includes(x)) && ['1.5 ملم', '2.5 ملم', '4 ملم', '6 ملم'].every(x => a.s.includes(x)) && a.add === '+ عدد تاني', a);
  for (const n of [4, 3]) await p.tap(`#miCores [data-n="${n}"]`); for (const v of ['2.5', '4', '6']) await p.tap(`#miWireChips [data-v="${v}"]`); await p.tap('#miDescChips [data-v="نحاس"]');
  const say = (await size(p)).say; await p.click('#saveMatItemBtn'); await depth(p, 1);
  const r1 = (await rows(p)).filter(x => x.startsWith(K));
  check('كذا عدد أطراف × كذا مقاس: كل كابل خامة لوحده ومترتبين', say === 'هيتضاف لقايمتك 6 خامات — كل عدد أطراف بكل مقاس.' && (await mine()).sort().join() === ['3×2.5/نحاس', '3×4/نحاس', '3×6/نحاس', '4×2.5/نحاس', '4×4/نحاس', '4×6/نحاس'].join() && JSON.stringify(r1) === JSON.stringify([3, 4].flatMap(n => ['2.5', '4', '6'].map(v => `${K} ${n} طرف × ${v} ملم نحاس`))), [say, r1]);
  // عدد تاني، ومكتوب بأي شكل، ومن غير مقاس
  await add(p); await p.fill('#miName', K); await p.tap('#miCores .u-add'); await p.keyboard.type('7'); await p.tap('#miCores .u-new button'); const b1 = [await cores(), await p.$$eval('#miCores [data-n]', e => e.map(x => x.dataset.n).join())]; await p.tap('#miWireChips .u-add'); await p.keyboard.type('1.25'); await p.click('#miAgain');
  await p.tap('#miCores .u-add'); await p.keyboard.type('١٢'); await p.fill('#miSpec', '٣٥+١٦'); await p.click('#miAgain'); const b2 = await cores();
  await p.fill('#miSpec', '٣ طرف × ١٠ مم'); await p.click('#miAgain'); await p.fill('#miSpec', '3*16 mm'); await p.click('#miAgain'); await p.tap('#miCores [data-n="5"]'); await p.click('#miAgain'); await p.fill('#miSpec', '25'); await p.click('#saveMatItemBtn'); await depth(p, 1);
  const m2 = await mine(), r2 = await rows(p);
  check('«+ عدد تاني»، والمكتوب بأي شكل بيتحفظ كابل بأطرافه', /(^|,)7$/.test(b1[0]) && /,7$/.test(b1[1]) && !b2 && ['7×1.25/', '12×35+16/', '3×10/', '3×16/', '5 طرف/', '25/'].every(x => m2.includes(x)) && [`${K} 7 طرف × 1.25 ملم`, `${K} 12 طرف × 35+16 ملم`, `${K} 3 طرف × 10 ملم`, `${K} 3 طرف × 16 ملم`, `${K} 5 طرف`, `${K} 25 ملم`].every(x => r2.includes(x)), [b1, b2, m2, r2]);
  const seek = async q => { await p.fill('#libSearch', q); return rows(p); };
  const q1 = await seek('كابل 3×2.5'), q2 = await seek('كابل ٣ طرف ٢.٥ ملي'), q3 = await seek('4*6'); await p.fill('#libSearch', '');
  check('البحث عن الكابل بأي كتابة', q1.join() === `${K} ${T} نحاس` && q2.join() === q1.join() && q3.join() === `${K} 4 طرف × 6 ملم نحاس`, [q1, q2, q3]);
  await p.click(`#libBox .lib-row:has-text("${K} 4 طرف × 6 ملم")`); await depth(p, 2); const e1 = [await cores(), await p.inputValue('#miSpec')]; await p.tap('#miCores [data-n="5"]'); const e2 = await cores(); await p.click('#saveMatItemBtn'); await depth(p, 1);
  check('تعديل كابل: بيفتح بعدد أطرافه ومقاسه، والعدد بيتبدّل', e1.join('/') === '4/6' && e2 === '5' && (await mine()).includes('5×6/نحاس') && !(await mine()).includes('4×6/نحاس'), [e1, e2]);

  // كتب المقاس بإيده الأول وبعدها داس على العدد أو على مقاس تاني: مفيش خانة بتقفل ومفيش كابل من غير أطراف
  const mix = async (text, act) => { await p.fill('#miSpec', ''); for (const x of await p.$$('#miCores .chip.on')) await x.evaluate(e => document.querySelector(`#miCores [data-n="${e.dataset.n}"]`).click()); await p.tap('#miSpec'); await p.keyboard.type(text); await act(); await p.waitForTimeout(260); return [await cores(), await p.inputValue('#miSpec')].join('/'); };
  const typed = async () => { await p.tap('#miCores .u-add'); await p.waitForTimeout(260); await p.keyboard.type('7'); await p.keyboard.press('Enter'); };
  const both = async () => [await mix('2.5', typed), await mix('3×2.5', typed), await mix('3×2.5', () => p.tap('#miWireChips [data-v="4"]')), await mix('3×2.5', () => p.tap('#miCores [data-n="3"]')), await mix('3×2.5', () => p.tap('#miCores [data-n="4"]')), await mix('6', async () => { await p.tap('#miCores .u-add'); await p.keyboard.type('5'); await p.tap('#miCores [data-n="5"]'); })];
  await add(p); await p.fill('#miName', K); const m3 = await both(); await shut(p, 1);
  check('القايمة: المقاس المكتوب بالإيد مع أي ضغطة بعده بيتظبط صح', JSON.stringify(m3) === JSON.stringify(['7/2.5', '3,7/2.5', '3/2.5، 4', '3/2.5', '3,4/2.5', '5/6']), m3);

  // في الكشف
  await p.click('#libPage .icon-btn'); await depth(p, 0); await p.click('#btnNewMatList'); await depth(p, 1); await p.click('#btnAddMatItem'); await depth(p, 2);
  await p.click(`#matChips [data-name="${K}"]`); await p.tap('#miCores [data-n="2"]'); await p.tap('#miCores [data-n="3"]'); await p.tap('#miWireChips [data-v="4"]'); await p.tap('#miWireChips [data-v="2.5"]');
  const s1 = [await cores(), await p.inputValue('#miSpec'), await p.$eval('#miCableSay', e => e.getClientRects().length ? e.textContent : ''), await p.evaluate(() => MatLib.spec())]; await p.fill('#miBrand', 'السويدي'); await p.click('#miAgain');
  check('الكشف: طرف واحد ومقاس واحد، وبيقول هيتكتب إزاي', JSON.stringify(s1) === JSON.stringify(['3', '2.5', `هيتكتب في الكشف: ${T}`, '3×2.5']), s1);
  const clean = await p.evaluate(() => [miCoresField.getClientRects().length, miCableSay.getClientRects().length]);
  await p.fill('#miName', K); await p.tap('#miCores [data-n="3"]'); await p.fill('#miSpec', '4×16'); await p.locator('#miDesc').focus(); await p.waitForTimeout(260); const s2 = [await cores(), await p.inputValue('#miSpec')]; await p.click('#miAgain');
  await p.locator('#miName').pressSequentially(K + ' 5'); const sg = await p.$$eval('#miSuggest button b', e => e.map(x => x.textContent)); await p.tap('#miSuggest button:has-text("5 طرف × 6 ملم")'); const s3 = [await cores(), await p.inputValue('#miSpec'), await p.inputValue('#miDesc')]; await p.click('#saveMatItemBtn'); await depth(p, 1);
  check('الفورم بيرجع فاضي، والمكتوب «4×16» بيتوزّع على خاناته، والاختيار من القايمة بيملاهم', clean.join() === '0,0' && s2.join('/') === '4/16' && sg.length >= 2 && s3.join('/') === '5/6/نحاس', [clean, s2, sg, s3]);
  const l = await listed(p); check('اتحفظوا في الكشف بعدد الأطراف والمقاس', l[0] === `${K}|3×2.5||السويدي|1` && l[1] === `${K}|4×16|||1` && l[2] === `${K}|5×6|نحاس||1`, l);
  const out = await p.evaluate(() => { openMatPreview(false); const s = document.getElementById('printSheet'), r = { rows: mlItems.textContent, cells: [...s.querySelectorAll('.p-table tbody tr')].map(t => [...t.children].slice(1, 4).map(c => c.textContent.trim()).join('|')), head: s.querySelector('.p-table thead').textContent.replace(/\s+/g, ' '), wa: buildMatListText(curMatList()), label: matItemLabel(curMatList().items[0]) }; closeOverlay(); return r; }); await depth(p, 1);
  check(`الورقة: «${K}» وجنبه «${T}»`, out.cells[0] === `${K}|${T}|السويدي` && out.cells[1] === `${K}|4 طرف × 16 ملم|-` && out.cells[2] === `${K}|5 طرف × 6 ملم نحاس|-` && out.head.includes('المقاس / المواصفات'), out);
  check('وواتساب والكشف على الشاشة والنوتة', out.wa.includes(`*${K}* (${T} - ماركة السويدي)`) && out.rows.includes(`المقاس: ${T}`) && out.label.startsWith(`${K} ${T} السويدي`), [out.wa, out.rows, out.label]);
  await p.click('#mlItems .mat-row .m-info >> nth=0'); await depth(p, 2); const e3 = [await cores(), await p.inputValue('#miSpec')]; await p.tap('#miCores [data-n="4"]'); await p.click('#saveMatItemBtn'); await depth(p, 1);
  check('تعديل كابل في الكشف بيفتح بأطرافه ومقاسه', e3.join('/') === '3/2.5' && (await listed(p))[0].startsWith(`${K}|4×2.5|`), [e3, await listed(p)]);
  await p.click('#btnAddMatItem'); await depth(p, 2); await p.waitForTimeout(400); await p.fill('#miName', K); await p.fill('#miSpec', '٣ × ٢٫٥'); const say3 = await p.$eval('#miCableSay', e => e.textContent), y0 = await p.$eval('#saveMatItemBtn', e => { e.scrollIntoView({ block: 'end' }); return e.getBoundingClientRect().top; });
  await p.locator('#miSpec').evaluate(e => e.blur()); const y1 = await p.$eval('#saveMatItemBtn', e => e.getBoundingClientRect().top); await p.click('#saveMatItemBtn'); await depth(p, 1);
  check('كتب الكابل كله وداس حفظ على طول: الزرار مبيتحركش وبيتحفظ صح', say3 === `هيتكتب في الكشف: ${T}` && y0 === y1 && (await listed(p)).slice(-1)[0] === `${K}|3×2.5|||1`, [say3, y0, y1, await listed(p)]);
  await p.click('#btnAddMatItem'); await depth(p, 2); await p.fill('#miName', K); const m4 = await both(); await shut(p, 1);
  check('والكشف كمان: آخر ضغطة هي اللي بتمشي', JSON.stringify(m4) === JSON.stringify(['7/2.5', '7/2.5', '3/4', '3/2.5', '4/2.5', '5/6']), m4);
  // كابلات مكتوبة قبل كده بأي شكل
  const old = await p.evaluate(n => ['3×6', '3*2.5', '٣×٢.٥', '3x2.5 مم', '6', '16 أمبير'].map(spec => matSpecText({ name: n, spec, desc: '' })), K);
  check('الكابلات القديمة بتتقري بأطرافها', JSON.stringify(old) === JSON.stringify(['3 طرف × 6 ملم', T, T, T, '6 ملم', '16 أمبير']), old);
  await p.click('#btnAddMatItem'); await depth(p, 2); await p.click(`#matChips [data-name="${K}"]`); await p.tap('#miCores [data-n="3"]'); await p.tap('#miWireChips [data-v="2.5"]');
  const other = sec === 'Electrical' ? 'سلك' : 'خرطوم صرف'; await p.click(`#matChips [data-name="${other}"]`); const w = await p.evaluate(() => [miCoresField.getClientRects().length, MatLib.spec()]);
  check('غيّر الكابل لخامة تانية: الأطراف بتختفي ومبتتحفظش', w.join() === '0,', w);
  if (sec === 'Electrical') {
    const data = []; for (const n of ['كابل نت', 'كابل دش', 'كابل تليفون', 'كابل HDMI', 'كابل Cat6', 'حامل كابلات']) { await p.fill('#miName', n); data.push(await seen(p, '#miCoresField')); }
    const power = []; for (const n of ['كابل', 'كابلات', 'الكابل الرئيسي', 'كابل السويدي', 'كيبل']) { await p.fill('#miName', n); power.push(await seen(p, '#miCoresField')); }
    check('كابلات النت والدش والتليفون من غير أطراف، وكابلات الكهرباء بأطرافها', data.every(x => !x) && power.every(Boolean), [data, power]);
    await p.fill('#miName', 'سلك'); await p.fill('#miSpec', ''); const z = await p.evaluate(() => miSpecLabel.textContent); await shut(p, 1); await p.evaluate(() => closeEverythingThen(() => {})); await depth(p, 0); await newLib(p); await add(p); await p.fill('#miName', 'سلك');
    const split = []; for (const v of ['2،3', '1،5', '١،٥', '2, 3', '1.5، 2، 3']) { await p.fill('#miSpec', v); split.push((await size(p)).on.join('/')); }
    check('السلك زي ما هو: «2،3» مقاسين و«1،5» كسر', z === 'قطر / مقطع السلك (مم)' && split.join() === '2/3,1.5,1.5,2/3,1.5/2/3', [z, split]);
  }
  await shut(p, 1);
}

(async () => {
  const b = await chromium.launch();
  const list = ONLY.length ? ONLY : ['Electrical'].concat(UNIFIED.map(d => d + '/app.html'));
  await pool(list, async (sec, log) => {
    log('\n' + sec.replace('/app.html', ''));
    for (const f of [run, parts]) try { await f(b, sec, log); } catch (e) { failed++; log('  ✘ ' + e.message.split('\n').slice(0, 4).join(' | ')); }
  });
  await b.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
