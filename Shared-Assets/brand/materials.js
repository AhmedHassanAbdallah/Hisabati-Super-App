/*
 * أرزقي | Arzoqi — «قايمة خاماتي» (ملف واحد لكل الأقسام، وكل قسم ليه قايمته).
 *
 * الصنايعي بيسجّل كل خامة بيستخدمها مرة واحدة: الاسم، المقاس، التوصيف، الماركة، الوحدة، الملاحظة وآخر سعر.
 *  - وهو بيضيف للقايمة يقدر يختار كذا مقاس وكذا وصف وكذا ماركة مع بعض (أو يزوّد اللي مش موجود)، وكل واحدة بتتحفظ خامة لوحدها (بسعرها).
 *  - الكابل: عدد الأطراف الأول وبعده مقاس الطرف، ومحفوظ «3×2.5» وبيتكتب في الكشف «3 طرف × 2.5 ملم».
 *  - وهو بيكتب كشف خامات: أول ما يكتب الاسم بتطلع تحته كل الخامات اللي بنفس الاسم من قايمته، والاختيار بيملا كل الخانات.
 *  - ومن الكشف نفسه يفتح القايمة ويختار كذا خامة بكمياتها مرة واحدة.
 *  - ووحدات كل مهنة متقسمة «وحدات العدّ» و«وحدات الكمية»، وأي وحدة ناقصة تتكتب.
 *
 * القايمة محفوظة جوه إعدادات القسم (settings.matLib) فبتفضل ماشية مع بيانات القسم زي أسعاره.
 * الملف بيستخدم دوال صفحة القسم بأساميها (نفسها في الكهرباء وفي المحرك الموحّد): settings, saveSettings, matLists, curMatList, sizeRule, matSizeText, openOverlay...
 * © 2026 أحمد حسن عبدالله
 */
