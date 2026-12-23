/*
 * أرزقي | Arzoqi — نقل الشغل القديم للشكل الموحّد
 * تصميم وتطوير: أحمد حسن عبدالله — © 2026 جميع الحقوق محفوظة.
 *
 * كل قسم كان بيحفظ شغله بطريقته. الملف ده بيقراه (قراية بس — ولا مفتاح قديم بيتعدّل أو يتمسح)
 * ويرجّعه بنفس شكل قسم الكهرباء: عملاء + فواتير + دفعات + كشوف خامات.
 *  - كل مشروع / أمر شغل / فاتورة قديمة = فاتورة بنود واحدة بنفس الإجمالي القديم بالظبط
 *    (الحساب نفسه بيتعمل بكود القسم القديم مش بكود جديد).
 *  - الدفعات بتتسجل في نوتة العميل، واللي من غير عميل بتتكتب «مدفوع» في فاتورته.
 *  - عروض الأسعار والمقايسات بتفضل في الشكل القديم (لو اتنقلت كفواتير هتكبّر «المستحق لك»).
 *
 * كل قارئ: AzOldData[<id القسم>] = { keys, scripts, read(env) }
 *   read بترجّع { customers, invoices, matLists, profile, skipped:{quotes,bad,empty} } أو null لو مفيش بيانات.
 */
