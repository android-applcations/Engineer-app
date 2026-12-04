import { evaluate, type CalcOut, type EngineSettings } from '../engine/calc';

export interface DFix { label: string; kind: 'latex' | 'setting' | 'focus' | 'tour' | 'section' | 'assistant'; latex?: string; patch?: any; tour?: string; section?: string; query?: string }
export interface Diag { sev: 'error' | 'warn' | 'info' | 'wait'; code: string; title: string; detail?: string; loc?: { before: string; at: string; after: string }; fixes: DFix[] }

function matchBrace(s: string, i: number): number { let d = 0; for (let k = i; k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}') { d--; if (d === 0) return k; } } return -1; }
function findZeroDen(latex: string, st: EngineSettings): { start: number; end: number } | null {
  let from = 0;
  for (let n = 0; n < 12; n++) {
    const i = latex.indexOf('\\frac', from); if (i < 0) break; from = i + 5;
    const a0 = latex.indexOf('{', i); if (a0 < 0) break; const a1 = matchBrace(latex, a0); if (a1 < 0) break;
    const b0 = latex.indexOf('{', a1); if (b0 < 0) break; const b1 = matchBrace(latex, b0); if (b1 < 0) break;
    const den = latex.slice(b0 + 1, b1);
    const r = evaluate(den, st, {});
    if (r.ok && r.kind !== 'symbolic' && Number(r.value?.v) === 0) return { start: i, end: b1 + 1 };
  }
  const m = /\\div\s*(0(?![\d.]))/.exec(latex) || /\/\s*(0(?![\d.]))/.exec(latex);
  if (m) return { start: m.index, end: m.index + m[0].length };
  return null;
}
function locOf(latex: string, pos: number, len = 6) { const p = Math.max(0, Math.min(latex.length, pos)); return { before: latex.slice(Math.max(0, p - 24), p), at: latex.slice(p, p + len) || '⏎', after: latex.slice(p + len, p + len + 18) }; }
function stripTrailingOp(latex: string) { return latex.replace(/(\\times|\\cdot|\\div|\\bmod|\\pm|\+|-|\*|\/|\^|_|=)\s*$/, '').trimEnd(); }
function removeUnmatchedClose(latex: string) {
  let depth = 0; for (let i = 0; i < latex.length; i++) { if (latex.startsWith('\\left(', i)) { depth++; i += 5; } else if (latex.startsWith('\\right)', i)) { depth--; i += 6; if (depth < 0) return latex.slice(0, i - 6) + latex.slice(i + 1); } else if (latex[i] === '(') depth++; else if (latex[i] === ')') { depth--; if (depth < 0) return latex.slice(0, i) + latex.slice(i + 1); } }
  return latex;
}

export function diagnose(out: CalcOut, latex: string, st: EngineSettings, final: boolean): Diag[] {
  const d: Diag[] = [];
  if (!out.ok && out.error) {
    const e = out.error; const sev: Diag['sev'] = final ? 'error' : 'warn';
    if (e.code === 'incomplete') {
      const k = e.fixKind;
      const stripped = stripTrailingOp(latex);
      if (k === 'empty') return [];
      if (k === 'hole') d.push({ sev: 'wait', code: 'hole', title: 'بانتظار إدخال القيمة الناقصة', detail: 'توجد خانة فارغة (المربع المنقّط) داخل التعبير؛ اكتب فيها القيمة وسيُحسب التعبير تلقائياً.', fixes: [{ label: 'انتقل إلى الخانة الفارغة', kind: 'focus' }] });
      else if (k === 'int-d') d.push({ sev: 'wait', code: 'int-d', title: 'التكامل يحتاج إلى رمز التفاضل', detail: 'اختم التكامل بـ dx (أو dt …) ليُعرف متغير التكامل.', fixes: [{ label: 'أضف dx', kind: 'latex', latex: latex + '\\,dx' }] });
      else if (k === 'sum-bounds' || k === 'lim-sub') d.push({ sev: 'wait', code: k, title: k === 'lim-sub' ? 'النهاية تحتاج إلى x→a' : 'المجموع يحتاج إلى حدّين', detail: e.msg, fixes: [{ label: 'أرِني كيف', kind: 'tour', tour: k === 'lim-sub' ? 'limit' : 'sum' }] });
      else d.push({ sev: 'wait', code: 'incomplete', title: 'التعبير لم يكتمل إدخاله بعد', detail: e.msg + (stripped !== latex ? ' — العملية الأخيرة تنتظر حدّاً بعدها.' : ''), fixes: stripped !== latex && stripped ? [{ label: 'احذف العملية الأخيرة', kind: 'latex', latex: stripped }] : [] });
      return d;
    }
    if (e.code === 'syntax') {
      const fixes: DFix[] = [];
      if (e.fixKind === 'extra-close') { const nl = removeUnmatchedClose(latex); if (nl !== latex) fixes.push({ label: 'احذف القوس الزائد', kind: 'latex', latex: nl }); }
      if (e.fixKind === 'op-start') fixes.push({ label: 'احذف العملية الزائدة', kind: 'latex', latex: latex.replace(/^\s*(\\times|\\cdot|\\div|\*|\/|\^)\s*/, '') });
      if (e.fixKind === 'unsupported') fixes.push({ label: 'اسأل المساعدة الذكية', kind: 'assistant', query: e.msg });
      d.push({ sev, code: 'syntax', title: 'خطأ في الصياغة الرياضية', detail: e.msg, loc: e.pos !== undefined ? locOf(latex, e.pos) : undefined, fixes });
      return d;
    }
    const fixes: DFix[] = [];
    if (e.fix) fixes.push({ label: e.fix.label, kind: 'setting', patch: e.fix.action === 'complex-on' ? { complexMode: true } : e.fix.action === 'precision' ? { precision: e.fix.arg } : {} });
    let detail = e.detail; let loc: Diag['loc'];
    let title = e.msg;
    if (e.code === 'div0') {
      const z = findZeroDen(latex, st);
      if (z) { loc = { before: latex.slice(Math.max(0, z.start - 20), z.start), at: latex.slice(z.start, z.end), after: latex.slice(z.end, z.end + 16) }; detail = (detail || '') + ' المقام المُصفَّر مُظلَّل أدناه.'; }
      fixes.push({ label: 'أرِني كيف أدرس النهاية قرب الصفر', kind: 'tour', tour: 'limit' });
    }
    if (e.code === 'tan_undefined' || e.code === 'cot_undefined') fixes.push({ label: st.angle === 'deg' ? 'هل تقصد راديان؟' : 'هل تقصد درجات؟', kind: 'setting', patch: { angle: st.angle === 'deg' ? 'rad' : 'deg' } });
    if (e.code === 'singular') fixes.push({ label: 'افتح أدوات الجبر الخطي', kind: 'section', section: 'linalg' });
    if (e.code === 'multivar') fixes.push({ label: 'افتح قسم الجبر', kind: 'section', section: 'algebra' });
    if (e.code === 'no_closed_form' || e.code === 'indef_int') fixes.push({ label: 'افتح قسم التفاضل والتكامل', kind: 'section', section: 'calculus' });
    if (e.code === 'series_div') fixes.push({ label: 'افتح اختبارات التقارب', kind: 'section', section: 'discrete' });
    if (e.code === 'dim') fixes.push({ label: 'افتح أدوات المصفوفات', kind: 'section', section: 'linalg' });
    d.push({ sev, code: e.code, title, detail, loc, fixes });
    return d;
  }
  // تلميحات على نتائج ناجحة
  const trig = /\\(sin|cos|tan|cot|sec|csc)\b\s*(?:\\left)?\(?\s*(-?\d+(?:\.\d+)?)/.exec(latex);
  if (trig && st.angle === 'rad' && out.ok && !/\\pi|\\circ|\\degree/.test(latex)) {
    const n = Number(trig[2]);
    if ([30, 45, 60, 90, 120, 135, 150, 180, 270, 360].includes(n)) d.push({ sev: 'info', code: 'angle-rad', title: `الوضع الحالي راديان: ${trig[1]}(${n}) تُحسب كأن ${n} راديان`, detail: `إن كنت تقصد ${n}° فبدّل إلى الدرجات (DEG) أو اكتب ${n}° بعلامة الدرجة.`, fixes: [{ label: 'بدّل إلى الدرجات DEG', kind: 'setting', patch: { angle: 'deg' } }] });
  }
  if (st.angle === 'deg' && /\\(sin|cos|tan)\b.*\\pi/.test(latex) && !/\\circ/.test(latex)) d.push({ sev: 'info', code: 'angle-deg', title: 'الوضع الحالي درجات وتعبيرك يحتوي π', detail: 'عادةً تُستخدم π مع الراديان. بدّل إلى RAD إن كانت الزاوية بالراديان.', fixes: [{ label: 'بدّل إلى الراديان RAD', kind: 'setting', patch: { angle: 'rad' } }] });
  if (out.kind === 'symbolic' && /\\int/.test(latex) && st.angle !== 'rad' && /\\(sin|cos|tan)/.test(latex)) d.push({ sev: 'info', code: 'sym-rad', title: 'المشتقة العكسية للدوال المثلثية محسوبة بالراديان', fixes: [] });
  return d;
}
