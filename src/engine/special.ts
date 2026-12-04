// دوال خاصة عددية (double precision) — مبنية على خوارزميات رياضية معيارية
export const EULER_GAMMA = 0.5772156649015329;
const LG = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

export function gammaLn(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - gammaLn(1 - x);
  x -= 1;
  let a = LG[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += LG[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
export function gammaFn(x: number): number {
  if (Number.isInteger(x)) {
    if (x <= 0) return NaN;
    if (x < 171) { let r = 1; for (let i = 2; i < x; i++) r *= i; return r; }
    return Infinity;
  }
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gammaFn(1 - x));
  return Math.exp(gammaLn(x));
}
export function betaFn(a: number, b: number) { return Math.exp(gammaLn(a) + gammaLn(b) - gammaLn(a + b)) * (a > 0 && b > 0 ? 1 : NaN); }

export function erf(x: number): number {
  if (Number.isNaN(x)) return NaN;
  const ax = Math.abs(x);
  if (ax > 6) return Math.sign(x);
  if (ax > 2.5) return Math.sign(x) * (1 - erfcPos(ax));
  // 2/sqrt(pi) e^{-x^2} sum 2^n x^{2n+1}/(2n+1)!!
  let term = ax, sum = ax;
  for (let n = 1; n < 200; n++) { term *= 2 * ax * ax / (2 * n + 1); sum += term; if (term < 1e-18 * sum) break; }
  return Math.sign(x) * 2 / Math.sqrt(Math.PI) * Math.exp(-ax * ax) * sum;
}
function erfcPos(x: number): number {
  if (x > 27) return 0;
  let f = x;
  for (let k = 90; k >= 1; k--) f = x + (k / 2) / f;
  return Math.exp(-x * x) / (Math.sqrt(Math.PI) * f);
}
export function erfc(x: number): number {
  if (x >= 2.5) return erfcPos(x);
  if (x <= -2.5) return 2 - erfcPos(-x);
  return 1 - erf(x);
}

// تكامل غاوس-ليجندر مركب 16 نقطة
const GL_X = [0.0950125098376374, 0.2816035507792589, 0.4580167776572274, 0.6178762444026438, 0.755404408355003, 0.8656312023878318, 0.9445750230732326, 0.9894009349916499];
const GL_W = [0.1894506104550685, 0.1826034150449236, 0.1691565193950025, 0.1495959888165767, 0.1246289712555339, 0.0951585116824928, 0.0622535239386479, 0.0271524594117541];
export function gl(f: (t: number) => number, a: number, b: number, n = 1): number {
  let total = 0;
  const h = (b - a) / n;
  for (let k = 0; k < n; k++) {
    const lo = a + k * h, hi = lo + h, m = (lo + hi) / 2, r = (hi - lo) / 2;
    let s = 0;
    for (let i = 0; i < 8; i++) s += GL_W[i] * (f(m + r * GL_X[i]) + f(m - r * GL_X[i]));
    total += s * r;
  }
  return total;
}
export function simpson(f: (t: number) => number, a: number, b: number, n = 2000): number {
  if (n % 2) n++;
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return s * h / 3;
}

export function besselJ(n: number, x: number): number {
  if (Number.isInteger(n)) {
    const N = Math.ceil(64 + 2 * Math.abs(x) + Math.abs(n));
    const f = (t: number) => Math.cos(n * t - x * Math.sin(t));
    let s = 0.5 * (f(0) + f(Math.PI));
    for (let i = 1; i < N; i++) s += f(Math.PI * i / N);
    return s / N;
  }
  if (x < 0) return NaN;
  if (x > 30) throw new Error('besselJ: رتبة غير صحيحة مع x كبيرة غير مدعومة');
  let term = Math.pow(x / 2, n) / gammaFn(n + 1), sum = term;
  for (let k = 1; k < 300; k++) { term *= -(x * x / 4) / (k * (k + n)); sum += term; if (Math.abs(term) < 1e-18 * Math.abs(sum) && k > x) break; }
  return sum;
}
export function besselI(n: number, x: number): number {
  const nu = Math.abs(Number.isInteger(n) ? n : n);
  if (x < 0 && !Number.isInteger(n)) return NaN;
  const ax = Math.abs(x);
  let term = Math.pow(ax / 2, nu) / gammaFn(nu + 1), sum = term;
  for (let k = 1; k < 2000; k++) { term *= (ax * ax / 4) / (k * (k + nu)); sum += term; if (term < 1e-18 * sum) break; }
  return (x < 0 && Math.abs(n) % 2 === 1) ? -sum : sum;
}
export function besselY(n: number, x: number): number {
  if (!(x > 0)) return NaN;
  if (!Number.isInteger(n)) {
    // Y_v = (J_v cos(v pi) - J_-v)/sin(v pi)
    return (besselJ(n, x) * Math.cos(n * Math.PI) - besselJ(-n, x)) / Math.sin(n * Math.PI);
  }
  const m = Math.abs(n);
  const first = simpson((t) => Math.sin(x * Math.sin(t) - m * t), 0, Math.PI, 4000) / Math.PI;
  let T = 1; while (x * Math.sinh(T) - m * T < 45 && T < 60) T += 0.5;
  const sgn = m % 2 ? -1 : 1;
  const second = simpson((t) => (Math.exp(m * t) + sgn * Math.exp(-m * t)) * Math.exp(-x * Math.sinh(t)), 0, T, 6000) / Math.PI;
  const y = first - second;
  return (n < 0 && m % 2) ? -y : y;
}
export function besselK(n: number, x: number): number {
  if (!(x > 0)) return NaN;
  let T = 1; while (x * Math.cosh(T) - Math.abs(n) * T < 50 && T < 60) T += 0.5;
  return simpson((t) => Math.exp(-x * Math.cosh(t)) * Math.cosh(n * t), 0, T, 4000);
}

export function Si(x: number): number {
  if (x === 0) return 0;
  const ax = Math.abs(x);
  const v = gl((t) => (t === 0 ? 1 : Math.sin(t) / t), 0, ax, Math.ceil(ax) + 1);
  return x < 0 ? -v : v;
}
export function Ci(x: number): number {
  if (!(x > 0)) return NaN;
  return EULER_GAMMA + Math.log(x) + gl((t) => (t === 0 ? 0 : (Math.cos(t) - 1) / t), 0, x, Math.ceil(x) + 1);
}
function E1(x: number): number {
  if (x <= 1) {
    let sum = 0, term = 1;
    for (let k = 1; k < 100; k++) { term *= -x / k; sum += -term / k; if (Math.abs(term / k) < 1e-18) break; }
    return -EULER_GAMMA - Math.log(x) + sum;
  }
  // Lentz continued fraction
  let b = x + 1, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 300; i++) {
    const an = -i * i; b += 2; d = 1 / (an * d + b); c = b + an / c; const del = c * d; h *= del; if (Math.abs(del - 1) < 1e-16) break;
  }
  return h * Math.exp(-x);
}
export function Ei(x: number): number {
  if (x === 0) return -Infinity;
  if (x < 0) return -E1(-x);
  if (x > 700) return Infinity;
  let sum = 0, term = 1;
  for (let k = 1; k < 3000; k++) { term *= x / k; const t = term / k; sum += t; if (t < 1e-18 * Math.abs(sum) && k > x) break; }
  return EULER_GAMMA + Math.log(x) + sum;
}
export function li(x: number): number { return x > 0 && x !== 1 ? Ei(Math.log(x)) : x === 1 ? -Infinity : NaN; }

export function digamma(x: number): number {
  if (x <= 0 && Number.isInteger(x)) return NaN;
  if (x < 0) return digamma(1 - x) - Math.PI / Math.tan(Math.PI * x);
  let r = 0;
  while (x < 7) { r -= 1 / x; x += 1; }
  const f = 1 / (x * x);
  return r + Math.log(x) - 0.5 / x - f * (1 / 12 - f * (1 / 120 - f * (1 / 252 - f * (1 / 240 - f / 132))));
}
export function zeta(s: number): number {
  if (!(s > 1)) { if (s === 1) return Infinity; throw new Error('zeta: مدعومة للقيم s>1 فقط'); }
  const N = 24; let sum = 0;
  for (let k = 1; k < N; k++) sum += Math.pow(k, -s);
  sum += Math.pow(N, 1 - s) / (s - 1) + 0.5 * Math.pow(N, -s);
  const B = [1 / 6, -1 / 30, 1 / 42, -1 / 30, 5 / 66, -691 / 2730, 7 / 6];
  let fac = s, fact = 2;
  for (let j = 1; j <= 7; j++) {
    sum += (B[j - 1] / fact) * fac * Math.pow(N, -s - 2 * j + 1);
    fac *= (s + 2 * j - 1) * (s + 2 * j);
    fact *= (2 * j + 1) * (2 * j + 2);
  }
  return sum;
}
export function fibNum(n: number): number {
  if (!Number.isInteger(n) || n < 0) return NaN;
  let a = 0, b = 1; for (let i = 0; i < n; i++) { [a, b] = [b, a + b]; if (!isFinite(b)) return Infinity; } return a;
}

export function toArray2(A: any): number[][] { return Array.isArray(A) ? (Array.isArray(A[0]) ? A : [A]) : (A.toArray ? toArray2(A.toArray()) : [[A]]); }
export function rankOf(Ain: any, tol = 1e-10): number {
  const A = toArray2(Ain).map((r: number[]) => r.map(Number));
  const m = A.length, n = A[0].length; let rank = 0;
  const scale = Math.max(1, ...A.flat().map(Math.abs));
  for (let c = 0; c < n && rank < m; c++) {
    let p = rank; for (let i = rank + 1; i < m; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
    if (Math.abs(A[p][c]) <= tol * scale) continue;
    [A[p], A[rank]] = [A[rank], A[p]];
    for (let i = rank + 1; i < m; i++) { const f = A[i][c] / A[rank][c]; for (let j = c; j < n; j++) A[i][j] -= f * A[rank][j]; }
    rank++;
  }
  return rank;
}
