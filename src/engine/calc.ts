import { parseLatex, emit, freeSyms, mapNode, hasType, subst, PErr, CONSTS, type Node } from './latex';
import * as X from './exact';
import { MathErr, state, mathF, mathB, type Fix } from './mathenv';
import { parseDec, renderDec, decFloat, decBig, fmtFloat, type FmtSettings } from './format';
import { derive, integrateSym, simplifyExpr, solveEquation, gradientOf, divergenceOf, curlOf, laplacianOf, type Step } from './symbolic';
import { CONST_VALUES } from '../data/constants';
import { create, all } from 'mathjs';

export interface EngineSettings extends FmtSettings {
  angle: 'deg' | 'rad' | 'grad';
  exactMode: boolean;
  complexMode: boolean;
  display: 'auto' | 'exact' | 'decimal';
  precisionMode?: 'auto';
}
export interface VarEntry { v?: any; ex?: { n: string; d: string; r: string }; fn?: { params: string[]; body: Node }; label?: string }
export type Vars = Record<string, VarEntry>;
export interface CalcError { code: string; msg: string; detail?: string; fix?: Fix; incomplete?: boolean; pos?: number; fixKind?: string }
export interface CalcOut {
  ok: boolean;
  kind: 'exact' | 'approx' | 'complex' | 'matrix' | 'bool' | 'symbolic' | 'solutions' | 'assign' | 'text' | 'set';
  tex: string;
  alt: { label: string; tex: string }[];
  plain: string;
  approx: boolean;
  method: string;
  notes: string[];
  value?: VarEntry;
  assign?: string;
  error?: CalcError;
  graph?: string;
  steps?: Step[];
  ms: number;
}
export const defaultEngine: EngineSettings = { angle: 'deg', exactMode: true, complexMode: false, display: 'auto', decimals: -1, notation: 'auto', decimalSep: '.', grouping: false, rounding: 'nearest', precision: 15, sig: 12 };

const fracM: any = create(all, { number: 'Fraction' });
const fmtSt = (st: EngineSettings): FmtSettings => ({ ...st, sig: st.precision > 15 ? Math.min(st.precision, 100) : st.sig });

function emptyOut(): CalcOut { return { ok: true, kind: 'approx', tex: '', alt: [], plain: '', approx: false, method: '', notes: [], ms: 0 }; }
function errOut(e: CalcError, ms = 0): CalcOut { return { ...emptyOut(), ok: false, error: e, ms }; }

export function toCalcError(e: any): CalcError {
  if (e instanceof PErr) return { code: e.incomplete ? 'incomplete' : 'syntax', msg: e.message, incomplete: e.incomplete, pos: e.pos, fixKind: e.fixKind };
  if (e instanceof MathErr) return { code: e.code, msg: e.message, detail: e.detail, fix: e.fix };
  const m = String(e?.message || e);
  if (/Dimension mismatch|dimension/i.test(m)) return { code: 'dim', msg: 'أبعاد المصفوفات/المتجهات غير متوافقة مع العملية', detail: 'في الضرب: عدد أعمدة الأولى = عدد صفوف الثانية. في الجمع: يجب تساوي الأبعاد.' };
  if (/determinant is zero|singular/i.test(m)) return { code: 'singular', msg: 'المصفوفة منفردة (محددها = 0) فلا معكوس لها', detail: 'استخدم أداة «حل الأنظمة» أو «الرتبة» في قسم الجبر الخطي.' };
  if (/square matrix/i.test(m)) return { code: 'square', msg: 'هذه العملية تتطلب مصفوفة مربعة' };
  if (/Too few arguments|Too many arguments/i.test(m)) return { code: 'args', msg: 'عدد مُدخلات الدالة غير صحيح', detail: m };
  if (/Unexpected type of argument/i.test(m)) return { code: 'type', msg: 'نوع المُدخلات غير مناسب للعملية (مثل جمع عدد مع مصفوفة أو استخدام قيمة مركبة في دالة حقيقية)' };
  if (/Undefined symbol/i.test(m)) return { code: 'undef', msg: 'رمز غير معرّف: ' + m.replace(/.*Undefined symbol\s*/i, '') };
  if (/Undefined function/i.test(m)) return { code: 'undeffn', msg: 'دالة غير معرّفة: ' + m.replace(/.*Undefined function\s*/i, '') };
  if (/Cannot convert|BigNumber/i.test(m)) return { code: 'type', msg: 'تعذّر تحويل القيمة', detail: m };
  return { code: 'math', msg: 'تعذّر إتمام العملية الحسابية', detail: m };
}

// ---------- أدوات القيم
function exOf(e?: VarEntry['ex']): X.Ex | undefined { return e ? X.mk(BigInt(e.n), BigInt(e.d), BigInt(e.r)) : undefined; }
function exSer(a: X.Ex) { return { n: a.n.toString(), d: a.d.toString(), r: a.r.toString() }; }
function constScope(): Record<string, number> { return CONST_VALUES; }

function buildScope(vars: Vars, m: any, big: boolean, st: EngineSettings): Record<string, any> {
  const sc: Record<string, any> = { ...constScope() };
  if (big) for (const k of Object.keys(sc)) sc[k] = m.bignumber(String(sc[k]));
  for (const [k, v] of Object.entries(vars)) {
    if (v.fn) continue;
    const ex = exOf(v.ex);
    if (ex && X.isRat(ex) && big) { sc[k] = m.bignumber(X.exDecimal(ex, st.precision + 5)); continue; }
    if (ex && ex.r !== 1n && big) { sc[k] = m.bignumber(X.exDecimal(ex, st.precision + 5)); continue; }
    sc[k] = fromVal(v.v, m, big);
  }
  return sc;
}
function fromVal(v: any, m: any, big: boolean): any {
  if (typeof v === 'number') return big ? m.bignumber(v) : v;
  if (v && typeof v === 'object' && 're' in v) return m.complex(v.re, v.im);
  if (Array.isArray(v)) return v.map((x) => fromVal(x, m, big));
  if (typeof v === 'boolean') return v;
  return v;
}
function expandUser(n: Node, vars: Vars, depth = 0): Node {
  if (depth > 20) throw new MathErr('recursion', 'تعريف الدالة يستدعي نفسه بلا نهاية');
  return mapNode(n, (x) => {
    if (x.t === 'call' && x.f.startsWith('user:')) {
      const nm = x.f.slice(5); const fn = vars[nm]?.fn;
      if (!fn) return undefined;
      if (fn.params.length !== x.args.length) throw new MathErr('args', `الدالة ${nm} تتطلب ${fn.params.length} مُدخلات`);
      const map: Record<string, Node> = {}; fn.params.forEach((p, i) => (map[p] = expandUser(x.args[i], vars, depth + 1)));
      return expandUser(subst(fn.body, map), vars, depth + 1);
    }
    return undefined;
  });
}

