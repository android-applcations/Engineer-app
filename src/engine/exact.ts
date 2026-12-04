// حساب دقيق: كسور بأعداد صحيحة كبيرة (BigInt) + جذر تربيعي واحد  n/d·√r
import type { Node } from './latex';
import { CONSTS } from './latex';
import { MathErr } from './mathenv';

export interface Ex { n: bigint; d: bigint; r: bigint }
export class NotExact extends Error { constructor(m = 'not exact') { super(m); } }

const LIMIT_DIGITS = 4000;
const babs = (a: bigint) => (a < 0n ? -a : a);
export function bgcd(a: bigint, b: bigint): bigint { a = babs(a); b = babs(b); while (b) { [a, b] = [b, a % b]; } return a; }
export function isqrt(n: bigint): bigint {
  if (n < 0n) throw new NotExact();
  if (n < 2n) return n;
  let x = BigInt(Math.floor(Math.sqrt(Number(n)))) || 1n;
  if (n > 10n ** 300n) { x = 1n << BigInt(Math.ceil(n.toString(2).length / 2)); }
  for (;;) { const y = (x + n / x) >> 1n; if (babs(y - x) <= 1n) { x = y; break; } x = y; }
  while (x * x > n) x--;
  while ((x + 1n) * (x + 1n) <= n) x++;
  return x;
}
function checkSize(x: bigint) { if (x.toString().length > LIMIT_DIGITS) throw new NotExact('big'); }

// يفصل n = k²·m مع m خالٍ من المربعات
function squareFree(n: bigint): [bigint, bigint] {
  if (n <= 1n) return [1n, n];
  let k = 1n, m = n;
  for (let p = 2n; p <= 1000000n && p * p <= m; p += (p === 2n ? 1n : 2n)) {
    if (m % p === 0n) { let c = 0; while (m % p === 0n) { m /= p; c++; } k *= p ** BigInt(c >> 1); if (c & 1) { /* يبقى عامل واحد */ m *= p; /* سنعيد تقسيمه */ m = m; } }
  }
  // التصحيح: الحلقة أعلاه تعيد p للبقية الفردية؛ نحسب بطريقة أبسط
  return sf2(n);
}
function sf2(n: bigint): [bigint, bigint] {
  let k = 1n, m = n, sqfree = 1n;
  for (let p = 2n; p <= 1000000n && p * p <= m; p += p === 2n ? 1n : 2n) {
    if (m % p === 0n) { let c = 0; while (m % p === 0n) { m /= p; c++; } k *= p ** BigInt(c >> 1); if (c & 1) sqfree *= p; }
  }
  if (m > 1n) {
    if (m > 10n ** 12n) {
      const s = isqrt(m); if (s * s === m) { k *= s; m = 1n; } else throw new NotExact('factor');
    }
    sqfree *= m;
  }
  return [k, sqfree];
}
void squareFree;

