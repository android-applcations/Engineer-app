import type { SectionDef } from './types';
import { UserErr } from './types';
import type { Block } from '../ui/Blocks';
import { R, parseExpr, exprTex, num, tx, nm, qmat, texQ, rrefQ, fnOf, qt, qnum, qOf, list } from './util';
import { sym, solveEquation, derive, scanRoots, f10, isolateFor, substituteSym, evalStr, simplifyExpr, type Step } from '../engine/symbolic';
import * as X from '../engine/exact';
import type { PlotSpec } from '../ui/PlotView';
import { prep } from '../ui/PlotView';

const splitEq = (s: string): { f: string; rel: string | null } => {
  const m = /^(.*?)(<=|>=|≤|≥|=|<|>)(.*)$/.exec(s.replace(/≤/g, '<=').replace(/≥/g, '>='));
  if (!m) return { f: s, rel: null }; return { f: `(${m[1]})-(${m[3] || '0'})`, rel: m[2] };
};
function varsOf(s: string): string[] { const n = parseExpr(s); return sym.symbolsOf(n).filter((x) => !['e', 'pi', 'i'].includes(x)); }
function factorQ(p: X.Ex[], v: string): string | null {
  const sp = sym.solvePolyQ(p); const rr = sp.roots.filter((r) => r.exact && r.im === 0 && /^-?(\\frac\{\d+\}\{\d+\}|\d+)$/.test(r.tex));
  if (!rr.length && p.length < 3) return null;
  // استخرج العامل الثابت
  let lead = p[p.length - 1]; let rest = p.slice(); const factors: string[] = [];
  for (const r of rr) { const mult = r.mult || 1; const q = qOf(r.re); const rq = /\\frac/.test(r.tex) ? X.mk(BigInt(r.tex.match(/-?\d+/g)![0]) * (r.tex.startsWith('-') ? 1n : 1n), BigInt(r.tex.match(/\d+/g)!.slice(-1)[0])) : q; void rq;
    for (let k = 0; k < mult; k++) { const root = X.exFromDecimal('0'); void root; }
    const fac = r.re === 0 ? v : `\\left(${v}${r.re < 0 ? '+' : '-'}${r.tex.replace('-', '')}\\right)`;
    factors.push(mult > 1 ? `${fac.startsWith('\\left') ? fac : fac}^{${mult}}` : fac);
  }
  // البقية بعد قسمة الجذور النسبية
  let q = p.slice(); for (const r of rr) { for (let k = 0; k < (r.mult || 1); k++) { const root = qOf(r.re); const n = q.length - 1; const out: X.Ex[] = Array(n).fill(X.fromInt(0)); let carry = X.fromInt(0); for (let i = n; i >= 1; i--) { carry = X.add(q[i], X.mul(carry, root)); out[i - 1] = carry; } q = out; } }
  void rest;
  const lc = q[q.length - 1]; const content = X.mul(lead, X.fromInt(1)); void content;
  const poly = q.length > 1 ? sym.polyTex(q.map((c) => X.div(c, lc)), v) : '';
  let tex = ''; const coeff = lc;
  if (!X.eq1(coeff)) tex += X.isInt(coeff) || true ? (X.eq1(X.neg(coeff)) ? '-' : qt(coeff)) : '';
  tex += factors.join('');
  if (q.length > 1) tex += `\\left(${poly}\\right)`;
  return tex || null;
}
function applyAnalysis(f: string): Block[] {
  const fn = fnOf(f); const n = parseExpr(f); const out: Block[] = [];
  const kv: { k: string; v: string; tex?: string }[] = [];
  // المجال: مسح عددي
  const xs: number[] = []; for (let i = 0; i <= 4000; i++) xs.push(-100 + 200 * i / 4000);
  const ok = xs.map((x) => Number.isFinite(fn(x)));
  const intervals: [number, number][] = []; let s: number | null = null;
  const edge = (a: number, b: number) => { for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (Number.isFinite(fn(m)) === Number.isFinite(fn(a))) a = m; else b = m; } return (a + b) / 2; };
  ok.forEach((o, i) => { if (o && s === null) s = i === 0 ? -Infinity : edge(xs[i - 1], xs[i]); if ((!o || i === ok.length - 1) && s !== null) { intervals.push([s, o ? Infinity : edge(xs[i - 1], xs[i])]); s = null; } });
  const clean = (x: number) => (Math.abs(x - Math.round(x * 1e6) / 1e6) < 1e-7 ? Math.round(x * 1e6) / 1e6 : x);
  const holes: number[] = []; for (let i = 1; i < intervals.length; i++) if (Math.abs(intervals[i][0] - intervals[i - 1][1]) < 1e-6) holes.push(clean(intervals[i][0]));
  const merged: [number, number][] = []; for (const iv of intervals) { const l = merged[merged.length - 1]; if (l && Math.abs(l[1] - iv[0]) < 1e-6) l[1] = iv[1]; else merged.push([iv[0], iv[1]]); }
  const e = (x: number) => (x === -Infinity ? '-\\infty' : x === Infinity ? '\\infty' : tx(clean(x)));
  const domTex = holes.length && merged.length === 1 ? `\\mathbb{R}\\setminus\\left\\{${holes.map(tx).join(',')}\\right\\}` : (merged.map((m) => `${isFinite(m[0]) ? '[' : '('}${e(m[0])},\\ ${e(m[1])}${isFinite(m[1]) ? ']' : ')'}`).join('\\cup') || '\\varnothing');
  kv.push({ k: 'المجال (تقديري عددي ضمن [−100,100])', v: '', tex: domTex });
  // قيود
  const cons: string[] = []; n.traverse((nd: any) => { if (nd.isOperatorNode && nd.fn === 'divide') cons.push(`المقام: ${sym.texOf(nd.args[1])} ≠ 0`.replace(/\\/g, '\\')); if (nd.isFunctionNode && ['sqrt'].includes(nd.fn.name)) cons.push(`الجذر: ${nd.args[0].toString()} ≥ 0`); if (nd.isFunctionNode && ['log', 'log10', 'log2'].includes(nd.fn.name)) cons.push(`اللوغاريتم: ${nd.args[0].toString()} > 0`); });
  if (cons.length) kv.push({ k: 'القيود المستخرجة من الصيغة', v: [...new Set(cons)].join(' ، ') });
  // المدى
  const vals = xs.map(fn).filter(Number.isFinite); let der: any = null; try { der = derive(f, ['x']); } catch { /* */ }
  const crit: number[] = []; if (der) { try { scanRoots(sym.R.parse(der.str), 'x', -100, 100, 4000).forEach((x) => crit.push(x)); } catch { /* */ } }
  const cv = crit.map(fn).filter(Number.isFinite);
  const all = [...vals, ...cv]; const mn = Math.min(...all), mx = Math.max(...all);
  const big = 1e5; const unbU = vals.some((v) => v > big), unbD = vals.some((v) => v < -big);
  const edgeV = [fn(1e7), fn(-1e7), fn(1e9)].filter(Number.isFinite);
  const hz = edgeV.length ? edgeV : [];
  kv.push({ k: 'المدى (تقديري)', v: '', tex: `[${unbD ? '-\\infty' : tx(mn)},\\ ${unbU ? '\\infty' : tx(mx)}${unbU || (hz.length && Math.abs(hz[0]) > mx) ? ')' : ']'}` });
  kv.push({ k: 'نقطة التقاطع مع المحور y', v: Number.isFinite(fn(0)) ? `(0, ${nm(fn(0))})` : 'غير معرّفة (0 خارج المجال)' });
  const zs = scanRoots(n, 'x', -100, 100, 6000); kv.push({ k: 'الأصفار (تقاطع مع محور x)', v: zs.length ? zs.map((z) => nm(clean(z), 8)).join(' ، ') : 'لا يوجد ضمن [−100,100]' });
  // التماثل والدورية
  const pts = [0.3, 0.7, 1.3, 2.1, 3.7, 5.2].filter((x) => Number.isFinite(fn(x)) && Number.isFinite(fn(-x)));
  const even = pts.length > 2 && pts.every((x) => Math.abs(fn(x) - fn(-x)) < 1e-9 * (1 + Math.abs(fn(x)))); const odd = pts.length > 2 && pts.every((x) => Math.abs(fn(x) + fn(-x)) < 1e-9 * (1 + Math.abs(fn(x))));
  kv.push({ k: 'التماثل', v: even && odd ? 'زوجية وفردية (الدالة صفر)' : even ? 'دالة زوجية (متناظرة حول محور y)' : odd ? 'دالة فردية (متناظرة حول الأصل)' : 'لا زوجية ولا فردية' });
  let per = 0; const cand: number[] = []; for (let k = 1; k <= 48; k++) cand.push((Math.PI * k) / 12); for (let k = 1; k <= 100; k++) cand.push(k / 2); cand.sort((a, b) => a - b);
  const tp = [0.11, 0.9, 1.7, 2.9, 4.3].filter((x) => Number.isFinite(fn(x)));
  for (const T of cand) { if (tp.length > 2 && tp.every((x) => Number.isFinite(fn(x + T)) && Math.abs(fn(x + T) - fn(x)) < 1e-9 * (1 + Math.abs(fn(x))))) { const flat = tp.every((x) => Math.abs(fn(x) - fn(tp[0])) < 1e-12); if (!flat) { per = T; break; } } }
  kv.push({ k: 'الدورية', v: per ? `دورية بدورة ≈ ${nm(per, 8)}${Math.abs(per / Math.PI - Math.round(per / Math.PI * 12) / 12) < 1e-9 ? ` (= ${nm(per / Math.PI, 6)}π)` : ''}` : 'غير دورية (ضمن الفحص العددي)' });
  // تطرف وانعطاف
  const ext: string[] = []; const marks: { x: number; y: number; label: string; color?: string }[] = [];
  crit.forEach((x) => { const h = 1e-4 * Math.max(1, Math.abs(x)); const a = fn(x - h), b = fn(x + h), c = fn(x); if (![a, b, c].every(Number.isFinite)) return; if (c < a && c < b) { ext.push(`قيمة صغرى محلية عند x=${nm(clean(x), 8)} ، f=${nm(c, 8)}`); marks.push({ x, y: c, label: 'min', color: '#14a37f' }); } else if (c > a && c > b) { ext.push(`قيمة عظمى محلية عند x=${nm(clean(x), 8)} ، f=${nm(c, 8)}`); marks.push({ x, y: c, label: 'max', color: '#e8505b' }); } else ext.push(`نقطة حرجة (ليست قيمة قصوى) عند x=${nm(clean(x), 8)}`); });
  kv.push({ k: 'القيم العظمى والصغرى المحلية', v: ext.length ? ext.join('\n') : 'لا توجد ضمن [−100,100]' });
  if (der) { try { const d2 = derive(der.str, ['x']); const ip = scanRoots(sym.R.parse(d2.str), 'x', -100, 100, 4000).filter((x) => { const h = 1e-2; const a = evalStr(d2.str, { x: x - h }), b = evalStr(d2.str, { x: x + h }); return a * b < 0; }); ip.forEach((x) => marks.push({ x, y: fn(x), label: 'انعطاف', color: '#f59f00' })); kv.push({ k: 'نقاط الانعطاف', v: ip.length ? ip.map((x) => `(${nm(clean(x), 8)}, ${nm(fn(x), 8)})`).join(' ، ') : 'لا توجد ضمن [−100,100]' }); kv.push({ k: "المشتقة f′(x)", v: '', tex: der.tex }); } catch { /* */ } }
  // رتابة
  if (crit.length || der) { const pts2 = [-Infinity, ...crit.filter((c) => Number.isFinite(fn(c))), Infinity]; const mono: string[] = []; for (let i = 0; i < pts2.length - 1; i++) { const a = pts2[i], b = pts2[i + 1]; const m = isFinite(a) && isFinite(b) ? (a + b) / 2 : isFinite(a) ? a + 1 : isFinite(b) ? b - 1 : 0; const d = der ? evalStr(der.str, { x: m }) : NaN; if (Number.isFinite(d)) mono.push(`${d > 0 ? 'متزايدة' : d < 0 ? 'متناقصة' : 'ثابتة'} على (${isFinite(a) ? nm(clean(a), 6) : '−∞'}, ${isFinite(b) ? nm(clean(b), 6) : '∞'})`); } kv.push({ k: 'الرتابة', v: mono.join('\n') || '—' }); }
  // خطوط التقارب
  const asy: string[] = []; const vl: number[] = []; const hl: number[] = [];
  [...new Set([...holes, ...intervals.flatMap((i) => [i[0], i[1]]).filter(Number.isFinite).map(clean)])].forEach((x) => { const a = Math.max(Math.abs(fn(x + 1e-7)), Math.abs(fn(x - 1e-7)) || 0); if (a > 1e5 || !Number.isFinite(a)) { if (Math.max(Math.abs(fn(x + 1e-8) || 0), Math.abs(fn(x - 1e-8) || 0)) > 1e6) { asy.push(`خط تقارب رأسي x = ${nm(x, 8)}`); vl.push(x); } } });
  const yp = fn(1e7), yn = fn(-1e7); if (Number.isFinite(yp) && Math.abs(yp - fn(1e8)) < 1e-4 * (1 + Math.abs(yp))) { asy.push(`خط تقارب أفقي y = ${nm(+yp.toFixed(8), 8)} عند +∞`); hl.push(+yp.toFixed(8)); } if (Number.isFinite(yn) && Math.abs(yn - fn(-1e8)) < 1e-4 * (1 + Math.abs(yn)) && !(Number.isFinite(yp) && Math.abs(yn - yp) < 1e-9)) { asy.push(`خط تقارب أفقي y = ${nm(+yn.toFixed(8), 8)} عند −∞`); hl.push(+yn.toFixed(8)); }
  kv.push({ k: 'خطوط التقارب', v: asy.length ? asy.join('\n') : 'لا توجد (ضمن الفحص العددي)' });
  out.push({ t: 'kv', items: kv, title: 'دراسة الدالة' });
  const spec: PlotSpec = { items: [{ type: 'fn', expr: f, label: 'f(x)' }], marks: [...marks, ...zs.slice(0, 12).map((z) => ({ x: z, y: 0, label: '', color: '#4f7cff' }))], vlines: vl, hlines: hl };
  out.push({ t: 'plot', spec, title: 'التمثيل البياني (مع الجذور والقيم القصوى والانعطاف وخطوط التقارب)' });
  out.push({ t: 'text', text: 'ملاحظة: الفحص عددي ضمن النافذة [−100, 100] ولذلك تُعرض القيم تقديرية. الدوال المثلثية تُحسب بالراديان.', tone: 'info' });
  return out;
}
function partialFractions(expr: string): Block[] {
  const n = parseExpr(expr); const vs = sym.symbolsOf(n); if (vs.length !== 1) throw new UserErr('الكسور الجزئية تتطلب متغيراً واحداً');
  const v = vs[0]; const rf = sym.ratFn(n, v); if (!rf) throw new UserErr('التعبير ليس دالة كسرية (نسبة كثيرتي حدود بمعاملات نسبية)');
  let [num0, den] = rf; const [q, r] = sym.pdivmod(num0, den); const polyPart = q.length > 1 || !X.isZero(q[0]) ? sym.polyTex(q, v) : '';
  const sp = sym.solvePolyQ(den); const lc = den[den.length - 1];
  const rr = sp.roots.filter((x) => x.exact && x.im === 0 && !/sqrt/.test(x.tex));
  const degSum = rr.reduce((s, x) => s + (x.mult || 1), 0);
  if (degSum !== den.length - 1) throw new UserErr('المقام لا يتحلل بالكامل إلى عوامل خطية نسبية (توجد عوامل تربيعية غير قابلة للتحليل): الأداة تدعم العوامل الخطية النسبية فقط');
  // نظام خطي للمجاهيل A_ij
  const unknowns: { r: X.Ex; k: number }[] = []; rr.forEach((x) => { const rq = qOf(x.re); for (let k = 1; k <= (x.mult || 1); k++) unknowns.push({ r: rq, k }); });
  const mkLin = (root: X.Ex) => [X.neg(root), X.fromInt(1)];
  const basis = unknowns.map((u) => { let p: X.Ex[] = [X.fromInt(1)]; for (const w of unknowns.length ? rr : []) { const rq = qOf(w.re); const m = w.mult || 1; const use = X.cmp(rq, u.r) === 0 ? m - u.k : m; for (let t = 0; t < use; t++) p = mulPoly(p, mkLin(rq)); } return p; });
  const N = den.length - 1; const M: X.Ex[][] = Array.from({ length: N }, (_, i) => [...basis.map((b) => b[i] || X.fromInt(0)), r[i] || X.fromInt(0)]);
  const rr2 = rrefQ(M); const A = rr2.R.map((row) => row[N]);
  const parts: string[] = []; unknowns.forEach((u, i) => { const a = X.div(A[i], lc); if (X.isZero(a)) return; const base = X.isZero(u.r) ? v : `\\left(${v}${u.r.n < 0n ? '+' : '-'}${qt(u.r.n < 0n ? X.neg(u.r) : u.r)}\\right)`; parts.push(`${parts.length ? (a.n < 0n ? '-' : '+') : (a.n < 0n ? '-' : '')}\\frac{${qt(a.n < 0n ? X.neg(a) : a)}}{${u.k > 1 ? `${base}^{${u.k}}` : base}}`); });
  const tex = (polyPart ? polyPart + (parts.length ? '+' : '') : '') + parts.join('').replace(/^\+/, '').replace(/\+-/g, '-');
  return [{ t: 'tex', tex: `${exprTex(expr)}=${tex}`, big: true, label: 'التفكيك إلى كسور جزئية' }, { t: 'badge', text: 'دقيق (معاملات كسرية)', kind: 'exact' }, { t: 'steps', steps: [{ title: 'نقسم البسط على المقام إن كانت درجة البسط ≥ درجة المقام', tex: polyPart || '0' }, { title: 'نحلّل المقام إلى عوامل خطية', tex: sp.roots.map((x) => `(${v}-${x.tex})`).join('') }, { title: 'نكتب الكسر بمجاهيل A, B, … ونحل النظام الخطي الناتج بالحذف الغاوسي', tex: texQ(M) }] }];
}
function mulPoly(a: X.Ex[], b: X.Ex[]): X.Ex[] { const r: X.Ex[] = Array(a.length + b.length - 1).fill(X.fromInt(0)); for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) r[i + j] = X.add(r[i + j], X.mul(a[i], b[j])); return r; }