// ---------- تحويل نتيجة mathjs إلى مخرجات
function isCx(m: any, x: any) { return m.isComplex(x); }
function numTex(x: any, m: any, st: EngineSettings, isBig: boolean) {
  const f = fmtSt(st);
  if (isBig && m.isBigNumber(x)) {
    if (!x.isFinite()) return { tex: x.isNaN() ? '\\text{NaN}' : x.isNegative() ? '-\\infty' : '\\infty', plain: String(x) };
    return renderDec(parseDec(decBig(x, f)), f);
  }
  return fmtFloat(Number(x), f);
}
function cxTex(z: any, m: any, st: EngineSettings, isBig: boolean) {
  const re = numTex(z.re, m, st, false), im = numTex(Math.abs(z.im), m, st, false); void isBig;
  const tiny = (a: number, b: number) => Math.abs(a) < 1e-13 * Math.max(1, Math.abs(b));
  const imIsOne = Math.abs(Math.abs(z.im) - 1) < 1e-13;
  const imTex = imIsOne ? 'i' : `${im.tex}\\,i`, imPl = imIsOne ? 'i' : `${im.plain}i`;
  if (tiny(z.im, z.re)) return { tex: re.tex, plain: re.plain };
  if (tiny(z.re, z.im)) return { tex: `${z.im < 0 ? '-' : ''}${imTex}`, plain: `${z.im < 0 ? '-' : ''}${imPl}` };
  return { tex: `${re.tex}${z.im < 0 ? '-' : '+'}${imTex}`, plain: `${re.plain}${z.im < 0 ? '-' : '+'}${imPl}` };
}
function matTex(arr: any[], m: any, st: EngineSettings, big: boolean): { tex: string; plain: string } {
  const cell = (x: any) => (isCx(m, x) ? cxTex(x, m, st, big) : typeof x === 'boolean' ? { tex: String(x), plain: String(x) } : numTex(x, m, st, big));
  if (!Array.isArray(arr[0])) { const cs = arr.map(cell); return { tex: `\\begin{pmatrix}${cs.map((c) => c.tex).join('\\\\')}\\end{pmatrix}`, plain: '[' + cs.map((c) => c.plain).join(', ') + ']' }; }
  const rows = arr.map((r: any[]) => r.map(cell));
  return { tex: `\\begin{pmatrix}${rows.map((r) => r.map((c) => c.tex).join('&')).join('\\\\')}\\end{pmatrix}`, plain: '[' + rows.map((r) => '[' + r.map((c) => c.plain).join(', ') + ']').join(', ') + ']' };
}
function checkNumber(m: any, x: any, st: EngineSettings): void {
  if (typeof x === 'number' || m.isBigNumber(x)) {
    const n = Number(x);
    if (Number.isNaN(n)) throw new MathErr('nan', 'النتيجة غير معرّفة (NaN)', undefined, 'العملية لا تعطي قيمة حقيقية، مثل 0/0 أو ∞−∞ أو دالة خارج مجالها.');
    if (!Number.isFinite(n)) {
      if (typeof x === 'number') throw new MathErr('inf', n > 0 ? 'النتيجة أكبر من الحد الممثَّل (+∞)' : 'النتيجة أصغر من الحد الممثَّل (−∞)', st.precision <= 15 ? { label: 'ارفع الدقة إلى 60 خانة', action: 'precision', arg: 60 } : undefined, 'قد يكون السبب قسمة على صفر أو أسّاً ضخماً. المجال العشري الأقصى ≈ 1.8×10³⁰⁸.');
    }
  } else if (isCx(m, x)) {
    if (Number.isNaN(x.re) || Number.isNaN(x.im)) throw new MathErr('nan', 'النتيجة غير معرّفة (NaN)');
    if (!Number.isFinite(x.re) || !Number.isFinite(x.im)) throw new MathErr('inf', 'النتيجة لانهائية');
    const sc = Math.max(1, Math.abs(x.re));
    if (!st.complexMode && Math.abs(x.im) > 1e-12 * sc) throw new MathErr('complex_result', 'النتيجة عدد مركّب لأن العملية خارج المجال الحقيقي', { label: 'فعّل الأعداد المركبة', action: 'complex-on' }, 'مثال: √(−4) أو (−8)^0.5 أو ln(−1). في الوضع المركب تظهر النتيجة بالصيغة a+bi.');
  } else if (Array.isArray(x)) x.forEach((e) => checkNumber(m, e, st));
  else if (m.isMatrix(x)) checkNumber(m, x.toArray(), st);
}

