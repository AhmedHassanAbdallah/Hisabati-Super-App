/*
 * أرزقي — الفاتورة الموحدة لكل الأقسام.
 *
 * كل قسم بيحسب أرقامه بنفسه (زي ما هو) وبيبعتها هنا، والملف ده بيرسم الفاتورة بشكل واحد:
 *   1) فوق: بيانات الصنايعي + اللوجو + التليفون — من بيانات القسم (المزيد) لو اتكتبت، واللي فاضي بيتاخد من «بياناتي» في أرزقي
 *   2) العميل في سطر واحد: الاسم · التليفون · العنوان — وتحته ملحوظة العميل بخط صغير
 *   3) جداول البنود بتاعة القسم (نفس محتواها) بتنسيق موحد
 *   4) صندوق الحساب: بنود الحساب (المصنعية، الخامات على العميل، العمالة على العميل …) ← الإجمالي ← الواصل من العميل ← المتبقي
 *   5) ختم "تم السداد بالكامل" لو العميل دفع كل المبلغ
 *   6) خانة ضمان قابلة للتعديل (بتتحفظ لكل فاتورة)
 *   7) تحت: "تم التصدير من خلال تطبيق" + لوجو أرزقي
 *
 * ArzaqiInvoice.render({
 *   section, docKey, docLabel, number, date, billable,
 *   business: { name, trade, phone, logo, address },    // بيانات القسم — ليها الأولوية، و«بياناتي» هي الأساس لو فاضية
 *   client: { name, phone, address, note },
 *   chips: [html], bodyHTML, notesHTML,
 *   totals: { lines: [[label, amount, sign]], total, totalLabel, paid, paidLabel },
 *   warranty, money: v => '1,000 ج.م', signLabel
 * }) → html
 */