function newtonSystem(fs: string[], vs: string[]): number[][] {
  const fn = fs.map((f) => fnOf(f, vs)); const n = vs.length; const sols: number[][] = [];
  const F = (x: number[]) => fn.map((f) => f(...x));
  for (let s = 0; s < 160; s++) {
    let x = Array.from({ length: n }, () => (Math.random() - 0.5) * 24);
    for (let it = 0; it < 80; it++) {
      const f0 = F(x); if (f0.some((v) => !Number.isFinite(v))) break;
      const J = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => { const h = 1e-6 * Math.max(1, Math.abs(x[j])); const xp = x.slice(), xm = x.slice(); xp[j] += h; xm[j] -= h; return (fn[i](...xp) - fn[i](...xm)) / (2 * h); }));
      let dx: number[]; try { dx = R.lusolve(J, f0.map((v) => -v)).map((r: any) => (Array.isArray(r) ? r[0] : r)).map(Number); } catch { break; }
      if (dx.some((v) => !Number.isFinite(v))) break; x = x.map((v, i) => v + dx[i]);
      if (Math.max(...dx.map(Math.abs)) < 1e-13) break;
    }
    const fin = F(x); if (fin.every((v) => Math.abs(v) < 1e-8) && !sols.some((s2) => s2.every((v, i) => Math.abs(v - x[i]) < 1e-6))) sols.push(x.slice());
  }
  return sols.sort((a, b) => a[0] - b[0]);
}