// ---------- حسابات التفاضل والتكامل العددية
export function gk15(f: (x: number) => number, a: number, b: number): [number, number] {
  const xgk = [0.991455371120813, 0.949107912342759, 0.864864423359769, 0.741531185599394, 0.586087235467691, 0.405845151377397, 0.207784955007898, 0];
  const wgk = [0.022935322010529, 0.063092092629979, 0.104790010322250, 0.140653259715525, 0.169004726639267, 0.190350578064785, 0.204432940075298, 0.209482141084728];
  const wg = [0.129484966168870, 0.279705391489277, 0.381830050505119, 0.417959183673469];
  const c = (a + b) / 2, h = (b - a) / 2;
  const fc = f(c); let rk = fc * wgk[7], rg = fc * wg[3];
  for (let j = 0; j < 7; j++) {
    const dx = h * xgk[j]; const s = f(c - dx) + f(c + dx); rk += wgk[j] * s;
    if (j % 2 === 1) rg += wg[(j - 1) / 2] * s;
  }
  return [rk * h, Math.abs((rk - rg) * h)];
}
export function integrateNum(f: (x: number) => number, a: number, b: number, tol = 1e-11): { value: number; err: number } {
  if (a === b) return { value: 0, err: 0 };
  let sign = 1; if (a > b) { [a, b] = [b, a]; sign = -1; }
  let g = f;
  if (!isFinite(a) || !isFinite(b)) {
    if (!isFinite(a) && !isFinite(b)) { const h = (t: number) => { const x = t / (1 - t * t); return f(x) * (1 + t * t) / ((1 - t * t) ** 2); }; g = h; a = -1; b = 1; }
    else if (!isFinite(b)) { const a0 = a; const h = (t: number) => { const x = a0 + t / (1 - t); return f(x) / ((1 - t) ** 2); }; g = h; a = 0; b = 1; }
    else { const b0 = b; const h = (t: number) => { const x = b0 - (1 - t) / t; return f(x) / (t * t); }; g = h; a = 0; b = 1; }
  }
  let segs: { a: number; b: number; v: number; e: number }[] = [];
  const N0 = 8; for (let i = 0; i < N0; i++) { const lo = a + (b - a) * i / N0, hi = a + (b - a) * (i + 1) / N0; const [v, e] = gk15(g, lo, hi); segs.push({ a: lo, b: hi, v, e }); }
  for (let it = 0; it < 2500; it++) {
    const tot = segs.reduce((s, x) => s + x.v, 0), err = segs.reduce((s, x) => s + x.e, 0);
    if (err <= Math.max(tol * Math.abs(tot), 1e-14)) break;
    let k = 0; for (let i = 1; i < segs.length; i++) if (segs[i].e > segs[k].e) k = i;
    const s = segs[k]; const mid = (s.a + s.b) / 2;
    if (mid === s.a || mid === s.b) break;
    const [v1, e1] = gk15(g, s.a, mid), [v2, e2] = gk15(g, mid, s.b);
    segs.splice(k, 1, { a: s.a, b: mid, v: v1, e: e1 }, { a: mid, b: s.b, v: v2, e: e2 });
  }
  const value = segs.reduce((s, x) => s + x.v, 0), err = segs.reduce((s, x) => s + x.e, 0);
  if (!isFinite(value)) throw new MathErr('integral_div', 'التكامل غير منتهٍ (يحتوي نقطة شاذة أو يتباعد)');
  return { value: sign * value, err };
}
export function limitNum(f: (x: number) => number, a: number, dir: string | undefined): { value: number; err: number; left?: number; right?: number; inf?: number } {
  const side = (s: number) => {
    if (!isFinite(a)) { // عند اللانهاية: نستقرئ بدلالة u=1/x
      const ts: number[] = []; for (let k = 0; k < 8; k++) ts.push(50 * 2 ** k);
      return { hs: ts.map((t) => 1 / t), ys: ts.map((t) => f(s * t)), inf: true } as any;
    }
    const hs: number[] = []; for (let k = 0; k < 8; k++) hs.push(0.05 / 2 ** k);
    const ys = hs.map((h) => f(a + s * h));
    return { hs, ys };
  };
  const neville = (hs: number[], ys: number[]) => { const T = ys.slice(); const n = ys.length; for (let j = 1; j < n; j++) for (let i = n - 1; i >= j; i--) { const r = hs[i - j] / hs[i]; T[i] = T[i] + (T[i] - T[i - 1]) / (r - 1); } return T[n - 1]; };
  const one = (s: number): { v: number; e: number; inf?: number } => {
    if (!isFinite(a)) {
      const { hs, ys } = side(s) as any; const last = ys[7], prev = ys[6];
      if (ys.some((y: number) => !isFinite(y))) throw new MathErr('limit_undef', 'الدالة غير معرّفة عند القيم الكبيرة');
      if (Math.abs(last) > 1e5 && Math.abs(last) > 1.5 * Math.abs(prev)) return { v: Math.sign(last) * Infinity, e: 0, inf: Math.sign(last) };
      const v1 = neville(hs.slice(0, 7), ys.slice(0, 7)), v2 = neville(hs.slice(1, 8), ys.slice(1, 8));
      return { v: Math.abs(v2) < 1e-11 ? 0 : v2, e: Math.abs(v1 - v2) };
    }
    const { hs, ys } = side(s) as any;
    if (ys.some((y: number) => !isFinite(y))) throw new MathErr('limit_undef', 'الدالة غير معرّفة قرب النقطة');
    const tail = ys[ys.length - 1];
    if (Math.abs(tail) > 1e6 && Math.abs(tail) > 1.5 * Math.abs(ys[ys.length - 2])) return { v: Math.sign(tail) * Infinity, e: 0, inf: Math.sign(tail) };
    const v = neville(hs.slice(0, 6), ys.slice(0, 6)); const v2 = neville(hs.slice(1, 7), ys.slice(1, 7));
    return { v: Math.abs(v2) < 1e-11 ? 0 : v2, e: Math.abs(v - v2) };
  };
  const L = dir === '+' ? null : one(-1), R = dir === '-' ? null : one(1);
  if (!isFinite(a)) { const r = one(a > 0 ? 1 : -1); return { value: r.v, err: r.e, inf: r.inf }; }
  if (L && R) {
    const same = (!isFinite(L.v) && !isFinite(R.v) && L.v === R.v) || (isFinite(L.v) && isFinite(R.v) && Math.abs(L.v - R.v) <= 1e-6 * Math.max(1, Math.abs(L.v)));
    if (!same) return { value: NaN, err: 0, left: L.v, right: R.v };
    return { value: L.v, err: Math.max(L.e, R.e), inf: L.inf };
  }
  const o = (L || R)!; return { value: o.v, err: o.e, inf: o.inf };
}

// ---------- محرّك التقييم
interface Ctx { st: EngineSettings; vars: Vars; big: boolean; notes: string[]; method: Set<string> }

