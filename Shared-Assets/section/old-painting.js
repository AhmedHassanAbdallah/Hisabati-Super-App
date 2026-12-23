/*
 * أرزقي | Arzoqi — حساب قسم النقاشة القديم زي ما هو (منسوخ حرفيًا من Trade-Modules/Painting/index.html).
 * بيتحمّل بس وقت نقل المشاريع القديمة للشكل الموحّد. الملف ده مولّد من tools/section-pages.js — متعدّلوش بإيدك.
 */
(function (root) {
  let CUR = 'ج.م', CUR_DEC = 2, seq = 0;
  const uid = p => p + 'old' + (++seq);
  const DEFAULT_TITLE = 'كشف حساب ومستخلص أعمال نقاشة ودهانات';
  const DEFAULT_TECH = 'للنقاشة والدهانات والديكورات';
  const WORK_TYPES = {
    wall:    { label: 'حائط',      icon: 'wall',     unit: 'م²', area: true },
    room:    { label: 'غرفة',      icon: 'home',     unit: 'م²', area: true },
    ceiling: { label: 'سقف',       icon: 'ceiling',  unit: 'م²', area: true },
    sqm:     { label: 'متر مربع',  icon: 'layers',   unit: 'م²', area: true },
    linear:  { label: 'متر طولي',  icon: 'ruler',    unit: 'م.ط' },
    piece:   { label: 'بالقطعة',   icon: 'door',     unit: 'عدد' },
    day:     { label: 'يومية',     icon: 'hardhat',  unit: 'يومية' },
    lump:    { label: 'مقطوعية',   icon: 'briefcase', unit: 'مقطوعية' }
  };
  const OPENING_KINDS = { door: 'باب', window: 'شباك', other: 'فتحة' };
  const PAINTS = { lacquer: 'لاكيه', duco: 'دوكو', ostor: 'أوستور' };
  const CEIL_TYPES = { none: 'بدون سقف', normal: 'سقف عادي', decor: 'سقف ديكوري' };
  const POLICIES = { full: 'خصم كامل بالمقاس', none: 'بدون خصم', percent: 'خصم نسبة %', fixed: 'خصم مقطوعية بالمتر' };
  function fmt(n) {
    const f = Math.pow(10, CUR_DEC);
    const v = Math.round((Number(n) || 0) * f) / f;
    return v.toLocaleString('en-US', { maximumFractionDigits: CUR_DEC });
  }
  function fmtQ(n) {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  function L(s) { return '\u2066' + s + '\u2069'; }
  function r4(n) { return Math.round((Number(n) || 0) * 10000) / 10000; }
  function nz(v) { const n = parseFloat(v); return isFinite(n) && n > 0 ? n : 0; }   // يمنع القيم السالبة
  function nn(v) { if (v === '' || v == null) return null; const n = parseFloat(v); return isFinite(n) && n >= 0 ? n : null; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function normWork(src) {
    const w = Object.assign({}, src || {});
    if (!WORK_TYPES[w.type]) w.type = 'sqm';
    w.id = String(w.id || uid('w'));
    w.name = String(w.name || '');
    w.note = String(w.note || '');
    w.unit = String(w.unit || '');
    ['qty', 'price', 'length', 'height', 'width', 'parts', 'faces', 'minArea', 'revealPrice', 'ceilingPrice', 'count'].forEach(k => { w[k] = nz(w[k]); });
    if (!(w.parts > 0)) w.parts = 1;
    if (!(w.faces > 0)) w.faces = 1;
    w.stages = arr(w.stages).filter(s => s && typeof s === 'object').map(s => ({ name: String(s.name || ''), price: nz(s.price) }));
    w.openings = arr(w.openings).filter(o => o && typeof o === 'object').map(o => ({
      kind: OPENING_KINDS[o.kind] ? o.kind : 'door', w: nz(o.w), h: nz(o.h), count: o.count == null || o.count === '' ? 1 : nz(o.count),
      policy: POLICIES[o.policy] ? o.policy : 'full', value: nz(o.value), depth: nz(o.depth),
      paint: PAINTS[o.paint] ? o.paint : '', paintPrice: nz(o.paintPrice), lump: o.lump === true || o.lump === '1', lumpPrice: nz(o.lumpPrice)
    }));
    w.extras = arr(w.extras).filter(x => x && typeof x === 'object').map(x => ({ name: String(x.name || ''), price: nz(x.price) }));
    w.segments = arr(w.segments).filter(s => s && typeof s === 'object').map(s => ({ name: String(s.name || ''), length: nz(s.length), height: nz(s.height), on: s.on !== false }));
    w.cparts = arr(w.cparts).filter(p => p && typeof p === 'object').map(p => ({ name: String(p.name || ''), length: nz(p.length), width: nz(p.width) }));
    w.walls = [0, 1, 2, 3].map(i => { const x = arr(w.walls)[i] || {}; return { length: nn(x.length), height: nn(x.height), on: x.on !== false }; });
    // السقف: بدون / عادي (بنفس سعر الحوائط أو سعر خاص) / ديكوري بسعره — ومقاس مختلف اختياري
    w.ceilingType = CEIL_TYPES[w.ceilingType] ? w.ceilingType : (w.ceiling === false ? 'none' : 'normal');
    w.ceiling = w.ceilingType !== 'none';
    w.ceilingOwn = w.ceilingOwn != null ? (w.ceilingOwn === true || w.ceilingOwn === '1') : w.ceilingPrice > 0;
    w.ceilCustom = !!w.ceilCustom; w.ceilL = nz(w.ceilL); w.ceilW = nz(w.ceilW);
    // جبسون بورد: العرض × الطول × المضاعفة — بسعر متر الحوائط أو سعر خاص
    w.gypsum = arr(w.gypsum).filter(g => g && typeof g === 'object').map(g => ({ name: String(g.name || ''), width: nz(g.width), length: nz(g.length), factor: nz(g.factor) || 1, own: g.own === true || g.own === '1', price: nz(g.price) }));
    // ديكور بالمتر الطولي (كورنيشة...)
    w.linears = arr(w.linears).filter(x => x && typeof x === 'object').map(x => ({ name: String(x.name || ''), length: nz(x.length), price: nz(x.price) }));
    w.reveals = !!w.reveals;
    w.priceRef = w.priceRef && w.priceRef.itemId ? { listId: String(w.priceRef.listId || ''), itemId: String(w.priceRef.itemId) } : null;
    return w;
  }
  function workUnit(w) { return w.type === 'piece' ? (w.unit || 'عدد') : WORK_TYPES[w.type].unit; }
  function unitPriceOf(w) { return w.stages.length ? r4(w.stages.reduce((s, x) => s + x.price, 0)) : w.price; }
  function roomWalls(w) {
    const def = [w.length, w.width, w.length, w.width];
    return [0, 1, 2, 3].map(i => {
      const x = w.walls[i] || {};
      return { length: x.length != null ? x.length : def[i], height: x.height != null ? x.height : w.height, on: x.on !== false, custom: x.length != null || x.height != null };
    });
  }
  function computeOpening(o, faces, minArea) {
    const unitArea = r4(o.w * o.h);
    const area = r4(unitArea * o.count);
    let deduct = 0, skipped = false;
    if (o.policy === 'fixed') deduct = o.value * o.count; // مقطوعية: المساحة اللي الصنايعي حددها (من غير ما تعتمد على المقاس)
    else if (minArea > 0 && unitArea < minArea) skipped = true;
    else if (o.policy === 'full') deduct = area;
    else if (o.policy === 'percent') deduct = area * Math.min(100, o.value) / 100;
    deduct = r4(deduct * faces);
    // جوانب الفتحة (عمق الحلق): الباب = جنبين + علوي، الشباك = 4 جوانب
    const perim = o.kind === 'door' ? (2 * o.h + o.w) : 2 * (o.w + o.h);
    const reveal = o.depth > 0 ? r4(perim * o.depth * o.count) : 0;
    return { unitArea, area, deduct, skipped, reveal };
  }
  function openingText(o, c) {
    let t = `${o.count > 1 ? fmtQ(o.count) + ' ' : ''}${OPENING_KINDS[o.kind]}${o.w > 0 && o.h > 0 ? ' ' + L(`${fmtQ(o.w)} × ${fmtQ(o.h)}`) : ''}`;
    if (o.policy === 'fixed') t += ` (مقطوعية ${L(fmtQ(o.value))} م²${o.count > 1 ? ' للواحد' : ''})`;
    else if (c.skipped) t += ' (أصغر من الحد — بدون خصم)';
    else if (o.policy === 'none') t += ' (بدون خصم)';
    else if (o.policy === 'percent') t += ` (${L(fmtQ(o.value) + '%')})`;
    return t;
  }
  function computeWork(w) {
    const T = WORK_TYPES[w.type] || WORK_TYPES.sqm;
    const unit = workUnit(w);
    const unitPrice = unitPriceOf(w);
    const r = { type: w.type, unit, unitPrice, gross: 0, deduct: 0, net: 0, ceilingArea: 0, ceilingPrice: 0, ceilingTotal: 0, ceilingSeparate: false,
      revealArea: 0, revealPrice: 0, revealTotal: 0, mainQty: 0, mainTotal: 0, total: 0, area: 0, details: [], lines: [],
      extraLines: [], paintTotal: 0, extrasTotal: 0, gypsumTotal: 0, linearTotal: 0, ceilingDecor: false };
    const name = w.name || T.label;
    if (w.type === 'wall' || w.type === 'room') {
      const faces = w.type === 'wall' ? Math.max(1, w.faces) : 1;
      let gross = 0;
      if (w.type === 'wall') {
        if (w.segments.length) {
          const on = w.segments.filter(s => s.on);
          gross = on.reduce((s, x) => s + x.length * x.height, 0) * faces;
          r.details.push(`الأجزاء المحسوبة (${on.length} من ${w.segments.length}): ${L((on.map(s => `${fmtQ(s.length)} × ${fmtQ(s.height)}`).join(' + ') || '0') + (faces > 1 ? '' : ` = ${fmtQ(gross)}`))}${faces > 1 ? ` × ${faces} وش = ${L(fmtQ(gross))}` : ''} م²`);
        } else {
          gross = w.length * w.height * Math.max(1, w.parts) * faces;
          r.details.push(w.parts > 1 || faces > 1
            ? `${L(`${fmtQ(w.length)} × ${fmtQ(w.height)}`)}${w.parts > 1 ? ` × ${fmtQ(w.parts)} أجزاء` : ''}${faces > 1 ? ` × ${faces} وش` : ''} = ${L(fmtQ(gross))} م²`
            : `${L(`${fmtQ(w.length)} × ${fmtQ(w.height)} = ${fmtQ(gross)}`)} م²`);
        }
      } else {
        const walls = roomWalls(w);
        const on = walls.filter(x => x.on);
        gross = on.reduce((s, x) => s + x.length * x.height, 0);
        const standard = on.length === 4 && !walls.some(x => x.custom);
        r.details.push(standard
          ? `حوائط ${L(`2 × (${fmtQ(w.length)} + ${fmtQ(w.width)}) × ${fmtQ(w.height)} = ${fmtQ(gross)}`)} م²`
          : `حوائط (${on.length} من 4): ${L(`${on.map(x => `${fmtQ(x.length)} × ${fmtQ(x.height)}`).join(' + ') || '0'} = ${fmtQ(gross)}`)} م²`);
      }
      gross = r4(gross);
      let deduct = 0, reveal = 0;
      const ops = [];
      w.openings.forEach(o => {
        if (!(o.count > 0) || !((o.w > 0 && o.h > 0) || (o.policy === 'fixed' && o.value > 0))) return;
        const c = computeOpening(o, faces, w.minArea);
        deduct += c.deduct; reveal += c.reveal;
        ops.push(openingText(o, c));
      });
      deduct = Math.min(r4(deduct), gross);
      const net = r4(Math.max(0, gross - deduct));
      if (ops.length) r.details.push(`خصم الفتحات: ${ops.join('، ')} = ${L(fmtQ(deduct))} م²${faces > 1 ? ' (على الوشين)' : ''}`);
      r.gross = gross; r.deduct = deduct; r.net = net;
      if (w.type === 'room' && w.ceilingType !== 'none') {
        const cl = w.ceilCustom && w.ceilL > 0 ? w.ceilL : w.length, cw = w.ceilCustom && w.ceilW > 0 ? w.ceilW : w.width;
        r.ceilingArea = r4(cl * cw);
        r.details.push(`${w.ceilingType === 'decor' ? 'سقف ديكوري' : 'سقف'} ${L(`${fmtQ(cl)} × ${fmtQ(cw)} = ${fmtQ(r.ceilingArea)}`)} م²`);
      }
      r.ceilingDecor = w.type === 'room' && w.ceilingType === 'decor' && r.ceilingArea > 0;
      r.ceilingPrice = r.ceilingDecor || (w.ceilingOwn && w.ceilingPrice > 0) ? w.ceilingPrice : unitPrice;
      r.ceilingSeparate = r.ceilingArea > 0 && (r.ceilingDecor || (w.ceilingOwn && w.ceilingPrice > 0 && w.ceilingPrice !== unitPrice));
      if (r.ceilingSeparate) {
        r.mainQty = net;
        r.ceilingTotal = r4(r.ceilingArea * r.ceilingPrice);
      } else r.mainQty = r4(net + r.ceilingArea);
      if (ops.length || r.ceilingArea) r.details.push(`الصافي = ${L(fmtQ(r.mainQty + (r.ceilingSeparate ? r.ceilingArea : 0)))} م²`);
      // دهان الأبواب والشبابيك: بالقطعة من قائمة الأسعار أو مقطوعية بسعر خاص (مثلاً باب كبير)
      w.openings.forEach(o => {
        if (!o.paint || !(o.count > 0)) return;
        const pname = `${OPENING_KINDS[o.kind]} ${PAINTS[o.paint]}`;
        const size = o.w > 0 && o.h > 0 ? `مقاس ${L(`${fmtQ(o.w)} × ${fmtQ(o.h)}`)}` : '';
        const ln = o.lump
          ? { label: `${pname} (مقطوعية)`, qty: 1, unit: 'مقطوعية', price: o.lumpPrice, total: o.lumpPrice, method: 'مقطوعية', detail: [size, o.count > 1 ? `العدد ${fmtQ(o.count)}` : ''].filter(Boolean).join(' · ') }
          : { label: pname, qty: o.count, unit: 'عدد', price: o.paintPrice, total: r4(o.count * o.paintPrice), method: 'بالقطعة', detail: size };
        r.extraLines.push(ln);
        r.paintTotal += ln.total;
      });
      if (w.reveals && reveal > 0) {
        r.revealArea = r4(reveal);
        r.revealPrice = w.revealPrice > 0 ? w.revealPrice : unitPrice;
        r.revealTotal = r4(r.revealArea * r.revealPrice);
      }
    } else if (w.type === 'ceiling') {
      const parts = w.cparts.filter(p => p.length > 0 || p.width > 0);
      r.gross = r4(parts.reduce((s, p) => s + p.length * p.width, 0));
      r.mainQty = r.net = r.gross;
      if (parts.length) r.details.push(`${L(`${parts.map(p => `${fmtQ(p.length)} × ${fmtQ(p.width)}`).join(' + ')} = ${fmtQ(r.gross)}`)} م²`);
    } else if (w.type === 'day') {
      const count = w.count > 0 ? w.count : 1;
      r.mainQty = r4(count * w.qty);
      r.details.push(`${fmtQ(count)} ${count === 1 ? 'عامل' : 'عمال'} × ${fmtQ(w.qty)} ${w.qty === 1 ? 'يوم' : 'أيام'} = ${fmtQ(r.mainQty)} يومية`);
    } else {
      r.mainQty = w.qty;
    }
    if (w.type === 'wall' || w.type === 'room' || w.type === 'ceiling') {
      // جبسون بورد: (العرض × الطول) × المضاعفة × السعر
      w.gypsum.forEach(g => {
        if (!(g.width > 0 && g.length > 0)) return;
        const area = r4(g.width * g.length), billed = r4(area * g.factor);
        const price = g.own ? g.price : unitPrice;
        const total = r4(billed * price);
        r.extraLines.push({ label: g.name || 'جبسون بورد', qty: billed, unit: 'م²', price, total, method: 'جبسون بورد',
          detail: `${L(`${fmtQ(g.width)} × ${fmtQ(g.length)} = ${fmtQ(area)}`)} م²${g.factor !== 1 ? ` × مضاعفة ${L(fmtQ(g.factor))} = ${L(fmtQ(billed))} م²` : ''} · ${g.own ? 'سعر خاص' : 'بسعر متر الحوائط'}` });
        r.gypsumTotal += total;
      });
      // ديكور بالمتر الطولي: الطول × سعر المتر
      w.linears.forEach(x => {
        if (!(x.length > 0)) return;
        const total = r4(x.length * x.price);
        r.extraLines.push({ label: x.name || 'ديكور طولي', qty: x.length, unit: 'م.ط', price: x.price, total, method: 'متر طولي', detail: '' });
        r.linearTotal += total;
      });
    }
    if (w.type === 'wall' || w.type === 'room' || w.type === 'ceiling') w.extras.forEach(x => {
      if (!x.name.trim() && !(x.price > 0)) return;
      r.extraLines.push({ label: x.name || 'إضافة', qty: 1, unit: 'مقطوعية', price: x.price, total: x.price, method: 'مقطوعية', detail: '' });
      r.extrasTotal += x.price;
    });
    r.paintTotal = r4(r.paintTotal); r.extrasTotal = r4(r.extrasTotal); r.gypsumTotal = r4(r.gypsumTotal); r.linearTotal = r4(r.linearTotal);
    if (w.stages.length) r.details.push(`سعر المتر بالمراحل: ${w.stages.map(s => `${s.name || 'مرحلة'} ${fmt(s.price)}`).join(' + ')} = ${fmt(unitPrice)} ${CUR}`);
    r.mainTotal = r4(r.mainQty * unitPrice);
    r.total = r4(r.mainTotal + r.ceilingTotal + r.revealTotal + r.paintTotal + r.extrasTotal + r.gypsumTotal + r.linearTotal);
    r.area = T.area ? r4(r.mainQty + (r.ceilingSeparate ? r.ceilingArea : 0) + r.revealArea) : 0;
    r.lines.push({ label: name, qty: r.mainQty, unit, price: unitPrice, total: r.mainTotal, detail: r.details.join(' · '), main: true, method: T.label });
    if (r.ceilingSeparate) r.lines.push(r.ceilingDecor
      ? { label: `سقف ديكوري ${name}`, qty: r.ceilingArea, unit: 'م²', price: r.ceilingPrice, total: r.ceilingTotal, detail: 'السقف الديكوري بسعره — والحوائط بسعر المتر', method: 'سقف ديكوري' }
      : { label: `سقف ${name}`, qty: r.ceilingArea, unit: 'م²', price: r.ceilingPrice, total: r.ceilingTotal, detail: 'سعر خاص لمتر السقف', method: 'سقف' });
    if (r.revealArea > 0) r.lines.push({ label: `جوانب فتحات ${name}`, qty: r.revealArea, unit: 'م²', price: r.revealPrice, total: r.revealTotal, detail: 'عمق الحلق × محيط الفتحات', method: 'جوانب الفتحات' });
    r.extraLines.forEach(ln => r.lines.push(ln));
    return r;
  }
  function computeInvoice(inv) {
    const t = { works: [], worksTotal: 0, totalArea: 0, linesCount: 0 };
    (inv.works || []).forEach(w => { const r = computeWork(w); t.works.push(r); t.worksTotal += r.total; t.totalArea += r.area; t.linesCount += r.lines.length; });
    t.worksTotal = r4(t.worksTotal); t.totalArea = r4(t.totalArea);
    t.additions = (inv.additions || []).map(a => r4((Number(a.qty) || 0) * (Number(a.price) || 0)));
    t.additionsTotal = r4(t.additions.reduce((s, v) => s + v, 0));
    t.mode = inv.billingMode === 'contract' ? 'contract' : 'measure';
    t.baseTotal = t.mode === 'contract' ? (Number(inv.contractValue) || 0) : t.worksTotal;
    t.grandTotal = r4(t.baseTotal + t.additionsTotal);
    t.discount = Number(inv.discountAmount) || 0;
    t.netContract = r4(t.grandTotal - t.discount);
    t.paid = Number(inv.paidAmount) || 0;
    t.materialsDue = Number(inv.materialsDue) || 0;
    t.netRemaining = r4(t.netContract - t.paid + t.materialsDue);
    return t;
  }
  root.OldPainting = { DEFAULT_TITLE, DEFAULT_TECH, WORK_TYPES, normWork, computeWork, computeInvoice, currency(dec, sym) { CUR_DEC = dec; CUR = sym || CUR; } };
})(typeof window !== 'undefined' ? window : this);
