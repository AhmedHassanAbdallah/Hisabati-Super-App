/*
 * أدوات مشتركة لاختبارات الأقسام:
 *   UNIFIED            الأقسام اللي شكلها موحّد زي الكهرباء (app.html) — والكهرباء نفسها هي المرجع
 *   pageUrl(base, sec) «Plumbing» = الشكل القديم، «Plumbing/app.html» = الشكل الموحّد
 *   unified(fn)        نفس خطوات الكهرباء على كل الأقسام الموحّدة (نفس أسماء الدوال ونفس المعرّفات)
 *   pool(list, fn)     4 مع بعض (أو POOL=2 لو أكتر من اختبار شغالين)، وسطور كل واحد بتتطبع مع بعضها
 */
const UNIFIED = ['Plumbing', 'HVAC', 'Painting', 'Flooring', 'Gypsum', 'Plastering', 'Metalwork', 'Carpentry', 'Masonry', 'LowCurrent', 'Aluminium', 'Marble', 'Automotive'];
const pageUrl = (base, sec) => base + 'Trade-Modules/' + sec + (sec.includes('/') ? '' : '/');
const unified = fn => Object.fromEntries(UNIFIED.map(d => [d + '/app.html', fn]));
async function pool(list, fn, n = +process.env.POOL || 4) {
  const q = list.slice();
  await Promise.all(Array.from({ length: n }, async () => {
    while (q.length) { const x = q.shift(), out = []; try { await fn(x, l => out.push(l)); } finally { if (out.length) console.log(out.join('\n')); } }
  }));
}
module.exports = { UNIFIED, pageUrl, unified, pool };
