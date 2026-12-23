/*
 * أرزقي | Arzoqi — البناء وأعمال المباني: مسميات القسم وطريقة حسابه بس.
 * الشاشات والفواتير والنوتة وكشف الخامات من المحرك الموحّد (Shared-Assets/section/section.js) — نفس قسم الكهرباء.
 */
(function () {
  // مقاس الطوبة بالسنتيمتر (طول × عرض × ارتفاع) لتقدير العدد — بمونة 1 سم
  const BRICKS = { red: [25, 12, 6.5], cement: [25, 12, 6], block20: [40, 20, 20], block10: [40, 10, 20], white20: [60, 20, 20], white10: [60, 10, 20] };
  // العدد التقريبي: نص طوبة بالوش (الطول × الارتفاع)، وحائط الطوبة الكاملة بالحجم
  function bricksFor(v, area) {
    const b = BRICKS[v.brick] || BRICKS.red, j = 1;
    if (v.kind === 'full') return Math.ceil(area * (v.thick || 0) / 100 / (((b[0] + j) * (b[1] + j) * (b[2] + j)) / 1e6));
    return Math.ceil(area / (((b[0] + j) * (b[2] + j)) / 1e4));
  }
  const isWall = v => ['half', 'full', 'thousand'].includes(v.kind);
  window.AZ_TRADE = {
    id: 'masonry', dir: 'Masonry', tag: 'البناء', keys: 'hmas_u1_', wa: '🧱',
    docTitle: 'كشف حساب ومستخلص أعمال مباني', copyright: 'حاسبة وفواتير البناء وأعمال المباني', signLabel: 'توقيع البنّا',
    icons: {
      bricks: '<path d="M3 5h18v14H3zM3 9.7h18M3 14.4h18M9 5v4.7M15 5v4.7M6 9.7v4.7M12 9.7v4.7M18 9.7v4.7M9 14.4V19M15 14.4V19"/>',
      lintel: '<path d="M2 6h20v4H2zM5 10v11M19 10v11M5 21H3M21 21h-2"/>'
    },
    mode: {
      name: 'نظام الحوائط بالمتر', seg: 'بالمتر', badge: 'متر', icon: 'bricks',
      tile: 'فاتورة مباني', tileSub: 'حوائط + أعتاب ويوميات',
      optSub: 'كل حائط بمقاسه: نص طوبة بالمتر المسطح، أو طوبة بالمتر المكعب، أو بالألف طوبة + الأعتاب واليوميات (الحساب المعتاد)',
      hint: 'حساب الحوائط بالمتر المسطح أو المكعب أو بالألف طوبة بعد خصم الفتحات + الأعتاب واليوميات (النظام المعتاد).'
    },
    items: { ex: 'بناء حائط', ex2: 'تكسير حائط', note: 'حائط نص طوبة بالطوب الأحمر', extraPh: 'البند (مشال..)' },
    place: {
      one: 'حائط', the: 'الحائط', many: 'الحوائط', head: 'الحوائط والقواطيع', all: 'إجمالي الحوائط', title: 'الحوائط والأعتاب', col: 'الحائط / المكان', icon: 'bricks',
      forms: ['حائط واحد', 'حائطين', 'حوائط', 'حائط'],
      presets: ['حوائط خارجية', 'حوائط داخلية', 'قاطوع حمام', 'قاطوع مطبخ', 'السور', 'دروة السطح', 'بير السلم', 'غرفة السطح', 'المنور'],
      noteLabel: 'ملاحظة', notePh: 'مثال: طوب أحمر مفرغ — الدور التاني'
    },
    measure: null,
    onPreset: n => ({ kind: /خارجية|السور/.test(n) ? 'full' : 'half' }),
    fields: [
      { k: 'kind', label: 'طريقة الحساب', type: 'chips', opts: [['half', 'نص طوبة (م²)'], ['full', 'طوبة كاملة (م³)'], ['thousand', 'بالألف طوبة'], ['plaster', 'بياض (م²)'], ['demo', 'تكسير (م²)']], sticky: true, hint: (v, H) => H.hintPrice(H.trade.key[v.kind], 'السعر') },
      { k: 'len', label: 'الطول (متر)', step: 0.5 },
      { k: 'hgt', label: 'الارتفاع (متر)', step: 0.1, sticky: true },
      { k: 'thick', label: 'سُمك الحائط (سم)', def: 25, sticky: true, step: 1, when: v => v.kind === 'full' },
      { k: 'count', label: 'عدد الحوائط زيه', def: 1 },
      { k: 'brick', label: 'نوع الطوب (لتقدير العدد)', type: 'chips', opts: [['red', 'أحمر 25×12×6.5'], ['cement', 'أسمنتي 25×12×6'], ['block20', 'بلوك 20 سم'], ['block10', 'بلوك 10 سم'], ['white20', 'أبيض 20 سم'], ['white10', 'أبيض 10 سم']], sticky: true, when: isWall, hint: (v, H, c) => (c.bricks ? `≈ ${c.bricks.toLocaleString('en-US')} طوبة (زوّد 5% هالك)` : '') },
      { k: 'doors', label: 'أبواب (تتخصم)', hint: (v, H) => `بيتخصم ${H.price('cutDoor')} م² للباب` },
      { k: 'wins', label: 'شبابيك (تتخصم)', hint: (v, H) => `بيتخصم ${H.price('cutWin')} م² للشباك` }
    ],
    key: { half: 'walls_sqm', full: 'walls_m3', thousand: 'walls_1000', plaster: 'plaster_sqm', demo: 'demo_sqm' },
    cols: [['q', 'الكمية'], ['q', 'سعر الوحدة', 'price']],
    calc: (v, H) => {
      const s = H.space({ shape: 'wall', len: v.len, hgt: v.hgt, doors: 0, wins: 0 }), n = v.count || 0;
      const gross = H.r2(s.gross * n), cut = Math.min(gross, H.r2((v.doors || 0) * H.price('cutDoor') + (v.wins || 0) * H.price('cutWin'))), area = H.r2(gross - cut);
      const names = { half: 'مباني نص طوبة', full: 'مباني طوبة كاملة', thousand: 'مباني بالألف طوبة', plaster: 'بياض', demo: 'تكسير' };
      const bricks = isWall(v) && area ? bricksFor(v, area) : 0;
      const q = v.kind === 'full' ? H.r2(area * (v.thick || 0) / 100) : v.kind === 'thousand' ? H.r2(bricks / 1000) : area;
      return {
        dims: [s.dims + (s.dims && n > 1 ? ` × ${n}` : ''), v.kind === 'full' && v.thick ? `سُمك ${v.thick} سم` : ''].filter(Boolean).join(' · '),
        note: cut ? `بعد خصم ${cut} م² فتحات` : '', tip: bricks ? `≈ ${bricks.toLocaleString('en-US')} طوبة` : '', bricks,
        lines: [H.line(H.trade.key[v.kind], names[v.kind], v.kind === 'full' ? 'م³' : v.kind === 'thousand' ? 'ألف طوبة' : 'م²', q, { col: 'q' })]
      };
    },
    board: {
      title: 'الأعتاب واليوميات', icon: 'lintel',
      fields: [
        { k: 'lintels', label: 'أعتاب', one: 'العتب', unit: 'عتب', price: 'lintel', ask: 'سعر العتب الواحد' },
        { k: 'days', label: 'يوميات', one: 'اليومية', unit: 'يومية', price: 'daily', ask: 'سعر اليومية' }
      ]
    },
    pricing: {
      title: 'أسعار المباني',
      seg: { swap: true, remember: true, chip: true, opts: [{ v: 'work', label: 'مصنعية فقط', badge: 'مصنعية فقط' }, { v: 'full', label: 'شامل الخامات', badge: 'شامل الخامات' }] },
      fields: [
        { k: 'walls_sqm', label: 'متر نص طوبة (م²)', unit: 'م²' }, { k: 'walls_m3', label: 'متر الطوبة الكاملة (م³)', unit: 'م³' },
        { k: 'walls_1000', label: 'الألف طوبة', unit: 'ألف طوبة', from: ['walls_brick', 1000] }, { k: 'plaster_sqm', label: 'متر البياض (م²)', unit: 'م²' },
        { k: 'demo_sqm', label: 'متر التكسير (م²)', unit: 'م²', wide: true },
        { k: 'cutDoor', label: 'الباب بيتخصم كام م²؟', cfg: true, def: 2 }, { k: 'cutWin', label: 'الشباك بيتخصم كام م²؟', cfg: true, def: 1.5 }
      ],
      note: (inv) => `<strong>${inv.seg === 'full' ? 'شامل الخامات' : 'مصنعية فقط'}:</strong> نص الطوبة = الطول × الارتفاع − الفتحات، والطوبة الكاملة بالمكعب (المساحة × السُمك).<br>عدد الطوب تقديري بمونة 1 سم.`
    },
    notes: (inv, t, H) => ['مساحة الحائط = الطول × الارتفاع × العدد بعد خصم الفتحات.', t.used.walls_m3 ? 'الطوبة الكاملة بالمتر المكعب = المساحة × السُمك.' : '', t.used.walls_1000 ? 'المحاسبة بالألف طوبة حسب عدد الطوب المحسوب.' : '',
      H.price('cutDoor') || H.price('cutWin') ? `الفتحات المخصومة: الباب ${H.price('cutDoor')} م² · الشباك ${H.price('cutWin')} م².` : ''].filter(Boolean),
    works: [['بناء حائط', 'م²'], ['بناء بالألف طوبة', 'ألف طوبة'], ['قاطوع حمام', 'م²'], ['بياض', 'م²'], ['تكسير حائط', 'م²'], ['تركيب عتب'], ['فتح باب', 'مقطوعية'], ['قفل شباك', 'مقطوعية'], ['سور', 'متر'], ['صب أرضية', 'م²'], ['نقل ومشال', 'نقلة'], ['يومية بنّا', 'يوم'], ['يومية مساعد', 'يوم']],
    itemUnits: ['عدد', 'م²', 'م³', 'متر', 'ألف طوبة', 'نقلة', 'يوم', 'مقطوعية'],
    mats: [['طوب أحمر', 'ألف طوبة'], ['طوب أسمنتي', 'ألف طوبة'], ['بلوك أسمنتي', 'بلوكة'], ['طوب أبيض', 'بلوكة'], ['أسمنت', 'شيكارة'], ['رمل', 'م³'], ['جير', 'شيكارة'], ['سن', 'م³'], ['زلط', 'م³'], ['حديد تسليح', 'طن'], ['غراء طوب أبيض', 'شيكارة'], ['أعتاب جاهزة', 'متر'], ['إضافات خرسانة', 'جركن'], ['مسامير', 'كيلو']],
    matUnits: ['ألف طوبة', 'بلوكة', 'شيكارة', 'جركن', 'عود', 'عدد', 'م³', 'نقلة', 'طن', 'متر', 'كيلو', 'م²'],
    matSizes: [
      { test: /طوب أحمر|طوب أسمنتي/, label: 'المقاس', suffix: '', values: ['25×12×6.5', '25×12×6', '20×10×6'], ph: '25×12×6.5' },
      { test: /بلوك|أبيض/, label: 'المقاس', suffix: '', values: ['40×20×20', '40×10×20', '60×20×20', '60×10×20'], ph: '60×20×20' },
      { test: /حديد/, label: 'القطر', suffix: 'مم', values: ['8', '10', '12', '16', '18', '22'], ph: '12' }
    ],
    matDescs: [
      { test: /^(?!.*غراء).*(طوب|بلوك)/, values: ['مفرغ', 'مصمت', 'فرز أول'] },
      { test: /أسمنت/, values: ['عادي', 'مقاوم'] },
      { test: /رمل/, values: ['ناعم', 'خشن'] }
    ],
    matSpecPh: '25×12×6.5', matDescPh: 'مفرغ', matTxnPh: 'طوب وأسمنت ورمل',
    guide: {
      fields: 'مقاسات الحائط', fieldsText: 'نص طوبة بالمتر المسطح أو طوبة كاملة بالمكعب أو بالألف طوبة، والطول والارتفاع والفتحات — والمساحة وعدد الطوب بيتحسبوا وانت بتكتب.',
      board: 'عدد الأعتاب واليوميات، وسعر كل واحد.', items: 'بناء حائط، تركيب عتب، فتح باب…',
      demo: { prices: { walls_sqm: 80, walls_m3: 450, walls_1000: 900, plaster_sqm: 60, demo_sqm: 50 }, place: 'حوائط داخلية', v: { kind: 'half', len: 6, hgt: 3, count: 1, brick: 'red', doors: 1 }, board: { lintels: 2 }, boardPrices: { lintels: 120 } }
    },
    classic: { title: 'القسم بشكله القديم', sub: 'مكتبة الطوب وحاسبات المباني والخرسانة والحجر' }
  };
})();