function compileFn(body: Node, v: string, ctx: Ctx): (x: number) => number {
  const red = reduceCalculus(body, ctx);
  const m = mathF(); state.angle = ctx.st.angle; state.complex = false;
  const code = m.compile(emit(red));
  const sc = buildScope(ctx.vars, m, false, ctx.st);
  return (x: number) => { sc[v] = x; const r = code.evaluate(sc); return typeof r === 'number' ? r : Number(r); };
}
function numOfNode(n: Node, ctx: Ctx): number {
  const red = reduceCalculus(n, ctx);
  if (red.t === 'sym' && red.n === 'inf') return Infinity;
  if (red.t === 'neg' && red.a.t === 'sym' && red.a.n === 'inf') return -Infinity;
  const m = mathF(); state.angle = ctx.st.angle; state.complex = false;
  const r = m.evaluate(emit(red), buildScope(ctx.vars, m, false, ctx.st));
  const v = typeof r === 'number' ? r : Number(r);
  if (Number.isNaN(v)) throw new MathErr('type', 'القيمة الحدّية يجب أن تكون عدداً حقيقياً');
  return v;
}
function valNode(x: number | X.Ex): Node {
  if (typeof x === 'number') return { t: 'val', s: x < 0 ? `(${x})` : String(x) };
  const s = X.exDecimal(x, 40);
  return { t: 'val', s: x.n < 0n ? `(${s})` : s, ex: exSer(x) };
}
function reduceCalculus(n: Node, ctx: Ctx): Node {
  return mapNode(n, (x) => {
    if (x.t === 'sum') return reduceSum(x, ctx);
    if (x.t === 'int') {
      if (!x.lo || !x.hi) throw new MathErr('indef_int', 'التكامل غير المحدد يعطي دالة رمزية ولا يمكن استخدامه داخل عملية عددية');
      return reduceInt(x, ctx);
    }
    if (x.t === 'lim') return reduceLim(x, ctx);
    if (x.t === 'deriv') {
      const free = freeSyms(x.body); const vs = new Set(x.vars);
      const rest = [...free].filter((s) => !vs.has(s) && !ctx.vars[s] && !(s in constScope()));
      if (rest.length) throw new MathErr('symbolic_inner', 'المشتقة الرمزية تظهر كنتيجة مستقلة ولا يمكن دمجها قبل تحديد قيم المتغيرات');
      // قيمة المشتقة عند قيم المتغيرات المعرّفة
      const d = derive(emit(subst(x.body, {}), true), x.vars);
      const m = mathF(); state.angle = 'rad';
      const missing = x.vars.filter((v) => !ctx.vars[v]);
      if (missing.length) throw new MathErr('symbolic_inner', 'عيّن قيمة المتغير ' + missing[0] + ' لحساب قيمة المشتقة العددية، أو احسب المشتقة رمزياً وحدها');
      const r = m.evaluate(d.str.replace(/\bln\b/g, 'log'), buildScope(ctx.vars, m, false, ctx.st));
      return valNode(Number(r));
    }
    return undefined;
  });
}
function reduceSum(x: Extract<Node, { t: 'sum' }>, ctx: Ctx): Node {
  const lo = numOfNode(x.lo, ctx), hi = numOfNode(x.hi, ctx);
  if (!Number.isInteger(lo)) throw new MathErr('sum_bounds', 'حدّ المجموع السفلي يجب أن يكون عدداً صحيحاً');
  if (hi === Infinity) {
    const f = compileFn(x.body, x.v, ctx); ctx.method.add('مجموع لانهائي عددي');
    const N = 200000; let s = 0, c = 0, sHalf = 0, last = 0;
    for (let k = lo; k < lo + N; k++) { const t = f(k); if (!isFinite(t)) throw new MathErr('sum_undef', `الحد العام غير معرّف عند ${x.v}=${k}`); const y = t - c; const tt = s + y; c = (tt - s) - y; s = tt; if (k === lo + N / 2 - 1) sHalf = s; last = t; }
    if (Math.abs(last) > 1e-7) throw new MathErr('series_div', 'المتسلسلة متباعدة: الحد العام لا يؤول إلى الصفر (اختبار الحد العام)');
    if (Math.abs(s - sHalf) > 1e-3 * Math.max(1, Math.abs(s))) throw new MathErr('series_div', 'لم يثبت التقارب: المجموع الجزئي ما زال يتغير بوضوح (متباعدة أو بطيئة جداً). استخدم اختبارات التقارب في قسم المتتاليات.');
    ctx.notes.push('مجموع لانهائي: قيمة تقريبية من 200000 حد.');
    ctx.notes.push('__approx');
    return valNode(s);
  }
  if (!Number.isInteger(hi)) throw new MathErr('sum_bounds', 'حدّ المجموع العلوي يجب أن يكون عدداً صحيحاً أو ∞');
  if (hi < lo) return valNode(X.fromInt(x.prod ? 1 : 0));
  if (hi - lo > 2000000) throw new MathErr('sum_big', 'عدد حدود المجموع كبير جداً (الحد الأقصى 2,000,000)');
  // دقيق
  if (ctx.st.exactMode && hi - lo <= 3000) {
    try {
      let acc = X.fromInt(x.prod ? 1 : 0);
      for (let k = lo; k <= hi; k++) {
        const e = X.evalExact(x.body, { vars: { ...exVars(ctx.vars), [x.v]: X.fromInt(k) }, angle: ctx.st.angle, budget: { n: 5000 } });
        acc = x.prod ? X.mul(acc, e) : X.add(acc, e);
      }
      ctx.method.add('حساب دقيق'); return valNode(acc);
    } catch (e) { if (e instanceof MathErr) throw e; /* انتقل للعددي */ }
  }
  const f = compileFn(x.body, x.v, ctx); ctx.method.add('مجموع عددي'); ctx.notes.push('__approx');
  let s = x.prod ? 1 : 0, c = 0;
  for (let k = lo; k <= hi; k++) { const t = f(k); if (!isFinite(t)) throw new MathErr('sum_undef', `الحد العام غير معرّف عند ${x.v}=${k}`); if (x.prod) s *= t; else { const y = t - c; const tt = s + y; c = (tt - s) - y; s = tt; } }
  return valNode(s);
}
function exVars(vars: Vars): Record<string, X.Ex | undefined> { const o: Record<string, X.Ex | undefined> = {}; for (const [k, v] of Object.entries(vars)) { const e = exOf(v.ex); if (e) o[k] = e; } return o; }
function reduceInt(x: Extract<Node, { t: 'int' }>, ctx: Ctx): Node {
  const a = numOfNode(x.lo!, ctx), b = numOfNode(x.hi!, ctx);
  // محاولة المشتقة العكسية الرمزية ثم تقدير عددي للتحقق
  const f = compileFn(x.body, x.v, ctx);
  const r = integrateNum(f, a, b);
  ctx.method.add('تكامل عددي (غاوس–كرونرود التكيفي)');
  ctx.notes.push(`تكامل عددي: الخطأ المقدّر ≈ ${r.err.toExponential(1)}`); ctx.notes.push('__approx');
  try {
    if (isFinite(a) && isFinite(b)) {
      const sym = integrateSym(emit(x.body, true), x.v);
      if (sym) {
        const ex = evalFraction(sym.str, x.v, a, b);
        if (ex) { ctx.method.add('مشتقة عكسية رمزية'); ctx.notes.pop(); ctx.notes.pop(); ctx.notes.push('__exactfrac'); return valNode(ex); }
      }
    }
  } catch { /* تجاهل */ }
  return valNode(r.value);
}
function evalFraction(F: string, v: string, a: number, b: number): X.Ex | null {
  try {
    if (!Number.isInteger(a) && Math.abs(a * 1e6 - Math.round(a * 1e6)) > 1e-9) return null;
    const fa = fracM.evaluate(F, { [v]: fracM.fraction(a) }), fb = fracM.evaluate(F, { [v]: fracM.fraction(b) });
    if (fracM.isFraction(fa) && fracM.isFraction(fb)) { const d = fracM.subtract(fb, fa); return X.mk(BigInt(d.s * d.n), BigInt(d.d)); }
  } catch { /* لا يوجد */ }
  return null;
}
function reduceLim(x: Extract<Node, { t: 'lim' }>, ctx: Ctx): Node {
  const a = numOfNode(x.to, ctx);
  // استبدال مباشر دقيق إن أمكن
  if (isFinite(a) && !x.dir) {
    try { const e = X.evalExact(subst(x.body, { [x.v]: x.to }), { vars: exVars(ctx.vars), angle: ctx.st.angle, budget: { n: 3000 } }); ctx.method.add('استبدال مباشر (الدالة متصلة)'); return valNode(e); } catch (e) { if (e instanceof MathErr && e.code !== 'div0') throw e; }
  }
  const f = compileFn(x.body, x.v, ctx);
  const r = limitNum(f, a, x.dir);
  if (Number.isFinite(r.value) && r.value !== 0 && r.err / Math.abs(r.value) < 1e-6) r.value = Number(r.value.toPrecision(Math.max(6, Math.min(12, Math.floor(-Math.log10(Math.max(r.err / Math.abs(r.value), 1e-13))) - 1))));
  ctx.method.add('نهاية عددية (استقراء ريتشاردسون من الجهتين)');
  if (Number.isNaN(r.value)) throw new MathErr('limit_none', `النهاية غير موجودة: اليمنى = ${fmtFloat(r.right!, ctx.st).plain} واليسرى = ${fmtFloat(r.left!, ctx.st).plain}`);
  ctx.notes.push('__approx');
  return r.inf ? (r.inf > 0 ? { t: 'sym', n: 'inf' } : { t: 'neg', a: { t: 'sym', n: 'inf' } }) as Node : valNode(r.value);
}

