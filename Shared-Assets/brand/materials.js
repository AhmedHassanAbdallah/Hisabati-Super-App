/*
 * أرزقي | Arzoqi — «قايمة خاماتي» (ملف واحد لكل الأقسام، وكل قسم ليه قايمته).
 *
 * الصنايعي بيسجّل كل خامة بيستخدمها مرة واحدة: الاسم، المقاس / المواصفات، الماركة، الوحدة، الملاحظة وآخر سعر.
 *  - وهو بيكتب كشف خامات: أول ما يكتب الاسم بتطلع تحته كل الخامات اللي بنفس الاسم من قايمته، والاختيار بيملا كل الخانات.
 *  - ومن الكشف نفسه يفتح القايمة ويختار كذا خامة بكمياتها مرة واحدة.
 *  - ووحدات كل مهنة متقسمة «وحدات العدّ» و«وحدات الكمية»، وأي وحدة ناقصة تتكتب.
 *
 * القايمة محفوظة جوه إعدادات القسم (settings.matLib) فبتفضل ماشية مع بيانات القسم زي أسعاره.
 * الملف بيستخدم دوال صفحة القسم بأساميها (نفسها في الكهرباء وفي المحرك الموحّد): settings, saveSettings, matLists, curMatList, openOverlay...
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
  let presets = [];          // خامات المهنة الجاهزة [{ n: الاسم, u: وحدته }]
  let units = [];            // وحدات المهنة
  let form = null;           // الفورم مفتوح على القايمة نفسها: { id } — أو null لو على كشف
  let unitTouched = false;   // اختار الوحدة بإيده
  let autoNote = '';         // الملاحظة اللي اتحطت من القايمة
  let picking = false;       // القايمة مفتوحة للاختيار لكشف
  let shown = 0;             // عدد الصفوف المعروضة في صفحة القايمة
  const PAGE = 80;
  const multi = new Set();   // كذا مقاس مرة واحدة (إضافة للقايمة)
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
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/\s+/g, ' ');
    if (memo.size > 5000) memo.clear();
    memo.set(s, r);
    return r;
  }
  // نفس الخامة = نفس الاسم والمقاس والماركة والوحدة («2» و«2 مم» مقاس واحد)
  const key = m => [m.name, matSpecText(m), m.brand, m.unit].map(norm).join('|');
  function clean(list) {
    const seen = new Set();
    return list.filter(m => m && typeof m === 'object' && str(m.name)).map(m => {
      let id = str(m.id).replace(/[^\w-]/g, '');
      while (!id || seen.has(id)) id = uid('m');
      seen.add(id);
      return { id, name: str(m.name), spec: str(m.spec), brand: str(m.brand), unit: str(m.unit) || 'عدد', note: str(m.note), price: Math.max(0, Number(m.price) || 0), n: Math.max(0, Math.round(Number(m.n)) || 0) };
    });
  }
  function lib() {
    const saved = settings.matLib;
    if (mem && saved === mem) return mem;
    const before = mem;
    index = null;
    mem = Array.isArray(saved) ? clean(saved) : [];
    // رجّع نسخة للقسم وهو فاتح: خاماته اللي كانت هنا بتفضل مع اللي في النسخة (زي النوتة والكشوفات)
    if (before) { const have = new Set(mem.map(key)); mem = clean(mem.concat(before.filter(m => !have.has(key(m))))); }
    if (mem.length || saved) settings.matLib = mem;
    return mem;
  }
  function persist() { settings.matLib = lib(); saveSettings(); }
  function look() {
    const all = lib();
    if (index) return index;
    const rows = all.map(m => { const name = norm(m.name); return { m, name, k: key(m), text: [name, norm(matSpecText(m)), norm(m.brand), norm(m.note)].join(' ') }; }).sort((a, b) => order(a.m, b.m));
    index = { rows, byKey: new Map(rows.map(x => [x.k, x.m])) };
    return index;
  }
  const byId = id => lib().find(m => m.id === id) || null;
  const same = it => look().byKey.get(key(it)) || null;
  function put(d, id) {
    const hit = same(d), twin = hit && hit.id !== id ? hit : null, cur = id ? byId(id) : null;
    index = null;
    if (cur) {
      Object.assign(cur, d);
      if (twin) { cur.n += twin.n; mem.splice(mem.indexOf(twin), 1); }
      return { m: cur, added: false };
    }
    if (twin) { if (d.note) twin.note = d.note; if (d.price > 0) twin.price = d.price; return { m: twin, added: false }; }
    const m = Object.assign({ id: uid('m'), n: 0 }, d);
    mem.push(m);
    return { m, added: true };
  }

  // 1.5 قبل 2 قبل 10، و1/2 قبل 3/4، والمقاسات المكتوبة كلام في الآخر
  function sizeOf(m) {
    const x = norm(m.spec).match(/^(\d+(?:\.\d+)?)(?:\/(\d+))?/);
    return x ? x[1] / (Number(x[2]) || 1) : Infinity;
  }
  function order(a, b) {
    const x = sizeOf(a), y = sizeOf(b);
    return collator.compare(a.name, b.name) || (x === y ? 0 : x < y ? -1 : 1) || collator.compare(a.spec, b.spec) || collator.compare(a.brand, b.brand);
  }
  // كل كلمة مكتوبة لازم تكون في الخامة، ولو byName أول كلمة لازم تكون في الاسم نفسه («سلك 3» ← سلك 3 مم)
  function find(text, byName) {
    const words = norm(text).split(' ').filter(Boolean), q = words.join(' ');
    const has = (h, w) => h.includes(w) || (w.length > 4 && w.startsWith('ال') && h.includes(w.slice(2)));
    const best = [[], [], [], []];   // نفس الاسم بالظبط، ثم اللي بيبدأ بيه، ثم أول كلمة جواه، ثم الباقي — وكل مجموعة مترتبة بالاسم والمقاس
    look().rows.forEach(({ m, name, text: all }) => {
      if ((byName && words.length && !has(name, words[0])) || !words.every(w => has(all, w))) return;
      best[!q || name === q ? 0 : name.startsWith(q) ? 1 : (' ' + name).includes(' ' + q) ? 2 : 3].push(m);
    });
    return best[0].concat(best[1], best[2], best[3]);
  }

  /* ---------------- الشكل ---------------- */
  const title = m => [m.name, matSpecText(m)].filter(Boolean).join(' ');
  const nameHTML = m => esc(m.name) + (m.spec ? ` <span class="lib-spec">${esc(matSpecText(m))}</span>` : '');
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
          <div class="field" id="libFind"><input type="search" id="libSearch" placeholder="ابحث بالاسم أو المقاس أو الماركة"></div>
          <div id="libBox"></div>
        </div>
        <div class="lib-bar hidden" id="libBar"><button type="button" class="btn btn-primary" id="libDone"></button></div>
      </div>`);
    // فورم الخامة: الاقتراحات تحت الاسم، ومفتاح الحفظ في القايمة، وحفظ وإضافة واحدة تانية
    const name = $('miName').closest('.field'), price = $('miPriceField');
    $('miQty').closest('.field').classList.add('lib-qty');
    name.insertAdjacentHTML('beforeend', '<div class="suggest hidden" id="miSuggest"></div>');
    $('miWireChips').insertAdjacentHTML('afterend', '<div class="hint lib-only hidden" id="miMulti"></div>');
    price.querySelector('label').classList.add('lib-hide');
    price.insertAdjacentHTML('afterbegin', `<label for="miPrice" class="lib-only">آخر سعر للوحدة (<span class="cur">${esc(CUR)}</span>) <span class="hint">(اختياري)</span></label>`);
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
    const have = look().byKey, out = new Map();
    matLists.forEach(l => l.items.forEach(it => {
      const k = key(it), x = out.get(k);
      if (have.has(k)) return;
      if (!x) out.set(k, { name: it.name, spec: it.spec, brand: it.brand, unit: it.unit, note: it.note, price: it.price });
      else { if (!(x.price > 0)) x.price = it.price; if (x.note !== it.note) x.note = ''; }
    }));
    return [...out.values()];
  }
  function takeOld(yes) {
    const list = oldOnes();
    settings.matLibOld = 1;
    if (yes) { list.forEach(m => mem.push(Object.assign({ id: uid('m'), n: 0 }, m))); index = null; }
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
    $('libBox').innerHTML = !all.length ? `<div class="card empty"><div class="big">${icon('layers')}</div><p>القايمة لسه فاضية.<br>سجّل كل خامة بتستخدمها بمقاسها وماركتها ووحدتها مرة واحدة، وبعدها أول ما تكتب اسمها في أي كشف تطلعلك وتختارها بضغطة.</p></div>`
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
      else l.items.push({ id: uid('i'), name: m.name, qty, unit: m.unit, brand: m.brand, spec: m.spec, note: m.note, price: me ? m.price : 0 });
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
      mem.splice(mem.indexOf(m), 1); index = null;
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

  /* ---------------- فورم الخامة (في الكشف أو في القايمة) ---------------- */
  const read = () => ({ name: str($('miName').value), spec: str($('miSpec').value), brand: str($('miBrand').value), unit: matItemUnit, note: str($('miNote').value), price: Math.max(0, num('miPrice')) });
  // أسامي خاماته الأول (الأكتر استخدامًا)، وبعدها خامات المهنة الجاهزة
  function chips() {
    const mine = new Map();
    lib().forEach(m => { const k = norm(m.name), x = mine.get(k) || { n: m.name, u: m.unit, c: 0 }; x.c += 1 + m.n; mine.set(k, x); });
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
    $('miName').value = m.name; $('miSpec').value = m.spec; $('miBrand').value = m.brand;
    if (!str(note.value) || note.value === autoNote) note.value = m.note;
    autoNote = m.note;
    $('miPrice').value = m.price > 0 && !$('miPriceField').classList.contains('hidden') ? m.price : '';
    unitTouched = true;
    setMatItemUnit(m.unit);
    updateMatItemForm();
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
    if (multi.size) { const now = [...$('miWireChips').querySelectorAll('.chip')].map(b => b.dataset.v); if ($('miWireChips').classList.contains('hidden') || [...multi].some(v => !now.includes(v))) { multi.clear(); $('miSpec').value = ''; } }
    marks(); suggest(); keep();
  }
  // إضافة للقايمة بكذا مقاس: اللي اختارهم من المقاسات الجاهزة، أو كتبهم وبينهم فاصلة (10، 16، 25) — وكل مقاس خامة لوحده
  function sizes() {
    if (!form || form.id) return [];
    if (multi.size) return [...multi];
    const v = str($('miSpec').value), p = v.split(/\s*،\s*|,\s+/).filter(Boolean);
    return p.length > 1 && (p.length > 2 || /[،,]\s/.test(v)) && p.every(x => /^[\d٠-٩]/.test(x)) ? [...new Set(p)] : [];
  }
  function marks() {
    const s = sizes(), n = s.length;
    $('miMulti').textContent = n > 1 ? `هيتحفظوا ${countWord(n, FORMS)} — كل مقاس لوحده.` : 'تقدر تختار كذا مقاس مرة واحدة، وكل مقاس بيتحفظ لوحده.';
    show('miMulti', n > 1 || (!!form && !form.id && !$('miWireChips').classList.contains('hidden')));
    if (form) show('miPriceField', n < 2);
    if (n) $('miWireChips').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', s.includes(b.dataset.v)));
  }
  function keep() {
    const d = read(), known = !form && !!d.name && !!same(d);
    show('miKnown', known);
    show('miKeep', !form && !!d.name && !known);
  }
  function reset(m) {
    multi.clear(); autoNote = ''; unitTouched = !!m;
    $('matItemSheet').classList.toggle('lib', !!form);
    $('matItemSheet').scrollTop = 0;
    show('miSuggest', false);
    show('miAgain', !m);
    $('miAgain').querySelector('span').textContent = form ? 'حفظ وإضافة مقاس تاني' : 'حفظ وإضافة خامة تانية';
    $('miKeepBox').checked = settings.matLibAuto !== false;
    chips(); marks(); keep();
  }
  function edit(id) {
    const m = id ? byId(id) : null;
    form = { id: m ? m.id : null };
    $('matItemTitle').textContent = m ? 'تعديل خامة في قايمتي' : 'خامة جديدة في قايمتي';
    $('saveMatItemBtn').textContent = m ? 'تحديث الخامة' : 'حفظ في القايمة';
    $('miName').value = m ? m.name : ''; $('miBrand').value = m ? m.brand : ''; $('miSpec').value = m ? m.spec : ''; $('miNote').value = m ? m.note : '';
    $('miQty').value = 1; $('miPrice').value = m && m.price ? m.price : '';
    show('miPriceField', true); show('miLive', false); show('deleteMatItemBtn', !!m);
    setMatItemUnit(m ? m.unit : 'عدد');
    updateMatItemForm();
    reset(m);
    openOverlay('matItem');
  }
  // زرار «حفظ» في الفورم: لو مفتوح على القايمة بنحفظ هنا، ولو على كشف الصفحة بتكمّل حفظها العادي
  function saving(again) {
    if (!form) return false;
    const d = read(), id = form.id;
    if (!d.name) { showAppToast('⚠️ اكتب اسم الخامة أولاً'); return true; }
    const all = sizes(), many = all.length > 1;
    const done = (many ? all : [d.spec]).map(spec => put(Object.assign({}, d, { spec, price: many ? 0 : d.price }), id)), added = done.filter(x => x.added).length;
    if (picking && !id) done.forEach(x => { if (!picked.has(x.m.id)) picked.set(x.m.id, 1); });
    persist(); render(); badge();
    if (again) {
      multi.clear(); $('miSpec').value = ''; $('miPrice').value = '';
      updateMatItemForm(); marks(); chips();
      if ($('miWireChips').classList.contains('hidden')) $('miSpec').focus();
    } else closeOverlay();
    showAppToast(id ? '✔️ تم تحديث الخامة' : added > 1 ? `✔️ اتحفظ في قايمتك ${countWord(added, FORMS)}` : added ? `✔️ اتحفظت في قايمتك: ${title(done[0].m)}` : 'الخامة دي موجودة في قايمتك');
    return true;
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
    put({ name: str(it.name), spec: str(it.spec), brand: str(it.brand), unit: it.unit, note: str(it.note), price: Math.max(0, Number(it.price) || 0) });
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
    presets = o.presets; units = o.units;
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
      updateMatItemForm();
      onName(true);
    });
    $('miName').addEventListener('input', () => onName());
    $('miSuggest').addEventListener('pointerdown', e => e.preventDefault()); // الكيبورد مبيقفلش قبل ما الاختيار يتسجل (زي اقتراحات العملاء)
    $('miSuggest').addEventListener('click', e => { const b = e.target.closest('[data-lib]'), m = b && byId(b.dataset.lib); if (m) use(m); });
    ['miSpec', 'miBrand', 'miNote'].forEach(id => $(id).addEventListener('input', () => { if (id === 'miSpec') multi.clear(); marks(); keep(); }));
    // إضافة للقايمة: كذا مقاس مرة واحدة
    $('miWireChips').addEventListener('click', e => {
      const b = e.target.closest('.chip');
      if (!b) return;
      if (!form || form.id) { setTimeout(keep, 0); return; }
      e.stopImmediatePropagation();
      if (!multi.size) { const v = str($('miSpec').value), s = sizes(); (s.length ? s : /^[\d٠-٩]/.test(v) ? [v] : []).forEach(x => multi.add(x)); }   // المقاسات المكتوبة بتفضل مع المختارة
      if (multi.has(b.dataset.v)) multi.delete(b.dataset.v); else multi.add(b.dataset.v);
      $('miSpec').value = [...multi].join('، ');
      updateMatItemForm(); marks();
    }, true);
    $('miKeepBox').onchange = e => { settings.matLibAuto = e.target.checked; saveSettings(); };
    $('miAgain').onclick = () => saveMatItem(true);
    chips(); badge();
  }

  window.MatLib = {
    init, open, badge, keep: lib, unitChips, saving, removing, onSave, learnPrice, fillPrices, find, all: lib,
    onOpen(it) { form = null; reset(it); },
    focusName() { $('miName').focus(); }
  };
})();
