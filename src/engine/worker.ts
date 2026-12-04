import { evaluate } from './calc';
const ctx: any = self;
ctx.onmessage = (e: MessageEvent) => {
  const { id, latex, st, vars } = e.data;
  try { ctx.postMessage({ id, out: evaluate(latex, st, vars) }); }
  catch (err: any) { ctx.postMessage({ id, out: { ok: false, kind: 'text', tex: '', alt: [], plain: '', approx: false, method: '', notes: [], ms: 0, error: { code: 'crash', msg: 'خطأ غير متوقع في المحرك: ' + (err?.message || err) } } }); }
};
