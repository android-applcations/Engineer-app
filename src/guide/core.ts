import { useSyncExternalStore } from 'react';
import { actions, getState } from '../store';
import { goto } from '../ui/nav';
import { TOURS } from './kb';

export interface Hint { id: string; text: string; actions?: { label: string; run: () => void }[] }
let hint: Hint | null = null; let tourState: { id: string; step: number } | null = null;
const ls = new Set<() => void>(); const emit = () => ls.forEach((l) => l());
const sub = (l: () => void) => { ls.add(l); return () => ls.delete(l); };
export const useHint = () => useSyncExternalStore(sub, () => hint);
export const useTour = () => useSyncExternalStore(sub, () => tourState);
const errCount: Record<string, number> = {};

export function showHint(h: Hint) {
  const s = getState().settings; if (!s.guideOn || !s.hintsOn) return;
  const seen = getState().learn.hintsSeen[h.id] || 0; if (seen >= 3) return;
  actions.learn('hintsSeen', h.id); hint = h; emit();
  setTimeout(() => { if (hint?.id === h.id) { hint = null; emit(); } }, 16000);
}
export const dismissHint = () => { hint = null; emit(); };
export function startTour(id: string) { if (!TOURS[id]) return; tourState = { id, step: 0 }; emit(); runBefore(); }
export function tourNav(d: number) { if (!tourState) return; const t = TOURS[tourState.id]; const n = tourState.step + d; if (n < 0) return; if (n >= t.steps.length) { tourState = null; emit(); return; } tourState = { ...tourState, step: n }; emit(); runBefore(); }
export function endTour() { tourState = null; emit(); }
function runBefore() { if (!tourState) return; const s = TOURS[tourState.id].steps[tourState.step]; s.before?.(); }

const TIPS: Record<string, string> = {
  div0: 'تكرّر خطأ القسمة على صفر: تأكّد أن المقام لا يساوي صفراً، أو استخدم النهاية (lim) لدراسة السلوك قرب النقطة.',
  domain_sqrt: 'الجذر الزوجي يتطلب عدداً ≥ 0 في الأعداد الحقيقية. للحصول على جذر عدد سالب فعّل «الأعداد المركبة» من الإعدادات أو استخدم i.',
  domain_log: 'اللوغاريتم يتطلب عدداً > 0. تحقق مما بداخل اللوغاريتم.',
  complex_result: 'النتيجة مركبة لأن العملية خارج المجال الحقيقي. فعّل الوضع المركب من الإعدادات الحسابية.',
  syntax: 'للخروج من الكسر أو الأس استخدم الأسهم ◀ ▶ ▲▼ على لوحة المفاتيح، ولإنشاء قوس استخدم زر ( ).',
  tan_undefined: 'tan(90°) غير معرّفة لأن cos(90°)=0. تأكّد من وحدة الزاوية (DEG/RAD).',
  dim: 'ضرب المصفوفات يتطلب أن يساوي عدد أعمدة الأولى عدد صفوف الثانية.',
  singular: 'المصفوفة ذات المحدد صفر لا معكوس لها. افحص الرتبة في قسم الجبر الخطي.',
};
export const guide = {
  tour: startTour,
  error(code: string, latex: string) {
    void latex; errCount[code] = (errCount[code] || 0) + 1;
    const total = getState().learn.errors[code] || 0;
    if (errCount[code] >= 2 || total >= 4) showHint({ id: 'err-' + code, text: TIPS[code] || 'تكرّر هذا الخطأ. اضغط «المساعدة الذكية» لشرح السبب بالتفصيل.', actions: [{ label: 'اسأل المساعدة', run: () => { window.dispatchEvent(new CustomEvent('assistant:open', { detail: '' })); } }] });
  },
  idle(latex: string, out: any) {
    if (!latex.trim()) { showHint({ id: 'idle-empty', text: 'تحتاج مساعدة؟ يمكنني إرشادك خطوة بخطوة: كتابة كسر، تكامل، مصفوفة أو رسم دالة.', actions: [{ label: 'جولة سريعة', run: () => startTour('intro') }, { label: 'كيف أكتب كسراً؟', run: () => startTour('fraction') }] }); return; }
    if (out && !out.ok && out.error?.code === 'incomplete') showHint({ id: 'idle-incomplete', text: 'التعبير لم يكتمل بعد. أكمل الخانة الفارغة أو احذف آخر عملية. هل تريد أن أرشدك؟', actions: [{ label: 'إرشاد', run: () => startTour('fraction') }] });
    else if (out && !out.ok) showHint({ id: 'idle-error', text: 'لاحظت أن الحساب لم ينجح. اقرأ سبب الخطأ أسفل الشاشة وجرّب زر التصحيح المقترح.', actions: [] });
  },
  go: goto,
};
