/*
 * أرزقي | Arzoqi — المحرك الموحّد للأقسام.
 *
 * كل قسم شغال بنفس فكرة قسم الكهرباء بالظبط: نفس الشاشات والخطوات والأزرار والفاتورة والنوتة وكشف الخامات،
 * والاختلاف في المسميات وطريقة الحساب بس — ودول بييجوا من ملف القسم نفسه: Trade-Modules/<القسم>/trade.js
 * (window.AZ_TRADE: الأسماء، خانات المكان/القطعة، الأسعار، الكارت الثابت، طريقة الحساب، الخامات، والملاحظات).
 *
 * الصفحة: Trade-Modules/<القسم>/app.html بتحمّل trade.js وبعده الملف ده، وهو اللي بيرسم كل حاجة.
 * التخزين: مفاتيح جديدة ببادئة القسم (‎<prefix>u1_*‎) — وبيانات القسم القديمة بتفضل مكانها زي ما هي.
 *
 * تصميم وتطوير: أحمد حسن عبدالله | © 2026 جميع الحقوق محفوظة.
 */
const T = window.AZ_TRADE;
const SECTION_VERSION = '3.1.3';
// داخل تطبيق أندرويد: الجسر الأصلي متاح باسم HesabatyApp
const IN_APP = !!(window.HesabatyApp && typeof window.HesabatyApp.versionName === 'function');
// «قايمة خاماتي» في ملف لوحده (Shared-Assets/brand/materials.js): لو ما اتحملش لأي سبب، الفواتير والكشوفات بتشتغل عادي من غيره
const MatLib = window.MatLib || new Proxy({}, { get: () => () => undefined });
let printJobName = 'أرزقي';
if (IN_APP) {
  // روابط واتساب وفيسبوك تفتح في تطبيقاتها، والطباعة عن طريق أندرويد (حفظ PDF أو طابعة)
  window.open = function (u) { try { window.HesabatyApp.openExternal(String(u)); } catch (e) {} return null; };
  window.print = function () { try { window.HesabatyApp.print(printJobName); } catch (e) {} };
}
const STORAGE_KEY = T.keys + 'invoices';
const CUSTOMERS_KEY = T.keys + 'customers';
const SETTINGS_KEY = T.keys + 'settings';
const BACKUP_KEY = T.keys + 'last_backup';
const MATLISTS_KEY = T.keys + 'matlists';
const IMPORT_KEY = T.keys + 'import';
const DEFAULT_TITLE = T.docTitle;
const PL = T.place;                    // اسم المكان/القطعة في القسم ده (الغرفة في الكهرباء)
const BD = T.board || null;            // الكارت الثابت فوق القايمة (اللوحة والصواعد في الكهرباء)
const PR = T.pricing;                  // كارت الأسعار
const SEG = PR.seg || null;            // مفتاح التسعير (تسعيرة موحدة / النظام القديم … أو مصنعية / شامل الخامات)
const FIELDS = T.fields;               // خانات المكان/القطعة
const COLS = T.cols || [];             // أعمدة جدول الفاتورة
const VIEW_TITLES = { home: 'أرزقي | Arzoqi', pricing: 'بيانات الفاتورة', rooms: PL.title, summary: 'الحساب النهائي', docs: 'الفواتير والكشوفات', ledger: 'العملاء (النوتة)', more: 'المزيد' };
const EDITOR_VIEWS = ['pricing', 'rooms', 'summary'];
// نظام البنود المنفصلة
const WORKS = T.works.map(w => (typeof w === 'string' ? { n: w, u: 'عدد' } : { n: w[0], u: w[1] || 'عدد' }));
const ITEM_UNITS = T.itemUnits || ['عدد', 'متر', 'م²', 'يوم', 'مقطوعية'];
// كشف الخامات: [الاسم، الوحدة]
const MATS = T.mats.map(m => (typeof m === 'string' ? { n: m, u: 'عدد' } : { n: m[0], u: m[1] || 'عدد' }));
const MAT_UNITS = T.matUnits || ['عدد', 'متر', 'لفة', 'علبة', 'كرتونة', 'قطعة'];
// «اسمنت» و«صنفره» زي «أسمنت» و«صنفرة»: قواعد الخامات بتلاقي الاسم بأي كتابة
const matRules = list => (list || []).map(r => Object.assign({}, r, { test: new RegExp(r.test.source.replace(/[أإآ]/g, '[أإآا]').replace(/ة/g, '[ةه]'), r.test.flags) }));
const MAT_SIZES = matRules(T.matSizes);    // [{ test, label, values, suffix, ph }] — مقاسات جاهزة لأنواع معينة من الخامات (cores = كابل: أعداد أطراف جاهزة، وvalues مقاس الطرف)
const sizeRule = n => MAT_SIZES.find(r => r.test.test(n || '')) || null;