export const algebra: SectionDef = {
  id: 'algebra', title: 'الجبر وحل المعادلات', intro: 'اكتب التعابير بصيغة نصية: x^2+3x ، sqrt(x) ، sin(x) ، pi ، abs(x) ، log(x) (طبيعي) ، log10(x). تظهر المعاينة الرياضية أسفل الحقل.',
  tools: [
    { id: 'simplify', title: 'تبسيط / فك / تحليل', desc: 'تبسيط التعابير الجبرية وفك الأقواس وتحليل كثيرات الحدود وتبسيط الكسور الجبرية وتوحيد المقامات.', fields: [{ key: 'e', label: 'التعبير', kind: 'expr', def: '(x^2-1)/(x-1)' }, { key: 'm', label: 'العملية', kind: 'select', options: [['simplify', 'تبسيط'], ['expand', 'فك الأقواس'], ['factor', 'تحليل'], ['together', 'توحيد المقامات وتبسيط الكسر الجبري'], ['common', 'إيجاد العامل المشترك']] }],
      examples: [{ label: '(x²−1)/(x−1)', values: { e: '(x^2-1)/(x-1)', m: 'together' } }, { label: 'فك (x+2)³', values: { e: '(x+2)^3', m: 'expand' } }, { label: 'تحليل x³−6x²+11x−6', values: { e: 'x^3-6x^2+11x-6', m: 'factor' } }, { label: '1/x + 1/(x+1)', values: { e: '1/x+1/(x+1)', m: 'together' } }],
      run: (v) => {
        const n = parseExpr(v.e); const vs = sym.symbolsOf(n); const out: Block[] = [{ t: 'tex', tex: exprTex(v.e), label: 'المدخل' }];
        const one = vs.length === 1 ? vs[0] : null;
        if (v.m === 'simplify') { const r = simplifyExpr(v.e.replace(/\^\{([^}]*)\}/g, '^($1)')); out.push({ t: 'tex', tex: r.tex, big: true, label: 'النتيجة المبسّطة' }); }
        else if (v.m === 'expand') { if (one) { const p = sym.qpoly(n, one); if (p) { out.push({ t: 'tex', tex: sym.polyTex(p, one), big: true, label: 'الصورة المفكوكة (دقيقة)' }); return out; } } let r: any; try { r = R.rationalize(n); } catch { throw new UserErr('تعذّر فك هذا التعبير'); } out.push({ t: 'tex', tex: sym.texOf(r), big: true, label: 'الصورة المفكوكة' }); }
        else if (v.m === 'factor') { if (!one) throw new UserErr('التحليل يدعم متغيراً واحداً. للتعابير متعددة المتغيرات أخرج العامل المشترك يدوياً أو بدّل المتغيرات بأرقام.'); const p = sym.qpoly(n, one); if (!p) throw new UserErr('التعبير ليس كثير حدود بمعاملات نسبية'); const t = factorQ(p, one); out.push(t ? { t: 'tex', tex: t, big: true, label: 'التحليل إلى عوامل (على الأعداد النسبية)' } : { t: 'text', text: 'كثير الحدود غير قابل للتحليل على الأعداد النسبية (أو من الدرجة الأولى).' }); out.push({ t: 'steps', steps: [{ title: 'نبحث عن الجذور النسبية p/q ثم نقسم عليها', tex: `${sym.polyTex(p, one)}` }] }); }
        else if (v.m === 'together') { if (!one) throw new UserErr('يتطلب متغيراً واحداً'); const rf = sym.ratFn(n, one); if (!rf) throw new UserErr('التعبير ليس دالة كسرية'); let [a, b] = rf; const g = a.length === 1 && X.isZero(a[0]) ? b : pgcd(a, b); if (g.length > 1) { a = sym.pdivmod(a, g)[0]; b = sym.pdivmod(b, g)[0]; } const lc = b[b.length - 1]; a = a.map((c) => X.div(c, lc)); b = b.map((c) => X.div(c, lc)); const dz = sym.solvePolyQ(sym.pdivmod(rf[1], [X.fromInt(1)])[0]).roots.filter((r) => Math.abs(r.im) < 1e-12);
          out.push({ t: 'tex', tex: b.length === 1 ? sym.polyTex(a, one) : `\\frac{${sym.polyTex(a, one)}}{${sym.polyTex(b, one)}}`, big: true, label: 'كسر واحد مختزل' }); if (g.length > 1) out.push({ t: 'text', text: `اختُصر العامل المشترك (${sym.polyTex(g, one)}). تنبّه: القيم التي تصفّر المقام الأصلي تبقى مستبعدة من المجال: ${dz.map((r) => `${one}≠${r.tex}`).join('، ') || '—'}`, tone: 'warn' }); }
        else { if (!one) throw new UserErr('يتطلب متغيراً واحداً'); const p = sym.qpoly(n, one); if (!p) throw new UserErr('التعبير ليس كثير حدود'); let g = 0n; p.forEach((c) => (g = X.bgcd(g, c.n))); let k = 0; while (k < p.length - 1 && X.isZero(p[k])) k++; const q = p.slice(k).map((c) => X.div(c, X.fromInt(g || 1n))); out.push({ t: 'tex', tex: `${g > 1n ? g : ''}${k ? (k > 1 ? `${one}^{${k}}` : one) : ''}\\left(${sym.polyTex(q, one)}\\right)`, big: true, label: 'العامل المشترك الأكبر ظاهر خارج القوس' }); }
        return out;
      } },
    { id: 'solve', title: 'حل معادلة / متباينة', desc: 'حل المعادلات الخطية والتربيعية والتكعيبية ومتعددة الحدود والكسرية والجذرية والأسية واللوغاريتمية والمثلثية والمتباينات، مع التمييز بين الحل الدقيق والتقريبي.', fields: [{ key: 'e', label: 'المعادلة أو المتباينة (استخدم = أو < أو > أو <= أو >=)', kind: 'expr', def: 'x^2-5x+6=0' }, { key: 'v', label: 'المتغير (اتركه فارغاً للاكتشاف)', def: '' }, { key: 'a', label: 'وحدة الزاوية في المعادلات المثلثية', kind: 'select', options: [['rad', 'راديان'], ['deg', 'درجات'], ['grad', 'جراد']] }],
      examples: [{ label: 'تربيعية', values: { e: 'x^2-5x+6=0' } }, { label: 'كسرية', values: { e: '(x+1)/(x-2)=3' } }, { label: 'أسية', values: { e: '2^x=8' } }, { label: 'مثلثية', values: { e: 'sin(x)=1/2', a: 'rad' } }, { label: 'جذرية', values: { e: 'sqrt(x+3)=x-3' } }, { label: 'متباينة', values: { e: 'x^2-4>0' } }, { label: 'تكعيبية', values: { e: 'x^3-2x^2-5x+6=0' } }, { label: 'غير جبرية (عددي)', values: { e: 'cos(x)=x' } }],
      run: (v) => {
        const { f, rel } = splitEq(v.e.replace(/\^\{([^}]*)\}/g, '^($1)')); const vs = varsOf(f).filter((x) => x !== 'n'); if (!vs.length) throw new UserErr('لا يوجد متغير في المعادلة');
        const x = v.v.trim() || (vs.includes('x') ? 'x' : vs[0]); if (vs.length > 1 && !v.v.trim() && !vs.includes('x')) throw new UserErr(`المعادلة متعددة المتغيرات (${vs.join('، ')}): اكتب المتغير المطلوب الحل له. باقي المتغيرات تُعامل كثوابت رمزية إن كان الحل ممكناً بالعزل.`);
        const ineq = rel && rel !== '=' ? rel : undefined;
        let sol; try { sol = solveEquation(f, x, { angle: v.a || 'rad', ineq }); } catch (e: any) { throw new UserErr(e.message === 'المتغير غير موجود' ? 'المتغير المختار غير موجود في المعادلة' : 'تعذّر الحل: ' + e.message); }
        const out: Block[] = [{ t: 'tex', tex: sol.tex, big: true, label: 'الحل' }, { t: 'badge', text: sol.approx ? 'يحتوي حلولاً تقريبية ≈' : 'حل دقيق =', kind: sol.approx ? 'approx' : 'exact' }, { t: 'text', text: 'الطريقة: ' + sol.method, tone: 'info' }];
        sol.notes.forEach((nn) => out.push({ t: 'text', text: nn, tone: 'warn' })); if (sol.steps.length) out.push({ t: 'steps', steps: sol.steps });
        if (vs.length === 1) { const roots = (sol.roots || []).filter((r) => Math.abs(r.im) < 1e-12); out.push({ t: 'plot', spec: { items: [{ type: 'fn', expr: f.replace(new RegExp(`\\b${x}\\b`, 'g'), 'x'), label: 'f(x)' }, ...(v.a === 'deg' ? [] : [])], marks: roots.map((r) => ({ x: r.re, y: 0, label: nm(r.re, 5) })), hlines: [] }, title: 'التمثيل البياني لـ f(x) = (الطرف الأيسر − الأيمن)' }); }
        return out;
      } },
    { id: 'system', title: 'أنظمة المعادلات', desc: 'حل أنظمة المعادلات الخطية بالحذف الغاوسي الدقيق، وغير الخطية بالتعويض أو عددياً (نيوتن متعدد المتغيرات).', fields: [{ key: 'eqs', label: 'المعادلات (كل معادلة في سطر)', kind: 'area', def: '2x+y=5\nx-y=1' }, { key: 'vars', label: 'المتغيرات (مفصولة بفاصلة، اختياري)', def: '' }],
      examples: [{ label: 'نظام خطي 2×2', values: { eqs: '2x+y=5\nx-y=1' } }, { label: 'نظام خطي 3×3', values: { eqs: 'x+y+z=6\n2y+5z=-4\n2x+5y-z=27' } }, { label: 'غير محدد', values: { eqs: 'x+y=2\n2x+2y=4' } }, { label: 'غير خطي (تعويض)', values: { eqs: 'x^2+y^2=25\ny=x+1' } }, { label: 'دائرة وقطع', values: { eqs: 'x^2+y^2=10\nx*y=3' } }],
      run: (v) => {
        const lines = v.eqs.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => s.replace(/\^\{([^}]*)\}/g, '^($1)')); if (!lines.length) throw new UserErr('أدخل معادلة واحدة على الأقل');
        const fs = lines.map((l) => { if (!l.includes('=')) throw new UserErr(`المعادلة «${l}» تحتاج إلى إشارة =`); return splitEq(l).f; });
        let vs = v.vars.split(/[,\s،]+/).filter(Boolean); if (!vs.length) vs = [...new Set(fs.flatMap(varsOf))].sort(); if (!vs.length) throw new UserErr('لا توجد مجاهيل');
        const out: Block[] = [];
        const fn = fs.map((f) => fnOf(f, vs)); const z = vs.map(() => 0); const c0 = fn.map((f) => f(...z)); const A = fn.map((f) => vs.map((_, j) => f(...z.map((_2, k) => (k === j ? 1 : 0))) - f(...z)));
        let linear = c0.every(Number.isFinite) && A.flat().every(Number.isFinite);
        if (linear) for (let t = 0; t < 4 && linear; t++) { const p = vs.map(() => (Math.random() - 0.5) * 7); fn.forEach((f, i) => { const pred = c0[i] + A[i].reduce((s, a, j) => s + a * p[j], 0); if (Math.abs(f(...p) - pred) > 1e-7 * (1 + Math.abs(pred))) linear = false; }); }
        if (linear) {
          const Mq = A.map((row, i) => [...row.map(qOf), qOf(-c0[i])]); const steps: { title: string; tex: string }[] = []; steps.push({ title: 'المصفوفة الموسّعة [A | b]', tex: texQ(Mq) }); const rr = rrefQ(Mq, steps); const n = vs.length;
          const incons = rr.R.some((row) => row.slice(0, n).every(X.isZero) && !X.isZero(row[n]));
          out.push({ t: 'text', text: `نظام خطي: ${lines.length} معادلة، ${n} مجهول. الطريقة: حذف غاوس–جوردان بكسور دقيقة.`, tone: 'info' });
          if (incons) out.push({ t: 'tex', tex: '\\varnothing', big: true, label: 'النظام متناقض: لا يوجد حل' });
          else if (rr.pivots.length < n) { const free = vs.filter((_, i) => !rr.pivots.includes(i)); const rowsT = vs.map((nmv, i) => { const pi = rr.pivots.indexOf(i); if (pi < 0) return `${nmv}=${nmv}\\ (\\text{حر})`; const row = rr.R[pi]; let t = X.isZero(row[n]) ? '' : qt(row[n]); free.forEach((fv) => { const j = vs.indexOf(fv); const c = X.neg(row[j]); if (!X.isZero(c)) t += `${c.n < 0n ? '-' : t ? '+' : ''}${X.eq1(c.n < 0n ? X.neg(c) : c) ? '' : qt(c.n < 0n ? X.neg(c) : c)}${fv}`; }); return `${nmv}=${t || '0'}`; }); out.push({ t: 'tex', tex: `\\begin{aligned}${rowsT.map((r) => r.replace('=', '&=')).join('\\\\')}\\end{aligned}`, big: true, label: `عدد لانهائي من الحلول (متغيرات حرة: ${free.join('، ')})` }); }
          else { out.push({ t: 'tex', tex: `\\begin{aligned}${vs.map((nmv, i) => `${nmv}&=${qt(rr.R[i][n])}${X.isInt(rr.R[i][n]) ? '' : `\\approx ${tx(X.toNumber(rr.R[i][n]))}`}`).join('\\\\')}\\end{aligned}`, big: true, label: 'الحل الوحيد (دقيق)' }); out.push({ t: 'badge', text: 'حل دقيق =', kind: 'exact' }); }
          out.push({ t: 'steps', title: 'خطوات الحذف الغاوسي–جوردان', steps: steps.slice(0, 30) });
          return out;
        }
        out.push({ t: 'text', text: 'النظام غير خطي.', tone: 'info' });
        // التعويض لمجهولين
        if (vs.length === 2 && fs.length === 2) {
          for (const [a, b] of [[0, 1], [1, 0]]) for (const tv of vs) {
            const other = vs.find((q) => q !== tv)!; const g = isolateFor(fs[a], tv); if (!g) continue;
            const h = substituteSym(fs[b], tv, g); let sol; try { sol = solveEquation(h, other, { angle: 'rad' }); } catch { continue; }
            const rts = (sol.roots || []).filter((r) => Math.abs(r.im) < 1e-12); if (!rts.length) continue;
            const results = rts.map((r) => ({ [other]: r.re, [tv]: evalStr(g, { [other]: r.re }), tex: r.tex })).filter((r) => Number.isFinite(r[tv] as number));
            if (!results.length) continue;
            out.push({ t: 'tex', tex: `\\begin{aligned}${results.map((r, i) => `(${vs.map((q) => `${q}`).join(',')})_{${i + 1}}&=\\left(${vs.map((q) => (q === other ? (rts.find((x) => x.re === r[other])?.tex ?? tx(r[other] as number)) : tx(r[q] as number))).join(',')}\\right)`).join('\\\\')}\\end{aligned}`, big: true, label: 'الحلول بالتعويض' });
            out.push({ t: 'steps', steps: [{ title: `نعزل ${tv} من إحدى المعادلتين`, tex: `${tv}=${sym.texOf(sym.R.parse(g))}` }, { title: `نعوّض في المعادلة الأخرى فنحصل على معادلة في ${other} فقط`, tex: `${sym.texOf(sym.R.parse(h))}=0` }, { title: `نحل المعادلة الناتجة ثم نعوّض رجوعاً`, tex: sol.tex }] });
            out.push({ t: 'badge', text: sol.approx ? 'تقريبي ≈ (الجذور الأخرى عددية)' : 'دقيق في المتغير الأول، والثاني عددي', kind: sol.approx ? 'approx' : 'info' });
            return out;
          }
        }
        const sols = newtonSystem(fs, vs);
        if (!sols.length) { out.push({ t: 'text', text: 'لم يُعثر على حلول حقيقية عددياً (جُرّبت 160 نقطة بداية في [−12,12]). قد لا توجد حلول حقيقية أو تقع خارج هذا المجال.', tone: 'warn' }); return out; }
        out.push({ t: 'table', head: ['#', ...vs, 'أكبر باقٍ'], rows: sols.map((s, i) => [i + 1, ...s.map((x) => nm(x, 10)), Math.max(...fn.map((f) => Math.abs(f(...s)))).toExponential(1)]), title: 'الحلول العددية (نيوتن متعدد المتغيرات)' });
        out.push({ t: 'badge', text: 'حلول تقريبية ≈ — مُتحقَّق منها بالتعويض', kind: 'approx' });
        return out;
      } },
    { id: 'analyze', title: 'دراسة الدالة: المجال والمدى والخصائص', desc: 'المجال والمدى والأصفار والتماثل والدورية والقيم العظمى والصغرى والانعطاف والرتابة وخطوط التقارب ونقاط التقاطع.', fields: [{ key: 'f', label: 'الدالة f(x)', kind: 'expr', def: '(x^2-1)/(x-2)' }],
      examples: [{ label: 'دالة كسرية', values: { f: '(x^2-1)/(x-2)' } }, { label: 'كثيرة حدود', values: { f: 'x^3-3x' } }, { label: 'جذر', values: { f: 'sqrt(4-x^2)' } }, { label: 'لوغاريتم', values: { f: 'ln(x-1)' } }, { label: 'مثلثية', values: { f: 'sin(x)+cos(2x)' } }],
      run: (v) => applyAnalysis(v.f.replace(/\^\{([^}]*)\}/g, '^($1)')) },
    { id: 'intersect', title: 'تقاطع منحنيين / جذور / قيم قصوى', desc: 'نقاط تقاطع دالتين، وجذور دالة، وقيمها العظمى والصغرى ضمن فترة.', fields: [{ key: 'f', label: 'f(x)', kind: 'expr', def: 'x^2' }, { key: 'g', label: 'g(x) (اتركه فارغاً لإيجاد جذور f فقط)', kind: 'expr', def: 'x+2' }, { key: 'lo', label: 'بداية الفترة', def: '-10' }, { key: 'hi', label: 'نهاية الفترة', def: '10' }],
      examples: [{ label: 'x² و x+2', values: { f: 'x^2', g: 'x+2' } }, { label: 'sin و cos', values: { f: 'sin(x)', g: 'cos(x)', lo: '0', hi: '7' } }],
      run: (v) => {
        const lo = num(v.lo, 'البداية'), hi = num(v.hi, 'النهاية'); const f = v.f, g = v.g.trim(); const h = g ? `(${f})-(${g})` : f; const rts = scanRoots(parseExpr(h), 'x', lo, hi, 8000); const fn = fnOf(f);
        const xs = Array.from({ length: 3001 }, (_, i) => lo + (hi - lo) * i / 3000); const ys = xs.map(fn); let mnI = 0, mxI = 0; ys.forEach((y, i) => { if (Number.isFinite(y)) { if (!Number.isFinite(ys[mnI]) || y < ys[mnI]) mnI = i; if (!Number.isFinite(ys[mxI]) || y > ys[mxI]) mxI = i; } });
        return [{ t: 'table', head: ['x', g ? 'f(x)=g(x)' : 'f(x)'], rows: rts.map((x) => [nm(x, 10), nm(fn(x), 10)]), title: g ? 'نقاط التقاطع' : 'الجذور' }, { t: 'kv', title: `القيم القصوى لـ f على [${lo}, ${hi}] (مسح عددي)`, items: [{ k: 'القيمة الصغرى', v: `${nm(ys[mnI], 8)} عند x ≈ ${nm(xs[mnI], 8)}` }, { k: 'القيمة العظمى', v: `${nm(ys[mxI], 8)} عند x ≈ ${nm(xs[mxI], 8)}` }] }, { t: 'plot', spec: { items: [{ type: 'fn', expr: f, label: 'f' }, ...(g ? [{ type: 'fn' as const, expr: g, label: 'g' }] : [])], marks: rts.map((x) => ({ x, y: fn(x), label: '' })), view: undefined }, title: 'الرسم' }, { t: 'badge', text: 'نتائج عددية ≈ بدقة 10⁻¹²', kind: 'approx' }];
      } },
    { id: 'poly', title: 'كثيرات الحدود', desc: 'جذور (حقيقية ومركبة)، قسمة، قاسم مشترك أكبر، تقييم، مشتقة.', fields: [{ key: 'p', label: 'كثير الحدود p(x)', kind: 'expr', def: 'x^4-5x^2+4' }, { key: 'q', label: 'كثير الحدود q(x) (للقسمة وgcd)', kind: 'expr', def: 'x-1' }, { key: 'op', label: 'العملية', kind: 'select', options: [['roots', 'الجذور'], ['div', 'قسمة p على q'], ['gcd', 'القاسم المشترك الأكبر'], ['eval', 'تقييم عند x0'], ['der', 'المشتقة']] }, { key: 'x0', label: 'x0', def: '2' }],
      examples: [{ label: 'جذور من الدرجة 4', values: { p: 'x^4-5x^2+4', op: 'roots' } }, { label: 'قسمة', values: { p: 'x^3-2x^2+x-5', q: 'x-2', op: 'div' } }, { label: 'جذور مركبة', values: { p: 'x^3-1', op: 'roots' } }],
      run: (v) => {
        const pn = parseExpr(v.p), vs = sym.symbolsOf(pn); const x = vs[0] || 'x'; const p = sym.qpoly(pn, x); if (!p) throw new UserErr('p ليس كثير حدود بمعاملات نسبية');
        const out: Block[] = [{ t: 'tex', tex: `p(${x})=${sym.polyTex(p, x)}`, label: 'كثير الحدود' }];
        if (v.op === 'roots') { const sp = sym.solvePolyQ(p); out.push({ t: 'tex', tex: `\\begin{aligned}${sp.roots.map((r, i) => `${x}_{${i + 1}}&${r.exact ? '=' : '\\approx'}${r.tex}${r.mult && r.mult > 1 ? `\\ (\\times${r.mult})` : ''}${r.exact && !/^-?\d+$/.test(r.tex) ? `\\approx ${tx(r.re)}${r.im ? (r.im < 0 ? '-' : '+') + tx(Math.abs(r.im)) + 'i' : ''}` : ''}`).join('\\\\')}\\end{aligned}`, big: true, label: 'الجذور (حقيقية ومركبة)' }); sp.notes.forEach((t) => out.push({ t: 'text', text: t, tone: 'warn' })); out.push({ t: 'badge', text: sp.roots.every((r) => r.exact) ? 'جذور دقيقة =' : 'بعض الجذور تقريبية ≈', kind: sp.roots.every((r) => r.exact) ? 'exact' : 'approx' }); out.push({ t: 'plot', spec: { items: [{ type: 'fn', expr: v.p, label: 'p(x)' }], marks: sp.roots.filter((r) => !r.im).map((r) => ({ x: r.re, y: 0, label: '' })) }, title: 'الرسم' }); }
        else if (v.op === 'der') { const d = derive(v.p, [x]); out.push({ t: 'tex', tex: `p'(${x})=${d.tex}`, big: true }); }
        else if (v.op === 'eval') { const x0 = num(v.x0, 'x0'); out.push({ t: 'tex', tex: `p(${tx(x0)})=${tx(p.reduceRight((s, c) => s * x0 + X.toNumber(c), 0))}`, big: true }); }
        else { const qn = parseExpr(v.q), q = sym.qpoly(qn, x); if (!q || (q.length === 1 && X.isZero(q[0]))) throw new UserErr('q ليس كثير حدود صالحاً أو يساوي صفراً'); if (v.op === 'div') { const [qq, rr] = sym.pdivmod(p, q); out.push({ t: 'tex', tex: `\\frac{${sym.polyTex(p, x)}}{${sym.polyTex(q, x)}}=${sym.polyTex(qq, x)}+\\frac{${sym.polyTex(rr, x)}}{${sym.polyTex(q, x)}}`, big: true, label: 'خارج القسمة والباقي' }); } else { const g = pgcd(p, q); out.push({ t: 'tex', tex: `\\gcd=${sym.polyTex(g, x)}`, big: true }); } }
        return out;
      } },
    { id: 'partial', title: 'الكسور الجزئية', desc: 'تفكيك دالة كسرية إلى كسور جزئية (عوامل خطية نسبية، مع التكرار).', fields: [{ key: 'e', label: 'الدالة الكسرية', kind: 'expr', def: '(3x+5)/((x-1)(x+2))' }], examples: [{ label: '(3x+5)/((x−1)(x+2))', values: { e: '(3x+5)/((x-1)(x+2))' } }, { label: 'عامل مكرر', values: { e: '(x^2+1)/((x-1)^2*(x+1))' } }, { label: 'درجة بسط أكبر', values: { e: '(x^3+2)/(x^2-1)' } }], run: (v) => partialFractions(v.e) },
  ],
};
function pgcd(a: X.Ex[], b: X.Ex[]): X.Ex[] { const z = (p: X.Ex[]) => p.length === 1 && X.isZero(p[0]); while (!z(b)) { const [, r] = sym.pdivmod(a, b); a = b; b = r; } const lc = a[a.length - 1]; return a.map((c) => X.div(c, lc)); }
void qmat; void qnum; void list; void prep; void f10;
export type { Step };