(function () {
  'use strict';
  var PROFILE_KEY = 'arzaqi_profile_v1';
  var EXTRA_KEY = 'arzaqi_inv_extra_v1';
  var me = document.currentScript;
  var BASE = (me && me.src) ? me.src.replace(/[^/]*$/, '') : '../../Shared-Assets/brand/';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function readJSON(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function profile() { return readJSON(PROFILE_KEY, {}) || {}; }
  function extras() { return readJSON(EXTRA_KEY, {}) || {}; }
  function extraFor(key) { return (extras()[key]) || {}; }
  function saveExtra(key, patch) {
    if (!key) return;
    var all = extras(); var cur = all[key] || {};
    for (var k in patch) cur[k] = patch[k];
    cur.updatedAt = new Date().toISOString();
    all[key] = cur;
    var keys = Object.keys(all);
    if (keys.length > 800) { keys.sort(function (a, b) { return String(all[a].updatedAt).localeCompare(String(all[b].updatedAt)); }); delete all[keys[0]]; }
    try { localStorage.setItem(EXTRA_KEY, JSON.stringify(all)); } catch (e) {}
  }
  var CE = 'contenteditable="true"';
  var ICON = {
    phone: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>'
  };

  /*
   * بيانات الصنايعي في رأس المستند: اللي اتكتب في «المزيد» جوه القسم ليه الأولوية في فواتير القسم ده،
   * واللي فاضي (أو لسه بالقيمة الافتراضية اللي القسم بييجي بيها) بيتاخد من «بياناتي» في الصفحة الرئيسية.
   * كل خانة لوحدها: الاسم، التليفون، اللوجو.
   */
  var SECTION_DEFAULTS = ['كشف حساب ومستخلص أعمال كهرباء', 'م/ أحمد حسن - للأعمال والتشطيبات الكهربائية',
    'كشف حساب ومستخلص أعمال نقاشة ودهانات', 'للنقاشة والدهانات والديكورات', 'فاتورة أعمال تكييف وتبريد', 'أعمال السباكة والصحي'];
  function own(v) { v = String(v == null ? '' : v).trim(); return v && SECTION_DEFAULTS.indexOf(v) < 0 ? v : ''; }
  function bizInfo(p, b) {
    p = p || {}; b = b || {};
    // titleOnly: مفيش اسم صنايعي خالص، فعنوان الفاتورة بياخد مكانه في الرأس (بس مش بيتكتب كاسم في بند الاتفاق)
    var secName = b.titleOnly ? '' : own(b.name);
    return {
      name: secName || p.name || b.name || '',
      titleOnly: !secName && !p.name && !!b.name,
      trade: secName ? (b.trade || p.trade || '') : (p.name ? (p.trade || '') : (p.trade || b.trade || '')),
      phone: own(b.phone) || p.phone || '',
      logo: b.logo === false ? '' : b.logo || p.logo || '',   // false = صاحب الشغل خبّا اللوجو
      // العنوان زي باقي الخانات: عنوان القسم لو مكتوب، وإلا عنوان «بيانات الصنايعي»
      address: own(b.address) || p.address || ''
    };
  }

  function render(m) {
    var money = m.money || function (v) { return String(v); };
    var p = profile();
    var b = m.business || {};
    var bz = bizInfo(p, b), name = bz.name, trade = bz.trade, phone = bz.phone, logo = bz.logo;
    var key = m.section && m.docKey ? (m.section + ':' + m.docKey) : '';
    var ex = key ? extraFor(key) : {};
    var warranty = ex.warranty != null ? ex.warranty : (m.warranty || p.warranty || '');
    var t = m.totals || {};
    var total = Number(t.total) || 0;
    var paid = m.billable ? (Number(t.paid) || 0) : 0;
    var remaining = total - paid;
    var paidInFull = !!(m.billable && total > 0 && remaining <= 0.005);
    var c = m.client || {};

    // ---------- الهيدر ----------
    var head = '<header class="az-head">'
      + '<div class="az-biz">'
      + (logo ? '<div class="az-biz-logo"><img src="' + esc(logo) + '" alt=""></div>' : '')
      + '<div class="az-biz-text">'
      + '<div class="az-biz-name" ' + (bz.titleOnly ? 'data-az-title="' + esc(name) + '" ' : '') + CE + '>' + esc(name || 'اسم الصنايعي') + '</div>'
      + (trade ? '<p class="az-trade" ' + CE + '>' + esc(trade) + '</p>' : '')
      + (phone ? '<p class="az-phone">' + ICON.phone + '<b dir="ltr" ' + CE + '>' + esc(phone) + '</b></p>' : '')
      + (bz.address ? '<p class="az-trade" ' + CE + '>' + esc(bz.address) + '</p>' : '')
      + '</div></div>'
      + '<div class="az-doc">'
      + '<h1 class="az-doc-type"><span ' + CE + '>' + esc(m.docLabel || 'فاتورة') + '</span></h1>'
      + (m.number ? '<span class="az-doc-line">رقم: <b dir="ltr" ' + CE + '>' + esc(m.number) + '</b></span>' : '')
      + '<span class="az-doc-line">التاريخ: <b ' + CE + '>' + esc(m.date || '-') + '</b></span>'
      + (m.currency ? '<span class="az-doc-line">العملة: <b ' + CE + '>' + esc(m.currency) + '</b></span>' : '')
      + '</div></header>'
      + '<div class="az-stripe"><i></i><i></i><i></i></div>';

    // ---------- العميل (سطر واحد) ----------
    var parts = [];
    parts.push('<span class="az-c">' + ICON.user + '<em>العميل:</em> <b ' + CE + '>' + esc(c.name || '-') + '</b></span>');
    if (c.phone) parts.push('<span class="az-c">' + ICON.phone + '<b dir="ltr" ' + CE + '>' + esc(c.phone) + '</b></span>');
    if (c.address) parts.push('<span class="az-c az-c-addr">' + ICON.pin + '<span ' + CE + '>' + esc(c.address) + '</span></span>');
    var client = '<section class="az-client"><div class="az-client-row">' + parts.join('<span class="az-dot">•</span>') + '</div>'
      + (c.note ? '<div class="az-client-note" ' + CE + '>ملحوظة: ' + esc(c.note) + '</div>' : '') + '</section>';

    var allChips = (m.fields || []).filter(function (f) { return f && f.value; }).map(function (f) {
      return '<span class="inv-chip navy" ' + CE + '>' + esc(f.label) + ': <b>' + esc(f.value) + '</b></span>';
    }).concat(m.chips || []);
    var chips = allChips.length ? '<div class="az-chips inv-pricing">' + allChips.join('') + '</div>' : '';

    // ---------- صندوق الحساب ----------
    var rows = (t.lines || []).filter(function (l) { return l && Number(l[1]); }).map(function (l) {
      var sign = l[2] || '';
      return '<tr class="' + (sign === '-' ? 'minus' : '') + '"><td ' + CE + '>' + l[0] + '</td><td ' + CE + '>' + (sign ? sign + ' ' : '') + money(Math.abs(Number(l[1]))) + '</td></tr>';
    }).join('');
    var box = '<div class="az-totals">'
      + '<div class="az-totals-title">' + esc(m.boxTitle || (m.billable ? 'حساب الفاتورة' : 'ملخص الحساب')) + '</div>'
      + '<table>' + rows
      + (t.noSum ? '' : '<tr class="az-sum"><td ' + CE + '>' + esc(t.totalLabel || (m.billable ? 'الإجمالي المستحق' : 'الإجمالي')) + '</td><td ' + CE + '>' + money(total) + '</td></tr>')
      + (m.billable ? '<tr class="az-paid"><td ' + CE + '>' + esc(t.paidLabel || 'الواصل من العميل') + '</td><td ' + CE + '>- ' + money(paid) + '</td></tr>' : '')
      + '</table>'
      + (m.billable
        ? '<div class="az-net' + (paidInFull ? ' done' : '') + '"><span ' + CE + '>' + (remaining < -0.005 ? 'زيادة للعميل' : 'المتبقي المطلوب سداده') + '</span><strong ' + CE + '>' + money(Math.abs(remaining)) + '</strong></div>'
        : '<div class="az-net"><span ' + CE + '>' + esc(m.netLabel || 'إجمالي العرض') + '</span><strong ' + CE + '>' + money(total) + '</strong></div>')
      + '</div>';
    var stamp = paidInFull ? '<div class="az-stamp-wrap"><div class="az-stamp" aria-label="تم السداد بالكامل"><span class="s1">تم السداد</span><span class="s2">بالكامل</span><span class="s3">' + esc(m.date || '') + '</span></div></div>' : '';

    // ---------- الضمان + الملاحظات + التوقيع ----------
    // m.noWarranty: مستندات مش فواتير (كشوف، إيصالات، تقارير) — m.signs: توقيعات مختلفة أو [] من غير توقيع
    var signs = m.signs || [m.signLabel || 'توقيع الصنايعي', 'توقيع العميل'];
    var side = '<div class="az-side">'
      + (m.noWarranty ? '' : '<div class="az-warranty' + (warranty ? '' : ' empty') + '">' + ICON.shield
      + '<div><div class="az-w-lbl">الضمان</div><div class="az-w-txt" ' + CE + ' data-az-warranty="' + esc(key) + '" data-placeholder="اكتب الضمان هنا (اختياري)">' + esc(warranty) + '</div></div></div>')
      + (m.notesHTML || '')
      + stamp
      + (signs.length ? '<div class="az-sign">' + signs.map(function (x) { return '<div ' + CE + '>' + esc(x) + '</div>'; }).join('') + '</div>' : '')
      + '</div>';

    // الاسم الرسمي بالعربي والإنجليزي: «أرزقي | Arzoqi» — والإنجليزي هو لوجو الكلمة الرسمي
    var foot = '<footer class="az-foot"><span>تم التصدير من خلال تطبيق</span>'
      + '<span class="az-foot-brand"><b>أرزقي</b><i aria-hidden="true"></i>'
      + '<img src="' + BASE + 'arzoqi-wordmark-light.png" alt="Arzoqi"></span></footer>';

    // ---------- بند الاتفاق (اختياري): في كل الفواتير — مش عروض الأسعار ولا المقايسات ولا الكشوف والتقارير والإيصالات ----------
    var agree = '', agreeOn = false;
    var dl = String(m.docLabel || '');
    var notInvoice = /^statement:/.test(String(m.docKey)) || /كشف|تقرير|إيصال|عرض سعر|مقايسة|أمر شغل|أمر تشغيل|تقدير/.test(dl);
    if (key && (m.agreement === true || (m.agreement !== false && !notInvoice && (m.billable || /فاتورة|مستخلص/.test(dl))))) {
      var cu = currencyOf(m);
      var ap = {
        biz: bz.titleOnly ? '' : name || '', client: c.name || '', defDate: m.date || '',
        total: money(total), paid: money(Math.max(0, paid)), rem: money(Math.max(0, remaining)),
        totalW: tafqeet(total, cu), paidW: tafqeet(Math.max(0, paid), cu), remW: tafqeet(Math.max(0, remaining), cu),
        // open: مستند من غير حساب مدفوعات (زي فاتورة مصنعية لجزء من المشروع) — النص ما بيقولش اتدفع كام
        state: !m.billable ? 'open' : (paid <= 0.005 ? 'none' : (remaining <= 0.005 && total > 0 ? 'full' : 'part'))
      };
      var ag = ex.agree || {};
      agreeOn = !!ag.on;
      var base = agreeText(ap, ag);
      var txt = ag.custom && ag.text ? ag.text : base;
      var stale = !!(ag.custom && ag.base && ag.base !== base);
      agree = '<div class="az-agree-ui az-noprint' + (agreeOn ? ' on' : '') + '" data-az-agree-ui="' + esc(key) + '" data-az-agree-p="' + esc(JSON.stringify(ap)) + '">'
        + '<label class="az-agree-tg"><input type="checkbox" data-az-agree-on' + (agreeOn ? ' checked' : '') + '><span><b>بند اتفاق بين الطرفين</b> — اختياري: الفاتورة تبقى زي العقد بينك وبين العميل</span></label>'
        + '<div class="az-agree-opts">'
        + '<label>تاريخ السداد <input type="date" data-az-agree-f="paidDate" value="' + esc(ag.paidDate || '') + '"></label>'
        + (ap.state === 'full' ? '' : '<label>آخر ميعاد لسداد الباقي <input type="date" data-az-agree-f="dueDate" value="' + esc(ag.dueDate || '') + '"></label>')
        + '<button type="button" data-az-agree-reset>رجّع النص الأصلي</button>'
        + '<small class="az-agree-hint">دوس على نص البند وعدّله زي ما انت عايز قبل الطباعة.</small>'
        + '<small class="az-agree-stale"' + (stale ? '' : ' hidden') + '>المبالغ أو التواريخ اتغيرت بعد ما عدّلت النص — دوس «رجّع النص الأصلي» عشان يتحدّث.</small>'
        + '</div></div>'
        + '<section class="az-agree' + (agreeOn ? '' : ' off') + '">'
        + '<div class="az-agree-t">بند اتفاق</div>'
        + '<div class="az-agree-txt" ' + CE + ' data-az-agree="' + esc(key) + '">' + esc(txt) + '</div>'
        + '<div class="az-agree-sign">'
        + agreeParty('الطرف الأول (القائم بالأعمال)', name, 'biz')
        + agreeParty('الطرف الثاني (العميل)', c.name, 'client')
        + '</div></section>';
    }

    return '<div class="az-inv' + (paidInFull ? ' az-is-paid' : '') + (agreeOn ? ' az-agree-on' : '') + '">' + head + client + chips
      + '<div class="az-body">' + (m.bodyHTML || '') + '</div>'
      + '<div class="az-bottom">' + side + box + '</div>' + agree + foot + '</div>';
  }

  // ======================================================================
  // بند الاتفاق: المبلغ بالحروف (تفقيط) + التاريخ بالعربي + النص الافتراضي
  // ======================================================================
  // [المفرد، المثنى، الجمع (٣–١٠)، التمييز المنصوب (١١–٩٩)، مؤنث؟] — والعملة الفرعية بنفس الشكل
  function cn(one, two, few, many, fem) { return { one: one, two: two, few: few, many: many, fem: !!fem }; }
  function nisba(noun, adj) { // جنيه + مصري
    return cn(noun[0] + ' ' + adj, noun[1] + ' ' + adj + 'ان', noun[2] + ' ' + adj + 'ة', noun[3] + ' ' + adj + 'ًا');
  }
  function nisbaF(noun, adj) { // ليرة + سوري
    return cn(noun[0] + ' ' + adj + 'ة', noun[1] + ' ' + adj + 'تان', noun[2] + ' ' + adj + 'ة', noun[3] + ' ' + adj + 'ةً', true);
  }
  var N = {
    gineh: ['جنيه', 'جنيهان', 'جنيهات', 'جنيهًا'], riyal: ['ريال', 'ريالان', 'ريالات', 'ريالًا'], dirham: ['درهم', 'درهمان', 'دراهم', 'درهمًا'],
    dinar: ['دينار', 'ديناران', 'دنانير', 'دينارًا'], lira: ['ليرة', 'ليرتان', 'ليرات', 'ليرةً'], shilling: ['شلن', 'شلنان', 'شلنات', 'شلنًا'],
    franc: ['فرنك', 'فرنكان', 'فرنكات', 'فرنكًا'], dollar: ['دولار', 'دولاران', 'دولارات', 'دولارًا']
  };
  var SUB = {
    qirsh: cn('قرش', 'قرشان', 'قروش', 'قرشًا'), halala: cn('هللة', 'هللتان', 'هللات', 'هللةً', true), fils: cn('فلس', 'فلسان', 'فلوس', 'فلسًا'),
    dirham: cn('درهم', 'درهمان', 'دراهم', 'درهمًا'), baisa: cn('بيسة', 'بيستان', 'بيسات', 'بيسةً', true), agora: cn('أغورة', 'أغورتان', 'أغورات', 'أغورةً', true),
    millime: cn('مليم', 'مليمان', 'مليمات', 'مليمًا'), santim: cn('سنتيم', 'سنتيمان', 'سنتيمات', 'سنتيمًا'), cent: cn('سنت', 'سنتان', 'سنتات', 'سنتًا')
  };
  var CUR = {
    EGP: { sym: 'ج.م', n: nisba(N.gineh, 'مصري'), dec: 2, sub: SUB.qirsh }, SAR: { sym: 'ر.س', n: nisba(N.riyal, 'سعودي'), dec: 2, sub: SUB.halala },
    AED: { sym: 'د.إ', n: nisba(N.dirham, 'إماراتي'), dec: 2, sub: SUB.fils }, KWD: { sym: 'د.ك', n: nisba(N.dinar, 'كويتي'), dec: 3, sub: SUB.fils },
    QAR: { sym: 'ر.ق', n: nisba(N.riyal, 'قطري'), dec: 2, sub: SUB.dirham }, BHD: { sym: 'د.ب', n: nisba(N.dinar, 'بحريني'), dec: 3, sub: SUB.fils },
    OMR: { sym: 'ر.ع', n: nisba(N.riyal, 'عماني'), dec: 3, sub: SUB.baisa }, JOD: { sym: 'د.أ', n: nisba(N.dinar, 'أردني'), dec: 3, sub: SUB.fils },
    IQD: { sym: 'د.ع', n: nisba(N.dinar, 'عراقي'), dec: 0 }, SYP: { sym: 'ل.س', n: nisbaF(N.lira, 'سوري'), dec: 0 },
    LBP: { sym: 'ل.ل', n: nisbaF(N.lira, 'لبناني'), dec: 0 }, ILS: { sym: '₪', n: cn('شيكل', 'شيكلان', 'شواكل', 'شيكلًا'), dec: 2, sub: SUB.agora },
    YER: { sym: 'ر.ي', n: nisba(N.riyal, 'يمني'), dec: 0 }, LYD: { sym: 'د.ل', n: nisba(N.dinar, 'ليبي'), dec: 3, sub: SUB.dirham },
    TND: { sym: 'د.ت', n: nisba(N.dinar, 'تونسي'), dec: 3, sub: SUB.millime }, DZD: { sym: 'د.ج', n: nisba(N.dinar, 'جزائري'), dec: 2, sub: SUB.santim },
    MAD: { sym: 'د.م', n: nisba(N.dirham, 'مغربي'), dec: 2, sub: SUB.santim }, SDG: { sym: 'ج.س', n: nisba(N.gineh, 'سوداني'), dec: 2, sub: SUB.qirsh },
    MRU: { sym: 'أ.م', n: cn('أوقية', 'أوقيتان', 'أوقيات', 'أوقيةً', true), dec: 2 }, SOS: { sym: 'ش.ص', n: nisba(N.shilling, 'صومالي'), dec: 0 },
    DJF: { sym: 'ف.ج', n: nisba(N.franc, 'جيبوتي'), dec: 0 }, KMF: { sym: 'ف.ق', n: nisba(N.franc, 'قمري'), dec: 0 },
    USD: { sym: '$', n: nisba(N.dollar, 'أمريكي'), dec: 2, sub: SUB.cent }
  };
  // عملة الفاتورة: من «العملة: جنيه مصري (ج.م)» لو القسم باعتها، وإلا من رمز العملة في شكل المبلغ
  function currencyOf(m) {
    var hay = String(m.currency || '') + ' ' + (m.money ? String(m.money(1)) : '');
    var best = null;
    for (var code in CUR) { var s = CUR[code].sym; if (hay.indexOf(s) >= 0 && (!best || s.length > best.sym.length)) best = CUR[code]; }
    if (!best) for (var c2 in CUR) if (hay.indexOf(CUR[c2].n.one) >= 0) { best = CUR[c2]; break; }
    if (best) return best;
    var sym = (m.money ? String(m.money(1)) : '').replace(/[\d\s.,٠-٩٫٬\-]+/g, ' ').trim();
    return { sym: sym, n: cn(sym, sym, sym, sym), dec: 2 };
  }

  var ONES_M = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];
  var ONES_F = ['', 'واحدة', 'اثنتان', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'];
  var TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  var HUNDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  /** رقم من ٠ لـ ٩٩٩ بالحروف (fem: المعدود مؤنث) */
  function below1000(n, fem) {
    var out = [], h = Math.floor(n / 100), r = n % 100, O = fem ? ONES_F : ONES_M;
    if (h) out.push(HUNDS[h]);
    if (r) {
      if (r <= 10) out.push(O[r]);
      else if (r === 11) out.push(fem ? 'إحدى عشرة' : 'أحد عشر');
      else if (r === 12) out.push(fem ? 'اثنتا عشرة' : 'اثنا عشر');
      else if (r < 20) out.push(O[r - 10] + ' ' + (fem ? 'عشرة' : 'عشر'));
      else out.push((r % 10 ? O[r % 10] + ' و' : '') + TENS[Math.floor(r / 10)]);
    }
    return out.join(' و');
  }
  var SCALES = [null, ['ألف', 'ألفان', 'آلاف', 'ألفًا'], ['مليون', 'مليونان', 'ملايين', 'مليونًا'], ['مليار', 'ملياران', 'مليارات', 'مليارًا']];
  function scaled(g, s, last) {
    var r = g % 100;
    if (g === 1) return s[0];
    if (g === 2) return s[1];
    if (r >= 3 && r <= 10) return below1000(g, false) + ' ' + s[2];
    // «اثنا عشر ألفًا وخمسمائة» — لكن لو بعدها العملة على طول: «اثنا عشر ألف جنيه»
    if (r >= 11) return below1000(g, false) + ' ' + (last ? s[0] : s[3]);
    if (r === 0) return below1000(g, false) + ' ' + s[0];
    return below1000(g - r, false) + ' ' + s[0] + ' و' + (r === 1 ? s[0] : s[1]); // ١٠١ ألف = مائة ألف وألف
  }
  /** عدد صحيح بالحروف */
  function intWords(n, fem) {
    if (!n) return 'صفر';
    var parts = [], i = 0;
    while (n > 0 && i < SCALES.length) {
      var g = n % 1000;
      if (g) parts.unshift(i ? scaled(g, SCALES[i], !parts.length) : below1000(g, fem));
      n = Math.floor(n / 1000); i++;
    }
    return parts.join(' و');
  }
  /** العدد + المعدود بالشكل الصح: جنيه مصري واحد، جنيهان مصريان، ثلاثة جنيهات، أحد عشر جنيهًا، مائة جنيه */
  function counted(n, f) {
    if (n === 1) return f.one + ' ' + (f.fem ? 'واحدة' : 'واحد');
    if (n === 2) return f.two;
    var r = n % 100, w = intWords(n, f.fem);
    if (r >= 3 && r <= 10) return w + ' ' + f.few;
    if (r >= 11) return w + ' ' + f.many;
    return w + ' ' + f.one;
  }
  /** «فقط … لا غير» */
  function tafqeet(v, cu) {
    v = Math.abs(Number(v) || 0);
    var dec = cu.dec || 0, p = Math.pow(10, dec);
    var all = Math.round(v * p), ip = Math.floor(all / p), fp = all - ip * p;
    if (!ip && !fp) return 'صفر ' + cu.n.one;
    var s = [];
    if (ip) s.push(counted(ip, cu.n));
    if (fp) s.push(cu.sub ? counted(fp, cu.sub) : (fp + ' من ' + p));
    return 'فقط ' + s.join(' و') + ' لا غير';
  }

  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function arDigits(s) { return String(s).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  /** 2027-11-16 → ١٦ نوفمبر سنة ٢٠٢٧ */
  function arDate(iso) {
    var s = String(iso || '').trim(), y, mo, d, mt;
    if ((mt = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s))) { y = mt[1]; mo = mt[2]; d = mt[3]; }
    else if ((mt = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/.exec(s))) { y = mt[3]; mo = mt[2]; d = mt[1]; }
    else return '';
    if (Number(mo) < 1 || Number(mo) > 12) return '';
    return arDigits(Number(d)) + ' ' + MONTHS[Number(mo) - 1] + ' سنة ' + arDigits(y);
  }
  var BLANK = '……………………';
  /** خانة طرف: الصفة والاسم يمين، و«التوقيع» شمال في نفس السطر وتحتها مسافة للإمضا والخط */
  function agreeParty(label, nm, who) {
    return '<div class="az-agree-party"><div class="az-ap-who"><span>' + label + '</span><b ' + CE + ' data-az-agree-n="' + who + '">' + esc(nm || '') + '</b></div>'
      + '<div class="az-ap-sig"><span>التوقيع</span><i></i></div></div>';
  }
  function agreeText(ap, ag) {
    var when = arDate(ag.paidDate) || arDate(ap.defDate) || ap.defDate || BLANK;
    var due = arDate(ag.dueDate) || BLANK;
    var s = 'اتفقت أنا القائم بالأعمال/ ' + (ap.biz || BLANK) + ' الموقّع أدناه، والعميل/ ' + (ap.client || BLANK) + ' الموقّع أدناه، '
      + 'على أن كامل مصنعية وقيمة الأعمال موضوع هذه الفاتورة مبلغ وقدره ' + ap.total + ' (' + ap.totalW + ')';
    if (ap.state === 'open') s += '، ويلتزم العميل بسداد المبلغ المستحق عليه كاملًا في موعد أقصاه ' + due + '.';
    else if (ap.state === 'full') s += '، وقد تم سداد كامل المبلغ بتاريخ ' + when + '، ولا يوجد أي مبلغ متبقٍ على العميل.';
    else if (ap.state === 'none') s += '، ولم يتم سداد أي مبلغ حتى تاريخ ' + when + '، ويلتزم العميل بسداد كامل المبلغ في موعد أقصاه ' + due + '.';
    else s += '، وتم سداد مبلغ ' + ap.paid + ' (' + ap.paidW + ') بتاريخ ' + when + '، ويلتزم العميل بسداد باقي المبلغ وقدره '
      + ap.rem + ' (' + ap.remW + ') كاملًا في موعد أقصاه ' + due + '.';
    return s + ' ويُعد هذا الاتفاق بعد توقيع الطرفين عليه ملزمًا لهما، ويحفظ لكل طرف حقوقه قِبَل الطرف الآخر.';
  }

  // حفظ الضمان المكتوب في كل فاتورة
  document.addEventListener('input', function (e) {
    var el = e.target && e.target.closest && e.target.closest('[data-az-warranty]');
    if (!el) return;
    var txt = el.innerText.replace(/\s+$/, '');
    el.parentNode.parentNode.classList.toggle('empty', !txt);
    saveExtra(el.getAttribute('data-az-warranty'), { warranty: txt });
  });

  // بند الاتفاق: التفعيل والتواريخ وتعديل النص — بيتحفظ لكل فاتورة زي الضمان
  function agreeParts(el) {
    var inv = el.closest('.az-inv'); if (!inv) return null;
    var ui = inv.querySelector('[data-az-agree-ui]'); if (!ui) return null;
    var ap; try { ap = JSON.parse(ui.getAttribute('data-az-agree-p')); } catch (e) { return null; }
    return { inv: inv, ui: ui, ap: ap, key: ui.getAttribute('data-az-agree-ui'), sec: inv.querySelector('.az-agree'), txt: inv.querySelector('[data-az-agree]') };
  }
  function agreeState(p) { var ag = extraFor(p.key).agree || {}; var o = {}; for (var k in ag) o[k] = ag[k]; return o; }
  function agreeSave(p, ag) { saveExtra(p.key, { agree: ag }); }
  // الاسم اللي مكتوب في رأس الفاتورة وسطر العميل دلوقتي (حتى لو اتكتب بإيدك في المعاينة)
  function liveNames(p) {
    var bn = p.inv.querySelector('.az-biz-name'), cn2 = p.inv.querySelector('.az-client .az-c b');
    var b = bn ? bn.innerText.trim() : '', c = cn2 ? cn2.innerText.trim() : '';
    if (b === 'اسم الصنايعي' || (bn && b === bn.getAttribute('data-az-title'))) b = '';
    if (/^[-—–]*$/.test(c)) c = '';
    if (b !== p.ap.biz || c !== p.ap.client) {
      p.ap.biz = b; p.ap.client = c;
      p.ui.setAttribute('data-az-agree-p', JSON.stringify(p.ap));
      var nb = p.inv.querySelector('[data-az-agree-n="biz"]'), nc = p.inv.querySelector('[data-az-agree-n="client"]');
      if (nb) nb.textContent = b; if (nc) nc.textContent = c;
    }
  }
  function agreeRefresh(p, ag) {
    liveNames(p);
    var base = agreeText(p.ap, ag);
    if (!ag.custom) p.txt.textContent = base;
    var st = p.ui.querySelector('.az-agree-stale');
    if (st) st.hidden = !(ag.custom && ag.base && ag.base !== base);
  }
  function agreeApplyOn(p, on) {
    var ag = agreeState(p); ag.on = on;
    var cb = p.ui.querySelector('[data-az-agree-on]'); if (cb) cb.checked = on;
    p.ui.classList.toggle('on', on); p.sec.classList.toggle('off', !on); p.inv.classList.toggle('az-agree-on', on);
    agreeSave(p, ag); agreeRefresh(p, ag);
  }
  // تنبيه قبل التفعيل: النص نموذج مساعد مش استشارة قانونية
  var warnFor = null;
  function agreeWarnClose(ok) {
    var w = document.querySelector('.az-agree-warn'); if (w) w.remove();
    var p = warnFor; warnFor = null;
    if (ok && p && p.inv.isConnected) agreeApplyOn(p, true);
  }
  function agreeWarn(p) {
    agreeWarnClose(false); warnFor = p;
    var w = document.createElement('div');
    w.className = 'az-agree-warn az-noprint'; w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'azAgreeWarnT'); w.dir = 'rtl';
    w.innerHTML = '<div class="az-aw-box"><div class="az-aw-t" id="azAgreeWarnT">⚠️ ملحوظة مهمة</div>'
      + '<p>النص ده نموذج جاهز بيساعد يثبّت الاتفاق، مش استشارة قانونية. لو مبلغ كبير أو اتفاق حساس، الأفضل تراجع الصيغة مع محامي، وتقدر تعدّلها براحتك في كل فاتورة.</p>'
      + '<div class="az-aw-btns"><button type="button" data-az-aw="ok">فهمت، فعّل البند</button><button type="button" data-az-aw="no">إلغاء</button></div></div>';
    document.body.appendChild(w);
    var b = w.querySelector('[data-az-aw="ok"]'); if (b) b.focus();
  }
  function onWarn(e) {
    var w = e.target && e.target.closest && e.target.closest('.az-agree-warn'); if (!w) return;
    e.stopPropagation(); // ما يوصلش لمستمعات القسم (قفل الشاشة عند الضغط برا)
    if (e.type !== 'click') return;
    var a = e.target.closest('[data-az-aw]');
    if (a) agreeWarnClose(a.getAttribute('data-az-aw') === 'ok');
    else if (e.target === w) agreeWarnClose(false);
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.querySelector('.az-agree-warn')) { e.stopPropagation(); e.preventDefault(); agreeWarnClose(false); }
  }, true);
  function onAgree(e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('.az-agree-warn')) return onWarn(e);
    var inUi = t.closest('[data-az-agree-ui]'), inTxt = t.closest('[data-az-agree]');
    if (!inUi && !inTxt) {
      // تعديل اسم الصنايعي أو العميل في رأس الفاتورة → يتحدّث في البند والتوقيعات
      if (e.type === 'input' && t.closest('.az-biz-name, .az-client .az-c')) {
        var q = agreeParts(t); if (q) agreeRefresh(q, agreeState(q));
      }
      return;
    }
    var p = agreeParts(t); if (!p) return;
    var ag = agreeState(p);
    if (e.type === 'click') {
      if (!inUi) return;
      e.stopPropagation();
      if (!t.closest('[data-az-agree-reset]')) return;
      e.preventDefault();
      ag.custom = false; delete ag.text; delete ag.base;
      agreeSave(p, ag); agreeRefresh(p, ag);
    } else if (inTxt && e.type === 'input') {
      ag.custom = true; ag.text = p.txt.innerText.replace(/\s+$/, ''); ag.base = agreeText(p.ap, ag);
      agreeSave(p, ag);
    } else if (t.hasAttribute('data-az-agree-on')) {
      if (e.type === 'change') {
        if (t.checked) { t.checked = false; agreeWarn(p); } // يتفعّل بعد ما يقرا التنبيه ويوافق
        else agreeApplyOn(p, false);
      }
    } else if (t.hasAttribute('data-az-agree-f')) {
      ag[t.getAttribute('data-az-agree-f')] = t.value || '';
      agreeSave(p, ag); agreeRefresh(p, ag);
    } else return;
    e.stopPropagation(); // ما يوصلش لمستمعات القسم (حفظ تلقائي/إعادة رسم)
  }
  ['input', 'change', 'click'].forEach(function (ev) { document.addEventListener(ev, onAgree, true); });

  // نوتة العمال واليوميات (مشتركة بين كل الأقسام)
  if (!window.ArzoqiCrew && !document.querySelector('script[data-az-crew]')) {
    var cs = document.createElement('script');
    cs.src = BASE + 'crew.js'; cs.setAttribute('data-az-crew', '1');
    (document.head || document.documentElement).appendChild(cs);
  }
  // تحميل التصميم مرة واحدة
  if (!document.querySelector('link[data-az-invoice]')) {
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = BASE + 'invoice.css'; l.setAttribute('data-az-invoice', '1');
    (document.head || document.documentElement).appendChild(l);
  }

  /**
   * تجميع أسطر صندوق الحساب من مجاميع الأنواع بتاعة القسم:
   * أنواع المصنعية كل واحد في سطر، والخامات كلها في سطر واحد "على العميل"، وأجور العمال في سطر "على العميل".
   * groups: { materials: [kinds], workers: [kinds] }
   */
  function kindLines(byKind, labels, order, groups, opts) {
    opts = opts || {};
    var mat = 0, wrk = 0, out = [];
    (order || Object.keys(byKind)).forEach(function (k) {
      var v = Number(byKind[k]) || 0;
      if (!v) return;
      if (groups.materials && groups.materials.indexOf(k) >= 0) { mat += v; return; }
      if (groups.workers && groups.workers.indexOf(k) >= 0) { wrk += v; return; }
      out.push([esc(labels[k] || k), v]);
    });
    if (mat) out.push([esc(opts.materialsLabel || 'الخامات (على العميل)'), mat, '+']);
    if (wrk) out.push([esc(opts.workersLabel || 'أجور العمال (على العميل)'), wrk, '+']);
    return out;
  }

  /**
   * للأقسام اللي بترسم الفاتورة جوه #printSheet مباشرة: بناخد جداول البنود اللي القسم رسمها
   * (عناوين الأقسام + الجداول + شرائح الأسعار + الملاحظات) زي ما هي، ونعيد رسم الصفحة بالشكل الموحد.
   */
  function harvest(root) {
    var body = '', chips = [], notes = '';
    Array.prototype.forEach.call(root.querySelectorAll('.inv-sec, table.p-table'), function (el) {
      if (el.closest('.inv-totals')) return;
      body += el.outerHTML;
    });
    Array.prototype.forEach.call(root.querySelectorAll('.inv-pricing > *'), function (el) { chips.push(el.outerHTML); });
    Array.prototype.forEach.call(root.querySelectorAll('.inv-notes'), function (el) { notes += el.outerHTML; });
    return { bodyHTML: body, chips: chips, notesHTML: notes };
  }
  function wrapSheet(sheet, m) {
    if (!sheet) return;
    var h = harvest(sheet);
    var model = {};
    for (var k in h) model[k] = h[k];
    for (var k2 in m) if (m[k2] !== undefined) model[k2] = m[k2];
    sheet.innerHTML = render(model);
  }

  function fieldsFromHTML(html) {
    if (!html) return [];
    var tmp = document.createElement('div'); tmp.innerHTML = html;
    return Array.prototype.map.call(tmp.querySelectorAll('.inv-field, .d-field'), function (f) {
      var l = f.querySelector('.lbl'), v = f.querySelector('.val');
      return { label: l ? l.textContent.trim() : '', value: v ? v.textContent.trim() : '' };
    });
  }

  /**
   * باقي المستندات (إيصالات، كشوف حساب، تقارير، كشوف خامات، عقود، شهادات…) بنفس شكل أرزقي:
   * بياخد الورقة اللي القسم عملها زي ما هي، ويبدّل الهيدر بهيدر أرزقي (بياناتك واللوجو + نوع المستند ورقمه وتاريخه)،
   * وبيانات العميل بسطر العميل الموحد، والفوتر بـ «تم التصدير من خلال تطبيق أرزقي | Arzoqi» — والمحتوى نفسه
   * (الجداول والأرقام والتوقيعات) بيفضل زي ما القسم حسبه بالظبط، بس بألوان وخطوط الهوية.
   * o.titleFrom: 'h1' لو عنوان المستند في الـ h1 (الكهرباء/النقاشة/السباكة/التكييف)، غير كده من مربع المستند.
   * o.business: بيانات الصنايعي من إعدادات القسم (ليها الأولوية، و«بياناتي» هي الأساس لو فاضية).
   */
  function skin(root, o) {
    o = o || {};
    if (!root || root.querySelector('.az-inv')) return false;
    var head = root.querySelector('header.inv-head, .d-head');
    if (!head) return false;
    var p = profile(), b = o.business || {};
    var bz = bizInfo(p, b), name = bz.name, trade = bz.trade, phone = bz.phone, logo = bz.logo;
    var box = head.querySelector('.inv-doc, .d-doc');
    var tagEl = box && box.querySelector('.tag'), tag = tagEl ? tagEl.textContent.trim() : '';
    var h1 = head.querySelector('h1'), h1t = h1 ? h1.textContent.trim() : '';
    var label = o.titleFrom === 'h1' ? h1t : tag, number = o.titleFrom === 'h1' && /\d/.test(tag) ? tag : '';
    var lines = [];
    if (box) Array.prototype.forEach.call(box.querySelectorAll('.d'), function (sp) {
      var t = sp.textContent.trim();
      if (!t) return;
      if (/^رقم/.test(t) && !number) { var bb = sp.querySelector('b'); number = (bb ? bb.textContent : t.replace(/^رقم[:\s]*/, '')).trim(); return; }
      lines.push('<span class="az-doc-line" ' + CE + '>' + sp.innerHTML + '</span>');
    });
    var newHead = '<header class="az-head"><div class="az-biz">'
      + (logo ? '<div class="az-biz-logo"><img src="' + esc(logo) + '" alt=""></div>' : '')
      + '<div class="az-biz-text"><div class="az-biz-name" ' + CE + '>' + esc(name || 'اسم الصنايعي') + '</div>'
      + (trade ? '<p class="az-trade" ' + CE + '>' + esc(trade) + '</p>' : '')
      + (phone ? '<p class="az-phone">' + ICON.phone + '<b dir="ltr" ' + CE + '>' + esc(phone) + '</b></p>' : '')
      + (bz.address ? '<p class="az-trade" ' + CE + '>' + esc(bz.address) + '</p>' : '')
      + '</div></div><div class="az-doc"><h1 class="az-doc-type"><span ' + CE + '>' + esc(label || 'مستند') + '</span></h1>'
      + (number ? '<span class="az-doc-line">رقم: <b dir="ltr" ' + CE + '>' + esc(number) + '</b></span>' : '')
      + lines.join('') + '</div></header><div class="az-stripe"><i></i><i></i><i></i></div>';
    // العميل في سطر واحد، وباقي الخانات (المشروع، الجهاز…) شارات صغيرة
    var cl = root.querySelector('.inv-client, .d-client'), client = '', chips = '';
    if (cl) {
      var f = fieldsFromHTML(cl.outerHTML), c = {}, rest = [];
      f.forEach(function (x) {
        if (!x.value || /^[-—–]+$/.test(x.value)) return;
        if (!c.name && /^العميل/.test(x.label)) c.name = x.value;
        else if (!c.phone && /هاتف|الهاتف|تليفون/.test(x.label)) c.phone = x.value;
        else if (!c.address && /عنوان/.test(x.label)) c.address = x.value;
        else rest.push(x);
      });
      if (c.name || c.phone || c.address) {
        var parts = [];
        if (c.name) parts.push('<span class="az-c">' + ICON.user + '<em>العميل:</em> <b ' + CE + '>' + esc(c.name) + '</b></span>');
        if (c.phone) parts.push('<span class="az-c">' + ICON.phone + '<b dir="ltr" ' + CE + '>' + esc(c.phone) + '</b></span>');
        if (c.address) parts.push('<span class="az-c az-c-addr">' + ICON.pin + '<span ' + CE + '>' + esc(c.address) + '</span></span>');
        client = '<section class="az-client"><div class="az-client-row">' + parts.join('<span class="az-dot">•</span>') + '</div></section>';
      }
      if (rest.length) chips = '<div class="az-chips inv-pricing">' + rest.map(function (x) { return '<span class="inv-chip navy" ' + CE + '>' + esc(x.label) + ': <b>' + esc(x.value) + '</b></span>'; }).join('') + '</div>';
    }
    // الورقة ممكن تكون جوه غلاف: بنشتغل على العنصر اللي فيه الهيدر
    var host = head.parentNode;
    [head, cl].concat(Array.prototype.slice.call(host.querySelectorAll('.inv-stripe, .d-stripe, footer.inv-foot, .d-foot')))
      .forEach(function (el) { if (el && el.parentNode) el.parentNode.removeChild(el); });
    var body = Array.prototype.map.call(host.children, function (el) { return el.outerHTML; }).join('');
    root = host;
    var foot = '<footer class="az-foot"><span>تم التصدير من خلال تطبيق</span><span class="az-foot-brand"><b>أرزقي</b><i aria-hidden="true"></i>'
      + '<img src="' + BASE + 'arzoqi-wordmark-light.png" alt="Arzoqi"></span></footer>';
    root.innerHTML = '<div class="az-inv az-skin">' + newHead + client + chips + '<div class="az-body">' + body + '</div>' + foot + '</div>';
    return true;
  }

  function skinHTML(html, o) {
    if (!html || html.indexOf('az-inv') >= 0) return html;
    var tmp = document.createElement('div'); tmp.innerHTML = html;
    return skin(tmp, o) ? tmp.innerHTML : html;
  }

  window.ArzaqiInvoice = { bizInfo: bizInfo, skinHTML: skinHTML, render: render, profile: profile, esc: esc, kindLines: kindLines, harvest: harvest, wrapSheet: wrapSheet, fieldsFromHTML: fieldsFromHTML, skin: skin, tafqeet: tafqeet, arDate: arDate, currencies: CUR };
})();

