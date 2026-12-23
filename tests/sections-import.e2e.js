/*
 * نقل الشغل من الشكل القديم للأقسام للشكل الموحّد (Shared-Assets/section/old-data.js):
 *  [1] لكل قسم: بيانات اتعملت بالقسم القديم نفسه (tests/fixtures/old-sections.json — بيانات وهمية) بتتحسب بكود القسم القديم،
 *      وبعد فتح app.html لازم كل فاتورة تطلع بنفس الإجمالي والمدفوع وكل عميل بنفس الرصيد، والبيانات القديمة ما تتلمسش، ومفيش تكرار مع كل فتحة.
 *  [2] حالات خاصة: مستخدم جديد، شغلانة تالفة، جديد في القديم بعد النقل، حاجة اتمسحت ما ترجعش، تخزين ممتلئ، وأسعار القوايم القديمة.
 *  [3] نسخة احتياطية من التطبيق بشكله القديم بترجع في الجديد والشغل بيتنقل لوحده، ونسخة من الجديد بترجع زي ما هي من غير تكرار.
 * usage: node tests/sections-import.e2e.js http://127.0.0.1:8790/ [Section ...]
 */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const { pool } = require('./_sections.js');
const ROOT = (process.argv[2] || 'http://127.0.0.1:8790/').replace(/\/?$/, '/'), BASE = ROOT + 'Trade-Modules/', ORIGIN = new URL(ROOT).origin;
const ONLY = process.argv.slice(3);
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'old-sections.json'), 'utf8'));
const data = dir => Object.fromEntries(Object.entries(FIX[dir]).map(([k, v]) => [k, JSON.stringify(v)]));
let ok = 0, no = 0; const t = (c, m, x) => { if (c) ok++; else no++; console.log((c ? '  ✔ ' : '  ✘ ') + m + (!c && x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 900) : '')); };
// إجماليات الشغل وأرصدة العملاء بكود كل قسم قديم
const jobsNative = (C, J, offer) => `(() => { const C=${C}, db=JSON.parse(localStorage.getItem(PFX+'db_v1')); const ctx=(${J}); const out={jobs:{},cust:{},quotes:0};
  db.jobs.forEach(j=>{ const r=C.job(JSON.parse(JSON.stringify(j)), ctx(db, JSON.parse(localStorage.getItem(PFX+'settings_v1')||'{}'))); if(j.status==='cancelled')return; if((${offer})(j,C)&&!(r.paid>0)){out.quotes++;return;}
    out.jobs[j.id]=[r.total,r.paid,j.customerId||'']; if(j.customerId) out.cust[j.customerId]=(out.cust[j.customerId]||0)+r.total-r.paid; }); return out; })()`;
const lib = `((st,K)=>Array.isArray(st.lib)?st.lib:K.LIB.map((x,i)=>Object.assign({id:'L'+i},x)))`;
const pm = `((st,k)=>{const o={},p=st[k]||{};Object.keys(p).forEach(x=>{const v=parseFloat(p[x]);if(v)o[x]=v});return o})`;
const docs = pre => `(() => { const out={jobs:{},cust:{},quotes:0}; DB.docs.forEach(d=>{ const t=computeDoc(d); if(!t.billable&&!t.paid){out.quotes++;return;} out.jobs[d.id]=[t.total,t.paid,d.customerId||'']; });
  DB.customers.forEach(c=>{ out.cust[c.id]=customerStats(c).remaining; }); return out; })()`;
