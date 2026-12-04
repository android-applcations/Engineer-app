// تنسيق الأعداد: عشري / علمي / هندسي / فواصل
export interface FmtSettings {
  decimals: number;            // -1 تلقائي، وإلا عدد المنازل العشرية الثابت
  notation: 'auto' | 'sci' | 'eng' | 'fix';
  decimalSep: '.' | ',' | '٫';
  grouping: boolean;
  rounding: 'nearest' | 'floor' | 'ceil' | 'trunc';
  precision: number;           // دقة الحساب (خانات معنوية)
  sig: number;                 // الخانات المعنوية المعروضة في الوضع التلقائي
}
export interface Dec { neg: boolean; digits: string; exp: number } // القيمة = 0.d1d2... لا: d1.d2d3... × 10^exp

export function parseDec(s: string): Dec {
  s = s.trim();
  const neg = s.startsWith('-'); if (neg || s.startsWith('+')) s = s.slice(1);
  let e = 0; const ei = s.search(/[eE]/);
  if (ei >= 0) { e = parseInt(s.slice(ei + 1), 10); s = s.slice(0, ei); }
  let [ip, fp = ''] = s.split('.');
  let all = ip + fp; let pointPos = ip.length; // الفاصلة بعد pointPos أرقام
  const lead = all.length - all.replace(/^0+/, '').length;
  all = all.slice(lead); pointPos -= lead;
  all = all.replace(/0+$/, '');
  if (!all) return { neg: false, digits: '0', exp: 0 };
  return { neg, digits: all, exp: pointPos - 1 + e };
}
function sepTex(s: FmtSettings) { return s.decimalSep === '.' ? '.' : '{,}'; }
function grpInt(i: string, tex: boolean, on: boolean) { return on ? i.replace(/\B(?=(\d{3})+(?!\d))/g, tex ? '\\,' : '\u202f') : i; }
export interface Fmt { tex: string; plain: string }

export function renderDec(d: Dec, st: FmtSettings, keepZeros = false): Fmt {
  if (d.digits === '0') return { tex: '0', plain: '0' };
  const sgn = d.neg ? '-' : '';
  const sciLike = (mant: string, e: number): Fmt => {
    const [i, f = ''] = mant.split('.');
    const ft = f ? sepTex(st) + f : ''; const fp = f ? (st.decimalSep === '.' ? '.' : st.decimalSep) + f : '';
    return { tex: `${sgn}${i}${ft}${e === 0 ? '' : `\\times10^{${e}}`}`, plain: `${sgn}${i}${fp}${e === 0 ? '' : '×10^' + e}` };
  };
  let mode = st.notation === 'fix' ? 'auto' : st.notation;
  if (mode === 'auto') {
    const big = d.exp >= 15 && d.digits.length < d.exp + 1 - 0; // أعداد صحيحة ضخمة تُعرض علمياً
    if (d.exp >= 21 || d.exp < -6 || (big && d.exp >= 15 && d.digits.length <= 16)) mode = 'sci';
  }
  if (mode === 'sci') { const m = d.digits[0] + (d.digits.length > 1 ? '.' + d.digits.slice(1) : ''); return sciLike(m, d.exp); }
  if (mode === 'eng') {
    const e3 = Math.floor(d.exp / 3) * 3, sh = d.exp - e3;
    const dg = d.digits.padEnd(sh + 1, '0');
    const m = dg.slice(0, sh + 1) + (dg.length > sh + 1 ? '.' + dg.slice(sh + 1) : '');
    return sciLike(m, e3);
  }
  let ip: string, fp: string;
  if (d.exp >= 0) { const dg = d.digits.padEnd(d.exp + 1, '0'); ip = dg.slice(0, d.exp + 1); fp = dg.slice(d.exp + 1); }
  else { ip = '0'; fp = '0'.repeat(-d.exp - 1) + d.digits; }
  void keepZeros;
  const fsepT = fp ? sepTex(st) + fp : '', fsepP = fp ? (st.decimalSep === '.' ? '.' : st.decimalSep) + fp : '';
  return { tex: sgn + grpInt(ip, true, st.grouping) + fsepT, plain: sgn + grpInt(ip, false, st.grouping) + fsepP };
}

// تحويل رقم double إلى سلسلة عشرية حسب الإعدادات
export function decFloat(x: number, st: FmtSettings): string {
  if (x === 0) return '0';
  if (st.decimals >= 0 && st.notation !== 'sci' && st.notation !== 'eng') {
    const k = Math.min(st.decimals, 100); const p = 10 ** k; let y = x;
    if (st.rounding === 'floor') y = Math.floor(x * p + 1e-9) / p; else if (st.rounding === 'ceil') y = Math.ceil(x * p - 1e-9) / p; else if (st.rounding === 'trunc') y = Math.trunc(x * p) / p;
    if (Math.abs(y) < 1e21) return y.toFixed(Math.min(k, 100));
  }
  if (Number.isInteger(x) && Math.abs(x) < 2 ** 53) return String(x);
  const sig = st.decimals >= 0 && (st.notation === 'sci' || st.notation === 'eng') ? st.decimals + 1 : st.sig;
  return x.toPrecision(Math.max(1, Math.min(sig, 100)));
}
export function decBig(x: any, st: FmtSettings): string {
  if (x.isZero()) return '0';
  if (st.decimals >= 0 && st.notation !== 'sci' && st.notation !== 'eng') {
    const rm = st.rounding === 'floor' ? 3 : st.rounding === 'ceil' ? 2 : st.rounding === 'trunc' ? 1 : 4;
    return x.toDecimalPlaces(Math.min(st.decimals, 1000), rm).toFixed();
  }
  const sig = st.decimals >= 0 && (st.notation === 'sci' || st.notation === 'eng') ? st.decimals + 1 : Math.min(st.sig, st.precision);
  return x.toSignificantDigits(sig).toExponential();
}
export function fmtFloat(x: number, st: FmtSettings): Fmt {
  if (!isFinite(x)) return { tex: x > 0 ? '\\infty' : x < 0 ? '-\\infty' : '\\text{NaN}', plain: String(x) };
  return renderDec(parseDec(decFloat(x, st)), st);
}