/* ======================================================================
   أرزقي | Arzoqi — زرار «حفظ PDF» جنب زرار «طباعة» في كل المستندات.
   الزرار بينده نفس دالة الطباعة بتاعة القسم بالظبط (فالمستند هو هو)، بس قبلها بيقول لتطبيق أندرويد
   إن الطباعة دي تتحفظ PDF مباشرة في الموبايل (التنزيلات ← Arzoqi) مع «مشاركة» لواتساب وماسنجر وغيرهم.
   في المتصفح: بتفتح نافذة الطباعة واختار منها «حفظ كـ PDF».
   ====================================================================== */
(function () {
  if (window.ArzoqiPdf) return;
  var ICON = '<svg class="ic az-pdf-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11v6"/><path d="m9 14 3 3 3-3"/></svg>';

  function native() {
    var n = window.HisabatiNative;
    return n && typeof n.armPdf === 'function' ? n : null;
  }
  /** الطباعة الجاية تتحفظ PDF (جوه التطبيق). بيرجّع false في المتصفح. */
  function arm() {
    var n = native();
    if (n) { try { n.armPdf(); return true; } catch (e) {} }
    hint('اختار «حفظ كـ PDF» من نافذة الطباعة');
    return false;
  }
  function hint(msg) {
    var t = document.getElementById('azPdfHint');
    if (!t) { t = document.createElement('div'); t.id = 'azPdfHint'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(hint._t); hint._t = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }
  /** «حفظ PDF» = نفس زرار الطباعة اللي جنبه بالظبط */
  function save(printBtn) {
    if (!printBtn) return;
    arm();
    printBtn.click();
  }
  function button(cls, extra) {
    return '<button type="button" class="' + (cls || 'tb-print') + ' tb-pdf" data-az-pdf' + (extra || '') + '>' + ICON + ' حفظ PDF</button>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-az-pdf]') : null;
    if (!b || b.hasAttribute('data-az-pdf-own')) return;
    e.preventDefault(); e.stopPropagation();
    var sel = b.getAttribute('data-az-pdf');
    var p = sel ? document.querySelector(sel) : null;
    if (!p && b.parentNode) p = b.parentNode.querySelector('.tb-print:not([data-az-pdf])');
    save(p);
  }, true);

  if (!document.getElementById('azPdfStyle')) {
    var st = document.createElement('style'); st.id = 'azPdfStyle';
    st.textContent = '.tb-print.tb-pdf,.btn.tb-pdf{background:linear-gradient(135deg,#14b8a6,#0f766e)!important;color:#fff!important}'
      + '.tb-pdf .az-pdf-ic{width:18px;height:18px;flex-shrink:0}'
      + '#azPdfHint{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translate(-50%,12px);z-index:2147483000;'
      + 'background:#0f2b29;color:#fff;font:700 14px/1.5 Cairo,system-ui,sans-serif;padding:10px 16px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.25);'
      + 'opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;max-width:calc(100vw - 32px);text-align:center}'
      + '#azPdfHint.on{opacity:1;transform:translate(-50%,0)}'
      // الشاشات الضيقة: «طباعة» و«حفظ PDF» يفضلوا في أول سطر، وباقي أدوات المعاينة تنزل سطر تاني بدل ما تخرج برّه الشاشة
      + '@media (max-width:560px){.preview-toolbar .toolbar-row{flex-wrap:wrap;row-gap:6px}.preview-toolbar .toolbar-row .pv-docs{order:9;flex:1 1 100%;min-width:0}.preview-toolbar .toolbar-row>.tb-btn:not(.close){order:10}}'
      + '@media print{.tb-pdf,#azPdfHint{display:none!important}}';
    (document.head || document.documentElement).appendChild(st);
  }

  window.ArzoqiPdf = { arm: arm, save: save, button: button, icon: ICON, inApp: function () { return !!native(); } };
})();


