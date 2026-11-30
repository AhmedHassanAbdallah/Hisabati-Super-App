/*
 * أرزقي — الواجهة الرئيسية
 *
 * كل قسم بيتفتح كمستند كامل جوه <iframe> من فولدره في Trade-Modules/ (نفس الأصل).
 * الواجهة دي ما بتعدلش أي ملف من ملفات الأقسام ولا بتحقن كود جواها.
 * بيانات الأقسام بتتقرا/تتكتب بس لما المستخدم يطلب نسخة احتياطية أو استرجاع (backup.js).
 *
 * زرار الرجوع: الأقسام بتستخدم history.pushState لنوافذها، والـ iframe بيشارك سجل التنقل
 * مع الصفحة. فبنضيف خطوة {hs:'app'} عند فتح القسم، وخطوة {hs:'layer'} عند فتح القائمة أو الحساب.
 */
(function () {
  'use strict';

  const LAUNCHER_VERSION = '2.1.0'; // داخلي بس — مش بيظهر للمستخدم
  const LAST_KEY = 'hisabati_super_last_v1';
  const THEME_KEY = 'hisabati_super_theme_v1';
  const TRADES = window.HISABATI_TRADES || [];
  const CFG = window.HISABATI_CONFIG || {};
  const Cloud = window.HisabatiCloud;
  const Backup = window.HisabatiBackup;

  const $ = id => document.getElementById(id);
  const byId = id => TRADES.find(t => t.id === id) || null;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (n, cls) => `<svg${cls ? ` class="${cls}"` : ''} aria-hidden="true"><use href="#i-${n}"/></svg>`;

  const tradeBase = t => new URL('../Trade-Modules/' + t.dir + '/', location.href).href;
  const tradeIcon = t => '../Trade-Modules/' + t.dir + '/icons/icon-192.png';
  const initial = t => esc(t.name.replace(/^ال/, '').slice(0, 1));

  // جوه تطبيق الأندرويد المستقل: كل قسم بيتفتح كصفحة كاملة (مش iframe) علشان طباعة أندرويد
  // تطبع فاتورة القسم نفسها، والتطبيق بيعرض شريط "كل المهن" بشكل أصلي فوقها.
  const NATIVE_APP = !!(window.HisabatiNative && typeof window.HisabatiNative.isNative === 'function' && window.HisabatiNative.isNative());

  let current = null;   // القسم المفتوح
  let frame = null;     // الـ iframe الحالي
  let homing = null;    // حالة الرجوع للرئيسية (لو شغالة)

  /* ================= رسائل وتأكيد ================= */
  let toastTimer = 0;
  function toast(msg, ms) {
    const t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2800);
  }
  let confirmResolve = null;
  function ask(title, text, yesLabel, danger) {
    $('confirmTitle').textContent = title;
    $('confirmText').textContent = text || '';
    const yes = $('confirmYes');
    yes.textContent = yesLabel || 'تمام';
    yes.className = 'btn ' + (danger ? 'danger' : 'primary');
    $('confirm').hidden = false;
    setTimeout(() => yes.focus(), 30);
    return new Promise(res => { confirmResolve = res; });
  }
  function answer(v) { if (!confirmResolve) return; const r = confirmResolve; confirmResolve = null; $('confirm').hidden = true; r(v); }
  $('confirmYes').addEventListener('click', () => answer(true));
  $('confirmNo').addEventListener('click', () => answer(false));
  $('confirm').addEventListener('click', e => { if (e.target === $('confirm')) answer(false); });

  /* ================= التنسيق ================= */
  const fmtDate = iso => { try { return new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)); } catch (e) { return iso; } };
  function ago(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (!isFinite(s)) return '';
    const rtf = new Intl.RelativeTimeFormat('ar', { numeric: 'auto' });
    if (s < 60) return 'دلوقتي';
    if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
    if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
    return rtf.format(-Math.round(s / 86400), 'day');
  }
  const fmtSize = b => b < 1024 ? b + ' بايت' : b < 1048576 ? (b / 1024).toFixed(0) + ' ك.ب' : (b / 1048576).toFixed(1) + ' م.ب';
  function greeting() {
    const h = new Date().getHours();
    const part = h >= 4 && h < 12 ? 'صباح الخير' : 'مساء الخير';
    // اسم الصنايعي من «بيانات الصنايعي» الأول، وإلا الاسم الأول من حساب جوجل
    const pn = String(getProfile().name || '').trim();
    const acc = Cloud.account();
    const first = pn ? (pn.length > 28 ? pn.slice(0, 28) + '…' : pn) : acc ? (acc.given || String(acc.name || '').split(' ')[0]) : '';
    return first ? `${part} يا ${first} 👋` : `${part} 👋`;
  }

  /* ================= الرئيسية ================= */
  function renderHome() {
    $('greet').textContent = greeting();
    renderAccountBtn();
    renderMyTrade();
    renderResume();
    renderProfileCard();
    renderGrid();
    renderCloudCard();
  }

  function renderAccountBtn() {
    const acc = Cloud.account();
    const b = $('accountBtn');
    b.classList.toggle('signed', !!acc);
    b.innerHTML = acc && acc.picture
      ? `<img src="${esc(acc.picture)}" alt="" referrerpolicy="no-referrer">`
      : icon('user');
    b.setAttribute('aria-label', acc ? `حسابي: ${acc.name}` : 'تسجيل الدخول والنسخ الاحتياطي');
  }

  function renderResume() {
    const t = byId(lsGet(LAST_KEY));
    const r = $('resumeCard');
    if (!t || !t.available) { r.hidden = true; return; }
    r.hidden = false;
    r.style.setProperty('--c', t.color);
    r.dataset.resume = t.id;
    r.innerHTML = `<img src="${esc(tradeIcon(t))}" alt="">
      <span class="resume-text"><small>كمّل شغلك في</small><strong>قسم ${esc(t.name)}</strong></span>
      <span class="go">${icon('arrow')}</span>`;
  }

  function renderGrid() {
    const last = lsGet(LAST_KEY);
    $('tradeGrid').innerHTML = TRADES.map((t, i) => {
      const style = `--c:${esc(t.color)};--i:${i}`;
      if (!t.available) {
        return `<button class="trade" type="button" disabled style="${style}" aria-disabled="true">
          <div class="trade-icon" aria-hidden="true">${initial(t)}</div>
          <div class="trade-name">${esc(t.name)}</div>
          <div class="trade-desc">قسم جديد في الطريق</div>
          <div class="trade-foot"><span class="pill">قريباً</span></div>
        </button>`;
      }
      return `<button class="trade" type="button" data-trade="${esc(t.id)}" style="${style}">
        <div class="trade-icon"><img src="${esc(tradeIcon(t))}" alt="" width="56" height="56" loading="lazy"></div>
        <div class="trade-name">${esc(t.name)}</div>
        <div class="trade-desc">${esc(t.desc)}</div>
        <div class="trade-foot">
          ${last === t.id ? '<span class="pill last">آخر استخدام</span>' : '<span></span>'}
          <span class="go">${icon('arrow')}</span>
        </div>
      </button>`;
    }).join('');
  }

  function renderCloudCard() {
    const acc = Cloud.account();
    const c = $('cloudCard');
    if (!acc) {
      c.innerHTML = `<div class="cloud-top">
          <div class="cloud-ic">${icon('cloud-up')}</div>
          <div class="cloud-text"><strong>احفظ شغلك على جوجل درايف</strong>
          <span>سجّل بحساب جوجل وخد نسخة احتياطية من كل الأقسام، ورجّعها في أي وقت أو على أي موبايل.</span></div>
        </div>
        <div class="cloud-actions"><button class="btn-google" type="button" data-act="signin">${icon('google')} تسجيل الدخول بحساب جوجل</button></div>`;
      if (openLayerName() === 'settings') renderSettings();
      return;
    }
    const last = Cloud.lastBackupAt();
    const st = autoState(), on = st.on !== false;
    // آخر مرة اتأكدنا إن مفيش تغيير من بعد آخر نسخة = البيانات متأمنة لحد الوقت ده
    const safeAt = Math.max(last ? new Date(last).getTime() : 0, st.checkedAt ? new Date(st.checkedAt).getTime() : 0);
    const stale = !safeAt || (Date.now() - safeAt) > 3 * 86400000;
    const unchanged = on && st.checkedAt && last && new Date(st.checkedAt) > new Date(last);
    const autoNote = !on ? 'مقفول — النسخ بإيدك بس'
      : st.waiting === 'web' ? 'بيشتغل لوحده في تطبيق أرزقي على الموبايل — هنا دوس «نسخة دلوقتي»'
      : 'نسخة كل يوم لوحدها لما تفتح التطبيق، لو فيه تغيير';
    c.innerHTML = `<div class="cloud-top">
        <div class="cloud-ic">${acc.picture ? `<img src="${esc(acc.picture)}" alt="" referrerpolicy="no-referrer">` : icon('user')}</div>
        <div class="cloud-text"><strong>${esc(acc.name)}</strong>
        <span class="${stale ? 'warn' : ''}">${last ? 'آخر نسخة احتياطية ' + esc(ago(last)) + (unchanged ? ' · مفيش تغيير من بعدها' : '') : 'لسه ما عملتش نسخة احتياطية من الجهاز ده'}</span></div>
      </div>
      <label class="auto-row"><span class="auto-text"><strong>${icon('cloud-up')} نسخ احتياطي تلقائي</strong><small>${esc(autoNote)}</small></span>
        <input type="checkbox" data-act="auto-toggle"${on ? ' checked' : ''} aria-label="نسخ احتياطي تلقائي كل يوم"></label>
      <div class="cloud-actions">
        <button class="btn primary" type="button" data-act="backup">${icon('cloud-up')} نسخة دلوقتي</button>
        <button class="btn ghost" type="button" data-act="open-account">${icon('cloud-down')} النسخ المحفوظة</button>
      </div>`;
    if (openLayerName() === 'settings') renderSettings();
  }

  /* ================= فتح القسم ================= */
  function openTrade(id, opts) {
    const push = !opts || opts.push !== false;
    const t = byId(id);
    if (!t || !t.available) return;
    if (NATIVE_APP) { lsSet(LAST_KEY, t.id); location.href = tradeBase(t); return; }
    if (current && current.id === id && frame) { showRunner(); return; }

    destroyFrame();
    current = t;
    if (push) history.pushState({ hs: 'app', id: t.id }, '', '#' + t.id);

    $('barName').textContent = t.name;
    $('barIcon').src = tradeIcon(t);
    document.title = t.full;
    $('frameError').hidden = true;
    $('frameLoading').hidden = false;

    // iframe جديد لكل فتح (التحميل الأول لـ iframe جديد ما بيضيفش خطوة في سجل الرجوع)
    frame = document.createElement('iframe');
    frame.title = t.full;
    frame.setAttribute('allow', 'clipboard-read; clipboard-write; web-share; fullscreen');
    frame.addEventListener('load', onFrameLoad);
    frame.src = tradeBase(t);
    $('frameHost').appendChild(frame);

    showRunner();
    lsSet(LAST_KEY, t.id);
  }

  function onFrameLoad() {
    if (!frame) return;
    let ok = false;
    try {
      const d = frame.contentDocument;
      ok = !!(d && d.body && d.URL && d.URL !== 'about:blank' && d.body.childElementCount > 0);
    } catch (e) { ok = false; } // صفحة خطأ المتصفح (أوفلاين) بتبقى من أصل مختلف
    $('frameLoading').hidden = true;
    $('frameError').hidden = ok;
    if (homing) homing.onStep();
    else if (ok) attachFramePop();
  }

  // بنسمع (من غير ما نعدل حاجة) على رجوع جوه القسم — بنحتاجه بس وقت الرجوع للرئيسية
  function attachFramePop() {
    try { frame.contentWindow.addEventListener('popstate', () => { if (homing) homing.onStep(); }); } catch (e) {}
  }

  function showRunner() { $('runner').hidden = false; document.body.dataset.view = 'app'; }

  function destroyFrame() {
    if (frame) { frame.removeEventListener('load', onFrameLoad); frame.remove(); frame = null; }
  }

  function closeTrade() {
    destroyFrame();
    finishHoming();
    const was = current;
    current = null;
    $('runner').hidden = true;
    document.body.dataset.view = 'home';
    document.title = 'أرزقي | Arzoqi — لحسابات المصنعية';
    renderHome();
    if (was) { const b = document.querySelector(`[data-trade="${was.id}"]`); if (b) b.focus({ preventScroll: true }); }
  }

  /* ================= الرجوع للرئيسية ================= */
  function frameDepth() {
    try {
      const nav = frame && frame.contentWindow && frame.contentWindow.navigation;
      if (nav && nav.currentEntry && typeof nav.currentEntry.index === 'number' && nav.currentEntry.index >= 0) return nav.currentEntry.index;
    } catch (e) {}
    return null;
  }

  function goHome() {
    if (!current) return;
    const st = history.state;
    if (!st || st.hs !== 'app') { closeTrade(); return; }
    if (homing) return;
    $('runner').hidden = true;
    document.body.dataset.view = 'home';

    const depth = frameDepth();
    let steps = 0;
    const stepBack = () => {
      if (!homing) return;
      if (++steps > 80) { closeTrade(); return; }
      clearTimeout(homing.timer);
      homing.timer = setTimeout(() => { if (homing) closeTrade(); }, 1500);
      history.back();
    };
    homing = { timer: 0, onStep() { setTimeout(() => { if (homing && history.state && history.state.hs === 'app') stepBack(); }, 0); } };
    if (depth !== null) {
      homing.timer = setTimeout(() => { if (homing) closeTrade(); }, 2000);
      history.go(-(depth + 1));
    } else {
      stepBack();
    }
  }
  function finishHoming() { if (homing) { clearTimeout(homing.timer); homing = null; } }

  /* ================= الطبقات: القائمة والحساب ================= */
  const LAYERS = { menu: 'drawer', account: 'accountSheet', profile: 'profileSheet', settings: 'settingsSheet', dev: 'devSheet', trade: 'tradeSheet', prices: 'pricesSheet' };
  let layerReturnFocus = null;
  function openLayerName() { for (const [n, id] of Object.entries(LAYERS)) if ($(id).classList.contains('open')) return n; return null; }
  function showLayer(name) {
    if (openLayerName() === name) return;
    hideLayers(true);
    const el = $(LAYERS[name]);
    if (!layerReturnFocus) layerReturnFocus = document.activeElement;
    el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
    document.body.classList.add('locked');
    if (name === 'menu') $('menuBtn').setAttribute('aria-expanded', 'true');
    if (name === 'account') renderAccountSheet();
    if (name === 'profile') fillProfileForm();
    if (name === 'settings') renderSettings();
    if (name === 'dev') renderDev();
    if (name === 'trade') renderTradePick();
    if (name === 'prices') renderPrices();
    setTimeout(() => { const b = el.querySelector('[data-close]:not(.layer-backdrop)'); if (b) b.focus(); }, 60);
  }
  function hideLayers(keepFocus) {
    let had = false;
    for (const id of Object.values(LAYERS)) { const el = $(id); if (el.classList.contains('open')) { had = true; el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); } }
    $('menuBtn').setAttribute('aria-expanded', 'false');
    document.body.classList.remove('locked');
    if (had && !keepFocus && layerReturnFocus && layerReturnFocus.focus) { layerReturnFocus.focus(); layerReturnFocus = null; }
  }
  // فتح طبقة بيضيف خطوة في سجل الرجوع علشان زرار الرجوع في الموبايل يقفلها
  // (stack: طبقة فوق الإعدادات — الرجوع منها بيرجّع للإعدادات مش للرئيسية)
  function openLayer(name, stack) {
    if (current) return;
    if (history.state && history.state.hs === 'layer' && !stack) history.replaceState({ hs: 'layer', layer: name }, '', location.pathname + location.search);
    else history.pushState({ hs: 'layer', layer: name }, '', location.pathname + location.search);
    showLayer(name);
  }
  function closeLayer() {
    if (history.state && history.state.hs === 'layer') history.back();
    else hideLayers();
  }
  ['drawer', 'accountSheet', 'profileSheet', 'settingsSheet', 'devSheet', 'tradeSheet', 'pricesSheet'].forEach(id => $(id).addEventListener('click', e => { if (e.target.closest('[data-close]')) closeLayer(); }));

  window.addEventListener('popstate', e => {
    const s = e.state;
    if (confirmResolve) answer(false);
    if (resetResolve) resetAnswer(false);
    if (s && s.hs === 'layer') { if (!current && LAYERS[s.layer]) showLayer(s.layer); return; }
    hideLayers();
    if (s && s.hs === 'app') {
      if (homing) return;
      if (!current || current.id !== s.id) openTrade(s.id, { push: false });
      else showRunner();
    } else {
      closeTrade();
    }
  });

  // تغيير الرابط يدوياً أو من اختصار وهو مفتوح: Main-App/#plumbing
  window.addEventListener('hashchange', () => {
    if (homing) return;
    const id = decodeURIComponent(location.hash.slice(1));
    const t = byId(id);
    if (t && t.available) {
      if (!current || current.id !== id) { hideLayers(true); history.replaceState({ hs: 'app', id }, '', '#' + id); openTrade(id, { push: false }); }
    } else if (!id && current) {
      history.replaceState({ hs: 'home' }, '', location.pathname + location.search);
      closeTrade();
    }
  });

  /* ================= القائمة ================= */
  function renderDrawer() {
    $('drawerTrades').innerHTML = TRADES.map(t => {
      const style = `--c:${esc(t.color)}`;
      if (!t.available) {
        return `<div class="dt soon" style="${style}"><div class="dt-sum">
          <div class="dt-icon" aria-hidden="true">${initial(t)}</div>
          <div class="dt-text"><strong>${esc(t.name)}</strong><small>${esc(t.about)}</small></div>
          <span class="soon-tag">قريباً</span></div></div>`;
      }
      return `<details class="dt" style="${style}">
        <summary>
          <div class="dt-icon"><img src="${esc(tradeIcon(t))}" alt="" width="40" height="40" loading="lazy"></div>
          <div class="dt-text"><strong>${esc(t.name)}</strong><small>${esc(t.desc)}</small></div>
          ${icon('chev', 'dt-chev')}
        </summary>
        <div class="dt-body">
          <p>${esc(t.about)}</p>
          <ul>${t.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
          <button class="dt-open" type="button" data-open="${esc(t.id)}">افتح قسم ${esc(t.name)}</button>
        </div>
      </details>`;
    }).join('');
  }
  $('drawer').addEventListener('click', e => {
    const go = e.target.closest('[data-goto]');
    if (go) {
      if (go.dataset.goto === 'account') { openLayer('account'); return; }
      if (go.dataset.goto === 'profile') { openLayer('profile'); return; }
      if (go.dataset.goto === 'settings') { openLayer('settings'); return; }
      if (go.dataset.goto === 'dev') {
        closeLayer();
        setTimeout(() => { const d = document.querySelector('.dev-card'); d.scrollIntoView({ behavior: 'smooth', block: 'center' }); d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash'); }, 300);
      }
      return;
    }
    const b = e.target.closest('[data-open]');
    if (!b) return;
    const id = b.dataset.open;
    // خطوة القائمة بتتبدل بخطوة القسم: الرجوع من القسم يروح للرئيسية على طول
    if (history.state && history.state.hs === 'layer') history.replaceState({ hs: 'app', id }, '', '#' + id);
    else history.pushState({ hs: 'app', id }, '', '#' + id);
    layerReturnFocus = null;
    hideLayers(true);
    openTrade(id, { push: false });
  });

  /* ================= الحساب والنسخ الاحتياطي ================= */
  let backups = null;          // null = لسه ما اتحملتش
  let backupsState = 'idle';   // idle | loading | error
  let busy = false;

  function cloudError(e) {
    const m = String(e && e.message || e);
    if (m === 'not-configured') return 'تسجيل الدخول بجوجل هيتفعّل قريباً.';
    if (m === 'android-not-configured') return 'تسجيل الدخول بجوجل لسه بيتجهز على تطبيق الأندرويد.';
    if (m === 'auth-failed' || m === 'native-failed' || m === 'consent-required') return 'ما قدرناش نسجّل الدخول بجوجل — جرّب تاني.';
    if (m === 'offline' || /Failed to fetch|NetworkError/.test(m)) return 'مفيش إنترنت — اتأكد من الاتصال وجرّب تاني.';
    if (m === 'drive-not-granted') return 'لازم توافق على صلاحية جوجل درايف علشان نقدر نحفظ النسخة.';
    if (m === 'popup_closed' || m === 'access_denied' || m === 'popup_failed_to_open') return 'اتلغى تسجيل الدخول.';
    if (m === 'auth-expired') return 'الجلسة خلصت — دوس تاني علشان تكمّل.';
    if (m === 'not-a-hisabati-backup' || /^foreign-|^bad-value|newer-format/.test(m)) return 'الملف ده مش نسخة احتياطية سليمة من أرزقي.';
    if (/QuotaExceeded/i.test(m)) return 'مساحة التخزين على الجهاز مش كفاية.';
    return 'حصلت مشكلة — جرّب تاني.';
  }

  async function doSignIn() {
    if (!Cloud.isConfigured()) { toast('تسجيل الدخول بجوجل هيتفعّل قريباً.'); return; }
    if (busy) return; busy = true;
    try {
      const acc = await Cloud.signIn();
      toast(`أهلاً يا ${acc.given || acc.name} — اتسجل دخولك ✓`);
      saveAuto({ waiting: '' });
      renderHome();
      backups = null;
      if (openLayerName() === 'account') renderAccountSheet();
      await loadBackups(true);
      // جهاز جديد ومفيش بيانات عليه + فيه نسخة على درايف → نعرض الاسترجاع
      if (!Backup.hasLocalData() && backups && backups.length) {
        busy = false;
        const b = backups[0];
        if (await ask('لقينا نسخة احتياطية', `فيه نسخة محفوظة على حسابك من ${fmtDate(b.createdTime)}.\nتحب ترجعها على الجهاز ده دلوقتي؟`, 'رجّعها')) await doRestore(b.id, true);
      }
    } catch (e) { toast(cloudError(e)); }
    finally { busy = false; }
  }

  async function doBackup() {
    if (busy) return; busy = true;
    const tokenP = Cloud.requestToken(); // جوه الضغطة
    setBusyButtons(true);
    try {
      await tokenP;
      toast('بنجهز النسخة…', 8000);
      const snap = await Backup.collect();
      if (!Backup.totalItems(snap)) { toast('لسه مفيش بيانات في أي قسم علشان نحفظها.'); return; }
      await Cloud.uploadBackup(snap);
      saveAuto({ hash: fingerprint(snap), checkedAt: snap.createdAt, waiting: '' });
      toast('اتحفظت نسخة احتياطية على جوجل درايف ✓');
      backups = null;
      renderCloudCard();
      if (openLayerName() === 'account') await loadBackups(true);
    } catch (e) { toast(cloudError(e)); }
    finally { busy = false; setBusyButtons(false); }
  }

  /* ---------- النسخ الاحتياطي التلقائي ----------
     لو مسجل دخول والمفتاح شغال: نسخة واحدة في اليوم، في الخلفية، لو البيانات اتغيرت من آخر نسخة.
     بيحتفظ بآخر 10 نسخ تلقائية من الجهاز ده ويمسح الأقدم (النسخ اليدوية ما بتتمسحش).
     لو مفيش نت أو جوجل محتاجة موافقة: من غير أي رسالة، ونحاول تاني الفتحة الجاية. */
  const AUTO_KEY = 'hisabati_super_auto_v1';
  const AUTO_KEEP = 10;
  const AUTO_RECHECK = 6 * 3600000; // لو اتأكدنا إن مفيش تغيير، ما نعيدش الفحص قبل 6 ساعات
  function autoState() { try { return JSON.parse(lsGet(AUTO_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function saveAuto(patch) { lsSet(AUTO_KEY, JSON.stringify(Object.assign(autoState(), patch))); }
  function fingerprint(snap) {
    const s = JSON.stringify([snap.localStorage, snap.indexedDB || {}]);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + '.' + s.length;
  }
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  let autoRunning = false;
  async function autoBackup() {
    if (autoRunning || busy || !Cloud.account() || !Cloud.isConfigured()) return;
    const st = autoState();
    if (st.on === false) return;
    if (navigator.onLine === false) return;
    const last = Cloud.lastBackupAt();
    if (last && sameDay(last, Date.now())) return;                       // فيه نسخة النهارده
    if (st.checkedAt && Date.now() - new Date(st.checkedAt).getTime() < AUTO_RECHECK && sameDay(st.checkedAt, Date.now())) return;
    autoRunning = true;
    try {
      const snap = await Backup.collect();
      if (!Backup.totalItems(snap)) return;
      const fp = fingerprint(snap);
      if (fp === st.hash) { saveAuto({ checkedAt: new Date().toISOString(), waiting: '' }); renderCloudCard(); return; }
      try { await Cloud.silentToken(); }
      catch (e) { if (String(e && e.message) === 'needs-interaction') { saveAuto({ waiting: 'web' }); renderCloudCard(); } return; }
      if (busy) return;
      busy = true; // زرار «نسخة دلوقتي» يستنى لحد ما النسخة التلقائية تخلص
      try {
        await Cloud.uploadBackup(snap, { auto: true });
        saveAuto({ hash: fp, checkedAt: snap.createdAt, waiting: '' });
        try { await Cloud.pruneAuto(AUTO_KEEP); } catch (e) {}
      } finally { busy = false; }
      backups = null;
      renderCloudCard();
      if (openLayerName() === 'account') renderAccountSheet();
    } catch (e) { /* من غير رسايل — هنحاول الفتحة الجاية */ }
    finally { autoRunning = false; }
  }

  async function doRestore(id, skipAsk) {
    const b = (backups || []).find(x => x.id === id);
    if (!skipAsk) {
      const ok = await ask('استرجاع النسخة؟', `هترجع بيانات كل الأقسام زي ما كانت يوم ${b ? fmtDate(b.createdTime) : ''}.\nبياناتك الحالية هتتحفظ على الجهاز الأول، وتقدر تتراجع في أي وقت.`, 'استرجاع');
      if (!ok) return;
    }
    if (busy) return; busy = true;
    try {
      await Cloud.requestToken();
      toast('بنحمّل النسخة…', 15000);
      const snap = await Cloud.downloadBackup(id);
      if (current) closeTrade();
      await Backup.restore(snap);
      toast('اترجعت بياناتك ✓ — بنعيد التشغيل…', 4000);
      setTimeout(() => location.reload(), 900);
    } catch (e) { toast(cloudError(e)); busy = false; }
  }

  async function doDelete(id) {
    const b = (backups || []).find(x => x.id === id);
    if (!(await ask('حذف النسخة؟', `نسخة ${b ? fmtDate(b.createdTime) : ''} هتتمسح من جوجل درايف نهائياً.`, 'احذف', true))) return;
    if (busy) return; busy = true;
    try {
      await Cloud.requestToken();
      await Cloud.deleteBackup(id);
      backups = (backups || []).filter(x => x.id !== id);
      toast('اتمسحت النسخة');
      renderAccountSheet();
    } catch (e) { toast(cloudError(e)); }
    finally { busy = false; }
  }

  async function doUndo() {
    if (!(await ask('تتراجع عن آخر استرجاع؟', 'هترجع بياناتك زي ما كانت قبل آخر مرة رجّعت فيها نسخة.', 'تراجع'))) return;
    try {
      if (current) closeTrade();
      await Backup.undoLastRestore();
      toast('رجعت بياناتك زي ما كانت ✓', 4000);
      setTimeout(() => location.reload(), 900);
    } catch (e) { toast(cloudError(e)); }
  }

  async function doSignOut() {
    if (!(await ask('تسجيل الخروج؟', 'بياناتك على الجهاز والنسخ اللي على درايف هيفضلوا زي ما هم.', 'خروج'))) return;
    Cloud.signOut();
    backups = null;
    toast('اتسجل خروجك');
    renderHome();
    renderAccountSheet();
  }

  async function loadBackups(force) {
    if (!Cloud.account()) return;
    if (!force && backups) return;
    backupsState = 'loading'; renderAccountSheet();
    try {
      await Cloud.requestToken();
      backups = await Cloud.listBackups();
      backupsState = 'idle';
    } catch (e) { backupsState = 'error'; backups = null; toast(cloudError(e)); }
    renderAccountSheet();
  }

  function setBusyButtons(on) {
    document.querySelectorAll('[data-act="backup"]').forEach(b => { b.disabled = on; });
  }

  async function renderAccountSheet() {
    const body = $('accountBody');
    const acc = Cloud.account();
    const privacy = `<p class="fine">${icon('shield')} أرزقي | Arzoqi بيوصل بس للملفات اللي هو بيعملها على درايف بتاعك، ومفيش أي سيرفر بيشوف بياناتك. <a href="./privacy.html">سياسة الخصوصية</a></p>`;
    if (!acc) {
      body.innerHTML = `<div class="about">
          <h2>احفظ شغلك على جوجل درايف</h2>
          <p>سجّل بحساب جوجل وخد نسخة احتياطية من بيانات كل الأقسام: الفواتير، العملاء، المشروعات، الخامات، العمال والصور. تقدر ترجّعها في أي وقت، أو على موبايل جديد.</p>
        </div>
        <div class="sheet-actions"><button class="btn-google" type="button" data-act="signin">${icon('google')} تسجيل الدخول بحساب جوجل</button></div>
        ${privacy}`;
      return;
    }
    let list;
    if (backupsState === 'loading') list = `<div class="loading-row"><div class="spinner sm"></div> بنجيب النسخ من درايف…</div>`;
    else if (backupsState === 'error') list = `<div class="empty">ما قدرناش نجيب النسخ.<br><button class="btn ghost" type="button" data-act="load">${icon('cloud-down')} جرّب تاني</button></div>`;
    else if (!backups) list = `<div class="empty">النسخ الاحتياطية محفوظة على جوجل درايف.<br><button class="btn ghost" type="button" data-act="load">${icon('cloud-down')} اعرض النسخ المحفوظة</button></div>`;
    else if (!backups.length) list = `<div class="empty">لسه مفيش نسخ احتياطية على حسابك.<br>اعمل أول نسخة دلوقتي ☝️</div>`;
    else list = `<div class="bk-list">${backups.map((b, i) => `<div class="bk" style="--i:${i}">
          <div class="bk-ic">${icon('doc')}</div>
          <div class="bk-text"><strong>${esc(fmtDate(b.createdTime))}${b.auto ? ' <span class="bk-auto">تلقائية</span>' : ''}</strong>
          <small>${esc(ago(b.createdTime))}${b.device ? ' · ' + esc(b.device) : ''}${b.items ? ' · ' + b.items + ' عنصر' : ''} · ${esc(fmtSize(b.size))}</small></div>
          <button class="bk-btn" type="button" data-restore="${esc(b.id)}">استرجاع</button>
          <button class="bk-del" type="button" data-delete="${esc(b.id)}" aria-label="حذف النسخة">${icon('trash')}</button>
        </div>`).join('')}</div>`;
    let undo = '';
    try { if (await Backup.loadSafety()) undo = `<div class="undo-box">${icon('undo')}<span>عندك نسخة من بياناتك قبل آخر استرجاع.</span><button class="bk-btn" type="button" data-act="undo">تراجع</button></div>`; } catch (e) {}
    body.innerHTML = `<div class="profile">
        ${acc.picture ? `<img src="${esc(acc.picture)}" alt="" referrerpolicy="no-referrer">` : `<div class="ph">${esc(String(acc.name || '?').slice(0, 1))}</div>`}
        <div class="profile-text"><strong>${esc(acc.name)}</strong><span>${esc(acc.email)}</span></div>
        <button class="icon-plain" type="button" data-act="signout" aria-label="تسجيل الخروج">${icon('logout')}</button>
      </div>
      <div class="sheet-actions"><button class="btn primary" type="button" data-act="backup">${icon('cloud-up')} نسخة احتياطية دلوقتي</button></div>
      ${undo}
      <div class="list-head"><h3>النسخ المحفوظة على درايف</h3>${backups && backups.length ? `<small>${backups.length} نسخة</small>` : ''}</div>
      ${list}
      ${privacy}`;
  }

  // كل أزرار الحساب (في الكارت والشيت)
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act],[data-restore],[data-delete]');
    if (!a || a.closest('.trade')) return;
    if (a.dataset.restore) return void doRestore(a.dataset.restore);
    if (a.dataset.delete) return void doDelete(a.dataset.delete);
    switch (a.dataset.act) {
      case 'signin': doSignIn(); break;
      case 'backup': doBackup(); break;
      case 'auto-toggle': saveAuto({ on: !!a.checked }); renderCloudCard(); toast(a.checked ? 'النسخ التلقائي اشتغل — نسخة كل يوم لو فيه تغيير' : 'النسخ التلقائي اتقفل'); if (a.checked) autoBackup(); break;
      case 'open-account': openLayer('account', openLayerName() === 'settings'); if (Cloud.hasToken()) loadBackups(); break;
      case 'open-profile': openLayer('profile', openLayerName() === 'settings'); break;
      case 'open-settings': openLayer('settings'); break;
      case 'open-dev': openLayer('dev', openLayerName() === 'settings'); break;
      case 'open-trade-pick': openLayer('trade', openLayerName() === 'settings'); break;
      case 'pick-trade': pickTrade(a.dataset.v); break;
      case 'open-prices': openPrices(); break;
      case 'open-my-trade': if (myTrade()) { hideLayers(true); openTrade(myTrade().id); } break;
      case 'prices-in-section': openPricesInSection(); break;
      case 'phone-backup': doPhoneBackup(); break;
      case 'phone-restore': $('restoreFile').click(); break;
      case 'factory-reset': doFactoryReset(); break;
      case 'load': loadBackups(true); break;
      case 'undo': doUndo(); break;
      case 'signout': doSignOut(); break;
    }
  });

  /* ================= بياناتي في الفاتورة (مشتركة بين كل الأقسام) ================= */
  const PROFILE_KEY = 'arzaqi_profile_v1';
  function getProfile() { try { return JSON.parse(lsGet(PROFILE_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function renderProfileCard() {
    const p = getProfile();
    const c = $('profileCard');
    const filled = !!(p.name || p.phone);
    c.classList.toggle('filled', filled);
    c.innerHTML = `<span class="pc-logo">${p.logo ? `<img src="${esc(p.logo)}" alt="">` : icon('doc')}</span>
      <span class="pc-text">${filled
        ? `<strong>${esc(p.name || 'بياناتي')}</strong><small>${esc([p.trade, p.phone].filter(Boolean).join(' · ') || 'دوس لتعديل بياناتك')}</small>`
        : `<strong>ضيف بياناتك للفاتورة</strong><small>اسمك ولوجو ورقم تليفونك يظهروا فوق في كل فاتورة</small>`}</span>
      <span class="go">${icon('arrow')}</span>`;
  }
  let pfLogo = '';
  function setLogoPreview() {
    const pv = $('pfLogoPreview');
    pv.style.backgroundImage = pfLogo ? `url("${pfLogo}")` : '';
    pv.textContent = pfLogo ? '' : 'مفيش لوجو';
    $('pfLogoRemove').hidden = !pfLogo;
  }
  function fillProfileForm() {
    const p = getProfile();
    $('pfName').value = p.name || ''; $('pfTrade').value = p.trade || '';
    $('pfPhone').value = p.phone || ''; $('pfWarranty').value = p.warranty || ''; $('pfAddress').value = p.address || '';
    pfLogo = p.logo || ''; setLogoPreview();
  }
  // اللوجو بيتصغّر لحد 512 بكسل علشان يفضل خفيف في التخزين والنسخ الاحتياطي
  $('pfLogo').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 512 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        pfLogo = cv.toDataURL('image/png'); setLogoPreview();
      };
      img.onerror = () => toast('الصورة دي مش مدعومة');
      img.src = r.result;
    };
    r.readAsDataURL(f);
  });
  $('pfLogoRemove').addEventListener('click', () => { pfLogo = ''; setLogoPreview(); });
  $('profileForm').addEventListener('submit', e => {
    e.preventDefault();
    const p = {
      name: $('pfName').value.trim(), trade: $('pfTrade').value.trim(), phone: $('pfPhone').value.trim(), address: $('pfAddress').value.trim(),
      warranty: $('pfWarranty').value.trim(), logo: pfLogo, updatedAt: new Date().toISOString()
    };
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (err) { toast('مساحة التخزين مش كفاية للوجو — جرّب صورة أصغر'); return; }
    toast('اتحفظت بياناتك ✓ — هتظهر في كل الفواتير والمستندات');
    renderProfileCard();
    $('greet').textContent = greeting();
    if (openLayerName() === 'settings') renderSettings();
    closeLayer();
  });

  /* ================= مهنتي ================= */
  const MYTRADE_KEY = 'arzaqi_my_trade_v1';   // جزء من النسخة الاحتياطية (بادئة arzaqi_)
  const AUTOOPEN_FLAG = 'arzaqi_autoopen_done'; // sessionStorage: الفتح التلقائي مرة واحدة لكل تشغيل
  function myTrade() { const t = byId(lsGet(MYTRADE_KEY)); return t && t.available ? t : null; }
  let afterPick = null;
  function renderTradePick() {
    const cur = myTrade();
    $('tradeBody').innerHTML = `<p class="set-note first">اختار مهنتك، والتطبيق هيفتح على قسمها على طول كل ما تفتحه — كأنها الشاشة الرئيسية. وكل الأقسام التانية موجودة زي ما هي من «كل الأقسام».</p>
      <div class="tp-list">${TRADES.filter(t => t.available).map(t => `<button class="tp${cur && cur.id === t.id ? ' on' : ''}" type="button" data-act="pick-trade" data-v="${esc(t.id)}" style="--c:${esc(t.color)}">
          <img src="${esc(tradeIcon(t))}" alt="" width="40" height="40" loading="lazy"><span class="set-row-t"><strong>${esc(t.name)}</strong><small>${esc(t.desc)}</small></span>
          <span class="tp-check" aria-hidden="true">${cur && cur.id === t.id ? '✓' : ''}</span></button>`).join('')}
        <button class="tp none${cur ? '' : ' on'}" type="button" data-act="pick-trade" data-v=""><span class="tp-all">${icon('grid')}</span><span class="set-row-t"><strong>من غير مهنة محددة</strong><small>الصفحة الرئيسية بكل الأقسام</small></span><span class="tp-check" aria-hidden="true">${cur ? '' : '✓'}</span></button>
      </div>`;
  }
  function pickTrade(id) {
    const t = byId(id);
    if (id && (!t || !t.available)) return;
    if (id) lsSet(MYTRADE_KEY, id); else { try { localStorage.removeItem(MYTRADE_KEY); } catch (e) {} }
    toast(id ? `مهنتك: ${t.name} ✓ — التطبيق هيفتح عليها على طول` : 'التطبيق هيفتح على كل الأقسام');
    renderMyTrade();
    const next = afterPick; afterPick = null;
    if (next === 'prices' && id) { history.replaceState({ hs: 'layer', layer: 'prices' }, '', location.pathname + location.search); showLayer('prices'); return; }
    closeLayer();
    if (openLayerName() === 'settings') renderSettings();
  }
  function renderMyTrade() {
    const c = $('myTradeCard');
    const t = myTrade();
    if (!t) {
      c.className = 'my-trade block empty';
      c.innerHTML = `<div class="mt-row"><span class="mt-icon">${icon('briefcase')}</span><span class="set-row-t"><strong>اختار مهنتك</strong><small>والتطبيق يفتح على قسمها على طول، وحدد أسعارك مرة واحدة</small></span>
        <button class="btn primary mt-btn" type="button" data-act="open-trade-pick">اختار</button></div>`;
      return;
    }
    c.className = 'my-trade block';
    c.style.setProperty('--c', t.color);
    c.innerHTML = `<div class="mt-row"><img class="mt-img" src="${esc(tradeIcon(t))}" alt="" width="52" height="52"><span class="set-row-t"><small>مهنتك</small><strong>${esc(t.name)}</strong></span>
        <button class="icon-plain" type="button" data-act="open-trade-pick" aria-label="تغيير المهنة">${icon('briefcase')}</button></div>
      <div class="mt-actions"><button class="btn navy" type="button" data-act="open-my-trade">${icon('arrow')} افتح القسم</button>
        <button class="btn ghost" type="button" data-act="open-prices">${icon('tag')} أسعاري</button></div>`;
  }
  // أول ما التطبيق يفتح: على قسم المهنة على طول (مرة واحدة لكل تشغيل — الرجوع للرئيسية بيفضل في الرئيسية)
  function autoOpenMine() {
    const t = myTrade();
    let done = false;
    try { done = sessionStorage.getItem(AUTOOPEN_FLAG) === '1'; sessionStorage.setItem(AUTOOPEN_FLAG, '1'); } catch (e) { done = true; }
    if (t && !done) openTrade(t.id);
  }

  /* ================= أسعاري ================= */
  const PRICE_DEFS = window.ARZOQI_PRICE_DEFS || {};
  const PRICES_KEY = 'arzaqi_prices_v1';
  function priceStore() { try { return JSON.parse(lsGet(PRICES_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function openPrices() {
    if (!myTrade()) { afterPick = 'prices'; openLayer('trade', openLayerName() === 'settings'); toast('اختار مهنتك الأول'); return; }
    openLayer('prices', openLayerName() === 'settings');
  }
  function openPricesInSection() {
    const t = myTrade(); if (!t) return;
    try { sessionStorage.setItem('arzaqi_goto', JSON.stringify({ dir: t.dir, go: 'prices', at: Date.now() })); } catch (e) {}
    hideLayers(true);
    openTrade(t.id);
  }
  let plasterCat = null;
  function loadPlasterCatalog() {
    if (window.PlasterCatalog) return Promise.resolve(window.PlasterCatalog);
    return new Promise(res => {
      const sc = document.createElement('script');
      sc.src = '../Trade-Modules/Plastering/js/catalog.js';
      sc.onload = () => res(window.PlasterCatalog || null); sc.onerror = () => res(null);
      document.head.appendChild(sc);
    });
  }
  function priceGroups(t, def) {
    if (def.catalog !== 'Plastering') return Promise.resolve(def.groups || []);
    return loadPlasterCatalog().then(C => {
      if (!C) return [];
      const U = { m2: 'م²', lm: 'م.ط', lump: 'مقطوعية', day: 'يوم', piece: 'قطعة', m3: 'م³' };
      return Object.keys(C.SECTIONS).map(k => ({ title: C.SECTIONS[k].name, fields: C.WORK_TYPES.filter(w => w.section === k).map(w => [w.key, w.name, U[w.unit] || w.unit]) })).filter(g => g.fields.length);
    });
  }
  async function renderPrices() {
    const t = myTrade(), body = $('pricesBody');
    if (!t) { body.innerHTML = `<div class="empty">اختار مهنتك الأول.<br><button class="btn primary" type="button" data-act="open-trade-pick">اختار مهنتك</button></div>`; return; }
    const def = PRICE_DEFS[t.id] || {};
    const head = `<div class="pr-head" style="--c:${esc(t.color)}"><img src="${esc(tradeIcon(t))}" alt="" width="46" height="46"><span class="set-row-t"><small>أسعار</small><strong>${esc(t.name)}</strong></span>
      <button class="btn ghost pr-change" type="button" data-act="open-trade-pick">غيّر المهنة</button></div>`;
    if (def.link) {
      body.innerHTML = head + `<div class="set-card"><p class="set-note first">${esc(def.desc)}</p>
        <div class="set-actions"><button class="btn primary" type="button" data-act="prices-in-section">${icon('tag')} افتح «${esc(def.link)}»</button></div>
        <p class="set-note">الأسعار دي هي اللي بتبدأ بيها أي فاتورة جديدة، وتقدر تغيّر أي سعر من جوه الفاتورة نفسها.</p></div>`;
      return;
    }
    body.innerHTML = head + `<div class="loading-row"><div class="spinner sm"></div> بنجهز الأسعار…</div>`;
    const groups = await priceGroups(t, def);
    const vals = priceStore()[t.id] || {};
    const sym = 'ج.م';
    body.innerHTML = head + `<p class="set-note first">اكتب سعرك لكل نوع شغل. أي فاتورة أو بند جديد في قسم ${esc(t.name)} هيبدأ بالسعر ده على طول، وتقدر تغيّره من جوه الفاتورة. اللي تسيبه فاضي بيفضل زي ما هو.</p>
      ${groups.map(g => `<div class="set-card pr-group"><div class="set-sub">${esc(g.title)}</div>
        ${g.fields.map(f => `<label class="pr-row"><span class="pr-l">${esc(f[1])}</span>
          <span class="pr-in"><input type="text" inputmode="decimal" dir="ltr" data-price="${esc(f[0])}" value="${esc(vals[f[0]] == null ? '' : vals[f[0]])}" placeholder="—"><small>لكل ${esc(f[2])}</small></span></label>`).join('')}</div>`).join('')}
      <p class="set-note">بتتحفظ لوحدها أول ما تكتب، وبتتنسخ مع النسخة الاحتياطية.</p>
      <div class="set-actions"><button class="btn navy" type="button" data-act="open-my-trade">${icon('arrow')} افتح قسم ${esc(t.name)}</button></div>`;
  }
  let priceSaveT = 0;
  $('pricesBody').addEventListener('input', e => {
    const inp = e.target.closest('[data-price]'); if (!inp) return;
    const t = myTrade(); if (!t) return;
    const raw = inp.value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.').replace(/[^\d.]/g, '');
    const all = priceStore(); all[t.id] = all[t.id] || {};
    if (raw === '' || !(Number(raw) > 0)) delete all[t.id][inp.dataset.price]; else all[t.id][inp.dataset.price] = Number(raw);
    lsSet(PRICES_KEY, JSON.stringify(all));
    clearTimeout(priceSaveT); priceSaveT = setTimeout(() => toast('اتحفظ السعر ✓', 1200), 500);
  });

  /* ================= الإعدادات ================= */
  const PHONE_KEY = 'hisabati_super_phone_v1'; // آخر نسخة على الموبايل (مش جزء من النسخة نفسها)
  const RESET_FLAG = 'arzaqi_factory_reset_done';
  const BRIDGES = ['HesabatyApp', 'HesabatiPlumbingApp', 'HesabatiHvacApp', 'HFloorApp', 'PlasterApp'];
  const fileBridge = () => { for (const n of BRIDGES) { const b = window[n]; if (b && typeof b.saveFile === 'function') return b; } return null; };
  function appVersion() {
    try { if (window.HisabatiNative && typeof window.HisabatiNative.appVersion === 'function') return String(window.HisabatiNative.appVersion()); } catch (e) {}
    return appVersion.web || '';
  }
  fetch('../version.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => { if (j && j.version) { appVersion.web = j.version; if (openLayerName() === 'settings') renderSettings(); } }).catch(() => {});

  async function renderSettings() {
    const body = $('settingsBody');
    const acc = Cloud.account();
    const phoneAt = lsGet(PHONE_KEY);
    const last = acc ? Cloud.lastBackupAt() : null;
    const on = autoState().on !== false;
    const p = getProfile();
    let undo = '';
    try { if (await Backup.loadSafety()) undo = `<div class="undo-box">${icon('undo')}<span>عندك نسخة من بياناتك قبل آخر استرجاع.</span><button class="bk-btn" type="button" data-act="undo">تراجع</button></div>`; } catch (e) {}
    const ver = appVersion();
    const mt = myTrade();
    body.innerHTML = `
      <section class="set-group" aria-labelledby="setMe">
        <h3 id="setMe" class="set-title">${icon('user')} بيانات الصنايعي</h3>
        <div class="set-card">
          <button class="set-link me-link" type="button" data-act="open-profile">
            <span class="me-logo">${p.logo ? `<img src="${esc(p.logo)}" alt="">` : icon('user')}</span>
            <span class="set-row-t"><strong>${esc(p.name || 'اكتب اسمك أو اسم ورشتك')}</strong>
              <small>${esc([p.trade, p.phone, p.address].filter(Boolean).join(' · ') || 'الاسم والمسمى الوظيفي والتليفون والعنوان واللوجو')}</small></span>${icon('chev', 'set-chev')}</button>
          <p class="set-note">بتظهر فوق في كل الفواتير والمستندات (طباعة و PDF) في كل الأقسام، واسمك في الترحيب في الصفحة الرئيسية.</p>
        </div>
      </section>

      <section class="set-group" aria-labelledby="setTrade">
        <h3 id="setTrade" class="set-title">${icon('briefcase')} مهنتي وأسعاري</h3>
        <div class="set-card">
          <button class="set-link" type="button" data-act="open-trade-pick">${mt ? `<img class="mt-ic" src="${esc(tradeIcon(mt))}" alt="">` : icon('briefcase')}<span class="set-row-t"><strong>${mt ? 'مهنتي: ' + esc(mt.name) : 'اختار مهنتك'}</strong><small>${mt ? 'التطبيق بيفتح على قسمها على طول' : 'والتطبيق يفتح على قسمها على طول كأنه الشاشة الرئيسية'}</small></span>${icon('chev', 'set-chev')}</button>
          <button class="set-link" type="button" data-act="open-prices">${icon('tag')}<span class="set-row-t"><strong>أسعاري</strong><small>${mt ? 'أسعار ' + esc(mt.name) + ' اللي بتبدأ بيها أي فاتورة جديدة' : 'حدد أسعارك حسب مهنتك'}</small></span>${icon('chev', 'set-chev')}</button>
        </div>
      </section>

      <section class="set-group" aria-labelledby="setLang">
        <h3 id="setLang" class="set-title">${icon('globe')} اللغة</h3>
        <div class="set-card">
          <div class="set-row on" role="radio" aria-checked="true"><span class="set-row-t"><strong>العربية</strong><small>لغة التطبيق والفواتير</small></span><span class="set-check" aria-hidden="true">✓</span></div>
          <p class="set-note">لغات تانية (زي الإنجليزي) هتتضاف في تحديث جاي إن شاء الله.</p>
        </div>
      </section>

      <section class="set-group" aria-labelledby="setAcc">
        <h3 id="setAcc" class="set-title">${icon('user')} الحساب</h3>
        <div class="set-card">
          ${acc ? `<div class="profile">
              ${acc.picture ? `<img src="${esc(acc.picture)}" alt="" referrerpolicy="no-referrer">` : `<div class="ph">${esc(String(acc.name || '?').slice(0, 1))}</div>`}
              <div class="profile-text"><strong>${esc(acc.name)}</strong><span>${esc(acc.email)}</span></div>
            </div>
            <div class="set-actions"><button class="btn ghost" type="button" data-act="signout">${icon('logout')} تسجيل الخروج</button></div>`
          : `<p class="set-note first">سجّل بحساب جوجل علشان تحفظ نسخ احتياطية من شغلك على جوجل درايف وترجّعها في أي وقت أو على موبايل جديد.</p>
            <div class="set-actions"><button class="btn-google" type="button" data-act="signin">${icon('google')} تسجيل الدخول بحساب جوجل</button></div>`}
        </div>
      </section>

      <section class="set-group" aria-labelledby="setBk">
        <h3 id="setBk" class="set-title">${icon('cloud-up')} النسخ الاحتياطي</h3>
        <div class="set-card">
          <div class="set-sub">${icon('cloud-up')} على جوجل درايف</div>
          ${acc ? `<p class="set-note first">${last ? 'آخر نسخة ' + esc(ago(last)) + ' · ' + esc(fmtDate(last)) : 'لسه ما عملتش نسخة على درايف من الجهاز ده'}</p>
            <label class="auto-row"><span class="auto-text"><strong>${icon('cloud-up')} نسخ احتياطي تلقائي</strong><small>${on ? 'نسخة كل يوم لوحدها لو فيه تغيير' : 'مقفول — النسخ بإيدك بس'}</small></span>
              <input type="checkbox" data-act="auto-toggle"${on ? ' checked' : ''} aria-label="نسخ احتياطي تلقائي كل يوم"></label>
            <div class="set-actions two">
              <button class="btn primary" type="button" data-act="backup">${icon('cloud-up')} نسخة دلوقتي</button>
              <button class="btn ghost" type="button" data-act="open-account">${icon('cloud-down')} النسخ واسترجاعها</button>
            </div>`
          : `<p class="set-note first">سجّل دخول بحساب جوجل (فوق) علشان تحفظ نسخ على درايف.</p>`}
          <div class="set-sep"></div>
          <div class="set-sub">${icon('device')} على الموبايل</div>
          <p class="set-note first">${phoneAt ? 'آخر نسخة على الموبايل ' + esc(ago(phoneAt)) + ' · ' + esc(fmtDate(phoneAt)) : 'ملف واحد فيه بيانات كل الأقسام، بيتحفظ في «التنزيلات ← Arzoqi» وتقدر تنقله لأي موبايل.'}</p>
          <div class="set-actions two">
            <button class="btn navy" type="button" data-act="phone-backup">${icon('device')} احفظ نسخة</button>
            <button class="btn ghost" type="button" data-act="phone-restore">${icon('file-up')} رجّع من ملف</button>
          </div>
          ${undo}
        </div>
      </section>

      <section class="set-group" aria-labelledby="setDanger">
        <h3 id="setDanger" class="set-title danger">${icon('alert')} منطقة الخطر</h3>
        <div class="set-card danger">
          <p class="set-note first"><b>استعادة ضبط المصنع</b>: بتمسح كل بيانات التطبيق من على الموبايل ده ويرجع زي أول مرة نزّلته — مفيدة لو كنت بتجرّب وعايز تبدأ من جديد. وبعدها تقدر ترجّع بياناتك من أي نسخة احتياطية.</p>
          <div class="set-actions"><button class="btn danger" type="button" data-act="factory-reset">${icon('reset')} استعادة ضبط المصنع</button></div>
        </div>
      </section>

      <section class="set-group" aria-labelledby="setAbout">
        <h3 id="setAbout" class="set-title">${icon('heart')} عن التطبيق</h3>
        <div class="set-card">
          <button class="set-link dev-link" type="button" data-act="open-dev">
            <img src="${esc((CFG.developer || {}).photo || '../Shared-Assets/images/developer.jpg')}" alt="" width="44" height="44">
            <span class="set-row-t"><strong>عن المطوّر</strong><small>${esc((CFG.developer || {}).name || '')} · واتساب وفيسبوك</small></span>${icon('chev', 'set-chev')}</button>
          <a class="set-link" href="./privacy.html">${icon('shield')}<span class="set-row-t"><strong>سياسة الخصوصية</strong><small>بياناتك على جهازك وبس</small></span>${icon('chev', 'set-chev')}</a>
          <p class="set-ver">أرزقي | Arzoqi${ver ? ' · الإصدار ' + esc(ver) : ''}</p>
        </div>
      </section>`;
  }

  function renderDev() {
    const d = CFG.developer || {};
    const wa = (n, label, disp) => n ? `<a class="dv-btn wa" href="https://wa.me/${esc(n)}" target="_blank" rel="noopener">${icon('wa')}<span><strong>${label}</strong><small dir="ltr">${esc(disp || '+' + n)}</small></span></a>` : '';
    $('devBody').innerHTML = `
      <div class="dv-hero">
        <img class="dv-photo" src="${esc(d.photo || '../Shared-Assets/images/developer.jpg')}" alt="${esc(d.name || '')}" width="96" height="96">
        <span class="dev-kicker">صمّمه وطوّره</span>
        <strong class="dv-name">${esc(d.name || '')}</strong>
        <span class="dv-role">${esc(d.role || '')}</span>
      </div>
      <div class="dv-links">
        ${wa(d.whatsapp, 'واتساب', d.phoneDisplay)}
        ${wa(d.whatsapp2, 'واتساب (رقم تاني)', d.phoneDisplay2)}
        ${d.facebook ? `<a class="dv-btn fb" href="${esc(d.facebook)}" target="_blank" rel="noopener">${icon('fb')}<span><strong>صفحة فيسبوك الرسمية</strong><small>تابع الجديد واسأل عن أي حاجة</small></span></a>` : ''}
      </div>
      <div class="dv-dua">
        <div class="dv-dua-ic" aria-hidden="true">${icon('heart')}</div>
        <p>لو «أرزقي» نفعك في شغلك وسهّل عليك حساباتك، متنساش تدعيلي ولأسرتي بالخير والستر والبركة وراحة البال، بظهر الغيب 🤍</p>
        <small>فضلاً لا أمراً — وربنا يرزقك ويبارك لك في شغلك ورزقك.</small>
      </div>
      <p class="set-ver">أرزقي | Arzoqi © 2026 — ${esc(d.name || '')}</p>`;
  }

  // ---------- نسخة على الموبايل (ملف) ----------
  const stampName = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}`; };
  let phoneBusy = false;
  async function doPhoneBackup(opts) {
    opts = opts || {};
    if (phoneBusy) return false;
    phoneBusy = true;
    try {
      if (!opts.quiet) toast('بنجهز النسخة…', 8000);
      const snap = await Backup.collect();
      if (!Backup.totalItems(snap)) { if (!opts.quiet) toast('لسه مفيش بيانات في أي قسم علشان نحفظها.'); return 'empty'; }
      const text = JSON.stringify(snap);
      const b = fileBridge();
      // كروم بيرفض الأسماء العربي في التنزيل من المتصفح، فالاسم هناك إنجليزي
      const name = b ? `أرزقي - نسخة احتياطية ${stampName()}.json` : `Arzoqi-backup ${stampName()}.json`;
      if (b) b.saveFile(name, 'application/json', text); // تطبيق أندرويد: التنزيلات ← Arzoqi
      else {
        const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
        if (!opts.quiet) toast('✓ اتحفظت النسخة في التنزيلات: ' + name, 4500);
      }
      lsSet(PHONE_KEY, snap.createdAt);
      if (openLayerName() === 'settings') renderSettings();
      return true;
    } catch (e) { toast(cloudError(e)); return false; }
    finally { phoneBusy = false; }
  }

  $('restoreFile').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let snap;
    try { snap = JSON.parse(await f.text()); Backup.validate(snap); }
    catch (err) { toast(err instanceof SyntaxError ? 'الملف ده مش نسخة احتياطية سليمة من أرزقي.' : cloudError(err), 4000); return; }
    const items = Backup.totalItems(snap);
    const ok = await ask('ترجّع النسخة دي؟', `نسخة يوم ${fmtDate(snap.createdAt)}${items ? ' · ' + items + ' عنصر' : ''}.\nهترجع بيانات كل الأقسام زي ما كانت وقتها، وبياناتك الحالية هتتحفظ على الجهاز الأول وتقدر تتراجع.`, 'استرجاع');
    if (!ok) return;
    try {
      if (current) closeTrade();
      await Backup.restore(snap);
      toast('اترجعت بياناتك ✓ — بنعيد التشغيل…', 4000);
      setTimeout(() => location.reload(), 900);
    } catch (err) { toast(cloudError(err), 4000); }
  });

  // ---------- استعادة ضبط المصنع ----------
  let resetResolve = null;
  function resetAnswer(v) {
    if (!resetResolve) return;
    const r = resetResolve; resetResolve = null;
    $('resetDlg').hidden = true;
    r(v ? { backup: $('resetBackup').checked } : null);
  }
  const resetWordOk = () => /^\s*مسح\s*$/.test($('resetWord').value);
  $('resetWord').addEventListener('input', () => { $('resetYes').disabled = !resetWordOk(); });
  $('resetYes').addEventListener('click', () => { if (resetWordOk()) resetAnswer(true); });
  $('resetNo').addEventListener('click', () => resetAnswer(false));
  $('resetDlg').addEventListener('click', e => { if (e.target === $('resetDlg')) resetAnswer(false); });
  function askReset() {
    $('resetWord').value = ''; $('resetYes').disabled = true; $('resetBackup').checked = true;
    $('resetDlg').hidden = false;
    setTimeout(() => $('resetNo').focus(), 30);
    return new Promise(res => { resetResolve = res; });
  }
  function deleteDb(name) {
    return new Promise(res => {
      try { const r = indexedDB.deleteDatabase(name); r.onsuccess = r.onerror = r.onblocked = () => res(); } catch (e) { res(); }
      setTimeout(res, 3000);
    });
  }
  async function doFactoryReset() {
    const choice = await askReset();
    if (!choice) return;
    if (choice.backup) {
      const r = await doPhoneBackup({ quiet: true });
      if (r === false) { toast('ما قدرناش نحفظ النسخة — ما مسحناش حاجة.', 4500); return; }
      if (r === true) await new Promise(res => setTimeout(res, 1200)); // الملف يلحق يتكتب
    }
    toast('بنمسح كل البيانات…', 8000);
    try { if (current) closeTrade(); } catch (e) {}
    try { Cloud.signOut(); } catch (e) {}
    const dbs = new Set(['hisabati_super_v1']);
    (Backup.SECTIONS || []).forEach(sec => (sec.idb || []).forEach(n => dbs.add(n)));
    try { if (indexedDB.databases) (await indexedDB.databases()).forEach(d => d && d.name && dbs.add(d.name)); } catch (e) {}
    for (const n of dbs) await deleteDb(n);
    try { localStorage.clear(); } catch (e) {}
    try { sessionStorage.clear(); sessionStorage.setItem(RESET_FLAG, choice.backup ? 'backup' : '1'); } catch (e) {}
    setTimeout(() => location.replace(location.pathname), 400);
  }
  // بعد ضبط المصنع: رسالة واحدة توضّح إزاي ترجّع البيانات
  function afterReset() {
    let f = null;
    try { f = sessionStorage.getItem(RESET_FLAG); sessionStorage.removeItem(RESET_FLAG); } catch (e) {}
    if (!f) return;
    setTimeout(async () => {
      const go = await ask('تم ضبط المصنع ✓', `التطبيق رجع زي أول مرة نزّلته.${f === 'backup' ? '\nونسخة بياناتك القديمة اتحفظت في «التنزيلات ← Arzoqi».' : ''}\nلو عايز ترجّع بياناتك في أي وقت: الإعدادات ← النسخ الاحتياطي (من ملف على الموبايل أو من جوجل درايف).`, 'افتح الإعدادات');
      if (go) openLayer('settings');
    }, 700);
  }

  /* ================= الثيم ================= */
  function toggleTheme() {
    const root = document.documentElement;
    const cur = root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = cur === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    lsSet(THEME_KEY, next);
  }

  /* ================= المطوّر ================= */
  (function dev() {
    const d = CFG.developer || {};
    if (d.photo) $('devPhoto').src = d.photo;
    if (d.name) { $('devName').textContent = d.name; $('devPhoto').alt = d.name; }
    if (d.role) $('devRole').textContent = d.role;
    $('devWa').href = 'https://wa.me/' + (d.whatsapp || '');
    $('devFb').href = d.facebook || '#';
    $('devTel').href = 'tel:+' + (d.whatsapp || '');
    $('devTel').setAttribute('aria-label', 'اتصال ' + (d.phoneDisplay || ''));
  })();

  /* ================= تشغيل ================= */
  $('tradeGrid').addEventListener('click', e => { const b = e.target.closest('[data-trade]'); if (b) openTrade(b.dataset.trade); });
  $('resumeCard').addEventListener('click', () => { const id = $('resumeCard').dataset.resume; if (id) openTrade(id); });
  $('homeBtn').addEventListener('click', goHome);
  $('themeBtn').addEventListener('click', toggleTheme);
  $('settingsBtn').addEventListener('click', () => openLayer('settings'));
  $('menuBtn').addEventListener('click', () => openLayer('menu'));
  $('accountBtn').addEventListener('click', () => { openLayer('account'); if (Cloud.hasToken()) loadBackups(); });
  $('retryBtn').addEventListener('click', () => { const t = current; if (!t) return; destroyFrame(); current = null; openTrade(t.id, { push: false }); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (confirmResolve) answer(false);
    else if (resetResolve) resetAnswer(false);
    else if (openLayerName()) closeLayer();
  });

  renderDrawer();
  renderHome();
  afterReset();
  Cloud.preload();
  setTimeout(autoBackup, 4000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(autoBackup, 1500); });
  window.onAppResume = () => setTimeout(autoBackup, 1500); // تطبيق الأندرويد بينادي دي لما يرجع قدامك

  // رابط مباشر لقسم: Main-App/#electrical (وكمان اختصارات أيقونة التطبيق)
  const startId = decodeURIComponent(location.hash.slice(1));
  const st = history.state;
  if (st && st.hs === 'layer') {
    history.replaceState({ hs: 'home' }, '', location.pathname + location.search);
  } else if (st && st.hs === 'app' && byId(st.id)) {
    openTrade(st.id, { push: false });
  } else {
    history.replaceState({ hs: 'home' }, '', location.pathname + location.search);
    if (startId && byId(startId) && byId(startId).available) openTrade(startId);
    else autoOpenMine();
  }

  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !NATIVE_APP) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('./service-worker.js', { scope: './' }).catch(() => {}); });
  }

  // للاختبارات الآلية
  window.__hisabatiLauncher = {
    version: LAUNCHER_VERSION, nativeApp: NATIVE_APP, openTrade, goHome, openLayer, closeLayer,
    get current() { return current && current.id; }, get frame() { return frame; }
  };
})();