export function mk(n: bigint, d: bigint, r: bigint = 1n): Ex {
  if (d === 0n) throw new MathErr('div0', 'القسمة على صفر غير معرّفة', undefined, 'المقام يساوي صفراً.');
  if (n === 0n) return { n: 0n, d: 1n, r: 1n };
  if (d < 0n) { n = -n; d = -d; }
  if (r !== 1n) { const [k, sf] = sf2(r); n *= k; r = sf; }
  const g = bgcd(n, d); if (g > 1n) { n /= g; d /= g; }
  checkSize(n); checkSize(d);
  return { n, d, r };
}
export const fromInt = (n: bigint | number): Ex => mk(BigInt(n), 1n);
export const eq1 = (a: Ex) => a.n === 1n && a.d === 1n && a.r === 1n;
export const isInt = (a: Ex) => a.d === 1n && a.r === 1n;
export const isRat = (a: Ex) => a.r === 1n;
export const isZero = (a: Ex) => a.n === 0n;
export function add(a: Ex, b: Ex): Ex {
  if (a.n === 0n) return b; if (b.n === 0n) return a;
  if (a.r !== b.r) throw new NotExact('radicals');
  return mk(a.n * b.d + b.n * a.d, a.d * b.d, a.r);
}
export const neg = (a: Ex): Ex => ({ ...a, n: -a.n });
export const sub = (a: Ex, b: Ex) => add(a, neg(b));
export function mul(a: Ex, b: Ex): Ex { return mk(a.n * b.n, a.d * b.d, a.r * b.r); }
export function inv(a: Ex): Ex {
  if (a.n === 0n) throw new MathErr('div0', 'القسمة على صفر غير معرّفة', undefined, 'المقام يساوي صفراً.');
  // 1/(n/d √r) = d√r /(n r)
  return mk(a.d, a.n * a.r, a.r);
}
export const div = (a: Ex, b: Ex) => mul(a, inv(b));
export function cmp(a: Ex, b: Ex): number { const s = sub(a, b); return s.n === 0n ? 0 : s.n > 0n ? 1 : -1; }
export function toNumber(a: Ex): number { return Number(exDecimal(a, 20)); }
export function powInt(a: Ex, k: bigint): Ex {
  if (k === 0n) { return fromInt(1); }
  if (k < 0n) return powInt(inv(a), -k);
  if (k > 100000n) throw new NotExact('exp');
  if (a.r === 1n && a.n !== 0n && babs(a.n) > 1n) { const est = a.n.toString().length * Number(k); if (est > LIMIT_DIGITS) throw new NotExact('big'); }
  let res = fromInt(1), base = a, e = k;
  while (e > 0n) { if (e & 1n) res = mul(res, base); e >>= 1n; if (e) base = mul(base, base); }
  return res;
}
export function sqrtEx(a: Ex): Ex {
  if (a.r !== 1n) throw new NotExact();
  if (a.n < 0n) throw new NotExact('neg');
  return mk(1n, a.d, a.n * a.d);
}
function nthRootInt(x: bigint, k: bigint): bigint | null {
  if (x < 0n) { if (k % 2n === 0n) return null; const r = nthRootInt(-x, k); return r === null ? null : -r; }
  if (x < 2n) return x;
  let lo = 0n, hi = 1n; while (hi ** k <= x) hi <<= 1n;
  while (lo < hi - 1n) { const mid = (lo + hi) >> 1n; if (mid ** k <= x) lo = mid; else hi = mid; }
  return lo ** k === x ? lo : null;
}
export function rootEx(a: Ex, k: bigint): Ex {
  if (k === 2n) return sqrtEx(a);
  if (a.r !== 1n || k < 1n || k > 200n) throw new NotExact();
  const nn = nthRootInt(a.n, k), dd = nthRootInt(a.d, k);
  if (nn === null || dd === null) throw new NotExact();
  return mk(nn, dd);
}
export function powEx(a: Ex, b: Ex): Ex {
  if (!isRat(b)) throw new NotExact();
  if (b.d === 1n) { if (a.n === 0n && b.n < 0n) throw new MathErr('div0', 'القسمة على صفر غير معرّفة (0 مرفوع لأس سالب)'); if (a.n === 0n && b.n === 0n) throw new NotExact(); return powInt(a, b.n); }
  if (a.n < 0n && b.d % 2n === 0n) throw new NotExact('neg-root');
  const r = rootEx(a, b.d); return powInt(r, b.n);
}
export function floorEx(a: Ex): bigint { if (a.r !== 1n) throw new NotExact(); const q = a.n / a.d; return a.n < 0n && a.n % a.d !== 0n ? q - 1n : q; }
export function fact(n: bigint): bigint { if (n < 0n || n > 3000n) throw new NotExact(); let r = 1n; for (let i = 2n; i <= n; i++) r *= i; return r; }
export function fibBig(n: bigint): bigint { if (n < 0n || n > 20000n) throw new NotExact(); let a = 0n, b = 1n; for (let i = 0n; i < n; i++) { [a, b] = [b, a + b]; } return a; }

