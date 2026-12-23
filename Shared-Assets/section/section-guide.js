/*
 * أرزقي | Arzoqi — «طريقة الاستخدام» في الأقسام الموحّدة: نفس خطوات شرح الكهرباء، والمسميات والمثال من ملف القسم (trade.js → guide).
 * المحرك نفسه في Shared-Assets/brand/guide.js — المثال مؤقت، وبيانات القسم بترجع زي ما كانت في الآخر.
 * © 2026 أحمد حسن عبدالله
 */
(function () {
  if (!window.ArzoqiGuide || !T.guide) return;
  const G = T.guide, D = G.demo, wait = ['wait', 450], home = [['unwind'], ['click', '#navBtn-home'], ['wait', 300]];
  const el = id => document.getElementById(id), put = (id, v) => { el(id).value = v; el(id).dispatchEvent(new Event('input', { bubbles: true })); };
  const mainPrice = PR.fields.find(f => !f.cfg && !f.only), board = BD && BD.fields.find(f => f.k in D.board), field = FIELDS.find(f => f.k in D.v && !isPick(f));
  const PDF = '#view-summary button[onclick="openSinglePagePreview(false)"]';
  // المثال بيكتب سعر تجريبي في الخانات الفاضية بس (لو الصنايعي حاطط أسعاره بتفضل زي ما هي)
  const samplePrices = () => PR.fields.forEach(f => { if (D.prices[f.k] && !num('pr_' + f.k) && el('pr_' + f.k).offsetParent) put('pr_' + f.k, D.prices[f.k]); });
  const sampleBoard = () => {
    Object.entries(D.boardPrices || {}).forEach(([k, v]) => { if (!num('bp_' + k)) put('bp_' + k, v); });
    Object.entries(D.board).forEach(([k, v]) => put('bd_' + k, v));
  };
  const sampleFields = () => {
    FIELDS.forEach(f => { if (f.k in D.v) { if (isPick(f)) setPick(f.k, D.v[f.k]); else el('f_' + f.k).value = D.v[f.k]; } });
    updateRoomLivePreview();
  };
  const steps = [
    { t: `أهلاً بيك في قسم ${T.tag}`, d: `هنعمل مثال كامل: عميل ← ${PL.one} ← الحساب ← الفاتورة PDF. ده مثال بس، وبياناتك هترجع زي ما هي في الآخر.`, el: '#view-home .home-sum' },
    { t: T.mode.tile, d: `الطريقة الأساسية: ${T.mode.optSub.replace(/ \(الحساب المعتاد\)$/, '')}. (وفيه كمان «فاتورة بنود» لكل شغلانة بسعرها.)`, el: '#qPoints', act: [['click', '#qPoints'], wait] },
    { t: 'بيانات العميل', d: 'اسم العميل (التطبيق بيقترح من النوتة) والتليفون والعنوان.', el: '#clientName', act: [['fill', '#clientName', 'أ. محمد (مثال)'], ['fill', '#clientAddress', 'المعادي']] }
  ];
  if (T.info) steps.push({ t: T.info.title, d: `${T.info.fields.map(f => f.label).join('، ')} — وبتطلع في الفاتورة تحت اسم العميل.`, el: '#info_' + T.info.fields[0].k, act: [['eval', () => Object.entries(D.info || {}).forEach(([k, v]) => put('info_' + k, v))]] });
  steps.push(
    { t: PR.title, d: G.price || `${SEG && SEG.swap ? `اختار «${SEG.opts[0].label}» أو «${SEG.opts[1].label}» (كل واحد ليه أسعاره)، و` : ''}اكتب أسعارك مرة واحدة — بتتحفظ وتطلع لوحدها في كل فاتورة جديدة.`, el: '#pr_' + mainPrice.k, act: [['eval', samplePrices]] },
    { t: 'التالي: الشغل', d: `الخطوات فوق: العميل ← ${PL.many} ← الحساب.`, el: '#ebNext', act: [['click', '#ebNext'], wait] }
  );
  if (board) steps.push({ t: BD.title, d: G.board, el: '#bd_' + board.k, act: [['eval', sampleBoard]] });
  steps.push(
    { t: `ضيف ${PL.one}`, d: `من الزرار ده بتضيف كل ${PL.one} بالتفاصيل بتاعتها.`, el: '#addRoomFab', act: [['click', '#addRoomFab'], wait] },
    { t: `اسم ${PL.the}`, d: 'اختار من الأسماء الجاهزة أو اكتب.', el: '#roomName', act: [['fill', '#roomName', D.place], ['eval', sampleFields]] },
    { t: G.fields, d: G.fieldsText, el: '#f_' + field.k },
    { t: `حفظ ${PL.the}`, d: `دوس «حفظ ${PL.the}» وضيف باقي ${PL.many} بنفس الطريقة.`, el: '#saveRoomBtn', act: [['click', '#saveRoomBtn'], ['wait', 600]] },
    { t: 'التالي: الحساب', d: `بعد ${PL.many} روح للحساب.`, el: '#ebNext', act: [['click', '#ebNext'], wait] },
    { t: 'المدفوع والخصم', d: 'اكتب اللي اندفع والخصم لو فيه، والمتبقي بيتحسب لوحده.', el: '#paidAmount' },
    { t: 'طلّع الفاتورة PDF', d: 'من الزرار ده بتفتح الفاتورة.', el: PDF, act: [['click', PDF], ['wait', 800]] },
    { t: 'ده شكل الفاتورة', d: `بياناتك واللوجو والعميل و${PL.many} والحساب. تقدر تعدّل أي كلمة بالضغط عليها، وتكبّر أو تصغّر الخط.`, el: '#printViewport' },
    { t: 'طباعة', d: 'الزرار ده بيطبع المستند على الطابعة.', el: '#printPreviewModal .tb-print' },
    { t: 'حفظ PDF', d: 'وده بيحفظ نفس المستند PDF على موبايلك (في التنزيلات ← Arzoqi)، ومنه «مشاركة» تبعته واتساب أو ماسنجر على طول. كده عرفت تطلّع الفاتورة 🎉', el: '#printPreviewModal .tb-pdf' },
    { part: 2, t: 'واتساب', d: 'ابعت الفاتورة كرسالة واتساب أو انسخ نصها.', el: '#view-summary .btn-wa', pre: [['back'], wait] },
    { part: 2, t: 'حفظ', d: '«تم ✓ حفظ» والفاتورة بتتسجل في النوتة على حساب العميل.', el: '#ebNext' },
    { part: 2, t: 'فاتورة بنود', d: `كل شغلانة بسعرها: ${G.items}`, el: '#qItems', pre: home },
    { part: 2, t: 'كشف خامات', d: 'الخامات المطلوبة للطباعة، أو على حسابك وتتحاسب عليها.', el: '#qMat' },
    { part: 2, t: 'تسجيل دفعة', d: 'أي فلوس استلمتها من عميل بتنزل في النوتة.', el: '#qPay' },
    { part: 2, t: 'زرار +', d: 'من أي مكان: فاتورة، كشف خامات، دفعة، أو عميل جديد.', el: '#navPlus' },
    { part: 2, t: 'الفواتير', d: 'كل الفواتير وكشوف الخامات.', el: '#navBtn-docs' },
    { part: 2, since: 2, t: 'قايمة خاماتي', d: 'سجّل خاماتك مرة واحدة — كذا مقاس ووصف وماركة مع بعض، واللي مش موجود زوّده — وأول ما تكتب اسم خامة في أي كشف تطلعلك وتختارها بضغطة.', el: '#openMatLib', pre: [['eval', () => switchView('materials')], wait] },
    { part: 2, t: 'العملاء (النوتة)', d: 'حساب كل عميل: الفواتير والدفعات والمتبقي واليومية.', el: '#navBtn-ledger' },
    { part: 2, t: 'بياناتك في الفواتير', d: 'الاسم والتليفون واللوجو هنا بيظهروا في فواتير القسم ده، واللي فاضي بيتاخد من «بيانات الصنايعي» في الإعدادات.', el: '#techName', pre: [['click', '#navBtn-more'], wait] },
    { part: 2, t: T.classic.title, d: `${T.classic.sub} — كله لسه موجود من هنا، بنفس شكله وبياناته.`, el: '#openClassic' },
    { part: 2, t: 'طريقة الاستخدام', d: 'الشرح ده هنا دايماً — ارجعله في أي وقت.', el: '.azg-more' }
  );
  // الشرح بياخد نسخة من بيانات القسم قبل المثال، فبيستنى نقل الشغل القديم يخلص الأول
  sectionReady.then(() => ArzoqiGuide.define({
    id: T.id + '_u1', name: T.tag, version: 2, keys: [T.keys], more: '#view-more', home, steps,
    layered: () => !!(history.state && history.state.ovDepth > 0)
  }));
})();