(function () {
  'use strict';
  if (window.MatLib) return;

  const $ = id => document.getElementById(id);
  const str = v => String(v == null ? '' : v).trim();
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  const FORMS = ['خامة واحدة', 'خامتين', 'خامات', 'خامة', 'مفيش خامات'];
  // الوحدات اللي بتتقاس أو بتتوزن — وأي وحدة غيرها بتتعد
  const QTY_UNITS = ['متر', 'سم', 'م²', 'م³', 'قدم', 'كجم', 'كيلو', 'جرام', 'طن', 'لتر', 'نقلة'];
  const DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const collator = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });

  let mem = null;            // القايمة اللي شغالين عليها
  let index = null;          // نفس القايمة مترتبة وجاهزة للبحث (بتتبني لما تتغيّر بس، علشان الكتابة تفضل سريعة مع قايمة كبيرة)
  let keys = null;           // مفتاح كل خامة ← الخامة (علشان التكرار، وبيفضل ماشي مع الإضافة)
  let presets = [];          // خامات المهنة الجاهزة [{ n: الاسم, u: وحدته }]
  let units = [];            // وحدات المهنة
  let descs = [];            // أوصاف المهنة الجاهزة [{ test: اسم الخامة، values }]
  let examples = {};         // أمثلة القسم للمقاس والتوصيف
  let form = null;           // الفورم مفتوح على القايمة نفسها: { id } — أو null لو على كشف
  let unitTouched = false;   // اختار الوحدة بإيده
  let autoNote = '';         // الملاحظة اللي اتحطت من القايمة
  let picking = false;       // القايمة مفتوحة للاختيار لكشف
  let shown = 0;             // عدد الصفوف المعروضة في صفحة القايمة
  const PAGE = 80;
  let past = [];             // كل اللي اتكتب قبل كده في القايمة والكشوفات (بيتجمع لما الفورم يتفتح)
  const used = { spec: [], desc: [], brand: [] };   // ومنه: اللي يخص الخامة المكتوبة دلوقتي (بيطلع تحت كل خانة)
  let cores = [];            // عدد أطراف الكابل المختار
  let usedCores = [];
  let was = {};              // مقاسات وأوصاف الخامة اللي قبلها (لو غيّر الاسم)
  let editing = false;       // الفورم مفتوح على خامة موجودة
  const picked = new Map();  // معرّف الخامة ← الكمية

  /* ---------------- القايمة ---------------- */
  // الكتابة بأي شكل بتلاقي نفس الخامة: أ/ا، ة/ه، ى/ي، ٣/3، 3*4 / 3×4
  const memo = new Map();
  function norm(v) {
    const s = str(v);
    let r = memo.get(s);
    if (r !== undefined) return r;
    r = s.toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[٠-٩]/g, d => DIGITS.indexOf(d))
      .replace(/(\d)\s*[x*×]\s*(?=\d)/g, '$1×')
      .replace(/(\d)\s*(?:مم|ملم|ملي|ملى|mm)[²2]?(?=\s|$)/g, '$1 مم')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/\s+/g, ' ');
    if (memo.size > 5000) memo.clear();
    memo.set(s, r);
    return r;
  }
  const west = v => str(v).replace(/[٠-٩]/g, d => DIGITS.indexOf(d)).replace(/(\d)[٫,،](?=\d)/g, '$1.');
  // الكابل بأي كتابة: «3×2.5» · «3*2.5 مم» · «٣ طرف × ٢.٥ ملم» · «3 طرف» ← { n: عدد الأطراف، s: مقاس الطرف }
  function cable(spec) {
    const x = west(spec).match(/^(\d{1,2})\s*(?:(?:طرف|أطراف|اطراف)\s*[×xX*]?|[×xX*])\s*(\d+(?:\.\d+)?(?:\s*\+\s*\d+(?:\.\d+)?)*)?\s*(?:(?:مم|ملم|ملي|ملى|mm)[²2]?)?$/);
    return x ? { n: String(Number(x[1])), s: str(x[2]).replace(/\s+/g, '') } : null;
  }
  const cableText = (spec, unit) => { const c = cable(spec); return !c ? '' : `${c.n} طرف${c.s ? ` × ${c.s} ${unit}` : ''}`; };
  // نفس الخامة = نفس الاسم والمقاس والتوصيف والماركة والوحدة («2» و«2 مم» مقاس واحد)
  const key = m => [m.name, matSpecText(m), m.brand, m.unit].map(norm).join('|');
  function clean(list) {
    const seen = new Set();
    return list.filter(m => m && typeof m === 'object' && str(m.name)).map(m => {
      let id = str(m.id).replace(/[^\w-]/g, '');
      while (!id || seen.has(id)) id = uid('m');
      seen.add(id);
      return { id, name: str(m.name), spec: str(m.spec), desc: str(m.desc), brand: str(m.brand), unit: str(m.unit) || 'عدد', note: str(m.note), price: Math.max(0, Number(m.price) || 0), n: Math.max(0, Math.round(Number(m.n)) || 0) };
    });
  }
  function lib() {
    const saved = settings.matLib;
    if (mem && saved === mem) return mem;
    const before = mem;
    changed();
    mem = Array.isArray(saved) ? clean(saved) : [];
    // رجّع نسخة للقسم وهو فاتح: خاماته اللي كانت هنا بتفضل مع اللي في النسخة (زي النوتة والكشوفات)
    if (before) { const have = new Set(mem.map(key)); mem = clean(mem.concat(before.filter(m => !have.has(key(m))))); }
    if (mem.length || saved) settings.matLib = mem;
    return mem;
  }
  function persist() { settings.matLib = lib(); saveSettings(); }
  function changed() { index = keys = null; }
  function look() {
    const all = lib();
    if (!index) index = all.map(m => { const name = norm(m.name); return { m, name, text: [name, norm(matSpecText(m)), norm(m.spec), norm(m.brand), norm(m.note)].join(' ') }; }).sort((a, b) => order(a.m, b.m));
    return index;
  }
  function byKey() {
    const all = lib();
    if (!keys) keys = new Map(all.map(m => [key(m), m]));
    return keys;
  }
  const byId = id => lib().find(m => m.id === id) || null;
  const same = it => byKey().get(key(it)) || null;
  function put(d, id) {
    const hit = same(d), twin = hit && hit.id !== id ? hit : null, cur = id ? byId(id) : null;
    index = null;
    if (cur) {
      Object.assign(cur, d); keys = null;
      if (twin) { cur.n += twin.n; mem.splice(mem.indexOf(twin), 1); }
      return { m: cur, added: false };
    }
    if (twin) { if (d.note) twin.note = d.note; if (d.price > 0) twin.price = d.price; return { m: twin, added: false }; }
    const m = Object.assign({ id: uid('m'), n: 0 }, d);
    mem.push(m); keys.set(key(m), m);
    return { m, added: true };
  }

  // 1.5 قبل 2 قبل 10، و1/2 قبل 3/4، والمقاسات المكتوبة كلام في الآخر
  function sizeOf(m) {
    const x = norm(m.spec).match(/^(\d+(?:\.\d+)?)(?:\/(\d+))?/);
    return x ? x[1] / (Number(x[2]) || 1) : Infinity;
  }
  function order(a, b) {
    const x = sizeOf(a), y = sizeOf(b);
    return collator.compare(a.name, b.name) || (x === y ? 0 : x < y ? -1 : 1) || collator.compare(a.spec, b.spec) || collator.compare(a.desc, b.desc) || collator.compare(a.brand, b.brand);
  }
  // كل كلمة مكتوبة لازم تكون في الخامة، ولو byName أول كلمة لازم تكون في الاسم نفسه («سلك 3» ← سلك 3 مم)
  function find(text, byName) {
    const words = norm(text).split(' ').filter(Boolean), q = words.join(' ');
    const has = (h, w) => h.includes(w) || (w.length > 4 && w.startsWith('ال') && h.includes(w.slice(2)));
    const best = [[], [], [], []];   // نفس الاسم بالظبط، ثم اللي بيبدأ بيه، ثم أول كلمة جواه، ثم الباقي — وكل مجموعة مترتبة بالاسم والمقاس
    look().forEach(({ m, name, text: all }) => {
      if ((byName && words.length && !has(name, words[0])) || !words.every(w => has(all, w))) return;
      best[!q || name === q ? 0 : name.startsWith(q) ? 1 : (' ' + name).includes(' ' + q) ? 2 : 3].push(m);
    });
    return best[0].concat(best[1], best[2], best[3]);
  }

  /* ---------------- الشكل ---------------- */
  const title = m => [m.name, matSpecText(m)].filter(Boolean).join(' ');
  const nameHTML = m => { const s = matSpecText(m); return esc(m.name) + (s ? ` <span class="lib-spec">${esc(s)}</span>` : ''); };
  const metaHTML = m => [m.brand && 'ماركة: ' + m.brand, m.note, m.price > 0 && `${fmt(m.price)}\u00a0${CUR}`].filter(Boolean).map(esc).join(' · ');
  const infoHTML = m => { const meta = metaHTML(m); return `<div class="m-name">${nameHTML(m)}</div>${meta ? `<div class="m-meta">${meta}</div>` : ''}`; };

  function build() {
    $('btnNewMatList').insertAdjacentHTML('afterend', `
      <button type="button" class="action-item lib-open" id="openMatLib">
        <span class="a-ic">${icon('layers')}</span>
        <span class="lib-t">قايمة خاماتي<small id="matLibSub"></small></span>
        <b class="lib-n" id="matLibCount"></b>
      </button>`);
    $('matPage').insertAdjacentHTML('afterend', `
      <div class="page-overlay" id="libPage">
        <header class="app-header">
          <button type="button" class="icon-btn" onclick="closeOverlay()" aria-label="رجوع">${icon('back')}</button>
          <div class="titles"><h1 id="libTitle">قايمة خاماتي</h1><div class="sub" id="libSub"></div></div>
          <button type="button" class="icon-btn accent" id="libPlus" aria-label="إضافة خامة للقايمة">${icon('plus')}</button>
        </header>
        <div class="container">
          <div id="libOld"></div>
          <button type="button" class="btn btn-accent" id="libAdd">${icon('plus')} إضافة خامة للقايمة</button>
          <div class="field" id="libFind"><input type="search" id="libSearch" placeholder="ابحث: اسم، مقاس، وصف، ماركة"></div>
          <div id="libBox"></div>
        </div>
        <div class="lib-bar hidden" id="libBar"><button type="button" class="btn btn-primary" id="libDone"></button></div>
      </div>`);
    // فورم الخامة: الاقتراحات تحت الاسم، ومفتاح الحفظ في القايمة، وحفظ وإضافة واحدة تانية
    const name = $('miName').closest('.field'), price = $('miPriceField');
    $('miQty').closest('.field').classList.add('lib-qty');
    name.insertAdjacentHTML('beforeend', '<div class="suggest hidden" id="miSuggest"></div>');
    $('miBrand').insertAdjacentHTML('afterend', '<div class="unit-chips lib-only hidden" id="miBrandChips"></div>');
    $('miSpec').closest('.field').insertAdjacentHTML('beforebegin', '<div class="field hidden" id="miCoresField"><label id="miCoresLabel">عدد أطراف الكابل</label><div class="unit-chips" id="miCores" role="group" aria-labelledby="miCoresLabel"></div></div>');
    $('miWireChips').insertAdjacentHTML('afterend', '<div class="hint hidden" id="miCableSay"></div>');
    price.querySelector('label').classList.add('lib-hide');
    price.insertAdjacentHTML('afterbegin', `<label for="miPrice" class="lib-only">آخر سعر للوحدة (<span class="cur">${esc(CUR)}</span>) <span class="hint">(اختياري)</span></label>`);
    price.insertAdjacentHTML('afterend', `<div class="lib-count hidden" id="miCount">${icon('layers')}<span></span></div>`);
    $('miLive').insertAdjacentHTML('afterend', `
      <label class="switch lib-keep hidden" id="miKeep"><span>احفظها في «قايمة خاماتي»</span><input type="checkbox" id="miKeepBox"></label>
      <div class="lib-known hidden" id="miKnown">${icon('check')}<span>موجودة في قايمة خاماتك</span></div>`);
    $('saveMatItemBtn').closest('.btn-row').insertAdjacentHTML('afterend', `<button type="button" class="btn btn-soft" id="miAgain">${icon('plus')} <span></span></button>`);
  }

  /* ---------------- كارت القايمة في تبويب الكشوفات ---------------- */
  function badge() {
    const n = lib().length;
    $('matLibCount').textContent = n || '';
    $('matLibSub').textContent = n ? 'بتطلعلك وإنت بتكتب الخامات في أي كشف' : 'سجّل خاماتك مرة واحدة، وتطلعلك وإنت بتكتب الكشف';
  }

  /* ---------------- صفحة القايمة ---------------- */
  function open(pick) {
    picking = !!pick; picked.clear();
    $('libSearch').value = ''; shown = PAGE;
    render();
    openOverlay('matLib');
  }
  // خامات الكشوفات اللي اتعملت قبل كده ولسه مش في القايمة (بتتعرض مرة واحدة)
  function oldOnes() {
    if (settings.matLibOld) return [];
    const have = byKey(), out = new Map();
    matLists.forEach(l => l.items.forEach(it => {
      const k = key(it), x = out.get(k);
      if (have.has(k)) return;
      if (!x) out.set(k, { name: it.name, spec: it.spec, desc: str(it.desc), brand: it.brand, unit: it.unit, note: it.note, price: it.price });
      else { if (!(x.price > 0)) x.price = it.price; if (x.note !== it.note) x.note = ''; }
    }));
    return [...out.values()];
  }
  function takeOld(yes) {
    const list = oldOnes();
    settings.matLibOld = 1;
    if (yes) { list.forEach(m => mem.push(Object.assign({ id: uid('m'), n: 0 }, m))); changed(); }
    persist(); render();
    if (yes) showAppToast(`✔️ اتضاف لقايمتك ${countWord(list.length, FORMS)}`);
  }
  function rowHTML(m, l) {
    if (!picking) return `
      <div class="mat-row lib-row" data-id="${esc(m.id)}" data-act="edit">
        <div class="m-info">${infoHTML(m)}</div>
        <span class="m-qty">${esc(m.unit)}</span>
        <button type="button" class="card-del" data-act="del" aria-label="حذف ${esc(title(m))}">${icon('trash')}</button>
      </div>`;
    const on = picked.has(m.id), k = key(m), inList = l ? l.items.filter(it => key(it) === k).reduce((s, it) => s + it.qty, 0) : 0;
    return `
      <div class="mat-row lib-row pick${on ? ' on' : ''}" data-id="${esc(m.id)}" data-act="pick">
        <span class="lib-check">${icon('check')}</span>
        <div class="m-info">${infoHTML(m)}${inList ? `<div class="lib-in">في الكشف: ${esc(qtyUnit(inList, m.unit))}</div>` : ''}</div>
        <span class="m-qty">${esc(m.unit)}</span>
        ${on ? `<div class="stepper"><button type="button" data-step="1" aria-label="زوّد">+</button><input type="number" inputmode="decimal" min="0" step="any" aria-label="كمية ${esc(title(m))}" value="${picked.get(m.id)}"><button type="button" data-step="-1" aria-label="قلّل">−</button></div>` : ''}
      </div>`;
  }
  function render() {
    const all = lib(), l = picking ? curMatList() : null, q = $('libSearch').value;
    const old = (picking && all.length) || q ? [] : oldOnes(), them = old.length === 1 ? 'ضيفها' : 'ضيفهم';   // وهو بيختار لكشف: الكارت بيظهر بس لو القايمة فاضية
    $('libTitle').textContent = picking ? 'اختار من قايمة خاماتي' : 'قايمة خاماتي';
    $('libSub').textContent = l ? 'لكشف: ' + matListName(l) : countWord(all.length, FORMS);
    show('libAdd', !picking || !all.length);
    show('libFind', all.length > 0);
    $('libOld').innerHTML = old.length ? `
      <div class="card lib-old"><p>كشوفاتك اللي فاتت فيها <b>${countWord(old.length, FORMS)}</b> مش في القايمة — ${old.length === 1 ? 'نضيفها' : 'نضيفهم'}؟</p>
        <div class="btn-row"><button type="button" class="btn btn-primary btn-sm" data-old="1">${them} للقايمة</button><button type="button" class="btn btn-ghost btn-sm" data-old="0">لأ، شكرًا</button></div></div>` : '';
    const list = find(q);
    $('libBox').innerHTML = !all.length ? `<div class="card empty"><div class="big">${icon('layers')}</div><p>القايمة لسه فاضية.<br>سجّل كل خامة بتستخدمها بمقاسها ووصفها وماركتها ووحدتها مرة واحدة، وبعدها أول ما تكتب اسمها في أي كشف تطلعلك وتختارها بضغطة.</p></div>`
      : !list.length ? `<div class="card empty"><div class="big">${icon('layers')}</div><p>مفيش خامة بالاسم ده في قايمتك.</p></div>`
      : `<div class="card lib-card">${list.slice(0, shown).map(m => rowHTML(m, l)).join('')}</div>${list.length > shown ? `<button type="button" class="btn btn-ghost" data-more="1">اعرض كمان (${list.length - shown})</button>` : ''}${picking ? '' : '<div class="hint lib-tip">دوس على أي خامة عشان تعدّلها.</div>'}`;
    bar();
  }
  function bar() {
    show('libBar', picking && picked.size > 0);
    $('libPage').classList.toggle('has-bar', picking && picked.size > 0);
    $('libDone').textContent = `ضيف ${countWord(picked.size, FORMS)} للكشف`;
  }
  function togglePick(row) {
    const m = byId(row.dataset.id);
    if (!m) return;
    if (picked.has(m.id)) picked.delete(m.id); else picked.set(m.id, 1);
    row.outerHTML = rowHTML(m, curMatList());
    bar();
  }
  function addPicked() {
    const l = curMatList();
    if (!l || !picked.size) return;
    const me = l.buyer === 'me';
    let n = 0;
    picked.forEach((q, id) => {
      const m = byId(id), qty = q > 0 ? q : 1;
      if (!m) return;
      const it = l.items.find(x => key(x) === key(m));
      if (it) { it.qty = Math.round((it.qty + qty) * 1000) / 1000; if (me && !(it.price > 0)) it.price = m.price; }
      else l.items.push({ id: uid('i'), name: m.name, qty, unit: m.unit, brand: m.brand, spec: m.spec, desc: m.desc, note: m.note, price: me ? m.price : 0 });
      m.n++; n++;
    });
    persist();
    touchMatList(l, false);
    applyMatLedgerSync();
    renderMatItems();
    closeOverlay();
    showAppToast(`✔️ اتضاف للكشف ${countWord(n, FORMS)}`);
  }
  function remove(id, done) {
    const m = byId(id);
    if (!m) return;
    showAppConfirm(`حذف «${title(m)}» من قايمة خاماتك؟ الكشوفات اللي عملتها قبل كده مش هتتغير.`, () => {
      mem.splice(mem.indexOf(m), 1); changed();
      picked.delete(id);
      persist(); render(); badge();
      if (done) done();
      showAppToast('✔️ اتحذفت من قايمتك');
    });
  }

  /* ---------------- وحدات المهنة: عدّ وكمية ---------------- */
  function unitChips(boxId, current, onPick) {
    const box = $(boxId), extra = [];
    // وحدة كتبها قبل كده في القايمة أو في كشف بتظهر مع وحدات المهنة
    lib().concat(...matLists.map(l => l.items)).forEach(m => { if (m.unit && !units.includes(m.unit) && !extra.includes(m.unit)) extra.push(m.unit); });
    const all = units.concat(extra.slice(0, 6));
    if (current && !all.includes(current)) all.push(current);
    const chip = u => `<button type="button" class="chip${u === current ? ' on' : ''}" data-u="${esc(u)}">${esc(u)}</button>`;
    const isQty = u => QTY_UNITS.includes(u);
    const groups = [['وحدات العدّ', all.filter(u => !isQty(u))], ['وحدات الكمية', all.filter(isQty)]];
    if (isQty(units[0])) groups.reverse();
    const shown = groups.filter(g => g[1].length), last = shown.length - 1;
    box.innerHTML = shown.map((g, i) => `<div class="u-group"><span class="u-t">${g[0]}</span>${g[1].map(chip).join('')}${i === last ? '<button type="button" class="chip u-add">+ وحدة تانية</button>' : ''}</div>`).join('') + `
      <div class="u-new hidden"><input type="text" maxlength="16" placeholder="اكتب الوحدة" aria-label="وحدة تانية"><button type="button" class="btn btn-primary btn-sm">تمام</button></div>`;
    const add = box.querySelector('.u-add'), wrap = box.querySelector('.u-new'), input = wrap.querySelector('input');
    const pick = u => { unitTouched = true; onPick(u); keep(); };
    const own = () => { const v = str(input.value); if (v) pick(all.find(u => norm(u) === norm(v)) || v); };
    add.onclick = () => { add.classList.add('hidden'); wrap.classList.remove('hidden'); input.focus(); };
    wrap.querySelector('button').onclick = own;
    input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); own(); } };
    box.onclick = e => { const b = e.target.closest('.chip[data-u]'); if (b) pick(b.dataset.u); };
  }

  /* ---------------- المقاس والتوصيف والماركة: نفس الفكرة ---------------- */
  // تحت كل خانة: الجاهز للمهنة، واللي كتبه قبل كده، و«+ … تاني» لأي حاجة مش موجودة.
  // وهو بيضيف للقايمة بياخد من كل خانة أكتر من واحد (بالضغط، أو مكتوبين وبينهم فاصلة) وكل واحد بيتحفظ خامة لوحده — وفي الكشف وفي التعديل واحد بس.
  const PARTS = {
    spec: { input: 'miSpec', box: 'miWireChips', one: 'مقاس' },
    desc: { input: 'miDesc', box: 'miDescChips', one: 'وصف' },
    brand: { input: 'miBrand', box: 'miBrandChips', one: 'ماركة' }
  };
  const adding = () => !!form && !form.id;
  const rule = () => sizeRule($('miName').value);
  const isCable = () => { const r = rule(); return !!(r && r.cores); };
  const descRule = n => descs.find(r => r.test.test(n === undefined ? $('miName').value : n)) || null;
  const ready = part => { const r = part === 'spec' ? rule() : part === 'desc' ? descRule() : null; return r ? r.values : []; };
  // نفس الاختيار بكتابة مختلفة (2.5 و«٢.٥ مم») اختيار واحد
  const sizeName = v => matSizeText({ name: $('miName').value, spec: v });
  const mark = (part, v) => norm(part === 'spec' ? sizeName(v) : v);
  const pickOne = (list, k) => { const seen = new Set(); return list.filter(v => { const x = k(v); return x && !seen.has(x) && seen.add(x); }); };
  // مقاس تاني، نمرة تانية…
  const word = part => { const r = part === 'spec' ? rule() : null; return r && !r.cores ? r.label.split(' ')[0].replace(/^ال/, '') : PARTS[part].one; };
  const other = w => w + (/ة$/.test(w) ? ' تانية' : ' تاني');

  // المختار في الخانة: كذا واحد وهو بيضيف للقايمة، وواحد بس في الكشف وفي التعديل
  function values(part) {
    const v = str($(PARTS[part].input).value);
    if (!adding()) return v ? [v] : [];
    let list = v.split(/\s*[،,]\s*/);
    // «1،5» و«12,5» كسر مش مقاسين — إلا لو الاتنين من المقاسات الجاهزة («2،3»)
    if (part === 'spec' && list.length === 2 && /^[\d٠-٩]+[،,][\d٠-٩]+$/.test(v)) { const all = ready('spec'); if (all.includes(west(v)) || list.some(x => !all.includes(west(x)))) list = [v]; }
    return pickOne(list, x => mark(part, x));
  }
  // المقاسات زي ما هتتحفظ — والكابل: كل عدد أطراف مع كل مقاس (3×2.5)
  function specs() {
    const list = values('spec');
    if (!isCable()) return list;
    addCore();
    const full = v => { const c = cable(v); return c ? (c.s ? `${c.n}×${c.s}` : `${c.n} طرف`) : ''; };
    const join = (n, v) => { const x = west(v).replace(/\s*(?:مم|ملم|ملي|ملى|mm)[²2]?$/, ''); return /^\d/.test(x) ? `${n}×${x}` : `${n} طرف ${v}`; };
    if (!cores.length) return list.map(v => full(v) || v);
    if (!list.length) return cores.map(n => n + ' طرف');
    return pickOne([].concat(...cores.map(n => list.map(v => full(v) || join(n, v)))), norm);
  }
  // مكتوب «3×2.5» في خانة الكابل: الأطراف بتروح لمكانها والمقاس بيفضل
  function takeCores() {
    if (!isCable()) return;
    const list = values('spec').map(cable);
    if (!list.length || list.some(c => !c)) return;
    const n = pickOne(list.map(c => c.n), x => x), z = pickOne(list.map(c => c.s), x => x);
    if (n.length * Math.max(z.length, 1) !== list.length || (adding() && cores.length && n.join() !== cores.join())) return;   // مش كل عدد بكل مقاس: بيفضلوا زي ما اتكتبوا
    cores = n; $('miSpec').value = z.join('، ');
  }

  // كل اللي اتكتب قبل كده بيتجمع مرة لما الفورم يتفتح، وبعدها مع كل اسم بيتاخد منه اللي يخصه
  function gather() {
    past = lib().concat(...matLists.map(l => l.items)).map(m => ({ n: norm(m.name), is: { spec: sizeRule(m.name), desc: descRule(m.name) }, c: 1 + (m.n || 0), spec: str(m.spec), desc: str(m.desc), brand: str(m.brand) }));
  }
  function learn() {
    const n = norm($('miName').value), first = n.split(' ')[0], wide = isCable(), now = { spec: rule(), desc: descRule() };
    // المقاس والوصف بيطلعوا لنفس الخامة ونوعها بس (مقاس المسمار ملوش دعوة بالحوض)، والماركات كلها ونفس الخامة الأول
    const near = (x, part) => x.n === n || (x.is[part] === now[part] && (!!now[part] || (first.length > 2 && x.n.split(' ')[0] === first)));
    Object.keys(PARTS).forEach(part => {
      const have = ready(part).map(v => mark(part, v)), out = new Map();
      if (n || part === 'brand') past.forEach(x => {
        let v = x[part];
        if (!v || (part !== 'brand' && !near(x, part))) return;
        if (part === 'spec' && wide) { const c = cable(v); if (c) v = c.s; }
        const k = v && !/[،,]/.test(v) && mark(part, v);
        if (!k || have.includes(k)) return;
        const o = out.get(k) || { v, c: 0 };
        o.c += x.c + (n && x.n === n ? 1e6 : 0);
        out.set(k, o);
      });
      used[part] = [...out.values()].sort((a, b) => b.c - a.c).slice(0, 8).map(o => o.v);
    });
    used.spec.sort((a, b) => sizeOf({ spec: a }) - sizeOf({ spec: b }) || collator.compare(a, b));
    usedCores = wide ? pickOne(past.filter(x => x.is.spec === now.spec).map(x => (cable(x.spec) || {}).n), x => x) : [];
  }
  // غيّر الخامة: المختار من جاهز الخامة الأولى بيتشال لو مش من جاهز الجديدة — واللي كتبه بإيده بيفضل
  function swap(typing) {
    [['spec', rule()], ['desc', descRule()]].forEach(([part, r]) => {
      const old = was[part];
      if (old === r || (typing && !r)) return;
      const v = values(part), all = x => !!x && v.every(y => x.values.includes(y));
      if (!editing && v.length && all(old) && !all(r)) $(PARTS[part].input).value = '';
      if (part === 'spec' && !isCable()) cores = [];
      was[part] = r;
    });
  }

  function labels() {
    const r = rule(), d = descRule(), hint = part => (adding() ? `${word(part)} أو أكتر — ` : '') + 'مثال: ';
    $('miSpecLabel').innerHTML = r ? esc(r.title || r.label + (r.suffix ? ` (${r.suffix})` : '')) : 'المقاس <span class="hint">(اختياري)</span>';
    $('miSpec').placeholder = hint('spec') + (r ? r.ph || r.values[2] || r.values[0] : examples.spec);
    $('miDesc').placeholder = hint('desc') + (d ? d.values[0] : examples.desc);
    $('miBrand').placeholder = adding() ? 'اختياري — ماركة أو أكتر' : 'اختياري';
  }
  function partChips(part) {
    if (part === 'brand' && !form) return;
    const list = ready(part).concat(used[part]), mine = values(part), on = mine.map(v => mark(part, v)), have = list.map(v => mark(part, v));
    // اللي كتبه جديد وخلّص كتابته (بعده فاصلة) بيبقى زرار زي الباقي
    if (!/[،,]\s*$/.test($(PARTS[part].input).value)) mine.pop();
    if (adding()) mine.forEach(v => { if (!have.includes(mark(part, v))) list.push(v); });
    $(PARTS[part].box).innerHTML = list.map(v => `<button type="button" class="chip${on.includes(mark(part, v)) ? ' on' : ''}" data-v="${esc(v)}">${esc(part === 'spec' ? sizeName(v) : v)}</button>`).join('')
      + (adding() ? `<button type="button" class="chip u-add">+ ${esc(other(word(part)))}</button>` : '');
    show(PARTS[part].box, adding() || list.length > 0);
  }
  function pick(part, v) {
    takeCores();
    const box = $(PARTS[part].input), k = mark(part, v), list = values(part), i = list.findIndex(x => mark(part, x) === k), last = list[list.length - 1];
    if (!adding()) box.value = i < 0 ? v : '';
    else {
      if (i >= 0) list.splice(i, 1);
      else {
        // كتب أول حروف الكلمة وبعدها داس عليها: مكان اللي اتكتب مش جنبه
        if (last && !/^[\d.]+$/.test(norm(last)) && !/[،,]\s*$/.test(box.value) && norm(v).startsWith(norm(last)) && !ready(part).concat(used[part]).some(x => mark(part, x) === mark(part, last))) list.pop();
        list.push(v);
      }
      box.value = list.join('، ');
    }
    refresh(); keep();
  }
  // «+ مقاس تاني»: المختار بيفضل والمؤشر بعده
  function another(part) {
    takeCores();
    const box = $(PARTS[part].input), list = values(part);
    box.value = list.length ? list.join('، ') + '، ' : '';
    refresh();
    box.focus(); box.setSelectionRange(box.value.length, box.value.length);
    box.scrollLeft = -box.scrollWidth;   // آخر الكلام ظاهر لو أطول من الخانة
  }

  // عدد أطراف الكابل: 1–5 جاهزين، وأي عدد تاني بيتكتب (وبيتاخد حتى لو مداسش «تمام»)
  const setCore = n => { cores = cores.includes(n) ? cores.filter(x => x !== n) : adding() ? cores.concat(n).sort((a, b) => a - b) : [n]; };
  function addCore() {
    const i = $('miCores').querySelector('.u-new:not(.hidden) input'), n = i ? parseInt(west(i.value), 10) : 0;
    if (i) i.value = '';
    if (n > 0 && n < 100 && !cores.includes(String(n))) setCore(String(n));
  }
  // داس على عدد: اللي لسه مكتوب (في «+ عدد تاني» أو «3×2.5» في خانة المقاس) بياخد مكانه الأول، ولو هو نفس العدد بيفضل متعلّم
  function tapCore(n) {
    const old = cores;
    takeCores(); addCore();
    if (old.includes(n) || !cores.includes(n)) setCore(n);
  }
  function coreChips() {
    const r = rule(), on = isCable();
    if (on) addCore();
    show('miCoresField', on);
    if (!on) { show('miCableSay', false); return; }
    $('miCores').innerHTML = pickOne(r.cores.concat(usedCores, cores), x => x).sort((a, b) => a - b).map(n => `<button type="button" class="chip${cores.includes(n) ? ' on' : ''}" data-n="${n}">${n} طرف</button>`).join('')
      + '<button type="button" class="chip u-add">+ عدد تاني</button><div class="u-new hidden"><input type="text" inputmode="numeric" maxlength="2" placeholder="عدد الأطراف" aria-label="عدد أطراف تاني"><button type="button" class="btn btn-primary btn-sm">تمام</button></div>';
    const one = specs(), text = one.length === 1 && cable(one[0]) ? sizeName(one[0]) : '';
    $('miCableSay').textContent = text ? `هيتكتب في الكشف: ${text}` : '';
    show('miCableSay', !!text);
  }
  // كل مقاس بكل وصف بكل ماركة: كل واحدة خامة لوحدها
  function combos(d) {
    const or = list => (list.length ? list : ['']), out = [];
    or(specs()).forEach(spec => or(values('desc')).forEach(desc => or(values('brand')).forEach(brand => out.push(Object.assign({}, d, { spec, desc, brand })))));
    return out;
  }
  // كل اللي في الفورم بعد أي ضغطة أو كتابة
  function refresh() {
    labels(); coreChips();
    Object.keys(PARTS).forEach(partChips);
    if (!form) return;
    const list = adding() ? combos(read()) : [], many = list.length > 1;
    show('miCount', many); show('miPriceField', !many);
    if (!many) return;
    const fresh = list.filter(x => !same(x)).length, w = [[isCable() ? cores.length : 0, 'عدد أطراف'], [values('spec').length, word('spec')], [values('desc').length, 'وصف'], [values('brand').length, 'ماركة']].filter(x => x[0] > 1).map(x => x[1]);
    $('miCount').querySelector('span').textContent = !fresh ? 'كل اللي اخترته موجود في قايمتك.'
      : `هيتضاف لقايمتك ${countWord(fresh, FORMS)}${fresh > 1 && w.length ? ` — كل ${w[0]} ${w.length > 1 ? 'بكل ' + w.slice(1).join(' وكل ') : /ة$/.test(w[0]) ? 'لوحدها' : 'لوحده'}` : ''}.${fresh < list.length ? ' والموجود مش هيتكرر.' : ''}`;
  }

  /* ---------------- فورم الخامة (في الكشف أو في القايمة) ---------------- */
  const read = () => ({ name: str($('miName').value), spec: specs()[0] || '', desc: str($('miDesc').value), brand: str($('miBrand').value), unit: matItemUnit, note: str($('miNote').value), price: Math.max(0, num('miPrice')) });
  // أسامي خاماته الأول (الأكتر استخدامًا) وكل اسم بآخر وحدة اختارها ليه، وبعدها خامات المهنة الجاهزة
  function chips() {
    const mine = new Map();
    lib().forEach(m => { const k = norm(m.name), x = mine.get(k) || { n: m.name, c: 0 }; x.u = m.unit; x.c += 1 + m.n; mine.set(k, x); });
    const html = (p, own) => `<button type="button" class="chip${own ? ' mine' : ''}" data-name="${esc(p.n)}" data-unit="${esc(p.u)}">${esc(p.n)}</button>`;
    $('matChips').innerHTML = [...mine.values()].sort((a, b) => b.c - a.c).slice(0, 12).map(x => html(x, true)).join('') + presets.filter(p => !mine.has(norm(p.n))).map(p => html(p)).join('');
    $('matChips').scrollLeft = 0;
  }
  function suggest() {
    const v = $('miName').value, list = form || !str(v) ? [] : find(v, true).slice(0, 40);
    show('miSuggest', list.length > 0);
    $('miSuggest').innerHTML = !list.length ? '' : `<div class="s-h">من قايمة خاماتك — اختار:</div>` + list.map(m => {
      const meta = metaHTML(m);
      return `<button type="button" data-lib="${esc(m.id)}"><span class="s-tx"><b>${nameHTML(m)}</b>${meta ? `<small>${meta}</small>` : ''}</span><span class="m-qty">${esc(m.unit)}</span></button>`;
    }).join('');
    $('miSuggest').scrollTop = 0;
    if (!list.length) return;
    // والكيبورد مفتوح الشاشة بتقصر: الفورم بيطلع لفوق لحد ما الاقتراحات تبان، والاسم اللي بيتكتب يفضل ظاهر
    const sheet = $('matItemSheet'), s = sheet.getBoundingClientRect(), b = $('miSuggest').getBoundingClientRect(), n = $('miName').getBoundingClientRect();
    if (b.bottom > s.bottom) sheet.scrollTop += Math.max(0, Math.min(b.bottom - s.bottom + 8, n.top - s.top - 10));
  }
  // الاختيار بيملا كل الخانات، والمؤشر بيروح للكمية على طول
  function use(m) {
    const note = $('miNote');
    $('miName').value = m.name; $('miSpec').value = m.spec; $('miDesc').value = m.desc; $('miBrand').value = m.brand;
    if (!str(note.value) || note.value === autoNote) note.value = m.note;
    autoNote = m.note;
    $('miPrice').value = m.price > 0 && !$('miPriceField').classList.contains('hidden') ? m.price : '';
    unitTouched = true;
    setMatItemUnit(m.unit);
    cores = []; takeCores(); was = { spec: rule(), desc: descRule() };
    learn(); refresh();
    show('miSuggest', false);
    keep();
    $('miQty').focus(); $('miQty').select();
  }
  // اسم مكتوب بالإيد من خامات المهنة: وحدته بتتحط لوحدها (أسمنت ← شيكارة) طول ما مختارش وحدة
  function presetUnit(v) {
    const n = norm(v), hit = p => { const k = norm(p.n); return k === n || n.startsWith(k + ' ') || k.startsWith(n + ' '); };
    const p = n ? presets.filter(hit).sort((a, b) => b.n.length - a.n.length)[0] : null;
    return p ? p.u : 'عدد';
  }
  function onName(fromChip) {
    if (!unitTouched && !fromChip) { const u = presetUnit($('miName').value); if (u !== matItemUnit) setMatItemUnit(u); }
    swap(!fromChip); learn(); refresh(); suggest(); keep();
  }
  function keep() {
    const d = read(), known = !form && !!d.name && !!same(d);
    show('miKnown', known);
    show('miKeep', !form && !!d.name && !known);
  }
  function reset(m) {
    cores = []; autoNote = ''; unitTouched = editing = !!m;
    $('matItemSheet').classList.toggle('lib', !!form);
    $('matItemSheet').scrollTop = 0;
    show('miSuggest', false); show('miCount', false);
    show('miAgain', !m || !!form);
    if (form) heads(m); else $('miAgain').querySelector('span').textContent = 'حفظ وإضافة خامة تانية';
    $('miKeepBox').checked = settings.matLibAuto !== false;
    was = { spec: rule(), desc: descRule() };
    takeCores(); chips(); gather(); learn(); refresh(); keep();
  }
  function heads(m) {
    $('matItemTitle').textContent = m ? 'تعديل خامة في قايمتي' : 'خامة جديدة في قايمتي';
    $('saveMatItemBtn').textContent = m ? 'تحديث الخامة' : 'حفظ في القايمة';
    $('miAgain').querySelector('span').textContent = m ? 'ضيف مقاس أو وصف تاني' : 'حفظ وإضافة مقاس تاني';
    show('deleteMatItemBtn', !!m);
  }
  function edit(id) {
    const m = id ? byId(id) : null;
    form = { id: m ? m.id : null };
    $('miName').value = m ? m.name : ''; $('miBrand').value = m ? m.brand : ''; $('miSpec').value = m ? m.spec : ''; $('miDesc').value = m ? m.desc : ''; $('miNote').value = m ? m.note : '';
    $('miQty').value = 1; $('miPrice').value = m && m.price ? m.price : '';
    show('miPriceField', true); show('miLive', false);
    setMatItemUnit(m ? m.unit : 'عدد');
    reset(m);
    openOverlay('matItem');
  }
  // زرار «حفظ» في الفورم: لو مفتوح على القايمة بنحفظ هنا، ولو على كشف الصفحة بتكمّل حفظها العادي
  function saving(again) {
    if (!form) return false;
    const d = read(), id = form.id;
    if (!d.name) { showAppToast('⚠️ اكتب اسم الخامة أولاً'); return true; }
    const list = id ? [d] : combos(d);
    if (list.length > 1) list.forEach(x => { x.price = 0; });
    if (list.length > 60) showAppConfirm(`هيتحفظوا في قايمتك ${countWord(list.length, FORMS)} مرة واحدة. تكمّل؟`, () => store(list, id, again)); else store(list, id, again);
    return true;
  }
  function store(list, id, again) {
    const done = list.map(x => put(x, id)), added = done.filter(x => x.added);
    // وهو بيختار لكشف: اللي ضافه بيتعلّم عليه — إلا كذا ماركة لنفس الخامة، بيختار منهم بنفسه
    if (picking && !id && values('brand').length < 2) done.forEach(x => { if (!picked.has(x.m.id)) picked.set(x.m.id, 1); });
    persist(); render(); badge();
    if (again) {
      // من تعديل خامة: كل حاجة بتفضل مختارة، والجديد بيتزوّد عليها والموجود مش بيتكرر
      if (id) { form = { id: null }; editing = false; heads(null); $('matItemTitle').textContent = 'مقاس أو وصف تاني لنفس الخامة'; } else { cores = []; $('miSpec').value = ''; }
      $('miPrice').value = '';
      chips(); gather(); learn(); refresh(); updateMatItemLive();
      if (!id && !ready('spec').length) $('miSpec').focus(); else (isCable() ? $('miCoresField') : $('miSpec').closest('.field')).scrollIntoView({ block: 'start' });
    } else closeOverlay();
    showAppToast(id ? (again ? '✔️ اتحفظت — اختار المقاسات أو الأوصاف التانية' : '✔️ تم تحديث الخامة') : added.length > 1 ? `✔️ اتحفظ في قايمتك ${countWord(added.length, FORMS)}` : added.length ? `✔️ اتحفظت في قايمتك: ${title(added[0].m)}` : done.length > 1 ? 'الخامات دي موجودة في قايمتك' : 'الخامة دي موجودة في قايمتك');
  }
  function removing() {
    if (!form) return false;
    if (form.id) remove(form.id, closeOverlay);
    return true;
  }

  /* ---------------- الربط مع الكشف ---------------- */
  // خامة اتحفظت في كشف: لو في القايمة بيتحدّث سعرها، ولو جديدة بتتحفظ (لو المفتاح شغال)
  function onSave(it) {
    const m = same(it);
    if (m) { m.n++; if (it.price > 0) m.price = it.price; persist(); return ''; }
    if (!$('miKeepBox').checked) return '';
    put({ name: str(it.name), spec: str(it.spec), desc: str(it.desc), brand: str(it.brand), unit: it.unit, note: str(it.note), price: Math.max(0, Number(it.price) || 0) });
    persist(); badge();
    return ' واتحفظت في قايمتك';
  }
  function learnPrice(it) {
    const m = it.price > 0 ? same(it) : null;
    if (m && m.price !== it.price) { m.price = it.price; persist(); }
  }
  // اختار «أنا هجيبها»: الخامات اللي من غير سعر بيتحطلها آخر سعر من القايمة
  function fillPrices(l) {
    let n = 0;
    l.items.forEach(it => { const m = it.price > 0 ? null : same(it); if (m && m.price > 0) { it.price = m.price; n++; } });
    return n;
  }

  function init(o) {
    presets = o.presets; units = o.units; descs = o.descs || []; examples = { spec: o.ph, desc: o.descPh };
    build();
    OVERLAYS.matLib = {
      open: () => { $('libPage').classList.add('open'); $('libPage').scrollTop = 0; },
      close: () => { $('libPage').classList.remove('open'); picking = false; picked.clear(); badge(); }
    };
    $('openMatLib').onclick = () => open(false);
    $('libAdd').onclick = $('libPlus').onclick = () => edit(null);
    $('libDone').onclick = addPicked;
    $('libSearch').oninput = () => { shown = PAGE; render(); };
    $('libOld').onclick = e => { const b = e.target.closest('[data-old]'); if (b) takeOld(b.dataset.old === '1'); };
    $('libBox').onclick = e => {
      if (e.target.closest('[data-more]')) { shown += PAGE; render(); return; }
      const a = e.target.closest('[data-act]'), row = a && a.closest('.lib-row'), step = e.target.closest('.stepper');
      if (!row) return;
      // «−» والكمية 1 = شيل الاختيار
      if (step) { const b = e.target.closest('[data-step="-1"]'); if (b && !(parseFloat(step.querySelector('input').value) > 1)) { e.stopPropagation(); togglePick(row); } return; }
      if (a.dataset.act === 'edit') edit(row.dataset.id);
      else if (a.dataset.act === 'del') remove(row.dataset.id);
      else togglePick(row);
    };
    $('libBox').oninput = e => { const row = e.target.closest('.lib-row'); if (row && picked.has(row.dataset.id)) picked.set(row.dataset.id, parseFloat(e.target.value) || 0); };

    $('matChips').addEventListener('click', e => {
      const b = e.target.closest('.chip');
      if (!b) return;
      $('miName').value = b.dataset.name;
      setMatItemUnit(b.dataset.unit);
      onName(true);
    });
    $('miName').addEventListener('input', () => onName());
    $('miSuggest').addEventListener('pointerdown', e => e.preventDefault()); // الكيبورد مبيقفلش قبل ما الاختيار يتسجل (زي اقتراحات العملاء)
    $('miSuggest').addEventListener('click', e => { const b = e.target.closest('[data-lib]'), m = b && byId(b.dataset.lib); if (m) use(m); });
    const still = e => { if (e.target.closest('.chip')) e.preventDefault(); };   // الكيبورد يفضل زي ما هو
    Object.keys(PARTS).forEach(part => {
      $(PARTS[part].input).addEventListener('input', () => { refresh(); keep(); });
      $(PARTS[part].input).addEventListener('keydown', e => { if (e.key === 'Enter' && adding() && str(e.target.value)) { e.preventDefault(); another(part); } });
      $(PARTS[part].box).addEventListener('pointerdown', still);
      $(PARTS[part].box).addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) { if (b.classList.contains('u-add')) another(part); else pick(part, b.dataset.v); } });
    });
    // بعد شوية صغيرين: لو خرج من الخانة بدوسة على «حفظ» الزرار ميتحركش من تحت صباعه
    $('miSpec').addEventListener('change', () => setTimeout(() => { if (isCable() && !$('miCores').contains(document.activeElement)) { takeCores(); refresh(); keep(); } }, 200));
    $('miCores').addEventListener('pointerdown', still);
    $('miCores').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.n) tapCore(b.dataset.n); else takeCores();
      refresh(); keep();
      if (!b.classList.contains('u-add')) return;
      const w = $('miCores').querySelector('.u-new');
      $('miCores').querySelector('.u-add').classList.add('hidden'); w.classList.remove('hidden'); w.querySelector('input').focus();
    });
    $('miCores').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); refresh(); keep(); } });
    // والكيبورد مفتوح الشاشة بتقصر: الخانة بتطلع لفوق علشان اختياراتها تبان تحتها
    window.addEventListener('resize', () => {
      const a = document.activeElement, f = a && a.matches('#miSpec, #miDesc, #miBrand, #miCores input') && a.closest('.field');
      if (f && f.querySelector('.unit-chips:not(.hidden)')) f.scrollIntoView({ block: 'start' });
    });
    $('miKeepBox').onchange = e => { settings.matLibAuto = e.target.checked; saveSettings(); };
    $('miAgain').onclick = () => saveMatItem(true);
    chips(); badge();
  }

  window.MatLib = {
    init, open, badge, keep: lib, unitChips, cableText, spec: () => specs()[0] || '', saving, removing, onSave, learnPrice, fillPrices, find, all: lib,
    onOpen(it) { form = null; reset(it); },
    focusName() { $('miName').focus(); }
  };
})();