const S = {
  Metalwork: { pfx: 'hmetal_', q: jobsNative('MetalCalc', '()=>undefined', 'j=>j.status==="quote"') },
  Carpentry: { pfx: 'hcarp_', q: jobsNative('CarpCalc', '()=>undefined', 'j=>j.status==="quote"') },
  Masonry: { pfx: 'hmas_', q: jobsNative('MasonCalc', '()=>undefined', 'j=>j.status==="quote"') },
  LowCurrent: { pfx: 'hlow_', q: jobsNative('LowCalc', '()=>undefined', 'j=>j.status==="quote"') },
  Aluminium: { pfx: 'halu_', q: jobsNative('AluCalc', `(db,st)=>({systems:st.systems||[],lib:${lib}(st,AluCatalog),remnants:db.remnants,minKeep:st.minKeep,wlog:db.wlog,kerf:st.kerf,useRemnants:true})`, 'j=>j.status==="quote"||j.status==="survey"') },
  Marble: { pfx: 'hmar_', q: jobsNative('MarbleCalc', `(db,st)=>({lib:${lib}(st,MarbleCatalog),remnants:db.remnants,wlog:db.wlog,kerf:st.kerf,margin:st.margin,keepL:st.keepL,keepW:st.keepW,edgePrices:${pm}(st,'edgePrices'),cutPrices:${pm}(st,'cutPrices'),finishPrices:${pm}(st,'finishPrices'),useRemnants:true})`, 'j=>j.status==="quote"||j.status==="survey"') },
  Automotive: { pfx: 'hauto_', q: jobsNative('AutoCalc', '(db,st)=>({laborRate:parseFloat(st.laborRate)||0,wlog:db.wlog})', '(j,C)=>C.isQuote(j)') },
  Plumbing: { pfx: 'hesabati_plumbing_', q: docs() },
  HVAC: { pfx: 'hesabati_hvac_', q: docs() },
  Painting: { pfx: 'hpaint_', q: `(() => { const db=JSON.parse(localStorage.getItem('hpaint_projects_v1')); const cu=JSON.parse(localStorage.getItem('hpaint_customers_v1')||'{}').customers||[]; const out={jobs:{},cust:{},quotes:0};
     db.invoices.forEach(i=>{const t=computeInvoice(i); out.jobs[i.id]=[t.netContract,t.paid,i.customerId||''];}); cu.forEach(c=>{ out.cust[c.id]=customerStats(getCustomer(c.id)).remaining; }); return out; })()` },
  Flooring: { pfx: 'hflooring_', q: `(() => { const db=JSON.parse(localStorage.getItem('hflooring_db_v1')), out={jobs:{},cust:{},quotes:0}; db.projects.forEach(p=>{const f=Fin.projectFinance(db,p); if(p.status!=='cancelled') out.jobs[p.id]=[f.value,f.paid,p.customerId||''];});
     db.docs.filter(d=>Fin.docIsStandaloneRevenue(d)).forEach(d=>{const t=Calc.docTotals(d); out.jobs[d.id]=[t.total,t.paid,d.customerId||''];}); db.docs.forEach(d=>{ if(!d.projectId&&(d.type==='quote'||d.type==='estimate')) out.quotes++; }); db.customers.forEach(c=>{out.cust[c.id]=Fin.customerAccount(db,c).balance;}); return out; })()` },
  Gypsum: { pfx: 'hgyp_', q: `(() => { const db=JSON.parse(localStorage.getItem('hgyp_db_v1')), out={jobs:{},cust:{},quotes:0}; db.projects.forEach(p=>{ if(p.status==='cancelled')return; const t=HG.finance.projectTotals(p,{payments:db.payments.filter(x=>x.projectId===p.id)}); out.jobs[p.id]=[t.revenue,t.paid,p.customerId||'']; if(p.customerId) out.cust[p.customerId]=(out.cust[p.customerId]||0)+t.due; }); return out; })()` },
  Plastering: { pfx: 'hplaster_', q: `(() => { const db=JSON.parse(localStorage.getItem('hplaster_db_v1')), out={jobs:{},cust:{},quotes:0}; db.projects.filter(p=>!p.scratch).forEach(p=>{ const c=PlasterEngine.projectCalc(p,db); out.jobs[p.id]=[c.net,c.received,p.clientId||'']; if(p.clientId) out.cust[p.clientId]=(out.cust[p.clientId]||0)+c.remaining; }); return out; })()` }
};
const near = (a, b) => Math.abs((a || 0) - (b || 0)) < 0.0051;
async function one(br, dir, data) {
  const c = S[dir], ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-EG', serviceWorkers: 'block' }), page = await ctx.newPage(), errs = [], bad = [];
  page.on('pageerror', e => errs.push('pageerror ' + e.message)); page.on('console', m => { if (m.type() === 'error' || /old-data/.test(m.text())) errs.push(m.text()); });
  await page.route('**/*', r => (r.request().url().startsWith(ORIGIN) ? r.continue() : r.abort()));
  // نحط البيانات من صفحة فاضية على نفس الأصل
  await page.goto(BASE + dir + '/manifest.json');
  await page.evaluate(d => { localStorage.clear(); Object.keys(d).forEach(k => localStorage.setItem(k, d[k])); }, data);
  await page.goto(BASE + dir + '/index.html'); await page.waitForTimeout(500);
  const old = await page.evaluate(q => (0, eval)(q), c.q.replace(/PFX/g, JSON.stringify(c.pfx)));
  // القسم القديم ممكن يحفظ وهو بيتقفل، فالصورة بتتاخد بعد ما نخرج منه
  await page.goto(BASE + dir + '/manifest.json');
  const before = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  await page.goto(BASE + dir + '/app.html');
  await page.waitForFunction(() => document.querySelector('#oldDataCard') && typeof checkOldData === 'function', null, { timeout: 8000 });
  await page.waitForTimeout(500);
  const read = () => page.evaluate(() => ({ inv: appData.invoices.map(i => { const t = computeInvoice(i); return { id: i.id, total: round2(t.grandTotal - (i.discountAmount || 0)), paid: i.paidAmount, cust: i.customerId || '', name: i.clientName, addr: i.clientAddress, date: i.date, info: i.info, items: i.items, disc: i.discountAmount, net: t.netRemaining }; }),
    cust: customers.map(c => ({ id: c.id, name: c.name, rem: round2(customerStats(c).remaining), n: c.entries.length })), lists: matLists.length, card: document.getElementById('oldDataCard').innerText, prof: [appData.techName, appData.techPhone, !!appData.logoData, settings.currency || ''], due: document.getElementById('homeDue').textContent, log: importLog }));
  let ids; const now = await read(); ids = Object.keys(old.jobs);
  // المشروع الفاضي اللي القسم القديم بيعمله لوحده (من غير عميل ولا فلوس) مش بيتنقل عن قصد
  ids = ids.filter(id => { const o = old.jobs[id]; return now.inv.some(i => i.id === id) || o[0] || o[1] || o[2] || !/^prj_/.test(id); });
  if (now.inv.length !== ids.length) bad.push(`عدد الفواتير ${now.inv.length} والقديم ${ids.length}`);
  ids.forEach(id => { const n = now.inv.find(i => i.id === id), o = old.jobs[id]; if (!n) return bad.push('ناقصة ' + id); if (!near(n.total, o[0])) bad.push(`${id}: الجديد ${n.total} القديم ${o[0]}`); if (!n.cust && !near(n.paid, o[1])) bad.push(`${id}: المدفوع ${n.paid} القديم ${o[1]}`); if (n.cust !== o[2]) bad.push(`${id}: عميل ${n.cust} القديم ${o[2]}`); });
  Object.keys(old.cust).forEach(id => { const n = now.cust.find(x => x.id === id); if (!n) return bad.push('عميل ناقص ' + id); if (!near(n.rem, old.cust[id])) bad.push(`رصيد ${n.name}: الجديد ${n.rem} القديم ${old.cust[id]}`); });
  if ((now.log.card ? now.log.card.quotes : 0) !== old.quotes && ids.length) bad.push(`عروض: ${now.log.card && now.log.card.quotes} القديم ${old.quotes}`);
  // القديم ما اتلمسش
  const after = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  Object.keys(before).forEach(k => { if (!k.includes('_u1_') && after[k] !== before[k]) bad.push('اتغير مفتاح قديم: ' + k); });
  Object.keys(after).forEach(k => { if (!(k in before) && !k.startsWith(c.pfx + 'u1_') && !k.startsWith('arzaqi_')) bad.push('مفتاح جديد غريب: ' + k); });
  // فتحة تانية: مفيش تكرار
  await page.reload(); await page.waitForTimeout(500);
  const again = await read();
  if (JSON.stringify(again.inv) !== JSON.stringify(now.inv) || JSON.stringify(again.cust) !== JSON.stringify(now.cust)) bad.push('اختلف بعد الفتحة التانية');
  await ctx.close();
  return { bad: bad.concat(errs), now, old };
}
async function edge(br) {
  const open = async (dir, d, fn) => { const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-EG', serviceWorkers: 'block' }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); if (fn) await ctx.addInitScript(fn);
    await p.goto(BASE + dir + '/manifest.json'); await p.evaluate(d => Object.keys(d).forEach(k => localStorage.setItem(k, d[k])), d); await p.goto(BASE + dir + '/app.html'); await p.waitForTimeout(450); return p; };
  const st = p => p.evaluate(() => ({ inv: appData.invoices.length, cust: customers.length, ent: customers.reduce((s, c) => s + c.entries.length, 0), card: (document.getElementById('oldDataCard').innerText || '').replace(/\n+/g, ' | '), log: importLog, keys: Object.keys(localStorage).filter(k => /_u1_/.test(k)) }));
  await Promise.all([
    (async () => { // مستخدم جديد
      const p = await open('Carpentry', {}); const s = await st(p); t(!s.inv && !s.cust && !s.card, 'مستخدم جديد: مفيش كارت', s); t(!p.errs.length, 'مستخدم جديد: أخطاء', p.errs); })(),
    (async () => { // شغلانة تالفة + جديد بعد كده + مسح
      const d = data('Metalwork'), db = JSON.parse(d.hmetal_db_v1); db.jobs.push({ id: 'jx', customerId: '', items: { a: 1 }, payments: 'x', status: 'active' }, { id: 'jbad', get items() { return [null, { kind: 'laser' }]; } }); d.hmetal_db_v1 = JSON.stringify(db);
      const p = await open('Metalwork', d); let s = await st(p); t(s.inv === 4 || s.inv === 3, 'التالف ما وقفش الباقي', s); t(/شغلك القديم اتنقل هنا/.test(s.card), 'كارت النقل ظاهر', s.card);
      await p.click('#oldDataCard .btn'); s = await st(p); t(!s.card, 'الكارت اتقفل');
      const n0 = s.inv; await p.evaluate(() => { const id = appData.invoices[0].id; appData.invoices = appData.invoices.filter(i => i.id !== id); saveToStorage();
        const db = JSON.parse(localStorage.getItem('hmetal_db_v1')); const j = JSON.parse(JSON.stringify(db.jobs[0])); j.id = 'jnew'; j.payments = [{ id: 'pnew', amount: '300', date: '2026-12-01' }]; db.jobs.push(j); localStorage.setItem('hmetal_db_v1', JSON.stringify(db)); });
      await p.reload(); await p.waitForTimeout(450); s = await st(p); t(s.inv === n0 - 1, 'الممسوح ما رجعش والجديد ما اتنقلش لوحده', [s.inv, n0]); t(/فيه جديد في الشكل القديم/.test(s.card) && /فاتورة واحدة/.test(s.card), 'كارت الجديد', s.card);
      await p.click('#oldDataCard .btn-primary'); await p.waitForTimeout(250); s = await st(p); t(s.inv === n0 && !s.card, 'اتنقل بالطلب', s.inv); const e1 = s.ent;
      await p.reload(); await p.waitForTimeout(450); s = await st(p); t(s.inv === n0 && s.ent === e1 && !s.card, 'مفيش تكرار بعد كده', s); t(!p.errs.length, 'أخطاء', p.errs); })(),
    (async () => { // تخزين ممتلئ
      const p = await open('Metalwork', data('Metalwork'), () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/u1_(data|invoices|db|v\d|.*)$/.test(k) && !window.__free && String(v).length > 900) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
      let s = await st(p); t(!s.inv && !s.cust, 'ممتلئ: رجع زي ما كان', [s.inv, s.cust]); t(/لسه في مكانه/.test(s.card), 'ممتلئ: كارت واضح', s.card); t(!s.log.at, 'ممتلئ: ما اتسجلش كمنقول');
      await p.evaluate(() => { window.__free = 1; return checkOldData(); }); s = await st(p); t(s.inv === 2 && s.cust === 1, 'ممتلئ: اتنقل لما المساحة اتفضت', [s.inv, s.cust, s.ent]); })()
    ,(async () => { // الأسعار اللي كانت مكتوبة في قوايم الشكل القديم
      const PL = items => JSON.stringify({ v: 1, items: [{ id: 'x', name: 'تانية', items: [{ name: 'ماسورة PPR', cat: 'pipes', method: 'meter', price: 999 }] }, { id: 'p', name: 'الأساسية', items }] });
      const cases = {
        Plumbing: [{ hesabati_plumbing_settings_v1: JSON.stringify({ activePriceList: 'p' }), hesabati_plumbing_pricelists_v1: PL([{ name: 'نقطة تغذية باردة', cat: 'points', method: 'point', price: 120 }, { name: 'نقطة حوض', cat: 'points', method: 'point', price: 120 }, { name: 'نقطة صرف أرضي', cat: 'points', method: 'point', price: 0 }, { name: 'ماسورة PPR', cat: 'pipes', method: 'meter', price: 45 }, { name: 'تركيب حوض', cat: 'fixtures', method: 'piece', price: 200 }, { name: 'تركيب خلاط', cat: 'fixtures', method: 'piece', price: 150 }]) }, { point: 120, pipeM: 45, drainM: 0, fixture: 0 }],
        HVAC: [{ hesabati_hvac_settings_v1: JSON.stringify({ activePriceList: 'p' }), hesabati_hvac_pricelists_v1: PL([{ name: 'تركيب جهاز تكييف سبليت', price: 700 }, { name: 'صيانة جهاز', price: 250 }, { name: 'تركيب حوامل', price: 90 }]) }, { split: 700, service: 250, bracket: 90, gas: 0 }],
        Flooring: [{ hflooring_db_v1: JSON.stringify({ customers: [], projects: [], docs: [], floorTypes: [{ name: 'تركيب سيراميك أرضيات', laborPrice: '85' }, { name: 'إنترلوك أرصفة', laborPrice: '60' }, { name: 'إنترلوك مداخل', laborPrice: '70' }, { name: 'تركيب HDF', laborPrice: 40 }] }) }, { ceramic: 85, interlock: 0, parquet: 40 }],
        Painting: [{ hpaint_settings_v1: JSON.stringify({ priceLists: [{ id: 'a', items: [{ name: 'المتر الطولي (كرانيش ووزرات)', price: 25 }] }], activePriceListId: 'a' }) }, { lm: 25, wall: 0 }],
        Automotive: [{ hauto_settings_v1: JSON.stringify({ laborRate: '180' }) }, { hour: 180 }]
      };
      await Promise.all(Object.keys(cases).map(async d => {
        const [data, want] = cases[d], p = await open(d, data);
        const get = () => p.evaluate(ks => { createNewInvoice(false); const i = appData.invoices[0]; return Object.fromEntries(ks.map(k => [k, i.prices[k]])); }, Object.keys(want));
        const got = await get(); t(JSON.stringify(got) === JSON.stringify(want), d + ': أسعار القايمة القديمة في الفاتورة الجديدة', got);
        // سعر اتغير هنا ما بيرجعش للقديم في الفتحة الجاية
        const k0 = Object.keys(want)[0];
        await p.evaluate(k => { const e = document.getElementById('pr_' + k); e.value = '333'; saveInvoiceMeta(); }, k0);
        await p.reload(); await p.waitForTimeout(450);
        const g2 = await get(); t(g2[k0] === 333, d + ': سعرك الجديد هنا فضل', g2); t(!p.errs.length, d + ': أخطاء', p.errs);
      }));
    })()
  ]);
}
// [3] من الشاشة الرئيسية: «احفظ نسخة» و«رجّع من ملف» زي ما المستخدم بيعملها
async function backups(br) {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'azimp-')), HOME = ROOT + 'Main-App/', SECS = ['Plumbing', 'Metalwork', 'Marble'], all = Object.assign({}, ...SECS.map(data));
  const ctx = async () => { const c = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-EG', serviceWorkers: 'block', acceptDownloads: true }); await c.addInitScript(() => { try { localStorage.setItem('arzaqi_guide_off', '1'); } catch (e) {} }); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); return p; };
  const save = async (p, name) => { await p.goto(HOME); await p.waitForTimeout(700); await p.click('#settingsBtn'); await p.waitForTimeout(400); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#settingsBody [data-act="phone-backup"]')]); const f = path.join(tmp, name); await dl.saveAs(f); return f; };
  const restore = async (p, f) => { await p.goto(HOME); await p.waitForTimeout(700); await p.setInputFiles('#restoreFile', f); await p.waitForTimeout(400); await p.click('#confirmYes'); await p.waitForTimeout(2500); };
  const state = async p => { const o = {}; for (const d of SECS) { await p.goto(BASE + d + '/app.html'); await p.waitForFunction(() => typeof sectionReady !== 'undefined'); await p.evaluate(() => sectionReady); o[d] = await p.evaluate(() => ({ inv: appData.invoices.map(i => [i.id, computeInvoice(i).netRemaining]).sort(), cust: customers.map(c => [c.id, round2(customerStats(c).remaining), c.entries.length]).sort(), mats: matLists.length, card: (document.getElementById('oldDataCard').innerText || '').includes('فيه جديد') })); } return JSON.stringify(o); };
  const a = await ctx(); await a.goto(HOME); await a.evaluate(d => Object.keys(d).forEach(k => localStorage.setItem(k, d[k])), all);
  const f1 = await save(a, 'old.json'), direct = await state(a);
  t(JSON.parse(direct).Plumbing.inv.length > 0 && !/"card":true/.test(direct), 'الشغل اتنقل على نفس الموبايل', direct);
  // موبايل/نسخة تانية: القسم اتفتح فاضي الأول، وبعدها رجّع النسخة
  const b = await ctx(); await state(b); await restore(b, f1); const got = await state(b);
  t(got === direct, 'نسخة من الشكل القديم رجعت في الجديد: نفس الفواتير والأرصدة لوحدها', [direct, got]);
  await b.evaluate(() => { createNewInvoice(false, 'items'); const i = getCurrentInvoice(); i.clientName = 'عميل الشكل الجديد'; i.items = [{ id: 'n1', name: 'شغلانة', qty: 2, price: 350, unit: 'عدد' }]; saveToStorage(); });
  const now = await state(b), f2 = await save(b, 'new.json'), c = await ctx(); await restore(c, f2); const back = await state(c);
  t(back === now && now !== got, 'نسخة من الشكل الجديد رجعت زي ما هي من غير تكرار', [now, back]);
  t(![a, b, c].some(p => p.errs.length), 'مفيش أخطاء', [a.errs, b.errs, c.errs]);
  fs.rmSync(tmp, { recursive: true, force: true });
}
(async () => {
  const br = await chromium.launch();
  const list = Object.keys(S).filter(d => !ONLY.length || ONLY.includes(d));
  console.log('[1] نفس الأرقام بعد النقل');
  await pool(list, async dir => { const r = await one(br, dir, data(dir)); t(!r.bad.length && r.now.inv.length > 0, `${dir}: ${r.now.inv.length} فاتورة، ${r.now.cust.length} عميل — نفس الإجماليات والأرصدة والقديم زي ما هو`, r.bad); });
  if (!ONLY.length) { console.log('[2] حالات خاصة'); await edge(br); console.log('[3] النسخ الاحتياطية بين الشكلين'); await backups(br); }
  await br.close(); console.log(`\nالنتيجة: ${ok} نجح · ${no} فشل`); process.exit(no ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