// ---------- تحويل إلى نص عشري بدقة digits منزلة
export function exDecimal(a: Ex, digits: number): string {
  const G = digits + 14;
  const ten = 10n ** BigInt(G);
  let scaled: bigint;
  if (a.r === 1n) scaled = (babs(a.n) * ten) / a.d;
  else { const S = isqrt(a.r * ten * ten); scaled = (babs(a.n) * S) / a.d; }
  const drop = 10n ** BigInt(G - digits);
  let q = scaled / drop; if ((scaled % drop) * 2n >= drop) q += 1n;
  let s = q.toString();
  if (digits > 0) { s = s.padStart(digits + 1, '0'); s = s.slice(0, s.length - digits) + '.' + s.slice(s.length - digits); s = s.replace(/\.?0+$/, ''); }
  if (s === '') s = '0';
  return (a.n < 0n && s !== '0' ? '-' : '') + s;
}
export function exFromDecimal(s: string): Ex {
  const m = /^(\d*)(?:\.(\d*))?$/.exec(s); if (!m) throw new NotExact();
  const frac = m[2] || ''; return mk(BigInt((m[1] || '0') + frac), 10n ** BigInt(frac.length));
}
// تمثيل عشري دوري للكسر
export function repeating(a: Ex, maxLen = 120): { sign: string; int: string; nonrep: string; rep: string } | null {
  if (a.r !== 1n) return null;
  const sign = a.n < 0n ? '-' : ''; let n = babs(a.n); const d = a.d;
  const int = (n / d).toString(); let rem = n % d; const seen = new Map<string, number>(); let digits = '';
  while (rem !== 0n && !seen.has(rem.toString()) && digits.length < maxLen) {
    seen.set(rem.toString(), digits.length); rem *= 10n; digits += (rem / d).toString(); rem %= d;
  }
  if (rem === 0n) return { sign, int, nonrep: digits, rep: '' };
  if (seen.has(rem.toString())) { const st = seen.get(rem.toString())!; return { sign, int, nonrep: digits.slice(0, st), rep: digits.slice(st) }; }
  return null;
}
const grp = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, '\\,');
export function bigTex(b: bigint | string, group = true): string {
  const s = typeof b === 'bigint' ? b.toString() : b;
  const neg = s.startsWith('-'); const body = neg ? s.slice(1) : s;
  if (body.length > 60) return (neg ? '-' : '') + body.replace(/(\d{15})(?=\d)/g, '$1\\allowbreak ');
  return (neg ? '-' : '') + (group ? grp(body) : body);
}
export function exTex(a: Ex): string {
  const sgn = a.n < 0n ? '-' : ''; const n = babs(a.n);
  if (a.r === 1n) return a.d === 1n ? sgn + bigTex(n) : `${sgn}\\frac{${bigTex(n)}}{${bigTex(a.d)}}`;
  const root = `\\sqrt{${a.r}}`;
  const top = n === 1n ? root : `${bigTex(n)}${root}`;
  return a.d === 1n ? sgn + top : `${sgn}\\frac{${top}}{${bigTex(a.d)}}`;
}
export function mixedTex(a: Ex): string | null {
  if (a.r !== 1n || a.d === 1n) return null;
  const n = babs(a.n); const w = n / a.d; if (w === 0n) return null;
  return `${a.n < 0n ? '-' : ''}${w}\\frac{${n % a.d}}{${a.d}}`;
}
export function exPlain(a: Ex): string {
  const sgn = a.n < 0n ? '-' : ''; const n = babs(a.n);
  if (a.r === 1n) return a.d === 1n ? sgn + n : `${sgn}${n}/${a.d}`;
  return `${sgn}${n === 1n ? '' : n}√${a.r}${a.d === 1n ? '' : '/' + a.d}`;
}

// ---------- تقييم الشجرة بدقة
export interface ExCtx { vars: Record<string, Ex | undefined>; angle: 'deg' | 'rad' | 'grad'; budget: { n: number } }
const SIN: Record<number, [number, number, number]> = { // [n,d,r]
  0: [0, 1, 1], 30: [1, 2, 1], 45: [1, 2, 2], 60: [1, 2, 3], 90: [1, 1, 1],
};
function sinDeg(deg: bigint): Ex {
  let a = Number(((deg % 360n) + 360n) % 360n);
  let sign = 1; if (a > 180) { a -= 180; sign = -1; }
  if (a > 90) a = 180 - a;
  const t = SIN[a]; if (!t) throw new NotExact();
  const v = mk(BigInt(t[0]), BigInt(t[1]), BigInt(t[2]));
  return sign < 0 ? neg(v) : v;
}
function toDeg(a: Ex, ctx: ExCtx): bigint {
  if (ctx.angle === 'rad' || !isInt(a)) {
    if (ctx.angle === 'grad' && isRat(a)) { const d = mul(a, mk(9n, 10n)); if (isInt(d)) return d.n; }
    throw new NotExact();
  }
  if (ctx.angle === 'grad') { const d = mul(a, mk(9n, 10n)); if (!isInt(d)) throw new NotExact(); return d.n; }
  return a.n;
}

