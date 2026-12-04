import { raw } from '../engine/mathenv';
import { fmtFloat } from '../engine/format';
import { prep } from '../ui/PlotView';
import { UserErr } from './types';
import * as X from '../engine/exact';
import { sym } from '../engine/symbolic';

export const R: any = raw;
export const SF: any = { decimals: -1, notation: 'auto', decimalSep: '.', grouping: false, rounding: 'nearest', precision: 15, sig: 10 };
export const tx = (x: number, sig = 10) => fmtFloat(x, { ...SF, sig }).tex;
export const pl = (x: number, sig = 10) => fmtFloat(x, { ...SF, sig }).plain;
export function num(s: string, name = 'القيمة'): number {
  if (s === undefined || s.trim() === '') throw new UserErr(`${name}: حقل فارغ`);
  try { const r = R.evaluate(prep(s.replace(/،/g, '.').replace(/٫/g, '.'))); const v = typeof r === 'number' ? r : (r && typeof r.toNumber === 'function' ? r.toNumber() : NaN); if (!Number.isFinite(v)) throw 0; return v; } catch { throw new UserErr(`${name}: «${s}» ليست قيمة عددية صالحة (يمكن كتابة 1/3 أو pi أو sqrt(2))`); }
}
export function optNum(s: string | undefined): number | null { if (s === undefined || s.trim() === '') return null; return num(s); }
export function list(s: string, name = 'البيانات'): number[] {
  const parts = s.split(/[\s;\n\t]+|,(?!\d{3}\b)|،/).map((t) => t.trim()).filter(Boolean);
  if (!parts.length) throw new UserErr(`${name}: لم تُدخل أي قيمة`);
  return parts.map((p) => num(p, name));
}
export function matrix(s: string, name = 'المصفوفة'): number[][] {
  const rows = s.split(/\n|;/).map((r) => r.trim()).filter(Boolean).map((r) => r.split(/[\s,]+/).filter(Boolean).map((e) => num(e, name)));
  if (!rows.length) throw new UserErr(`${name}: فارغة`);
  const w = rows[0].length; if (rows.some((r) => r.length !== w)) throw new UserErr(`${name}: يجب أن تتساوى صفوفها في عدد الأعمدة`);
  return rows;
}
export function texMat(A: (number | string)[][], f: (x: number) => string = tx): string { return `\\begin{pmatrix}${A.map((r) => r.map((e) => (typeof e === 'number' ? f(e) : e)).join('&')).join('\\\\')}\\end{pmatrix}`; }
export function exprTex(s: string): string { try { return sym.texOf(sym.R.parse(prep(s))); } catch { return s; } }
export function parseExpr(s: string): any { try { return sym.R.parse(prep(s)); } catch (e: any) { throw new UserErr(`صيغة غير صحيحة «${s}»: ${e.message}`); } }
export function fnOf(s: string, args = ['x']): (...a: number[]) => number {
  const code = (() => { try { return R.compile(prep(s)); } catch (e: any) { throw new UserErr(`صيغة غير صحيحة «${s}»: ${e.message}`); } })();
  const sc: any = {};
  return (...a: number[]) => { args.forEach((n, i) => (sc[n] = a[i])); try { const r = code.evaluate(sc); return typeof r === 'number' ? r : r && typeof r.re === 'number' && Math.abs(r.im) < 1e-12 ? r.re : NaN; } catch { return NaN; } };
}
export const nm = (x: number, d = 6) => (Number.isFinite(x) ? String(+x.toPrecision(d)) : String(x));
// ---------- مصفوفات نسبية دقيقة
export type QM = X.Ex[][];
export const qOf = (x: number): X.Ex => { const f = sym.fracM.fraction(x); return X.mk(BigInt(f.s * f.n), BigInt(f.d)); };
export const isRational = (x: number) => { try { const f = sym.fracM.fraction(x); return Math.abs(f.s * f.n / f.d - x) <= 1e-12 * Math.max(1, Math.abs(x)); } catch { return false; } };
export function qmat(s: string, name = 'المصفوفة'): QM | null {
  const rows = s.split(/\n|;/).map((r) => r.trim()).filter(Boolean).map((r) => r.split(/[\s,]+/).filter(Boolean));
  const out: QM = [];
  for (const r of rows) { const row: X.Ex[] = []; for (const e of r) { const m = /^(-?\d+)\/(\d+)$/.exec(e); if (m) { row.push(X.mk(BigInt(m[1]), BigInt(m[2]))); continue; } const v = num(e, name); if (!isRational(v)) return null; row.push(qOf(v)); } out.push(row); }
  if (!out.length) throw new UserErr(name + ': فارغة'); if (out.some((r) => r.length !== out[0].length)) throw new UserErr(name + ': يجب أن تتساوى صفوفها في عدد الأعمدة');
  return out;
}
export const qt = (q: X.Ex) => X.exTex(q);
export const texQ = (M: QM) => `\\begin{pmatrix}${M.map((r) => r.map(qt).join('&')).join('\\\\')}\\end{pmatrix}`;
export const qnum = (M: QM) => M.map((r) => r.map(X.toNumber));
const Z = X.fromInt(0), O = X.fromInt(1);
export function rrefQ(A: QM, steps?: { title: string; tex: string }[], reduced = true): { R: QM; pivots: number[]; swaps: number; det: X.Ex } {
  const M = A.map((r) => r.slice()); const m = M.length, n = M[0].length; let r = 0; const pivots: number[] = []; let swaps = 0; let det = O;
  for (let c = 0; c < n && r < m; c++) {
    let p = -1; for (let i = r; i < m; i++) if (!X.isZero(M[i][c])) { p = i; break; }
    if (p < 0) continue;
    if (p !== r) { [M[p], M[r]] = [M[r], M[p]]; swaps++; steps?.push({ title: `تبديل الصفين R${r + 1} ↔ R${p + 1}`, tex: texQ(M) }); }
    const pv = M[r][c]; det = X.mul(det, pv);
    if (reduced && !X.eq1(pv)) { M[r] = M[r].map((e) => X.div(e, pv)); steps?.push({ title: `قسمة R${r + 1} على ${X.exPlain(pv)} لجعل العنصر المحوري 1`, tex: texQ(M) }); }
    for (let i = reduced ? 0 : r + 1; i < m; i++) { if (i === r || X.isZero(M[i][c])) continue; const f = reduced ? M[i][c] : X.div(M[i][c], pv); M[i] = M[i].map((e, j) => X.sub(e, X.mul(f, M[r][j]))); steps?.push({ title: `R${i + 1} ← R${i + 1} − (${X.exPlain(f)})·R${r + 1}`, tex: texQ(M) }); }
    pivots.push(c); r++;
  }
  if (swaps % 2) det = X.neg(det);
  if (pivots.length < Math.min(m, n)) det = Z;
  return { R: M, pivots, swaps, det };
}
export const mulQ = (A: QM, B: QM): QM => A.map((r) => B[0].map((_, j) => r.reduce((s, e, k) => X.add(s, X.mul(e, B[k][j])), Z)));
export const identQ = (n: number): QM => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? O : Z)));
export const transposeQ = (A: QM): QM => A[0].map((_, j) => A.map((r) => r[j]));
export function nullspaceQ(A: QM): QM[] {
  const { R: Rm, pivots } = rrefQ(A); const n = A[0].length; const free = Array.from({ length: n }, (_, i) => i).filter((i) => !pivots.includes(i));
  return free.map((f) => { const v: X.Ex[] = Array(n).fill(Z); v[f] = O; pivots.forEach((pc, ri) => { v[pc] = X.neg(Rm[ri][f]); }); return v.map((e) => [e]); });
}
export function invQ(A: QM): QM | null {
  const n = A.length; const aug = A.map((r, i) => [...r, ...identQ(n)[i]]); const { R: Rm, pivots } = rrefQ(aug);
  if (pivots.slice(0, n).join() !== Array.from({ length: n }, (_, i) => i).join()) return null; return Rm.map((r) => r.slice(n));
}