// ---------- تقييم عددي رئيسي
function runNumeric(ast: Node, ctx: Ctx): { value: any; m: any; big: boolean } {
  const st = ctx.st;
  const expr = emit(ast);
  const wantBig = st.precision > 15 && !st.complexMode;
  if (wantBig) {
    try {
      const m = mathB(st.precision); state.angle = st.angle; state.complex = st.complexMode;
      const r = m.evaluate(expr, buildScope(ctx.vars, m, true, st));
      if (!m.isComplex(r)) return { value: r, m, big: true };
    } catch (e) { if (e instanceof MathErr) throw e; /* رجوع للعشري */ }
    ctx.notes.push('تعذّرت الدقة العالية لهذا التعبير؛ حُسب بدقة مضاعفة (15 خانة).');
  }
  const m = mathF(); state.angle = st.angle; state.complex = st.complexMode;
  const r = m.evaluate(expr, buildScope(ctx.vars, m, false, st));
  return { value: r, m, big: false };
}

function alternatives(res: CalcOut, ex: X.Ex, st: EngineSettings) {
  const f = fmtSt(st);
  const dig = st.decimals >= 0 ? st.decimals : Math.max(2, (st.precision > 15 ? st.precision : st.sig));
  let dec: string;
  if (st.decimals >= 0) dec = X.exDecimal(ex, Math.min(st.decimals, 300));
  else { const v = Math.abs(X.toNumber(ex)); const E = v === 0 ? 0 : Math.floor(Math.log10(v)); dec = X.exDecimal(ex, Math.max(0, Math.min(2000, dig - 1 - E))); }
  const d = renderDec(parseDec(dec), f);
  return d;
}

function exactOut(ex: X.Ex, ctx: Ctx, isApproxLabel = false): CalcOut {
  const st = ctx.st; const out = emptyOut();
  out.kind = 'exact';
  const dec = alternatives(out, ex, st);
  const exTex = X.exTex(ex);
  const isInteger = X.isInt(ex);
  out.value = { v: X.toNumber(ex), ex: exSer(ex) };
  out.approx = false;
  if (isInteger) {
    const s = X.bigTex(ex.n);
    out.tex = s; out.plain = ex.n.toString();
    const big = ex.n.toString().replace('-', '').length;
    if (big > 15) { const sci = renderDec(parseDec(ex.n.toString().slice(0, 40)), { ...fmtSt(st), notation: 'sci', grouping: false }); out.alt.push({ label: 'علمي', tex: `\\approx ${sci.tex.replace(/10\^\{(\-?\d+)\}/, (_m, e) => `10^{${+e + big - ex.n.toString().slice(0, 40).replace('-', '').length}}`)}` }); }
    if (big > 15) out.notes.push(`عدد صحيح من ${big} خانة — محسوب بدقة كاملة.`);
    return out;
  }
  const rep = X.repeating(ex);
  const preferDec = st.display === 'decimal';
  const decPlain = dec.plain;
  const mixed = X.mixedTex(ex);
  const decIsExact = !!rep && rep.rep === '' ;
  const eqSym = decIsExact ? '=' : '\\approx';
  out.plain = X.exPlain(ex);
  if (preferDec) { out.tex = (decIsExact ? '' : '\\approx ') + dec.tex; out.alt.push({ label: 'كسر / جذر', tex: exTex }); out.approx = !decIsExact; out.plain = (decIsExact ? '' : '≈ ') + decPlain; }
  else { out.tex = exTex; out.alt.push({ label: 'عشري', tex: eqSym + ' ' + dec.tex }); }
  if (rep && rep.rep) out.alt.push({ label: 'عشري دوري', tex: `${rep.sign}${rep.int}{${st.decimalSep === '.' ? '.' : ','}}${rep.nonrep}\\overline{${rep.rep}}` });
  if (mixed && !preferDec) out.alt.push({ label: 'عدد كسري مختلط', tex: mixed });
  else if (mixed) out.alt.push({ label: 'عدد كسري مختلط', tex: mixed });
  void isApproxLabel;
  out.method = ex.r !== 1n ? 'حساب جبري دقيق (جذور)' : 'حساب دقيق بالكسور';
  return out;
}