export function evalExact(n: Node, ctx: ExCtx): Ex {
  if (--ctx.budget.n < 0) throw new NotExact('budget');
  const ev = (x: Node) => evalExact(x, ctx);
  switch (n.t) {
    case 'num': return exFromDecimal(n.v.replace(/^\./, '0.').replace(/\.$/, ''));
    case 'val': if (n.ex) return mk(BigInt(n.ex.n), BigInt(n.ex.d), BigInt(n.ex.r)); throw new NotExact();
    case 'sym': { if (CONSTS.has(n.n)) throw new NotExact(); const v = ctx.vars[n.n]; if (v) return v; throw new NotExact(); }
    case 'neg': return neg(ev(n.a));
    case 'pct': return div(ev(n.a), fromInt(100));
    case 'abs': { const a = ev(n.a); return a.n < 0n ? neg(a) : a; }
    case 'fact': { const a = ev(n.a); if (!isInt(a)) throw new NotExact(); if (a.n < 0n) throw new MathErr('factorial', 'المضروب غير معرّف للأعداد الصحيحة السالبة'); return mk(fact(a.n), 1n); }
    case 'bin': {
      if (n.op === '+' || n.op === '-') {
        const a = ev(n.a);
        if (n.b.t === 'pct') { const p = ev(n.b.a); const f = mul(a, div(p, fromInt(100))); return n.op === '+' ? add(a, f) : sub(a, f); }
        const b = ev(n.b); return n.op === '+' ? add(a, b) : sub(a, b);
      }
      const a = ev(n.a), b = ev(n.b);
      if (n.op === '*') return mul(a, b);
      if (n.op === '/') return div(a, b);
      if (n.op === '^') return powEx(a, b);
      if (n.op === 'mod') { if (!isInt(a) || !isInt(b)) throw new NotExact(); if (b.n === 0n) throw new MathErr('div0', 'باقي القسمة على صفر غير معرّف'); const r = a.n % b.n; return fromInt(r !== 0n && (r < 0n) !== (b.n < 0n) ? r + b.n : r); }
      throw new NotExact();
    }
    case 'call': {
      const f = n.f; const A = n.args.map(ev);
      const a = A[0];
      switch (f) {
        case 'sqrt': return sqrtEx(a);
        case 'cbrt': return rootEx(a, 3n);
        case 'nthRoot': { const k = A[1]; if (!isInt(k)) throw new NotExact(); return rootEx(a, k.n); }
        case 'abs': return a.n < 0n ? neg(a) : a;
        case 'sgn': return fromInt(a.n > 0n ? 1 : a.n < 0n ? -1 : 0);
        case 'floor': return mk(floorEx(a), 1n);
        case 'ceil': return mk(-floorEx(neg(a)), 1n);
        case 'fix': case 'ip': return mk(a.n < 0n ? -floorEx(neg(a)) : floorEx(a), 1n);
        case 'fp': { const t = a.n < 0n ? -floorEx(neg(a)) : floorEx(a); return sub(a, mk(t, 1n)); }
        case 'round': { if (A.length > 1) throw new NotExact(); const h = fromInt(0); void h; const fl = floorEx(add(a, mk(1n, 2n))); const fa = a.n < 0n ? -floorEx(add(neg(a), mk(1n, 2n))) : fl; return mk(fa, 1n); }
        case 'fact': if (!isInt(a) || a.n < 0n) throw new NotExact(); return mk(fact(a.n), 1n);
        case 'gcd': { if (!A.every(isInt)) throw new NotExact(); return mk(A.reduce((g, x) => bgcd(g, x.n), 0n), 1n); }
        case 'lcm': { if (!A.every(isInt)) throw new NotExact(); return mk(A.reduce((l, x) => (l === 0n || x.n === 0n ? 0n : (l * babs(x.n)) / bgcd(l, x.n)), 1n), 1n); }
        case 'nCr': case 'nPr': {
          const [N, R] = A; if (!isInt(N) || !isInt(R)) throw new NotExact();
          if (N.n < 0n || R.n < 0n || R.n > N.n) throw new MathErr('domain_comb', 'يشترط 0 ≤ r ≤ n وأعداد صحيحة في التباديل والتوافيق');
          if (N.n > 100000n) throw new NotExact();
          let res = 1n; const r = f === 'nCr' && R.n > N.n - R.n ? N.n - R.n : R.n;
          for (let i = 0n; i < r; i++) { res *= N.n - i; if (f === 'nCr') res /= i + 1n; }
          return mk(res, 1n);
        }
        case 'fib': if (!isInt(a)) throw new NotExact(); return mk(fibBig(a.n), 1n);
        case 'mod': case 'rem': { const [x, y] = A; if (!isInt(x) || !isInt(y)) throw new NotExact(); if (y.n === 0n) throw new MathErr('div0', 'باقي القسمة على صفر غير معرّف'); const r = x.n % y.n; return fromInt(f === 'mod' && r !== 0n && (r < 0n) !== (y.n < 0n) ? r + y.n : r); }
        case 'max': return A.reduce((m, x) => (cmp(x, m) > 0 ? x : m));
        case 'min': return A.reduce((m, x) => (cmp(x, m) < 0 ? x : m));
        case 'eulerPhi': { if (!isInt(a) || a.n < 1n || a.n > 10n ** 12n) throw new NotExact(); let x = a.n, res = a.n; for (let p = 2n; p * p <= x; p++) if (x % p === 0n) { while (x % p === 0n) x /= p; res -= res / p; } if (x > 1n) res -= res / x; return mk(res, 1n); }
        case '__deg': { if (ctx.angle === 'deg') return a; if (ctx.angle === 'grad') return mul(a, mk(10n, 9n)); throw new NotExact(); }
        case 'sin': return sinDeg(toDeg(a, ctx));
        case 'cos': return sinDeg(toDeg(a, ctx) + 90n);
        case 'tan': { const d = toDeg(a, ctx); const c = sinDeg(d + 90n); if (c.n === 0n) throw new MathErr('tan_undefined', 'tan غير معرّفة عند هذه الزاوية (المقام = 0)'); return div(sinDeg(d), c); }
        case 'cot': { const d = toDeg(a, ctx); const s = sinDeg(d); if (s.n === 0n) throw new MathErr('cot_undefined', 'cot غير معرّفة عند هذه الزاوية'); return div(sinDeg(d + 90n), s); }
        case 'sec': { const d = toDeg(a, ctx); const c = sinDeg(d + 90n); if (c.n === 0n) throw new MathErr('tan_undefined', 'sec غير معرّفة عند هذه الزاوية'); return inv(c); }
        case 'csc': { const d = toDeg(a, ctx); const s = sinDeg(d); if (s.n === 0n) throw new MathErr('cot_undefined', 'csc غير معرّفة عند هذه الزاوية'); return inv(s); }
        case 'exp': case 'ln': case 'log10': case 'lg': case 'lb': case 'logb': {
          if (f === 'ln' && isInt(a) && a.n === 1n) return fromInt(0);
          if ((f === 'log10' || f === 'lg') && isInt(a)) { if (a.n <= 0n) throw new NotExact(); let k = 0n, x = a.n; while (x % 10n === 0n) { x /= 10n; k++; } if (x === 1n) return mk(k, 1n); }
          if (f === 'lb' && isInt(a) && a.n > 0n) { let k = 0n, x = a.n; while (x % 2n === 0n) { x /= 2n; k++; } if (x === 1n) return mk(k, 1n); }
          if (f === 'logb' && isInt(a) && isInt(A[1]) && a.n > 0n && A[1].n > 1n) { let k = 0n, x = a.n; const b = A[1].n; while (x % b === 0n) { x /= b; k++; } if (x === 1n) return mk(k, 1n); }
          if (f === 'exp' && a.n === 0n) return fromInt(1);
          throw new NotExact();
        }
      }
      throw new NotExact();
    }
    default: throw new NotExact();
  }
}
