/*
 * حسابات الأقسام الموحّدة (app.html): كل قسم بفاتورة أرقامها محسوبة بالإيد، والمقارنة بـ computeInvoice() بتاعة المحرك نفسه.
 * الشكل واحد في الـ 13 قسم، والمختلف طريقة الحساب بس — وده اللي بيتأكد منه الاختبار ده.
 * usage: node tests/sections-calc.e2e.js http://127.0.0.1:8790/ [Section ...]
 */
const { chromium } = require('playwright');
const { UNIFIED, pool } = require('./_sections.js');
const BASE = (process.argv[2] || 'http://127.0.0.1:8790/').replace(/\/?$/, '/');
const ONLY = process.argv.slice(3);

// rooms: [القيم المكتوبة في الشاشة, الإجمالي المتوقع للمكان, الإضافات] — board: [العدد] — total/measure للفاتورة كلها
const CASES = {
  Plumbing: [{
    prices: { point: 100, fixture: 150, pipeM: 30, drainM: 40 },
    // 4+3 نقاط × 100 = 700، أطقم 2×150 = 300، 10م × 30 = 300، 5م × 40 = 200 → 1500 + إضافي 2×25 = 1550
    rooms: [[{ feed: 4, drain: 3, fix: 2, pipe: 10, waste: 5 }, 1550, [{ name: 'تخريم', qty: 2, price: 25 }]]],
    board: { mains: 1, risers: 2 }, boardTotal: 600, total: 2150, measure: 13         // (1×2 + 2×2) نقطة × 100
  }, {
    name: 'النظام القديم (متوسط السعرين)', seg: 'old', prices: { oldPoint: 80, point: 120, fixture: 150 },
    rooms: [[{ feed: 4, drain: 3, fix: 1 }, 850]], board: { mains: 1 }, boardTotal: 200, total: 1050, measure: 9   // 7×100 + 150، والخط 2×100
  }, {
    name: 'الخط بـ 3 نقاط والصاعد بنقطة ونص', prices: { point: 100 }, boardPts: { mains: 3, risers: 1.5 },
    rooms: [], board: { mains: 2, risers: 2 }, boardTotal: 900, total: 900, measure: 9
  }],
  HVAC: [{
    prices: { split: 600, ducted: 1500, copperM: 350.5, drainM: 60, service: 250, gas: 900, bracket: 120, move: 500 },
    // 1200 + 1500 + 7.5×350.5=2628.75 + 240 + 250 + 1350
    rooms: [[{ split: 2, ducted: 1, copper: 7.5, drain: 4, service: 1, gas: 1.5 }, 7168.75]],
    board: { brackets: 3, moves: 1 }, boardTotal: 860, total: 8028.75, measure: 4
  }],
  Painting: [{
    prices: { wall: 35, ceil: 30, decor: 80, lm: 15, door: 200, window: 100 },
    rooms: [
      // غرفة 5×4×3: 54 م² − باب 2 − شباكين 3 = 49×35 = 1715، سقف 20×30 = 600، وزر 18×15 = 270
      [{ shape: 'room', len: 5, wid: 4, hgt: 3, doors: 1, wins: 2, ceil: 'plain', lm: 18 }, 2585],
      // حائط 6×3 بسعر خاص 50 (الحائط مالوش سقف)
      [{ shape: 'wall', len: 6, hgt: 3, own: 50, ceil: 'plain' }, 900],
      // مساحة جاهزة 40×35 + سقف ديكوري 12×80
      [{ shape: 'area', area: 40, ceil: 'decor', carea: 12 }, 2360]
    ],
    board: { doors: 3, wins: 2 }, boardTotal: 800, total: 6645, measure: 139
  }, {
    name: 'من غير خصم الأبواب', prices: { wall: 10, cutDoor: 0, cutWin: 1.5 },
    rooms: [[{ shape: 'room', len: 5, wid: 4, hgt: 3, doors: 2, wins: 2, ceil: 'no' }, 510]], total: 510, measure: 51   // 54 − 3
  }, {
    name: 'الفتحات أكبر من الحائط', prices: { wall: 10 },
    rooms: [[{ shape: 'wall', len: 1, hgt: 2, doors: 2 }, 0]], total: 0, measure: 0
  }],
  Flooring: [{
    prices: { ceramic: 85, porcelain: 110, parquet: 60, marble: 200, interlock: 50, wall: 90, skirt: 20, stair: 70, demo: 25 },
    rooms: [
      [{ shape: 'dims', len: 5, wid: 4, kind: 'ceramic', skirt: 16, waste: 10 }, 2020],       // 1700 + 320 (الهالك مش داخل الحساب)
      [{ shape: 'dims', len: 2.5, wid: 2, kind: 'porcelain', wallH: 2.7 }, 2737],             // 550 + (2×4.5×2.7 = 24.3)×90
      [{ shape: 'area', area: 30, kind: 'parquet', wallA: 12 }, 2880]                         // 1800 + 1080
    ],
    board: { stairs: 15, demo: 20 }, boardTotal: 1550, total: 9187, measure: 91.3
  }],
  Gypsum: [{
    prices: { board_m2: 140, tiles_m2: 90, plaster_m2: 110, walls_m2: 130, board_lm: 60, decor_lm: 45, decor_piece: 100, spot: 10, hatch: 50 },
    rooms: [
      [{ kind: 'board_m2', shape: 'dims', len: 6, wid: 5, light: 20, cornice: 22, walls: 8, pieces: 2 }, 7630],   // 4200+1200+990+1040+200
      [{ kind: 'no', len: 9, wid: 9, walls: 10 }, 1300],                                                         // من غير سقف: المقاس مش محسوب
      [{ kind: 'tiles_m2', shape: 'area', area: 12.5 }, 1125]
    ],
    board: { spots: 12, hatch: 2 }, boardTotal: 220, total: 10275, measure: 60.5
  }],
  Plastering: [{
    prices: { inner: 60, outer: 95, gyps: 80, graf: 120, ceil: 55, lm: 20, scaffold: 150, day: 400 },
    rooms: [
      [{ kind: 'inner', shape: 'room', len: 4, wid: 3.5, hgt: 3, doors: 1, wins: 1, ceil: 'yes', lm: 12 }, 3500],  // 41.5×60 + 14×55 + 240
      [{ kind: 'outer', shape: 'wall', len: 12, hgt: 9, wins: 4, ceil: 'yes' }, 9690]                             // (108 − 6)×95، والواجهة مالهاش سقف
    ],
    board: { scaff: 5, days: 2 }, boardTotal: 1550, total: 14740, measure: 157.5
  }],
  Metalwork: [{
    prices: { door: 900, laser: 1200, roof: 450, rail: 350, hand: 40, piece: 800, install: 150, transport: 500 },
    rooms: [
      [{ kind: 'door', len: 2.2, wid: 1, count: 2 }, 3960], [{ kind: 'rail', run: 6.5, count: 1 }, 2275],
      [{ kind: 'hand', weight: 75.5, count: 1 }, 3020], [{ kind: 'piece', count: 3, own: 750 }, 2250]
    ],
    board: { install: 4, trans: 1 }, boardTotal: 1100, total: 12605
  }],
  Carpentry: [{
    prices: { piece: 1500, lm: 2500, sqm: 1200, board: 300, daily: 400, install: 250, transport: 600 },
    rooms: [
      [{ kind: 'lm', run: 4.2, count: 1 }, 10500], [{ kind: 'sqm', wid: 2.4, hgt: 2.7, count: 1 }, 7776],         // 6.48 م²
      [{ kind: 'board', boards: 12.5, count: 9 }, 3750], [{ kind: 'daily', days: 3 }, 1200], [{ kind: 'piece', count: 2, own: 1800 }, 3600]
    ],
    board: { install: 2, trans: 1 }, boardTotal: 1100, total: 27926
  }],
  Masonry: [{
    prices: { walls_sqm: 80, walls_m3: 450, walls_1000: 900, plaster_sqm: 60, demo_sqm: 50, lintel: 120, daily: 350 },
    rooms: [
      [{ kind: 'half', len: 6, hgt: 3, count: 2, brick: 'red', doors: 1 }, 2720],            // 36 − 2 = 34 م²
      [{ kind: 'full', len: 5, hgt: 3, thick: 25, count: 1, brick: 'red' }, 1687.5],         // 15 × 0.25 = 3.75 م³
      [{ kind: 'thousand', len: 10, hgt: 2, count: 1, brick: 'red' }, 927],                  // 20 ÷ (0.26 × 0.075) = 1026 طوبة ≈ 1.03 ألف
      [{ kind: 'plaster', len: 4, hgt: 3, count: 1 }, 720], [{ kind: 'demo', len: 3, hgt: 2.5, count: 1 }, 375]
    ],
    board: { lintels: 3, days: 2 }, boardTotal: 1060, total: 7489.5
  }],
  LowCurrent: [{
    prices: { tv: 120, net: 150, cam: 300, inter: 250, cableM: 12, device: 500, dish: 200 },
    rooms: [[{ tv: 3, net: 4, cam: 6, inter: 1, cable: 55 }, 3670]], board: { devices: 1, dishes: 2 }, boardTotal: 900, total: 4570, measure: 14
  }],
  Aluminium: [{
    prices: { slide: 2200, hinge: 2500, fixed: 1500, door: 2600, facade: 3500, upvc: 4000, mesh: 300, minArea: 1, kitchen: 3000, shower: 4500 },
    rooms: [
      [{ kind: 'slide', wid: 1.5, hgt: 1.2, count: 2, mesh: 'yes' }, 9000],                   // 3.6×2200 + 3.6×300
      [{ kind: 'hinge', wid: 0.6, hgt: 0.6, count: 1, mesh: 'no' }, 2500]                    // 0.36 م² اتحسبت متر
    ],
    board: { kitchen: 3.5, shower: 1 }, boardTotal: 15000, total: 26500, measure: 4.6
  }, {
    name: 'من غير أقل مساحة', prices: { hinge: 2500 }, rooms: [[{ kind: 'hinge', wid: 0.6, hgt: 0.6, count: 2, mesh: 'no' }, 1800]], total: 1800, measure: 0.72
  }],
  Marble: [{
    prices: { sqm: 2500, lm: 900, piece: 1200, edge: 150, cut: 300, stair: 450, skirt: 120 },
    rooms: [
      [{ kind: 'sqm', len: 2.4, wid: 0.6, count: 2, edge: 4.8, cut: 2 }, 8520],              // 2.88×2500 + 720 + 600
      [{ kind: 'lm', len: 3.5, count: 1, own: 1000 }, 3500], [{ kind: 'piece', count: 2 }, 2400]
    ],
    board: { stairs: 18, skirt: 22 }, boardTotal: 10740, total: 25160, measure: 2.88
  }],
  Automotive: [{
    prices: { hour: 200, scan: 300, tow: 400 },
    rooms: [
      [{ kind: 'job', work: 350 }, 1570, [{ name: 'فلتر زيت', qty: 1, price: 180 }, { name: 'زيت', qty: 4, price: 260 }]],
      [{ kind: 'hour', hours: 2.5 }, 500]
    ],
    board: { scan: 1, tow: 1 }, boardTotal: 700, total: 2770
  }]
};