function valueOut(value: any, m: any, big: boolean, ctx: Ctx): CalcOut {
  const st = ctx.st; const out = emptyOut();
  checkNumber(m, value, st);
  if (typeof value === 'boolean') { out.kind = 'bool'; out.tex = `\\text{${value ? 'true' : 'false'}}`; out.plain = value ? 'صحيح' : 'خاطئ'; out.value = { v: value }; return out; }
  if (typeof value === 'number' || m.isBigNumber(value)) {
    const t = numTex(value, m, st, big); out.kind = 'approx'; out.tex = t.tex; out.plain = t.plain; out.approx = true;
    out.value = { v: Number(value) };
    if (big && m.isBigNumber(value)) { out.value = { v: Number(value), label: value.toString() } as any; }
    return out;
  }
  if (isCx(m, value)) {
    const t = cxTex(value, m, st, false); out.kind = 'complex'; out.tex = t.tex; out.plain = t.plain; out.approx = true; out.value = { v: { re: value.re, im: value.im } };
    const r = Math.hypot(value.re, value.im), th = Math.atan2(value.im, value.re);
    if (Math.abs(value.im) > 1e-13) {
      const rt = fmtFloat(r, st).tex, tt = fmtFloat(th, st).tex;
      out.alt.push({ label: 'قطبي (راديان)', tex: `${rt}\\,e^{${tt}\\,i}` });
      const thd = st.angle === 'deg' ? th * 180 / Math.PI : st.angle === 'grad' ? th * 200 / Math.PI : th;
      out.alt.push({ label: `قطبي (${st.angle === 'deg' ? 'درجات' : st.angle === 'grad' ? 'جراد' : 'راديان'})`, tex: `${rt}\\angle ${fmtFloat(thd, st).tex}${st.angle === 'deg' ? '^{\\circ}' : ''}` });
    }
    return out;
  }
  const arr = Array.isArray(value) ? value : m.isMatrix(value) ? value.toArray() : null;
  if (arr) {
    const t = matTex(arr, m, st, big); out.kind = 'matrix'; out.tex = t.tex; out.plain = t.plain; out.approx = false;
    const flat = arr.flat(); out.value = { v: arr.map((r: any) => (Array.isArray(r) ? r.map((e: any) => (m.isComplex(e) ? { re: e.re, im: e.im } : Number(e))) : Number(r))) };
    if (flat.length > 0 && flat.some((e: any) => typeof e === 'number' && !Number.isInteger(e))) out.approx = true;
    return out;
  }
  if (value && typeof value === 'object' && 'entries' in value && Array.isArray(value.entries)) return valueOut(value.entries[value.entries.length - 1], m, big, ctx);
  out.kind = 'text'; out.tex = `\\text{${String(value)}}`; out.plain = String(value); return out;
}

function setOps(ast: Node, ctx: Ctx): CalcOut | null {
  const isSet = (n: Node) => n.t === 'set' || (n.t === 'bin' && ['cup', 'cap', 'setminus', 'triangle'].includes(n.op));
  const top = ast.t === 'cmp' ? ast : ast;
  const toSet = (n: Node): number[] => {
    if (n.t === 'set') return [...new Set(n.items.map((i) => numOfNode(i, ctx)))].sort((a, b) => a - b);
    if (n.t === 'bin' && n.op === 'cup') { const a = toSet(n.a), b = toSet(n.b); return [...new Set([...a, ...b])].sort((x, y) => x - y); }
    if (n.t === 'bin' && n.op === 'cap') { const b = new Set(toSet(n.b)); return toSet(n.a).filter((x) => b.has(x)); }
    if (n.t === 'bin' && n.op === 'setminus') { const b = new Set(toSet(n.b)); return toSet(n.a).filter((x) => !b.has(x)); }
    if (n.t === 'bin' && n.op === 'triangle') { const a = toSet(n.a), b = toSet(n.b); const sa = new Set(a), sb = new Set(b); return [...a.filter((x) => !sb.has(x)), ...b.filter((x) => !sa.has(x))].sort((x, y) => x - y); }
    throw new MathErr('set', 'عملية المجموعات تتطلب أقواساً مجموعاتية { } على الطرفين');
  };
  const out = emptyOut(); const fs = (a: number[]) => `\\left\\{${a.map((x) => fmtFloat(x, ctx.st).tex).join(',')}\\right\\}`;
  if (isSet(top)) { const s = toSet(top); out.kind = 'set'; out.tex = s.length ? fs(s) : '\\varnothing'; out.plain = '{' + s.join(', ') + '}'; out.method = 'عمليات المجموعات'; return out; }
  if (top.t === 'cmp' && ['in', 'notin', 'subset', 'subseteq', 'supset', 'supseteq'].includes(top.op)) {
    let r: boolean; const B = toSet(top.b);
    if (top.op === 'in' || top.op === 'notin') { const x = numOfNode(top.a, ctx); r = B.includes(x); if (top.op === 'notin') r = !r; }
    else { const A = toSet(top.a); const sup = top.op.startsWith('sup'); const [S, T] = sup ? [B, A] : [A, B]; const strict = top.op === 'subset' || top.op === 'supset'; r = S.every((x) => T.includes(x)) && (!strict || S.length < T.length); }
    out.kind = 'bool'; out.tex = `\\text{${r ? 'true' : 'false'}}`; out.plain = r ? 'صحيح' : 'خاطئ'; out.method = 'منطق المجموعات'; return out;
  }
  return null;
}

function hasSetOps(n: Node): boolean { return hasType(n, ['set']) || (n.t === 'bin' && ['cup', 'cap', 'setminus', 'triangle'].includes(n.op)) || (n.t === 'cmp' && ['in', 'notin', 'subset', 'subseteq', 'supset', 'supseteq'].includes(n.op)); }

function hasSymbol(n: Node, name: string): boolean { let f = false; mapNode(n, (x) => { if (x.t === 'sym' && x.n === name) f = true; return undefined; }); return f; }
function isDefined(name: string, vars: Vars) { return !!vars[name] || name in constScope(); }

