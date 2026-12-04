import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MathInput, ed } from './MathInput';
import { Keyboard } from './Keyboard';
import { Tex } from './Tex';
import { Icon } from './Icon';
import { Steps } from './Blocks';
import { HistoryList } from './HistorySection';
import { actions, getState, toast, useStore } from '../store';
import { calcAsync } from '../engine/client';
import { explain } from '../engine/explain';
import type { CalcOut } from '../engine/calc';
import { diagnose, type DFix } from '../guide/diagnose';
import { guide } from '../guide/core';
import { copyText, tick } from './feedback';
import { setNav, sendToGraph, goto, useNav, openAssistant } from './nav';
import type { Step } from '../engine/symbolic';

export function Calculator({ active }: { active: boolean }) {
  const st = useStore((s) => s.settings);
  const vars = useStore((s) => s.vars);
  const memory = useStore((s) => s.memory);
  const custom = useStore((s) => s.customConsts);
  const pending = useNav((n) => n.calcPending);
  const [latex, setLatex] = useState(getState().session.latex || '');
  const [out, setOut] = useState<CalcOut | null>(null);
  const [final, setFinal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alt, setAlt] = useState(0);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [histOpen, setHistOpen] = useState(false);
  const [histQ, setHistQ] = useState('');
  const seq = useRef(0);
  const backup = useRef<string>('');
  const idleT = useRef<any>(null);

  const allVars = useMemo(() => {
    const v: any = {}; for (const c of custom) v[c.id] = { v: c.value };
    return { ...v, ...vars, M: { v: memory } };
  }, [vars, memory, custom]);
  const eng = useMemo(() => ({ angle: st.angle, exactMode: st.exactMode, complexMode: st.complexMode, display: st.display, decimals: st.decimals, notation: st.notation, decimalSep: st.decimalSep, grouping: st.grouping, rounding: st.rounding, precision: st.precision, sig: st.sig }), [st.angle, st.exactMode, st.complexMode, st.display, st.decimals, st.notation, st.decimalSep, st.grouping, st.rounding, st.precision, st.sig]);

  const onChange = useCallback((v: string) => { setLatex(v); setSteps(null); setFinal(false); setAlt(0); actions.setSession({ latex: v }); }, []);
  useEffect(() => { if (pending !== null) { ed.set(pending); setLatex(pending); setNav({ calcPending: null }); setTimeout(() => ed.focus(), 50); } }, [pending]);

  // حساب مباشر
  useEffect(() => {
    if (!active) return;
    if (!latex.trim()) { setOut(null); return; }
    if (!st.liveCalc && !final) return;
    const id = ++seq.current;
    const t = setTimeout(async () => { setBusy(true); const o = await calcAsync(latex, eng, allVars); if (id === seq.current) { setOut(o); setBusy(false); } }, 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line
  }, [latex, eng, allVars, active, st.liveCalc]);

  // تلميحات عند التوقف
  useEffect(() => {
    clearTimeout(idleT.current);
    if (!active || !st.hintsOn || !st.guideOn) return;
    idleT.current = setTimeout(() => guide.idle(latex, out), 28000);
    return () => clearTimeout(idleT.current);
  }, [latex, out, active, st.hintsOn, st.guideOn]);

  const diags = useMemo(() => (out ? diagnose(out, latex, eng as any, final) : []), [out, latex, eng, final]);

  const evaluateFinal = useCallback(async () => {
    const lt = ed.get() || latex; if (!lt.trim()) return;
    setBusy(true); const id = ++seq.current;
    const o = await calcAsync(lt, eng, allVars);
    if (id !== seq.current) return;
    setOut(o); setFinal(true); setBusy(false); setAlt(0);
    if (o.ok) {
      const fnm = /\\(sin|cos|tan|ln|log|sqrt|int|sum|lim|frac)/g; let m; while ((m = fnm.exec(lt))) actions.learn('fns', m[1]);
      actions.addHistory({ latex: lt, tex: o.tex, plain: o.plain, section: 'calc', kind: o.kind, approx: o.approx });
      if (o.assign && o.value) actions.setVar(o.assign, o.value);
      if (o.value && !o.assign) actions.setVar('Ans', o.value);
      if (st.equalsBehavior === 'replace' && !o.assign && o.kind !== 'solutions' && o.kind !== 'symbolic') { const rep = o.tex.replace(/^\\approx\s*/, ''); backup.current = lt; ed.set(rep); toast('استُبدل التعبير بالنتيجة', { label: 'تراجع', run: () => ed.set(backup.current) }); }
      else if (st.equalsBehavior === 'ans') { backup.current = lt; ed.set(''); toast('حُفظت النتيجة في Ans', { label: 'استعادة التعبير', run: () => ed.set(backup.current) }); }
    } else if (o.error && o.error.code !== 'incomplete') { actions.learn('errors', o.error.code); guide.error(o.error.code, lt); }
  }, [latex, eng, allVars, st.equalsBehavior]);

  const clearAll = useCallback(() => { const cur = ed.get(); if (!cur) return; backup.current = cur; ed.set(''); setOut(null); toast('تم مسح التعبير', { label: 'تراجع', run: () => { ed.set(backup.current); ed.focus(); } }); }, []);
  const numVal = () => (out?.ok && typeof out.value?.v === 'number' ? out.value.v : null);
  const mem = useCallback((op: string) => {
    if (op === 'MC') { actions.setMemory(0); toast('مُسحت الذاكرة'); return; }
    if (op === 'MR') { ed.insert('M'); return; }
    const v = numVal(); if (v === null) { toast('احسب نتيجة عددية أولاً ثم استخدم ' + op); return; }
    actions.setMemory(getState().memory + (op === 'M+' ? v : -v)); toast(`M = ${+(getState().memory).toPrecision(12)}`);
    // eslint-disable-next-line
  }, [out]);
  const store = useCallback((name: string) => { if (!out?.ok || !out.value) { toast('احسب نتيجة أولاً ثم خزّنها'); return; } actions.setVar(name, out.value as any); toast(`خُزّنت القيمة في ${name}`); }, [out]);
  const doExplain = useCallback(() => { const lt = ed.get() || latex; if (!lt.trim()) return; setSteps(explain(lt, eng as any, allVars)); actions.learn('fns', 'explain'); }, [latex, eng, allVars]);

  // دوال مستقرة لتمريرها للوحة المفاتيح دون إعادة رسمها مع كل حرف
  const evalRef = useRef(evaluateFinal); evalRef.current = evaluateFinal;
  const clearRef = useRef(clearAll); clearRef.current = clearAll;
  const memRef = useRef(mem); memRef.current = mem;
  const storeRef = useRef(store); storeRef.current = store;
  const stableEval = useCallback(() => { void evalRef.current(); }, []);
  const stableClear = useCallback(() => clearRef.current(), []);
  const stableMem = useCallback((op: string) => memRef.current(op), []);
  const stableStore = useCallback((name: string) => storeRef.current(name), []);

  useEffect(() => {
    const h = () => { void evalRef.current(); };
    const c = () => clearRef.current();
    const x = () => doExplain();
    const cp = async () => { if (out?.ok) toast((await copyText(out.plain)) ? 'نُسخت النتيجة' : 'تعذّر النسخ'); };
    const mp = () => memRef.current('M+');
    window.addEventListener('calc:eval', h); window.addEventListener('calc:clear', c); window.addEventListener('calc:explain', x); window.addEventListener('calc:copy', cp); window.addEventListener('calc:mplus', mp);
    return () => { window.removeEventListener('calc:eval', h); window.removeEventListener('calc:clear', c); window.removeEventListener('calc:explain', x); window.removeEventListener('calc:copy', cp); window.removeEventListener('calc:mplus', mp); };
    // eslint-disable-next-line
  }, []);

  const applyFix = (f: DFix) => {
    tick();
    if (f.kind === 'latex' && f.latex !== undefined) { backup.current = ed.get(); ed.set(f.latex); toast('طُبّق التصحيح', { label: 'تراجع', run: () => ed.set(backup.current) }); }
    else if (f.kind === 'setting') { actions.set(f.patch); toast('تم تعديل الإعداد — يمكنك التراجع من الإعدادات'); }
    else if (f.kind === 'focus') ed.cmd('moveToNextPlaceholder');
    else if (f.kind === 'tour' && f.tour) guide.tour(f.tour);
    else if (f.kind === 'section' && f.section) goto(f.section);
    else if (f.kind === 'assistant') openAssistant(f.query || '');
  };
  const mainTex = out?.ok ? (alt > 0 && out.alt[alt - 1] ? out.alt[alt - 1].tex : out.tex) : '';
  const toggleS = () => actions.set({ display: st.display === 'decimal' ? 'exact' : 'decimal' });
  const usedVars = useMemo(() => Object.keys(vars).filter((k) => !vars[k].fn), [vars]);
  const angleLabel = st.angle === 'deg' ? 'DEG' : st.angle === 'rad' ? 'RAD' : 'GRAD';
  const cycleAngle = () => { tick(); actions.set({ angle: st.angle === 'deg' ? 'rad' : st.angle === 'rad' ? 'grad' : 'deg' }); };
  const toggleHist = () => { tick(); if (window.matchMedia('(max-width: 767px)').matches) setHistOpen(true); else actions.set({ showHistory: !st.showHistory }); };
  const memText = memory === 0 ? '0' : String(+memory.toPrecision(10));

  const topbar = (
    <div className="card calc-topbar" aria-label="أدوات سريعة">
      <button type="button" className="chip" onClick={cycleAngle} title="وحدة الزاوية الحالية — اضغط للتبديل بين DEG وRAD وGRAD" aria-label={'وحدة الزاوية: ' + angleLabel}>{angleLabel}</button>
      <button type="button" className="chip mem-chip" onClick={() => { tick(); ed.insert('M'); }} title="الذاكرة M — اضغط لإدراج M في التعبير" aria-label={'الذاكرة M تساوي ' + memText}>M = {memText}</button>
      <span className="spacer" />
      <button type="button" className="btn sm" onClick={toggleHist} title="إظهار/إخفاء سجل الحسابات" aria-label="سجل الحسابات"><Icon name="history" size={16} /> <span className="hidden sm:inline">السجل</span></button>
      <button type="button" className="btn sm" onClick={() => goto('settings')} title="الإعدادات" aria-label="الإعدادات"><Icon name="settings" size={16} /></button>
      <button type="button" className="btn sm" onClick={() => openAssistant('')} title="المساعدة الذكية" aria-label="المساعدة الذكية"><Icon name="help" size={16} /></button>
    </div>
  );

  const modeLabel = !out ? '—' : out.ok ? (out.kind === 'solutions' ? 'SOLVE' : out.kind === 'matrix' ? 'MATRIX' : out.kind === 'complex' ? 'CPLX' : out.approx ? 'DEC' : 'EXACT') : 'ERR';

  const display = (
    <div className="card display" data-guide="display-card">
      <div className="display-head">
        <span className="disp-chip" title="وحدة الزاوية">{angleLabel}</span>
        <span className={'disp-chip' + (out && !out.ok ? ' bad' : '')} title="نوع النتيجة">{modeLabel}</span>
        {memory !== 0 && <span className="disp-chip mem" title="قيمة الذاكرة M">M {memText}</span>}
        <span className="spacer" />
        <button type="button" className="disp-btn" title="نسخ النتيجة" aria-label="نسخ النتيجة" disabled={!out?.ok} onClick={async () => { toast((await copyText(out!.plain)) ? 'نُسخت النتيجة' : 'تعذّر النسخ'); }}><Icon name="copy" size={15} /></button>
        <button type="button" className="disp-btn" title="تراجع عن آخر تعديل" aria-label="تراجع" onClick={() => { tick(); ed.cmd('undo'); }}><Icon name="undo" size={15} /></button>
        <button type="button" className="disp-btn danger" title="حذف الرمز قبل المؤشر" aria-label="حذف" onClick={() => { tick(); ed.cmd('deleteBackward'); }}>⌫</button>
        <button type="button" className="disp-btn danger solid" title="مسح كل التعبير (AC)" aria-label="مسح الكل" onClick={stableClear}>AC</button>
      </div>
      <MathInput value={latex} onChange={onChange} onEnter={stableEval} sysKb={st.systemKeyboard} placeholder="اكتب العملية هنا…" />
      <div className="result" aria-live="polite" data-guide="result">
        {!out && <span className="muted text-sm">النتيجة تظهر هنا فور اكتمال التعبير</span>}
        {out?.ok && (
          <div className="fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
            <div className="big" style={st.resultStyle === 'plain' ? { fontSize: '1.4rem' } : st.resultStyle === 'large' ? { fontSize: '2.6rem' } : {}}><span style={{ opacity: busy ? 0.5 : 1 }}><Tex tex={`${out.kind === 'solutions' || out.kind === 'assign' ? '' : '='}${mainTex}`.replace(/^=\\approx/, '\\approx ')} /></span></div>
            {st.resultView === 'both' && out.alt.length > 0 && alt === 0 && out.alt.map((a, i) => <button key={i} type="button" className="muted" style={{ background: 'none', border: 0, fontSize: '.95rem' }} onClick={() => setAlt(i + 1)} title={a.label}><span className="text-xs" style={{ marginInlineEnd: 6 }}>{a.label}</span><Tex tex={a.tex} /></button>)}
            {alt > 0 && <button type="button" className="chip" onClick={() => setAlt(0)}>العودة للنتيجة الأساسية</button>}
            <div className="flex flex-wrap gap-1 justify-end" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span className={`badge ${out.approx ? 'approx' : out.kind === 'exact' ? 'exact' : 'info'}`} title={out.approx ? 'النتيجة تقريبية' : 'النتيجة دقيقة'}>{out.kind === 'bool' || out.kind === 'set' || out.kind === 'assign' ? 'منطقي' : out.approx ? 'تقريبي ≈' : 'دقيق ='}</span>
              {out.method && <span className="muted text-xs">{out.method}</span>}
              <span className="muted text-xs">{out.ms < 1 ? '<1' : Math.round(out.ms)}ms</span>
            </div>
          </div>
        )}
        {out && !out.ok && diags.length === 0 && out.error?.code !== 'incomplete' && <div className="diag error">{out.error?.msg}</div>}
      </div>
      {(diags.length > 0 || (out && !out.ok && out.error?.code !== 'incomplete')) && (
        <div className="diag-wrap">
          {diags.map((d, i) => (
            <div key={i} className={`diag ${d.sev === 'wait' ? 'info' : d.sev}`} role="alert">
              <div><b>{d.sev === 'wait' ? '⏳ ' : d.sev === 'error' ? '⛔ ' : d.sev === 'warn' ? '⚠️ ' : '💡 '}{d.title}</b></div>
              {d.detail && <div className="muted">{d.detail}</div>}
              {d.loc && <div dir="ltr" style={{ fontFamily: 'ui-monospace,monospace', fontSize: '.78rem', overflowX: 'auto', whiteSpace: 'nowrap' }}>{d.loc.before}<mark style={{ background: '#ffb70355', borderBottom: '2px solid #ffb703', padding: '0 2px' }}>{d.loc.at}</mark>{d.loc.after}</div>}
              {d.fixes.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{d.fixes.map((f, k) => <button key={k} type="button" className="btn sm" onClick={() => applyFix(f)}>{f.label}</button>)}</div>}
            </div>
          ))}
        </div>
      )}
      {out?.ok && out.notes.length > 0 && <div className="muted text-xs" style={{ marginBottom: 6 }}>{out.notes.map((n, i) => <div key={i}>• {n}</div>)}</div>}
      <div className="toolbar noscroll" aria-label="أدوات سريعة">
        <button type="button" className="btn sm" data-guide="btn-explain" onClick={doExplain} title="عرض خطوات الحل بالتسلسل"><Icon name="bulb" size={15} /> اشرح الحل</button>
        <button type="button" className="btn sm" onClick={toggleS} title="تبديل بين الكسر/الجذر والعشري">S⇔D</button>
        <button type="button" className="btn sm" disabled={!out?.ok} onClick={async () => { toast((await copyText(out!.plain)) ? 'نُسخت النتيجة' : 'تعذّر النسخ'); }} title="نسخ النتيجة"><Icon name="copy" size={15} /> نتيجة</button>
        <button type="button" className="btn sm" onClick={async () => { toast((await copyText(ed.get() || latex)) ? 'نُسخ التعبير (LaTeX)' : 'تعذّر النسخ'); }} title="نسخ التعبير"><Icon name="copy" size={15} /> تعبير</button>
        <button type="button" className="btn sm" disabled={!out?.ok || !(out.graph || /x/.test(latex))} onClick={() => { const g = out?.graph || ''; if (g) sendToGraph([{ expr: g }]); else toast('لا توجد دالة قابلة للرسم في هذا التعبير'); }} title="ارسم هذه الدالة"><Icon name="graph" size={15} /> ارسم</button>
        <button type="button" className="btn sm" data-guide="key-undo" onClick={() => { tick(); ed.cmd('undo'); }} title="تراجع عن آخر تعديل"><Icon name="undo" size={15} /> تراجع</button>
        <button type="button" className="btn sm" data-guide="key-redo" onClick={() => { tick(); ed.cmd('redo'); }} title="إعادة التراجع"><Icon name="redo" size={15} /> إعادة</button>
        <button type="button" className="btn sm" onClick={() => openAssistant('')} data-guide="btn-assistant"><Icon name="chat" size={15} /> المساعدة الذكية</button>
      </div>
      <div className="vars-strip noscroll" aria-label="المتغيرات">
        <span className="muted text-xs" style={{ flex: 'none' }}>المتغيرات:</span>
        {['A', 'B', 'C', 'D', 'X', 'Y', 'M', 'Ans'].map((n) => { const e = n === 'M' ? { v: memory } : vars[n]; return <button key={n} type="button" className="chip" style={{ padding: '3px 10px' }} title={e ? `${n} = ${typeof e.v === 'number' ? +e.v.toPrecision(10) : '…'}` : n + ' (غير معرّف)'} onClick={() => { tick(); ed.insert(n === 'Ans' ? '\\mathrm{Ans}' : n); }}>{n}{e ? ' ●' : ''}</button>; })}
        {usedVars.filter((k) => !['A', 'B', 'C', 'D', 'X', 'Y', 'Ans'].includes(k)).map((n) => <button key={n} type="button" className="chip" onClick={() => ed.insert(n)}>{n} ●</button>)}
        {Object.keys(vars).filter((k) => vars[k].fn).map((n) => <button key={n} type="button" className="chip" onClick={() => ed.insert(`${n}\\left(#?\\right)`)}>{n}(x)</button>)}
      </div>
      {steps && <div className="steps-wrap"><Steps steps={steps} title="شرح الحل خطوة بخطوة" /></div>}
    </div>
  );

  const histPanel = (
    <aside className="card hist-panel" aria-label="سجل الحسابات">
      <div className="hist-head">
        <div className="h2" style={{ margin: 0, flex: 1 }}>السجل</div>
        <button type="button" className="btn sm" onClick={() => actions.set({ showHistory: false })} title="طي السجل" aria-label="طي السجل"><Icon name="close" size={15} /></button>
      </div>
      <input className="input" placeholder="ابحث في السجل…" value={histQ} onChange={(e) => setHistQ(e.target.value)} aria-label="بحث في السجل" />
      <HistoryList compact limit={60} query={histQ} onPick={(l) => { ed.set(l); ed.focus(); }} />
    </aside>
  );

  return (
    <div className={`calc-layout ${st.showHistory ? 'with-hist' : ''}`}>
      <div className="calc-main">
        {topbar}
        {display}
        {st.showKeyboard && <div className="card kb-card"><Keyboard onEval={stableEval} onMem={stableMem} onStore={stableStore} onClear={stableClear} vars={usedVars} /></div>}
      </div>
      {st.showHistory && histPanel}
      {histOpen && (<><div className="sheet-bg" onClick={() => setHistOpen(false)} /><div className="sheet bottom"><div className="pad" style={{ overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div className="h2" style={{ margin: 0 }}>السجل</div><button type="button" className="btn sm" onClick={() => setHistOpen(false)}>إغلاق</button></div><input className="input" placeholder="ابحث في السجل…" value={histQ} onChange={(e) => setHistQ(e.target.value)} aria-label="بحث في السجل" /><HistoryList compact limit={60} query={histQ} onPick={(l) => { ed.set(l); setHistOpen(false); ed.focus(); }} /></div></div></>)}
    </div>
  );
}
