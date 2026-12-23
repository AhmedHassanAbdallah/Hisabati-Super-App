/*
 * أرزقي | Arzoqi — المحارة والواجهات: مسميات القسم وطريقة حسابه بس.
 * الشاشات والفواتير والنوتة وكشف الخامات من المحرك الموحّد (Shared-Assets/section/section.js) — نفس قسم الكهرباء.
 */
window.AZ_TRADE = {
  id: 'plastering', dir: 'Plastering', tag: 'المحارة', keys: 'hplaster_u1_', wa: '🧱',
  docTitle: 'كشف حساب ومستخلص أعمال محارة', copyright: 'حاسبة وفواتير المحارة والواجهات', signLabel: 'توقيع المبيض',
  icons: {
    trowel: '<path d="M3 4h18v5.5H3z"/><path d="M12 9.5V13M9.5 13h5v8h-5z"/>',
    scaffold: '<path d="M5 2v20M19 2v20M5 7.5h14M5 15h14M5 15l14-7.5M5 22l14-7"/>'
  },
  mode: {
    name: 'نظام المتر المسطح', seg: 'بالمتر', badge: 'متر', icon: 'trowel',
    tile: 'فاتورة بالمتر', tileSub: 'أماكن + سقالة ويوميات',
    optSub: 'كل مكان بحوائطه وسقفه وزواياه بعد خصم الفتحات + السقالة واليوميات (الحساب المعتاد)',
    hint: 'حساب الأماكن بالمتر المسطح بعد خصم الأبواب والشبابيك + السقالة واليوميات (النظام المعتاد).'
  },
  items: { ex: 'محارة واجهة', ex2: 'معالجة شروخ', note: 'محارة أسمنتية ناعمة مع البؤج والأوتار', extraPh: 'البند (شبك..)' },
  place: {
    one: 'مكان', the: 'المكان', many: 'الأماكن', head: 'الأماكن والواجهات', all: 'إجمالي الأماكن', title: 'الأماكن والسقالة', col: 'المكان', icon: 'trowel',
    forms: ['مكان واحد', 'مكانين', 'أماكن', 'مكان'],
    presets: ['الصالة', 'الريسبشن', 'غرفة النوم الرئيسية', 'غرفة الأطفال', 'المطبخ', 'الحمام', 'السلم', 'الواجهة الأمامية', 'الواجهة الخلفية', 'المنور', 'السور', 'البلكونة'],
    noteLabel: 'نوع الشغل', notePh: 'مثال: طرطشة وبؤج وأوتار ووش ناعم'
  },
  measure: { unit: 'م²', room: 'مساحة المكان', all: 'إجمالي المساحة', col: true },
  onPreset: n => (/واجهة|السور|المنور/.test(n) ? { shape: 'wall', kind: 'outer' } : { shape: 'room', kind: 'inner' }),
  fields: [
    { k: 'kind', label: 'نوع المحارة', type: 'chips', opts: [['inner', 'داخلية'], ['outer', 'واجهات'], ['gyps', 'جبسية'], ['graf', 'جرافيت / دهارة']], sticky: true, hint: (v, H) => H.hintPrice(v.kind, 'بسعر المتر') },
    { k: 'shape', label: 'المقاس', type: 'seg', opts: [['room', 'غرفة كاملة'], ['wall', 'حائط / واجهة'], ['area', 'مساحة جاهزة']], sticky: true },
    { k: 'len', label: 'الطول (متر)', step: 0.5, when: v => v.shape !== 'area' },
    { k: 'wid', label: 'العرض (متر)', step: 0.5, when: v => v.shape === 'room' },
    { k: 'hgt', label: 'الارتفاع (متر)', step: 0.1, sticky: true, when: v => v.shape !== 'area' },
    { k: 'area', label: 'مساحة الحوائط (م²)', when: v => v.shape === 'area' },
    { k: 'lm', label: 'زوايا وأسفال (متر)', hint: (v, H) => H.hintPrice('lm', 'بسعر المتر') },
    { k: 'ceil', label: 'السقف', type: 'seg', opts: [['no', 'من غير سقف'], ['yes', 'مع السقف']], def: 'yes', sticky: true, when: v => v.shape !== 'wall', hint: (v, H) => (v.ceil === 'yes' ? H.hintPrice('ceil', 'بسعر المتر') : '') },
    { k: 'carea', label: 'مساحة السقف (م²)', when: v => v.shape === 'area' && v.ceil === 'yes' },
    { k: 'doors', label: 'أبواب (تتخصم)', hint: (v, H) => `بيتخصم ${H.price('cutDoor')} م² للباب` },
    { k: 'wins', label: 'شبابيك (تتخصم)', hint: (v, H) => `بيتخصم ${H.price('cutWin')} م² للشباك` }
  ],
  cols: [['wall', 'حوائط'], ['ceil', 'سقف'], ['lm', 'زوايا وأسفال']],
  calc: (v, H) => {
    const s = H.space(v), names = { inner: 'محارة داخلية', outer: 'محارة واجهات', gyps: 'محارة جبسية', graf: 'جرافيت / دهارة' };
    return {
      dims: s.dims, note: s.cut ? `بعد خصم ${s.cut} م² فتحات` : '',
      lines: [
        H.line(v.kind, names[v.kind], 'م²', s.walls, { col: 'wall' }),
        v.ceil === 'yes' && H.line('ceil', 'محارة سقف', 'م²', s.ceil, { col: 'ceil' }),
        H.line('lm', 'زوايا وأسفال', 'م', v.lm, { col: 'lm', m: false })
      ]
    };
  },
  board: {
    title: 'السقالة واليوميات', icon: 'scaffold',
    fields: [
      { k: 'scaff', label: 'سقالة (يوم)', name: 'سقالة', one: 'اليوم', unit: 'يوم', price: 'scaffold', ask: 'سعر يوم السقالة' },
      { k: 'days', label: 'يوميات', one: 'اليومية', unit: 'يومية', price: 'day', ask: 'سعر اليومية' }
    ]
  },
  pricing: {
    title: 'أسعار المحارة',
    seg: { swap: true, remember: true, chip: true, opts: [{ v: 'work', label: 'مصنعية فقط', badge: 'مصنعية فقط' }, { v: 'full', label: 'شامل الخامات', badge: 'شامل الخامات' }] },
    fields: [
      { k: 'inner', label: 'متر المحارة الداخلية', unit: 'م²', from: ['int_cement', 1] }, { k: 'outer', label: 'متر محارة الواجهات', unit: 'م²', from: ['ext_facade', 1] },
      { k: 'gyps', label: 'متر المحارة الجبسية', unit: 'م²', from: ['int_gypsum', 1] }, { k: 'graf', label: 'متر الجرافيت / الدهارة', unit: 'م²', from: ['gr_coarse', 1] },
      { k: 'ceil', label: 'متر السقف', unit: 'م²' }, { k: 'lm', label: 'متر الزوايا والأسفال', unit: 'م.ط' },
      { k: 'cutDoor', label: 'الباب بيتخصم كام م²؟', cfg: true, def: 2 }, { k: 'cutWin', label: 'الشباك بيتخصم كام م²؟', cfg: true, def: 1.5 }
    ],
    note: (inv) => `<strong>${inv.seg === 'full' ? 'شامل الخامات' : 'مصنعية فقط'}:</strong> الحوائط = محيط المكان × الارتفاع − الفتحات، والزوايا والأسفال بالمتر الطولي.<br>لو مش بتخصم الفتحات اكتب صفر في الخصم.`
  },
  notes: (inv, t, H) => ['مساحة الحوائط = (الطول + العرض) × 2 × الارتفاع، ومساحة السقف = الطول × العرض.',
    H.price('cutDoor') || H.price('cutWin') ? `الأبواب والشبابيك مخصومة: الباب ${H.price('cutDoor')} م² · الشباك ${H.price('cutWin')} م².` : 'الأبواب والشبابيك مش مخصومة من المساحة.',
    t.used.lm ? 'الزوايا والأسفال بالمتر الطولي.' : ''].filter(Boolean),
  works: [['محارة داخلية', 'م²'], ['محارة واجهات', 'م²'], ['محارة جبسية', 'م²'], ['جرافيت', 'م²'], ['دهارة', 'م²'], ['بؤج وأوتار', 'م²'], ['طرطشة', 'م²'], ['تركيب شبك', 'متر'], ['زوايا وأسفال', 'متر'], ['كرانيش واجهات', 'متر'], ['معالجة شروخ', 'متر'], ['عزل واجهات', 'م²'], ['يومية مبيض', 'يوم']],
  itemUnits: ['عدد', 'م²', 'متر', 'يوم', 'مقطوعية'],
  mats: [['أسمنت', 'شيكارة'], ['رمل', 'نقلة'], ['جبس محارة', 'شيكارة'], ['محارة جاهزة', 'شيكارة'], ['أسمنت أبيض', 'شيكارة'], ['جرافيت', 'شيكارة'], ['دهارة', 'شيكارة'], ['شبك فايبر', 'لفة'], ['شبك معدن', 'لفة'], ['زوايا حديد', 'عود'], ['إضافات / أديبوند', 'جركن'], ['مادة عازلة', 'بستلة'], ['مسامير', 'كيلو']],
  matUnits: ['شيكارة', 'لفة', 'عود', 'جركن', 'بستلة', 'كيس', 'عدد', 'م³', 'نقلة', 'كيلو', 'طن', 'م²', 'متر'],
  matSizes: [{ test: /أسمنت/, label: 'الرتبة', suffix: '', values: ['32.5', '42.5', '52.5'] }],
  matDescs: [
    { test: /أسمنت/, values: ['عادي', 'مقاوم'] },
    { test: /رمل|جرافيت|دهارة/, values: ['ناعم', 'خشن'] }
  ],
  matSpecPh: '42.5', matDescPh: 'ناعم', matTxnPh: 'أسمنت ورمل وشبك',
  guide: {
    fields: 'مقاسات المكان', fieldsText: 'نوع المحارة، والطول والعرض والارتفاع، وعدد الأبواب والشبابيك اللي بتتخصم — والمساحة والإجمالي بيتحسبوا وانت بتكتب.',
    board: 'أيام السقالة واليوميات، وسعر كل واحد.', items: 'محارة حائط، ترميم، زوايا…',
    demo: { prices: { inner: 70, outer: 110, gyps: 90, graf: 130, ceil: 75, lm: 20 }, place: 'الصالة', v: { kind: 'inner', shape: 'room', len: 5, wid: 4, hgt: 3, ceil: 'yes', doors: 1 }, board: { days: 2 }, boardPrices: { days: 400 } }
  },
  classic: { title: 'القسم بشكله القديم', sub: 'حاسبات الخامات والواجهات والجرافيت والمعاينات والعمال' }
};