export function evaluate(latex: string, st: EngineSettings, vars: Vars): CalcOut {
  if (/\\pm(?![a-z])/.test(latex)) {
    const a = evaluate(latex.replace(/\\pm(?![a-z])/, '+'), st, vars), b = evaluate(latex.replace(/\\pm(?![a-z])/, '-'), st, vars);
    if (!a.ok) return a; if (!b.ok) return b;
    const o = { ...a, kind: 'solutions' as const, tex: `\\begin{aligned}&${a.tex}\\\\&${b.tex}\\end{aligned}`, plain: a.plain + ' ; ' + b.plain, alt: [], notes: [...a.notes, 'الرمز ± يعطي قيمتين: قيمة بالجمع وقيمة بالطرح.'], value: undefined, approx: a.approx || b.approx };
    return o;
  }
  const t0 = performance.now();
  const ctx: Ctx = { st, vars, big: false, notes: [], method: new Set() };
  try {
    const res = evaluateInner(latex, ctx);
    res.ms = performance.now() - t0;
    const approxFlag = res.notes.includes('__approx'); const fr = res.notes.includes('__exactfrac');
    res.notes = res.notes.filter((n) => !n.startsWith('__'));
    if (approxFlag) res.approx = true;
    if (fr) res.approx = false;
    if (!res.method) res.method = [...ctx.method].join(' + ') || (res.approx ? 'حساب عددي' : '');
    else if (ctx.method.size) res.method += ' + ' + [...ctx.method].join(' + ');
    res.notes.unshift(...[]);
    return res;
  } catch (e) {
    return errOut(toCalcError(e), performance.now() - t0);
  }
}

function evaluateInner(latex: string, ctx: Ctx): CalcOut {
  const { st, vars } = ctx;
  let ast = parseLatex(latex);
  ast = expandUser(ast, vars);
  if (!ctx.st.complexMode && hasSymbol(ast, 'i')) { ctx.st = { ...ctx.st, complexMode: true }; ctx.notes.push('استُخدمت الأعداد المركبة تلقائياً لأن التعبير يحتوي الوحدة التخيلية i.'); }
  // تعريف دالة: f(x)=...
  if (ast.t === 'cmp' && ast.op === '=' && ast.a.t === 'call' && ast.a.f.startsWith('user:') && ast.a.args.every((a) => a.t === 'sym')) {
    const name = ast.a.f.slice(5); const params = ast.a.args.map((a) => (a as any).n);
    const raw0 = parseLatex(latex);
    const body = (raw0 as any).b as Node;
    const out = emptyOut(); out.kind = 'assign'; out.assign = name; out.value = { fn: { params, body } };
    out.tex = `${name}\\left(${params.join(',')}\\right)\\ \\text{معرّفة}`; out.plain = `${name}(${params.join(',')}) معرّفة`; out.method = 'تعريف دالة';
    out.graph = emit(body, true); return out;
  }
  // إسناد: A = تعبير
  if (ast.t === 'cmp' && ast.op === '=' && ast.a.t === 'sym' && !CONSTS.has(ast.a.n) && ast.a.n !== 'Ans') {
    const rhsFree = [...freeSyms(ast.b)].filter((s) => !isDefined(s, vars));
    if (!rhsFree.length && !hasType(ast.b, ['int']) || (!rhsFree.length)) {
      const inner = evaluateNode(ast.b, ctx);
      inner.assign = ast.a.n; inner.method = 'تخزين في المتغير ' + ast.a.n; inner.notes.push(`تم تخزين القيمة في المتغير ${ast.a.n}.`);
      inner.tex = `${ast.a.n}=${inner.tex}`; inner.plain = `${ast.a.n} = ${inner.plain}`;
      return inner;
    }
  }
  return evaluateNode(ast, ctx);
}

