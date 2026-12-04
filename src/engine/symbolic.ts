// الحساب الرمزي: اشتقاق، تكامل، تبسيط، حل معادلات (دقيق ثم عددي)
import { create, all } from 'mathjs';
import * as X from './exact';
import { fmtFloat } from './format';

const R: any = create(all, {});
const fracM: any = create(all, { number: 'Fraction' });
export interface Step { title: string; tex?: string; note?: string }

const SF = { decimals: -1, notation: 'auto', decimalSep: '.', grouping: false, rounding: 'nearest', precision: 15, sig: 10 } as any;
export const f10 = (x: number) => fmtFloat(x, SF).tex;

export function texOf(node: any): string {
  let t = node.toTex({ parenthesis: 'auto', implicit: 'hide' });
  t = t.replace(/\{\s+/g, '{').replace(/\\mathrm\{(abs)\}/g, '\\operatorname{$1}');
  t = t.replace(/(\d)\s*\\cdot\s*([a-zA-Z\\(])/g, '$1$2').replace(/~/g, '\\,');
  return t;
}
export function parseE(s: string): any { return R.parse(s); }
function nodeStr(n: any) { return n.toString({ parenthesis: 'auto', implicit: 'hide' }); }
const hasSym = (n: any, v: string) => { let f = false; n.traverse((x: any) => { if (x.isSymbolNode && x.name === v) f = true; }); return f; };
const symbolsOf = (n: any): string[] => { const s = new Set<string>(); n.traverse((x: any, _p: string, par: any) => { if (x.isSymbolNode && !(par && par.isFunctionNode && par.fn === x)) { if (!['pi', 'e', 'i', 'Infinity', 'true', 'false'].includes(x.name)) s.add(x.name); } }); return [...s]; };
const C = (v: number | string) => R.parse(String(v));
const strip = (n: any): any => (n.isParenthesisNode ? strip(n.content) : n.map((c: any) => strip(c)));
const P = (s: string): any => strip(R.parse(s));
function evalAt(n: any, sc: Record<string, any>): number { try { const r = n.evaluate(sc); return typeof r === 'number' ? r : Number.NaN; } catch { return NaN; } }

export function simplifyExpr(str: string): { str: string; tex: string } {
  let n: any; try { n = R.simplify(str); } catch { n = P(str); }
  try { const q = rationalCancel(n); if (q) n = q; } catch { /* */ }
  return { str: nodeStr(n), tex: texOf(n) };
}

// ---------- كثيرات حدود بمعاملات نسبية
type Q = X.Ex;
const Q0 = X.fromInt(0), Q1 = X.fromInt(1);
function trim(p: Q[]) { while (p.length > 1 && X.isZero(p[p.length - 1])) p.pop(); return p; }
function padd(a: Q[], b: Q[]): Q[] { const r: Q[] = []; for (let i = 0; i < Math.max(a.length, b.length); i++) r.push(X.add(a[i] || Q0, b[i] || Q0)); return trim(r); }
function pneg(a: Q[]): Q[] { return a.map(X.neg); }
function pmul(a: Q[], b: Q[]): Q[] { const r: Q[] = Array(a.length + b.length - 1).fill(Q0); for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) r[i + j] = X.add(r[i + j], X.mul(a[i], b[j])); return trim(r); }
function qOfNumber(x: number): Q { const f = fracM.fraction(x); return X.mk(BigInt(f.s * f.n), BigInt(f.d)); }
export function qpoly(n: any, v: string): Q[] | null {
  try {
    if (n.isConstantNode) { if (typeof n.value !== 'number') return null; return [qOfNumber(n.value)]; }
    if (n.isSymbolNode) { if (n.name === v) return [Q0, Q1]; return null; }
    if (n.isParenthesisNode) return qpoly(n.content, v);
    if (n.isOperatorNode) {
      const a = n.args;
      if (n.fn === 'unaryMinus') { const p = qpoly(a[0], v); return p && pneg(p); }
      if (n.fn === 'unaryPlus') return qpoly(a[0], v);
      if (a.length === 2) {
        const p = qpoly(a[0], v);
        if (n.fn === 'pow') {
          if (!p) return null; const e = a[1]; const ev = e.isConstantNode ? e.value : (e.isOperatorNode && e.fn === 'unaryMinus' && e.args[0].isConstantNode ? -e.args[0].value : NaN);
          if (!Number.isInteger(ev) || ev < 0 || ev > 60) return null; let r: Q[] = [Q1]; for (let i = 0; i < ev; i++) r = pmul(r, p); return r;
        }
        const q = qpoly(a[1], v);
        if (!p || !q) return null;
        if (n.fn === 'add') return padd(p, q);
        if (n.fn === 'subtract') return padd(p, pneg(q));
        if (n.fn === 'multiply') return pmul(p, q);
        if (n.fn === 'divide') { if (q.length !== 1 || X.isZero(q[0])) return null; return p.map((c) => X.div(c, q[0])); }
      }
    }
  } catch { return null; }
  return null;
}
// بسط ومقام: يعيد [num,den] كثيرتَي حدود إن كان التعبير دالة كسرية
function ratFn(n: any, v: string): [Q[], Q[]] | null {
  const direct = qpoly(n, v); if (direct) return [direct, [Q1]];
  if (n.isParenthesisNode) return ratFn(n.content, v);
  if (n.isOperatorNode) {
    const a = n.args;
    if (n.fn === 'unaryMinus') { const r = ratFn(a[0], v); return r && [pneg(r[0]), r[1]]; }
    if (a.length === 2) {
      if (n.fn === 'pow') {
        const e = a[1]; const ev = e.isConstantNode ? e.value : (e.isOperatorNode && e.fn === 'unaryMinus' && e.args[0].isConstantNode ? -e.args[0].value : NaN);
        const r = ratFn(a[0], v); if (!r || !Number.isInteger(ev) || Math.abs(ev) > 30) return null;
        let num: Q[] = [Q1], den: Q[] = [Q1]; for (let i = 0; i < Math.abs(ev); i++) { num = pmul(num, r[0]); den = pmul(den, r[1]); }
        return ev >= 0 ? [num, den] : [den, num];
      }
      const p = ratFn(a[0], v), q = ratFn(a[1], v); if (!p || !q) return null;
      if (n.fn === 'add') return [padd(pmul(p[0], q[1]), pmul(q[0], p[1])), pmul(p[1], q[1])];
      if (n.fn === 'subtract') return [padd(pmul(p[0], q[1]), pneg(pmul(q[0], p[1]))), pmul(p[1], q[1])];
      if (n.fn === 'multiply') return [pmul(p[0], q[0]), pmul(p[1], q[1])];
      if (n.fn === 'divide') return [pmul(p[0], q[1]), pmul(p[1], q[0])];
    }
  }
  return null;
}
function pdivmod(a: Q[], b: Q[]): [Q[], Q[]] {
  let r = a.slice(); const q: Q[] = Array(Math.max(1, a.length - b.length + 1)).fill(Q0);
  while (r.length >= b.length && !(r.length === 1 && X.isZero(r[0]))) {
    const k = r.length - b.length; const c = X.div(r[r.length - 1], b[b.length - 1]); q[k] = c;
    for (let i = 0; i < b.length; i++) r[i + k] = X.sub(r[i + k], X.mul(c, b[i]));
    r = trim(r.slice(0, r.length - 1).length ? r.slice(0, r.length - 1) : [Q0]);
    if (r.length < b.length) break;
  }
  return [trim(q), trim(r.length ? r : [Q0])];
}
function pgcd(a: Q[], b: Q[]): Q[] { while (!(b.length === 1 && X.isZero(b[0]))) { const [, r] = pdivmod(a, b); a = b; b = r; } const lc = a[a.length - 1]; return a.map((c) => X.div(c, lc)); }
const qTex = (q: Q) => X.exTex(q);
export function polyTex(p: Q[], v: string): string {
  let s = '';
  for (let i = p.length - 1; i >= 0; i--) {
    const c = p[i]; if (X.isZero(c) && p.length > 1) continue;
    const neg = c.n < 0n; const ac = neg ? X.neg(c) : c; const one = X.isInt(ac) && ac.n === 1n;
    const body = i === 0 ? qTex(ac) : (one ? '' : (X.isInt(ac) ? qTex(ac) : `\\left(${qTex(ac)}\\right)`)) + (i === 1 ? v : `${v}^{${i}}`);
    s += (s ? (neg ? '-' : '+') : (neg ? '-' : '')) + body;
  }
  return s || '0';
}
function polyToNode(p: Q[], v: string): any {
  let s = '';
  for (let i = p.length - 1; i >= 0; i--) {
    const c = p[i]; if (X.isZero(c) && p.length > 1) continue;
    const cs2 = X.isInt(c) ? (c.n < 0n ? `(${c.n})` : `${c.n}`) : `(${c.n}/${c.d})`;
    s += `${s ? '+' : ''}${i === 0 ? cs2 : i === 1 ? `${cs2}*${v}` : `${cs2}*${v}^${i}`}`;
  }
  const nd = P(s || '0'); try { return R.simplify(nd); } catch { return nd; }
}
function rationalCancel(n: any): any | null {
  const vs = symbolsOf(n); if (vs.length !== 1) return null;
  const v = vs[0]; const r = ratFn(n, v); if (!r) return null;
  let [num, den] = r;
  if (den.length === 1) { const d = den[0]; return polyToNode(num.map((c) => X.div(c, d)), v); }
  if (num.length === 1 && X.isZero(num[0])) return P('0');
  const g = pgcd(num.slice(), den.slice());
  if (g.length > 1) { num = pdivmod(num, g)[0]; den = pdivmod(den, g)[0]; }
  const lc = den[den.length - 1]; num = num.map((c) => X.div(c, lc)); den = den.map((c) => X.div(c, lc));
  if (den.length === 1) return polyToNode(num, v);
  return P(`(${nodeStr(polyToNode(num, v))})/(${nodeStr(polyToNode(den, v))})`);
}

// ---------- جذور كثيرات الحدود
export interface Root { tex: string; re: number; im: number; exact: boolean; mult?: number }
function divisors(n: bigint): bigint[] {
  n = n < 0n ? -n : n; const out: bigint[] = [];
  if (n === 0n) return [1n];
  if (n > 10n ** 12n) return [];
  for (let i = 1n; i * i <= n; i++) if (n % i === 0n) { out.push(i); if (i * i !== n) out.push(n / i); }
  return out;
}
function lcmB(a: bigint, b: bigint) { return (a / X.bgcd(a, b)) * b; }
function evalQ(p: Q[], x: Q): Q { let r = Q0; for (let i = p.length - 1; i >= 0; i--) r = X.add(X.mul(r, x), p[i]); return r; }
function deflate(p: Q[], r: Q): Q[] { const n = p.length - 1; const q: Q[] = Array(n).fill(Q0); let carry = Q0; for (let i = n; i >= 1; i--) { carry = X.add(p[i], X.mul(carry, r)); q[i - 1] = carry; } return q; }
export function polyRootsNumeric(coeffs: number[]): { re: number; im: number }[] {
  const c = coeffs.slice(); while (c.length > 1 && c[c.length - 1] === 0) c.pop();
  const n = c.length - 1; if (n < 1) return [];
  const a = c.map((x) => x / c[n]);
  const roots: [number, number][] = []; const rad = 1 + Math.max(...a.slice(0, n).map(Math.abs));
  for (let k = 0; k < n; k++) { const ang = (2 * Math.PI * k) / n + 0.4; roots.push([rad * 0.5 * Math.cos(ang), rad * 0.5 * Math.sin(ang)]); }
  const mulc = (x: number[], y: number[]) => [x[0] * y[0] - x[1] * y[1], x[0] * y[1] + x[1] * y[0]];
  const divc = (x: number[], y: number[]) => { const d = y[0] * y[0] + y[1] * y[1]; return [(x[0] * y[0] + x[1] * y[1]) / d, (x[1] * y[0] - x[0] * y[1]) / d]; };
  for (let it = 0; it < 500; it++) {
    let delta = 0;
    for (let i = 0; i < n; i++) {
      let pv: number[] = [a[n], 0]; // Horner
      pv = [1, 0]; for (let j = n - 1; j >= 0; j--) { pv = mulc(pv, roots[i]); pv = [pv[0] + a[j], pv[1]]; }
      let den = [1, 0]; for (let j = 0; j < n; j++) if (j !== i) den = mulc(den, [roots[i][0] - roots[j][0], roots[i][1] - roots[j][1]]);
      if (den[0] === 0 && den[1] === 0) den = [1e-12, 0];
      const d = divc(pv, den); roots[i] = [roots[i][0] - d[0], roots[i][1] - d[1]]; delta = Math.max(delta, Math.hypot(d[0], d[1]));
    }
    if (delta < 1e-15 * rad) break;
  }
  return roots.map(([re, im]) => ({ re: Math.abs(re) < 1e-12 * rad ? 0 : re, im: Math.abs(im) < 1e-10 * rad && Math.abs(im) < 1e-9 ? 0 : im }));
}
function quadRoots(a: Q, b: Q, c: Q): Root[] {
  const D = X.sub(X.mul(b, b), X.mul(X.fromInt(4), X.mul(a, c)));
  const two_a = X.mul(X.fromInt(2), a); const nb = X.neg(b);
  if (D.n === 0n) { const r = X.div(nb, two_a); return [{ tex: qTex(r), re: X.toNumber(r), im: 0, exact: true, mult: 2 }]; }
  if (D.n > 0n) {
    try {
      const s = X.sqrtEx(D);
      if (s.r === 1n) { const r1 = X.div(X.add(nb, s), two_a), r2 = X.div(X.sub(nb, s), two_a); return [r1, r2].map((r) => ({ tex: qTex(r), re: X.toNumber(r), im: 0, exact: true })).sort((x, y) => x.re - y.re); }
      // (−b ± k√m)/(2a)
      const mk = (sg: number) => {
        const num = sg > 0 ? `${X.exTex(nb)}+${X.exTex(s)}` : `${X.exTex(nb)}-${X.exTex(s)}`;
        const val = (X.toNumber(nb) + sg * X.toNumber(s)) / X.toNumber(two_a);
        return { tex: X.isInt(two_a) && two_a.n === 1n ? num : `\\frac{${num}}{${qTex(two_a)}}`, re: val, im: 0, exact: true };
      };
      // نبسّط عندما يكون كل من −b و s و2a مضاعفاً مشتركاً
      const rs = [mk(1), mk(-1)];
      const simp = simplifyQuad(nb, s, two_a);
      if (simp) return simp.sort((x, y) => x.re - y.re);
      return rs.sort((x, y) => x.re - y.re);
    } catch { /* */ }
  } else {
    try {
      const s = X.sqrtEx(X.neg(D)); const re = X.div(nb, two_a); const im = X.div(s, two_a);
      const imAbs = im.n < 0n ? X.neg(im) : im;
      const imT = X.exTex(imAbs);
      const reT = X.isZero(re) ? '' : qTex(re);
      const mk = (sg: number) => ({ tex: `${reT}${sg > 0 ? (reT ? '+' : '') : '-'}${imAbs.n === 1n && X.isInt(imAbs) ? '' : imT}i`, re: X.toNumber(re), im: sg * X.toNumber(imAbs), exact: true });
      return [mk(-1), mk(1)];
    } catch { /* */ }
  }
  const nums = polyRootsNumeric([X.toNumber(c), X.toNumber(b), X.toNumber(a)]);
  return nums.map((z) => ({ tex: cxTex10(z.re, z.im), re: z.re, im: z.im, exact: false }));
}
function simplifyQuad(nb: Q, s: Q, twoA: Q): Root[] | null {
  // (nb ± s)/twoA حيث s = k√m وكل المعاملات عدد صحيح/كسري: اجعل التعبير (p ± q√m)/d
  const m = s.r; const g = X.bgcd(X.bgcd(nb.n * s.d * twoA.d, s.n * nb.d * twoA.d), 1n); void g;
  const A = X.div(nb, twoA), B = X.div(s, twoA); // A ± B√m   (A,B كسور)
  const common = X.mk(1n, 1n);
  const lcmDen = lcmB(A.d, B.d); const pa = A.n * (lcmDen / A.d), pb = B.n * (lcmDen / B.d);
  const gg = X.bgcd(X.bgcd(pa, pb < 0n ? -pb : pb), lcmDen);
  const ia = pa / gg, ib = (pb < 0n ? -pb : pb) / gg, dd = lcmDen / gg; void common;
  const rootm = ib === 1n ? `\\sqrt{${m}}` : `${ib}\\sqrt{${m}}`;
  const f = (sg: number) => {
    const num = ia === 0n ? (sg > 0 ? rootm : `-${rootm}`) : `${ia}${sg > 0 ? '+' : '-'}${rootm}`;
    const val = (X.toNumber(A) + sg * X.toNumber(B));
    return { tex: dd === 1n ? num : `\\frac{${num}}{${dd}}`, re: val, im: 0, exact: true };
  };
  return [f(1), f(-1)];
}
function cxTex10(re: number, im: number) {
  if (Math.abs(im) < 1e-12) return f10(re);
  const r = Math.abs(re) < 1e-12 ? '' : f10(re); const i = f10(Math.abs(im));
  return `${r}${im < 0 ? '-' : r ? '+' : ''}${i}i`;
}
export function solvePolyQ(pIn: Q[]): { roots: Root[]; notes: string[]; steps: Step[] } {
  const notes: string[] = []; const steps: Step[] = [];
  let p = trim(pIn.slice()); const roots: Root[] = [];
  // اجعل المعاملات صحيحة
  let L = 1n; for (const c of p) L = lcmB(L, c.d);
  if (p.length > 1) { p = p.map((c) => X.mul(c, X.fromInt(L))); }
  let g = 0n; for (const c of p) g = X.bgcd(g, c.n); if (g > 1n) p = p.map((c) => X.div(c, X.fromInt(g)));
  if (p.length > 1 && p[p.length - 1].n < 0n) p = p.map(X.neg);
  let zeroMult = 0; while (p.length > 1 && X.isZero(p[0])) { p.shift(); zeroMult++; }
  if (zeroMult) roots.push({ tex: '0', re: 0, im: 0, exact: true, mult: zeroMult });
  // جذور نسبية
  let safety = 0;
  while (p.length > 3 && safety++ < 60) {
    const a0 = p[0].n, an = p[p.length - 1].n; const ps = divisors(a0), qs = divisors(an);
    let found: Q | null = null;
    if (ps.length && ps.length * qs.length < 20000) {
      outer: for (const pp of ps) for (const qq of qs) for (const sg of [1n, -1n]) { const cand = X.mk(sg * pp, qq); if (X.isZero(evalQ(p, cand))) { found = cand; break outer; } }
    }
    if (!found) break;
    let mult = 0; while (p.length > 1 && X.isZero(evalQ(p, found))) { p = deflate(p, found); mult++; }
    roots.push({ tex: qTex(found), re: X.toNumber(found), im: 0, exact: true, mult });
    steps.push({ title: 'نظرية الجذور النسبية', tex: `x=${qTex(found)}\\ \\text{جذر}`, note: 'جرّبنا القواسم المحتملة p/q حيث p يقسم الحد الثابت و q يقسم المعامل الرئيسي' });
  }
  if (p.length === 3) roots.push(...quadRoots(p[2], p[1], p[0]));
  else if (p.length === 2) { const r = X.div(X.neg(p[0]), p[1]); roots.push({ tex: qTex(r), re: X.toNumber(r), im: 0, exact: true }); }
  else if (p.length > 3) {
    // ثنائية التربيع a x^4 + b x^2 + c
    const even = p.every((c, i) => i % 2 === 0 || X.isZero(c));
    if (even && p.length === 5) {
      const ys = quadRoots(p[4], p[2], p[0]);
      for (const y of ys) {
        if (y.exact && y.im === 0 && /^-?\\frac\{-?\d+\}\{\d+\}$|^-?\d+$/.test(y.tex)) {
          const yq = X.exFromDecimal(String(Math.abs(y.re)).includes('e') ? '0' : String(Math.abs(y.re)));
          try { const sq = X.sqrtEx(y.re < 0 ? X.neg(X.mk(BigInt(Math.round(y.re * 1e6)), 1000000n)) : yq); void sq; } catch { /* */ }
        }
      }
    }
    const nums = polyRootsNumeric(p.map(X.toNumber));
    nums.forEach((z) => roots.push({ tex: cxTex10(z.re, z.im), re: z.re, im: z.im, exact: false }));
    notes.push('الدرجة ≥ 3 بلا جذور نسبية: الجذور المتبقية عددية (تقريبية) بطريقة دوراند–كيرنر.');
  }
  return { roots, notes, steps };
}

// ---------- حل المعادلة
export interface SolveOut { tex: string; plain: string; approx: boolean; method: string; notes: string[]; steps: Step[]; alt?: { label: string; tex: string }[]; roots?: Root[]; intervals?: string }
function degreeNode(n: any, angle: string): any {
  if (angle === 'rad') return n;
  const k = angle === 'deg' ? 'pi/180' : 'pi/200', ik = angle === 'deg' ? '180/pi' : '200/pi';
  return n.transform((x: any) => {
    if (x.isFunctionNode && ['sin', 'cos', 'tan', 'sec', 'csc', 'cot'].includes(x.fn.name)) return P(`${x.fn.name}((${nodeStr(x.args[0])})*${k})`);
    if (x.isFunctionNode && ['asin', 'acos', 'atan', 'asec', 'acsc', 'acot'].includes(x.fn.name)) return P(`${x.fn.name}(${nodeStr(x.args[0])})*${ik}`);
    return x;
  });
}
export function solveEquation(fStr: string, v: string, opts: { angle: string; ineq?: string }): SolveOut {
  let node: any; try { node = P(fStr); } catch (e: any) { throw new Error('تعذّر قراءة المعادلة: ' + e.message); }
  if (opts.angle !== 'rad' && /sin|cos|tan|sec|csc|cot/.test(fStr)) node = degreeNode(node, opts.angle);
  const angleNote = opts.angle === 'deg' && /sin|cos|tan|sec|csc|cot/.test(fStr) ? '°' : '';
  const steps: Step[] = []; const notes: string[] = [];
  steps.push({ title: 'نكتب المعادلة بالصيغة f(' + v + ') = 0', tex: `${texOf(node)}=0` });
  if (!hasSym(node, v)) throw new Error('المتغير غير موجود');
  let roots: Root[] | null = null; let method = '';
  let periodic: { tex: string; plain: string }[] | null = null;
  // 1) دالة كسرية → كثير حدود
  const rf = ratFn(node, v);
  if (rf) {
    const [num, den] = rf;
    if (num.length === 1) { if (X.isZero(num[0])) return { tex: `${v}\\in\\mathbb{R}`, plain: 'كل الأعداد الحقيقية', approx: false, method: 'متطابقة', notes: ['المعادلة متطابقة: كل قيمة تحقّقها.'], steps }; return { tex: '\\varnothing', plain: 'لا يوجد حل', approx: false, method: 'تناقض', notes: ['المعادلة لا تتحقق لأي قيمة (تؤول إلى تناقض).'], steps }; }
    const deg = num.length - 1;
    if (opts.ineq) return solveIneq(num, den, v, opts.ineq, steps);
    const sp = solvePolyQ(num); roots = sp.roots; notes.push(...sp.notes); steps.push(...sp.steps);
    if (den.length > 1) { const dz = solvePolyQ(den).roots; roots = roots.filter((r) => !dz.some((d) => Math.abs(d.re - r.re) < 1e-9 && Math.abs(d.im - r.im) < 1e-9)); notes.push('استُبعدت القيم التي تُصفّر المقام.'); steps.push({ title: 'نضرب في المقام ثم نستبعد الجذور التي تجعل المقام صفراً', tex: `${polyTex(num, v)}=0` }); }
    method = deg === 1 ? 'معادلة خطية (دقيق)' : deg === 2 ? 'معادلة تربيعية (دقيق)' : deg === 3 ? 'معادلة تكعيبية' : `معادلة من الدرجة ${deg}`;
    if (deg === 2 && !den.length) { /* */ }
    if (deg === 2) { const [c, b, a] = num.map((x) => x); steps.push({ title: 'القانون العام: x = (−b ± √(b²−4ac)) / 2a', tex: `a=${qTex(a)},\\ b=${qTex(b)},\\ c=${qTex(c)}`, note: 'Δ = b² − 4ac = ' + X.exPlain(X.sub(X.mul(b, b), X.mul(X.fromInt(4), X.mul(a, c)))) }); }
    if (deg === 1) steps.push({ title: 'حل المعادلة الخطية', tex: `${v}=${roots[0]?.tex ?? ''}` });
  }
  // 2) العزل
  if (!roots) {
    if (opts.ineq) return solveIneqNumeric(node, v, opts.ineq, opts.angle);
    const iso = isolateAll(node, v);
    if (iso) { periodic = iso.periodic; roots = iso.roots; method = 'عزل المتغير بالدوال العكسية'; notes.push(...iso.notes); steps.push({ title: 'نعزل المتغير بتطبيق الدوال العكسية خطوة بخطوة', tex: iso.chain }); }
  }
  // 3) عددي
  if (!roots || (roots.length === 0 && !periodic)) {
    if (opts.ineq) return solveIneqNumeric(node, v, opts.ineq, opts.angle);
    const nr = scanRoots(node, v, -100, 100);
    roots = nr.map((x) => ({ tex: f10(x), re: x, im: 0, exact: false })); method = 'حل عددي (مسح + تنصيف + نيوتن)';
    notes.push('لا يوجد حل رمزي مغلق بالطرق المتاحة، فاستُخدمت طريقة عددية على النافذة [−100, 100]. قد توجد جذور خارجها أو جذور مركبة.');
    steps.push({ title: 'لا توجد صيغة مغلقة: نبحث عن تغيّر الإشارة ثم نصقل الجذر بالتنصيف ونيوتن', tex: `f(${v})=0` });
  }
  if (roots.some((r) => Math.abs(r.im) > 1e-12)) notes.push('تتضمن الحلول جذوراً مركبة (غير حقيقية).');
  const approx = roots.some((r) => !r.exact) || !!periodic;
  const rowsT: string[] = []; const rowsP: string[] = [];
  const uniq: Root[] = [];
  for (const r of roots) if (!uniq.some((u) => Math.abs(u.re - r.re) < 1e-9 && Math.abs(u.im - r.im) < 1e-9)) uniq.push(r);
  uniq.forEach((r, i) => {
    const idx = uniq.length > 1 ? `_{${i + 1}}` : '';
    const dec = r.exact && r.im === 0 && !/^-?\d+$/.test(r.tex) && !/^-?\\frac\{\d+\}\{\d+\}$/.test(r.tex) ? `\\approx ${f10(r.re)}` : '';
    const rt = r.exact || r.im !== 0 ? (r.exact ? '=' : '\\approx') : '\\approx';
    rowsT.push(`${v}${idx}&${rt}${r.tex}${angleNote ? '^{\\circ}' : ''}${dec && r.exact && r.im === 0 ? dec : ''}${r.mult && r.mult > 1 ? `\\ \\ (\\text{تكرار ${r.mult}})` : ''}`);
    rowsP.push(`${v}${uniq.length > 1 ? i + 1 : ''} ${r.exact ? '=' : '≈'} ${r.tex.replace(/\\frac\{(.*?)\}\{(.*?)\}/g, '($1)/($2)').replace(/\\sqrt\{(.*?)\}/g, '√$1')}`);
  });
  if (periodic) periodic.forEach((p) => { rowsT.push(`${v}&=${p.tex}`); rowsP.push(`${v} = ${p.plain}`); });
  if (!rowsT.length) return { tex: '\\varnothing', plain: 'لا توجد حلول حقيقية', approx: false, method, notes: [...notes, 'لا توجد حلول حقيقية (قد توجد حلول مركبة: فعّل الوضع المركب في قسم الأعداد المركبة).'], steps };
  const tex = rowsT.length === 1 ? rowsT[0].replace('&', '') : `\\begin{aligned}${rowsT.join('\\\\')}\\end{aligned}`;
  return { tex, plain: rowsP.join('\n'), approx, method, notes, steps, roots: uniq };
}
function solveIneq(num: Q[], den: Q[], v: string, op: string, steps: Step[]): SolveOut {
  const nr = solvePolyQ(num).roots.filter((r) => Math.abs(r.im) < 1e-12);
  const dr = den.length > 1 ? solvePolyQ(den).roots.filter((r) => Math.abs(r.im) < 1e-12) : [];
  const pts: { x: number; tex: string; pole: boolean }[] = [];
  nr.forEach((r) => pts.push({ x: r.re, tex: r.tex, pole: false })); dr.forEach((r) => pts.push({ x: r.re, tex: r.tex, pole: true }));
  pts.sort((a, b) => a.x - b.x);
  const f = (x: number) => { const pv = (p: Q[]) => p.reduceRight((s, c) => s * x + X.toNumber(c), 0); return pv(num) / pv(den); };
  return buildIntervals(pts, f, v, op, steps, nr.every((r) => r.exact) && dr.every((r) => r.exact));
}
function buildIntervals(pts: { x: number; tex: string; pole: boolean }[], f: (x: number) => number, v: string, op: string, steps: Step[], exact: boolean): SolveOut {
  const strict = op === '<' || op === '>'; const want = op.startsWith('>') ? 1 : -1;
  const uniq: typeof pts = []; for (const p of pts) { const q = uniq.find((u) => Math.abs(u.x - p.x) < 1e-9); if (!q) uniq.push({ ...p }); else if (p.pole) q.pole = true; }
  const edges = [-Infinity, ...uniq.map((p) => p.x), Infinity];
  const parts: string[] = []; const sample: string[] = [];
  const sampleX = (a: number, b: number) => (isFinite(a) && isFinite(b) ? (a + b) / 2 : isFinite(a) ? a + 1 : isFinite(b) ? b - 1 : 0);
  const cur: { lo: number; hi: number; loI: boolean; hiI: boolean }[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i], b = edges[i + 1]; const val = f(sampleX(a, b));
    sample.push(`${isFinite(val) ? (val > 0 ? '+' : '−') : '؟'}`);
    if (isFinite(val) && Math.sign(val) === want) cur.push({ lo: i, hi: i + 1, loI: false, hiI: false });
  }
  // نقاط مفردة تُحقق المتباينة غير الصارمة (جذور غير أقطاب)
  const incl = (idx: number) => !strict && !uniq[idx].pole;
  const merged: { lo: number; hi: number; loI: boolean; hiI: boolean }[] = [];
  for (const seg of cur) { const last = merged[merged.length - 1]; if (last && last.hi === seg.lo && incl(seg.lo - 1)) { last.hi = seg.hi; } else merged.push({ ...seg }); }
  // إضافة جذور معزولة
  const isolated: number[] = []; if (!strict) uniq.forEach((p, k) => { if (!p.pole && !merged.some((m) => (m.lo <= k + 1 && m.hi >= k + 1) || m.hi === k + 1 || m.lo === k + 1)) isolated.push(k); });
  const E = (idx: number) => (idx === 0 ? '-\\infty' : idx === edges.length - 1 ? '\\infty' : uniq[idx - 1].tex);
  for (const m of merged) {
    const loClosed = m.lo > 0 && incl(m.lo - 1), hiClosed = m.hi < edges.length - 1 && incl(m.hi - 1);
    parts.push(`${loClosed ? '[' : '('}${E(m.lo)},\\ ${E(m.hi)}${hiClosed ? ']' : ')'}`);
  }
  isolated.forEach((k) => parts.push(`\\left\\{${uniq[k].tex}\\right\\}`));
  steps.push({ title: 'ندرس إشارة f(x) في كل فترة بين الجذور والأقطاب', tex: uniq.length ? uniq.map((p) => p.tex).join(',\\ ') + '\\ \\Rightarrow\\ ' + sample.join('\\,|\\,') : '' });
  const tex = parts.length ? parts.join('\\ \\cup\\ ') : '\\varnothing';
  return { tex: `${v}\\in ${tex}`, plain: `${v} ∈ ${parts.join(' ∪ ')}`, approx: !exact, method: 'تحليل إشارة (فترات)', notes: exact ? [] : ['حدود الفترات عددية تقريبية.'], steps };
}
function solveIneqNumeric(node: any, v: string, op: string, angle: string): SolveOut {
  void angle;
  const rts = scanRoots(node, v, -100, 100);
  const pts = rts.map((x) => ({ x, tex: f10(x), pole: false }));
  const f = (x: number) => evalAt(node, { [v]: x });
  const out = buildIntervals(pts, f, v, op, [], false);
  out.notes.push('حل عددي ضمن النافذة [−100, 100].'); out.approx = true; return out;
}
export function scanRoots(node: any, v: string, lo: number, hi: number, N = 6000): number[] {
  const code = node.compile(); const f = (x: number) => { try { const r = code.evaluate({ [v]: x }); return typeof r === 'number' ? r : NaN; } catch { return NaN; } };
  const roots: number[] = []; let px = lo, py = f(lo);
  const add = (x: number) => { if (!roots.some((r) => Math.abs(r - x) < 1e-7 * Math.max(1, Math.abs(x)))) roots.push(x); };
  for (let i = 1; i <= N; i++) {
    const x = lo + ((hi - lo) * i) / N, y = f(x);
    if (Number.isFinite(py) && Number.isFinite(y)) {
      if (py === 0) add(px);
      else if (py * y < 0) {
        let a = px, b = x, fa = py;
        for (let k = 0; k < 100; k++) { const m = (a + b) / 2, fm = f(m); if (!Number.isFinite(fm)) break; if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
        const r = (a + b) / 2; if (Math.abs(f(r)) < 1e-6 * (1 + Math.max(Math.abs(py), Math.abs(y)))) add(r);
      }
    }
    px = x; py = y;
  }
  // جذور مماسية (قيم صغرى قريبة من الصفر)
  const h = (hi - lo) / N;
  for (let i = 2; i <= N - 1; i++) {
    const x0 = lo + h * (i - 1), x1 = x0 + h, x2 = x1 + h; const a = Math.abs(f(x0)), b = Math.abs(f(x1)), c = Math.abs(f(x2));
    if (b < a && b < c && b < 1e-3) {
      // تنصيف على القيمة المطلقة بالقسمة الذهبية
      let l = x0, r = x2; const g = (x: number) => Math.abs(f(x)); const gr = 0.6180339887;
      for (let k = 0; k < 80; k++) { const m1 = r - gr * (r - l), m2 = l + gr * (r - l); if (g(m1) < g(m2)) r = m2; else l = m1; }
      const xm = (l + r) / 2; if (g(xm) < 1e-9) add(xm);
    }
  }
  return roots.sort((a, b) => a - b);
}

// ---------- العزل
interface Iso { roots: Root[]; periodic: { tex: string; plain: string }[]; notes: string[]; chain: string }
function numOf(n: any, sc: Record<string, any> = {}): number { return evalAt(n, sc); }
function isoRec(n: any, v: string, rhs: any, out: any[], depth = 0): boolean {
  if (depth > 12) return false;
  if (n.isParenthesisNode) return isoRec(n.content, v, rhs, out, depth);
  if (n.isSymbolNode) { if (n.name === v) { out.push(rhs); return true; } return false; }
  const has = (x: any) => hasSym(x, v);
  const S = (s: string) => P(s);
  const r = nodeStr(rhs);
  if (n.isOperatorNode) {
    const a = n.args;
    if (n.fn === 'unaryMinus') return isoRec(a[0], v, S(`-(${r})`), out, depth + 1);
    if (n.fn === 'unaryPlus') return isoRec(a[0], v, rhs, out, depth + 1);
    if (a.length === 2) {
      const [l, rr] = a; const hl = has(l), hr = has(rr);
      if (hl && hr) return false;
      if (n.fn === 'add') return hl ? isoRec(l, v, S(`(${r})-(${nodeStr(rr)})`), out, depth + 1) : isoRec(rr, v, S(`(${r})-(${nodeStr(l)})`), out, depth + 1);
      if (n.fn === 'subtract') return hl ? isoRec(l, v, S(`(${r})+(${nodeStr(rr)})`), out, depth + 1) : isoRec(rr, v, S(`(${nodeStr(l)})-(${r})`), out, depth + 1);
      if (n.fn === 'multiply') { const k = hl ? rr : l; if (numOf(k) === 0) return false; return isoRec(hl ? l : rr, v, S(`(${r})/(${nodeStr(k)})`), out, depth + 1); }
      if (n.fn === 'divide') { if (hl) return isoRec(l, v, S(`(${r})*(${nodeStr(rr)})`), out, depth + 1); return isoRec(rr, v, S(`(${nodeStr(l)})/(${r})`), out, depth + 1); }
      if (n.fn === 'pow') {
        if (hl) {
          const e = numOf(rr); if (!Number.isFinite(e) || e === 0) return false;
          const rv = numOf(rhs);
          if (Number.isInteger(e) && e % 2 === 0) { if (Number.isFinite(rv) && rv < 0) return true; const a1 = isoRec(l, v, S(`(${r})^(1/${e})`), out, depth + 1); const a2 = isoRec(l, v, S(`-((${r})^(1/${e}))`), out, depth + 1); return a1 && a2; }
          if (Number.isInteger(e) && e % 2 !== 0 && Number.isFinite(rv) && rv < 0) return isoRec(l, v, S(`-((-(${r}))^(1/${e}))`), out, depth + 1);
          if (Number.isInteger(e) && e < 0 && Number.isFinite(rv) && rv === 0) return true;
          return isoRec(l, v, S(`(${r})^(1/(${nodeStr(rr)}))`), out, depth + 1);
        }
        const b0 = numOf(l); const rv = numOf(rhs);
        if (!(b0 > 0) || b0 === 1) return false; if (Number.isFinite(rv) && rv <= 0) return true;
        return isoRec(rr, v, S(`log(${r})/log(${nodeStr(l)})`), out, depth + 1);
      }
    }
    return false;
  }
  if (n.isFunctionNode) {
    const f = n.fn.name; const arg = n.args[0];
    if (n.args.length > 1 && f !== 'log') return false;
    if (!has(arg)) return false;
    const rv = numOf(rhs);
    switch (f) {
      case 'exp': if (Number.isFinite(rv) && rv <= 0) return true; return isoRec(arg, v, S(`log(${r})`), out, depth + 1);
      case 'log': if (n.args.length === 2) { if (has(n.args[1])) return false; return isoRec(arg, v, S(`(${nodeStr(n.args[1])})^(${r})`), out, depth + 1); } return isoRec(arg, v, S(`exp(${r})`), out, depth + 1);
      case 'log10': return isoRec(arg, v, S(`10^(${r})`), out, depth + 1);
      case 'log2': return isoRec(arg, v, S(`2^(${r})`), out, depth + 1);
      case 'sqrt': if (Number.isFinite(rv) && rv < 0) return true; return isoRec(arg, v, S(`(${r})^2`), out, depth + 1);
      case 'cbrt': return isoRec(arg, v, S(`(${r})^3`), out, depth + 1);
      case 'abs': if (Number.isFinite(rv) && rv < 0) return true; return isoRec(arg, v, rhs, out, depth + 1) && isoRec(arg, v, S(`-(${r})`), out, depth + 1);
      case 'sin': if (Number.isFinite(rv) && Math.abs(rv) > 1) return true; return isoRec(arg, v, S(`asin(${r})+2*pi*n`), out, depth + 1) && isoRec(arg, v, S(`pi-asin(${r})+2*pi*n`), out, depth + 1);
      case 'cos': if (Number.isFinite(rv) && Math.abs(rv) > 1) return true; return isoRec(arg, v, S(`acos(${r})+2*pi*n`), out, depth + 1) && isoRec(arg, v, S(`-acos(${r})+2*pi*n`), out, depth + 1);
      case 'tan': return isoRec(arg, v, S(`atan(${r})+pi*n`), out, depth + 1);
      case 'cot': return isoRec(arg, v, S(`atan(1/(${r}))+pi*n`), out, depth + 1);
      case 'asin': return isoRec(arg, v, S(`sin(${r})`), out, depth + 1);
      case 'acos': return isoRec(arg, v, S(`cos(${r})`), out, depth + 1);
      case 'atan': return isoRec(arg, v, S(`tan(${r})`), out, depth + 1);
      case 'sinh': return isoRec(arg, v, S(`asinh(${r})`), out, depth + 1);
      case 'cosh': if (Number.isFinite(rv) && rv < 1) return true; return isoRec(arg, v, S(`acosh(${r})`), out, depth + 1) && isoRec(arg, v, S(`-acosh(${r})`), out, depth + 1);
      case 'tanh': if (Number.isFinite(rv) && Math.abs(rv) >= 1) return true; return isoRec(arg, v, S(`atanh(${r})`), out, depth + 1);
    }
  }
  return false;
}
function recognizePi(x: number): string | null {
  if (x === 0) return '0';
  const q = x / Math.PI;
  for (let d = 1; d <= 120; d++) { const p = Math.round(q * d); if (p !== 0 && Math.abs(q * d - p) < 1e-11) { const g = Number(X.bgcd(BigInt(Math.abs(p)), BigInt(d))); const pp = p / g, dd = d / g; return `${pp < 0 ? '-' : ''}${Math.abs(pp) === 1 ? '' : Math.abs(pp)}\\pi${dd === 1 ? '' : ''}`.replace('\\pi', dd === 1 ? '\\pi' : `\\frac{${Math.abs(pp) === 1 ? '' : Math.abs(pp)}\\pi}{${dd}}`).replace(/^-\\frac\{(.*)\}\{(\d+)\}$/, (_m, a, b) => `-\\frac{${a}}{${b}}`).replace(/^(-?)\\frac\{\\pi\}\{/, (_m, s) => `${s}\\frac{\\pi}{`); }
  }
  return null;
}
function isolateAll(node: any, v: string): Iso | null {
  const sols: any[] = [];
  if (!isoRec(node, v, C(0), sols)) return null;
  const roots: Root[] = []; const periodic: { tex: string; plain: string }[] = []; const notes: string[] = [];
  const dropped = { n: 0 };
  const code = node.compile();
  const check = (x: number, n: number) => { try { const r = code.evaluate({ [v]: x }); const sc = Math.max(1, Math.abs(x)); return typeof r === 'number' && Math.abs(r) < 1e-7 * sc * 10; } catch { return false; } };
  const periodicVal: { a: number; b: number }[] = [];
  for (const s of sols) {
    const usesN = hasSym(s, 'n');
    if (usesN) {
      const a = numOf(s, { n: 0 }), a1 = numOf(s, { n: 1 }); if (!Number.isFinite(a) || !Number.isFinite(a1)) continue;
      const b = a1 - a;
      if (!check(a, 0) || !check(a1, 1)) { dropped.n++; continue; }
      if (periodicVal.some((p) => Math.abs(p.a - a) < 1e-9 && Math.abs(p.b - b) < 1e-9)) continue;
      periodicVal.push({ a, b });
      // مضاعفات π
      const pa = recognizePi(a), pb = recognizePi(b);
      const isDegVar = false; void isDegVar;
      if (pa !== null && pb !== null) { periodic.push({ tex: `${pa === '0' ? '' : pa}${b >= 0 ? (pa === '0' ? '' : '+') : ''}${pb}n,\\ n\\in\\mathbb{Z}`, plain: `${a} + ${b}n` }); }
      else {
        // قد يكون المتغير بالدرجات
        periodic.push({ tex: `${f10(a)}${b >= 0 ? '+' : ''}${f10(b)}\\,n,\\ n\\in\\mathbb{Z}`, plain: `${a} + ${b}n` });
      }
    } else {
      const x = numOf(s); if (!Number.isFinite(x)) continue;
      if (!check(x, 0)) { dropped.n++; continue; }
      if (roots.some((r) => Math.abs(r.re - x) < 1e-9)) continue;
      let tex = f10(x), exact = false;
      try { const sn = R.simplify(s); const ex = tryExactNumber(sn); if (ex) { tex = ex; exact = true; } else { const t2 = texOf(sn); if (t2.length < 40 && !/\d\.\d{5,}/.test(t2)) { tex = t2; exact = true; } } } catch { /* */ }
      roots.push({ tex, re: x, im: 0, exact });
    }
  }
  if (dropped.n) notes.push('حُذفت حلول دخيلة لم تتحقق بالتعويض في المعادلة الأصلية.');
  if (periodic.length) notes.push('الحلول الدورية: n عدد صحيح. الدوال المثلثية دورية فتوجد حلول لا نهائية.');
  return { roots, periodic, notes, chain: `${texOf(node)}=0\\ \\Rightarrow\\ ${v}=\\cdots` };
}
function tryExactNumber(n: any): string | null {
  try {
    if (symbolsOf(n).length) return null;
    const s = nodeStr(n);
    if (/\b(sin|cos|tan|log|exp|asin|acos|atan|sinh|cosh|tanh|e\b|pi)\b/.test(s)) return null;
    const f = fracM.evaluate(s.replace(/sqrt/g, 'sqrtF'), {});
    void f; return null;
  } catch { /* */ }
  try {
    const s = nodeStr(n); if (/[a-z]/i.test(s.replace(/sqrt|cbrt/g, ''))) return null;
    const v = n.evaluate(); if (typeof v !== 'number' || !isFinite(v)) return null;
    const fr = fracM.fraction(v); if (Math.abs(fr.n / fr.d - v) < 1e-14 * Math.max(1, Math.abs(v)) && fr.d < 1e6) return X.exTex(X.mk(BigInt(fr.s * fr.n), BigInt(fr.d)));
    // ± جذور بسيطة
    return null;
  } catch { return null; }
}

// ---------- اشتقاق
const DR = {
  sin: ['cos(u)', 'مشتقة sin هي cos'], cos: ['-sin(u)', 'مشتقة cos هي −sin'], tan: ['sec(u)^2', 'مشتقة tan هي sec²'], exp: ['exp(u)', 'مشتقة eᵘ هي eᵘ'], log: ['1/u', 'مشتقة ln u هي 1/u'], sqrt: ['1/(2*sqrt(u))', 'مشتقة √u هي 1/(2√u)'],
  asin: ['1/sqrt(1-u^2)', 'مشتقة arcsin'], acos: ['-1/sqrt(1-u^2)', 'مشتقة arccos'], atan: ['1/(1+u^2)', 'مشتقة arctan'], sinh: ['cosh(u)', 'مشتقة sinh هي cosh'], cosh: ['sinh(u)', 'مشتقة cosh هي sinh'], tanh: ['1-tanh(u)^2', 'مشتقة tanh هي sech²'],
} as Record<string, [string, string]>;
function dsteps(n: any, v: string, out: Step[], depth = 0) {
  if (depth > 4 || out.length > 14) return;
  const d = (x: any) => { try { return R.simplify(R.derivative(x, v)); } catch { return null; } };
  const T = (x: any) => texOf(x);
  const line = (x: any) => { const dx = d(x); return dx ? `\\frac{d}{d${v}}\\left[${T(x)}\\right]=${T(dx)}` : ''; };
  if (n.isParenthesisNode) return dsteps(n.content, v, out, depth);
  if (!hasSym(n, v)) return;
  if (n.isSymbolNode) return;
  if (n.isOperatorNode) {
    const a = n.args;
    if (n.fn === 'unaryMinus') return dsteps(a[0], v, out, depth);
    if (n.fn === 'add' || n.fn === 'subtract') { out.push({ title: 'قاعدة المجموع/الفرق: نشتق كل حد على حدة', tex: line(n) }); a.forEach((x: any) => dsteps(x, v, out, depth + 1)); return; }
    if (n.fn === 'multiply') {
      const hs = a.map((x: any) => hasSym(x, v));
      if (hs[0] && hs[1]) { out.push({ title: 'قاعدة الضرب: (u·w)′ = u′w + u w′', tex: line(n) }); a.forEach((x: any) => dsteps(x, v, out, depth + 1)); }
      else { out.push({ title: 'قاعدة الثابت: (c·u)′ = c·u′', tex: line(n) }); a.forEach((x: any) => dsteps(x, v, out, depth + 1)); }
      return;
    }
    if (n.fn === 'divide') {
      if (hasSym(a[1], v)) { out.push({ title: 'قاعدة القسمة: (u/w)′ = (u′w − u w′)/w²', tex: line(n) }); a.forEach((x: any) => dsteps(x, v, out, depth + 1)); }
      else { out.push({ title: 'القسمة على ثابت: نشتق البسط فقط', tex: line(n) }); dsteps(a[0], v, out, depth + 1); }
      return;
    }
    if (n.fn === 'pow') {
      if (!hasSym(a[1], v)) { out.push({ title: 'قاعدة القوة مع السلسلة: (uⁿ)′ = n·uⁿ⁻¹·u′', tex: line(n) }); if (!(a[0].isSymbolNode)) dsteps(a[0], v, out, depth + 1); }
      else if (!hasSym(a[0], v)) { out.push({ title: 'الدالة الأسية: (aᵘ)′ = aᵘ·ln a·u′', tex: line(n) }); dsteps(a[1], v, out, depth + 1); }
      else out.push({ title: 'اشتقاق لوغاريتمي: y = uʷ ⇒ y′ = uʷ (w′ ln u + w u′/u)', tex: line(n) });
      return;
    }
  }
  if (n.isFunctionNode) {
    const f = n.fn.name; const u = n.args[0]; const rule = DR[f];
    if (rule) { out.push({ title: `قاعدة السلسلة: ${rule[1]} ثم نضرب في مشتقة الداخل`, tex: line(n) }); if (!u.isSymbolNode) dsteps(u, v, out, depth + 1); return; }
    out.push({ title: `اشتقاق ${f}`, tex: line(n) });
  }
}
export function derive(str: string, vars: string[]): { node: any; str: string; tex: string; steps: Step[] } {
  let node = P(str); const steps: Step[] = [];
  for (let i = 0; i < vars.length; i++) {
    const v = vars[i]; const before = node;
    if (i === 0) dsteps(before, v, steps);
    node = R.derivative(node, v); try { node = R.simplify(node); } catch { /* */ }
    if (vars.length > 1) steps.push({ title: `مشتقة بالنسبة إلى ${v}`, tex: `\\frac{\\partial}{\\partial ${v}}\\left[${texOf(before)}\\right]=${texOf(node)}` });
  }
  try { const q = rationalCancel(node); if (q) node = q; } catch { /* */ }
  steps.push({ title: 'النتيجة بعد التبسيط', tex: texOf(node) });
  return { node, str: nodeStr(node), tex: texOf(node), steps };
}
function vecFrom(strs: string[]) { return strs.map((s) => P(s)); }
const VARS3 = ['x', 'y', 'z'];
function usedVars(nodes: any[]) { const s = new Set<string>(); nodes.forEach((n) => symbolsOf(n).forEach((x) => s.add(x))); const res = VARS3.filter((v) => s.has(v)); return res.length ? res : [...s].slice(0, 3); }
export function gradientOf(str: string) {
  const n = P(str); const vs = usedVars([n]); const comps = vs.map((v) => R.simplify(R.derivative(n, v)));
  return { tex: `\\nabla f=\\begin{pmatrix}${comps.map(texOf).join('\\\\')}\\end{pmatrix}`, str: '[' + comps.map(nodeStr).join(', ') + ']' };
}
export function divergenceOf(strs: string[]) {
  const ns = vecFrom(strs); const vs = VARS3.slice(0, ns.length); const parts = ns.map((n, i) => R.simplify(R.derivative(n, vs[i])));
  const sum = R.simplify(parts.map(nodeStr).join('+')); return { tex: `\\nabla\\cdot\\mathbf{F}=${texOf(sum)}`, str: nodeStr(sum) };
}
export function curlOf(strs: string[]) {
  if (strs.length !== 3) throw new Error('الدوران يتطلب مجالاً ثلاثي الأبعاد (3 مركبات)');
  const [P_, Q_, R_] = vecFrom(strs); const d = (n: any, v: string) => R.derivative(n, v);
  const c1 = R.simplify(`(${nodeStr(d(R_, 'y'))})-(${nodeStr(d(Q_, 'z'))})`), c2 = R.simplify(`(${nodeStr(d(P_, 'z'))})-(${nodeStr(d(R_, 'x'))})`), c3 = R.simplify(`(${nodeStr(d(Q_, 'x'))})-(${nodeStr(d(P_, 'y'))})`);
  return { tex: `\\nabla\\times\\mathbf{F}=\\begin{pmatrix}${[c1, c2, c3].map(texOf).join('\\\\')}\\end{pmatrix}`, str: `[${[c1, c2, c3].map(nodeStr).join(', ')}]` };
}
export function laplacianOf(str: string) {
  const n = P(str); const vs = usedVars([n]); const parts = vs.map((v) => nodeStr(R.derivative(R.derivative(n, v), v)));
  const sum = R.simplify(parts.join('+')); return { tex: `\\nabla^{2}f=${texOf(sum)}`, str: nodeStr(sum) };
}

// ---------- تكامل رمزي
const isNum = (n: any) => n.isConstantNode && typeof n.value === 'number';
function linearIn(n: any, v: string): { a: number; b: number } | null {
  if (!hasSym(n, v)) return null;
  const p = qpoly(n, v); if (!p || p.length !== 2) return null;
  return { a: X.toNumber(p[1]), b: X.toNumber(p[0]) };
}
let stepsAcc: Step[] = [];
const note = (t: string, tex?: string) => { if (stepsAcc.length < 16) stepsAcc.push({ title: t, tex }); };
const cs = (x: number) => (Number.isInteger(x) ? String(x) : `(${x})`);

function integ(n: any, v: string, depth = 0): any | null {
  if (depth > 6) return null;
  const S = (s: string) => P(s);
  if (n.isParenthesisNode) return integ(n.content, v, depth);
  if (!hasSym(n, v)) { note('ثابت: ∫c dx = c·x'); return S(`(${nodeStr(n)})*${v}`); }
  if (n.isSymbolNode) { note('قاعدة القوة: ∫x dx = x²/2', `\\int x\\,dx=\\frac{x^2}{2}`); return S(`${v}^2/2`); }
  if (n.isOperatorNode) {
    const a = n.args;
    if (n.fn === 'unaryMinus') { const r = integ(a[0], v, depth + 1); return r && S(`-(${nodeStr(r)})`); }
    if (n.fn === 'add' || n.fn === 'subtract') {
      note('الخطية: نكامل كل حد على حدة', `\\int(f\\pm g)=\\int f\\pm\\int g`);
      const l = integ(a[0], v, depth + 1), r = integ(a[1], v, depth + 1); if (!l || !r) return null;
      return S(`(${nodeStr(l)})${n.fn === 'add' ? '+' : '-'}(${nodeStr(r)})`);
    }
    if (n.fn === 'multiply') {
      const [l, r] = a; const hl = hasSym(l, v), hr = hasSym(r, v);
      if (!hl || !hr) { const k = hl ? r : l, f = hl ? l : r; note('إخراج الثابت من التكامل', `\\int c f=c\\int f`); const i = integ(f, v, depth + 1); return i && S(`(${nodeStr(k)})*(${nodeStr(i)})`); }
      return integProduct(n, v, depth);
    }
    if (n.fn === 'divide') {
      const [num, den] = a;
      if (!hasSym(den, v)) { const i = integ(num, v, depth + 1); return i && S(`(${nodeStr(i)})/(${nodeStr(den)})`); }
      return integRational(n, v, depth);
    }
    if (n.fn === 'pow') {
      const [b, e] = a;
      if (!hasSym(e, v)) {
        const ev = numeric(e); const lb = linearIn(b, v);
        if (lb && Number.isFinite(ev)) {
          if (Math.abs(ev + 1) < 1e-12) { note('∫1/u du = ln|u| (مع تعويض خطي)', `\\int\\frac{dx}{ax+b}=\\frac{1}{a}\\ln|ax+b|`); return S(`log(abs(${nodeStr(b)}))/${cs(lb.a)}`); }
          note('قاعدة القوة: ∫uⁿ du = uⁿ⁺¹/(n+1)', `\\int u^n\\,du=\\frac{u^{n+1}}{n+1}`);
          return S(`(${nodeStr(b)})^(${ev + 1})/(${cs(lb.a)}*${cs(ev + 1)})`);
        }
        if (b.isFunctionNode && Number.isInteger(ev) && ev >= 2 && ['sin', 'cos'].includes(b.fn.name)) return integTrigPow(b.fn.name, b.args[0], ev, v, depth);
        if (b.isFunctionNode && ev === -2 && b.fn.name === 'cos' && linearIn(b.args[0], v)) { const l = linearIn(b.args[0], v)!; note('∫sec² u du = tan u'); return S(`tan(${nodeStr(b.args[0])})/${cs(l.a)}`); }
        if (b.isFunctionNode && ev === -2 && b.fn.name === 'sin' && linearIn(b.args[0], v)) { const l = linearIn(b.args[0], v)!; note('∫csc² u du = −cot u'); return S(`-cos(${nodeStr(b.args[0])})/(sin(${nodeStr(b.args[0])})*${cs(l.a)})`); }
        if (b.isFunctionNode && b.fn.name === 'tan' && ev === 2 && linearIn(b.args[0], v)) { const l = linearIn(b.args[0], v)!; note('tan² = sec² − 1'); return S(`(tan(${nodeStr(b.args[0])})-(${nodeStr(b.args[0])}))/${cs(l.a)}`); }
        return usub(n, v, depth);
      }
      if (!hasSym(b, v)) { const le = linearIn(e, v); if (le) { const bv = numeric(b); note('الدالة الأسية: ∫aᵘ du = aᵘ/ln a', `\\int a^{u}du=\\frac{a^u}{\\ln a}`); if (Math.abs(bv - Math.E) < 1e-15 || nodeStr(b) === 'e') return S(`e^(${nodeStr(e)})/${cs(le.a)}`); return S(`(${nodeStr(b)})^(${nodeStr(e)})/(${cs(le.a)}*log(${nodeStr(b)}))`); } }
      return usub(n, v, depth);
    }
  }
  if (n.isFunctionNode) {
    const f = n.fn.name; const u = n.args[0]; const l = linearIn(u, v);
    if (n.args.length === 1 && l) {
      const us = nodeStr(u), a = cs(l.a);
      const T: Record<string, string> = { sin: `-cos(${us})/${a}`, cos: `sin(${us})/${a}`, tan: `-log(abs(cos(${us})))/${a}`, cot: `log(abs(sin(${us})))/${a}`, sec: `log(abs(sec(${us})+tan(${us})))/${a}`, csc: `-log(abs(csc(${us})+cot(${us})))/${a}`, exp: `exp(${us})/${a}`, sinh: `cosh(${us})/${a}`, cosh: `sinh(${us})/${a}`, tanh: `log(cosh(${us}))/${a}`, sqrt: `2*(${us})^(3/2)/(3*${a})`, log: `((${us})*log(${us})-(${us}))/${a}`, asin: `((${us})*asin(${us})+sqrt(1-(${us})^2))/${a}`, acos: `((${us})*acos(${us})-sqrt(1-(${us})^2))/${a}`, atan: `((${us})*atan(${us})-log(1+(${us})^2)/2)/${a}`, abs: `(${us})*abs(${us})/(2*${a})`, cbrt: `3*(${us})^(4/3)/(4*${a})` };
      if (T[f]) { note(`تكامل أساسي: ∫${f}(u)du${l.a !== 1 ? ' مع تعويض خطي u=ax+b' : ''}`); return S(T[f]); }
    }
    return usub(n, v, depth);
  }
  return null;
}
function numeric(n: any): number { try { const r = n.evaluate(); return typeof r === 'number' ? r : NaN; } catch { return NaN; } }
function integTrigPow(f: string, u: any, k: number, v: string, depth: number): any | null {
  const l = linearIn(u, v); if (!l || depth > 8) return null; const a = cs(l.a); const us = nodeStr(u);
  note(`قاعدة الاختزال لتكامل ${f}ⁿ`, f === 'sin' ? `\\int\\sin^n=-\\frac{\\sin^{n-1}\\cos}{n}+\\frac{n-1}{n}\\int\\sin^{n-2}` : `\\int\\cos^n=\\frac{\\cos^{n-1}\\sin}{n}+\\frac{n-1}{n}\\int\\cos^{n-2}`);
  let prev: string;
  if (k === 2) prev = v; else { const p = integTrigPow(f, u, k - 2, v, depth + 1); if (!p) return null; prev = nodeStr(p); }
  const first = f === 'sin' ? `-(sin(${us}))^${k - 1}*cos(${us})/(${k}*${a})` : `(cos(${us}))^${k - 1}*sin(${us})/(${k}*${a})`;
  return P(`${first}+${(k - 1) / k}*(${prev})`);
}
function integProduct(n: any, v: string, depth: number): any | null {
  const S = (s: string) => P(s);
  const [l, r] = n.args;
  // كثير حدود × (exp|sin|cos) خطي
  for (const [pn, fn] of [[l, r], [r, l]]) {
    const pq = qpoly(pn, v);
    if (pq && pq.length > 1 && fn.isFunctionNode && ['exp', 'sin', 'cos', 'sinh', 'cosh'].includes(fn.fn.name) && linearIn(fn.args[0], v)) {
      note('التكامل بالتجزئة (الطريقة الجدولية): نشتق كثير الحدود ونكامل الدالة', `\\int u\\,dv=uv-\\int v\\,du`);
      const lin = linearIn(fn.args[0], v)!; const us = nodeStr(fn.args[0]); const a = lin.a;
      const name = fn.fn.name;
      // سلسلة المشتقات العكسية للدالة
      const anti = (k: number): string => {
        if (name === 'exp') return `exp(${us})/${cs(a ** k)}`;
        if (name === 'sinh' || name === 'cosh') { const even = k % 2 === 0; const base = name === 'sinh' ? (even ? 'sinh' : 'cosh') : (even ? 'cosh' : 'sinh'); return `${base}(${us})/${cs(a ** k)}`; }
        const sgnTable = name === 'sin' ? ['sin', '-cos', '-sin', 'cos'] : ['cos', 'sin', '-cos', '-sin'];
        const t = sgnTable[k % 4]; const neg = t.startsWith('-'); const g = t.replace('-', '');
        return `${neg ? '-' : ''}${g}(${us})/${cs(a ** k)}`;
      };
      let terms = ''; let cur = pq.map((c) => c); let sign = 1;
      for (let k = 1; cur.length >= 1 && k < 40; k++) {
        if (cur.length === 1 && X.isZero(cur[0])) break;
        const pnode = polyToNode(cur, v); terms += `${sign > 0 ? '+' : '-'}(${nodeStr(pnode)})*(${anti(k)})`; sign = -sign;
        if (cur.length === 1) { cur = [Q0]; } else cur = cur.slice(1).map((c, i) => X.mul(c, X.fromInt(i + 1)));
      }
      return S(terms.replace(/^\+/, ''));
    }
    if (pq && fn.isFunctionNode && fn.fn.name === 'log' && fn.args[0].isSymbolNode && fn.args[0].name === v && pq.length >= 1) {
      note('التكامل بالتجزئة: u = ln x', `\\int x^n\\ln x\\,dx=\\frac{x^{n+1}}{n+1}\\ln x-\\frac{x^{n+1}}{(n+1)^2}`);
      let s = ''; pq.forEach((c, i) => { if (X.isZero(c)) return; s += `+${X.toNumber(c)}*(${v}^${i + 1}/${i + 1}*log(${v})-${v}^${i + 1}/${(i + 1) ** 2})`; });
      return S(s.replace(/^\+/, ''));
    }
  }
  // جداء دوال مثلثية بزوايا مختلفة
  if (l.isFunctionNode && r.isFunctionNode && ['sin', 'cos'].includes(l.fn.name) && ['sin', 'cos'].includes(r.fn.name)) {
    const la = linearIn(l.args[0], v), ra = linearIn(r.args[0], v);
    if (la && ra && Math.abs(la.a - ra.a) > 1e-12 && Math.abs(la.a + ra.a) > 1e-12) {
      note('تحويل الجداء إلى مجموع (sin A cos B = ½[sin(A+B)+sin(A−B)] ...)');
      const A = nodeStr(l.args[0]), B = nodeStr(r.args[0]); const pair = l.fn.name + r.fn.name;
      const expr = pair === 'sincos' ? `(sin((${A})+(${B}))+sin((${A})-(${B})))/2` : pair === 'cossin' ? `(sin((${A})+(${B}))-sin((${A})-(${B})))/2` : pair === 'coscos' ? `(cos((${A})-(${B}))+cos((${A})+(${B})))/2` : `(cos((${A})-(${B}))-cos((${A})+(${B})))/2`;
      return integ(P(expr), v, depth + 1);
    }
  }
  return usub(n, v, depth) || (qpoly(l, v) && qpoly(r, v) ? integ(P(nodeStr(polyToNode(pmul(qpoly(l, v)!, qpoly(r, v)!), v))), v, depth + 1) : null);
}
function integRational(n: any, v: string, depth: number): any | null {
  const S = (s: string) => P(s);
  const rf = ratFn(n, v);
  if (!rf) return usub(n, v, depth);
  let [num, den] = rf;
  if (den.length === 1) return integ(polyToNode(num.map((c) => X.div(c, den[0])), v), v, depth + 1);
  let polyPart = '0';
  if (num.length >= den.length) { const [q, r] = pdivmod(num, den); num = r; const iq = integ(polyToNode(q, v), v, depth + 1); if (!iq) return null; polyPart = nodeStr(iq); }
  if (num.length === 1 && X.isZero(num[0])) return S(polyPart);
  note('الكسور الجزئية: نفكك الكسر إلى كسور بسيطة', `\\frac{P}{Q}=\\sum\\frac{A_i}{x-r_i}`);
  const dl = den.length - 1;
  const lcd = den[den.length - 1];
  if (dl === 1) { const a = X.toNumber(den[1]), b = X.toNumber(den[0]); const c0 = X.toNumber(num[0]); return S(`${polyPart}+(${c0 / a})*log(abs(${a}*${v}+${b}))`); }
  if (dl === 2) {
    const A = X.toNumber(den[2]), B = X.toNumber(den[1]), Cc = X.toNumber(den[0]); const disc = B * B - 4 * A * Cc;
    const n1 = num.length > 1 ? X.toNumber(num[1]) : 0, n0 = X.toNumber(num[0]);
    // n1 x + n0 = (n1/(2A)) (2A x + B) + (n0 - n1 B/(2A))
    const k1 = n1 / (2 * A), k0 = n0 - (n1 * B) / (2 * A);
    let s = polyPart; if (Math.abs(k1) > 1e-15) s += `+(${k1})*log(abs(${A}*${v}^2+${B}*${v}+${Cc}))`;
    if (Math.abs(k0) > 1e-15) {
      if (disc < -1e-12) s += `+(${k0})*(2/sqrt(${-disc}))*atan((${2 * A}*${v}+${B})/sqrt(${-disc}))`;
      else if (Math.abs(disc) <= 1e-12) s += `+(${k0})*(-2/(${2 * A}*${v}+${B}))`;
      else { const sq = Math.sqrt(disc); s += `+(${k0})*(1/${sq})*log(abs((${2 * A}*${v}+${B}-${sq})/(${2 * A}*${v}+${B}+${sq})))`; }
    }
    return S(s);
  }
  // مقام يتحلل إلى عوامل خطية نسبية متمايزة
  const sp = solvePolyQ(den); const rs = sp.roots;
  if (rs.length === dl && rs.every((r) => r.exact && r.im === 0 && !r.mult)) {
    let s = polyPart; const denNode = polyToNode(den, v); void denNode; void lcd;
    for (const r of rs) {
      // A = N(r) / D'(r)
      const dp = den.slice(1).map((c, i) => X.mul(c, X.fromInt(i + 1)));
      const rq = r.re; const ev = (p: Q[]) => p.reduceRight((acc, c) => acc * rq + X.toNumber(c), 0);
      const Ar = ev(num) / ev(dp); s += `+(${Ar})*log(abs(${v}-(${rq})))`;
    }
    return S(s);
  }
  return null;
}
function replaceNode(n: any, target: any, by: any): any {
  const ts = nodeStr(target);
  return n.transform((x: any) => (nodeStr(x) === ts ? by.clone() : x));
}
function usub(n: any, v: string, depth: number): any | null {
  if (depth > 3) return null;
  const cands: any[] = []; const seen = new Set<string>();
  n.traverse((x: any) => {
    let u: any = null;
    if (x.isFunctionNode) u = x.args[0];
    else if (x.isOperatorNode && x.fn === 'pow') { if (hasSym(x.args[0], v) && !x.args[0].isSymbolNode) u = x.args[0]; if (hasSym(x.args[1], v) && !x.args[1].isSymbolNode) { const e = x.args[1]; const k = nodeStr(e); if (!seen.has(k)) { seen.add(k); cands.push(e); } } }
    else if (x.isOperatorNode && x.fn === 'divide' && hasSym(x.args[1], v) && !x.args[1].isSymbolNode) u = x.args[1];
    if (u && hasSym(u, v) && !u.isSymbolNode) { const k = nodeStr(u); if (!seen.has(k)) { seen.add(k); cands.push(u); } }
  });
  for (const u of cands) {
    try {
      const du = R.simplify(R.derivative(u, v));
      const ratio = R.simplify(`(${nodeStr(n)})/(${nodeStr(du)})`);
      const t = replaceNode(ratio, u, P('__u'));
      if (hasSym(t, v)) continue;
      const g = integ(t, '__u', depth + 1); if (!g) continue;
      note(`التعويض u = ${nodeStr(u)}، du = (${nodeStr(du)}) dx`, `u=${texOf(u)},\\ du=${texOf(du)}\\,dx`);
      return replaceNode(g, P('__u'), u);
    } catch { /* جرّب غيره */ }
  }
  return null;
}
function verifyAnti(F: any, f: any, v: string): boolean {
  let dF: any; try { dF = R.derivative(F, v); } catch { return false; }
  const cF = dF.compile(), cf = f.compile(); let ok = 0, tests = 0;
  for (const x of [0.37, 0.91, 1.43, 2.17, -0.62, 3.1, 0.13, 1.77]) {
    let a: any, b: any; try { a = cF.evaluate({ [v]: x }); b = cf.evaluate({ [v]: x }); } catch { continue; }
    if (typeof a !== 'number' || typeof b !== 'number' || !isFinite(a) || !isFinite(b)) continue;
    tests++; if (Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(b))) ok++; else return false;
  }
  return ok >= 2 && ok === tests;
}
export function integrateSym(str: string, v: string): { str: string; tex: string; steps: Step[] } | null {
  stepsAcc = [];
  let f: any; try { f = P(str); } catch { return null; }
  let attempt: any[] = [f]; try { attempt.push(R.simplify(f)); } catch { /* */ }
  try { const q = rationalCancel(f); if (q) attempt.push(q); } catch { /* */ }
  for (const a of attempt) {
    stepsAcc = [];
    let F: any = null; try { F = integ(a, v); } catch { F = null; }
    if (F) { try { F = R.simplify(F); } catch { /* */ } }
    if (F && verifyAnti(F, f, v)) {
      const steps = stepsAcc.slice(); steps.push({ title: 'النتيجة (مُتحقَّق منها بالاشتقاق العكسي)', tex: `\\int ${texOf(f)}\\,d${v}=${texOf(F)}+C` });
      return { str: nodeStr(F), tex: texOf(F), steps };
    }
  }
  return null;
}
export const sym = { R, fracM, ratFn, qpoly, polyTex, solvePolyQ, pdivmod, polyToNode, nodeStr, texOf, symbolsOf, hasSym, rationalCancel };
export function isolateFor(fStr: string, v: string): string | null {
  try { const n = P(fStr); const out: any[] = []; if (!isoRec(n, v, C(0), out) || out.length !== 1) return null; return nodeStr(out[0]); } catch { return null; }
}
export function substituteSym(str: string, v: string, by: string): string { const n = P(str); return nodeStr(n.transform((x: any) => (x.isSymbolNode && x.name === v ? P('(' + by + ')') : x))); }
export function evalStr(str: string, sc: Record<string, number> = {}): number { try { const r = P(str).evaluate(sc); return typeof r === 'number' ? r : NaN; } catch { return NaN; } }
