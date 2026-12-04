import { create, all } from 'mathjs';
import * as sp from './special';

export type AngleMode = 'deg' | 'rad' | 'grad';
export interface Fix { label: string; action: string; arg?: any }

export class MathErr extends Error {
  code: string; fix?: Fix; detail?: string;
  constructor(code: string, msg: string, fix?: Fix, detail?: string) { super(msg); this.code = code; this.fix = fix; this.detail = detail; }
}

export const state = { angle: 'deg' as AngleMode, complex: false };

const cache = new Map<number, any>();

function build(cfg: any): any {
  const m: any = create(all, cfg);
  const factor = () => (state.angle === 'deg' ? m.divide(m.pi, 180) : state.angle === 'grad' ? m.divide(m.pi, 200) : null);
  const isColl = (x: any) => Array.isArray(x) || m.isMatrix(x);
  const toRad = (x: any): any => { const f = factor(); if (!f || m.isComplex(x)) return x; if (isColl(x)) return m.map(x, toRad); return m.multiply(x, f); };
  const fromRad = (x: any): any => { const f = factor(); if (!f || m.isComplex(x)) return x; if (isColl(x)) return m.map(x, fromRad); return m.divide(x, f); };
  const num = (x: any): number => (typeof x === 'number' ? x : m.isBigNumber(x) ? x.toNumber() : NaN);
  const real = (x: any) => !m.isComplex(x) && !isColl(x) && typeof x !== 'string';
  const realMode = () => !state.complex;
  const cplxFix: Fix = { label: 'فعّل الأعداد المركبة', action: 'complex-on' };
  const over: any = {};
  const O = (n: string) => m[n];

  for (const n of ['sin', 'cos', 'tan', 'sec', 'csc', 'cot']) {
    const f = O(n);
    over[n] = (x: any) => {
      if (n === 'tan' || n === 'sec') {
        if (real(x)) { const c = Math.abs(num(m.cos(toRad(x)))); if (c < 1e-14) throw new MathErr('tan_undefined', `${n} غير معرّفة عند هذه الزاوية (المقام = 0)`, undefined, 'الزاوية تقابل مضاعفاً فردياً لـ 90° (π/2).'); }
      }
      if ((n === 'cot' || n === 'csc') && real(x)) { const s = Math.abs(num(m.sin(toRad(x)))); if (s < 1e-14) throw new MathErr('cot_undefined', `${n} غير معرّفة عند هذه الزاوية (المقام = 0)`); }
      return f(toRad(x));
    };
  }
  const domainChecks: Record<string, (x: number) => boolean> = {
    asin: (x) => Math.abs(x) > 1, acos: (x) => Math.abs(x) > 1, acosh: (x) => x < 1, atanh: (x) => Math.abs(x) > 1, asech: (x) => x <= 0 || x > 1, acsc: (x) => Math.abs(x) < 1, asec: (x) => Math.abs(x) < 1,
  };
  for (const n of ['asin', 'acos', 'atan', 'asec', 'acsc', 'acot']) {
    const f = O(n);
    over[n] = (x: any) => {
      if (real(x) && realMode() && domainChecks[n]?.(num(x))) throw new MathErr('domain_' + n, `${n}(${num(x)}) خارج المجال الحقيقي`, cplxFix, n === 'asin' || n === 'acos' ? 'المجال المسموح: −1 ≤ x ≤ 1.' : undefined);
      return fromRad(f(x));
    };
  }
  for (const n of ['acosh', 'atanh', 'asech']) {
    const f = O(n);
    over[n] = (x: any) => { if (real(x) && realMode() && domainChecks[n](num(x))) throw new MathErr('domain_' + n, `${n}(${num(x)}) خارج المجال الحقيقي`, cplxFix); return f(x); };
  }
  { const f = O('atan2'); over.atan2 = (y: any, x: any) => fromRad(f(y, x)); }
  {
    const f = O('sqrt');
    over.sqrt = (x: any) => { if (real(x) && realMode() && num(x) < 0) throw new MathErr('domain_sqrt', `الجذر التربيعي لعدد سالب (${num(x)}) غير معرّف في الأعداد الحقيقية`, cplxFix, `√(−a) = i√a في الأعداد المركبة.`); return f(x); };
  }
  {
    const f = O('nthRoot');
    over.nthRoot = (x: any, n: any = 2) => { if (real(x) && real(n) && num(x) < 0 && num(n) % 2 === 0) throw new MathErr('domain_root', 'جذر زوجي لعدد سالب غير معرّف في الأعداد الحقيقية', cplxFix); return f(x, n); };
  }
  {
    const f = O('log');
    over.log = (x: any, b?: any) => {
      if (real(x) && realMode()) {
        const v = num(x);
        if (v === 0) throw new MathErr('domain_log', 'اللوغاريتم غير معرّف عند 0 (يتجه إلى −∞)');
        if (v < 0) throw new MathErr('domain_log', `اللوغاريتم غير معرّف للعدد السالب (${v}) في الأعداد الحقيقية`, cplxFix, 'يشترط أن يكون ما داخل اللوغاريتم أكبر من الصفر.');
      }
      if (b !== undefined) {
        if (real(b) && (num(b) <= 0 || num(b) === 1)) throw new MathErr('domain_logbase', 'أساس اللوغاريتم يجب أن يكون موجباً ومختلفاً عن 1');
        return f(x, b);
      }
      return f(x);
    };
    for (const n of ['log10', 'log2']) {
      const g = O(n);
      over[n] = (x: any) => { if (real(x) && realMode() && num(x) <= 0) throw new MathErr('domain_log', num(x) === 0 ? 'اللوغاريتم غير معرّف عند 0' : `اللوغاريتم غير معرّف للعدد السالب (${num(x)})`, num(x) < 0 ? cplxFix : undefined, 'يشترط أن يكون ما داخل اللوغاريتم أكبر من الصفر.'); return g(x); };
    }
  }
  {
    const f = O('divide');
    over.divide = (a: any, b: any) => {
      if (real(b) && (typeof b === 'number' ? b === 0 : m.isBigNumber(b) && b.isZero()) && !isColl(a)) throw new MathErr('div0', 'القسمة على صفر غير معرّفة', undefined, 'المقام يساوي صفراً؛ غيّر القيمة أو استخدم النهايات لدراسة السلوك قرب الصفر.');
      if (m.isComplex(b) && b.re === 0 && b.im === 0) throw new MathErr('div0', 'القسمة على صفر غير معرّفة');
      return f(a, b);
    };
  }
  {
    const f = O('factorial');
    over.factorial = (x: any) => {
      if (real(x)) { const v = num(x); if (v < 0 && Number.isInteger(v)) throw new MathErr('factorial', 'المضروب غير معرّف للأعداد الصحيحة السالبة'); if (v > 170 && typeof x === 'number') throw new MathErr('overflow', 'المضروب أكبر من الحد المسموح بالأعداد العشرية (n>170)', { label: 'ارفع الدقة', action: 'precision', arg: 60 }, 'استخدم عدداً صحيحاً: يُحسب بدقة كاملة بالأعداد الصحيحة الكبيرة.'); }
      return f(x);
    };
  }
  const nz = (f: (...a: number[]) => number) => (...a: any[]) => f(...a.map((x) => { if (m.isComplex(x)) throw new MathErr('complex_arg', 'هذه الدالة تقبل أعداداً حقيقية فقط'); return num(x); }));
  const extra: any = {
    ln: (x: any) => over.log(x),
    lg: (x: any) => over.log10(x),
    lb: (x: any) => over.log2(x),
    logb: (x: any, b: any) => over.log(x, b),
    fact: (x: any) => over.factorial(x),
    nCr: (n: any, r: any) => m.combinations(n, r),
    nPr: (n: any, r: any) => m.permutations(n, r),
    ip: (x: any) => m.fix(x),
    fp: (x: any) => m.subtract(x, m.fix(x)),
    sgn: (x: any) => m.sign(x),
    __deg: (x: any) => toRad(x),
    gamma: nz(sp.gammaFn),
    lgamma: nz(sp.gammaLn),
    beta: nz(sp.betaFn),
    erf: nz(sp.erf),
    erfc: nz(sp.erfc),
    besselJ: nz(sp.besselJ), besselY: nz(sp.besselY), besselI: nz(sp.besselI), besselK: nz(sp.besselK),
    Si: nz(sp.Si), Ci: nz(sp.Ci), Ei: nz(sp.Ei), li: nz(sp.li), zeta: nz(sp.zeta), digamma: nz(sp.digamma),
    fib: nz(sp.fibNum),
    rank: (A: any) => sp.rankOf(A),
    randInt: (a: any, b: any) => Math.floor(num(a) + Math.random() * (num(b) - num(a) + 1)),
    angle: (u: any, v: any) => { const a = m.toArray ? (m.isMatrix(u) ? u.toArray() : u) : u; const b = m.isMatrix(v) ? v.toArray() : v; const d = m.dot(a, b); const nn = m.multiply(m.norm(a), m.norm(b)); if (num(nn) === 0) throw new MathErr('zero_vector', 'الزاوية غير معرّفة مع المتجه الصفري'); let c = num(m.divide(d, nn)); c = Math.max(-1, Math.min(1, c)); return fromRad(Math.acos(c)); },
  };
  m.import({ ...over, ...extra }, { override: true });
  return m;
}

export const raw: any = create(all, {}); // نسخة رمزية (راديان) دون تعديل
let F: any;
export function mathF() { return (F ??= build({})); }
export function mathB(precision: number) {
  let b = cache.get(precision);
  if (!b) { b = build({ number: 'BigNumber', precision }); cache.set(precision, b); }
  return b;
}