function evaluateNode(ast: Node, ctx: Ctx): CalcOut {
  const { st, vars } = ctx;
  // مجموعات
  if (hasSetOps(ast)) { const r = setOps(ast, ctx); if (r) return r; }
  // نابلا: تدرج، تباعد، دوران، لابلاسيان
  if (ast.t === 'nabla') return nablaOut(ast, ctx);
  // مشتقة رمزية
  if (ast.t === 'deriv') {
    const free = [...freeSyms(ast.body)].filter((s) => !isDefined(s, vars) || ast.vars.includes(s));
    const ps = mapNode(ast.body, (x) => (x.t === 'sym' && vars[x.n]?.v !== undefined && typeof vars[x.n].v === 'number' && !(ast as any).vars.includes(x.n) ? valNode(vars[x.n].v) : undefined));
    const d = derive(emit(ps, true), ast.vars);
    const out = emptyOut(); out.kind = 'symbolic'; out.tex = d.tex; out.plain = d.str; out.method = 'اشتقاق رمزي'; out.graph = free.length === 1 ? d.str : undefined; out.steps = d.steps;
    if (st.angle !== 'rad') out.notes.push('الاشتقاق الرمزي للدوال المثلثية يفترض الراديان.');
    return out;
  }
  // تكامل غير محدد
  if (ast.t === 'int' && (!ast.lo || !ast.hi)) {
    const body = mapNode(ast.body, (x) => (x.t === 'sym' && x.n !== (ast as any).v && vars[x.n] && typeof vars[x.n].v === 'number' ? valNode(vars[x.n].v) : undefined));
    const r = integrateSym(emit(body, true), ast.v);
    if (!r) throw new MathErr('no_closed_form', 'لا يوجد حل رمزي مغلق لهذا التكامل بالطرق المتاحة', undefined, 'جرّب تكاملاً محدداً بحدود (يُحسب عددياً)، أو غيّر الصيغة بالتعويض/التجزئة يدوياً. التكامل المحدد يعمل عددياً بدقة عالية.');
    const out = emptyOut(); out.kind = 'symbolic'; out.tex = r.tex + '+C'; out.plain = r.str + ' + C'; out.method = 'مشتقة عكسية رمزية'; out.steps = r.steps; out.graph = r.str;
    return out;
  }
  // معادلات
  if (ast.t === 'cmp' && (ast.op === '=') && ![...freeSyms(ast)].every((s) => isDefined(s, vars))) return equationOut(ast, ctx);
  if (ast.t === 'cmp' && (['<', '>', '<=', '>='].includes(ast.op)) && ![...freeSyms(ast)].every((s) => isDefined(s, vars))) return inequalityOut(ast, ctx);
  // رمزي (متغيرات حرة)
  const free = [...freeSyms(ast)].filter((s) => !isDefined(s, vars));
  if (free.length && !(ast.t === 'cmp')) {
    const sub = mapNode(ast, (x) => (x.t === 'sym' && vars[x.n]?.v !== undefined && typeof vars[x.n].v === 'number' ? valNode(vars[x.n].v) : undefined));
    const red = reduceCalculusSym(sub, ctx);
    const r = simplifyExpr(emit(red, true));
    const out = emptyOut(); out.kind = 'symbolic'; out.tex = r.tex; out.plain = r.str; out.method = 'تبسيط رمزي'; out.graph = free.length === 1 || (free.length <= 2) ? r.str : undefined;
    out.notes.push(`التعبير يحتوي على متغيرات غير معرّفة (${free.join('، ')}) لذلك عُرض مبسّطاً رمزياً. عيّن قيمة لها لحسابه عددياً (مثال: ${free[0]}=2).`);
    return out;
  }
  // محاولة دقيقة
  const hasCalc = hasType(ast, ['sum', 'int', 'lim', 'deriv']);
  if (st.exactMode && !hasCalc && ast.t !== 'cmp' && !hasType(ast, ['mat', 'tuple', 'cases', 'norm'])) {
    try {
      const ex = X.evalExact(ast, { vars: exVars(vars), angle: st.angle, budget: { n: 20000 } });
      if (X.isRat(ex) || ex.r !== 1n) return exactOut(ex, ctx);
    } catch (e) { if (e instanceof MathErr) throw e; }
  }
  const red = hasCalc ? reduceCalculus(ast, ctx) : ast;
  if (hasCalc) {
    // قد يعطي المجموع الدقيق قيمة دقيقة كاملة
    try {
      const ex = X.evalExact(red, { vars: exVars(vars), angle: st.angle, budget: { n: 20000 } });
      if (ex && !ctx.notes.includes('__approx')) { const o = exactOut(ex, ctx); return o; }
    } catch (e) { if (e instanceof MathErr) throw e; }
  }
  const infSign = red.t === 'sym' && red.n === 'inf' ? 1 : red.t === 'neg' && red.a.t === 'sym' && red.a.n === 'inf' ? -1 : 0;
  if (infSign) { const o = emptyOut(); o.kind = 'approx'; o.approx = true; o.tex = infSign > 0 ? '+\\infty' : '-\\infty'; o.plain = infSign > 0 ? '+∞' : '-∞'; o.method = 'نهاية عددية'; o.notes.push('النهاية غير منتهية: الدالة تتزايد/تتناقص بلا حدّ.'); return o; }
  const { value, m, big } = runNumeric(red, ctx);
  const out = valueOut(value, m, big, ctx);
  if (big) out.method = `حساب بدقة ${st.precision} خانة`;
  out.notes.push(...ctx.notes);
  ctx.notes = [];
  const fx = [...freeSyms(ast)]; void fx;
  if (hasCalc && !out.notes.includes('__approx') && out.kind === 'approx' && !ctx.notes.includes('__exactfrac')) out.approx = true;
  if (ctx.method.size === 0 && out.kind === 'approx') out.method = big ? out.method : 'حساب عددي بدقة مضاعفة';
  if (out.kind === 'approx' && !big && Number.isInteger(Number(value)) && Math.abs(Number(value)) > 2 ** 53) out.notes.push('العدد أكبر من 2⁵³ فقد يفقد الدقة؛ استخدم أعداداً صحيحة أو ارفع الدقة.');
  return out;
}
function reduceCalculusSym(n: Node, ctx: Ctx): Node {
  // في المسار الرمزي نسمح بالمجموع/التكامل ذي الحدود العددية فقط
  if (hasType(n, ['sum', 'int', 'lim'])) return reduceCalculus(n, ctx);
  return n;
}
function nablaOut(ast: Extract<Node, { t: 'nabla' }>, ctx: Ctx): CalcOut {
  const out = emptyOut(); out.kind = 'symbolic'; out.approx = false;
  const body = (n: Node) => emit(n, true);
  let r: { tex: string; str: string };
  if (ast.kind === 'grad') r = gradientOf(body(ast.a));
  else if (ast.kind === 'lap') r = laplacianOf(body(ast.a));
  else { if (ast.a.t !== 'tuple' && !(ast.a.t === 'mat')) throw new MathErr('vector_needed', 'اكتب المجال المتجهي كمتجه، مثل (x²,y²,z²) أو مصفوفة عمودية'); const comps = ast.a.t === 'tuple' ? ast.a.items : (ast.a as any).rows.map((r: Node[]) => r[0]); const strs = comps.map(body); r = ast.kind === 'div' ? divergenceOf(strs) : curlOf(strs); }
  out.tex = r.tex; out.plain = r.str; out.method = ast.kind === 'grad' ? 'التدرج ∇f' : ast.kind === 'div' ? 'التباعد ∇·F' : ast.kind === 'curl' ? 'الدوران ∇×F' : 'لابلاسيان ∇²f';
  return out;
}
function pickVar(ast: Node, ctx: Ctx): string {
  const free = [...freeSyms(ast)].filter((s) => !isDefined(s, ctx.vars));
  if (free.length === 1) return free[0];
  if (free.includes('x')) return 'x';
  if (free.length > 1) throw new MathErr('multivar', `المعادلة تحتوي على ${free.length} مجاهيل (${free.join('، ')})`, undefined, 'استخدم قسم «الجبر» لحل أنظمة المعادلات أو الحل بالنسبة لمتغير محدد، أو عيّن قيماً للمجاهيل الأخرى.');
  return free[0];
}
function equationOut(ast: Extract<Node, { t: 'cmp' }>, ctx: Ctx): CalcOut {
  const v = pickVar(ast, ctx);
  const sub = (n: Node) => mapNode(n, (x) => (x.t === 'sym' && x.n !== v && vars0(ctx)[x.n] !== undefined && typeof vars0(ctx)[x.n].v === 'number' ? valNode(vars0(ctx)[x.n].v) : undefined));
  const f = `(${emit(sub(ast.a), true)}) - (${emit(sub(ast.b), true)})`;
  const sol = solveEquation(f, v, { angle: ctx.st.angle });
  const out = emptyOut(); out.kind = 'solutions'; out.method = sol.method; out.steps = sol.steps; out.notes = sol.notes.slice();
  out.tex = sol.tex; out.plain = sol.plain; out.approx = sol.approx; out.graph = f;
  out.alt = sol.alt || [];
  return out;
}
function vars0(ctx: Ctx) { return ctx.vars; }
function inequalityOut(ast: Extract<Node, { t: 'cmp' }>, ctx: Ctx): CalcOut {
  const v = pickVar(ast, ctx);
  const f = `(${emit(ast.a, true)}) - (${emit(ast.b, true)})`;
  const sol = solveEquation(f, v, { angle: ctx.st.angle, ineq: ast.op as any });
  const out = emptyOut(); out.kind = 'solutions'; out.method = sol.method; out.tex = sol.tex; out.plain = sol.plain; out.approx = sol.approx; out.notes = sol.notes.slice(); out.steps = sol.steps; out.graph = f;
  return out;
}

export { exSer, exOf };
export const _t = { decFloat };