// العملة: تُختار مرة واحدة من «المزيد» وتُطبّق على كل الأسعار في القسم
const CURRENCIES = [
  { code: 'EGP', country: 'مصر', name: 'جنيه مصري', sym: 'ج.م', short: 'ج', dec: 2 },
  { code: 'SAR', country: 'السعودية', name: 'ريال سعودي', sym: 'ر.س', dec: 2 },
  { code: 'AED', country: 'الإمارات', name: 'درهم إماراتي', sym: 'د.إ', dec: 2 },
  { code: 'KWD', country: 'الكويت', name: 'دينار كويتي', sym: 'د.ك', dec: 3 },
  { code: 'QAR', country: 'قطر', name: 'ريال قطري', sym: 'ر.ق', dec: 2 },
  { code: 'BHD', country: 'البحرين', name: 'دينار بحريني', sym: 'د.ب', dec: 3 },
  { code: 'OMR', country: 'عُمان', name: 'ريال عماني', sym: 'ر.ع', dec: 3 },
  { code: 'JOD', country: 'الأردن', name: 'دينار أردني', sym: 'د.أ', dec: 3 },
  { code: 'IQD', country: 'العراق', name: 'دينار عراقي', sym: 'د.ع', dec: 0 },
  { code: 'SYP', country: 'سوريا', name: 'ليرة سورية', sym: 'ل.س', dec: 0 },
  { code: 'LBP', country: 'لبنان', name: 'ليرة لبنانية', sym: 'ل.ل', dec: 0 },
  { code: 'ILS', country: 'فلسطين', name: 'شيكل', sym: '₪', dec: 2 },
  { code: 'YER', country: 'اليمن', name: 'ريال يمني', sym: 'ر.ي', dec: 0 },
  { code: 'LYD', country: 'ليبيا', name: 'دينار ليبي', sym: 'د.ل', dec: 3 },
  { code: 'TND', country: 'تونس', name: 'دينار تونسي', sym: 'د.ت', dec: 3 },
  { code: 'DZD', country: 'الجزائر', name: 'دينار جزائري', sym: 'د.ج', dec: 2 },
  { code: 'MAD', country: 'المغرب', name: 'درهم مغربي', sym: 'د.م', dec: 2 },
  { code: 'SDG', country: 'السودان', name: 'جنيه سوداني', sym: 'ج.س', dec: 2 },
  { code: 'MRU', country: 'موريتانيا', name: 'أوقية', sym: 'أ.م', dec: 2 },
  { code: 'SOS', country: 'الصومال', name: 'شلن صومالي', sym: 'ش.ص', dec: 0 },
  { code: 'DJF', country: 'جيبوتي', name: 'فرنك جيبوتي', sym: 'ف.ج', dec: 0 },
  { code: 'KMF', country: 'جزر القمر', name: 'فرنك قمري', sym: 'ف.ق', dec: 0 },
  { code: 'USD', country: 'دولار أمريكي', name: 'دولار', sym: '$', dec: 2 }
];
let CUR = 'ج.م', CUR_SHORT = 'ج', CUR_DEC = 2;
function currentCurrency() { return CURRENCIES.find(c => c.code === settings.currency) || CURRENCIES[0]; }
function applyCurrency() {
  const c = currentCurrency();
  CUR = c.sym; CUR_SHORT = c.short || c.sym; CUR_DEC = c.dec;
  document.querySelectorAll('.cur').forEach(el => { el.textContent = CUR; });
  const sel = document.getElementById('currencySelect');
  if (sel) sel.value = c.code;
}
// المظهر: تلقائي (حسب الموبايل) / فاتح / ليلي
const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function themeMode() { return settings.theme === 'dark' || settings.theme === 'light' ? settings.theme : 'auto'; }
function isDarkNow() { const m = themeMode(); return m === 'dark' || (m === 'auto' && !!(darkQuery && darkQuery.matches)); }
function applyTheme() {
  const m = themeMode();
  if (m === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', m);
  const dark = isDarkNow();
  const btn = document.getElementById('themeBtn');
  if (btn) { btn.innerHTML = icon(dark ? 'sun' : 'moon'); btn.setAttribute('aria-label', dark ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الليلي'); }
  [['auto', 'themeAuto'], ['light', 'themeLight'], ['dark', 'themeDark']].forEach(([k, id]) => {
    const b = document.getElementById(id);
    if (b) { b.classList.toggle('on', m === k); b.setAttribute('aria-checked', m === k ? 'true' : 'false'); }
  });
  const tag = document.getElementById('themeTag');
  if (tag) tag.textContent = m === 'auto' ? `تلقائي (${dark ? 'ليلي' : 'فاتح'})` : (m === 'dark' ? 'ليلي' : 'فاتح');
}
function setTheme(mode) {
  settings.theme = mode === 'dark' || mode === 'light' ? mode : 'auto';
  saveSettings();
  applyTheme();
}
function toggleTheme() {
  setTheme(isDarkNow() ? 'light' : 'dark');
  showAppToast(isDarkNow() ? '🌙 الوضع الليلي' : '☀️ الوضع الفاتح');
}
if (darkQuery) { try { darkQuery.addEventListener('change', applyTheme); } catch (e) { try { darkQuery.addListener(applyTheme); } catch (e2) {} } }

function setCurrency(code) {
  if (!CURRENCIES.some(c => c.code === code)) return;
  settings.currency = code;
  saveSettings();
  applyCurrency();
  renderAll();
  const c = currentCurrency();
  showAppToast(`✔️ العملة: ${c.name} (${c.sym}) — اتطبقت على كل الأسعار`);
}

let appData = { invoiceTitle: DEFAULT_TITLE, techName: '', techPhone: '', logoData: '', showLogo: false, currentId: null, invoices: [] };
let customers = [];
let settings = { prices: {}, boardPts: {}, sticky: {} };
let currentCustomerId = null;
let editingCustomerId = null;
let editingTxnId = null;
let txnKind = 'payment';
let custTab = 'work';
let editingRoomIndex = null;
let editingItemIndex = null;
let itemUnit = 'عدد';
let matLists = [];
let currentMatListId = null;
let editingMatItemId = null;
let matItemUnit = 'عدد';
let pickTarget = null;
let currentView = 'home';
let lastTab = 'home';
let docsTab = 'inv';
let invFilter = 'all';
let currentPrintFontSize = 13;
let currentCellPadV = 5;
let previewDoc = null;                 // المستند المفتوح في المعاينة: () => إعادة الرسم

/* ---------------- أيقونات ---------------- */
const ICONS = {
  share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  arrow: '<path d="M19 12H5"/><path d="M11 18l-6-6 6-6"/>',
  panel: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18"/><path d="M16 15h2"/>',
  calc: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8"/><path d="M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18.5h.01M12 18.5h.01M16 18.5h.01"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
  download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
  upload: '<path d="M12 21V9"/><path d="M7 14l5-5 5 5"/><path d="M5 3h14"/>',
  undo: '<path d="M9 14l-5-5 5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  save: '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8"/><rect x="7" y="13" width="10" height="8"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/>',
  facebook: '<path d="M15 3h-2a4 4 0 0 0-4 4v3H7v4h2v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2z"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  printer: '<path d="M6 9V2h12v7"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v8H6z"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  pin: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 7h7M9 11h5"/>',
  back: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 10v4M18 10v4"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4a4 4 0 0 1 0 8"/><path d="M22 21a7 7 0 0 0-4-6.3"/>',
  layers: '<path d="M12 2l10 5-10 5L2 7z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
};
Object.assign(ICONS, T.icons || {});
function icon(name) { return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`; }
function hydrateIcons(root = document) {
  root.querySelectorAll('i[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon); });
}

/* ---------------- أدوات مساعدة ---------------- */
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmt(n) {
  const f = Math.pow(10, CUR_DEC);
  const v = Math.round((Number(n) || 0) * f) / f;
  return v.toLocaleString('en-US', { maximumFractionDigits: CUR_DEC });
}
function num(id) { return parseFloat(document.getElementById(id).value) || 0; }
// العدد مع المعدود بالشكل الصح: غرفة واحدة، غرفتين، 3 غرف، 11 غرفة — forms: [واحد، اتنين، جمع، مفرد]
function countWord(n, forms) {
  n = Math.round(Number(n) || 0);
  if (n === 0 && forms[4]) return forms[4];
  if (n === 1) return forms[0];
  if (n === 2) return forms[1];
  const r = n % 100;
  return `${fmt(n)} ${n === 0 || (r >= 3 && r <= 10) ? forms[2] : forms[3]}`;
}
// الرقم مع وحدته: 3 نقاط / 12 نقطة / 36.5 نقطة / 5 أجهزة (اللي مالوش جمع هنا بيتكتب زي ما هو: 5 متر، 20 م²)
const UNIT_MANY = { 'نقطة': 'نقاط', 'خط': 'خطوط', 'صاعد': 'صواعد', 'جهاز': 'أجهزة', 'حامل': 'حوامل', 'قطعة': 'قطع', 'فتحة': 'فتحات', 'باب': 'أبواب', 'شباك': 'شبابيك', 'درجة': 'درجات',
  'يوم': 'أيام', 'يومية': 'يوميات', 'ساعة': 'ساعات', 'نقلة': 'نقلات', 'مشوار': 'مشاوير', 'زيارة': 'زيارات', 'لوح': 'ألواح', 'كاميرا': 'كاميرات', 'طبق': 'أطباق', 'عتب': 'أعتاب',
  'كابينة': 'كبائن', 'فحص': 'فحوصات', 'غرفة': 'غرف', 'طقم': 'أطقم', 'ألف طوبة': 'آلاف طوبة',
  'لفة': 'لفات', 'علبة': 'علب', 'كرتونة': 'كراتين', 'شيكارة': 'شكاير', 'كيس': 'أكياس', 'عود': 'عيدان', 'ماسورة': 'مواسير', 'بلوكة': 'بلوكات', 'بستلة': 'بستلات', 'جالون': 'جوالين', 'جركن': 'جراكن', 'أنبوبة': 'أنابيب', 'أسطوانة': 'أسطوانات', 'بكرة': 'بكرات' };
function qtyUnit(n, unit) {
  n = Number(n) || 0;
  const r = n % 100, many = Number.isInteger(n) && r >= 3 && r <= 10;
  return `${fmt(n)} ${(many && UNIT_MANY[unit]) || unit || ''}`.trim();
}
// الكمية × السعر في كشف الحساب: لو السطر ضاق القوس كله بينزل سطر لوحده بدل ما الرقم يتفصل عن «ج.م»
const qtyPrice = text => `<span class="nw">(${text})</span>`;
const ITEM_FORMS = ['بند واحد', 'بندين', 'بنود', 'بند'];
const KIND_FORMS = ['صنف واحد', 'صنفين', 'أصناف', 'صنف', 'مفيش أصناف'], MOVE_FORMS = ['حركة واحدة', 'حركتين', 'حركات', 'حركة', 'مفيش حركات'], INVOICE_FORMS = ['فاتورة واحدة', 'فاتورتين', 'فواتير', 'فاتورة'];
function azProfile() { try { return JSON.parse(localStorage.getItem('arzaqi_profile_v1') || '{}') || {}; } catch (e) { return {}; } }
function showAppToast(msg) {
  const t = document.getElementById('appToast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}
function showAppConfirm(msg, onConfirm) {
  const modal = document.getElementById('appConfirmModal');
  document.getElementById('appConfirmText').textContent = msg;
  modal.classList.add('open');
  document.getElementById('appConfirmYesBtn').onclick = () => { modal.classList.remove('open'); onConfirm(); };
  document.getElementById('appConfirmNoBtn').onclick = () => modal.classList.remove('open');
}

/* ---------------- النوافذ وزر الرجوع في أندرويد ---------------- */
const overlayStack = [];
const OVERLAYS = {
  room: { open: () => toggleSheet('room', true), close: () => { toggleSheet('room', false); resetRoomForm(); } },
  actions: { open: () => toggleSheet('actions', true), close: () => toggleSheet('actions', false) },
  custEdit: { open: () => toggleSheet('custEdit', true), close: () => toggleSheet('custEdit', false) },
  txn: { open: () => toggleSheet('txn', true), close: () => toggleSheet('txn', false) },
  mode: { open: () => toggleSheet('mode', true), close: () => toggleSheet('mode', false) },
  create: { open: () => toggleSheet('create', true), close: () => toggleSheet('create', false) },
  // صفحة عمل الفاتورة (الخطوات 1-2-3): زر الرجوع في أندرويد يرجّع للقسم اللي كنت فيه
  editor: {
    open: () => { document.body.classList.add('in-editor'); },
    close: () => { document.body.classList.remove('in-editor'); showView(lastTab); }
  },
  item: { open: () => toggleSheet('item', true), close: () => { toggleSheet('item', false); editingItemIndex = null; } },
  matItem: { open: () => toggleSheet('matItem', true), close: () => { toggleSheet('matItem', false); editingMatItemId = null; } },
  pick: { open: () => toggleSheet('pick', true), close: () => { toggleSheet('pick', false); pickTarget = null; } },
  matlist: {
    open: () => { const pg = document.getElementById('matPage'); pg.classList.add('open'); pg.scrollTop = 0; },
    close: () => {
      document.getElementById('matPage').classList.remove('open');
      flushMatLedgerSync();
      currentMatListId = null;
      if (currentView === 'docs') renderMatLists();
      if (currentView === 'home') renderHome();
      if (currentCustomerId) renderCustomerPage();
    }
  },
  customer: {
    open: () => { const pg = document.getElementById('customerPage'); pg.classList.add('open'); pg.scrollTop = 0; },
    close: () => { document.getElementById('customerPage').classList.remove('open'); currentCustomerId = null; if (currentView === 'ledger') renderLedger(); if (currentView === 'home') renderHome(); }
  },
  preview: { open: () => { document.getElementById('printPreviewModal').style.display = 'block'; }, close: () => { document.getElementById('printPreviewModal').style.display = 'none'; } }
};
function toggleSheet(name, open) {
  document.getElementById(name + 'Sheet').classList.toggle('open', open);
  document.getElementById(name + 'Backdrop').classList.toggle('open', open);
}
// صفحة الفاتورة صفحة عادية بتتسكرول؛ القفل للنوافذ المنبثقة بس
function lockBodyScroll() { document.body.style.overflow = overlayStack.some(n => n !== 'editor') ? 'hidden' : ''; }
function openOverlay(name) {
  if (overlayStack[overlayStack.length - 1] === name) return;
  OVERLAYS[name].open();
  overlayStack.push(name);
  lockBodyScroll();
  try { history.pushState({ ovDepth: overlayStack.length }, ''); } catch (e) {}
}
function closeOverlay() {
  if (!overlayStack.length) return;
  try { history.back(); } catch (e) { popOverlay(); }
}
function popOverlay() {
  const name = overlayStack.pop();
  if (name) OVERLAYS[name].close();
  lockBodyScroll();
}
window.addEventListener('popstate', e => {
  const confirmModal = document.getElementById('appConfirmModal');
  if (confirmModal.classList.contains('open')) confirmModal.classList.remove('open');
  const depth = (e.state && e.state.ovDepth) || 0;
  while (overlayStack.length > depth) popOverlay();
});
// يغلق كل النوافذ المفتوحة ثم ينفذ الإجراء بعد اكتمال الرجوع
function inEditor() { return overlayStack.includes('editor'); }
// يقفل النوافذ المفتوحة فوق صفحة الفاتورة (ويسيب الصفحة نفسها)، ثم ينفذ الإجراء
function closeAllThen(fn) {
  const ed = overlayStack.lastIndexOf('editor');
  const n = overlayStack.length - (ed + 1);
  if (!n) { fn(); return; }
  const handler = () => { window.removeEventListener('popstate', handler); setTimeout(fn, 30); };
  window.addEventListener('popstate', handler);
  try { history.go(-n); } catch (e) { window.removeEventListener('popstate', handler); while (overlayStack.length) popOverlay(); fn(); }
}
// يقفل كل حاجة بما فيها صفحة الفاتورة
function closeEverythingThen(fn) {
  const n = overlayStack.length;
  if (!n) { fn(); return; }
  const handler = () => { window.removeEventListener('popstate', handler); setTimeout(fn, 30); };
  window.addEventListener('popstate', handler);
  try { history.go(-n); } catch (e) { window.removeEventListener('popstate', handler); while (overlayStack.length) popOverlay(); fn(); }
}
function exitEditor() { if (inEditor()) closeEverythingThen(() => {}); }
function closeTopThen(fn) {
  if (!overlayStack.length) { fn(); return; }
  const handler = () => { window.removeEventListener('popstate', handler); setTimeout(fn, 30); };
  window.addEventListener('popstate', handler);
  closeOverlay();
}
function openActions() { openOverlay('actions'); }
function runAction(fn) { closeAllThen(fn); }

/* ---------------- التنقل بين الأقسام ---------------- */
// الأقسام: الرئيسية / الفواتير / العملاء / المزيد — وصفحة الفاتورة بخطواتها الثلاث
function switchView(key) {
  if (key === 'saved' || key === 'materials') { docsTab = key === 'materials' ? 'mat' : 'inv'; key = 'docs'; }
  if (EDITOR_VIEWS.includes(key)) { openEditor(key); return; }
  lastTab = key;
  if (inEditor()) { exitEditor(); return; }
  showView(key);
}
function openEditor(step) {
  if (!inEditor()) openOverlay('editor');
  showView(step || 'pricing');
}
function showView(key) {
  currentView = key;
  const isEd = EDITOR_VIEWS.includes(key);
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + key));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.id === 'navBtn-' + key));
  const order = EDITOR_VIEWS.indexOf(key);
  EDITOR_VIEWS.forEach((v, i) => { const b = document.getElementById('stepBtn-' + v); b.classList.toggle('on', i === order); b.classList.toggle('done', order > i); });
  document.getElementById('headerTitle').textContent = (key === 'rooms' && isItemsMode(getCurrentInvoice())) ? 'بنود الفاتورة' : VIEW_TITLES[key];
  document.getElementById('tabTitle').textContent = VIEW_TITLES[key] || 'أرزقي | Arzoqi';
  document.getElementById('addRoomFab').classList.toggle('hidden', key !== 'rooms');
  if (isEd) renderEditorBar();
  if (key === 'home') renderHome();
  if (key === 'docs') { setDocsTab(docsTab); }
  if (key === 'ledger') renderLedger();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function manualSaveToast() {
  saveToStorage();
  showAppToast('✔️ تم حفظ الفاتورة والبيانات على الهاتف.');
}

/* ---------------- اللوجو ---------------- */
function uploadLogoFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 300 / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      appData.logoData = canvas.toDataURL('image/png');
      appData.showLogo = true;
      appData.logoOff = false;
      saveToStorage();
      renderLogoUI();
      showAppToast('✔️ تم حفظ اللوجو');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
  event.target.value = '';
}
// لوجو المستندات: لوجو القسم، ولو مفيش يبقى لوجو «بياناتي» — ولو صاحب الشغل خبّاه (logoOff) مفيش لوجو خالص
function docLogo() { return appData.logoOff ? false : (appData.showLogo && appData.logoData) || azProfile().logo || ''; }
function setLogoShown(on) {
  appData.logoOff = !on;
  appData.showLogo = !!on;
  saveToStorage();
  renderLogoUI();
}
function removeLogo() {
  appData.logoData = '';
  appData.showLogo = false;
  saveToStorage();
  renderLogoUI();
}
function renderLogoUI() {
  const img = document.getElementById('logoThumbImg');
  document.getElementById('showLogoCheck').checked = !!docLogo();
  const has = !!appData.logoData;
  img.classList.toggle('hidden', !has);
  document.getElementById('logoPlaceholder').classList.toggle('hidden', has);
  document.getElementById('removeLogoBtn').classList.toggle('hidden', !has);
  document.getElementById('logoStatus').textContent = has ? 'اللوجو جاهز للطباعة' : azProfile().logo ? 'لوجو «بيانات الصنايعي» هو اللي بيظهر' : 'لم يتم اختيار لوجو';
  if (has) img.src = appData.logoData;
}

/* ---------------- التخزين والفواتير ---------------- */
function normalizeInvoices() {
  appData.invoices = appData.invoices.filter(i => i && i.id);
  appData.invoices.forEach(inv => {
    if (inv.billingMode !== 'items') inv.billingMode = 'points';
    ['items', 'rooms'].forEach(k => { if (!Array.isArray(inv[k])) inv[k] = []; });
    ['prices', 'board', 'boardPts', 'info'].forEach(k => { if (!inv[k] || typeof inv[k] !== 'object') inv[k] = {}; });
    ['clientPhone', 'clientAddress', 'date'].forEach(k => { if (typeof inv[k] !== 'string') inv[k] = inv[k] == null ? '' : String(inv[k]); });
    ['paidAmount', 'discountAmount', 'materialsDue'].forEach(k => { inv[k] = Number(inv[k]) || 0; });
    if (SEG && !SEG.opts.some(o => o.v === inv.seg)) inv.seg = SEG.opts[0].v;
    inv.rooms.forEach(r => { if (!r.v || typeof r.v !== 'object') r.v = {}; if (!Array.isArray(r.extras)) r.extras = []; });
  });
}

function loadFromParsed(parsed) {
  appData = {
    invoiceTitle: parsed.invoiceTitle || DEFAULT_TITLE,
    techName: parsed.techName || '',
    techPhone: parsed.techPhone || '',
    logoData: parsed.logoData || '',
    showLogo: !!parsed.showLogo,
    logoOff: !!parsed.logoOff,
    currentId: parsed.currentId || null,
    invoices: Array.isArray(parsed.invoices) ? parsed.invoices : []
  };
  normalizeInvoices();
}

function saveToStorage() {
  syncLinkedInvoices();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appData)); }
  catch (e) { showAppToast('⚠️ تعذر الحفظ: مساحة التخزين ممتلئة'); }
}

// لو لسه مفيش ولا فاتورة: فاتورة فاضية في الذاكرة بس (علشان الشاشات تترسم) ومش بتتحفظ ولا بتتعد
let draftInvoice = null;
function getCurrentInvoice() {
  return appData.invoices.find(inv => inv.id === appData.currentId) || appData.invoices[0] || (draftInvoice || (draftInvoice = blankInvoice('points')));
}

// سعر جديد لأي فاتورة: «أسعاري» من الإعدادات، وإلا آخر سعر اتكتب في القسم — ولو مفيش بيفضل فاضي (من غير أسعار مخترعة)
function azPrice(k, d) { try { return window.ArzoqiPrices ? window.ArzoqiPrices.val(T.id, k, d) : d; } catch (e) { return d; } }
function priceSetKey(seg) { return SEG && SEG.swap ? String(seg) : 'all'; }
function allPriceKeys() { return PR.fields.map(f => f.k).concat(BD ? BD.fields.filter(f => f.price).map(f => f.price) : []); }
function defaultPrices(seg) {
  const last = (settings.prices || {})[priceSetKey(seg)] || {};
  const main = !(SEG && SEG.swap) || seg === SEG.opts[0].v;   // «أسعاري» = أسعار المصنعية (الاختيار الأول)
  const out = {};
  allPriceKeys().forEach(k => {
    const f = priceField(k), l = Number(last[k]) || 0;
    if (f && f.cfg) { out[k] = ptsPer(last[k], f.def); return; }                    // إعداد حساب (زي خصم الباب) مش سعر
    out[k] = Number(main && k !== 'oldPoint' ? azPrice(k, l) : l) || 0;
    if (!out[k] && main && f && f.from) out[k] = r2(azPrice(f.from[0], 0) * f.from[1]);
  });
  if ('oldPoint' in out) out.oldPoint = 0;
  return out;
}
function rememberPrices(inv) {
  const key = priceSetKey(inv.seg), cur = Object.assign({}, inv.prices);
  delete cur.oldPoint;
  if (JSON.stringify((settings.prices || {})[key]) === JSON.stringify(cur)) return;
  settings.prices = Object.assign({}, settings.prices, { [key]: cur });
  saveSettings();
}

function blankInvoice(mode) {
  const seg = SEG ? (SEG.remember && SEG.opts.some(o => o.v === settings.seg) ? settings.seg : SEG.opts[0].v) : '';
  const boardPts = {};
  if (BD) BD.fields.forEach(f => { if (f.pts) boardPts[f.k] = ptsPer((settings.boardPts || {})[f.k], f.pts); });
  return {
    billingMode: mode === 'items' ? 'items' : 'points',
    items: [],
    id: 'inv_' + Date.now(),
    createdAt: Date.now(),
    clientName: '',
    clientPhone: '',
    clientAddress: '',
    date: new Date().toLocaleDateString('ar-EG'),
    seg,
    prices: defaultPrices(seg),
    board: {},
    boardPts,
    info: {},
    paidAmount: 0,
    discountAmount: 0,
    materialsDue: 0,
    rooms: []
  };
}
function createNewInvoice(goPricing = true, mode = 'points') {
  const inv = blankInvoice(mode);
  while (appData.invoices.some(i => i.id === inv.id)) inv.id += '0';
  inv.clientName = 'عميل جديد ' + (appData.invoices.length + 1);
  draftInvoice = null;
  appData.invoices.unshift(inv);
  appData.currentId = inv.id;
  editingRoomIndex = null;
  saveToStorage();
  renderAll();
  if (goPricing) { openEditor('pricing'); showAppToast('✔️ تم إنشاء فاتورة جديدة'); }
}

function deleteCurrentInvoice() { deleteInvoice(appData.currentId, true); }
function deleteInvoice(id, fromEditor = false) {
  const inv = appData.invoices.find(i => i.id === id);
  if (!inv) return;
  const holder = inv.customerId ? getCustomer(inv.customerId) : null;
  const extra = holder ? `\nالفاتورة مربوطة بنوتة "${holder.name}"، وهتتشال من حسابه (الدفعات المسجلة في النوتة هتفضل زي ما هي).` : '';
  showAppConfirm(`حذف فاتورة "${inv.clientName}" نهائياً؟${extra}`, () => {
    appData.invoices = appData.invoices.filter(i => i.id !== id);
    editingRoomIndex = null;
    if (!appData.invoices.length) { appData.currentId = null; draftInvoice = null; }
    else if (appData.currentId === id) appData.currentId = appData.invoices[0].id;
    const done = () => {
      saveToStorage();
      saveCustomers();
      renderAll();
      renderInvoiceList();
      if (currentCustomerId) renderCustomerPage();
      showAppToast('تم حذف الفاتورة');
    };
    if (fromEditor) { done(); exitEditor(); } else done();
  });
}

function switchInvoice(id) {
  appData.currentId = id;
  editingRoomIndex = null;
  saveToStorage();
  resetRoomForm();
  renderAll();
}
function openInvoice(id, step) {
  switchInvoice(id);
  openEditor(step || 'summary');
}
// فاتورة جديدة: يسأل المستخدم الأول هيحاسب بنظام إيه
let pendingNewInvoiceCustomer = null;
function startNewInvoice(customerId = null) {
  pendingNewInvoiceCustomer = customerId || null;
  const last = settings.lastMode === 'items' ? 'items' : 'points';
  document.getElementById('pickModePoints').classList.toggle('on', last === 'points');
  document.getElementById('pickModeItems').classList.toggle('on', last === 'items');
  openOverlay('mode');
}
function chooseNewInvoiceMode(mode) {
  const customerId = pendingNewInvoiceCustomer;
  pendingNewInvoiceCustomer = null;
  settings.lastMode = mode; saveSettings();
  closeAllThen(() => {
    createNewInvoice(true, mode);
    const c = customerId ? getCustomer(customerId) : null;
    if (c) doLinkInvoice(getCurrentInvoice(), c, true);
    if (mode === 'items') showAppToast('✔️ فاتورة جديدة بنظام البنود المنفصلة');
  });
}
function setBillingMode(mode) {
  const inv = getCurrentInvoice();
  if (inv.billingMode === mode) return;
  inv.billingMode = mode;
  settings.lastMode = mode; saveSettings();
  saveToStorage();
  renderAll();
  const kept = mode === 'items' ? (inv.rooms.length || Object.values(inv.board).some(v => Number(v) > 0)) : inv.items.length;
  showAppToast(mode === 'items' ? `✔️ الفاتورة دي بقت بنظام البنود المنفصلة${kept ? ` — ${PL.many} محفوظة لو رجعت لها` : ''}`
                                : `✔️ الفاتورة دي رجعت: ${T.mode.name}${kept ? ' — البنود محفوظة لو رجعت لها' : ''}`);
}

function setPriceSeg(v) {
  const inv = getCurrentInvoice();
  if (!SEG || inv.seg === v) return;
  if (SEG.swap) {
    // كل اختيار ليه أسعاره: أسعار الاختيار التاني في نفس الفاتورة بتفضل محفوظة لو رجعت له
    inv.otherPrices = Object.assign({}, inv.otherPrices, { [inv.seg]: inv.prices });
    const cfg = {};
    PR.fields.forEach(f => { if (f.cfg) cfg[f.k] = inv.prices[f.k]; });
    inv.prices = Object.assign(defaultPrices(v), inv.otherPrices[v] || {}, cfg);
  }
  inv.seg = v;
  if (SEG.remember) { settings.seg = v; saveSettings(); }
  saveToStorage();
  renderAll();
}

function saveInvoiceMeta() {
  const inv = getCurrentInvoice();
  const val = id => document.getElementById(id).value.trim();
  inv.clientName = val('clientName') || 'بدون اسم';
  inv.date = document.getElementById('invoiceDate').value;
  inv.clientPhone = val('clientPhone');
  inv.clientAddress = val('clientAddress');
  PR.fields.forEach(f => { inv.prices[f.k] = f.cfg ? readPts('pr_' + f.k, f.def) : num('pr_' + f.k); });
  if (T.info) T.info.fields.forEach(f => { inv.info[f.k] = val('info_' + f.k); });
  rememberPrices(inv);
  if (!inv.customerId) inv.paidAmount = num('paidAmount');
  inv.discountAmount = num('discountAmount');
  saveToStorage();
  renderSystemNotice();
  renderRoomsAndSummary();
}
// بياناتك على الفاتورة (المزيد) — لكل فواتير القسم
function saveBusinessMeta() {
  appData.invoiceTitle = document.getElementById('invoiceTitle').value || DEFAULT_TITLE;
  appData.techName = document.getElementById('techName').value.trim();
  appData.techPhone = document.getElementById('techPhone').value.trim();
  saveToStorage();
}

function saveBoardData() {
  if (!BD) return;
  const inv = getCurrentInvoice();
  BD.fields.forEach(f => {
    inv.board[f.k] = num('bd_' + f.k);
    if (f.pts) inv.boardPts[f.k] = readPts('bp_' + f.k, f.pts);
    else inv.prices[f.price] = num('bp_' + f.k);
  });
  rememberPrices(inv);
  if (JSON.stringify(settings.boardPts) !== JSON.stringify(inv.boardPts)) { settings.boardPts = Object.assign({}, inv.boardPts); saveSettings(); }
  saveToStorage();
  renderRoomsAndSummary();
}

/* ---------------- المكان / القطعة ---------------- */
const EXTRAS = PL.extrasName || 'البنود الإضافية';
const isPick = f => f.type === 'seg' || f.type === 'chips';
function fieldHTML(f) {
  const id = 'f_' + f.k, wide = isPick(f) ? ' wide' : '';
  const hint = `<div class="hint" id="${id}_hint">${typeof f.hint === 'string' ? esc(f.hint) : ''}</div>`;
  if (isPick(f)) {
    const btns = f.opts.map(o => `<button type="button" data-v="${esc(o[0])}"${f.type === 'chips' ? ' class="chip"' : ''}>${esc(o[1])}</button>`).join('');
    return `<div class="field${wide}" id="${id}_box"><label>${esc(f.label)}</label><div class="${f.type === 'chips' ? 'unit-chips' : 'segmented' + (f.opts.length > 2 ? ' s3' : '')}" id="${id}" data-pick="${f.k}" role="group" aria-label="${esc(f.label)}">${btns}</div>${hint}</div>`;
  }
  if (f.type === 'text') return `<div class="field${wide}" id="${id}_box"><label for="${id}">${esc(f.label)}</label><input type="text" id="${id}" placeholder="${esc(f.ph || '')}">${hint}</div>`;
  if (f.type === 'price') return `<div class="field${wide}" id="${id}_box"><label for="${id}">${esc(f.label)}</label><input type="number" inputmode="decimal" id="${id}" min="0" step="any" placeholder="${esc(f.ph || '')}">${hint}</div>`;
  const st = f.step || 1;
  return `<div class="field${wide}" id="${id}_box"><label for="${id}">${esc(f.label)}</label>
      <div class="stepper"><button type="button" data-step="${st}" aria-label="زيادة">+</button><input type="number" inputmode="decimal" id="${id}" min="0" step="any" placeholder="${esc(f.ph || '0')}"><button type="button" data-step="-${st}" aria-label="نقصان">−</button></div>${hint}</div>`;
}
let pickValues = {};
function setPick(k, v) {
  pickValues[k] = v;
  document.querySelectorAll(`#f_${k} [data-v]`).forEach(b => b.classList.toggle('on', b.dataset.v === String(v)));
}
function fieldDefault(f) {
  const last = f.sticky ? (settings.sticky || {})[f.k] : undefined;
  if (isPick(f)) return f.opts.some(o => o[0] === last) ? last : f.def || f.opts[0][0];
  if (last != null && last !== '') return last;
  return f.def != null ? f.def : '';
}
function fillFields(v, isNew) {
  FIELDS.forEach(f => {
    const x = v[f.k];
    if (isPick(f)) setPick(f.k, f.opts.some(o => o[0] === x) ? x : (isNew ? fieldDefault(f) : f.def || f.opts[0][0]));
    else document.getElementById('f_' + f.k).value = x != null && x !== 0 ? x : (isNew ? fieldDefault(f) : (x == null && f.def != null ? f.def : ''));
  });
}
function rawFields() {
  const v = {};
  FIELDS.forEach(f => {
    if (isPick(f)) v[f.k] = pickValues[f.k];
    else if (f.type === 'text') v[f.k] = document.getElementById('f_' + f.k).value.trim();
    else v[f.k] = num('f_' + f.k);
  });
  return v;
}
// خانة مش ظاهرة للاختيار الحالي مش بتدخل في الحساب ولا بتتحفظ
function readFields() {
  const v = rawFields();
  FIELDS.filter(f => f.when && !f.when(v)).forEach(f => { delete v[f.k]; });
  return v;
}
// فيه مقاسات اتكتبت؟ (غير القيم اللي بتيجي جاهزة)
function fieldsTouched() {
  return FIELDS.some(f => !isPick(f) && document.getElementById('f_' + f.k).value !== String(fieldDefault(f)));
}
// الخانات بتترص اتنين اتنين — ولو الأخيرة لوحدها بتاخد السطر كله
function layoutFields(v) {
  let run = [];
  const box = f => document.getElementById('f_' + f.k + '_box');
  const flush = () => { run.forEach((f, i) => box(f).classList.toggle('wide', run.length % 2 === 1 && i === run.length - 1)); run = []; };
  FIELDS.forEach(f => {
    const show = !f.when || f.when(v);
    box(f).classList.toggle('hidden', !show);
    if (!show) return;
    if (isPick(f)) flush(); else run.push(f);
  });
  flush();
}

function setRoomName(name) { document.getElementById('roomName').value = name; }
function addExtraItemRow(name = '', qty = '', price = '') {
  const div = document.createElement('div');
  div.className = 'extra-row extra-item-row';
  div.innerHTML = `
    <input type="text" class="ex-name" placeholder="${esc(T.items.extraPh)}" value="${esc(name)}">
    <input type="number" inputmode="decimal" class="ex-qty" min="0" step="any" placeholder="العدد" value="${esc(qty)}">
    <input type="number" inputmode="decimal" class="ex-price" min="0" step="any" placeholder="السعر" value="${esc(price)}">
    <button type="button" class="btn btn-danger btn-icon" aria-label="حذف البند">${icon('x')}</button>`;
  div.querySelector('button').onclick = () => { div.remove(); updateRoomLivePreview(); };
  document.getElementById('extraItemsContainer').appendChild(div);
}
// بند إضافي مكتوب من غير عدد = واحد، ومن غير اسم = «بند إضافي» — علشان مفيش بند بسعره يضيع من غير ما ياخد باله
function getExtraItemsFromForm() {
  const items = [];
  document.querySelectorAll('#extraItemsContainer .extra-item-row').forEach(r => {
    const val = c => r.querySelector(c).value.trim();
    const name = val('.ex-name'), price = parseFloat(val('.ex-price')) || 0;
    const qty = val('.ex-qty') === '' ? (name || price ? 1 : 0) : parseFloat(val('.ex-qty')) || 0;
    if ((name || price) && qty > 0) items.push({ name: name || 'بند إضافي', qty, price });
  });
  return items;
}
function readRoomForm(defaultName) {
  return {
    name: document.getElementById('roomName').value.trim() || defaultName,
    note: document.getElementById('roomNote').value.trim(),
    v: readFields(),
    extras: getExtraItemsFromForm()
  };
}

function updateRoomLivePreview() {
  const inv = getCurrentInvoice();
  const r = readRoomForm(''), c = calculateRoom(r, inv);
  const H = helpers(inv);
  layoutFields(rawFields());
  FIELDS.forEach(f => { if (typeof f.hint === 'function') document.getElementById('f_' + f.k + '_hint').textContent = f.hint(r.v, H, c) || ''; });
  document.getElementById('roomLivePts').textContent = [`إجمالي ${PL.the}`, measureText(c.measure), c.note, c.tip].filter(Boolean).join(' · ');
  document.getElementById('roomLiveTotal').textContent = `${fmt(c.totalCost)} ${CUR}`;
  const miss = document.getElementById('roomMissing');
  miss.classList.toggle('hidden', !c.missing.length);
  miss.textContent = c.missing.length ? `⚠️ لسه من غير سعر: ${c.missing.join('، ')} — اكتب السعر في خطوة «العميل» (كارت ${PR.title}).` : '';
}

function openRoomSheet() {
  if (editingRoomIndex === null) resetRoomForm();
  updateRoomLivePreview();
  openOverlay('room');
}

function saveRoom() {
  const inv = getCurrentInvoice();
  const roomObj = readRoomForm(`${PL.one} ${inv.rooms.length + 1}`);
  const wasEditing = editingRoomIndex !== null;
  if (wasEditing) inv.rooms[editingRoomIndex] = roomObj;
  else inv.rooms.push(roomObj);
  const keep = {};
  FIELDS.forEach(f => { if (f.sticky && roomObj.v[f.k] != null && roomObj.v[f.k] !== '' && roomObj.v[f.k] !== 0) keep[f.k] = roomObj.v[f.k]; });
  settings.sticky = Object.assign({}, settings.sticky, keep); saveSettings();
  saveToStorage();
  renderRoomsAndSummary();
  closeOverlay();
  showAppToast(wasEditing ? `✔️ تم تحديث ${PL.the}` : `✔️ تمت إضافة "${roomObj.name}"`);
}

function editRoom(index) {
  const r = getCurrentInvoice().rooms[index];
  editingRoomIndex = index;
  document.getElementById('roomFormTitle').textContent = 'تعديل: ' + r.name;
  document.getElementById('saveRoomBtn').textContent = 'تحديث ' + PL.the;
  document.getElementById('roomName').value = r.name;
  document.getElementById('roomNote').value = r.note || '';
  fillFields(r.v, false);
  document.getElementById('extraItemsContainer').innerHTML = '';
  (r.extras || []).forEach(ex => addExtraItemRow(ex.name, ex.qty, ex.price));
  openRoomSheet();
}

function deleteRoom(index) {
  showAppConfirm(`حذف "${getCurrentInvoice().rooms[index].name}" من الفاتورة؟`, () => {
    getCurrentInvoice().rooms.splice(index, 1);
    if (editingRoomIndex === index) resetRoomForm();
    saveToStorage();
    renderRoomsAndSummary();
  });
}

function resetRoomForm() {
  editingRoomIndex = null;
  document.getElementById('roomFormTitle').textContent = 'إضافة ' + PL.one;
  document.getElementById('saveRoomBtn').textContent = 'حفظ ' + PL.the;
  document.getElementById('roomName').value = '';
  document.getElementById('roomNote').value = '';
  fillFields({}, true);
  document.getElementById('extraItemsContainer').innerHTML = '';
}

/* ---------------- البنود المنفصلة ---------------- */
function isItemsMode(inv) { return !!inv && inv.billingMode === 'items'; }
function fabAdd() { if (isItemsMode(getCurrentInvoice())) openItemSheet(null); else openRoomSheet(); }
function renderUnitChips(boxId, units, current, onPick) {
  const box = document.getElementById(boxId);
  box.innerHTML = units.map(u => `<button type="button" class="chip${u === current ? ' on' : ''}" data-u="${esc(u)}">${esc(u)}</button>`).join('');
  box.onclick = e => { const b = e.target.closest('.chip'); if (b) onPick(b.dataset.u); };
}
function initItemSheet() {
  const chips = document.getElementById('itemChips');
  chips.innerHTML = WORKS.map(w => `<button type="button" class="chip" data-name="${esc(w.n)}" data-unit="${esc(w.u)}">${esc(w.n)}</button>`).join('');
  chips.addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    document.getElementById('itemName').value = b.dataset.name;
    if (!document.getElementById('itemQty').value) document.getElementById('itemQty').value = 1;
    setItemUnit(b.dataset.unit);
    updateItemLive();
  });
  document.getElementById('itemSheet').addEventListener('input', updateItemLive);
}
function setItemUnit(u) { itemUnit = u; renderUnitChips('itemUnits', ITEM_UNITS.includes(u) ? ITEM_UNITS : ITEM_UNITS.concat(u), itemUnit, setItemUnit); updateItemLive(); }
function updateItemLive() {
  const q = num('itemQty'), p = num('itemPrice');
  document.getElementById('itemLiveQty').textContent = `${fmt(q || 0)} ${itemUnit} × ${fmt(p)} ${CUR}`;
  document.getElementById('itemLiveTotal').textContent = `${fmt(q * p)} ${CUR}`;
}
function openItemSheet(index) {
  const inv = getCurrentInvoice();
  const it = index !== null && index !== undefined ? inv.items[index] : null;
  editingItemIndex = it ? index : null;
  document.getElementById('itemFormTitle').textContent = it ? 'تعديل البند' : 'إضافة بند';
  document.getElementById('saveItemBtn').textContent = it ? 'تحديث البند' : 'حفظ البند';
  document.getElementById('itemName').value = it ? it.name : '';
  document.getElementById('itemQty').value = it ? it.qty : 1;
  document.getElementById('itemPrice').value = it ? (it.price || '') : '';
  document.getElementById('itemNote').value = it ? (it.note || '') : '';
  document.getElementById('deleteItemBtn').classList.toggle('hidden', !it);
  setItemUnit(it ? (it.unit || 'عدد') : 'عدد');
  openOverlay('item');
  editingItemIndex = it ? index : null;
}
function saveItem() {
  const inv = getCurrentInvoice();
  const name = document.getElementById('itemName').value.trim();
  if (!name) { showAppToast('⚠️ اكتب اسم البند أولاً'); return; }
  const qty = num('itemQty') || 1;
  const obj = { name, qty, unit: itemUnit, price: num('itemPrice'), note: document.getElementById('itemNote').value.trim() };
  const wasEditing = editingItemIndex !== null;
  if (wasEditing) inv.items[editingItemIndex] = obj; else inv.items.push(obj);
  saveToStorage();
  renderRoomsAndSummary();
  closeOverlay();
  showAppToast(wasEditing ? '✔️ تم تحديث البند' : `✔️ تمت إضافة "${name}"`);
}
function deleteItem() {
  const idx = editingItemIndex;
  if (idx === null) return;
  showAppConfirm('حذف هذا البند من الفاتورة؟', () => {
    getCurrentInvoice().items.splice(idx, 1);
    saveToStorage();
    renderRoomsAndSummary();
    closeOverlay();
  });
}
function calculateItems(inv) {
  let total = 0;
  const rows = (inv.items || []).map(it => { const c = round2((Number(it.qty) || 0) * (Number(it.price) || 0)); total = round2(total + c); return c; });
  return { rows, total, count: rows.length };
}
function itemQtyText(it) { return it.unit === 'مقطوعية' && Number(it.qty) === 1 ? 'مقطوعية' : qtyUnit(it.qty, it.unit); }

/* =========================================================
   العمليات الحسابية
   ========================================================= */
const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
function ptsPer(v, d) { return (typeof v === 'number' && isFinite(v) && v >= 0) ? v : d; }
function readPts(id, d) {
  const raw = document.getElementById(id).value.trim();
  const v = parseFloat(raw);
  return (raw !== '' && isFinite(v) && v >= 0) ? v : d;
}
function priceField(k) { return PR.fields.find(f => f.k === k) || null; }

/**
 * أدوات الحساب اللي بتتبعت لملف القسم (trade.js):
 *   H.price(k)                      سعر من كارت الأسعار
 *   H.line(k, label, unit, qty, o)  بند بسعر الخانة k (o.price سعر خاص، o.col عمود في الفاتورة، o.m يدخل في إجمالي القياس)
 *   H.pts(label, qty, each, o)      بند بالنقاط (o.finish: تشطيب بالسعر الحالي في «النظام القديم»)
 *   H.dims([5, 4, 3])               «5 × 4 × 3 م»
 *   H.floor(v) / H.space(v)         مساحة الأرضية · صافي الحوائط والسقف بعد خصم الأبواب والشبابيك
 *   o.lump                          مبلغ مقطوع (مصنعية) — بيظهر من غير كمية
 * الكميات بتتقرّب لرقمين بعد العلامة قبل الضرب، علشان الأرقام المكتوبة في الفاتورة تتراجع بالآلة الحاسبة وتطلع زي ما هي.
 */
function helpers(inv) {
  const P = k => { const f = priceField(k), v = (inv.prices || {})[k]; return f && f.cfg ? ptsPer(v, f.def) : Number(v) || 0; };
  const old = inv.seg === 'old';
  const now = P('point'), avg = (P('oldPoint') + now) / 2;
  const dims = (a, u) => { const x = a.filter(n => Number(n) > 0).map(n => fmt(n)); return x.length ? x.join(' × ') + ' ' + (u || 'م') : ''; };
  return {
    inv, seg: inv.seg, price: P, r2, trade: T,
    // تلميح السعر تحت الخانة: «بسعر المتر: 35 ج.م» أو تنبيه لو السعر لسه مش مكتوب
    hintPrice: (k, txt) => (P(k) > 0 ? `${txt}: ${fmt(P(k))} ${CUR}` : txt),
    baseRate: old ? avg : now, finishRate: now, avgRate: avg, isOld: old,
    line: (k, label, unit, qty, o = {}) => ({ k, label, unit, qty: r2(qty), price: o.price > 0 ? Number(o.price) : P(k), col: o.col || '', m: o.m !== false, own: o.price > 0, lump: !!o.lump }),
    pts: (label, qty, each, o = {}) => ({ k: 'point', label, unit: o.unit || '', qty: r2(qty), pts: r2(qty * each), stage: o.finish ? 'finish' : 'base', price: o.finish ? now : (old ? avg : now), col: o.col || '', m: true }),
    dims, pieces: n => countWord(n, ['قطعة واحدة', 'قطعتين', 'قطع', 'قطعة']),
    // مساحة الأرضية أو السقف: طول × عرض، أو مساحة جاهزة
    floor: v => r2(v.shape === 'area' ? v.area : (v.len || 0) * (v.wid || 0)),
    // غرفة كاملة / حائط / مساحة جاهزة: صافي الحوائط بعد خصم الأبواب والشبابيك، ومساحة السقف
    space: v => {
      const n = k => Number(v[k]) || 0, s = v.shape || 'room';
      const gross = r2(s === 'room' ? 2 * (n('len') + n('wid')) * n('hgt') : s === 'wall' ? n('len') * n('hgt') : n('area'));
      const cut = Math.min(gross, r2(n('doors') * P('cutDoor') + n('wins') * P('cutWin')));
      return { gross, cut, walls: r2(gross - cut), ceil: r2(s === 'room' ? n('len') * n('wid') : s === 'area' ? n('carea') : 0), dims: s === 'room' ? dims([v.len, v.wid, v.hgt]) : s === 'wall' ? dims([v.len, v.hgt]) : '' };
    }
  };
}
const lineCost = l => round2((l.pts != null ? l.pts : l.qty) * l.price);
const lineQty = l => (l.lump ? '' : qtyUnit(l.qty, l.unit));

function calculateRoom(r, inv, H) {
  H = H || helpers(inv);
  const out = T.calc(r.v || {}, H) || {};
  const lines = (out.lines || []).filter(l => l && (l.pts != null ? l.pts : l.qty) > 0);
  let total = 0, measure = 0, points = 0;
  const missing = [];
  lines.forEach(l => {
    l.cost = lineCost(l);
    total += l.cost;
    if (l.pts != null) points += l.pts;
    if (l.m) measure += l.pts != null ? l.pts : l.qty;
    if (!(l.price > 0)) { const pf = priceField(l.k); const n = pf ? pf.label : l.label; if (!missing.includes(n)) missing.push(n); }
  });
  let extrasCost = 0;
  (r.extras || []).forEach(ex => { extrasCost += round2((ex.qty || 0) * (ex.price || 0)); });
  return { lines, dims: out.dims || '', note: out.note || '', tip: out.tip || '', bricks: out.bricks || 0, measure: r2(measure), points: r2(points), missing, extrasCost, totalCost: round2(total + extrasCost) };
}

const boardName = f => f.name || f.label;      // اسم البند في الفاتورة (من غير الوحدة المكتوبة في الشاشة)
// الكارت الثابت (زي اللوحة والصواعد في الكهرباء): كل بند بالنقاط أو بسعر الواحد
function calculateBoard(inv, H) {
  H = H || helpers(inv);
  const rows = (BD ? BD.fields : []).map(f => {
    const count = Number((inv.board || {})[f.k]) || 0;
    if (f.pts) {
      const each = ptsPer((inv.boardPts || {})[f.k], f.pts), pts = r2(count * each);
      return { f, count, each, pts, price: H.baseRate, cost: round2(pts * H.baseRate) };
    }
    return { f, count, price: H.price(f.price), cost: round2(count * H.price(f.price)) };
  });
  return { rows, used: rows.filter(x => x.count > 0), points: r2(rows.reduce((s, x) => s + (x.pts || 0), 0)), total: round2(rows.reduce((s, x) => s + x.cost, 0)) };
}

// تجميع حسابات الفاتورة بالكامل
function computeInvoice(inv) {
  const H = helpers(inv);
  const board = calculateBoard(inv, H);
  const t = { H, board, rooms: [], sums: [], used: {}, measure: 0, extras: 0, roomsTotal: 0, basePts: 0, finishPts: 0 };
  const sums = {};
  const add = l => {
    const key = l.label + '|' + l.unit + '|' + (l.lump ? '' : l.price);
    if (!sums[key]) { sums[key] = { label: l.label, unit: l.unit, q: 0, price: l.price, cost: 0, lump: l.lump }; t.sums.push(sums[key]); }
    sums[key].q = r2(sums[key].q + l.qty); sums[key].cost = round2(sums[key].cost + l.cost);
  };
  (inv.rooms || []).forEach(r => {
    const c = calculateRoom(r, inv, H);
    t.rooms.push(c);
    c.lines.forEach(l => {
      if (l.pts != null) { if (l.stage === 'finish') t.finishPts += l.pts; else t.basePts += l.pts; }
      else add(l);
      if (!l.own) t.used[l.k] = 1;
    });
    t.measure += c.measure;
    t.extras += c.extrasCost;
    t.roomsTotal += c.totalCost;
  });
  t.basePts = r2(t.basePts + board.points);
  t.finishPts = r2(t.finishPts);
  t.points = r2(t.basePts + t.finishPts);
  // النقاط سطر واحد (أو سطرين في «النظام القديم»: التأسيس بالمتوسط والتشطيب بالسعر الحالي)
  const ptRows = [];
  if (H.isOld) {
    if (t.basePts) ptRows.push({ label: T.points.base, unit: 'ن', q: t.basePts, price: H.baseRate, cost: round2(t.basePts * H.baseRate) });
    if (t.finishPts) ptRows.push({ label: T.points.finish, unit: 'ن', q: t.finishPts, price: H.finishRate, cost: round2(t.finishPts * H.finishRate) });
  } else if (t.points) ptRows.push({ label: 'إجمالي حساب النقاط', unit: 'ن', q: t.points, price: H.finishRate, cost: round2(t.points * H.finishRate) });
  t.sums = ptRows.concat(t.sums);
  board.used.forEach(x => { if (x.pts == null) t.sums.push({ label: boardName(x.f), unit: x.f.unit, q: x.count, price: x.price, cost: x.cost, board: true }); });
  t.measure = r2(t.measure + (T.points ? board.points : 0));
  t.extras = round2(t.extras);
  t.roomsTotal = round2(t.roomsTotal);
  t.grandTotal = round2(t.roomsTotal + board.total);
  t.materialsDue = inv.materialsDue || 0;
  t.mode = 'points';
  // نظام البنود المنفصلة: الإجمالي = مجموع البنود فقط (الأماكن بتفضل محفوظة ومش بتدخل في الحساب)
  if (isItemsMode(inv)) {
    const it = calculateItems(inv);
    t.mode = 'items';
    t.itemRows = it.rows;
    t.itemsTotal = it.total;
    t.itemsCount = it.count;
    t.grandTotal = it.total;
  }
  t.netRemaining = t.grandTotal - (inv.discountAmount || 0) - (inv.paidAmount || 0) + t.materialsDue;
  return t;
}
function measureText(m) { return T.measure && m > 0 ? qtyUnit(m, T.measure.unit) : ''; }

/* ---------------- العرض ---------------- */
function renderModeUI() {
  const inv = getCurrentInvoice();
  const items = isItemsMode(inv);
  document.getElementById('modePoints').classList.toggle('on', !items);
  document.getElementById('modeItems').classList.toggle('on', items);
  document.getElementById('modeHint').textContent = items
    ? `كل شغلانة ببندها وسعرها (مثلاً «${T.items.ex}» فقط)، وتقدر تضيف أكتر من بند. الفاتورة بتطلع بنفس الشكل بمسميات البنود.`
    : T.mode.hint;
  document.getElementById('pointsPricingCard').classList.toggle('hidden', items);
  document.getElementById('itemsModeBox').classList.toggle('hidden', !items);
  document.getElementById('pointsModeBox').classList.toggle('hidden', items);
  document.getElementById('navRoomsLabel').textContent = items ? 'البنود' : PL.many;
  document.getElementById('fabText').textContent = items ? 'بند' : PL.one;
  if (currentView === 'rooms') document.getElementById('headerTitle').textContent = items ? 'بنود الفاتورة' : VIEW_TITLES.rooms;
}

function renderSystemNotice() {
  renderModeUI();
  const inv = getCurrentInvoice(), H = helpers(inv);
  if (SEG) {
    SEG.opts.forEach(o => document.getElementById('seg_' + o.v).classList.toggle('on', o.v === inv.seg));
    document.getElementById('activeSystemBadge').textContent = (SEG.opts.find(o => o.v === inv.seg) || SEG.opts[0]).badge;
  }
  PR.fields.forEach(f => { if (f.only) document.getElementById('pr_' + f.k + '_box').classList.toggle('hidden', f.only !== inv.seg); });
  document.getElementById('systemRuleNotice').innerHTML = PR.note(inv, H, { fmt, cur: CUR });
}

function renderAll() {
  const inv = getCurrentInvoice();
  const setVal = (id, v) => { document.getElementById(id).value = v; };
  setVal('invoiceTitle', appData.invoiceTitle || DEFAULT_TITLE);
  setVal('techName', appData.techName || '');
  setVal('techPhone', appData.techPhone || '');
  setVal('clientName', inv.clientName || '');
  setVal('invoiceDate', inv.date || '');
  setVal('clientPhone', inv.clientPhone || '');
  setVal('clientAddress', inv.clientAddress || '');
  PR.fields.forEach(f => setVal('pr_' + f.k, f.cfg ? ptsPer(inv.prices[f.k], f.def) : inv.prices[f.k] || ''));
  if (T.info) T.info.fields.forEach(f => setVal('info_' + f.k, inv.info[f.k] || ''));
  if (BD) BD.fields.forEach(f => {
    setVal('bd_' + f.k, inv.board[f.k] || '');
    setVal('bp_' + f.k, f.pts ? ptsPer(inv.boardPts[f.k], f.pts) : (inv.prices[f.price] || ''));
  });
  setVal('paidAmount', inv.paidAmount || '');
  setVal('discountAmount', inv.discountAmount || '');
  renderLogoUI();
  renderSystemNotice();
  renderRoomsAndSummary();
}

function roomChipsHTML(r, c) {
  const chips = c.lines.map(l => {
    const q = lineQty(l);
    return l.pts != null ? `<span class="r-chip">${esc(l.label)} <b>${q} (${fmt(l.pts)} ن)</b></span>`
                         : `<span class="r-chip">${esc(l.label)}${q ? ' ' + esc(q) : ''} <b>${fmt(l.cost)} ${CUR}</b></span>`;
  });
  if (c.dims || c.note) chips.unshift(`<span class="r-chip tip">${esc([c.dims, c.note].filter(Boolean).join(' · '))}</span>`);
  (r.extras || []).forEach(ex => chips.push(`<span class="r-chip">${esc(ex.name)} (${fmt(ex.qty)}) <b>${fmt(round2(ex.qty * ex.price))} ${CUR}</b></span>`));
  return chips.join('');
}

function renderRoomsAndSummary() {
  syncLinkedInvoices();
  const inv = getCurrentInvoice();
  const t = computeInvoice(inv);

  document.getElementById('headerSub').textContent = `${inv.clientName || 'بدون اسم'} · ${inv.date || ''}`;
  if (BD) {
    document.getElementById('mainPanelBadge').textContent = [T.points ? qtyUnit(t.board.points, 'نقطة') : '', `${fmt(t.board.total)} ${CUR}`].filter(Boolean).join(' · ');
    document.getElementById('mainPanelLiveSummary').innerHTML = t.board.rows.map(x => `• ${esc(boardName(x.f))}: <strong>${fmt(x.count)}${x.pts != null ? ` (${fmt(x.pts)} ن)` : ''}</strong> = ${fmt(x.cost)} ${CUR}`).join('<br>');
    BD.fields.forEach((f, i) => {
      const h = document.getElementById('bd_' + f.k + '_hint'), x = t.board.rows[i];
      const miss = !f.pts && x.count > 0 && !(x.price > 0);
      h.textContent = f.pts ? `${f.one} = ${qtyUnit(x.each, 'نقطة')}` : (miss ? '⚠️ اكتب السعر في الخانة اللي تحت' : `${f.one} = ${fmt(x.price)} ${CUR}`);
      h.classList.toggle('warn', miss);
    });
  }

  const itemsMode = t.mode === 'items';
  const badgeCount = itemsMode ? inv.items.length : inv.rooms.length;
  document.getElementById('roomsCountBadge').textContent = inv.rooms.length;
  document.getElementById('itemsCountBadge').textContent = inv.items.length;
  const navBadge = document.getElementById('drawerRoomCount');
  navBadge.textContent = badgeCount;
  navBadge.classList.toggle('hidden', badgeCount === 0);

  const itemsBox = document.getElementById('itemsListContainer');
  if (!inv.items.length) {
    itemsBox.innerHTML = `<div class="card empty"><div class="big">${icon('list')}</div><p>لم تضف أي بند بعد.<br>مثال: «${esc(T.items.ex)}» أو «${esc(T.items.ex2)}» بسعره.</p><button type="button" class="btn btn-accent" onclick="openItemSheet(null)">${icon('plus')} إضافة أول بند</button></div>`;
  } else {
    itemsBox.innerHTML = inv.items.map((it, idx) => `
      <div class="item-card" onclick="openItemSheet(${idx})">
        <span class="room-num">${idx + 1}</span>
        <div class="i-info"><div class="i-name">${esc(it.name)}</div><div class="i-meta">${esc(itemQtyText(it))} × ${fmt(it.price)} ${CUR}${it.note ? ' · ' + esc(it.note) : ''}</div></div>
        <div class="i-amt">${fmt(t.mode === 'items' ? t.itemRows[idx] : (Number(it.qty) || 0) * (Number(it.price) || 0))}<small>${CUR}</small></div>
      </div>`).join('') +
      `<div class="sum-total" style="margin-bottom:14px"><span>إجمالي البنود (${inv.items.length})</span><strong>${fmt(calculateItems(inv).total)} ${CUR}</strong></div>`;
  }

  const list = document.getElementById('roomsListContainer');
  if (inv.rooms.length === 0) {
    list.innerHTML = `<div class="card empty"><div class="big">${icon(PL.icon || 'home')}</div><p>لم تضف أي ${esc(PL.forms[2])} بعد.<br>ابدأ بإضافة أول ${esc(PL.one)} في الفاتورة.</p><button type="button" class="btn btn-accent" onclick="openRoomSheet()">${icon('plus')} إضافة ${esc(PL.one)}</button></div>`;
  } else {
    list.innerHTML = inv.rooms.map((r, idx) => {
      const c = t.rooms[idx], chips = roomChipsHTML(r, c);
      const foot = [measureText(c.measure) ? `${T.measure.room}: <b>${measureText(c.measure)}</b>` : (c.missing.length ? '' : countWord(c.lines.length + (r.extras || []).length, ITEM_FORMS)), r.note ? esc(r.note) : ''].filter(Boolean).join(' · ');
      return `
        <div class="room-card">
          <div class="room-top"><span class="room-num">${idx + 1}</span><span class="room-name">${esc(r.name)}</span><span class="room-total">${fmt(c.totalCost)} ${CUR}</span></div>
          ${chips ? `<div class="room-chips">${chips}</div>` : ''}
          ${c.missing.length ? `<div class="hint warn" style="margin:-2px 0 10px">⚠️ لسه من غير سعر: ${esc(c.missing.join('، '))}</div>` : ''}
          <div class="room-foot">
            <span>${foot}</span>
            <div class="room-actions">
              <button type="button" class="btn btn-soft btn-icon" onclick="editRoom(${idx})" aria-label="تعديل">${icon('edit')}</button>
              <button type="button" class="btn btn-danger btn-icon" onclick="deleteRoom(${idx})" aria-label="حذف">${icon('trash')}</button>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  document.getElementById('summaryTitle').textContent = `كشف الحساب: ${inv.clientName}`;
  const row = (label, value, cls = '') => `<div class="sum-row ${cls}"><span>${label}</span><strong>${value}</strong></div>`;
  let html = '<div class="sum-list">';
  if (itemsMode) {
    if (!inv.items.length) html += row('لا توجد بنود بعد', `0 ${CUR}`);
    inv.items.forEach((it, i) => { html += row(`${esc(it.name)} ${qtyPrice(`${esc(itemQtyText(it))} × ${fmt(it.price)} ${CUR}`)}`, `${fmt(t.itemRows[i])} ${CUR}`); });
  } else {
    if (!t.sums.length && !t.extras) html += row('لسه مفيش شغل في الفاتورة', `0 ${CUR}`);
    t.sums.forEach(s => { html += row(s.lump ? esc(s.label) : `${esc(s.label)} ${qtyPrice(`${esc(qtyUnit(s.q, s.unit))} × ${fmt(s.price)} ${CUR}`)}`, `${fmt(s.cost)} ${CUR}`); });
    if (t.extras > 0) html += row(`إجمالي ${esc(EXTRAS)}`, `${fmt(t.extras)} ${CUR}`);
  }
  html += row('إجمالي قيمة الأعمال', `${fmt(t.grandTotal)} ${CUR}`, 'bold');
  if (inv.discountAmount > 0) html += row('الخصم', `- ${fmt(inv.discountAmount)} ${CUR}`, 'minus');
  if (inv.paidAmount > 0) html += row('المدفوع تحت الحساب', `- ${fmt(inv.paidAmount)} ${CUR}`, 'minus');
  if (t.materialsDue > 0) html += row('خامات (مستحقة على العميل)', `+ ${fmt(t.materialsDue)} ${CUR}`, 'bold');
  html += `</div><div class="sum-total"><span>الصافي المطلوب سداده</span><strong>${fmt(t.netRemaining)} ${CUR}</strong></div>`;
  document.getElementById('finalSummaryBox').innerHTML = html;

  renderLinkUI();
  renderEditorBar();
  if (currentView === 'docs') renderInvoiceList();
  if (currentView === 'home') renderHome();
}

function invoiceMeta(inv, t) {
  if (t.mode === 'items') return countWord(inv.items.length, ITEM_FORMS);
  return [countWord(inv.rooms.length, PL.forms), measureText(t.measure)].filter(Boolean).join(' · ');
}
// كل معلومة في الكارت بتفضل على سطر واحد («3 قطع» ما بتتقسمش على سطرين)
const metaLine = parts => parts.filter(Boolean).map(x => `<span class="nw">${x}</span>`).join(' · ');
function invoiceCardHTML(inv) {
  const t = computeInvoice(inv);
  const initial = esc((inv.clientName || '؟').replace(/^(أ\.|م\/|د\.)\s*/, '').trim().charAt(0) || '؟');
  const badge = t.mode === 'items' ? '<span class="mode-badge items">بنود</span>' : `<span class="mode-badge">${esc(T.mode.badge)}</span>`;
  const settled = round2(t.netRemaining) <= 0 && t.grandTotal > 0;
  const amt = settled ? `<div class="inv-amount" style="color:var(--success)">خالص<small>${t.netRemaining < 0 ? fmt(-t.netRemaining) + ' زيادة' : 'مدفوعة'}</small></div>`
                      : `<div class="inv-amount">${fmt(t.netRemaining)}<small>${CUR} متبقي</small></div>`;
  return `
      <div class="inv-card" data-id="${esc(inv.id)}">
        <div class="inv-avatar"${t.mode === 'items' ? ' style="background:linear-gradient(135deg,var(--orange-400),var(--orange-600))"' : ''}>${initial}</div>
        <div class="inv-info">
          <div class="n nb"><b>${esc(inv.clientName)}</b>${badge}</div>
          <div class="m">${metaLine([esc(inv.date || ''), inv.clientPhone && '<span dir="ltr">' + esc(inv.clientPhone) + '</span>'].concat(invoiceMeta(inv, t).split(' · ')))}</div>
        </div>
        ${amt}
        <button type="button" class="card-del" data-del="${esc(inv.id)}" aria-label="حذف الفاتورة" title="حذف الفاتورة">${icon('trash')}</button>
      </div>`;
}
function bindInvoiceCards(box) {
  box.querySelectorAll('.inv-card').forEach(el => { el.onclick = () => openInvoice(el.dataset.id); });
  box.querySelectorAll('.card-del').forEach(b => { b.onclick = e => { e.stopPropagation(); deleteInvoice(b.dataset.del); }; });
}
function renderInvoiceList() {
  const q = (document.getElementById('invoiceSearch').value || '').trim();
  const box = document.getElementById('invoiceList');
  document.querySelectorAll('#invFilter .chip').forEach(b => b.classList.toggle('on', b.dataset.f === invFilter));
  document.getElementById('docsInvCount').textContent = appData.invoices.length;
  document.getElementById('docsMatCount').textContent = matLists.length;
  const items = appData.invoices.filter(inv => {
    if (q && !((inv.clientName || '').includes(q) || (inv.clientPhone || '').includes(q) || (inv.clientAddress || '').includes(q))) return false;
    if (invFilter === 'points') return !isItemsMode(inv);
    if (invFilter === 'items') return isItemsMode(inv);
    if (invFilter === 'due') return round2(computeInvoice(inv).netRemaining) > 0;
    return true;
  });
  if (!items.length) {
    box.innerHTML = `<div class="card empty"><div class="big">${icon('folder')}</div><p>${q || invFilter !== 'all' ? 'لا توجد فواتير مطابقة.' : 'لا توجد فواتير بعد.'}</p></div>`;
    return;
  }
  box.innerHTML = items.map(invoiceCardHTML).join('');
  bindInvoiceCards(box);
}

/* ---------------- الفواتير وكشوفات الخامات ---------------- */
function setDocsTab(tab) {
  docsTab = tab === 'mat' ? 'mat' : 'inv';
  document.getElementById('docsTabInv').classList.toggle('on', docsTab === 'inv');
  document.getElementById('docsTabMat').classList.toggle('on', docsTab === 'mat');
  document.getElementById('docsInv').classList.toggle('hidden', docsTab !== 'inv');
  document.getElementById('docsMat').classList.toggle('hidden', docsTab !== 'mat');
  renderInvoiceList();
  if (docsTab === 'mat') renderMatLists();
}
function openDocs(tab) { docsTab = tab; switchView('docs'); }

/* ---------------- الرئيسية ---------------- */
function ledgerTotals() {
  let due = 0, mat = 0;
  customers.forEach(c => { const st = customerStats(c); due += Math.max(0, st.remaining); mat += Math.max(0, st.matRemaining); });
  return { due, mat };
}
function invoiceTime(inv) { return Number(inv.createdAt) || 0; }
function renderHome() {
  const tot = ledgerTotals();
  const now = new Date();
  const month = appData.invoices.filter(inv => { const d = new Date(invoiceTime(inv)); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); }).length;
  document.getElementById('homeDue').textContent = fmt(tot.due);
  document.getElementById('homeMonth').textContent = month;
  document.getElementById('homeCust').textContent = customers.length;
  document.getElementById('homeMat').textContent = fmt(tot.mat);
  const name = String(appData.techName || azProfile().name || '').split(' - ')[0].trim();
  document.getElementById('greetLine').textContent = name ? `أهلاً، ${name}` : 'أهلاً بيك';
  const box = document.getElementById('homeRecent');
  const recent = appData.invoices.slice(0, 4);
  if (!recent.length) { box.innerHTML = `<div class="home-empty">لسه مفيش فواتير. ابدأ بزرار <b>(+)</b> اللي تحت.</div>`; return; }
  box.innerHTML = recent.map(invoiceCardHTML).join('');
  bindInvoiceCards(box);
}

/* ---------------- شريط الفاتورة السفلي ---------------- */
function renderEditorBar() {
  if (!EDITOR_VIEWS.includes(currentView)) return;
  const inv = getCurrentInvoice();
  const t = computeInvoice(inv);
  const lbl = document.getElementById('ebLabel'), val = document.getElementById('ebValue'), sub = document.getElementById('ebSub'), next = document.getElementById('ebNextText');
  if (currentView === 'summary') { lbl.textContent = 'الصافي المطلوب سداده'; val.textContent = `${fmt(t.netRemaining)} ${CUR}`; }
  else { lbl.textContent = 'إجمالي الشغل'; val.textContent = `${fmt(t.grandTotal)} ${CUR}`; }
  sub.textContent = invoiceMeta(inv, t);
  next.textContent = currentView === 'pricing' ? (isItemsMode(inv) ? 'التالي: البنود' : 'التالي: الشغل')
                   : currentView === 'rooms' ? 'التالي: الحساب' : 'تم ✓ حفظ';
}
function editorNext() {
  if (currentView === 'pricing') showView('rooms');
  else if (currentView === 'rooms') showView('summary');
  else { saveToStorage(); exitEditor(); showAppToast('✔️ تم حفظ الفاتورة'); }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------------- زرار (+) والإجراءات السريعة ---------------- */
function openCreate() { openOverlay('create'); }
function createAction(kind) {
  closeAllThen(() => {
    if (kind === 'points' || kind === 'items') quickNewInvoice(kind);
    else if (kind === 'mat') createMatList(null);
    else if (kind === 'pay') quickPayment();
    else if (kind === 'cust') openCustomerEdit(null);
  });
}
function quickNewInvoice(mode) {
  settings.lastMode = mode; saveSettings();
  createNewInvoice(true, mode);
  if (mode === 'items') showAppToast('✔️ فاتورة جديدة بنظام البنود المنفصلة');
}
function quickPayment() {
  if (!customers.length) { showAppToast('ضيف العميل الأول في النوتة'); openCustomerEdit(null); return; }
  openPickCustomer('payment');
}

/* ---------------- الفاتورة المطبوعة ---------------- */
function autoFitTypographyForRoomCount(count) {
  if (count <= 10) { currentPrintFontSize = 13.5; currentCellPadV = 5; }
  else if (count <= 18) { currentPrintFontSize = 12.5; currentCellPadV = 3.5; }
  else if (count <= 25) { currentPrintFontSize = 11.5; currentCellPadV = 2.5; }
  else { currentPrintFontSize = 10.5; currentCellPadV = 1.8; }
  applyPrintVariables();
}
function applyPrintVariables() {
  document.documentElement.style.setProperty('--p-font-size', currentPrintFontSize + 'px');
  document.documentElement.style.setProperty('--p-cell-pad-v', currentCellPadV + 'px');
}
function adjustPrintSize(delta) {
  currentPrintFontSize = Math.min(16, Math.max(9, currentPrintFontSize + (delta * 0.6)));
  currentCellPadV = Math.min(10, Math.max(1.5, currentCellPadV + (delta * 0.5)));
  applyPrintVariables();
  fitPreview();
}
function toggleLogoFromPreview() {
  const on = !docLogo();
  if (on && !appData.logoData && !azProfile().logo) { document.getElementById('logoInputFile').click(); return; }
  setLogoShown(on);
  if (previewDoc) previewDoc();
  fitPreview();
  showAppToast(on ? 'اللوجو ظاهر على المستند' : 'اللوجو اتشال من المستند');
}
function toggleEditHighlights() {
  const on = document.getElementById('printSheet').classList.toggle('show-edit-borders');
  document.getElementById('editHlBtn').classList.toggle('on', on);
}
function fitPreview() {
  const modal = document.getElementById('printPreviewModal');
  if (modal.style.display !== 'block') return;
  const vp = document.getElementById('printViewport');
  const sheet = document.getElementById('printSheet');
  const avail = Math.min(modal.clientWidth - 16, 900);
  const w = sheet.offsetWidth;
  const scale = Math.min(1, avail / w);
  sheet.style.transform = `scale(${scale})`;
  vp.style.width = (w * scale) + 'px';
  vp.style.height = (sheet.offsetHeight * scale) + 'px';
}
window.addEventListener('resize', fitPreview);

/* ---------- أجزاء مشتركة للمستندات المطبوعة (الفاتورة وكشف الخامات) ---------- */
const CE = 'contenteditable="true"';
function printField(ic, label, value, wide = false) {
  return `<div class="inv-field${wide ? ' wide' : ''}"><span class="ic">${icon(ic)}</span>
    <div style="min-width:0"><div class="lbl">${label}</div><div class="val" ${CE}>${value}</div></div></div>`;
}
function printClientFields(name, phone, address, date) {
  return [
    printField('user', 'العميل', esc(name || '-')),
    phone ? printField('phone', 'هاتف العميل', `<span dir="ltr">${esc(phone)}</span>`) : printField('calendar', 'التاريخ', esc(date || '-')),
    address ? printField('pin', 'العنوان', esc(address), true) : ''
  ].join('');
}
function printHeaderHTML(title, tag, date, countLine) {
  const showLogo = appData.showLogo && appData.logoData;
  return `
    <header class="inv-head">
      <div class="inv-brand">
        <div class="inv-logo" id="previewLogoContainer" style="display:${showLogo ? 'grid' : 'none'};"><img src="${appData.logoData || ''}" alt="Logo"></div>
        <div style="min-width:0">
          <h1 ${CE}>${esc(title)}</h1>
          <p ${CE}>${esc(appData.techName || azProfile().name || T.docTitle)}</p>
          ${appData.techPhone ? `<p ${CE}>هاتف: <b dir="ltr">${esc(appData.techPhone)}</b></p>` : ''}
        </div>
      </div>
      <div class="inv-doc">
        <span class="tag" ${CE}>${esc(tag)}</span>
        <span class="d" ${CE}>التاريخ: <b>${esc(date || '-')}</b></span>
        <span class="d" ${CE}>${countLine}</span>
      </div>
    </header>
    <div class="inv-stripe"></div>`;
}
function printFooterHTML() {
  return `
    <footer class="inv-foot">
      <span ${CE}>شكراً لثقتكم — <b>${esc(appData.techName || '')}</b>${appData.techPhone ? ` · <span dir="ltr">${esc(appData.techPhone)}</span>` : ''}</span>
      <span>صدرت بواسطة تطبيق <b>أرزقي | Arzoqi</b></span>
    </footer>`;
}
// بيانات الصنايعي على المستند: اللي مكتوب في «المزيد» هنا، واللي فاضي بيتاخد من «بياناتي»
// زي الكهرباء: من غير اسم صنايعي في القسم، عنوان الفاتورة بياخد مكانه — والعنوان الجاهز ما بيغطيش على اسم «بيانات الصنايعي»
function businessInfo() {
  const me = appData.techName, title = appData.invoiceTitle || DEFAULT_TITLE;
  return { name: me || title, trade: me ? title : '', titleOnly: !me && title === DEFAULT_TITLE, phone: appData.techPhone, logo: docLogo() };
}

// أرزقي: الفاتورة الموحدة — نفس أرقام القسم بنفس شكل فاتورة الكهرباء
function wrapInvoice(inv, t) {
  if (!window.ArzaqiInvoice) return;
  const money = v => `${fmt(v)} ${CUR}`;
  const cust = (inv.customerId && getCustomer(inv.customerId)) || customers.find(c => c.name === inv.clientName && (!inv.clientPhone || !c.phone || c.phone === inv.clientPhone));
  const glue = x => esc(x).replace(/ /g, '\u00a0');   // «22.52 م²» ما تتقسمش على سطرين في الورقة
  const lines = [];
  if (t.mode === 'items') lines.push([`إجمالي البنود والأعمال (${countWord(inv.items.length, ITEM_FORMS)})`, t.itemsTotal]);
  else {
    // سطور كتير (كل قطعة بسعرها): سطر واحد للإجمالي بدل ما الصندوق يتزحم — التفصيل كله في الجدول
    if (t.sums.filter(s => !s.board).length > 6) lines.push([`${esc(PL.all)} (${countWord(inv.rooms.length, PL.forms)})`, round2(t.roomsTotal - t.extras)]);
    else t.sums.filter(s => !s.board).forEach(s => lines.push([s.lump ? esc(s.label) : `${esc(s.label)} (${glue(qtyUnit(s.q, s.unit))})`, s.cost]));
    t.sums.filter(s => s.board).forEach(s => lines.push([`${esc(s.label)} (${glue(qtyUnit(s.q, s.unit))})`, s.cost]));
    if (t.extras > 0) lines.push([esc(EXTRAS), t.extras]);
  }
  if (t.materialsDue > 0) lines.push(['الخامات (على العميل)', t.materialsDue, '+']);
  if (inv.discountAmount > 0) lines.push(['الخصم', inv.discountAmount, '-']);
  ArzaqiInvoice.wrapSheet(document.getElementById('printSheet'), {
    section: T.id, docKey: inv.id, docLabel: 'فاتورة', date: inv.date, billable: true,
    business: businessInfo(),
    client: { name: inv.clientName, phone: inv.clientPhone, address: inv.clientAddress, note: cust ? cust.note : '' },
    fields: T.info ? T.info.fields.map(f => ({ label: f.label, value: (inv.info || {})[f.k] })) : [],
    currency: currentCurrency().name + ' (' + CUR + ')',
    money, totals: { lines, total: t.grandTotal - (inv.discountAmount || 0) + (t.materialsDue || 0), paid: inv.paidAmount || 0 },
    signLabel: T.signLabel
  });
}

const notesBox = (title, list) => list.length ? `<div class="inv-notes" ${CE}><h4>${esc(title)}</h4><ul>${list.map(x => `<li>${x}</li>`).join('')}</ul></div>` : '';
const secHead = (n, title) => `<h2 class="inv-sec"><span class="n">${n}</span><span ${CE}>${esc(title)}</span></h2>`;

function buildItemsInvoiceHTML(inv) {
  autoFitTypographyForRoomCount(Math.round(inv.items.length * 0.8));
  const t = computeInvoice(inv);
  const money = v => `${fmt(v)} ${CUR}`;
  const rows = inv.items.map((it, i) => `
      <tr>
        <td class="idx" ${CE}>${i + 1}</td>
        <td class="room-col" ${CE}>${esc(it.name)}${it.note ? `<span class="sub-note">${esc(it.note)}</span>` : ''}</td>
        <td ${CE}>${esc(itemQtyText(it))}</td>
        <td ${CE}>${money(it.price)}</td>
        <td class="money" ${CE}>${money(t.itemRows[i])}</td>
      </tr>`).join('');
  document.getElementById('printSheet').innerHTML = `
    ${secHead(1, 'تفصيل البنود والأعمال')}
    <table class="p-table">
      <thead><tr><th ${CE}>م</th><th ${CE}>البند / العمل</th><th ${CE}>الكمية</th><th ${CE}>سعر الوحدة</th><th ${CE}>الإجمالي</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5">لا توجد بنود مضافة</td></tr>'}</tbody>
      <tfoot><tr><td colspan="4" style="text-align:right;" ${CE}>إجمالي البنود (${countWord(inv.items.length, ITEM_FORMS)})</td><td class="money" ${CE}>${money(t.itemsTotal)}</td></tr></tfoot>
    </table>
    ${notesBox('ملاحظات', ['الحساب بنظام البنود: كل بند بسعره المتفق عليه.', 'إجمالي كل بند = الكمية × سعر الوحدة.'])}`;
  wrapInvoice(inv, t);
}

function buildSinglePageHTML() {
  const inv = getCurrentInvoice();
  if (isItemsMode(inv)) { buildItemsInvoiceHTML(inv); return; }
  autoFitTypographyForRoomCount(inv.rooms.length);
  const t = computeInvoice(inv), H = t.H;
  const money = v => `${fmt(v)} ${CUR}`;
  // عمود مالوش أي أرقام في الفاتورة كلها مش بيتطبع
  const cols = COLS.filter(c => t.rooms.some(x => x.lines.some(l => l.col === c[0])));
  const isCol = l => cols.some(c => c[0] === l.col);
  // لو نفس العمود فيه أكتر من سعر (أنواع مختلفة) السعر بيتكتب جنب الكمية
  const multi = {}, kinds = {}, units = {};
  cols.forEach(c => {
    const p = new Set(), n = new Set(), u = new Set();
    t.rooms.forEach(x => x.lines.forEach(l => { if (l.col === c[0]) { p.add(l.price); n.add(l.label); u.add(l.lump ? 'lump' : l.unit); } }));
    multi[c[0]] = p.size > 1 && !cols.some(k => k[0] === c[0] && k[2] === 'price');
    kinds[c[0]] = n.size > 1; units[c[0]] = u;
  });
  const showMeasure = !!(T.measure && T.measure.col && (T.points || cols.length > 1));
  const cellText = (l, mode) => mode === 'price' ? money(l.price)
    : l.lump ? money(l.cost)
    : `${esc(lineQty(l))}${l.pts != null ? `<span class="pts">(${fmt(l.pts)} ن)</span>` : (multi[l.col] ? `<span class="pts">× ${fmt(l.price)}</span>` : '')}${kinds[l.col] && !units[l.col].has('lump') ? `<span class="sub-note">${esc(l.label)}</span>` : ''}`;
  const details = t.rooms.some((x, i) => x.lines.some(l => !isCol(l)) || (inv.rooms[i].extras || []).length);
  const rows = inv.rooms.map((r, i) => {
    const c = t.rooms[i];
    const sub = [c.dims, c.note, r.note].filter(Boolean).map(esc).join(' · ');
    const extra = c.lines.filter(l => !isCol(l)).map(l => `${esc(l.label)} ${esc(lineQty(l))}${l.pts != null ? ` (${fmt(l.pts)} ن)` : ` × ${fmt(l.price)}`} =\u00a0${fmt(l.cost)}\u00a0${CUR_SHORT}`)
      .concat((r.extras || []).map(ex => `${esc(ex.name)} ${fmt(ex.qty)}×${fmt(ex.price)} =\u00a0${fmt(round2(ex.qty * ex.price))}\u00a0${CUR_SHORT}`));
    return `
      <tr>
        <td class="idx" ${CE}>${i + 1}</td>
        <td class="room-col" ${CE}>${esc(r.name)}${sub ? `<span class="sub-note">${sub}</span>` : ''}</td>
        ${cols.map(k => { const ls = c.lines.filter(l => l.col === k[0]); return `<td class="q" ${CE}>${ls.length ? ls.map(l => cellText(l, k[2])).join('<br>') : '-'}</td>`; }).join('')}
        ${showMeasure ? `<td ${CE}><b>${fmt(c.measure)}</b> ${T.points ? 'ن' : esc(T.measure.unit)}</td>` : ''}
        ${details ? `<td class="extras-col" ${CE}>${extra.length ? extra.join('<br>') : '-'}</td>` : ''}
        <td class="money" ${CE}>${money(c.totalCost)}</td>
      </tr>`;
  }).join('');
  const colSum = (k, mode) => {
    let q = 0, p = 0, u = '', cost = 0;
    t.rooms.forEach(x => x.lines.forEach(l => { if (l.col === k) { q += l.qty; p += l.pts || 0; u = l.unit; cost += l.cost; } }));
    if (mode === 'price') return '-';
    if (units[k].has('lump')) return money(round2(cost));      // مصنعيات مقطوعة: الإجمالي بالفلوس
    if (units[k].size > 1) return '-';                          // وحدات مختلفة (متر وكيلو) مالهاش مجموع
    return `${fmt(r2(q))}${u ? ' ' + esc(u) : ''}${p ? `<span class="pts">(${fmt(r2(p))} ن)</span>` : ''}`;
  };
  const detailsTotal = round2(t.extras + t.rooms.reduce((s, x) => s + x.lines.filter(l => !isCol(l)).reduce((a, l) => a + l.cost, 0), 0));
  const roomsMeasure = r2(t.rooms.reduce((s, x) => s + x.measure, 0));
  const nCols = 3 + cols.length + (showMeasure ? 1 : 0) + (details ? 1 : 0);

  // الأسعار المعتمدة فوق الجدول: اللي اتستخدم فعلاً بس — و«النظام القديم» بيتوضّح لما يكون مختار
  const chips = [];
  if (T.points && H.isOld) chips.push(
    `<span class="inv-chip navy" ${CE}>النظام القديم (متوسط التسعيرتين للتأسيس)</span>`,
    `<span class="inv-chip" ${CE}>سعر البداية: <b>${money(H.price('oldPoint'))}</b></span>`,
    `<span class="inv-chip" ${CE}>السعر الحالي: <b>${money(H.price('point'))}</b></span>`,
    `<span class="inv-chip" ${CE}>متوسط التأسيس: <b>${money(H.avgRate)}</b></span>`);
  else if (T.points && t.points) chips.push(`<span class="inv-chip" ${CE}>سعر النقطة المعتمد: <b>${money(H.price('point'))}</b></span>`);
  if (SEG && SEG.chip) chips.push(`<span class="inv-chip navy" ${CE}>${esc((SEG.opts.find(o => o.v === inv.seg) || SEG.opts[0]).badge)}</span>`);
  PR.fields.forEach(f => { if (t.used[f.k] && f.k !== 'point' && f.k !== 'oldPoint' && H.price(f.k) > 0) chips.push(`<span class="inv-chip" ${CE}>${esc(f.chip || f.label)}: <b>${money(H.price(f.k))}</b></span>`); });

  let sec = 1, html = `<div class="inv-pricing">${chips.join('')}</div>`;
  if (inv.rooms.length || !t.board.used.length) html += `${secHead(sec++, 'تفصيل ' + PL.head)}
    <table class="p-table">
      <thead><tr>
        <th ${CE}>م</th><th ${CE}>${esc(PL.col || PL.the)}</th>
        ${cols.map(k => `<th ${CE}>${esc(k[1])}</th>`).join('')}
        ${showMeasure ? `<th ${CE}>${esc(T.measure.room)}</th>` : ''}
        ${details ? `<th ${CE}>${esc(PL.extrasName || 'تفاصيل وإضافات')}</th>` : ''}
        <th ${CE}>إجمالي ${esc(PL.the)}</th>
      </tr></thead>
      <tbody>${rows || `<tr><td colspan="${nCols}">لا توجد ${esc(PL.forms[2])} مضافة</td></tr>`}</tbody>
      <tfoot><tr>
        <td colspan="2" style="text-align:right;" ${CE}>${esc(PL.all)}</td>
        ${cols.map(k => `<td class="q" ${CE}>${colSum(k[0], k[2])}</td>`).join('')}
        ${showMeasure ? `<td ${CE}>${esc(qtyUnit(roomsMeasure, T.measure.unit))}</td>` : ''}
        ${details ? `<td ${CE}>${detailsTotal ? money(detailsTotal) : '-'}</td>` : ''}
        <td class="money" ${CE}>${money(t.roomsTotal)}</td>
      </tr></tfoot>
    </table>`;
  if (t.board.used.length) {
    const pts = t.board.used.some(x => x.pts != null);
    html += `${secHead(sec++, BD.title)}
    <table class="p-table">
      <thead><tr><th ${CE}>البند</th><th ${CE}>العدد</th>${pts ? `<th ${CE}>النقاط</th>` : ''}<th ${CE}>${pts ? 'سعر النقطة' : 'سعر الوحدة'}</th><th ${CE}>الإجمالي</th></tr></thead>
      <tbody>${t.board.used.map(x => `
        <tr>
          <td class="room-col" ${CE}>${esc(boardName(x.f))}${x.pts != null ? ` (${esc(x.f.one)} = ${qtyUnit(x.each, 'نقطة')})` : ''}</td>
          <td ${CE}>${esc(qtyUnit(x.count, x.f.unit))}</td>
          ${pts ? `<td ${CE}>${x.pts != null ? fmt(x.pts) + ' ن' : '-'}</td>` : ''}
          <td ${CE}>${money(x.price)}</td>
          <td class="money" ${CE}>${money(x.cost)}</td>
        </tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="${pts ? 4 : 3}" style="text-align:right;" ${CE}>إجمالي ${esc(BD.title)}</td><td class="money" ${CE}>${money(t.board.total)}</td></tr></tfoot>
    </table>`;
  }
  html += notesBox('طريقة الحساب', T.notes(inv, t, H, { fmt, money, esc, qty: qtyUnit }));
  document.getElementById('printSheet').innerHTML = html;
  wrapInvoice(inv, t);
}

function openSinglePagePreview(autoPrint = false) {
  previewDoc = buildSinglePageHTML;
  buildSinglePageHTML();
  printJobName = 'فاتورة ' + (getCurrentInvoice().clientName || '');
  showPreview(autoPrint);
}
function showPreview(autoPrint) {
  openOverlay('preview');
  const modal = document.getElementById('printPreviewModal');
  modal.scrollTop = 0;
  fitPreview();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPreview);
  if (autoPrint) setTimeout(() => window.print(), 300);
}
function triggerSystemPrint() { window.print(); }
function closeSinglePagePreview() { closeOverlay(); }

/* =========================================================
   النوتة: حسابات العملاء (المبالغ المستلمة والخامات) + كشف الخامات
   ========================================================= */
function uid(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function round2(n) { const f = Math.pow(10, Math.max(2, CUR_DEC)); return Math.round((Number(n) || 0) * f) / f; }
function todayISO() { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
function fmtDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('ar-EG-u-nu-latn', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch (e) { return iso; }
}
const KIND_LABEL = { payment: 'دفعة تحت الحساب', matpay: 'سداد خامات', material: 'خامات' };

function normalizeCustomers(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(c => c && typeof c === 'object').map(c => ({
    id: c.id || uid('c_'),
    name: String(c.name || 'بدون اسم'),
    phone: String(c.phone || ''),
    address: String(c.address || ''),
    note: String(c.note || ''),
    createdAt: c.createdAt || Date.now(),
    entries: (Array.isArray(c.entries) ? c.entries : []).filter(e => e && KIND_LABEL[e.kind]).map(e => ({
      id: e.id || uid('e_'),
      kind: e.kind,
      amount: Math.max(0, Number(e.amount) || 0),
      date: String(e.date || ''),
      title: String(e.title || ''),
      note: String(e.note || ''),
      createdAt: e.createdAt || Date.now(),
      listId: e.listId ? String(e.listId) : (String(e.id || '').startsWith('ml_') ? String(e.id).split('_')[1] : undefined)
    }))
  }));
}
function loadCustomers() {
  try {
    const raw = localStorage.getItem(CUSTOMERS_KEY);
    if (raw) { const parsed = JSON.parse(raw); customers = normalizeCustomers(Array.isArray(parsed) ? parsed : parsed.customers); }
  } catch (e) { customers = []; }
}
function saveCustomers() {
  try { localStorage.setItem(CUSTOMERS_KEY, JSON.stringify({ version: 1, customers })); }
  catch (e) { showAppToast('⚠️ تعذر حفظ النوتة: مساحة التخزين ممتلئة'); }
}
function loadSettings() {
  try { const raw = localStorage.getItem(SETTINGS_KEY); if (raw) settings = Object.assign(settings, JSON.parse(raw)); } catch (e) {}
}
function saveSettings() { MatLib.keep(); try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {} }
function getCustomer(id) { return customers.find(c => c.id === id) || null; }
// فواتير العميل المرتبطة (الأقدم أولاً)
function linkedInvoices(customerId) { return appData.invoices.filter(i => i.customerId === customerId).slice().reverse(); }

// حساب العميل: صافي ما وصل = المدفوع تحت الحساب − المتبقي من ثمن الخامات
function customerMoney(c) {
  let paid = 0, matPaid = 0, matTotal = 0;
  c.entries.forEach(e => {
    const a = Number(e.amount) || 0;
    if (e.kind === 'payment') paid += a;
    else if (e.kind === 'matpay') matPaid += a;
    else if (e.kind === 'material') matTotal += a;
  });
  const matRemaining = matTotal - matPaid;
  const net = paid - matRemaining;
  return { paid, matPaid, matTotal, matRemaining, received: paid + matPaid, net, netPaid: Math.max(0, net), materialsDue: Math.max(0, -net) };
}
function customerStats(c) {
  const m = customerMoney(c);
  const invs = linkedInvoices(c.id);
  let invoicesTotal = 0;
  invs.forEach(inv => { invoicesTotal += computeInvoice(inv).grandTotal - (inv.discountAmount || 0); });
  return Object.assign(m, { invs, invoicesTotal, remaining: invoicesTotal - m.net });
}

// تحديث «المدفوع» و«الخامات المستحقة» في الفواتير المرتبطة من واقع النوتة
function syncLinkedInvoices() {
  const ids = new Set(customers.map(c => c.id));
  appData.invoices.forEach(inv => {
    if (inv.customerId && !ids.has(inv.customerId)) { delete inv.customerId; inv.materialsDue = 0; }
  });
  customers.forEach(c => {
    const invs = linkedInvoices(c.id);
    if (!invs.length) return;
    const m = customerMoney(c);
    let remaining = m.netPaid;
    invs.forEach((inv, i) => {
      inv.materialsDue = 0;
      if (i < invs.length - 1) {
        const due = Math.max(0, computeInvoice(inv).grandTotal - (inv.discountAmount || 0));
        const pay = Math.min(remaining, due);
        inv.paidAmount = round2(pay);
        remaining -= pay;
      } else {
        inv.paidAmount = round2(remaining);
        inv.materialsDue = round2(m.materialsDue);
      }
    });
  });
}

function afterLedgerChange() {
  saveCustomers();
  saveToStorage();
  renderAll();
  if (currentView === 'ledger') renderLedger();
  if (currentCustomerId) renderCustomerPage();
}

/* ---------- قائمة العملاء ---------- */
function customerInitial(name) { return esc((name || '؟').replace(/^(أ\.|م\/|د\.)\s*/, '').trim().charAt(0) || '؟'); }
function renderLedger() {
  let totalDue = 0, received = 0, matRem = 0;
  const stats = customers.map(c => { const st = customerStats(c); totalDue += Math.max(0, st.remaining); received += st.received; matRem += Math.max(0, st.matRemaining); return st; });
  document.getElementById('ledgerTotalDue').textContent = fmt(totalDue);
  document.getElementById('ledgerCount').textContent = customers.length;
  document.getElementById('ledgerReceived').textContent = `${fmt(received)} ${CUR}`;
  document.getElementById('ledgerMaterials').textContent = `${fmt(matRem)} ${CUR}`;

  const q = (document.getElementById('customerSearch').value || '').trim();
  const box = document.getElementById('customerList');
  const items = customers.map((c, i) => ({ c, st: stats[i] })).filter(x => !q || x.c.name.includes(q) || x.c.phone.includes(q));
  if (!customers.length) {
    box.innerHTML = `<div class="card empty"><div class="big">${icon('book')}</div><p>النوتة فارغة.<br>أضف عملاءك وسجّل كل مبلغ يصلك بتاريخه وملاحظته.</p><button type="button" class="btn btn-accent" onclick="openCustomerEdit(null)">${icon('plus')} إضافة أول عميل</button></div>`;
  } else if (!items.length) {
    box.innerHTML = `<div class="card empty"><div class="big">${icon('book')}</div><p>لا يوجد عميل مطابق للبحث.</p></div>`;
  } else {
    box.innerHTML = items.map(({ c, st }) => {
      let amt;
      if (st.remaining > 0) amt = `<div class="cust-amt due">${fmt(st.remaining)}<small>${CUR} متبقي عليه</small></div>`;
      else if (st.invs.length && round2(st.remaining) === 0) amt = `<div class="cust-amt ok">خالص ✓<small>لا يوجد متبقي</small></div>`;
      else if (st.remaining < 0) amt = `<div class="cust-amt ok">${fmt(-st.remaining)}<small>${CUR} ${st.invs.length ? 'زيادة له' : 'وصلك مقدماً'}</small></div>`;
      else amt = `<div class="cust-amt">0<small>لا توجد حركة</small></div>`;
      const meta = metaLine([c.phone && `<span dir="ltr">${esc(c.phone)}</span>`, countWord(c.entries.length, MOVE_FORMS), st.invs.length ? countWord(st.invs.length, INVOICE_FORMS) : 'بدون فاتورة']);
      return `
        <div class="cust-card" data-id="${esc(c.id)}">
          <div class="inv-avatar">${customerInitial(c.name)}</div>
          <div class="inv-info"><div class="n">${esc(c.name)}</div><div class="m">${meta}</div></div>
          ${amt}
          <button type="button" class="btn btn-soft btn-icon q-pay" data-pay="${esc(c.id)}" aria-label="تسجيل دفعة من ${esc(c.name)}" style="background:var(--success-soft);color:var(--success)">${icon('cash')}</button>
          <button type="button" class="az-cust-del" data-cdel="${esc(c.id)}" aria-label="حذف العميل" title="حذف العميل">${icon('trash')}</button>
        </div>`;
    }).join('');
    box.querySelectorAll('.cust-card').forEach(el => { el.onclick = () => openCustomer(el.dataset.id); });
    box.querySelectorAll('.q-pay').forEach(b => { b.onclick = e => { e.stopPropagation(); openCustomer(b.dataset.pay); setTimeout(() => openTxn('payment'), 60); }; });
    box.querySelectorAll('[data-cdel]').forEach(b => { b.onclick = e => { e.stopPropagation(); deleteCustomer(b.dataset.cdel); }; });
  }
  renderBackupLine();
}

function renderBackupLine() {
  const el = document.getElementById('backupLine');
  const last = Number(localStorage.getItem(BACKUP_KEY)) || 0;
  const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
  if (!customers.length) { el.textContent = ''; return; }
  if (days === null) { el.textContent = '⚠️ لم تأخذ نسخة احتياطية للنوتة بعد — يفضّل تنزيل نسخة للحفاظ على مستحقاتك.'; el.className = 'backup-line warn'; }
  else if (days >= 7) { el.textContent = `⚠️ آخر نسخة احتياطية منذ ${countWord(days, ['يوم واحد', 'يومين', 'أيام', 'يوم'])} — يفضّل تنزيل نسخة جديدة.`; el.className = 'backup-line warn'; }
  else { el.textContent = days === 0 ? 'آخر نسخة احتياطية: اليوم ✓' : `آخر نسخة احتياطية منذ ${countWord(days, ['يوم واحد', 'يومين', 'أيام', 'يوم'])} ✓`; el.className = 'backup-line'; }
}

/* ---------- إضافة / تعديل عميل ---------- */
function openCustomerEdit(id) {
  editingCustomerId = id || null;
  const c = id ? getCustomer(id) : null;
  document.getElementById('custEditTitle').textContent = c ? 'تعديل بيانات العميل' : 'عميل جديد';
  document.getElementById('custName').value = c ? c.name : '';
  document.getElementById('custPhone').value = c ? c.phone : '';
  document.getElementById('custAddress').value = c ? c.address : '';
  document.getElementById('custNote').value = c ? c.note : '';
  openOverlay('custEdit');
}
function saveCustomerEdit() {
  const name = document.getElementById('custName').value.trim();
  if (!name) { showAppToast('⚠️ اكتب اسم العميل أولاً'); return; }
  const data = { name, phone: document.getElementById('custPhone').value.trim(), address: document.getElementById('custAddress').value.trim(), note: document.getElementById('custNote').value.trim() };
  let c = editingCustomerId ? getCustomer(editingCustomerId) : null;
  const isNew = !c;
  if (isNew) {
    if (customers.some(x => x.name.trim() === name)) { showAppToast('⚠️ يوجد عميل بنفس الاسم في النوتة'); return; }
    c = { id: uid('c_'), createdAt: Date.now(), entries: [] };
    customers.unshift(c);
  } else if (c.name !== name) {
    linkedInvoices(c.id).forEach(inv => { if (inv.clientName === c.name) inv.clientName = name; });
  }
  Object.assign(c, data);
  afterLedgerChange();
  showAppToast(isNew ? `✔️ تمت إضافة "${name}" إلى النوتة` : '✔️ تم تحديث بيانات العميل');
  if (isNew) closeTopThen(() => openCustomer(c.id)); else closeOverlay();
}
function deleteCustomer(id) {
  const c = getCustomer(id);
  if (!c) return;
  showAppConfirm(`حذف العميل "${c.name}" وكل سجلاته (${countWord(c.entries.length, MOVE_FORMS)}) نهائياً؟ الفواتير نفسها لن تُحذف.`, () => {
    customers = customers.filter(x => x.id !== id);
    closeAllThen(() => { afterLedgerChange(); showAppToast('تم حذف العميل من النوتة'); });
  });
}

/* ---------- صفحة العميل ---------- */
function openCustomer(id) {
  if (!getCustomer(id)) return;
  currentCustomerId = id;
  custTab = 'work';
  renderCustomerPage();
  openOverlay('customer');
}
function setCustTab(tab) { custTab = tab; renderCustomerPage(); }
function entryRowHTML(e) {
  const cls = e.kind === 'material' ? 'mat' : (e.kind === 'matpay' ? 'matpay' : '');
  const title = (e.kind === 'material' ? (e.title ? esc(e.title) : 'خامات') : KIND_LABEL[e.kind]) + (e.listId ? '<span class="src-badge">من كشف الخامات</span>' : '');
  return `
    <div class="entry ${cls}" data-entry="${esc(e.id)}"${e.listId ? ` data-list="${esc(e.listId)}"` : ''}>
      <div class="e-ic">${icon(e.kind === 'material' ? 'box' : 'cash')}</div>
      <div class="e-info"><div class="e-title">${title}</div><div class="e-meta">${esc(fmtDate(e.date))}${e.note ? ' · ' + esc(e.note) : ''}</div></div>
      <div class="e-amt">${e.kind === 'material' ? '' : '+ '}${fmt(e.amount)}</div>
    </div>`;
}
function renderCustomerPage() {
  const c = getCustomer(currentCustomerId);
  if (!c) return;
  const st = customerStats(c);
  document.getElementById('custPageName').textContent = c.name;
  document.getElementById('custPageSub').textContent = [c.phone, c.address].filter(Boolean).join(' · ') || 'صفحة العميل في النوتة';
  const row = (label, value, cls = '') => `<div class="sum-row ${cls}"><span>${label}</span><strong>${value}</strong></div>`;
  const money = v => `${fmt(v)} ${CUR}`;
  const hasMat = st.matTotal > 0 || st.matPaid > 0;
  const byNewest = (a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt - a.createdAt);
  const workEntries = c.entries.filter(e => e.kind === 'payment').sort(byNewest);
  const matEntries = c.entries.filter(e => e.kind !== 'payment').sort(byNewest);

  let heroLabel, heroValue;
  if (st.invs.length) { heroLabel = st.remaining >= 0 ? 'المتبقي على العميل' : 'زيادة للعميل'; heroValue = Math.abs(st.remaining); }
  else if (st.materialsDue > 0) { heroLabel = 'خامات مستحقة على العميل'; heroValue = st.materialsDue; }
  else { heroLabel = 'صافي ما وصلك من العميل'; heroValue = st.netPaid; }

  let html = `
    <section class="hero">
      <div class="hero-label">${heroLabel}</div>
      <div class="hero-value"><span id="custHeroValue">${fmt(heroValue)}</span><small>${CUR}</small></div>
      <div class="hero-stats">
        <div class="hero-stat"><span>دفعات الشغل</span><strong>${money(st.paid)}</strong></div>
        <div class="hero-stat"><span>متبقي الخامات</span><strong>${money(Math.max(0, st.matRemaining))}</strong></div>
        <div class="hero-stat"><span>صافي ما وصلك</span><strong id="custNetPaid">${money(st.netPaid)}</strong></div>
      </div>
    </section>`;

  if (c.note) html += `<div class="note" style="margin-bottom:14px"><strong>ملاحظات:</strong> ${esc(c.note)}</div>`;
  // أرزقي: نوتة العمال واليوميات (مشتركة بين كل الأقسام)
  html += `<div data-az-crew="${T.id}:${esc(c.id)}" data-sec="${esc(T.tag)}" data-name="${esc(c.name)}" data-phone="${esc(c.phone || '')}" data-address="${esc(c.address || '')}" data-rev="${st.invoicesTotal}" data-paid="${st.net}" data-cur="${esc(CUR)}"></div>`;

  // صفحتان منفصلتان: حساب الشغل / حساب الخامات
  html += `
    <div class="segmented" style="margin-bottom:12px">
      <button type="button" id="custTabWork" class="${custTab === 'work' ? 'on' : ''}" onclick="setCustTab('work')">حساب الشغل (${workEntries.length})</button>
      <button type="button" id="custTabMat" class="${custTab === 'mat' ? 'on' : ''}" onclick="setCustTab('mat')">حساب الخامات (${matEntries.length})</button>
    </div>`;

  if (custTab === 'work') {
    html += `<div class="card"><div class="card-title"><div class="t-ic">${icon('wallet')}</div><h2>دفعات تحت الحساب</h2><span class="tag">${money(st.paid)}</span></div>
      <p class="hint" style="margin:-6px 0 12px">المبالغ التي وصلتك من العميل من حساب الشغل نفسه (المصنعية)، كل مبلغ بتاريخه وملاحظته.</p>
      <button type="button" class="btn btn-accent" id="btnAddPayment" onclick="openTxn('payment')">${icon('plus')} تسجيل دفعة تحت الحساب</button>
      <div style="margin-top:8px">${workEntries.length ? workEntries.map(entryRowHTML).join('') : '<p class="hint" style="margin:10px 0 0;text-align:center">لم تسجل أي دفعة بعد.</p>'}</div>
    </div>`;
  } else {
    html += `<div class="card"><div class="card-title"><div class="t-ic orange">${icon('box')}</div><h2>حساب الخامات</h2></div>
      <p class="hint" style="margin:-6px 0 12px">خامات اشتريتها للعميل على حسابك، وما سدده من ثمنها، والمتبقي منها.</p>
      <div class="mini-stats">
        <div><span>ثمن الخامات</span><strong id="matTotalVal">${money(st.matTotal)}</strong></div>
        <div><span>تم سداده</span><strong id="matPaidVal" style="color:var(--success)">${money(st.matPaid)}</strong></div>
        <div><span>المتبقي</span><strong id="matRemVal" style="color:var(--danger)">${money(Math.max(0, st.matRemaining))}</strong></div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-accent" id="btnAddMaterial" onclick="openTxn('material')">${icon('plus')} إضافة خامات</button>
        <button type="button" class="btn btn-soft" id="btnAddMatpay" onclick="openTxn('matpay')">${icon('cash')} سداد خامات</button>
      </div>
      <button type="button" class="btn btn-ghost" id="btnCustMatList" style="margin-top:10px" onclick="createMatList('${esc(c.id)}')">${icon('list')} كشف خامات جديد لهذا العميل</button>
      <div style="margin-top:8px">${matEntries.length ? matEntries.map(entryRowHTML).join('') : '<p class="hint" style="margin:10px 0 0;text-align:center">لا توجد خامات مسجلة لهذا العميل.</p>'}</div>
    </div>`;
  }

  // ملخص الحساب: متبقي الخامات يُخصم من دفعات الشغل
  html += `<div class="card"><div class="card-title"><div class="t-ic orange">${icon('calc')}</div><h2>ملخص الحساب</h2></div><div class="sum-list">`;
  html += row('دفعات تحت الحساب (الشغل)', money(st.paid));
  if (hasMat) html += row('المتبقي من الخامات (يُخصم من دفعات الشغل)', `- ${money(Math.max(0, st.matRemaining))}`, 'minus');
  html += row('صافي ما وصلك من حساب الشغل', money(st.netPaid), 'bold');
  if (st.materialsDue > 0) html += row('خامات مستحقة على العميل (تُضاف على الفاتورة)', `+ ${money(st.materialsDue)}`, 'minus');
  if (st.invs.length) html += row('إجمالي فواتيره (بعد الخصم)', money(st.invoicesTotal));
  html += '</div>';
  if (st.invs.length) html += `<div class="sum-total"><span>${st.remaining >= 0 ? 'المتبقي على العميل' : 'زيادة للعميل'}</span><strong>${money(Math.abs(st.remaining))}</strong></div>`;
  html += '</div>';

  // الفواتير المرتبطة
  const cur = appData.invoices.length ? getCurrentInvoice() : null;
  html += `<div class="card"><div class="card-title"><div class="t-ic">${icon('link')}</div><h2>فواتير العميل</h2><span class="tag">${st.invs.length}</span></div>`;
  if (!st.invs.length) html += `<p class="hint" style="margin:-4px 0 12px">لا توجد فاتورة مرتبطة بهذا العميل بعد. عند الربط يظهر صافي المدفوع في الفاتورة تلقائياً.</p>`;
  st.invs.slice().reverse().forEach(inv => {
    const t = computeInvoice(inv);
    html += `
      <div class="entry" onclick="openInvoiceFromCustomer('${esc(inv.id)}')">
        <div class="e-ic" style="background:var(--primary-soft);color:var(--primary)">${icon('file')}</div>
        <div class="e-info"><div class="e-title">${esc(inv.clientName)}</div><div class="e-meta">${esc(inv.date || '')} · الإجمالي ${money(t.grandTotal)} · المدفوع ${money(inv.paidAmount || 0)}</div></div>
        <div class="e-amt" style="color:var(--primary)">${fmt(t.netRemaining)}<small style="display:block;font-size:.66rem;color:var(--muted)">متبقي</small></div>
      </div>`;
  });
  html += `<div class="stack" style="margin-top:12px"><button type="button" class="btn btn-primary" onclick="newInvoiceForCustomer('${esc(c.id)}')">${icon('plus')} فاتورة جديدة لهذا العميل</button>`;
  if (cur && !cur.customerId) html += `<button type="button" class="btn btn-ghost" onclick="linkInvoiceToCustomer('${esc(cur.id)}', '${esc(c.id)}', false)">${icon('link')} ربط الفاتورة المفتوحة (${esc(cur.clientName)})</button>`;
  html += '</div></div>';

  html += `
    <div class="stack">
      <div class="btn-row">
        <button type="button" class="btn btn-wa" onclick="sendCustomerStatement()">${icon('send')} كشف واتساب</button>
        <button type="button" class="btn btn-ghost" onclick="copyCustomerStatement()">${icon('copy')} نسخ الكشف</button>
      </div>
      <button type="button" class="btn btn-danger" onclick="deleteCustomer('${esc(c.id)}')">${icon('trash')} حذف العميل من النوتة</button>
    </div>`;
  const body = document.getElementById('customerBody');
  body.innerHTML = html;
  body.querySelectorAll('.entry[data-entry]').forEach(el => {
    el.onclick = () => {
      // خامات مسجلة من كشف الخامات: تتعدل من الكشف نفسه حتى يبقى الحساب متطابقاً
      if (el.dataset.list && getMatList(el.dataset.list)) openMatList(el.dataset.list);
      else openTxn(null, el.dataset.entry);
    };
  });
}

/* ---------- تسجيل دفعة / خامات / سداد خامات (كل نوع في نافذة مستقلة) ---------- */
const TXN_UI = {
  payment: { add: 'تسجيل دفعة تحت الحساب', edit: 'تعديل دفعة تحت الحساب', get amount() { return `المبلغ المستلم (${CUR})`; },
    hint: () => 'مبلغ وصلك من العميل من <strong>حساب الشغل</strong> نفسه (المصنعية).' },
  material: { add: 'إضافة خامات اشتريتها', edit: 'تعديل الخامات', get amount() { return `إجمالي ثمن الخامات (${CUR})`; },
    hint: () => 'اكتب <strong>إجمالي ثمن الخامات</strong> التي اشتريتها للعميل على حسابك.' },
  matpay: { add: 'تسجيل سداد خامات', edit: 'تعديل سداد الخامات', get amount() { return `المبلغ المسدد من الخامات (${CUR})`; },
    hint: rem => `مبلغ وصلك من العميل <strong>مقابل الخامات</strong>. المتبقي من الخامات حالياً: <strong>${fmt(rem)} ${CUR}</strong>` }
};
function setTxnKind(kind, isEdit = false, matRemaining = 0) {
  txnKind = kind;
  const ui = TXN_UI[kind];
  document.getElementById('txnTitle').textContent = isEdit ? ui.edit : ui.add;
  document.getElementById('txnTitleField').classList.toggle('hidden', kind !== 'material');
  document.getElementById('txnAmountLabel').textContent = ui.amount;
  document.getElementById('txnKindHint').innerHTML = ui.hint(matRemaining);
  const fillBtn = document.getElementById('txnFillRemaining');
  const showFill = kind === 'matpay' && !isEdit && matRemaining > 0;
  fillBtn.classList.toggle('hidden', !showFill);
  if (showFill) {
    fillBtn.textContent = `سداد كل المتبقي (${fmt(matRemaining)} ${CUR})`;
    fillBtn.onclick = () => { document.getElementById('txnAmount').value = round2(matRemaining); };
  }
}
function openTxn(kind, entryId = null) {
  const c = getCustomer(currentCustomerId);
  if (!c) return;
  const e = entryId ? c.entries.find(x => x.id === entryId) : null;
  editingTxnId = e ? e.id : null;
  setTxnKind(e ? e.kind : (kind || 'payment'), !!e, Math.max(0, customerMoney(c).matRemaining));
  document.getElementById('txnDesc').value = e ? e.title : '';
  document.getElementById('txnAmount').value = e ? e.amount : '';
  document.getElementById('txnDate').value = e ? e.date : todayISO();
  document.getElementById('txnNote').value = e ? e.note : '';
  document.getElementById('txnDeleteBtn').classList.toggle('hidden', !e);
  openOverlay('txn');
}
function saveTxn() {
  const c = getCustomer(currentCustomerId);
  if (!c) return;
  const amount = parseFloat(document.getElementById('txnAmount').value) || 0;
  if (amount <= 0) { showAppToast('⚠️ اكتب المبلغ أولاً'); return; }
  const data = {
    kind: txnKind,
    amount: round2(amount),
    date: document.getElementById('txnDate').value || todayISO(),
    title: txnKind === 'material' ? document.getElementById('txnDesc').value.trim() : '',
    note: document.getElementById('txnNote').value.trim()
  };
  const existing = editingTxnId ? c.entries.find(x => x.id === editingTxnId) : null;
  if (existing) Object.assign(existing, data);
  else c.entries.push(Object.assign({ id: uid('e_'), createdAt: Date.now() }, data));
  afterLedgerChange();
  closeOverlay();
  showAppToast(existing ? '✔️ تم تعديل السجل' : `✔️ تم تسجيل ${fmt(data.amount)} ${CUR} (${KIND_LABEL[data.kind]})`);
}
function deleteTxn() {
  const c = getCustomer(currentCustomerId);
  if (!c || !editingTxnId) return;
  showAppConfirm('حذف هذا السجل نهائياً من حساب العميل؟', () => {
    c.entries = c.entries.filter(x => x.id !== editingTxnId);
    afterLedgerChange();
    closeOverlay();
  });
}

/* ---------- ربط الفاتورة بالنوتة ---------- */
function doLinkInvoice(inv, c, fillFields) {
  inv.customerId = c.id;
  if (fillFields) {
    inv.clientName = c.name;
    if (c.phone) inv.clientPhone = c.phone;
    if (c.address && !inv.clientAddress) inv.clientAddress = c.address;
  }
  afterLedgerChange();
  hideClientSuggestions();
  const m = customerMoney(c);
  showAppToast(m.materialsDue > 0
    ? `✔️ تم الربط بنوتة "${c.name}" — خامات مستحقة: ${fmt(m.materialsDue)} ${CUR}`
    : `✔️ تم الربط بنوتة "${c.name}" — المدفوع: ${fmt(inv.paidAmount || 0)} ${CUR}`);
}
function linkInvoiceToCustomer(invId, customerId, fillFields) {
  const inv = appData.invoices.find(i => i.id === invId);
  const c = getCustomer(customerId);
  if (!inv || !c) return;
  const m = customerMoney(c);
  if ((inv.paidAmount || 0) > 0 && round2(inv.paidAmount) !== round2(m.netPaid)) {
    showAppConfirm(`الفاتورة مسجل بها مدفوع ${fmt(inv.paidAmount)} ${CUR}. بعد الربط سيُحسب المدفوع من نوتة العميل (${fmt(m.netPaid)} ${CUR}). متابعة؟`, () => doLinkInvoice(inv, c, fillFields));
  } else doLinkInvoice(inv, c, fillFields);
}
function unlinkInvoice(invId) {
  const inv = appData.invoices.find(i => i.id === invId);
  if (!inv) return;
  delete inv.customerId;
  inv.materialsDue = 0;
  afterLedgerChange();
  showAppToast('تم فك الربط — يمكنك كتابة المدفوع يدوياً الآن');
}
function saveClientAsCustomer() {
  const inv = getCurrentInvoice();
  const name = (inv.clientName || '').trim();
  if (!name || name === 'بدون اسم') { showAppToast('⚠️ اكتب اسم العميل أولاً'); return; }
  const existing = customers.find(c => c.name.trim() === name);
  if (existing) { linkInvoiceToCustomer(inv.id, existing.id, true); return; }
  const c = { id: uid('c_'), name, phone: inv.clientPhone || '', address: inv.clientAddress || '', note: '', createdAt: Date.now(), entries: [] };
  if ((inv.paidAmount || 0) > 0) c.entries.push({ id: uid('e_'), kind: 'payment', amount: round2(inv.paidAmount), date: todayISO(), title: '', note: 'مدفوع مسجل في الفاتورة قبل إضافة العميل للنوتة', createdAt: Date.now() });
  customers.unshift(c);
  doLinkInvoice(inv, c, false);
}
function newInvoiceForCustomer(customerId) {
  closeAllThen(() => { if (getCustomer(customerId)) startNewInvoice(customerId); });
}
function openInvoiceFromCustomer(invId) { closeAllThen(() => openInvoice(invId)); }
function openLinkedCustomer() {
  const inv = getCurrentInvoice();
  if (inv.customerId) openCustomer(inv.customerId);
}

const DEFAULT_CLIENT_RE = /^عميل جديد \d+$/;
function hideClientSuggestions() { document.getElementById('clientSuggest').classList.add('hidden'); }
function renderClientSuggestions() {
  const inv = getCurrentInvoice();
  const input = document.getElementById('clientName');
  const box = document.getElementById('clientSuggest');
  if (inv.customerId || document.activeElement !== input) { hideClientSuggestions(); return; }
  let q = input.value.trim();
  const isDefault = DEFAULT_CLIENT_RE.test(q) || q === 'بدون اسم';
  if (isDefault) q = '';
  const matches = customers.filter(c => !q || c.name.includes(q) || c.phone.includes(q)).slice(0, 5);
  let html = matches.map(c => {
    const m = customerMoney(c);
    const info = m.materialsDue > 0 ? `خامات مستحقة ${fmt(m.materialsDue)} ${CUR}` : `صافي المدفوع ${fmt(m.netPaid)} ${CUR}`;
    return `<button type="button" data-id="${esc(c.id)}"><span class="s-av">${customerInitial(c.name)}</span><span>${esc(c.name)}<small>${c.phone ? esc(c.phone) + ' · ' : ''}${info}</small></span></button>`;
  }).join('');
  if (q && !customers.some(c => c.name.trim() === q)) html += `<button type="button" data-new="1"><span class="s-av add">${icon('plus')}</span><span>حفظ «${esc(q)}» كعميل جديد في النوتة<small>لتسجيل دفعاته وربطها بهذه الفاتورة</small></span></button>`;
  if (!html) { hideClientSuggestions(); return; }
  box.innerHTML = html;
  box.classList.remove('hidden');
}

function renderLinkUI() {
  const inv = getCurrentInvoice();
  const c = inv.customerId ? getCustomer(inv.customerId) : null;
  const paidInput = document.getElementById('paidAmount');
  const clientBox = document.getElementById('clientLinkBox');
  const paidBox = document.getElementById('paidLinkBox');
  paidInput.disabled = !!c;
  if (c) {
    if (document.activeElement !== paidInput) paidInput.value = inv.paidAmount || '';
    const m = customerMoney(c);
    const info = m.materialsDue > 0 ? `خامات مستحقة: ${fmt(m.materialsDue)} ${CUR}` : `صافي المدفوع: ${fmt(inv.paidAmount || 0)} ${CUR}`;
    const box = extra => `
      <div class="link-box">
        <span class="l-ic">${icon('link')}</span>
        <div class="l-txt"><b>مرتبطة بنوتة: ${esc(c.name)}</b><span>${info}${extra}</span></div>
        <button type="button" class="btn btn-soft btn-sm" onclick="openLinkedCustomer()">فتح</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="unlinkInvoice('${esc(inv.id)}')">فك</button>
      </div>`;
    clientBox.innerHTML = box('');
    paidBox.innerHTML = box(' · يتحدث تلقائياً من النوتة');
  } else {
    const name = (inv.clientName || '').trim();
    const canSave = name && name !== 'بدون اسم' && !DEFAULT_CLIENT_RE.test(name);
    clientBox.innerHTML = canSave
      ? `<button type="button" class="btn btn-soft btn-sm" style="margin-top:10px;width:100%" onclick="saveClientAsCustomer()">${icon('book')} ${customers.some(x => x.name.trim() === name) ? 'ربط الفاتورة بنوتة هذا العميل' : 'حفظ العميل في النوتة وربط الفاتورة'}</button>`
      : '';
    paidBox.innerHTML = '';
  }
}

/* ---------- كشف حساب العميل ---------- */
function buildCustomerStatement(c) {
  const st = customerStats(c);
  const money = v => `${fmt(v)} ${CUR}`;
  const line = '--------------------------------\n';
  let text = `*📒 كشف حساب العميل: ${c.name}*\n`;
  if (appData.techName || azProfile().name) text += `*${appData.techName || azProfile().name}*\n`;
  text += `*تاريخ الكشف:* ${fmtDate(todayISO())}\n` + line;
  const byDate = (a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt - b.createdAt);
  const pays = c.entries.filter(e => e.kind === 'payment').sort(byDate);
  const mats = c.entries.filter(e => e.kind === 'material').sort(byDate);
  const matPays = c.entries.filter(e => e.kind === 'matpay').sort(byDate);
  text += '*أولاً: دفعات تحت الحساب (الشغل)*\n';
  if (pays.length) pays.forEach((e, i) => { text += `${i + 1}) ${fmtDate(e.date)} — *${money(e.amount)}*${e.note ? ' — ' + e.note : ''}\n`; });
  else text += 'لا توجد دفعات حتى الآن.\n';
  text += `*إجمالي الدفعات:* ${money(st.paid)}\n`;
  if (mats.length || matPays.length) {
    text += line + '*ثانياً: حساب الخامات*\n';
    mats.forEach((e, i) => { text += `${i + 1}) ${fmtDate(e.date)} — ${e.title || 'خامات'}: *${money(e.amount)}*${e.note ? ' — ' + e.note : ''}\n`; });
    matPays.forEach(e => { text += `• سداد ${fmtDate(e.date)} — *${money(e.amount)}*${e.note ? ' — ' + e.note : ''}\n`; });
    text += `*ثمن الخامات:* ${money(st.matTotal)} | *تم سداده:* ${money(st.matPaid)} | *المتبقي:* ${money(Math.max(0, st.matRemaining))}\n`;
  }
  text += line;
  text += `*صافي المدفوع من حساب الشغل:* ${money(st.netPaid)}\n`;
  if (st.materialsDue > 0) text += `*خامات مستحقة على العميل:* ${money(st.materialsDue)}\n`;
  if (st.invs.length) {
    text += `*إجمالي الفواتير:* ${money(st.invoicesTotal)}\n`;
    text += st.remaining >= 0 ? `*المتبقي على العميل:* *${money(st.remaining)}*` : `*زيادة للعميل:* *${money(-st.remaining)}*`;
  }
  return text.trim();
}
function copyText(text, doneMsg) {
  const done = () => showAppToast(doneMsg);
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
    done();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
  else fallback();
}
function copyCustomerStatement() {
  const c = getCustomer(currentCustomerId);
  if (c) copyText(buildCustomerStatement(c), '✔️ تم نسخ كشف الحساب');
}
function sendCustomerStatement() {
  const c = getCustomer(currentCustomerId);
  if (!c) return;
  let phone = (c.phone || '').replace(/\D/g, '');
  if (/^01\d{9}$/.test(phone)) phone = '2' + phone;
  window.open(`https://wa.me/${phone}?text=` + encodeURIComponent(buildCustomerStatement(c)), '_blank');
}

/* =========================================================
   كشف الخامات: الخامات المطلوبة للشغل (طباعة وإرسال + تسجيل في النوتة)
   ========================================================= */
const BUYER_LABEL = { me: 'أنا هجيبها', customer: 'الزبون هيشتريها' };
function normalizeMatLists(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(l => l && typeof l === 'object').map(l => ({
    id: String(l.id || uid('L')).replace(/_/g, ''),
    title: String(l.title || ''),
    customerId: l.customerId ? String(l.customerId) : null,
    clientName: String(l.clientName || ''),
    clientPhone: String(l.clientPhone || ''),
    clientAddress: String(l.clientAddress || ''),
    date: String(l.date || todayISO()),
    buyer: l.buyer === 'me' || l.buyer === 'customer' ? l.buyer : null,
    createdAt: l.createdAt || Date.now(),
    updatedAt: l.updatedAt || Date.now(),
    items: (Array.isArray(l.items) ? l.items : []).filter(it => it && it.name).map(it => ({
      id: String(it.id || uid('i')).replace(/_/g, ''),
      name: String(it.name),
      qty: Math.max(0, Number(it.qty) || 0),
      unit: String(it.unit || 'عدد'),
      brand: String(it.brand || ''),
      spec: String(it.spec || ''),
      desc: String(it.desc || ''),
      note: String(it.note || ''),
      price: Math.max(0, Number(it.price) || 0)
    }))
  }));
}
function loadMatLists() {
  try { const raw = localStorage.getItem(MATLISTS_KEY); if (raw) { const p = JSON.parse(raw); matLists = normalizeMatLists(Array.isArray(p) ? p : p.lists); } }
  catch (e) { matLists = []; }
}
function saveMatLists() {
  try { localStorage.setItem(MATLISTS_KEY, JSON.stringify({ version: 1, lists: matLists })); }
  catch (e) { showAppToast('⚠️ تعذر حفظ كشف الخامات: مساحة التخزين ممتلئة'); }
}
function getMatList(id) { return matLists.find(l => l.id === id) || null; }
function curMatList() { return getMatList(currentMatListId); }
function matItemTotal(it) { return round2((Number(it.qty) || 0) * (Number(it.price) || 0)); }
// المقاس زي ما بيتقرا: الرقم بوحدته (2.5 مم)، والكابل بعدد أطرافه (3 طرف × 2.5 ملم)
function matSizeText(it) {
  const raw = String(it.spec || '').trim(), rule = raw ? sizeRule(it.name) : null;
  if (!rule) return raw;
  const s = raw.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/(\d)[٫,،](?=\d)/g, '$1.');
  const cable = rule.cores ? MatLib.cableText(s, rule.suffix) : '';
  return cable || (rule.suffix && (/^\d+(\.\d+)?$/.test(s) || rule.values.includes(s)) ? `${s} ${rule.suffix}` : raw);
}
// والمقاس وبعده التوصيف: «3 مم أحمر»
function matSpecText(it) { return [matSizeText(it), it.desc].filter(Boolean).join(' '); }
function matQtyText(it) { return qtyUnit(it.qty, it.unit); }
function matItemLabel(it) { return [it.name, matSpecText(it), it.brand].filter(Boolean).join(' ') + ` (${matQtyText(it)})`; }
function matListStats(l) {
  let total = 0, unpriced = 0;
  l.items.forEach(it => { const v = matItemTotal(it); total += v; if (!(v > 0)) unpriced++; });
  return { total: round2(total), unpriced, count: l.items.length };
}
function matListName(l) { return l.clientName || (l.customerId && getCustomer(l.customerId) ? getCustomer(l.customerId).name : '') || 'كشف بدون اسم'; }

/* ---------- قائمة الكشوفات ---------- */
function renderMatLists() {
  MatLib.badge();
  let mineTotal = 0, mine = 0, cust = 0;
  matLists.forEach(l => { if (l.buyer === 'me') { mine++; mineTotal += matListStats(l).total; } else if (l.buyer === 'customer') cust++; });
  document.getElementById('matHeroTotal').textContent = fmt(mineTotal);
  document.getElementById('matHeroCount').textContent = matLists.length;
  document.getElementById('matHeroMine').textContent = mine;
  document.getElementById('matHeroCust').textContent = cust;
  const q = (document.getElementById('matSearch').value || '').trim();
  const items = matLists.filter(l => !q || matListName(l).includes(q) || l.clientPhone.includes(q));
  const box = document.getElementById('matListBox');
  if (!matLists.length) {
    box.innerHTML = `<div class="card empty"><div class="big">${icon('box')}</div><p>لا توجد كشوفات خامات بعد.<br>اكتب الخامات المطلوبة بالعدد والماركة والمقاس، واطبعها أو ابعتها للزبون.</p></div>`;
    return;
  }
  if (!items.length) { box.innerHTML = `<div class="card empty"><div class="big">${icon('box')}</div><p>لا يوجد كشف مطابق للبحث.</p></div>`; return; }
  box.innerHTML = items.map(l => {
    const st = matListStats(l);
    const buyer = l.buyer ? BUYER_LABEL[l.buyer] : 'لم يحدد مين هيشتري';
    const amt = l.buyer === 'me' ? `<div class="inv-amount">${fmt(st.total)}<small>${CUR} على حسابك</small></div>` : `<div class="inv-amount" style="color:var(--muted)">${st.count}<small>${st.count > 2 && st.count < 11 ? 'أصناف' : 'صنف'}</small></div>`;
    return `
      <div class="inv-card" data-id="${esc(l.id)}">
        <div class="inv-avatar" style="background:linear-gradient(135deg,var(--orange-400),var(--orange-600))">${icon('box')}</div>
        <div class="inv-info"><div class="n">${esc(matListName(l))}</div><div class="m">${metaLine([esc(fmtDate(l.date)), countWord(st.count, KIND_FORMS), buyer])}</div></div>
        ${amt}
        <button type="button" class="card-del" data-del="${esc(l.id)}" aria-label="حذف الكشف" title="حذف الكشف">${icon('trash')}</button>
      </div>`;
  }).join('');
  box.querySelectorAll('.inv-card').forEach(el => { el.onclick = () => openMatList(el.dataset.id); });
  box.querySelectorAll('.card-del').forEach(b => { b.onclick = e => { e.stopPropagation(); deleteMatList(b.dataset.del); }; });
}

function createMatList(customerId) {
  const c = customerId ? getCustomer(customerId) : null;
  const l = { id: uid('L'), title: '', customerId: c ? c.id : null, clientName: c ? c.name : '', clientPhone: c ? c.phone : '', clientAddress: c ? c.address : '',
    date: todayISO(), buyer: null, createdAt: Date.now(), updatedAt: Date.now(), items: [] };
  matLists.unshift(l);
  saveMatLists();
  openMatList(l.id);
}
function openMatList(id) {
  if (!getMatList(id)) return;
  currentMatListId = id;
  renderMatPage();
  openOverlay('matlist');
}

/* ---------- صفحة الكشف ---------- */
function renderMatPage() {
  const l = curMatList();
  if (!l) return;
  const opt = (b, ic, title, sub) => `
    <button type="button" class="mode-opt${l.buyer === b ? ' on' : ''}" id="buyer-${b}" onclick="setMatBuyer('${b}')">
      <span class="m-ic${b === 'me' ? ' orange' : ''}">${icon(ic)}</span>
      <span style="flex:1;min-width:0"><b>${title}</b><small>${sub}</small></span>
      <span class="m-check">${icon('check')}</span>
    </button>`;
  document.getElementById('matBody').innerHTML = `
    <div class="card">
      <div class="card-title"><div class="t-ic">${icon('user')}</div><h2>بيانات العميل</h2></div>
      <div class="field"><label for="mlName">اسم العميل</label><input type="text" id="mlName" value="${esc(l.clientName)}" placeholder="اسم الزبون" oninput="onMatField('clientName', this.value)"></div>
      <div class="row-2 stack-sm">
        <div class="field"><label for="mlPhone">رقم الهاتف</label><input type="text" inputmode="tel" dir="ltr" style="text-align:right" id="mlPhone" value="${esc(l.clientPhone)}" placeholder="01xxxxxxxxx" oninput="onMatField('clientPhone', this.value)"></div>
        <div class="field"><label for="mlDate">التاريخ</label><input type="date" id="mlDate" value="${esc(l.date)}" oninput="onMatField('date', this.value)"></div>
      </div>
      <div class="field"><label for="mlAddress">العنوان</label><input type="text" id="mlAddress" value="${esc(l.clientAddress)}" placeholder="عنوان الشغل" oninput="onMatField('clientAddress', this.value)"></div>
      <div class="field" style="margin-bottom:0"><label for="mlTitle">ملاحظة على الكشف <span class="hint">(اختياري)</span></label><input type="text" id="mlTitle" value="${esc(l.title)}" placeholder="مثال: خامات مرحلة التأسيس" oninput="onMatField('title', this.value)"></div>
      <div id="mlLinkBox"></div>
    </div>

    <div class="card">
      <div class="card-title"><div class="t-ic orange">${icon('cash')}</div><h2>مين هيشتري الخامات دي؟</h2></div>
      <div class="mode-opts">
        ${opt('me', 'wallet', 'أنا هجيبها للزبون', 'هتكتب سعر كل خامة، وتتسجل تلقائياً في نوتة الزبون كخامات على حسابه')}
        ${opt('customer', 'user', 'الزبون هيشتريها بنفسه', 'الكشف للطباعة والإرسال فقط، من غير أسعار ولا تسجيل في النوتة')}
      </div>
    </div>

    <div class="card">
      <div class="card-title"><div class="t-ic">${icon('list')}</div><h2>الخامات المطلوبة</h2><span class="tag" id="mlCount">0</span></div>
      <div id="mlItems"></div>
      <button type="button" class="btn btn-accent" id="btnAddMatItem" style="margin-top:10px" onclick="openMatItem(null)">${icon('plus')} إضافة خامة</button>
      <button type="button" class="btn btn-soft" id="btnPickLib" onclick="MatLib.open(true)">${icon('layers')} اختار من قايمة خاماتي</button>
    </div>

    <div id="mlTotals"></div>

    <div class="stack">
      <button type="button" class="btn btn-primary" id="btnMatPreview" onclick="openMatPreview(false)">${icon('eye')} معاينة الكشف وطباعته PDF</button>
      <div class="btn-row">
        <button type="button" class="btn btn-wa" onclick="sendMatListWhatsApp()">${icon('send')} إرسال للزبون</button>
        <button type="button" class="btn btn-ghost" onclick="copyMatListText()">${icon('copy')} نسخ النص</button>
      </div>
      <button type="button" class="btn btn-danger" onclick="deleteMatList()">${icon('trash')} حذف الكشف</button>
    </div>`;
  renderMatHeader();
  renderMatLinkBox();
  renderMatItems();
}
function renderMatHeader() {
  const l = curMatList();
  if (!l) return;
  document.getElementById('matPageName').textContent = 'كشف خامات: ' + matListName(l);
  document.getElementById('matPageSub').textContent = [fmtDate(l.date), l.buyer ? BUYER_LABEL[l.buyer] : ''].filter(Boolean).join(' · ');
}
function renderMatLinkBox() {
  const l = curMatList();
  const box = document.getElementById('mlLinkBox');
  if (!l || !box) return;
  const c = l.customerId ? getCustomer(l.customerId) : null;
  if (c) {
    box.innerHTML = `
      <div class="link-box">
        <span class="l-ic">${icon('link')}</span>
        <div class="l-txt"><b>مرتبط بنوتة: ${esc(c.name)}</b><span>${l.buyer === 'me' ? 'الخامات اللي بسعر بتتسجل في حسابه تلقائياً' : 'لو اخترت «أنا هجيبها» هتتسجل في حسابه'}</span></div>
        <button type="button" class="btn btn-soft btn-sm" onclick="openPickCustomer('matlist')">تغيير</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="unlinkMatList()">فك</button>
      </div>`;
    return;
  }
  const exact = customers.find(x => x.name.trim() === l.clientName.trim() && l.clientName.trim());
  let html = `<button type="button" class="btn btn-soft btn-sm" id="btnPickCustomer" style="margin-top:10px;width:100%" onclick="${exact ? `pickCustomer('${esc(exact.id)}')` : 'openPickCustomer(\'matlist\')'}">${icon('book')} ${exact ? `ربط الكشف بنوتة «${esc(exact.name)}»` : 'ربط الكشف بعميل من النوتة'}</button>`;
  const inv = getCurrentInvoice();
  const invName = (inv && inv.clientName || '').trim();
  if (!l.clientName && invName && invName !== 'بدون اسم' && !DEFAULT_CLIENT_RE.test(invName)) {
    html += `<button type="button" class="chip" style="margin-top:8px" onclick="useInvoiceClientForMat()">استخدم بيانات عميل الفاتورة المفتوحة: ${esc(invName)}</button>`;
  }
  box.innerHTML = html;
}
function useInvoiceClientForMat() {
  const l = curMatList(), inv = getCurrentInvoice();
  if (!l || !inv) return;
  l.clientName = inv.clientName || '';
  l.clientPhone = inv.clientPhone || l.clientPhone;
  l.clientAddress = inv.clientAddress || l.clientAddress;
  if (inv.customerId && getCustomer(inv.customerId)) l.customerId = inv.customerId;
  touchMatList(l, true);
  renderMatPage();
}
function renderMatItems() {
  const l = curMatList();
  if (!l) return;
  const me = l.buyer === 'me';
  document.getElementById('mlCount').textContent = countWord(l.items.length, KIND_FORMS);
  const box = document.getElementById('mlItems');
  if (!l.items.length) {
    box.innerHTML = `<p class="hint" style="text-align:center;margin:4px 0 0">لم تضف أي خامة بعد. اضغط «إضافة خامة» واكتب الخامة والعدد والماركة.</p>`;
  } else {
    box.innerHTML = (me ? '<p class="hint" style="margin:-6px 0 6px">اكتب سعر الوحدة لكل خامة في الخانة اللي جنبها:</p>' : '') + l.items.map((it, i) => {
      const size = matSizeText(it), rule = sizeRule(it.name);
      const meta = [size ? (rule ? rule.label + ': ' : '') + size : '', it.desc, it.brand ? 'ماركة: ' + it.brand : '', it.note].filter(Boolean).map(esc).join(' · ');
      return `
        <div class="mat-row">
          <div class="m-info" onclick="openMatItem('${esc(it.id)}')"><div class="m-name">${i + 1}. ${esc(it.name)}</div>${meta ? `<div class="m-meta">${meta}</div>` : ''}</div>
          <span class="m-qty">${esc(matQtyText(it))}</span>
          ${me ? `<div class="m-price"><input type="number" inputmode="decimal" min="0" step="any" placeholder="السعر" aria-label="سعر ${esc(it.name)}" data-price-id="${esc(it.id)}" value="${it.price || ''}" oninput="onMatPriceInput('${esc(it.id)}', this.value)"><small id="mlRowTot-${esc(it.id)}">= ${fmt(matItemTotal(it))} ${CUR}</small></div>` : ''}
        </div>`;
    }).join('');
  }
  renderMatTotals();
}
function renderMatTotals() {
  const l = curMatList();
  const box = document.getElementById('mlTotals');
  if (!l || !box) return;
  if (l.buyer !== 'me') {
    box.innerHTML = l.buyer === 'customer'
      ? `<div class="note" style="margin-bottom:14px">الزبون هيشتري الخامات بنفسه — الكشف ده للطباعة والإرسال فقط، ومش هيتسجل في النوتة.</div>`
      : `<div class="warn-box" style="margin:0 0 14px">اختار من فوق <b>مين هيشتري الخامات</b>: لو إنت اللي هتجيبها هيسألك على أسعارها ويسجلها في نوتة الزبون.</div>`;
    return;
  }
  const st = matListStats(l);
  const c = l.customerId ? getCustomer(l.customerId) : null;
  let html = `<div class="card"><div class="card-title"><div class="t-ic orange">${icon('calc')}</div><h2>ثمن الخامات</h2></div>
    <div class="sum-total" style="margin-top:0"><span>إجمالي ثمن الخامات (${countWord(st.count, KIND_FORMS)})</span><strong id="mlTotalVal">${fmt(st.total)} ${CUR}</strong></div>`;
  if (st.unpriced) html += `<div class="warn-box"><b>${countWord(st.unpriced, KIND_FORMS)}</b> لسه من غير سعر — مش هيتسجل في النوتة غير لما تكتب سعره.</div>`;
  if (c) {
    const n = l.items.filter(it => matItemTotal(it) > 0).length;
    html += `<div class="ok-box">✓ متسجلة في نوتة <b>${esc(c.name)}</b> في «حساب الخامات» كبنود منفصلة: <b>${countWord(n, ITEM_FORMS)}</b> بإجمالي <b>${fmt(st.total)} ${CUR}</b>. أي تعديل هنا بيتحدث في النوتة تلقائياً، والسداد بتسجله من صفحة العميل («سداد خامات»).</div>`;
  } else {
    html += `<div class="warn-box">علشان الخامات تتسجل في النوتة تلقائياً لازم تربط الكشف بعميل.<button type="button" class="btn btn-accent btn-sm" style="width:100%;margin-top:8px" onclick="openPickCustomer('matlist')">${icon('book')} ربط الكشف بعميل من النوتة</button></div>`;
  }
  box.innerHTML = html + '</div>';
}
function onMatField(field, value) {
  const l = curMatList();
  if (!l) return;
  l[field] = field === 'date' ? (value || todayISO()) : value;
  touchMatList(l, field === 'date' || field === 'title');
  renderMatHeader();
  if (field === 'clientName') renderMatLinkBox();
}
function touchMatList(l, affectsLedger) {
  l.updatedAt = Date.now();
  saveMatLists();
  if (affectsLedger) scheduleMatLedgerSync();
}
function matListLedgerAmount(l) {
  const prefix = 'ml_' + l.id + '_';
  let sum = 0, holder = null;
  customers.forEach(c => c.entries.forEach(e => { if (String(e.id).startsWith(prefix)) { sum += e.amount; holder = c; } }));
  return { sum: round2(sum), holder };
}
function setMatBuyer(b) {
  const l = curMatList();
  if (!l || l.buyer === b) return;
  const apply = () => {
    l.buyer = b;
    const known = b === 'me' ? MatLib.fillPrices(l) : 0;
    touchMatList(l, false);
    applyMatLedgerSync();
    renderMatPage();
    if (known) showAppToast('حطّينا آخر أسعارك من «قايمة خاماتي» — راجعها');
    else if (b === 'me') showAppToast(l.items.length ? 'اكتب سعر كل خامة في الخانة اللي جنبها' : 'ضيف الخامات واكتب سعر كل واحدة');
  };
  const led = matListLedgerAmount(l);
  if (b !== 'me' && led.sum > 0 && led.holder) {
    showAppConfirm(`الخامات دي متسجلة في نوتة "${led.holder.name}" بمبلغ ${fmt(led.sum)} ${CUR}. لو اخترت إن الزبون هيشتريها هتتشال من النوتة. متابعة؟`, apply);
  } else apply();
}

/* ---------- مزامنة الكشف مع النوتة ---------- */
// كل خامة بسعر = بند «خامات» منفصل في حساب الخامات بالنوتة (بمعرّف ثابت يمنع التكرار)
function syncMatListToLedger(l) {
  const prefix = 'ml_' + l.id + '_';
  customers.forEach(c => { c.entries = c.entries.filter(e => !String(e.id).startsWith(prefix)); });
  if (l.buyer !== 'me' || !l.customerId) return;
  const c = getCustomer(l.customerId);
  if (!c) return;
  l.items.forEach((it, i) => {
    const amount = matItemTotal(it);
    if (!(amount > 0)) return;
    c.entries.push({ id: prefix + it.id, kind: 'material', amount, date: l.date || todayISO(), title: matItemLabel(it),
      note: 'من كشف الخامات' + (l.title ? ': ' + l.title : ''), createdAt: (l.createdAt || Date.now()) + i, listId: l.id });
  });
}
let matSyncTimer = null;
function scheduleMatLedgerSync() { clearTimeout(matSyncTimer); matSyncTimer = setTimeout(applyMatLedgerSync, 350); }
function flushMatLedgerSync() { if (matSyncTimer) applyMatLedgerSync(); }
function applyMatLedgerSync(list) {
  clearTimeout(matSyncTimer); matSyncTimer = null;
  const l = list || curMatList();
  if (!l) return;
  syncMatListToLedger(l);
  saveCustomers();
  saveToStorage();
  renderRoomsAndSummary();
  renderMatTotals();
}
function onMatPriceInput(itemId, value) {
  const l = curMatList();
  const it = l && l.items.find(x => x.id === itemId);
  if (!it) return;
  it.price = Math.max(0, parseFloat(value) || 0);
  MatLib.learnPrice(it);
  const tot = document.getElementById('mlRowTot-' + itemId);
  if (tot) tot.textContent = `= ${fmt(matItemTotal(it))} ${CUR}`;
  const tv = document.getElementById('mlTotalVal');
  if (tv) tv.textContent = `${fmt(matListStats(l).total)} ${CUR}`;
  touchMatList(l, true);
}

/* ---------- ربط الكشف بعميل ---------- */
function openPickCustomer(target) {
  pickTarget = target === 'payment' ? 'payment' : 'matlist';
  document.getElementById('pickTitle').textContent = pickTarget === 'payment' ? 'تسجيل دفعة: اختار العميل' : 'اختيار عميل من النوتة';
  document.getElementById('pickSearch').value = '';
  renderPickList();
  openOverlay('pick');
}
function renderPickList() {
  const l = pickTarget === 'payment' ? null : curMatList();
  const q = (document.getElementById('pickSearch').value || '').trim();
  const list = customers.filter(c => !q || c.name.includes(q) || c.phone.includes(q));
  const newName = q || (l ? l.clientName.trim() : '');
  let html = list.map(c => `<button type="button" data-id="${esc(c.id)}"><span class="s-av">${customerInitial(c.name)}</span><span>${esc(c.name)}<small>${c.phone ? esc(c.phone) + ' · ' : ''}${countWord(c.entries.length, MOVE_FORMS)}</small></span></button>`).join('');
  if (newName && !customers.some(c => c.name.trim() === newName)) html += `<button type="button" data-new="${esc(newName)}"><span class="s-av add">${icon('plus')}</span><span>إضافة «${esc(newName)}» كعميل جديد في النوتة<small>وربط الكشف بيه</small></span></button>`;
  if (!html) html = `<p class="hint" style="padding:14px;text-align:center">النوتة فاضية. اكتب اسم العميل في البحث لإضافته.</p>`;
  const box = document.getElementById('pickList');
  box.innerHTML = html;
  box.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.id) pickCustomer(b.dataset.id);
    else if (b.dataset.new) pickNewCustomer(b.dataset.new);
  };
}
function pickCustomer(id) {
  if (pickTarget === 'payment') {
    pickTarget = null;
    const done = () => { openCustomer(id); setTimeout(() => openTxn('payment'), 60); };
    if (overlayStack[overlayStack.length - 1] === 'pick') closeTopThen(done); else done();
    return;
  }
  const l = curMatList(), c = getCustomer(id);
  if (!l || !c) return;
  l.customerId = c.id;
  l.clientName = c.name;
  if (c.phone) l.clientPhone = c.phone;
  if (c.address) l.clientAddress = c.address;
  touchMatList(l, false);
  const finish = () => { applyMatLedgerSync(); renderMatPage(); showAppToast(`✔️ تم ربط الكشف بنوتة "${c.name}"`); };
  if (overlayStack[overlayStack.length - 1] === 'pick') closeTopThen(finish); else finish();
}
function pickNewCustomer(name) {
  const l = pickTarget === 'payment' ? null : curMatList();
  const c = { id: uid('c_'), name, phone: l ? l.clientPhone : '', address: l ? l.clientAddress : '', note: '', createdAt: Date.now(), entries: [] };
  customers.unshift(c);
  saveCustomers();
  pickCustomer(c.id);
}
function unlinkMatList() {
  const l = curMatList();
  if (!l) return;
  const led = matListLedgerAmount(l);
  const apply = () => { l.customerId = null; touchMatList(l, false); applyMatLedgerSync(); renderMatPage(); showAppToast('تم فك ربط الكشف بالنوتة'); };
  if (led.sum > 0 && led.holder) showAppConfirm(`فك الربط هيشيل خامات الكشف (${fmt(led.sum)} ${CUR}) من نوتة "${led.holder.name}". متابعة؟`, apply);
  else apply();
}
function deleteMatList(id) {
  const fromPage = !id;
  const l = id ? getMatList(id) : curMatList();
  if (!l) return;
  const led = matListLedgerAmount(l);
  const extra = led.sum > 0 && led.holder ? ` وهتتشال خاماته (${fmt(led.sum)} ${CUR}) من نوتة "${led.holder.name}"` : '';
  showAppConfirm(`حذف كشف خامات "${matListName(l)}" نهائياً${extra}؟`, () => {
    l.buyer = null;
    syncMatListToLedger(l);
    matLists = matLists.filter(x => x.id !== l.id);
    saveMatLists();
    saveCustomers();
    saveToStorage();
    const done = () => { renderAll(); renderMatLists(); renderInvoiceList(); if (currentCustomerId) renderCustomerPage(); showAppToast('تم حذف الكشف'); };
    if (fromPage) closeTopThen(done); else done();
  });
}

/* ---------- إضافة / تعديل خامة ---------- */
function initMatItemSheet() {
  MatLib.init({ presets: MATS, units: MAT_UNITS, descs: matRules(T.matDescs), ph: T.matSpecPh, descPh: T.matDescPh });
  document.getElementById('matItemSheet').addEventListener('input', updateMatItemLive);
}
function setMatItemUnit(u) { matItemUnit = u; MatLib.unitChips('miUnits', matItemUnit, setMatItemUnit); updateMatItemLive(); }
function updateMatItemLive() {
  const q = num('miQty'), p = num('miPrice');
  document.getElementById('miLiveQty').textContent = `${fmt(q || 0)} ${matItemUnit} × ${fmt(p)} ${CUR}`;
  document.getElementById('miLiveTotal').textContent = `${fmt(q * p)} ${CUR}`;
}
function openMatItem(id) {
  const l = curMatList();
  if (!l) return;
  const it = id ? l.items.find(x => x.id === id) : null;
  const me = l.buyer === 'me';
  document.getElementById('matItemTitle').textContent = it ? 'تعديل الخامة' : 'إضافة خامة';
  document.getElementById('saveMatItemBtn').textContent = it ? 'تحديث الخامة' : 'حفظ الخامة';
  document.getElementById('miName').value = it ? it.name : '';
  document.getElementById('miQty').value = it ? it.qty : 1;
  document.getElementById('miBrand').value = it ? it.brand : '';
  document.getElementById('miSpec').value = it ? it.spec : '';
  document.getElementById('miDesc').value = it ? it.desc : '';
  document.getElementById('miNote').value = it ? it.note : '';
  document.getElementById('miPrice').value = it && it.price ? it.price : '';
  document.getElementById('miPriceField').classList.toggle('hidden', !me);
  document.getElementById('miLive').classList.toggle('hidden', !me);
  document.getElementById('deleteMatItemBtn').classList.toggle('hidden', !it);
  setMatItemUnit(it ? it.unit : 'عدد');
  MatLib.onOpen(it);
  openOverlay('matItem');
  editingMatItemId = it ? it.id : null;
}
// again: احفظ وافتح الفورم على طول لخامة تانية
function saveMatItem(again) {
  if (MatLib.saving(again === true)) return;
  const l = curMatList();
  if (!l) return;
  const name = document.getElementById('miName').value.trim();
  if (!name) { showAppToast('⚠️ اكتب اسم الخامة أولاً'); return; }
  const data = { name, qty: num('miQty') || 1, unit: matItemUnit, brand: document.getElementById('miBrand').value.trim(),
    spec: MatLib.spec() || document.getElementById('miSpec').value.trim(), desc: document.getElementById('miDesc').value.trim(), note: document.getElementById('miNote').value.trim() };
  if (l.buyer === 'me') data.price = num('miPrice');
  const existing = editingMatItemId ? l.items.find(x => x.id === editingMatItemId) : null;
  const item = existing ? Object.assign(existing, data) : Object.assign({ id: uid('i'), price: 0 }, data);
  if (!existing) l.items.push(item);
  const kept = MatLib.onSave(item);
  touchMatList(l, false);
  applyMatLedgerSync();
  renderMatItems();
  if (again === true) { openMatItem(null); MatLib.focusName(); } else closeOverlay();
  showAppToast(existing ? '✔️ تم تحديث الخامة' : `✔️ تمت إضافة "${name}"${kept}`);
}
function deleteMatItem() {
  if (MatLib.removing()) return;
  const l = curMatList();
  const id = editingMatItemId;
  if (!l || !id) return;
  showAppConfirm('حذف هذه الخامة من الكشف؟', () => {
    l.items = l.items.filter(x => x.id !== id);
    touchMatList(l, false);
    applyMatLedgerSync();
    renderMatItems();
    closeOverlay();
  });
}

/* ---------- طباعة الكشف وإرساله ---------- */
function buildMatListHTML(l) {
  autoFitTypographyForRoomCount(Math.round(l.items.length * 0.75));
  const me = l.buyer === 'me';
  const st = matListStats(l);
  const money = v => `${fmt(v)} ${CUR}`;
  const cols = me ? 7 : 5;
  const rows = l.items.map((it, i) => `
      <tr>
        <td class="idx" ${CE}>${i + 1}</td>
        <td class="room-col" ${CE}>${esc(it.name)}${it.note ? `<span class="sub-note">${esc(it.note)}</span>` : ''}</td>
        <td ${CE}>${esc(matSpecText(it)) || '-'}</td>
        <td ${CE}>${esc(it.brand) || '-'}</td>
        <td ${CE}><b>${esc(matQtyText(it))}</b></td>
        ${me ? `<td ${CE}>${it.price ? money(it.price) : '-'}</td><td class="money" ${CE}>${matItemTotal(it) ? money(matItemTotal(it)) : '-'}</td>` : ''}
      </tr>`).join('');
  const chips = [];
  if (l.buyer === 'me') chips.push(`<span class="inv-chip" ${CE}>الخامات يوفّرها: <b>القائم بالأعمال (على حساب العميل)</b></span>`);
  else if (l.buyer === 'customer') chips.push(`<span class="inv-chip navy" ${CE}>الخامات يشتريها: <b>العميل</b></span>`);
  if (l.title) chips.push(`<span class="inv-chip navy" ${CE}>${esc(l.title)}</span>`);
  const notes = `
      <div class="inv-notes" ${CE}>
        <h4>ملاحظات</h4>
        <ul>
          <li>يرجى الالتزام بالمقاسات والماركات المذكورة لضمان جودة وأمان التنفيذ.</li>
          <li>أي تغيير في الخامات يتم بالتنسيق مع القائم بالأعمال.</li>
        </ul>
      </div>`;
  const sign = `
      <div class="inv-sign">
        <div ${CE}>توقيع القائم بالأعمال</div>
        <div ${CE}>اعتماد العميل</div>
      </div>`;
  const bottom = me ? `
    <div class="inv-bottom">
      <div class="inv-side">${notes}${sign}</div>
      <div class="inv-totals">
        <table class="p-totals-table">
          <tr><td ${CE}>عدد الأصناف</td><td ${CE}>${countWord(st.count, KIND_FORMS)}</td></tr>
          <tr class="sub"><td ${CE}>إجمالي ثمن الخامات</td><td ${CE}>${money(st.total)}</td></tr>
        </table>
        <div class="inv-net"><span ${CE}>إجمالي الخامات</span><strong ${CE}>${money(st.total)}</strong></div>
      </div>
    </div>` : `<div class="inv-bottom" style="grid-template-columns:1fr 1fr">${notes}${sign}</div>`;
  document.getElementById('printSheet').innerHTML = `
    ${printHeaderHTML('كشف الخامات المطلوبة', 'كشف خامات', fmtDate(l.date), `عدد الأصناف: <b>${st.count}</b>`)}
    <section class="inv-client">${printClientFields(matListName(l), l.clientPhone, l.clientAddress, fmtDate(l.date))}</section>
    ${chips.length ? `<div class="inv-pricing">${chips.join('')}</div>` : ''}
    <h2 class="inv-sec"><span class="n">1</span><span ${CE}>الخامات المطلوبة للشغل</span></h2>
    <table class="p-table">
      <thead><tr>
        <th ${CE}>م</th>
        <th ${CE}>الخامة</th>
        <th ${CE}>المقاس / المواصفات</th>
        <th ${CE}>الماركة</th>
        <th ${CE}>الكمية</th>
        ${me ? `<th ${CE}>سعر الوحدة</th><th ${CE}>الإجمالي</th>` : ''}
      </tr></thead>
      <tbody>${rows || `<tr><td colspan="${cols}">لا توجد خامات مضافة</td></tr>`}</tbody>
      ${me ? `<tfoot><tr><td colspan="6" style="text-align:right;" ${CE}>إجمالي ثمن الخامات</td><td class="money" ${CE}>${money(st.total)}</td></tr></tfoot>` : ''}
    </table>
    ${bottom}
    ${printFooterHTML()}`;
}
function openMatPreview(autoPrint = false) {
  const l = curMatList();
  if (!l) return;
  if (!l.items.length) { showAppToast('⚠️ ضيف الخامات الأول قبل الطباعة'); return; }
  const draw = () => {
  buildMatListHTML(l);
  // نفس شكل الفواتير الموحدة (هيدر بياناتك + سطر العميل + فوتر أرزقي | Arzoqi)
  if (window.ArzaqiInvoice) ArzaqiInvoice.skin(document.getElementById('printSheet'), { titleFrom: 'h1', business: businessInfo() });
  };
  previewDoc = draw;
  draw();
  printJobName = 'كشف خامات ' + matListName(l);
  showPreview(autoPrint);
}
function buildMatListText(l) {
  const me = l.buyer === 'me';
  const st = matListStats(l);
  const line = '--------------------------------\n';
  let text = `*📋 كشف الخامات المطلوبة*\n`;
  if (appData.techName || azProfile().name) text += `*${appData.techName || azProfile().name}*\n`;
  text += `*العميل:* ${matListName(l)} | *التاريخ:* ${fmtDate(l.date)}\n`;
  if (l.clientAddress) text += `*العنوان:* ${l.clientAddress}\n`;
  if (l.title) text += `*ملاحظة:* ${l.title}\n`;
  text += line;
  l.items.forEach((it, i) => {
    const size = matSizeText(it), rule = sizeRule(it.name);
    const details = [size ? (rule && !rule.cores ? rule.label + ' ' : '') + size : '', it.desc, it.brand ? 'ماركة ' + it.brand : ''].filter(Boolean).join(' - ');
    text += `${i + 1}) *${it.name}*${details ? ' (' + details + ')' : ''} — *${matQtyText(it)}*`;
    if (me && it.price) text += ` × ${fmt(it.price)} = ${fmt(matItemTotal(it))} ${CUR}`;
    text += '\n';
    if (it.note) text += `   _${it.note}_\n`;
  });
  text += line + `*عدد الأصناف:* ${st.count}\n`;
  if (me) text += `*إجمالي ثمن الخامات:* *${fmt(st.total)} ${CUR}*\n`;
  else if (l.buyer === 'customer') text += `*الخامات يشتريها العميل* — يرجى الالتزام بالمقاسات والماركات المذكورة.\n`;
  return text.trim();
}
function sendMatListWhatsApp() {
  const l = curMatList();
  if (!l) return;
  if (!l.items.length) { showAppToast('⚠️ ضيف الخامات الأول'); return; }
  let phone = (l.clientPhone || '').replace(/\D/g, '');
  if (/^01\d{9}$/.test(phone)) phone = '2' + phone;
  window.open(`https://wa.me/${phone}?text=` + encodeURIComponent(buildMatListText(l)), '_blank');
}
function copyMatListText() {
  const l = curMatList();
  if (l) copyText(buildMatListText(l), '✔️ تم نسخ كشف الخامات');
}

/* ---------------- واتساب ---------------- */
function buildWhatsAppText() {
  const inv = getCurrentInvoice();
  const t = computeInvoice(inv), H = t.H;
  const line = '--------------------------------\n';
  const me = appData.techName || azProfile().name || '';
  let text = `*${T.wa} ${appData.invoiceTitle || DEFAULT_TITLE}*\n`;
  if (me) text += `*${me}*\n`;
  text += `*العميل:* ${inv.clientName} | *التاريخ:* ${inv.date || '-'}\n`;
  if (inv.clientPhone) text += `*هاتف العميل:* ${inv.clientPhone}\n`;
  if (inv.clientAddress) text += `*العنوان:* ${inv.clientAddress}\n`;
  if (T.info) T.info.fields.forEach(f => { if (inv.info[f.k]) text += `*${f.label}:* ${inv.info[f.k]}\n`; });
  if (isItemsMode(inv)) {
    text += line;
    inv.items.forEach((it, i) => {
      text += `*${i + 1}. ${it.name}:* ${itemQtyText(it)} × ${fmt(it.price)} = *${fmt(t.itemRows[i])} ${CUR}*\n`;
      if (it.note) text += `   _${it.note}_\n`;
    });
    text += line + `*إجمالي البنود:* ${fmt(t.itemsTotal)} ${CUR}\n`;
  } else {
    if (T.points) text += H.isOld ? `*نظام الحساب:* النظام القديم (متوسط النقطة ${fmt(H.avgRate)} ${CUR} / الحالي ${fmt(H.price('point'))} ${CUR})\n` : `*سعر النقطة:* ${fmt(H.price('point'))} ${CUR}\n`;
    else if (SEG && SEG.chip) text += `*الأسعار:* ${(SEG.opts.find(o => o.v === inv.seg) || SEG.opts[0]).badge}\n`;
    text += line;
    inv.rooms.forEach((r, i) => {
      const c = t.rooms[i], m = measureText(c.measure);
      text += `*${i + 1}. ${r.name}:* ${m ? `(${T.points ? fmt(c.measure) + ' ن' : m}) = ` : ''}*${fmt(c.totalCost)} ${CUR}*\n`;
      const det = [c.dims, c.note].concat(T.points ? [] : c.lines.map(l => (l.lump ? `${l.label} ${fmt(l.cost)}` : `${l.label} ${lineQty(l)} × ${fmt(l.price)}`)).concat((r.extras || []).map(ex => `${ex.name} ${fmt(ex.qty)} × ${fmt(ex.price)}`))).filter(Boolean).join(' · ');
      if (det) text += `   ${det}\n`;
    });
    if (t.board.used.length) {
      text += line + `*${BD.title}:*\n`;
      t.board.used.forEach(x => { text += `- ${boardName(x.f)}: ${fmt(x.count)}${x.pts != null ? ` (${fmt(x.pts)} ن)` : ` × ${fmt(x.price)}`} = ${fmt(x.cost)} ${CUR}\n`; });
    }
    text += line;
    if (measureText(t.measure)) text += `*${T.measure.all}:* ${measureText(t.measure)}\n`;
    text += `*إجمالي الحساب الكلي:* ${fmt(t.grandTotal)} ${CUR}\n`;
  }
  if (inv.discountAmount > 0) text += `*الخصم:* ${fmt(inv.discountAmount)} ${CUR}\n`;
  if (inv.paidAmount > 0) text += `*المدفوع:* ${fmt(inv.paidAmount)} ${CUR}\n`;
  if (t.materialsDue > 0) text += `*خامات مستحقة على العميل:* ${fmt(t.materialsDue)} ${CUR}\n`;
  return text + `*الصافي المتبقي:* *${fmt(t.netRemaining)} ${CUR}*`;
}
function copyInvoiceForWhatsApp() { copyText(buildWhatsAppText(), '✔️ تم نسخ الفاتورة! يمكنك لصقها مباشرة في واتساب.'); }
// لو تليفون العميل مكتوب في الفاتورة المحادثة بتتفتح معاه على طول
function sendInvoiceWhatsApp() {
  let phone = (getCurrentInvoice().clientPhone || '').replace(/\D/g, '');
  if (/^01\d{9}$/.test(phone)) phone = '2' + phone;
  window.open(`https://wa.me/${phone}?text=` + encodeURIComponent(buildWhatsAppText()), '_blank');
}

/* ---------------- النسخ الاحتياطي (ملف على الموبايل — زي قسم الكهرباء) ---------------- */
function downloadJSON(obj, filename) {
  if (IN_APP) {
    try { window.HesabatyApp.saveFile(filename, 'application/json', JSON.stringify(obj, null, 2)); } catch (e) { showAppToast('⚠️ تعذر حفظ الملف'); return; }
    try { localStorage.setItem(BACKUP_KEY, String(Date.now())); } catch (e) {}
    renderBackupLine();
    return;
  }
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  try { localStorage.setItem(BACKUP_KEY, String(Date.now())); } catch (e) {}
  renderBackupLine();
}
// نسخة كاملة: الفواتير + نوتة العملاء + كشوفات الخامات + الإعدادات
function exportBackupJSON() {
  syncLinkedInvoices();
  downloadJSON({ app: 'arzoqi', type: 'section-backup', trade: T.id, tradeName: T.tag, version: 1, exportedAt: new Date().toISOString(), data: Object.assign({}, appData, { customers, settings, matLists }) },
    `أرزقي_${T.tag.replace(/\s+/g, '_')}_نسخة_كاملة_${todayISO()}.json`);
  showAppToast('✔️ تم تنزيل النسخة الكاملة (الفواتير + النوتة + كشوفات الخامات)');
}
function exportLedgerJSON() {
  if (!customers.length) { showAppToast('النوتة فارغة، لا يوجد ما يُنسخ'); return; }
  downloadJSON({ app: 'arzoqi', trade: T.id, type: 'hesabaty-ledger', version: 1, exportedAt: new Date().toISOString(), customers }, `نوتة_العملاء_${todayISO()}.json`);
  showAppToast(`✔️ تم تنزيل نسخة النوتة (${customers.length} عميل)`);
}
// دمج نوتة من ملف دون فقد أي سجل موجود
function mergeCustomers(incoming) {
  let added = 0, updated = 0;
  normalizeCustomers(incoming).forEach(nc => {
    const cur = customers.find(c => c.id === nc.id) || customers.find(c => c.name.trim() === nc.name.trim());
    if (!cur) { customers.push(nc); added++; return; }
    updated++;
    ['phone', 'address', 'note'].forEach(k => { if (nc[k]) cur[k] = nc[k]; });
    nc.entries.forEach(e => {
      const i = cur.entries.findIndex(x => x.id === e.id);
      if (i >= 0) cur.entries[i] = e; else cur.entries.push(e);
    });
  });
  return { added, updated };
}
function importBackupJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    let imported;
    try { imported = JSON.parse(e.target.result); } catch (err) { showAppToast('⚠️ ملف النسخة الاحتياطية غير صالح.'); return; }
    if (imported && imported.type === 'hesabaty-ledger' && Array.isArray(imported.customers)) {
      showAppConfirm(`استعادة نوتة بها ${imported.customers.length} عميل؟ سيتم دمجها مع النوتة الحالية دون حذف أي سجل.`, () => {
        const r = mergeCustomers(imported.customers);
        afterLedgerChange();
        showAppToast(`✔️ تمت استعادة النوتة: ${r.added} عميل جديد، ${r.updated} تم تحديثه`);
      });
    } else if (imported && imported.type === 'section-backup' && imported.trade !== T.id) {
      showAppToast(`⚠️ النسخة دي بتاعة قسم ${imported.tradeName || 'تاني'}، مش قسم ${T.tag}`);
    } else if (imported && imported.type === 'section-backup' && imported.data && Array.isArray(imported.data.invoices)) {
      imported = imported.data;
      const hasLedger = Array.isArray(imported.customers);
      showAppConfirm(`استعادة النسخة الكاملة؟ سيتم استبدال الفواتير الحالية (${appData.invoices.length}) بفواتير الملف (${imported.invoices.length})${hasLedger ? ' ودمج نوتة العملاء' : ''}.`, () => {
        loadFromParsed(imported);
        if (!appData.currentId || !appData.invoices.some(i => i.id === appData.currentId)) appData.currentId = appData.invoices.length ? appData.invoices[0].id : null;
        if (hasLedger) mergeCustomers(imported.customers);
        if (Array.isArray(imported.matLists)) {
          normalizeMatLists(imported.matLists).forEach(nl => {
            const i = matLists.findIndex(x => x.id === nl.id);
            if (i >= 0) matLists[i] = nl; else matLists.push(nl);
          });
          saveMatLists();
        }
        if (imported.settings && typeof imported.settings === 'object') { settings = Object.assign(settings, imported.settings); saveSettings(); applyCurrency(); applyTheme(); }
        afterLedgerChange();
        showAppToast('✔️ تم استعادة النسخة الاحتياطية بنجاح.');
      });
    } else showAppToast(`⚠️ الملف ده مش نسخة من قسم ${T.tag} بالشكل ده. لو نسخة قديمة، استعيدها من «${T.classic.title}».`);
  };
  reader.readAsText(file);
  event.target.value = '';
}

/* ---------------- القسم بشكله القديم + نقل الشغل منه ---------------- */
// أول فتحة: شغل الشكل القديم (عملاء وفواتير ودفعات وكشوفات) بيتنقل هنا مرة واحدة — نسخة، والقديم بيفضل زي ما هو.
// بعد كده لو اتسجل جديد في الشكل القديم بيظهر كارت في الرئيسية، ومش بيتنقل غير بطلب صاحب الشغل (علشان مفيش حاجة تتسجل مرتين).
let importLog = {};
function loadImportLog() {
  try { importLog = JSON.parse(localStorage.getItem(IMPORT_KEY) || '{}') || {}; } catch (e) { importLog = {}; }
  if (!importLog.ids || typeof importLog.ids !== 'object') importLog.ids = {};
}
function saveImportLog() { try { localStorage.setItem(IMPORT_KEY, JSON.stringify(importLog)); } catch (e) {} }
function oldReader() { return (window.AzOldData || {})[T.id] || null; }
// بصمة بيانات الشكل القديم: لو ما اتغيرتش مفيش داعي نقراها تاني
function oldDataSig(o) {
  let h = 5381, n = 0;
  o.keys.forEach(k => { const s = localStorage.getItem(k) || ''; n += s.length; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) | 0; });
  return n ? n + ':' + (h >>> 0) : '';
}
const loadedScripts = {};
function loadScript(src) {
  return loadedScripts[src] || (loadedScripts[src] = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.async = false; s.onload = ok;
    s.onerror = () => { delete loadedScripts[src]; no(new Error('load ' + src)); };
    document.head.appendChild(s);
  }));
}
async function readOldData(o) {
  for (const src of o.scripts) await loadScript(src);
  const of = code => CURRENCIES.find(c => c.code === code) || CURRENCIES[0];
  return o.read({ dec: code => of(code).dec, sym: code => of(code).sym });
}
// اللي لسه متنقلش قبل كده (المنقول اللي اتمسح هنا ما بيرجعش تاني)
function freshOldData(old) {
  const seen = (kind, id) => !!importLog.ids[kind + ':' + id];
  const f = { customers: [], entries: [], invoices: [], lists: [] };
  f.invoices = (old.invoices || []).filter(i => !seen('i', i.id) && !appData.invoices.some(x => x.id === i.id));
  f.lists = normalizeMatLists(old.matLists || []).filter(l => !seen('l', l.id) && !getMatList(l.id));
  normalizeCustomers(old.customers || []).forEach(c => {
    const cur = getCustomer(c.id);
    c.entries = c.entries.filter(e => !seen('e', e.id) && !(cur && cur.entries.some(x => x.id === e.id)));
    if (cur) { if (c.entries.length) f.entries.push(c); }
    else if (!seen('c', c.id) || c.entries.length || f.invoices.some(i => i.customerId === c.id)) f.customers.push(c);
  });
  f.total = f.customers.length + f.entries.length + f.invoices.length + f.lists.length;
  return f;
}
function applyOldData(old, first) {
  const keep = [STORAGE_KEY, CUSTOMERS_KEY, MATLISTS_KEY, SETTINGS_KEY].map(k => [k, localStorage.getItem(k)]);
  const f = freshOldData(old), mark = (kind, id) => { importLog.ids[kind + ':' + id] = 1; };
  f.customers.forEach(c => { customers.push(c); mark('c', c.id); c.entries.forEach(e => mark('e', e.id)); });
  f.entries.forEach(c => { const cur = getCustomer(c.id); cur.entries = cur.entries.concat(c.entries); c.entries.forEach(e => mark('e', e.id)); });
  f.invoices.forEach(i => { appData.invoices.push(i); mark('i', i.id); });
  f.lists.forEach(l => { matLists.push(l); mark('l', l.id); syncMatListToLedger(l); });
  normalizeInvoices();
  const newest = (a, b) => (b.createdAt || 0) - (a.createdAt || 0);
  appData.invoices.sort(newest); matLists.sort(newest);
  if (first) {
    const me = old.profile || {};
    ['techName', 'techPhone', 'invoiceTitle', 'logoData'].forEach(k => { if (me[k] && (!appData[k] || k === 'invoiceTitle')) appData[k] = String(me[k]); });
    if (me.logoData) appData.showLogo = me.showLogo !== false;
    if (!settings.currency && CURRENCIES.some(c => c.code === me.currency)) settings.currency = me.currency;
    if (!settings.theme && (me.theme === 'dark' || me.theme === 'light')) settings.theme = me.theme;
    saveSettings();
  }
  if (!appData.invoices.some(i => i.id === appData.currentId)) appData.currentId = appData.invoices.length ? appData.invoices[0].id : null;
  applyCurrency(); applyTheme();
  const kept = () => { saveCustomers(); saveMatLists(); saveToStorage(); return localStorage.getItem(STORAGE_KEY) === JSON.stringify(appData) && localStorage.getItem(CUSTOMERS_KEY) === JSON.stringify({ version: 1, customers }); };
  if (!kept() && !(first && appData.logoData && (appData.logoData = '', appData.showLogo = false, kept()))) {
    // مساحة التخزين مش مكفية: نرجّع كل حاجة زي ما كانت، والشغل القديم سليم في مكانه
    keep.forEach(([k, v]) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} });
    throw Object.assign(new Error('storage-full'), { full: true });
  }
  return f;
}
const COUNT_WORDS = { inv: ['فاتورة واحدة', 'فاتورتين', 'فواتير', 'فاتورة'], cust: ['عميل واحد', 'عميلين', 'عملاء', 'عميل'], list: ['كشف خامات', 'كشفين خامات', 'كشوف خامات', 'كشف خامات'], pay: ['دفعة لعميل', 'دفعات لعميلين', 'عملاء ليهم دفعات', 'عميل ليهم دفعات'] };
function oldCounts(f) {
  return [[f.invoices, 'inv'], [f.customers, 'cust'], [f.lists, 'list'], [f.entries, 'pay']].map(([n, k]) => { n = Array.isArray(n) ? n.length : n || 0; return n ? countWord(n, COUNT_WORDS[k]) : ''; }).filter(Boolean).join(' · ');
}
// الأسعار اللي كانت مكتوبة في قوايم الشكل القديم بتبقى أول أسعار هنا (مصنعية) — مرة واحدة، والخانة اللي اتكتب فيها سعر هنا ما بتتغيرش
function takeOldPrices(o) {
  if (importLog.prices || !o.prices) return;
  let p = {};
  try { p = o.prices() || {}; } catch (e) { console.warn('old-prices', e); }
  const key = priceSetKey('work'), cur = (settings.prices || {})[key] || {}, add = {};
  allPriceKeys().forEach(k => { if (Number(p[k]) > 0 && !(Number(cur[k]) > 0)) add[k] = Number(p[k]); });
  if (!Object.keys(add).length) return;
  settings.prices = Object.assign({}, settings.prices, { [key]: Object.assign({}, cur, add) });
  saveSettings();
  importLog.prices = 1;
  saveImportLog();
  if (draftInvoice) { draftInvoice = null; renderAll(); }
}
async function checkOldData() {
  const o = oldReader();
  loadImportLog();
  if (!o) return;
  takeOldPrices(o);
  const sig = oldDataSig(o);
  if (!sig || importLog.sig === sig) { renderOldCard(); return; }
  try {
    const old = await readOldData(o);
    if (old) {
      const first = !importLog.at, f = first ? applyOldData(old, true) : freshOldData(old), text = oldCounts(f);
      const left = old.skipped || {};
      importLog.card = f.total ? { kind: first ? 'done' : 'new', text, quotes: first ? left.quotes || 0 : 0, bad: left.bad || 0 } : null;
      if (first && f.total) { importLog.at = Date.now(); renderAll(); if (currentView === 'home') renderHome(); }
    }
    importLog.sig = sig;
    saveImportLog();
  } catch (e) {   // هيتجرب تاني في الفتحة الجاية، والشكل القديم شغال عادي
    console.warn('old-data', e);
    if (e.full) { importLog = { ids: {}, prices: importLog.prices, card: { kind: 'full' } }; reloadSection(); }
  }
  renderOldCard();
}
// بعد نقل ما كملش: نرجع نقرا بيانات القسم من التخزين زي ما كانت
function reloadSection() {
  customers = []; matLists = []; appData = Object.assign({}, appData, { invoices: [], currentId: null });
  loadCustomers(); loadMatLists();
  try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) loadFromParsed(JSON.parse(raw)); } catch (e) {}
  renderAll();
}
async function importOldDataManual() {
  const o = oldReader();
  loadImportLog();
  let f = null;
  try { const old = o && await readOldData(o); if (old) f = applyOldData(old, !importLog.at); }
  catch (e) {
    console.warn('old-data', e);
    if (e.full) { loadImportLog(); reloadSection(); }
    showAppToast(e.full ? '⚠️ مساحة التخزين مش مكفية لنقل الشغل القديم' : '⚠️ معرفناش نقرا الشكل القديم — افتحه من «المزيد»');
    return;
  }
  importLog.card = null;
  if (f && f.total) { importLog.at = Date.now(); importLog.sig = oldDataSig(o); saveImportLog(); renderAll(); if (currentView === 'home') renderHome(); renderOldCard(); showAppToast('✔️ اتنقل هنا: ' + oldCounts(f)); return; }
  saveImportLog(); renderOldCard();
  showAppToast('مفيش جديد في الشكل القديم — كله منقول هنا ✓');
}
function closeOldCard() { importLog.card = null; saveImportLog(); renderOldCard(); }
function renderOldCard() {
  const box = document.getElementById('oldDataCard'), c = importLog.card;
  if (!box) return;
  box.classList.toggle('hidden', !c);
  if (!c) { box.innerHTML = ''; return; }
  const where = `«المزيد» ← «${esc(T.classic.title)}»`;
  const bad = c.bad ? ` ${countWord(c.bad, COUNT_WORDS.inv)} بياناتها ناقصة فضلت في ${where}.` : '';
  box.innerHTML = c.kind === 'full'
    ? `<div class="od-t"><span class="od-ic new">${icon('save')}</span><b>شغلك القديم لسه في مكانه</b></div>
       <p>مساحة التخزين على الجهاز مش مكفية علشان نعمل منه نسخة هنا. تلاقيه كله في ${where}.</p>
       <div class="od-b"><button type="button" class="btn btn-soft btn-sm" onclick="openClassicSection()">افتحه</button></div>`
    : c.kind === 'done'
    ? `<div class="od-t"><span class="od-ic">${icon('check')}</span><b>شغلك القديم اتنقل هنا</b></div>
       <p>${esc(c.text)} — بنفس الإجماليات والدفعات.${c.quotes ? ` عروض الأسعار (${c.quotes}) فضلت في ${where}.` : ` والشكل القديم لسه موجود في ${where}.`}${bad}</p>
       <div class="od-b"><button type="button" class="btn btn-soft btn-sm" onclick="closeOldCard()">تمام</button></div>`
    : `<div class="od-t"><span class="od-ic new">${icon('refresh')}</span><b>فيه جديد في الشكل القديم</b></div>
       <p>${esc(c.text)} اتسجلوا في الشكل القديم ولسه مش هنا. تنقلهم؟${bad}</p>
       <div class="od-b"><button type="button" class="btn btn-primary btn-sm" onclick="importOldDataManual()">انقلهم هنا</button><button type="button" class="btn btn-ghost btn-sm" onclick="closeOldCard()">مش دلوقتي</button></div>`;
}
function openClassicSection() { location.href = './index.html'; }