let passed = 0, failed = 0;
(async () => {
  const b = await chromium.launch();
  await pool(UNIFIED.filter(d => !ONLY.length || ONLY.includes(d)), async (dir, log) => {
    const check = (name, cond, x) => { if (cond) { passed++; log('  ✔ ' + name); } else { failed++; log('  ✘ ' + name + (x !== undefined ? '  → ' + JSON.stringify(x) : '')); } };
    log(`\n[${dir}]`);
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('arzaqi_guide_off', '1'); } catch (e) {} });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`${BASE}Trade-Modules/${dir}/app.html`); await p.waitForFunction(() => typeof computeInvoice === 'function' && document.querySelector('.bottom-nav'));
    for (const c of CASES[dir]) {
      const r = await p.evaluate(c => {
        const inv = Object.assign(blankInvoice('points'), { board: c.board || {}, rooms: c.rooms.map(([v, , extras], i) => ({ name: 'م' + i, note: '', v, extras: extras || [] })) });
        if (c.seg) inv.seg = c.seg;
        inv.prices = Object.assign({}, inv.prices, c.prices); Object.assign(inv.boardPts, c.boardPts || {});
        const t = computeInvoice(inv);
        // مجموع سطور الحساب المطبوعة + الإضافات = الإجمالي (الفاتورة بتتراجع بالآلة الحاسبة)
        const lines = round2(t.sums.reduce((s, x) => s + x.cost, 0) + t.extras);
        const each = t.sums.filter(x => !x.lump && !(Math.abs(round2(x.q * x.price) - x.cost) < 0.011)).map(x => [x.label, x.q, x.price, x.cost]);
        const net = computeInvoice(Object.assign({}, inv, { discountAmount: 100, paidAmount: 250.5, materialsDue: 40 })).netRemaining;
        return { rooms: t.rooms.map(x => x.totalCost), board: t.board.total, total: t.grandTotal, measure: t.measure, lines, each, net: round2(net), missing: t.rooms.reduce((a, x) => a.concat(x.missing), []) };
      }, c);
      const tag = c.name ? c.name + ': ' : '';
      check(`${tag}كل مكان بحسابه (${c.rooms.map(x => x[1]).join(' + ') || '—'})`, JSON.stringify(r.rooms) === JSON.stringify(c.rooms.map(x => x[1])), r.rooms);
      check(`${tag}الكارت الثابت ${c.boardTotal || 0} والإجمالي ${c.total}`, r.board === (c.boardTotal || 0) && r.total === c.total, r);
      if (c.measure !== undefined) check(`${tag}إجمالي القياس ${c.measure}`, r.measure === c.measure, r.measure);
      check(`${tag}سطور الحساب المطبوعة بتجمع نفس الإجمالي، وكل سطر = الكمية × السعر`, r.lines === c.total && !r.each.length, { lines: r.lines, each: r.each });
      check(`${tag}الصافي = الإجمالي − خصم 100 − مدفوع 250.5 + خامات 40`, r.net === Math.round((c.total - 310.5) * 100) / 100, r.net);
      check(`${tag}مفيش تنبيه «سعر ناقص»`, !r.missing.length, r.missing);
    }
    // السعر الناقص: تنبيه باسم الخانة، والإجمالي صفر مش رقم غلط
    const z = await p.evaluate(([v, zeros]) => {
      const inv = Object.assign(blankInvoice('points'), { rooms: [{ name: 'م', note: '', v, extras: [] }] });
      zeros.forEach(k => { inv.prices[k] = 0; });
      const t = computeInvoice(inv); return { total: t.grandTotal, missing: t.rooms[0].missing };
    }, [CASES[dir][0].rooms[0][0], Object.keys(CASES[dir][0].prices).filter(k => !/^(cut|min)[A-Z]/.test(k) && k !== 'work')]);
    if (dir !== 'Automotive') check('من غير أسعار: الإجمالي 0 وتنبيه بالأسعار الناقصة', z.total === 0 && z.missing.length > 0, z);
    // البنود المنفصلة + عملة بـ 3 منازل
    const it = await p.evaluate(() => {
      const mk = () => Object.assign(blankInvoice('items'), { items: [{ name: 'أ', qty: 3, unit: 'م²', price: 33.33, note: '' }, { name: 'ب', qty: 1.5, unit: 'عدد', price: 1.276, note: '' }], discountAmount: 1 });
      const a = computeInvoice(mk()).grandTotal, cur = settings.currency; settings.currency = 'KWD'; applyCurrency(); const k = computeInvoice(mk()).grandTotal; settings.currency = cur; applyCurrency(); return [a, k];
    });
    check('البنود المنفصلة: 3×33.33 + 1.5×1.276 = 101.90 جنيه، وبالدينار 101.904', it[0] === 101.9 && it[1] === 101.904, it);
    check('مفيش أخطاء JavaScript', errs.length === 0, errs);
    await ctx.close();
  });
  await b.close();
  console.log(`\nالنتيجة: ${passed} نجح · ${failed} فشل`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