/* ======================================================================
   أرزقي | Arzoqi — «أسعاري»: الأسعار الافتراضية اللي الصنايعي حددها من الإعدادات (arzaqi_prices_v1).
   القسم بيبدأ بيها أي فاتورة أو بند جديد، والسعر بيفضل يتعدّل عادي من جوه الفاتورة.
   وكمان: فتح شاشة أسعار القسم مباشرة لما المستخدم يدوس «أسعاري» من الإعدادات (arzaqi_goto في sessionStorage).
   ====================================================================== */
(function () {
  if (window.ArzoqiPrices) return;
  var KEY = 'arzaqi_prices_v1';
  function all() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  /** السعر الافتراضي (رقم أكبر من صفر) أو null لو مش متحدد */
  function get(trade, key) {
    var t = all()[trade] || {}, v = t[key];
    if (v == null || v === '') return null;
    v = Number(v);
    return isFinite(v) && v > 0 ? v : null;
  }
  /** نفس get بس بيرجّع fallback لو مفيش سعر متحدد */
  function val(trade, key, fallback) { var v = get(trade, key); return v == null ? fallback : v; }
  window.ArzoqiPrices = { KEY: KEY, all: all, get: get, val: val };

  // ---------- «أسعاري» من الإعدادات: افتح شاشة أسعار القسم ده على طول ----------
  var OPENERS = {
    Plumbing: function () { window.openPage('pricelists'); },
    HVAC: function () { window.openPage('pricelists'); },
    Painting: function () { window.openPriceLists(); },
    Flooring: function () { window.Mods.openFloorTypes(); },
    LowCurrent: function () { window.LowApp.openTool('labor'); },
    Aluminium: function () { window.AluApp.openTool('labor'); },
    Marble: function () { window.MarbleApp.openTool('labor'); },
    Automotive: function () { window.AutoApp.openTool('settings'); }
  };
  var m = location.pathname.match(/\/Trade-Modules\/([^/]+)\//);
  var dir = m && m[1];
  var go = null;
  try { go = JSON.parse(sessionStorage.getItem('arzaqi_goto') || 'null'); } catch (e) {}
  if (!dir || !go || go.dir !== dir || !OPENERS[dir] || Date.now() - (go.at || 0) > 60000) return;
  try { sessionStorage.removeItem('arzaqi_goto'); } catch (e) {}
  // الشرح ما يظهرش فوق شاشة الأسعار المرة دي
  var prevOff = null;
  try { prevOff = localStorage.getItem('arzaqi_guide_off'); localStorage.setItem('arzaqi_guide_off', '1'); } catch (e) {}
  function restoreGuide() { try { if (prevOff == null) localStorage.removeItem('arzaqi_guide_off'); else localStorage.setItem('arzaqi_guide_off', prevOff); } catch (e) {} }
  function run() {
    setTimeout(function () {
      try { OPENERS[dir](); } catch (e) {}
      setTimeout(restoreGuide, 1500);
    }, 450);
  }
  if (document.readyState === 'complete') run(); else window.addEventListener('load', run);
})();