(function (root) {
  'use strict';

  /* ================= أدوات مشتركة ================= */
  const S = v => String(v == null ? '' : v).trim();
  const arr = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
  const num = v => { const n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) ? n : 0; };
  const pos = v => Math.max(0, num(v));
  const join = (list, sep) => list.map(S).filter(Boolean).join(sep || ' · ');
  const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const clone = v => JSON.parse(JSON.stringify(v));
  const fq = n => num(n).toLocaleString('en-US', { maximumFractionDigits: 3 });
  let DEC = 2;   // منازل العملة (الدينار 3)
  const r = n => { const f = Math.pow(10, DEC); n = num(n); return Math.round(n * f + (n >= 0 ? 1e-7 : -1e-7)) / f; };
  const cost = l => { const f = Math.pow(10, DEC); return Math.round(l.qty * l.price * f) / f; };   // نفس تقريب المحرك لسطر الفاتورة
  const ms = (...list) => { for (const v of list) { const n = typeof v === 'number' ? v : Date.parse(v); if (n > 0) return n; } return Date.now(); };
  const day = v => { const d = new Date(S(v).slice(0, 10) + 'T12:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('ar-EG'); };

  // سطر فاتورة: الكمية × السعر زي ما هي، ولو ناتجهم مش هو الإجمالي القديم يبقى مقطوعية بنفس المبلغ والتفصيل في الملاحظة
  function line(name, qty, unit, price, total, note) {
    qty = num(qty); price = num(price); total = r(total); unit = S(unit) || 'عدد'; name = S(name) || 'بند';
    if (qty > 0 && cost({ qty, price }) === total) return { name, qty, unit, price, note: S(note) };
    return { name, qty: 1, unit: 'مقطوعية', price: total, note: join([note, qty > 0 && price > 0 ? `${fq(qty)} ${unit} × ${fq(price)}` : '']) };
  }
  const lump = (name, total, note) => line(name, 1, 'مقطوعية', total, total, note);

  // الدفتر اللي بيتجمع فيه الناتج
  function book(cur, currency) {
    DEC = cur && cur(currency) >= 3 ? 3 : 2;
    const out = { customers: [], invoices: [], matLists: [], profile: {}, skipped: { quotes: 0, bad: 0, empty: 0 } }, byId = {};
    const api = {
      out,
      // شغلانة بياناتها تالفة ما توقفش الباقي: بتتعد وتفضل في الشكل القديم
      each(list, fn) { list.forEach(x => { try { fn(x); } catch (e) { out.skipped.bad++; console.warn('old-data', e); } }); },
      customer(c) {
        const o = { id: S(c.id), name: S(c.name) || 'بدون اسم', phone: S(c.phone), address: join([c.address, c.area], ' — '),
          note: join([c.note, c.phone2 ? 'تليفون تاني: ' + S(c.phone2) : '']), createdAt: ms(c.createdAt), entries: arr(c.entries).map(e => Object.assign({}, e)) };
        if (!o.id || byId[o.id]) return;
        byId[o.id] = o; out.customers.push(o);
      },
      has: id => byId[S(id)] || null,
      pay(customerId, p, note) {
        const c = byId[S(customerId)], amount = r(pos(p.amount));
        if (!c || !amount) return;
        c.entries.push({ id: 'old_' + S(p.id), kind: 'payment', amount, date: S(p.date).slice(0, 10), title: '', note: join([note, S(p.method) === 'كاش' ? '' : p.method, p.note]), createdAt: ms(p.createdAt, p.date) });
      },
      // job = { id, no, customerId, client, place, date(ISO) أو dateText, createdAt, lines, discount, total, payments, paid, info, notes }
      invoice(job) {
        const c = byId[S(job.customerId)], cl = job.client || {};
        const lines = job.lines.filter(Boolean);
        // فاتورة فاضية كانت بتتعمل لوحدها أول ما القسم يتفتح: مالهاش عميل ولا شغل ولا فلوس ولا أي كلمة مكتوبة، فمش بتتنقل
        const written = [job.title, job.place, job.notes, cl.phone, cl.address].concat(Object.keys(job.info || {}).map(k => job.info[k])).some(x => S(x));
        if (!c && !written && !lines.length && !num(job.total) && !num(job.paid) && !num(job.materialsDue) && !arr(job.payments).length && /^(عميل جديد \d+)?$/.test(S(cl.name))) { out.skipped.empty++; return; }
        const inv = { id: S(job.id), billingMode: 'items', items: lines, createdAt: ms(job.createdAt, job.date), oldNo: S(job.no),
          clientName: S(cl.name) || (c ? c.name : '') || S(job.title) || 'حساب سريع', clientPhone: S(cl.phone) || (c ? c.phone : ''),
          clientAddress: join([job.title, job.place || cl.address || (c ? c.address : '')], ' — '),
          date: job.dateText != null ? S(job.dateText) : day(job.date), seg: '', prices: {}, board: {}, boardPts: {}, info: job.info || {}, rooms: [],
          paidAmount: 0, discountAmount: r(job.discount), materialsDue: r(job.materialsDue) };
        if (!S(cl.name) && !c && S(job.title)) inv.clientAddress = join([job.place || cl.address]);
        // قروش التقريب بين مجموع السطور والإجمالي القديم
        const sum = r(lines.reduce((s, l) => s + cost(l), 0)), diff = r(num(job.total) - (sum - inv.discountAmount));
        if (diff < 0 || (diff > 0 && inv.discountAmount >= diff)) inv.discountAmount = r(inv.discountAmount - diff);
        else if (diff > 0) lines.push(lump('فرق تقريب', diff));
        // ملاحظة المشروع بتتكتب مع أول بند علشان تفضل مقروءة ومطبوعة
        if (S(job.notes) && lines[0]) lines[0].note = join([lines[0].note, S(job.notes).replace(/\s*\n+\s*/g, ' — ')]);
        if (c) { inv.customerId = c.id; arr(job.payments).forEach((p, i) => api.pay(c.id, Object.assign({}, p, { id: S(p.id) || S(job.id) + '-' + i }), job.title)); }
        else inv.paidAmount = r(num(job.paid) + arr(job.payments).reduce((s, p) => s + pos(p.amount), 0));
        out.invoices.push(inv);
      }
    };
    return api;
  }

  /* ================= الأقسام السبعة (حدادة، نجارة، بناء، دش وشبكات، ألوميتال، رخام، ميكانيكا) ================= */
  // o = { calc, cat, job(j,ctx), skip(j,C) , lines(j,r,C,K,h), info }
  function native(prefix, o) {
    const DB = prefix + 'db_v1', ST = prefix + 'settings_v1';
    return {
      keys: [DB, ST], scripts: o.cat ? ['./js/calc.js', './js/catalog.js'] : ['./js/calc.js'],
      read(env) {
        const db = get(DB), st = get(ST) || {};
        if (!db) return null;
        const C = root[o.calc], K = o.cat ? root[o.cat] : null, B = book(env.dec, st.currency), biz = st.business || {};
        arr(db.customers).forEach(B.customer);
        const ctx = o.ctx ? o.ctx(db, st, K, C) : undefined;
        B.each(arr(db.jobs), src => {
          const j = clone(src);
          ['items', 'costs', 'payments', 'materials', 'consumables', 'adjust', 'labor', 'parts', 'outside'].forEach(k => { j[k] = arr(j[k]); });
          const res = C.job(j, ctx), offer = o.offer ? o.offer(j, C) : j.status === 'quote';
          if (j.status === 'cancelled') return;
          if (offer && !(res.paid > 0)) { B.out.skipped.quotes++; return; }
          const more = [];
          if (j.costs.length && o.calc !== 'AutoCalc') j.costs.forEach((k, i) => {
            const x = res.costs[i];
            if (x && x.billed) more.push(line(k.name || C.COST_TYPES[x.type], k.mode ? 0 : x.qty, k.unit, k.mode ? 0 : x.price, x.total, x.wasteCost ? `شامل هالك ${fq(x.wastePct)}%` : ''));
          });
          let back = 0;
          j.adjust.forEach(a => { const v = C.num(a.amount); if (a.type === 'return') back += v; else if (a.type === 'add') more.push(lump(a.name || 'إضافة', v)); });
          if (res.tax > 0) more.push(lump(`الضريبة ${fq(res.taxPct)}%`, res.tax));
          const extra = o.extra ? o.extra(j, db, res) : {};
          B.invoice(Object.assign({ id: j.id, no: j.number, customerId: j.customerId, title: j.title, place: j.site, date: j.date, createdAt: j.createdAt, notes: j.notes,
            lines: o.lines(j, res, C, K, st).concat(more), discount: r(res.discount) + r(back), total: res.total, payments: j.payments }, extra));
        });
        B.out.profile = { techName: biz.name, techPhone: biz.phone, logoData: biz.logo, currency: st.currency, theme: st.theme };
        return B.out;
      }
    };
  }
  const priceMap = (st, key) => { const o = {}, p = st[key] || {}; Object.keys(p).forEach(k => { const v = num(p[k]); if (v) o[k] = v; }); return o; };
  const libOf = (st, K) => (Array.isArray(st.lib) ? st.lib : K.LIB.map((x, i) => Object.assign({ id: 'L' + i }, x)));

  const OLD = {};

  OLD.metalwork = native('hmetal_', {
    calc: 'MetalCalc',
    lines(j, res, C) {
      const U = { laser: 'م²', door: 'م²', roof: 'م²', hand: 'كجم', piece: 'قطعة', lump: 'مقطوعية' }, out = [];
      j.items.forEach((it, i) => {
        const x = res.items[i], K = C.KINDS[x.kind], u = it.dimUnit === 'cm' ? 'سم' : 'م', n = x.count !== 1 ? ' × ' + fq(x.count) : '';
        const name = S(x.kind === 'piece' ? it.name : x.kind === 'lump' ? it.title : it.desc) || K.label;
        const size = K.basis === 'area' ? `${fq(it.h)} × ${fq(it.w)} ${u}${n}` : K.basis === 'weight' && n ? `${fq(x.weightEach)} كجم${n}` : '';
        const tasks = x.kind === 'lump' && x.tasks.length > 1 ? x.tasks.map(t => `${S(t.desc) || 'مهمة'} ${fq(t.amount)}`).join('، ') : '';
        out.push(line(name, x.qty, U[x.kind], x.price, x.total, join([name === K.label ? '' : K.label, size, x.kind === 'piece' ? it.specs : '', x.kind === 'lump' ? it.desc : '', tasks, it.notes])));
      });
      j.materials.forEach((m, i) => { const x = res.materials[i]; if (x.billed && (x.total || x.qty)) out.push(line(m.name || 'خامة', x.qty, m.unit, x.price, x.total, m.note)); });
      if (j.billConsumables) j.consumables.forEach((k, i) => { const x = res.consumables[i]; if (x.priced) out.push(line(k.name || 'مستهلكات', x.qty, k.unit, x.price, x.total)); });
      return out;
    }
  });

  OLD.carpentry = native('hcarp_', {
    calc: 'CarpCalc', cat: 'CarpCatalog',
    lines(j, res, C, K) {
      const U = { lm: 'م.ط', sqm: 'م²', board: 'لوح', daily: 'يوم', hour: 'ساعة' }, DU = { mm: 'مم', cm: 'سم', m: 'م' }, out = [];
      j.items.forEach((it, i) => {
        const x = res.items[i], cat = K.cat(it.cat), name = S(it.type) || cat.label;
        const dims = ['w', 'h', 'd'].map(k => C.num(it[k])).filter(Boolean);
        const inc = it.inc ? [['frame', 'الحلق'], ['install', 'التركيب'], ['acc', 'الإكسسوارات']].filter(p => it.inc[p[0]]).map(p => p[1]) : [];
        const note = join([dims.length ? dims.map(fq).join(' × ') + ' ' + (DU[it.dimUnit] || 'سم') : '']
          .concat(arr0(cat.fields).filter(f => f !== 'problem' && it.details && S(it.details[f])).map(f => `${K.FIELDS[f].label}: ${S(it.details[f])}`),
            [inc.length ? 'شامل ' + inc.join(' و') : '', it.desc, it.notes]));
        const sub = x.method === 'list' ? x.rows.map(q => [S(q.name) || 'قطعة', q.qty, 'قطعة', q.price, q.total])
          : x.method === 'zones' ? x.zones.filter(z => z.len).map(z => [{ base: 'وحدات أرضية', wall: 'وحدات علوية', tall: 'وحدات طويلة' }[z.key], z.len, 'م.ط', z.price, z.total])
            : x.method === 'parts' ? x.parts.filter(p => p.qty).map(p => [{ units: 'وحدات', doors: 'ضلف', drawers: 'أدراج', shelves: 'أرفف' }[p.key], p.qty, 'عدد', p.price, p.total]) : [];
        const at = out.length;
        if (sub.length) sub.forEach(q => out.push(line(`${name}: ${q[0]}`, q[1], q[2], q[3], q[4])));
        else if (x.labor || !(x.install || x.extrasTotal)) {
          const q = x.method === 'daily' && x.perWorker ? x.days * x.workers : x.qty;
          out.push(line(name, q, U[x.method] || (x.method === 'lump' ? 'مقطوعية' : x.unit), x.price, x.labor, x.method === 'daily' && x.perWorker && x.workers > 1 ? `${fq(x.days)} يوم × ${fq(x.workers)} عامل` : ''));
        }
        if (x.install) out.push(lump(`تركيب ${name}`, x.install));
        x.extras.forEach(e => { if (e.amount) out.push(lump(S(e.name) || 'إضافة', e.amount)); });
        if (out[at]) out[at].note = join([note, out[at].note]);
      });
      return out;
    }
  });
  function arr0(v) { return Array.isArray(v) ? v : []; }

  OLD.masonry = native('hmas_', {
    calc: 'MasonCalc', cat: 'MasonCatalog',
    lines(j, res, C) {
      const U = { sqm: 'م²', m3: 'م³', brick: 'طوبة', lm: 'م.ط', piece: 'قطعة', daily: 'يوم', lump: 'مقطوعية' }, out = [];
      const NAME = { walls: 'بناء حوائط', mortar: 'مونة وأسمنت ورمل', plaster: 'محارة وتلييس', floor: 'أرضيات وتسوية', stone: 'حجر وواجهات', demo: 'تكسير وترميم', labor: 'مصنعية' };
      j.items.forEach((it, i) => {
        const x = res.items[i], L = x.labor, sub = [], at = out.length;
        const name = S(it.title) || (it.kind === 'walls' ? (it.block ? 'حوائط بلوك' : NAME.walls) : it.kind === 'stone' ? S(it.stoneName) || NAME.stone : NAME[it.kind] || 'بند');
        if (it.kind === 'walls') arr(x.walls).forEach(w => sub.push(`${S(w.name) || 'حائط'} ${fq(w.net)} م² ${S(w.brickName)} ${(C.LAYOUTS[w.layout] || {}).label || ''}`.trim()));
        else if (it.kind === 'plaster' && C.num(it.thickness)) sub.push(`سمك ${fq(C.num(it.thickness))} سم`);
        else if (it.kind === 'floor') arr(x.layers).forEach(l => sub.push(join([l.name, l.material, l.thickness ? fq(l.thickness * 100) + ' سم' : ''], ' ')));
        const rest = [];
        arr(x.extras).forEach(e => { if (e.amount) rest.push(lump(S(e.name) || 'إضافة', e.amount)); });
        if (it.matBilled) arr(x.materials).forEach(m => { if (m.cost || m.qty) rest.push(line(m.name, m.qty, m.unit, m.price, m.cost, name)); });
        if (arr(L.stages).length) L.stages.forEach(s => out.push(lump(`${name}: ${S(s.name) || 'مرحلة'}`, s.amount)));
        else if (L.amount || !rest.length) out.push(line(name, L.method === 'daily' && L.perWorker ? L.days * L.workers : L.qty, U[L.method], L.price, L.amount, L.method === 'daily' && L.perWorker && L.workers > 1 ? `${fq(L.days)} يوم × ${fq(L.workers)} عامل` : ''));
        rest.forEach(l => out.push(l));
        if (out[at]) out[at].note = join(sub.concat([out[at].note, it.notes]));
      });
      return out;
    }
  });

  OLD.lowcurrent = native('hlow_', {
    calc: 'LowCalc', cat: 'LowCatalog',
    lines(j, res, C, K) {
      const U = { point: 'نقطة', piece: 'قطعة', m: 'متر', lm: 'م.ط', device: 'جهاز', camera: 'كاميرا', door: 'باب', speaker: 'سماعة', netpoint: 'نقطة شبكة', tvpoint: 'نقطة تلفزيون', route: 'مسار', splice: 'لحام', hour: 'ساعة', daily: 'يوم' }, out = [];
      j.items.forEach((it, i) => {
        const x = res.items[i], at = out.length, kind = K.KINDS[it.kind];
        const name = S(it.title) || (it.kind === 'custom' ? S((it['in'] || {}).sysName) || 'نظام مخصص' : S(kind && kind.label).replace(/^حاسبة /, '') || 'بند');
        if (x.supply) arr(x.lines).forEach((l, k) => { const src = arr0(it.lines)[k] || {}; if (l.final) out.push(line(l.name, l.final, l.unit, l.price, l.sellT, join([name, src.brand, src.model]))); });
        if (x.supply && x.routes) arr(x.routes.groups).forEach(g => { if (g.sell) out.push(line('كابل ' + S(g.type), g.after, 'م', g.pricePer, g.sell, name)); });
        arr(x.labor).forEach(l => { if (l.amount) out.push(line('مصنعية: ' + (S(l.name) || l.label), l.method === 'lump' ? 1 : l.qty, U[l.method], l.method === 'lump' ? l.amount : l.price, l.amount, name)); });
        arr(x.extras).forEach(e => { if (e.amount) out.push(lump(S(e.name) || 'إضافة', e.amount, name)); });
        if (out.length === at) out.push(lump(name, x.total));
        if (S(it.notes)) out[at].note = join([out[at].note, it.notes]);
      });
      return out;
    }
  });

  OLD.aluminium = native('halu_', {
    calc: 'AluCalc', cat: 'AluCatalog',
    offer: j => j.status === 'quote' || j.status === 'survey',
    ctx: (db, st, K) => ({ systems: arr(st.systems), lib: libOf(st, K), remnants: arr(db.remnants), minKeep: st.minKeep, wlog: arr(db.wlog), kerf: st.kerf, useRemnants: true }),
    lines: (j, res, C, K, st) => j.items.map((it, i) => {
      const x = res.items[i], inp = it['in'] || {}, open = !!C.TYPES[it.kind], label = S((K.KINDS[it.kind] || {}).label).replace(/^حاسبة /, '');
      const name = S(it.title) || (open ? join([join([inp.work || label, inp.no], ' '), inp.room], ' — ') : it.kind === 'custom' ? S(inp.workName) || 'بند حر' : label || 'بند');
      const b = [];
      if (open) {
        const v = C.vars(inp), sys = arr(st.systems).find(s => s.id === inp.sys), g = libOf(st, K).find(l => l.id === inp.glass);
        if (v.W && v.H) b.push(`${fq(v.W / 10)} × ${fq(v.H / 10)} سم`);
        b.push(`${v.N} ضلفة`, sys && sys.name, g && g.name, inp.mesh ? 'بسلك' : '', inp.color, inp.floor ? 'دور ' + inp.floor : '');
      }
      if (it.scope && it.scope !== 'full') b.push(C.SCOPES[it.scope]);
      return line(name, x.qty, 'عدد', x.unitPrice, x.total, join(b.concat([it.notes])));
    })
  });

  OLD.marble = native('hmar_', {
    calc: 'MarbleCalc', cat: 'MarbleCatalog',
    offer: j => j.status === 'quote' || j.status === 'survey',
    ctx: (db, st, K) => ({ lib: libOf(st, K), remnants: arr(db.remnants), wlog: arr(db.wlog), kerf: st.kerf, margin: st.margin, keepL: st.keepL, keepW: st.keepW,
      edgePrices: priceMap(st, 'edgePrices'), cutPrices: priceMap(st, 'cutPrices'), finishPrices: priceMap(st, 'finishPrices'), useRemnants: true }),
    lines: (j, res, C, K, st) => j.items.map((it, i) => {
      const x = res.items[i], inp = it['in'] || {}, label = S((K.KINDS[it.kind] || {}).label).replace(/^حاسبة /, ''), place = S(it.place);
      const name = S(it.title) || (it.kind === 'custom' ? S(inp.workName) || 'بند حر' : join([it.kind === 'kitchen' ? join(['مطبخ', { straight: 'مستقيم', L: 'L', U: 'U', island: 'جزيرة', bar: 'بار' }[inp.ktype]], ' ') : it.kind === 'stairs' ? join(['سلم', inp.stype], ' ') : label || 'بند', place], ' — '));
      const m = libOf(st, K).find(l => l.id === inp.mat), t = x.metrics || {};
      return line(name, x.qty, 'عدد', x.unitPrice, x.total, join([m && m.name, t.m2 ? fq(t.m2) + ' م²' : '', t.lm ? fq(t.lm) + ' م.ط' : '', it.scope && it.scope !== 'full' ? C.SCOPES[it.scope] : '', it.notes]));
    })
  });

  OLD.automotive = native('hauto_', {
    calc: 'AutoCalc', cat: null,
    offer: (j, C) => C.isQuote(j),
    ctx: (db, st) => ({ laborRate: num(st.laborRate), wlog: arr(db.wlog) }),
    extra(j, db) {
      const v = arr(db.vehicles).find(x => x.id === j.vehicleId) || {}, km = num(j.odoOut) || num(j.odoIn);
      return { title: '', info: { model: join([v.make, v.model, v.year], ' '), plate: S(v.plate), km: km ? String(km) : '' }, notes: join([j.complaint ? 'الشكوى: ' + S(j.complaint) : '', j.notes]) };
    },
    lines(j, res, C) {
      const out = [];
      j.labor.forEach((l, i) => { const x = res.labor[i]; out.push(l.mode === 'hours' ? line(l.name || 'مصنعية', x.hours, 'ساعة', x.rate, x.value) : lump(l.name || 'مصنعية', x.value)); });
      j.parts.forEach((p, i) => { const x = res.parts[i]; out.push(line(p.name || 'قطعة غيار', x.qty, 'قطعة', x.own ? 0 : C.num(p.price), x.sell, join([p.pn, p.warranty ? 'ضمان ' + S(p.warranty) : '', x.own ? 'من العميل' : '']))); });
      j.outside.forEach((o, i) => out.push(lump(o.name || 'شغل بره الورشة', res.outside[i].sell)));
      j.costs.forEach((k, i) => { if (res.costs[i].billed) out.push(lump(k.name || 'مصروف', res.costs[i].amount)); });
      return out;
    }
  });

  /* ================= السباكة والتكييف (مستندات + دفعات + كشوف خامات) ================= */
  // نفس حساب البند في docs.js بتاع كل قسم
  function docsSection(ns, o) {
    const key = n => ns + n + '_v1', col = n => { const v = get(key(n)); return arr(v && v.items); };
    return {
      keys: ['docs', 'customers', 'payments', 'matlists', 'business', 'settings'].map(key), scripts: [],
      read(env) {
        const docs = col('docs'), custs = col('customers'), lists = col('matlists'), pays = col('payments');
        const st = get(key('settings')) || {}, biz = get(key('business')) || {};
        if (!docs.length && !custs.length && !lists.length) return null;
        const B = book(env.dec, st.currency), r2 = n => { const f = Math.pow(10, DEC); return Math.round((Number(n) || 0) * f) / f; };
        custs.forEach(B.customer);
        const seen = {};
        B.each(docs, d => {
          const mine = pays.filter(p => p.docId === d.id), type = o.types[d.docType] || o.types[o.def];
          if (!type.bill && !mine.length) { B.out.skipped.quotes++; return; }
          const lines = arr(d.lines).map(l => o.line(l, r2)).reduce((a, x) => a.concat(x), []);
          const sum = lines.reduce((s, l) => s + cost(l), 0);
          if (pos(d.addAmount)) lines.push(lump(d.addNote || 'إضافات', pos(d.addAmount)));
          mine.forEach(p => { seen[p.id] = 1; });
          B.invoice({ id: d.id, no: d.number, customerId: d.customerId, client: { name: d.clientName, phone: d.clientPhone, address: d.clientAddress }, place: S(d.siteText) || S(d.clientAddress),
            date: d.date, createdAt: d.createdAt, notes: join([d.deviceText, d.scope, d.notes]), lines, discount: pos(d.discountAmount), total: r2(r2(sum) + pos(d.addAmount) - pos(d.discountAmount)), payments: mine.map(p => Object.assign({}, p, { note: join([d.number, p.note]) })) });
        });
        // دفعات على حساب العميل من غير فاتورة
        pays.forEach(p => { if (!seen[p.id]) B.pay(p.customerId, p); });
        lists.forEach(l => { B.out.matLists.push(l); });
        B.out.profile = { techName: biz.techName, techPhone: biz.techPhone, invoiceTitle: S(biz.title) === o.title ? '' : biz.title, logoData: biz.logoData, showLogo: biz.showLogo, currency: st.currency, theme: st.theme };
        return B.out;
      }
    };
  }
  const bill = list => { const o = {}; list.split(' ').forEach(k => { const no = k[0] === '-'; o[no ? k.slice(1) : k] = { bill: !no }; }); return o; };

  OLD.plumbing = docsSection('hesabati_plumbing_', {
    title: 'أعمال السباكة والصحي', def: 'invoice',
    types: bill('invoice supply maint final -est_rough -est_finish -est_supply -est_drain -est_bath -est_kitchen -quote'),
    line(l, r2) {
      const U = { point: 'نقطة', bath: 'حمام', kitchen: 'مطبخ', meter: 'م.ط', piece: 'قطعة', supply: 'قطعة', daily: 'يوم', hour: 'ساعة', visit: 'زيارة', job: 'عملية', cubic: 'م³', lump: 'مقطوعية', stage: 'مرحلة' };
      const m = U[l.method] ? l.method : 'piece', supplyKind = ['material', 'fitting', 'fixture', 'equipment', 'part'].includes(l.kind), own = supplyKind && l.source === 'client';
      const len = pos(l.len), wid = pos(l.wid), dep = pos(l.dep), times = (m === 'meter' || m === 'daily') ? pos(l.mult) || 1 : 1;
      let q = m === 'lump' ? 1 : pos(l.qty);
      if (m === 'cubic' && len && wid && dep) q = Math.round(len * wid * dep * 1000) / 1000;
      if (m === 'stage' && !q) q = 1;
      const base = m === 'lump' || m === 'stage' ? q : q * times, unit = S(l.unit) || U[m], price = pos(l.price), inst = supplyKind ? pos(l.install) : 0;
      const note = join([l.space, join([l.pipeType, l.size, l.pressure], ' '), m === 'cubic' && len && wid && dep ? `${fq(len)} × ${fq(wid)} × ${fq(dep)} م` : '',
        times > 1 ? `${fq(q)} ${m === 'daily' ? 'يوم' : 'م'} × ${fq(times)} ${m === 'daily' ? 'عامل' : 'خط'}` : '', own ? 'من العميل' : '', l.note]);
      const out = [line(l.name, base, unit, own ? 0 : price, own ? 0 : r2(base * price), note)];
      if (inst) out.push(line('تركيب ' + (S(l.name) || 'بند'), base, unit, inst, r2(base * inst)));
      return own && inst ? out.slice(1).map(x => Object.assign(x, { note: join([note, x.note]) })) : out;
    }
  });

  OLD.hvac = docsSection('hesabati_hvac_', {
    title: 'فاتورة أعمال تكييف وتبريد', def: 'install',
    types: bill('install maint repair parts final -estimate -quote'),
    line(l, r2) {
      const U = { device: 'جهاز', visit: 'زيارة', job: 'عملية', unit: 'وحدة', meter: 'م.ط', piece: 'قطعة', weight: 'كجم', daily: 'يوم', hour: 'ساعة', lump: 'مقطوعية', stage: 'مرحلة' };
      const m = U[l.method] ? l.method : 'unit', own = ['part', 'material', 'refrigerant', 'equipment'].includes(l.kind) && l.source === 'client';
      const times = (m === 'meter' || m === 'daily') ? pos(l.mult) || 1 : 1, one = m === 'lump' || m === 'stage';
      let q = one ? 1 : pos(l.qty) * times, unit = S(l.unit) || U[m];
      if (m === 'weight') { const kg = l.wUnit === 'جم' ? pos(l.qty) / 1000 : pos(l.qty), g = l.pUnit === 'جم'; q = g ? kg * 1000 : kg; unit = g ? 'جم' : 'كجم'; }
      const price = own ? 0 : pos(l.price);
      return [line(l.name, q, unit, price, r2(q * price), join([l.size ? 'مقاس ' + S(l.size) : '', l.refType, times > 1 ? `${fq(l.qty)} ${m === 'daily' ? 'يوم' : 'م'} × ${fq(times)} ${m === 'daily' ? 'فني' : 'خط'}` : '', l.visitType, own ? 'من العميل' : '', l.note]))];
    }
  });

  /* ================= النقاشة (نفس حساب القسم من old-painting.js) ================= */
  OLD.painting = {
    keys: ['hpaint_projects_v1', 'hpaint_customers_v1', 'hpaint_matlists_v1', 'hpaint_settings_v1'], scripts: ['../../Shared-Assets/section/old-painting.js'],
    read(env) {
      const me = get('hpaint_projects_v1') || {}, st = get('hpaint_settings_v1') || {}, cu = get('hpaint_customers_v1'), ml = get('hpaint_matlists_v1');
      const custs = arr(Array.isArray(cu) ? cu : cu && cu.customers), lists = arr(Array.isArray(ml) ? ml : ml && ml.lists), jobs = arr(me.invoices);
      if (!jobs.length && !custs.length && !lists.length) return null;
      const P = root.OldPainting, B = book(env.dec, st.currency);
      P.currency(env.dec(st.currency), env.sym(st.currency));
      custs.forEach(B.customer);
      B.each(jobs, src => {
        const inv = clone(src);
        inv.additions = arr(inv.additions); inv.works = arr(inv.works).map(P.normWork);
        ['contractValue', 'paidAmount', 'discountAmount', 'materialsDue'].forEach(k => { inv[k] = pos(inv[k]); });
        const t = P.computeInvoice(inv), lines = [];
        if (t.mode === 'contract') lines.push(lump('مقاولة أعمال النقاشة', t.baseTotal, inv.works.map(w => S(w.name) || P.WORK_TYPES[w.type].label).join('، ')));
        else t.works.forEach((x, i) => x.lines.forEach((ln, k) => lines.push(line(ln.label, ln.qty, ln.unit, ln.price, ln.total, join([ln.detail, k ? '' : inv.works[i].note])))));
        inv.additions.forEach(a => lines.push(line(a.name || 'إضافة', a.qty, 'عدد', a.price, pos(a.qty) * pos(a.price))));
        // المدفوع والخامات المستحقة: لو العميل في النوتة بيتحسبوا من نوتته، وإلا زي ما هما
        const linked = B.has(inv.customerId);
        B.invoice({ id: inv.id, no: inv.serial, customerId: inv.customerId, client: { name: inv.clientName, phone: inv.clientPhone, address: inv.clientAddress }, title: inv.projectName, dateText: inv.date, createdAt: inv.createdAt,
          notes: join([inv.description, inv.terms]), lines, discount: t.discount, total: t.netContract, paid: linked ? 0 : t.paid, materialsDue: linked ? 0 : t.materialsDue });
      });
      lists.forEach(l => B.out.matLists.push(l));
      B.out.profile = { techName: S(me.techName) === P.DEFAULT_TECH ? '' : me.techName, techPhone: me.techPhone, invoiceTitle: S(me.invoiceTitle) === P.DEFAULT_TITLE ? '' : me.invoiceTitle, logoData: me.logoData, showLogo: me.showLogo, currency: st.currency, theme: st.theme };
      return B.out;
    }
  };

  /* ================= الأرضيات ================= */
  OLD.flooring = {
    keys: ['hflooring_db_v1'], scripts: ['./js/calc.js', './js/finance.js'],
    read(env) {
      const db = get('hflooring_db_v1');
      if (!db) return null;
      const st = db.settings || {}, C = root.Calc, F = root.Fin, B = book(env.dec, st.currency), pays = arr(db.payments), done = {};
      arr(db.customers).forEach(B.customer);
      const rowLine = (it, c) => {
        const place = join([it.place, it.room, it.note]), scope = it.scope && it.scope !== 'labor' ? C.SCOPES[it.scope] : '';
        if (!it.basis || it.basis === 'measure') return line(it.name, C.nn(it.qty), it.unit, c.unitPrice, c.total, join([scope, place]));
        if (it.basis === 'daily' && !c.material) return line(it.name, (it.workers == null || it.workers === '' ? 1 : C.nn(it.workers)) * C.nn(it.days), 'يومية', C.nn(it.wage), c.total, place);
        return lump(it.name, c.total, join([scope, it.basis === 'stage' ? 'مرحلة' : '', place]));
      };
      B.each(arr(db.projects), p => {
        const v = F.projectValue(p), mine = pays.filter(x => x.projectId === p.id);
        if (p.status === 'cancelled') return;   // قيمته صفر، ودفعاته بتتسجل للعميل تحت
        mine.forEach(x => { done[x.id] = 1; });
        B.invoice({ id: p.id, no: p.no || p.number, customerId: p.customerId, title: p.name, place: p.address || p.site, date: p.startDate || p.date || p.createdAt, createdAt: p.createdAt, notes: p.notes,
          lines: arr(p.items).map((it, i) => rowLine(it, v.items.rows[i])).concat(arr(p.additions).map(a => lump(a.name || 'إضافة', C.nn(a.amount)))), discount: v.discount, total: v.value, payments: mine });
      });
      B.each(arr(db.docs), d => {
        if (!F.docIsStandaloneRevenue(d)) { if (!d.projectId && (d.type === 'estimate' || d.type === 'quote')) B.out.skipped.quotes++; return; }
        const t = C.docTotals(d), paid = C.nn(d.paid);
        B.invoice({ id: d.id, no: d.number || d.no, customerId: d.customerId, client: d.client || {}, date: d.date, createdAt: d.createdAt, notes: d.notes,
          lines: arr(d.rows).map((x, i) => line(x.name, C.nn(x.qty), x.unit, C.nn(x.price), t.rows[i], x.note)).concat(arr(d.additions).map(a => lump(a.name || 'إضافة', C.nn(a.amount)))),
          discount: t.discount, total: t.total, payments: paid ? [{ id: 'doc-' + d.id, amount: paid, date: d.date, note: 'مدفوع مع الفاتورة' }] : [] });
      });
      pays.forEach(x => { if (!done[x.id]) { const p = arr(db.projects).find(q => q.id === x.projectId); B.pay((p && p.customerId) || x.customerId, x); } });
      B.out.profile = { techName: S(st.ownerName) || st.bizName, techPhone: st.phone, logoData: st.logo, showLogo: st.showLogo, currency: st.currency, theme: st.theme };
      return B.out;
    }
  };

  /* ================= الجبس والجبسون بورد ================= */
  OLD.gypsum = {
    keys: ['hgyp_db_v1'], scripts: ['./js/engine/core.js', './js/engine/finance.js'],
    read(env) {
      const db = get('hgyp_db_v1');
      if (!db) return null;
      const st = db.settings || {}, F = root.HG.finance, B = book(env.dec, st.currency), pays = arr(db.payments), done = {};
      arr(db.customers).forEach(B.customer);
      B.each(arr(db.projects), p => {
        if (p.status === 'cancelled') return;
        const mine = pays.filter(x => x.projectId === p.id), doc = F.buildDoc('si_inv', { project: p, ctx: { payments: mine } });
        mine.forEach(x => { done[x.id] = 1; });
        B.invoice({ id: p.id, no: p.no || p.number, customerId: p.customerId, title: p.name, place: p.address, date: p.startDate || p.date || p.createdAt, createdAt: p.createdAt, notes: p.notes,
          lines: doc.rows.map((x, i) => line(x.name, x.qty, x.unit, x.price, x.total, join([x.detail, { supply: 'توريد خامات', supply_install: 'توريد وتركيب', fab_install: 'تصنيع وتركيب' }[p.items[i].scope]])))
            .concat(arr(p.additions).map(a => lump(a.name || 'إضافة', pos(a.amount)))), discount: doc.totals.discount, total: F.projectTotals(p, {}).revenue, payments: mine });
      });
      pays.forEach(x => { if (!done[x.id]) { const p = arr(db.projects).find(q => q.id === x.projectId); B.pay((p && p.customerId) || x.customerId, x); } });
      B.out.profile = { techName: S(st.ownerName) || st.bizName, techPhone: st.phone, logoData: st.logo, showLogo: st.showLogo, currency: st.currency, theme: (get('hgyp_settings_v1') || {}).theme };
      return B.out;
    }
  };

  /* ================= المحارة ================= */
  OLD.plastering = {
    keys: ['hplaster_db_v1'], scripts: ['./js/engine.js'],
    read(env) {
      const db = get('hplaster_db_v1');
      if (!db) return null;
      const st = db.settings || {}, E = root.PlasterEngine, B = book(env.dec, st.currency);
      arr(db.clients).forEach(B.customer);
      B.each(arr(db.projects), p => {
        const c = E.projectCalc(p, { movements: arr(db.movements), materials: arr(db.materials), workerPays: arr(db.workerPays) });
        if (p.scratch || p.id === 'scratch') return;
        const lines = p.pricing === 'lump' ? [lump(p.name || 'مقاولة محارة', c.contract, c.items.map(x => S(x.item.title)).filter(Boolean).join('، '))]
          : p.pricing === 'phase' ? c.phases.filter(x => x.total || x.items).map(x => lump(x.name || 'مرحلة', x.total))
            : c.items.map(x => line(x.item.title, x.res.qty, x.res.unitShort, x.res.unitPrice, x.res.total, x.item.notes));
        B.invoice({ id: p.id, no: p.no, customerId: p.clientId, title: p.name, place: p.address, date: p.startDate || p.createdAt, createdAt: p.createdAt, notes: p.notes, lines, discount: r(c.contract) - r(c.net), total: c.net, payments: p.payments });
      });
      B.out.profile = { techName: st.bizName, techPhone: st.bizPhone, logoData: st.logo, showLogo: st.showLogo, currency: st.currency, theme: st.theme };
      return B.out;
    }
  };

  /* ================= أسعار الشكل القديم =================
   * الأسعار اللي صاحب الشغل كتبها بإيده في قوايم القسم القديم ← خانات الأسعار هنا (أول مرة بس، ولو الخانة فاضية).
   * بناخد اللي اسمه مطابق للخانة بالظبط، والنوع اللي له كذا سعر مختلف بيتساب فاضي (مفيش تخمين). */
  const named = (list, f) => name => { const x = list.find(i => S(i.name) === name); return x ? pos(x[f]) : 0; };
  const same = (list, f) => { const v = list.map(i => pos(i[f])).filter(Boolean); return v.length && v.every(x => x === v[0]) ? v[0] : 0; };
  const priceList = ns => { const l = arr((get(ns + 'pricelists_v1') || {}).items), id = (get(ns + 'settings_v1') || {}).activePriceList; return arr((l.find(x => x.id === id) || l[0] || {}).items); };
  OLD.plumbing.prices = () => {
    const l = priceList('hesabati_plumbing_'), p = named(l, 'price');
    return { point: same(l.filter(i => i.method === 'point'), 'price'), fixture: same(l.filter(i => i.cat === 'fixtures' && i.method === 'piece'), 'price'), pipeM: p('ماسورة PPR'), drainM: p('ماسورة PVC') };
  };
  OLD.hvac.prices = () => {
    const p = named(priceList('hesabati_hvac_'), 'price');
    return { split: p('تركيب جهاز تكييف سبليت'), service: p('غسيل الوحدة بالكامل') || p('صيانة جهاز'), gas: p('شحن فريون (للكيلو)'), copperM: p('ماسورة نحاس (للمتر)'), bracket: p('تركيب حوامل'), move: p('فك وتركيب جهاز') };
  };
  OLD.painting.prices = () => {
    const st = get('hpaint_settings_v1') || {}, l = arr(st.priceLists), cur = l.find(x => x.id === st.activePriceListId) || l[0] || {};
    return { lm: named(arr(cur.items), 'price')('المتر الطولي (كرانيش ووزرات)') };
  };
  OLD.flooring.prices = () => {
    const l = arr((get('hflooring_db_v1') || {}).floorTypes), p = named(l, 'laborPrice');
    return { ceramic: p('تركيب سيراميك أرضيات'), wall: p('تركيب سيراميك حوائط'), porcelain: p('تركيب بورسلين أرضيات'), marble: p('تركيب أرضيات رخام'), parquet: p('تركيب HDF') || p('تركيب باركيه طبيعي'),
      interlock: same(l.filter(i => /^إنترلوك /.test(S(i.name))), 'laborPrice'), skirt: p('تركيب وزرات سيراميك'), stair: p('تركيب سيراميك درج وسلالم'), demo: p('إزالة سيراميك قديم') };
  };
  OLD.automotive.prices = () => ({ hour: pos((get('hauto_settings_v1') || {}).laborRate) });

  root.AzOldData = OLD;
})(typeof window !== 'undefined' ? window : this);