/* ---------------- الإصدار والتشغيل بدون نت ---------------- */
function appVersion() { if (IN_APP) { try { return String(window.HesabatyApp.versionName()) || SECTION_VERSION; } catch (e) {} } return SECTION_VERSION; }
function initServiceWorker() {
  if (IN_APP) { console.info('HESABATY_READY ' + SECTION_VERSION + ' app=' + appVersion()); return; }
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => { navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' }).catch(() => {}); });
}

/* =========================================================
   شكل الصفحة: نفس شاشات قسم الكهرباء، والمسميات من ملف القسم
   ========================================================= */
const stepperHTML = (id, fn, step = 1) => `<div class="stepper"><button type="button" data-step="${step}" aria-label="زيادة">+</button><input type="number" inputmode="decimal" id="${id}" min="0" step="any" placeholder="0" oninput="${fn}"><button type="button" data-step="-${step}" aria-label="نقصان">−</button></div>`;
// كارت بيانات إضافية للعميل (زي بيانات العربية في الميكانيكا)
function infoCardHTML() {
  if (!T.info) return '';
  return `
      <div class="card">
        <div class="card-title"><div class="t-ic"><i data-icon="${T.info.icon || 'file'}"></i></div><h2>${esc(T.info.title)}</h2></div>
        <div class="row-2">${T.info.fields.map(f => `
          <div class="field${f.wide ? ' wide' : ''}"><label for="info_${f.k}">${esc(f.label)}</label><input type="text"${f.mode ? ` inputmode="${f.mode}"` : ''} id="info_${f.k}" placeholder="${esc(f.ph || '')}" oninput="saveInvoiceMeta()"></div>`).join('')}
        </div>
      </div>`;
}
// كارت الأسعار: مفتاح نظام التسعير + سعر كل حاجة + ملحوظة طريقة الحساب
function pricingCardHTML() {
  return `
      <div class="card" id="pointsPricingCard">
        <div class="card-title"><div class="t-ic orange"><i data-icon="${PR.icon || T.mode.icon}"></i></div><h2>${esc(PR.title)}</h2>${SEG ? '<span class="tag" id="activeSystemBadge"></span>' : ''}</div>
        ${SEG ? `<div class="segmented" role="tablist">${SEG.opts.map(o => `<button type="button" id="seg_${o.v}" onclick="setPriceSeg('${o.v}')">${esc(o.label)}</button>`).join('')}</div>` : ''}
        <div class="row-2">${PR.fields.map((f, i) => `
          <div class="field${f.wide || (i === PR.fields.length - 1 && PR.fields.filter(x => !x.wide).length % 2) ? ' wide' : ''}" id="pr_${f.k}_box"><label for="pr_${f.k}">${esc(f.label)}</label><input type="number" inputmode="decimal" id="pr_${f.k}" min="0" step="any" placeholder="${esc(f.ph || '0')}" oninput="saveInvoiceMeta()"></div>`).join('')}
        </div>
        <div class="note" id="systemRuleNotice"></div>
      </div>`;
}
// الكارت الثابت فوق القايمة (اللوحة والصواعد في الكهرباء): عدد كل بند، وتحته النقاط أو السعر للواحد
function boardCardHTML() {
  if (!BD) return '';
  return `
      <div class="card">
        <div class="card-title"><div class="t-ic orange"><i data-icon="${BD.icon}"></i></div><h2>${esc(BD.title)}</h2><span class="tag" id="mainPanelBadge">0</span></div>
        <div class="row-2">${BD.fields.map(f => `
          <div class="field">
            <label for="bd_${f.k}">${esc(f.label)}</label>
            ${stepperHTML('bd_' + f.k, 'saveBoardData()', f.step || 1)}
            <div class="hint" id="bd_${f.k}_hint"></div>
          </div>`).join('')}${BD.fields.map(f => `
          <div class="field">
            <label for="bp_${f.k}">${esc(f.ask)}</label>
            <input type="number" inputmode="decimal" id="bp_${f.k}" min="0" step="any" placeholder="${f.pts || 0}" oninput="saveBoardData()">
          </div>`).join('')}
        </div>
        <div class="note orange" id="mainPanelLiveSummary"></div>
      </div>`;
}
// نافذة إضافة / تعديل مكان (الغرفة في الكهرباء)
function roomSheetHTML() {
  return `<!-- نافذة إضافة / تعديل ${esc(PL.one)} -->
<div class="backdrop" id="roomBackdrop" onclick="closeOverlay()"></div>
<div class="sheet" id="roomSheet" role="dialog" aria-modal="true" aria-labelledby="roomFormTitle">
  <div class="grab"></div>
  <div class="sheet-head">
    <h3 id="roomFormTitle">إضافة ${esc(PL.one)}</h3>
    <button type="button" class="close-x" onclick="closeOverlay()" aria-label="إغلاق"><i data-icon="x"></i></button>
  </div>
  <div class="chips" id="roomChips"></div>
  <div class="field"><label for="roomName">اسم ${esc(PL.the)}</label><input type="text" id="roomName" placeholder="اكتب اسم ${esc(PL.the)} أو اختار من الأعلى"></div>
  <div class="row-2" id="roomFields">${FIELDS.map(fieldHTML).join('')}</div>
  <div class="field"><label for="roomNote">${esc(PL.noteLabel || 'ملاحظة')} <span class="hint">(اختياري)</span></label><input type="text" id="roomNote" placeholder="${esc(PL.notePh || 'تظهر تحت الاسم في الفاتورة')}"></div>

  <div class="section-head" style="margin:2px 0 8px">
    <h3 style="font-size:.9rem">${esc(PL.extras || 'بنود إضافية بسعر مستقل')} <span class="hint">(اختياري)</span></h3>
    <button type="button" class="btn btn-soft btn-sm" onclick="addExtraItemRow()"><i data-icon="plus"></i> بند</button>
  </div>
  <div id="extraItemsContainer"></div>

  <div class="live-total"><span id="roomLivePts"></span><strong id="roomLiveTotal">0 <span class="cur">ج.م</span></strong></div>
  <div class="hint warn hidden" id="roomMissing" style="margin:-6px 2px 12px"></div>
  <div class="btn-row">
    <button type="button" id="saveRoomBtn" class="btn btn-primary" onclick="saveRoom()">حفظ ${esc(PL.the)}</button>
    <button type="button" id="cancelEditBtn" class="btn btn-ghost" onclick="closeOverlay()">إلغاء</button>
  </div>
</div>`;
}
// المزيد: أدوات القسم التانية + الإصدار
function moreToolsHTML() {
  return `
      <h3 class="more-h">أدوات ${esc(T.tag)} التانية</h3>
      <div class="card">
        <button type="button" class="more-row" id="openClassic" onclick="openClassicSection()"><span class="mr-ic orange"><i data-icon="calc"></i></span><span class="mr-t">${esc(T.classic.title)}<small>${esc(T.classic.sub)}</small></span><i data-icon="arrow"></i></button>
        <button type="button" class="more-row" id="importOld" onclick="importOldDataManual()"><span class="mr-ic"><i data-icon="refresh"></i></span><span class="mr-t">هات الجديد من القسم القديم<small>العملاء والفواتير وكشوف الخامات — بتتنسخ هنا، والقديم بيفضل زي ما هو</small></span></button>
      </div>

      <h3 class="more-h">التطبيق وبياناتك</h3>
      <div class="card">
        <div class="card-title"><div class="t-ic orange"><i data-icon="refresh"></i></div><h2>إصدار التطبيق</h2></div>
        <div class="ver-box" style="margin-bottom:10px">
          <span class="dot"></span>
          <div style="flex:1">
            <div class="s">الإصدار المستخدم حالياً</div>
            <div class="v" id="verCurrent">—</div>
          </div>
        </div>
        <div class="hint" style="margin:0">${IN_APP ? 'التحديثات بتنزل من Google Play، وبياناتك بتفضل محفوظة زي ما هي.' : 'القسم شغال من غير نت، وبيتحدّث لوحده لما يكون فيه نت — وبياناتك بتفضل محفوظة زي ما هي.'}</div>
      </div>
`;
}

function pageHTML() {
  return `
<div id="editorApp">
  <header class="app-header tab-only" id="tabHeader" style="--az-sec-tag:'${T.tag}'">
    <img class="brand-ic" src="./icons/icon-192.png" alt="">
    <div class="titles">
      <div class="sub" id="greetLine">أهلاً بيك</div>
      <h1 id="tabTitle">أرزقي | Arzoqi</h1>
    </div>
    <button type="button" class="icon-btn" id="themeBtn" onclick="toggleTheme()" aria-label="تبديل الوضع الليلي والفاتح"><i data-icon="moon"></i></button>
  </header>

  <div class="ed-head editor-only" id="editorHeader">
    <header class="app-header">
      <button type="button" class="icon-btn" onclick="exitEditor()" aria-label="رجوع"><i data-icon="back"></i></button>
      <div class="titles">
        <h1 id="headerTitle">بيانات الفاتورة</h1>
        <div class="sub" id="headerSub">—</div>
      </div>
      <button type="button" class="icon-btn accent" onclick="openActions()" aria-label="الفاتورة والمشاركة"><i data-icon="share"></i></button>
    </header>
    <nav class="steps" aria-label="خطوات الفاتورة">
      <button type="button" class="step" id="stepBtn-pricing" onclick="switchView('pricing')"><i class="bar"></i><span>1. العميل</span></button>
      <button type="button" class="step" id="stepBtn-rooms" onclick="switchView('rooms')"><i class="bar"></i><span>2. <span id="navRoomsLabel">${esc(PL.many)}</span><span class="step-badge hidden" id="drawerRoomCount">0</span></span></button>
      <button type="button" class="step" id="stepBtn-summary" onclick="switchView('summary')"><i class="bar"></i><span>3. الحساب</span></button>
    </nav>
  </div>

  <main class="container">

    <section class="view active" id="view-home">
      <section class="home-sum">
        <div class="hs-label">المتبقي لك عند العملاء</div>
        <div class="hs-value"><span id="homeDue">0</span> <small class="cur">ج.م</small></div>
        <div class="hs-stats">
          <button type="button" onclick="switchView('docs')"><span>فواتير الشهر</span><strong id="homeMonth">0</strong></button>
          <button type="button" onclick="switchView('ledger')"><span>العملاء</span><strong id="homeCust">0</strong></button>
          <button type="button" class="mat" onclick="openDocs('mat')"><span>خامات متبقية</span><strong id="homeMat">0</strong></button>
        </div>
      </section>

      <div id="oldDataCard" class="old-card hidden"></div>

      <h2 class="home-h">ابدأ بسرعة</h2>
      <div class="quick">
        <button type="button" class="q-tile dark" id="qPoints" onclick="quickNewInvoice('points')"><span class="q-ic orange"><i data-icon="${T.mode.icon}"></i></span><b>${esc(T.mode.tile)}</b><small>${esc(T.mode.tileSub)}</small></button>
        <button type="button" class="q-tile" id="qItems" onclick="quickNewInvoice('items')"><span class="q-ic"><i data-icon="list"></i></span><b>فاتورة بنود</b><small>كل شغلانة بسعرها</small></button>
        <button type="button" class="q-tile" id="qMat" onclick="createMatList(null)"><span class="q-ic orange-soft"><i data-icon="box"></i></span><b>كشف خامات</b><small>للطباعة أو على حسابك</small></button>
        <button type="button" class="q-tile" id="qPay" onclick="quickPayment()"><span class="q-ic green"><i data-icon="cash"></i></span><b>تسجيل دفعة</b><small>من عميل في النوتة</small></button>
      </div>

      <div class="home-row">
        <h2 class="home-h" style="margin:0">آخر الفواتير</h2>
        <button type="button" class="link-btn" onclick="switchView('docs')">عرض الكل</button>
      </div>
      <div id="homeRecent"></div>
    </section>

    <section class="view" id="view-pricing">
      <div class="card">
        <div class="card-title"><div class="t-ic orange"><i data-icon="layers"></i></div><h2>طريقة الحساب في الفاتورة دي</h2></div>
        <div class="segmented" style="margin-bottom:8px">
          <button type="button" id="modePoints" class="on" onclick="setBillingMode('points')">${esc(T.mode.seg)}</button>
          <button type="button" id="modeItems" onclick="setBillingMode('items')">بنود منفصلة</button>
        </div>
        <div class="hint" id="modeHint" style="margin:0"></div>
      </div>

      <div class="card">
        <div class="card-title"><div class="t-ic"><i data-icon="user"></i></div><h2>بيانات العميل</h2></div>
        <div class="field"><label for="clientName">اسم العميل</label><input type="text" id="clientName" autocomplete="off" placeholder="اكتب الاسم وسيقترح التطبيق من النوتة" oninput="saveInvoiceMeta(); renderClientSuggestions()" onfocus="renderClientSuggestions()" onblur="setTimeout(hideClientSuggestions, 250)">
          <div class="suggest hidden" id="clientSuggest"></div>
        </div>
        <div class="row-2 stack-sm">
          <div class="field"><label for="clientPhone">رقم هاتف العميل</label><input type="text" inputmode="tel" dir="ltr" style="text-align:right" id="clientPhone" placeholder="01xxxxxxxxx" oninput="saveInvoiceMeta()"></div>
          <div class="field"><label for="invoiceDate">التاريخ</label><input type="text" id="invoiceDate" placeholder="2026/11/4" oninput="saveInvoiceMeta()"></div>
        </div>
        <div class="field" style="margin-bottom:0"><label for="clientAddress">عنوان العميل</label><input type="text" id="clientAddress" placeholder="مثال: المعادي - شارع 9 - عمارة 12 - الدور 3" oninput="saveInvoiceMeta()"></div>
        <div id="clientLinkBox"></div>
      </div>

${infoCardHTML()}
${pricingCardHTML()}
    </section>

    <section class="view" id="view-rooms">
      <div id="itemsModeBox" class="hidden">
        <div class="note orange" style="margin-bottom:12px"><strong>بنود منفصلة:</strong> كل شغلانة ببندها وسعرها، مثلاً «${esc(T.items.ex)}» أو «${esc(T.items.ex2)}».</div>
        <div class="section-head">
          <h3>بنود الفاتورة<span class="count" id="itemsCountBadge">0</span></h3>
          <button type="button" class="btn btn-soft btn-sm" onclick="openItemSheet(null)"><i data-icon="plus"></i> إضافة بند</button>
        </div>
        <div id="itemsListContainer"></div>
      </div>
      <div id="pointsModeBox">
${boardCardHTML()}
      <div class="section-head">
        <h3>${esc(PL.head)}<span class="count" id="roomsCountBadge">0</span></h3>
        <button type="button" class="btn btn-soft btn-sm" onclick="openRoomSheet()"><i data-icon="plus"></i> إضافة ${esc(PL.one)}</button>
      </div>
      <div id="roomsListContainer"></div>
      </div>
    </section>

    <section class="view" id="view-summary">
      <div class="card">
        <div class="card-title"><div class="t-ic"><i data-icon="wallet"></i></div><h2>الدفعات والخصم</h2></div>
        <div class="row-2">
          <div class="field" style="margin-bottom:0"><label for="paidAmount">المدفوع تحت الحساب</label><input type="number" inputmode="decimal" id="paidAmount" min="0" step="any" placeholder="0" oninput="saveInvoiceMeta()"></div>
          <div class="field" style="margin-bottom:0"><label for="discountAmount">خصم خاص للعميل</label><input type="number" inputmode="decimal" id="discountAmount" min="0" step="any" placeholder="0" oninput="saveInvoiceMeta()"></div>
        </div>
        <div id="paidLinkBox"></div>
      </div>

      <div class="card">
        <div class="card-title"><div class="t-ic orange"><i data-icon="calc"></i></div><h2 id="summaryTitle">كشف الحساب النهائي</h2></div>
        <div id="finalSummaryBox"></div>
      </div>

      <div class="stack">
        <button type="button" class="btn btn-accent" onclick="openSinglePagePreview(false)"><i data-icon="eye"></i> معاينة الفاتورة وطباعتها PDF</button>
        <div class="btn-row">
          <button type="button" class="btn btn-wa" onclick="sendInvoiceWhatsApp()"><i data-icon="send"></i> إرسال واتساب</button>
          <button type="button" class="btn btn-ghost" onclick="copyInvoiceForWhatsApp()"><i data-icon="copy"></i> نسخ النص</button>
        </div>
      </div>
    </section>

    <section class="view" id="view-docs">
      <div class="segmented docs-seg" role="tablist">
        <button type="button" role="tab" id="docsTabInv" class="on" onclick="setDocsTab('inv')">الفواتير <span class="seg-count" id="docsInvCount">0</span></button>
        <button type="button" role="tab" id="docsTabMat" onclick="setDocsTab('mat')">كشوفات الخامات <span class="seg-count" id="docsMatCount">0</span></button>
      </div>
      <div id="docsInv">
        <div class="field" style="margin-bottom:10px"><input type="search" id="invoiceSearch" placeholder="ابحث باسم العميل أو رقمه أو عنوانه..." oninput="renderInvoiceList()"></div>
        <div class="filter-chips" id="invFilter">
          <button type="button" class="chip on" data-f="all">الكل</button>
          <button type="button" class="chip" data-f="points">${esc(T.mode.badge)}</button>
          <button type="button" class="chip" data-f="items">بنود</button>
          <button type="button" class="chip" data-f="due">عليها متبقي</button>
        </div>
        <div id="invoiceList"></div>
        <button type="button" class="btn btn-accent" style="margin-top:4px" onclick="startNewInvoice()"><i data-icon="plus"></i> فاتورة جديدة</button>
      </div>
      <div id="docsMat" class="hidden">

      <section class="hero">
        <div class="hero-label">خامات على حسابك عند العملاء</div>
        <div class="hero-value"><span id="matHeroTotal">0</span><small><span class="cur">ج.م</span></small></div>
        <div class="hero-stats">
          <div class="hero-stat"><span>عدد الكشوفات</span><strong id="matHeroCount">0</strong></div>
          <div class="hero-stat"><span>أنا هجيبها</span><strong id="matHeroMine">0</strong></div>
          <div class="hero-stat"><span>الزبون هيشتريها</span><strong id="matHeroCust">0</strong></div>
        </div>
      </section>
      <button type="button" class="btn btn-accent" id="btnNewMatList" style="margin-bottom:12px" onclick="createMatList(null)"><i data-icon="plus"></i> كشف خامات جديد</button>
      <div class="field"><input type="search" id="matSearch" placeholder="ابحث باسم العميل..." oninput="renderMatLists()"></div>
      <div id="matListBox"></div>
      </div>
    </section>

    <section class="view" id="view-ledger">
      <section class="hero">
        <div class="hero-label">إجمالي المتبقي لك عند العملاء</div>
        <div class="hero-value"><span id="ledgerTotalDue">0</span><small><span class="cur">ج.م</span></small></div>
        <div class="hero-stats">
          <div class="hero-stat"><span>عدد العملاء</span><strong id="ledgerCount">0</strong></div>
          <div class="hero-stat"><span>إجمالي ما وصلك</span><strong id="ledgerReceived">0 <span class="cur">ج.م</span></strong></div>
          <div class="hero-stat"><span>خامات متبقية</span><strong id="ledgerMaterials">0 <span class="cur">ج.م</span></strong></div>
        </div>
      </section>
      <div class="btn-row" style="margin-bottom:12px">
        <button type="button" class="btn btn-accent" onclick="openCustomerEdit(null)"><i data-icon="plus"></i> عميل جديد</button>
        <button type="button" class="btn btn-ghost" onclick="exportLedgerJSON()"><i data-icon="download"></i> نسخة للنوتة</button>
      </div>
      <div class="field"><input type="search" id="customerSearch" placeholder="ابحث باسم العميل أو رقمه..." oninput="renderLedger()"></div>
      <div id="customerList"></div>
      <button type="button" class="btn btn-ghost" style="margin-top:4px" onclick="document.getElementById('importFile').click()"><i data-icon="upload"></i> استعادة نسخة احتياطية</button>
      <div class="backup-line" id="backupLine"></div>
    </section>

    <section class="view" id="view-more">
      <h3 class="more-h">بياناتك على الفاتورة</h3>
      <div class="card">
        <div class="card-title"><div class="t-ic"><i data-icon="briefcase"></i></div><h2>بياناتك على الفاتورة</h2></div>
        <div class="field"><label for="invoiceTitle">عنوان الفاتورة</label><input type="text" id="invoiceTitle" placeholder="${esc(T.docTitle)}" oninput="saveBusinessMeta()"></div>
        <div class="row-2 stack-sm">
          <div class="field"><label for="techName">اسمك / لقبك المهني</label><input type="text" id="techName" placeholder="مثال: م/ محمد علي" oninput="saveBusinessMeta()"></div>
          <div class="field"><label for="techPhone">رقم الهاتف</label><input type="text" inputmode="tel" id="techPhone" placeholder="010xxxxxxxx" oninput="saveBusinessMeta()"></div>
        </div>
        <div class="hint" style="margin:-4px 0 12px">الخانة اللي تسيبها فاضية بتتاخد من «بيانات الصنايعي» في إعدادات التطبيق.</div>
        <div class="logo-box">
          <img id="logoThumbImg" class="hidden" src="" alt="اللوجو">
          <div class="ph" id="logoPlaceholder"><i data-icon="image"></i></div>
          <div style="flex:1; min-width:0">
            <div style="font-weight:800; font-size:.9rem">لوجو الفاتورة</div>
            <div class="hint" id="logoStatus" style="margin:0">لم يتم اختيار لوجو</div>
          </div>
          <button type="button" class="btn btn-soft btn-sm" onclick="document.getElementById('logoInputFile').click()">اختيار</button>
          <button type="button" class="btn btn-danger btn-icon hidden" id="removeLogoBtn" onclick="removeLogo()" aria-label="حذف اللوجو"><i data-icon="trash"></i></button>
          <input type="file" id="logoInputFile" accept="image/*" class="hidden" onchange="uploadLogoFile(event)">
        </div>
        <label class="switch"><span>إظهار اللوجو أعلى الفاتورة</span><input type="checkbox" id="showLogoCheck" onchange="setLogoShown(this.checked)"></label>
      </div>

      <h3 class="more-h">الإعدادات</h3>
      <div class="card">
        <div class="field">
          <label for="currencySelect">عملة بلدك</label>
          <select id="currencySelect" onchange="setCurrency(this.value)"></select>
          <div class="hint">تتحدد مرة واحدة وتتطبق على كل الأسعار. (بتغيّر رمز العملة بس، مش بتحوّل المبالغ)</div>
        </div>
        <div class="card-title" style="margin:14px 0 10px"><div class="t-ic"><i data-icon="moon"></i></div><h2>المظهر</h2><span class="tag" id="themeTag">تلقائي</span></div>
        <div class="segmented" style="grid-template-columns:repeat(3,1fr);margin-bottom:8px" role="radiogroup" aria-label="المظهر">
          <button type="button" id="themeAuto" role="radio" onclick="setTheme('auto')">تلقائي</button>
          <button type="button" id="themeLight" role="radio" onclick="setTheme('light')">فاتح</button>
          <button type="button" id="themeDark" role="radio" onclick="setTheme('dark')">ليلي</button>
        </div>
        <div class="hint" style="margin:0">«تلقائي» يمشي مع إعداد الموبايل. تقدر كمان تبدّل بسرعة من زرار القمر/الشمس فوق.</div>
      </div>

${moreToolsHTML()}
      <div class="card">
        <div class="card-title"><div class="t-ic"><i data-icon="save"></i></div><h2>النسخ الاحتياطي</h2></div>
        <p class="hint" style="margin:-6px 0 12px">النسخة الكاملة تحفظ كل الفواتير ونوتة العملاء وكشوفات الخامات في ملف واحد، وتسترجعها في أي وقت أو على هاتف آخر.</p>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" onclick="exportBackupJSON()"><i data-icon="download"></i> نسخة كاملة</button>
          <button type="button" class="btn btn-ghost" onclick="document.getElementById('importFile').click()"><i data-icon="upload"></i> استعادة</button>
        </div>
        <input type="file" id="importFile" accept=".json,application/json" class="hidden" onchange="importBackupJSON(event)">
      </div>

      <div class="dev-card">
        <img class="dev-avatar" src="../../Shared-Assets/images/developer.jpg" alt="أحمد حسن عبدالله" width="96" height="96">
        <div class="dev-name">أحمد حسن عبدالله</div>
        <div class="dev-role">مطوّر ومصمّم التطبيق</div>
        <div class="dev-links">
          <a class="btn btn-wa" href="https://wa.me/201015421255" target="_blank" rel="noopener"><i data-icon="chat"></i> واتساب</a>
          <a class="btn btn-fb" href="https://www.facebook.com/share/1CTcsmiTif/" target="_blank" rel="noopener"><i data-icon="facebook"></i> فيسبوك</a>
        </div>
        <div class="dev-phone">+20 101 542 1255</div>
      </div>

      <div class="copyright">
        <b>أرزقي | Arzoqi</b> — ${esc(T.copyright)} · الإصدار <span id="aboutVersion"></span><br>
        © <span id="copyYear">2026</span> <b>أحمد حسن عبدالله</b>. جميع الحقوق محفوظة.<br>
        التصميم والفكرة والكود البرمجي ملكية فكرية خاصة بالمطور، ويُمنع نسخها أو تعديلها أو إعادة نشرها دون إذن كتابي.<br>
        <a href="./privacy.html" style="color:var(--primary)">سياسة الخصوصية</a>
      </div>
    </section>
  </main>

  <button type="button" class="fab hidden" id="addRoomFab" onclick="fabAdd()"><i data-icon="plus"></i> <span id="fabText">${esc(PL.one)}</span></button>

  <nav class="bottom-nav tab-only" aria-label="أقسام التطبيق">
    <button type="button" class="nav-item active" id="navBtn-home" onclick="switchView('home')"><span class="pill"><i data-icon="home"></i></span>الرئيسية</button>
    <button type="button" class="nav-item" id="navBtn-docs" onclick="switchView('docs')"><span class="pill"><i data-icon="file"></i></span>الفواتير</button>
    <div class="nav-center"><button type="button" class="nav-plus" id="navPlus" onclick="openCreate()" aria-label="إنشاء جديد"><i data-icon="plus"></i></button></div>
    <button type="button" class="nav-item" id="navBtn-ledger" onclick="switchView('ledger')"><span class="pill"><i data-icon="users"></i></span>العملاء</button>
    <button type="button" class="nav-item" id="navBtn-more" onclick="switchView('more')"><span class="pill"><i data-icon="grid"></i></span>المزيد</button>
  </nav>

  <div class="editor-bar editor-only" id="editorBar">
    <div class="eb-info"><span id="ebLabel">الصافي المطلوب</span><strong id="ebValue">0</strong><small id="ebSub"></small></div>
    <button type="button" class="btn btn-primary eb-next" id="ebNext" onclick="editorNext()"><span id="ebNextText">التالي</span> <i data-icon="arrow"></i></button>
  </div>
</div>

${roomSheetHTML()}

<div class="backdrop" id="createBackdrop" onclick="closeOverlay()"></div>
<div class="sheet" id="createSheet" role="dialog" aria-modal="true" aria-labelledby="createTitle">
  <div class="grab"></div>
  <div class="sheet-head"><h3 id="createTitle">عايز تعمل إيه؟</h3><button type="button" class="close-x" onclick="closeOverlay()" aria-label="إغلاق"><i data-icon="x"></i></button></div>
  <div class="create-list">
    <button type="button" class="create-opt dark" id="cPoints" onclick="createAction('points')"><span class="q-ic orange"><i data-icon="${T.mode.icon}"></i></span><span><b>${esc(T.mode.tile)}</b><small>${esc(T.mode.tileSub)} (الحساب المعتاد)</small></span></button>
    <button type="button" class="create-opt" id="cItems" onclick="createAction('items')"><span class="q-ic"><i data-icon="list"></i></span><span><b>فاتورة بنود منفصلة</b><small>كل شغلانة بسعرها، مثلاً ${esc(T.items.ex)}</small></span></button>
    <button type="button" class="create-opt" id="cMat" onclick="createAction('mat')"><span class="q-ic orange-soft"><i data-icon="box"></i></span><span><b>كشف خامات</b><small>الخامات المطلوبة للطباعة أو على حسابك</small></span></button>
    <div class="create-row">
      <button type="button" class="create-opt" id="cPay" onclick="createAction('pay')"><span class="q-ic green"><i data-icon="cash"></i></span><span><b>تسجيل دفعة</b></span></button>
      <button type="button" class="create-opt" id="cCust" onclick="createAction('cust')"><span class="q-ic"><i data-icon="user"></i></span><span><b>عميل جديد</b></span></button>
    </div>
  </div>
</div>

<div class="backdrop" id="modeBackdrop" onclick="closeOverlay()"></div>
<div class="sheet" id="modeSheet" role="dialog" aria-modal="true">
  <div class="grab"></div>
  <div class="sheet-head"><h3>فاتورة جديدة: هتحاسب بنظام إيه؟</h3><button type="button" class="close-x" onclick="closeOverlay()" aria-label="إغلاق"><i data-icon="x"></i></button></div>
  <div class="mode-opts">
    <button type="button" class="mode-opt" id="pickModePoints" onclick="chooseNewInvoiceMode('points')">
      <span class="m-ic"><i data-icon="${T.mode.icon}"></i></span>
      <span style="flex:1;min-width:0"><b>${esc(T.mode.name)}</b><small>${esc(T.mode.optSub)}</small></span>
    </button>
    <button type="button" class="mode-opt" id="pickModeItems" onclick="chooseNewInvoiceMode('items')">
      <span class="m-ic orange"><i data-icon="list"></i></span>
      <span style="flex:1;min-width:0"><b>بنود منفصلة</b><small>كل شغلانة ببندها وسعرها، مثلاً «${esc(T.items.ex)}» فقط، وتقدر تضيف أكتر من بند في نفس الفاتورة</small></span>
    </button>
  </div>
  <p class="hint" style="text-align:center;margin-top:8px">تقدر تغيّر النظام بعدين من صفحة «البيانات»</p>
</div>

<div class="backdrop" id="itemBackdrop" onclick="closeOverlay()"></div>
<div class="sheet" id="itemSheet" role="dialog" aria-modal="true">
  <div class="grab"></div>
  <div class="sheet-head"><h3 id="itemFormTitle">إضافة بند</h3><button type="button" class="close-x" onclick="closeOverlay()" aria-label="إغلاق"><i data-icon="x"></i></button></div>
  <div class="chips" id="itemChips"></div>
  <div class="field"><label for="itemName">اسم البند / الشغلانة</label><input type="text" id="itemName" placeholder="مثال: ${esc(T.items.ex)}"></div>
  <div class="row-2">
    <div class="field">
      <label for="itemQty">الكمية</label>
      <div class="stepper"><button type="button" data-step="1">+</button><input type="number" inputmode="decimal" id="itemQty" min="0" step="any" placeholder="1"><button type="button" data-step="-1">−</button></div>
    </div>
    <div class="field"><label for="itemPrice" id="itemPriceLabel">سعر الوحدة (<span class="cur">ج.م</span>)</label><input type="number" inputmode="decimal" id="itemPrice" min="0" step="any" placeholder="0"></div>
  </div>
  <div class="field" style="margin-top:-4px"><label>الوحدة</label><div class="unit-chips" id="itemUnits"></div></div>
  <div class="field"><label for="itemNote">ملاحظة تظهر تحت البند <span class="hint">(اختياري)</span></label><input type="text" id="itemNote" placeholder="مثال: ${esc(T.items.note)}"></div>
  <div class="live-total"><span id="itemLiveQty">الكمية × السعر</span><strong id="itemLiveTotal">0 <span class="cur">ج.م</span></strong></div>
  <div class="stack">
    <div class="btn-row">
      <button type="button" class="btn btn-primary" id="saveItemBtn" onclick="saveItem()">حفظ البند</button>
      <button type="button" class="btn btn-ghost" onclick="closeOverlay()">إلغاء</button>
    </div>
    <button type="button" class="btn btn-danger hidden" id="deleteItemBtn" onclick="deleteItem()"><i data-icon="trash"></i> حذف البند</button>
  </div>
</div>

<div class="page-overlay" id="matPage">
  <header class="app-header">
    <button type="button" class="icon-btn" onclick="closeOverlay()" aria-label="رجوع"><i data-icon="back"></i></button>
    <div class="titles">
      <h1 id="matPageName">كشف خامات</h1>
      <div class="sub" id="matPageSub"></div>
    </div>
    <button type="button" class="icon-btn accent" onclick="openMatPreview(false)" aria-label="معاينة وطباعة الكشف"><i data-icon="printer"></i></button>
  </header>
  <div class="container" id="matBody"></div>
</div>

<div class="backdrop" id="matItemBackdrop" onclick="closeOverlay()"></div>
<div class="sheet" id="matItemSheet" role="dialog" aria-modal="true">
  <div class="grab"></div>
  <div class="sheet-head"><h3 id="matItemTitle">إضافة خامة</h3><button type="button" class="close-x" onclick="closeOverlay()" aria-label="إغلاق"><i data-icon="x"></i></button></div>
  <div class="chips" id="matChips"></div>
  <div class="field"><label for="miName">اسم الخامة</label><input type="text" id="miName" placeholder="مثال: ${esc(MATS[0].n)}"></div>
  <div class="row-2">
    <div class="field">
      <label for="miQty">العدد / الكمية</label>
      <div class="stepper"><button type="button" data-step="1">+</button><input type="number" inputmode="decimal" id="miQty" min="0" step="any" placeholder="1"><button type="button" data-step="-1">−</button></div>
    </div>
    <div class="field"><label for="miBrand">الماركة</label><input type="text" id="miBrand" placeholder="اختياري"></div>
  </div>
  <div class="field" style="margin-top:-4px"><label>الوحدة</label><div class="unit-chips" id="miUnits"></div></div>
  <div class="field">
    <label for="miSpec" id="miSpecLabel">المقاس <span class="hint">(اختياري)</span></label>
    <input type="text" id="miSpec" placeholder="مثال: ${esc(T.matSpecPh)}">
    <div class="unit-chips hidden" id="miWireChips"></div>
  </div>
  <div class="field">
    <label for="miDesc">التوصيف <span class="hint">(اللون أو النوع — اختياري)</span></label>
    <input type="text" id="miDesc" placeholder="مثال: ${esc(T.matDescPh)}">
    <div class="unit-chips hidden" id="miDescChips"></div>
  </div>
  <div class="field"><label for="miNote">ملاحظة <span class="hint">(اختياري)</span></label><input type="text" id="miNote" placeholder="اختياري"></div>
  <div class="field hidden" id="miPriceField"><label for="miPrice">سعر الوحدة (<span class="cur">ج.م</span>) — لأنك هتجيبها على حسابك</label><input type="number" inputmode="decimal" id="miPrice" min="0" step="any" placeholder="0"></div>
  <div class="live-total hidden" id="miLive"><span id="miLiveQty">الكمية × السعر</span><strong id="miLiveTotal">0 <span class="cur">ج.م</span></strong></div>
  <div class="stack">
    <div class="btn-row">
      <button type="button" class="btn btn-primary" id="saveMatItemBtn" onclick="saveMatItem()">حفظ الخامة</button>
      <button type="button" class="btn btn-ghost" onclick="closeOverlay()">إلغاء</button>
    </div>
    <button type="button" class="btn btn-danger hidden" id="deleteMatItemBtn" onclick="deleteMatItem()"><i data-icon="trash"></i> حذف الخامة</button>
  </div>
</div>

<div class="backdrop" id="pickBackdrop" onclick="closeOverlay()"></div>
<div class="sheet" id="pickSheet" role="dialog" aria-modal="true">
  <div class="grab"></div>
  <div class="sheet-head"><h3 id="pickTitle">اختيار عميل من النوتة</h3><button type="button" class="close-x" onclick="closeOverlay()" aria-label="إغلاق"><i data-icon="x"></i></button></div>
  <div class="field"><input type="search" id="pickSearch" placeholder="ابحث باسم العميل أو رقمه..." oninput="renderPickList()"></div>
  <div class="pick-list suggest" id="pickList" style="margin-top:0"></div>
</div>

<div class="page-overlay" id="customerPage">
  <header class="app-header">
    <button type="button" class="icon-btn" onclick="closeOverlay()" aria-label="رجوع"><i data-icon="back"></i></button>
    <div class="titles">
      <h1 id="custPageName">العميل</h1>
      <div class="sub" id="custPageSub"></div>
    </div>
    <button type="button" class="icon-btn" onclick="openCustomerEdit(currentCustomerId)" aria-label="تعديل بيانات العميل"><i data-icon="edit"></i></button>
  </header>
  <div class="container" id="customerBody"></div>
</div>

<div class="backdrop" id="custEditBackdrop" onclick="closeOverlay()"></div>
<div class="sheet" id="custEditSheet" role="dialog" aria-modal="true">
  <div class="grab"></div>
  <div class="sheet-head"><h3 id="custEditTitle">عميل جديد</h3><button type="button" class="close-x" onclick="closeOverlay()" aria-label="إغلاق"><i data-icon="x"></i></button></div>
  <div class="field"><label for="custName">اسم العميل</label><input type="text" id="custName" placeholder="مثال: أ. محمد فيصل"></div>
  <div class="field"><label for="custPhone">رقم الهاتف</label><input type="text" inputmode="tel" dir="ltr" style="text-align:right" id="custPhone" placeholder="01xxxxxxxxx"></div>
  <div class="field"><label for="custAddress">العنوان</label><input type="text" id="custAddress" placeholder="عنوان العميل"></div>
  <div class="field"><label for="custNote">ملاحظات</label><textarea id="custNote" placeholder="أي ملاحظات عن العميل أو الاتفاق (اختياري)"></textarea></div>
  <div class="btn-row">
    <button type="button" class="btn btn-primary" onclick="saveCustomerEdit()">حفظ</button>
    <button type="button" class="btn btn-ghost" onclick="closeOverlay()">إلغاء</button>
  </div>
</div>

<div class="backdrop" id="txnBackdrop" onclick="closeOverlay()"></div>
<div class="sheet" id="txnSheet" role="dialog" aria-modal="true">
  <div class="grab"></div>
  <div class="sheet-head"><h3 id="txnTitle">تسجيل دفعة</h3><button type="button" class="close-x" onclick="closeOverlay()" aria-label="إغلاق"><i data-icon="x"></i></button></div>
  <div class="note" id="txnKindHint" style="margin-bottom:12px"></div>
  <div class="field hidden" id="txnTitleField"><label for="txnDesc">بيان الخامات</label><input type="text" id="txnDesc" placeholder="مثال: ${esc(T.matTxnPh)}"></div>
  <div class="row-2">
    <div class="field"><label for="txnAmount" id="txnAmountLabel">المبلغ (<span class="cur">ج.م</span>)</label><input type="number" inputmode="decimal" id="txnAmount" min="0" step="any" placeholder="0"></div>
    <div class="field"><label for="txnDate">التاريخ</label><input type="date" id="txnDate"></div>
  </div>
  <button type="button" class="chip hidden" id="txnFillRemaining" style="margin:-4px 0 12px"></button>
  <div class="field"><label for="txnNote">ملاحظة / أمارة</label><textarea id="txnNote" placeholder="مثال: استلمتها كاش في الشقة بحضور فلان (اختياري)"></textarea></div>
  <div class="stack">
    <div class="btn-row">
      <button type="button" class="btn btn-primary" onclick="saveTxn()">حفظ</button>
      <button type="button" class="btn btn-ghost" onclick="closeOverlay()">إلغاء</button>
    </div>
    <button type="button" class="btn btn-danger hidden" id="txnDeleteBtn" onclick="deleteTxn()"><i data-icon="trash"></i> حذف هذا السجل</button>
  </div>
</div>

<div class="backdrop" id="actionsBackdrop" onclick="closeOverlay()"></div>
<div class="sheet" id="actionsSheet" role="dialog" aria-modal="true">
  <div class="grab"></div>
  <div class="sheet-head"><h3>الفاتورة والمشاركة</h3><button type="button" class="close-x" onclick="closeOverlay()" aria-label="إغلاق"><i data-icon="x"></i></button></div>
  <div class="menu-list">
    <button type="button" class="action-item" onclick="runAction(() => openSinglePagePreview(false))"><span class="a-ic orange"><i data-icon="eye"></i></span><span>معاينة وتعديل الفاتورة<small>عدّل أي كلمة أو رقم قبل الطباعة</small></span></button>
    <button type="button" class="action-item" onclick="runAction(() => openSinglePagePreview(true))"><span class="a-ic"><i data-icon="printer"></i></span><span>طباعة فورية</span></button>
    <button type="button" class="action-item" onclick="runAction(() => { if (window.ArzoqiPdf) ArzoqiPdf.arm(); openSinglePagePreview(true); })"><span class="a-ic"><i data-icon="file"></i></span><span>حفظ PDF فوري<small>على موبايلك وتقدر تبعته واتساب</small></span></button>
    <button type="button" class="action-item" onclick="runAction(sendInvoiceWhatsApp)"><span class="a-ic green"><i data-icon="send"></i></span><span>إرسال الفاتورة عبر واتساب</span></button>
    <button type="button" class="action-item" onclick="runAction(copyInvoiceForWhatsApp)"><span class="a-ic"><i data-icon="copy"></i></span><span>نسخ الفاتورة كنص</span></button>
    <button type="button" class="action-item" onclick="runAction(manualSaveToast)"><span class="a-ic green"><i data-icon="check"></i></span><span>حفظ الفاتورة الحالية</span></button>
    <button type="button" class="action-item" onclick="runAction(startNewInvoice)"><span class="a-ic orange"><i data-icon="plus"></i></span><span>فاتورة عميل جديدة</span></button>
    <button type="button" class="action-item" id="actDelete" onclick="runAction(deleteCurrentInvoice)"><span class="a-ic" style="background:var(--danger-soft);color:var(--danger)"><i data-icon="trash"></i></span><span>حذف هذه الفاتورة</span></button>
  </div>
</div>

<div id="printPreviewModal">
  <div class="preview-toolbar">
    <div class="toolbar-row">
      <button type="button" class="tb-btn close" onclick="closeOverlay()" aria-label="إغلاق"><i data-icon="x"></i></button>
      <button type="button" class="tb-print" onclick="triggerSystemPrint()"><i data-icon="printer"></i> طباعة</button>
      <button type="button" class="tb-print tb-pdf" data-az-pdf=""><svg class="ic az-pdf-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11v6"/><path d="m9 14 3 3 3-3"/></svg> حفظ PDF</button>
      <span class="grow"></span>
      <button type="button" class="tb-btn" onclick="adjustPrintSize(1)" aria-label="تكبير الخط">A+</button>
      <button type="button" class="tb-btn" onclick="adjustPrintSize(-1)" aria-label="تصغير الخط">A−</button>
      <button type="button" class="tb-btn" onclick="toggleLogoFromPreview()" aria-label="إظهار/إخفاء اللوجو"><i data-icon="image"></i></button>
      <button type="button" class="tb-btn on" id="editHlBtn" onclick="toggleEditHighlights()" aria-label="إظهار أماكن التعديل"><i data-icon="edit"></i></button>
    </div>
    <div class="edit-hint">ورقة A4 بنفس مقاس الطباعة · اضغط على أي نص لتعديله</div>
  </div>
  <div class="page-label">صفحة A4 · 210 × 297 مم</div>
  <div id="printViewport"><div id="printSheet" class="show-edit-borders"></div></div>
</div>

<div class="dialog-wrap" id="appConfirmModal">
  <div class="dialog">
    <div class="d-ic" style="background:var(--danger-soft); color:var(--danger)"><i data-icon="alert"></i></div>
    <h3>تأكيد</h3>
    <p id="appConfirmText"></p>
    <div class="btn-row">
      <button type="button" class="btn btn-danger" id="appConfirmYesBtn">نعم، تأكيد</button>
      <button type="button" class="btn btn-ghost" id="appConfirmNoBtn">إلغاء</button>
    </div>
  </div>
</div>

<div id="appToast" class="toast" role="status" aria-live="polite"></div>
`;
}

/* ---------------- التشغيل ---------------- */
function initApp() {
  document.body.insertAdjacentHTML('afterbegin', pageHTML());
  hydrateIcons();
  // بداية نظيفة لسجل الرجوع (لو القسم اتفتح من جديد وهو على نافذة مفتوحة)
  try { history.replaceState(Object.assign({}, history.state, { ovDepth: 0 }), ''); } catch (e) {}
  loadSettings();
  loadCustomers();
  loadMatLists();
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) { try { loadFromParsed(JSON.parse(saved)); } catch (e) {} }
  if (appData.invoices.length && !appData.invoices.some(i => i.id === appData.currentId)) appData.currentId = appData.invoices[0].id;
  applyCurrency();
  applyTheme();

  const presets = document.getElementById('roomChips');
  presets.innerHTML = PL.presets.map(n => `<button type="button" class="chip" data-name="${esc(n)}">${esc(n)}</button>`).join('');
  presets.addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    setRoomName(b.dataset.name);
    // الاسم الجاهز بيختار طريقة الحساب المناسبة (مطبخ ← متر طولي) طول ما لسه مفيش مقاسات مكتوبة
    if (T.onPreset && editingRoomIndex === null && !fieldsTouched()) Object.entries(T.onPreset(b.dataset.name) || {}).forEach(([k, v]) => {
      const f = FIELDS.find(x => x.k === k);
      if (f && isPick(f)) setPick(k, v); else if (f) document.getElementById('f_' + k).value = v;
    });
    updateRoomLivePreview();
  });
  document.getElementById('roomFields').addEventListener('click', e => {
    const b = e.target.closest('[data-pick] [data-v]');
    if (b) { setPick(b.parentElement.dataset.pick, b.dataset.v); updateRoomLivePreview(); }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('.stepper button[data-step]');
    if (!b) return;
    const input = b.parentElement.querySelector('input');
    const v = Math.max(0, r2((parseFloat(input.value) || 0) + parseFloat(b.dataset.step)));
    input.value = v === 0 ? '' : v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  document.getElementById('roomSheet').addEventListener('input', updateRoomLivePreview);
  initItemSheet();
  document.getElementById('currencySelect').innerHTML = CURRENCIES.map(c => `<option value="${c.code}">${esc(c.country)} — ${esc(c.name)} (${esc(c.sym)})</option>`).join('');
  applyCurrency();
  initMatItemSheet();
  const suggestBox = document.getElementById('clientSuggest');
  suggestBox.addEventListener('pointerdown', e => e.preventDefault());
  suggestBox.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.id) linkInvoiceToCustomer(getCurrentInvoice().id, b.dataset.id, true);
    else saveClientAsCustomer();
  });
  document.getElementById('clientName').addEventListener('focus', e => { if (DEFAULT_CLIENT_RE.test(e.target.value.trim())) e.target.select(); });
  document.getElementById('printSheet').addEventListener('input', () => requestAnimationFrame(fitPreview));
  document.getElementById('aboutVersion').textContent = document.getElementById('verCurrent').textContent = appVersion();
  document.getElementById('copyYear').textContent = Math.max(2026, new Date().getFullYear());
  const prof = azProfile();
  if (prof.name) document.getElementById('techName').placeholder = `من الإعدادات: ${prof.name}`;
  if (prof.phone) document.getElementById('techPhone').placeholder = prof.phone;

  document.getElementById('invFilter').addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (b) { invFilter = b.dataset.f; renderInvoiceList(); }
  });
  resetRoomForm();
  renderAll();
  showView('home');
  return checkOldData();
}

const sectionReady = initApp();   // بيخلص بعد نقل الشغل القديم (أول فتحة)
initServiceWorker();
