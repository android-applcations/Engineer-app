import { evaluate, type CalcOut, type EngineSettings, type Vars } from './calc';
import EngineWorker from './worker?worker&inline';

let w: Worker | null = null; let seq = 0;
const pending = new Map<number, { res: (o: CalcOut) => void; timer: any }>();
function boot() {
  if (w) return w;
  try {
    w = new EngineWorker();
    w.onmessage = (e: MessageEvent) => { const p = pending.get(e.data.id); if (p) { clearTimeout(p.timer); pending.delete(e.data.id); p.res(e.data.out); } };
    w.onerror = () => { killWorker(); };
  } catch { w = null; }
  return w;
}
function killWorker() { try { w?.terminate(); } catch { /* */ } w = null; for (const [, p] of pending) { clearTimeout(p.timer); p.res(timeoutOut()); } pending.clear(); }
const timeoutOut = (): CalcOut => ({ ok: false, kind: 'text', tex: '', alt: [], plain: '', approx: false, method: '', notes: [], ms: 0, error: { code: 'timeout', msg: 'استغرق الحساب وقتاً طويلاً فأُوقف حفاظاً على استجابة التطبيق', detail: 'بسّط التعبير أو قلّل عدد الحدود/الدقة.' } });

export function calcAsync(latex: string, st: EngineSettings, vars: Vars, timeout = 9000): Promise<CalcOut> {
  const wk = boot();
  if (!wk) return Promise.resolve(evaluate(latex, st, vars));
  return new Promise((res) => {
    const id = ++seq;
    const timer = setTimeout(() => { pending.delete(id); res(timeoutOut()); try { wk.terminate(); } catch { /* */ } w = null; }, timeout);
    pending.set(id, { res, timer });
    try { wk.postMessage({ id, latex, st, vars: JSON.parse(JSON.stringify(vars)) }); } catch { clearTimeout(timer); pending.delete(id); res(evaluate(latex, st, vars)); }
  });
}
