import { useEffect, useMemo, useState } from 'react';
import type { SectionDef, ToolDef, Field } from '../tools/types';
import { UserErr } from '../tools/types';
import { Blocks, type Block } from './Blocks';
import { Tex } from './Tex';
import { Icon } from './Icon';
import { actions, getState, useStore } from '../store';
import { setNav, useNav, openAssistant } from './nav';
import { exprTex } from '../tools/util';
import { guide } from '../guide/core';

function FieldView({ f, v, set }: { f: Field; v: string; set: (s: string) => void }) {
  const k = f.kind || 'text';
  return (
    <div>
      <label className="label">{f.label}</label>
      {k === 'select' ? <select className="select" value={v} onChange={(e) => set(e.target.value)}>{f.options!.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>
        : k === 'area' || k === 'matrix' || k === 'data' ? <textarea className="textarea" value={v} onChange={(e) => set(e.target.value)} placeholder={f.ph} rows={k === 'data' ? 4 : 4} spellCheck={false} />
          : <input className="input ltr mono" type={k === 'date' ? 'date' : 'text'} value={v} onChange={(e) => set(e.target.value)} placeholder={f.ph} spellCheck={false} autoCapitalize="off" autoCorrect="off" inputMode={k === 'number' ? 'text' : undefined} />}
      {k === 'expr' && v.trim() && <div className="muted" style={{ overflowX: 'auto', padding: '4px 2px' }}><Tex tex={exprTex(v.includes('=') ? v.split('=').map((s) => exprTex(s)).join('=') : v)} /></div>}
      {f.hint && <div className="muted text-xs" style={{ marginTop: 3 }}>{f.hint}</div>}
    </div>
  );
}

export function ToolSection({ section }: { section: SectionDef }) {
  const st = useStore((s) => s.settings); const vars = useStore((s) => s.vars);
  const pend = useNav((n) => n.toolPending);
  const [tid, setTid] = useState(section.tools[0].id);
  const [vals, setVals] = useState<Record<string, Record<string, string>>>({});
  const [res, setRes] = useState<Record<string, { blocks?: Block[]; err?: string }>>({});
  const [busy, setBusy] = useState(false);
  const tool = section.tools.find((t) => t.id === tid) || section.tools[0];
  const cur = useMemo(() => { const base: Record<string, string> = {}; tool.fields.forEach((f) => (base[f.key] = f.def ?? (f.kind === 'select' ? f.options![0][0] : ''))); return { ...base, ...(vals[tool.id] || {}) }; }, [tool, vals]);
  useEffect(() => { if (pend && pend.section === section.id) { if (pend.tool && section.tools.some((t) => t.id === pend.tool)) setTid(pend.tool); if (pend.values && pend.tool) setVals((x) => ({ ...x, [pend.tool!]: { ...(x[pend.tool!] || {}), ...pend.values! } })); setNav({ toolPending: null }); } }, [pend, section]);
  const setF = (k: string, s: string) => setVals((x) => ({ ...x, [tool.id]: { ...cur, [k]: s } }));
  const run = async () => {
    setBusy(true); await new Promise((r) => setTimeout(r, 20));
    try {
      const blocks = await tool.run(cur, { st, vars });
      setRes((r) => ({ ...r, [tool.id]: { blocks } }));
      const first = blocks.find((b) => b.t === 'tex') as any;
      actions.addHistory({ latex: '', tex: first?.tex || '', plain: `${tool.title}: ${Object.values(cur).filter(Boolean).join(' | ').slice(0, 90)}`, section: section.id, kind: 'tool' });
      actions.learn('fns', 'tool:' + tool.id);
    } catch (e: any) {
      const msg = e instanceof UserErr ? e.message : 'تعذّر إتمام الحساب: ' + (e?.message || e);
      setRes((r) => ({ ...r, [tool.id]: { err: msg } })); actions.learn('errors', 'tool-error'); guide.error('tool-error', '');
    }
    setBusy(false);
  };
  const r = res[tool.id];
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
      {section.intro && <div className="muted text-sm">{section.intro}</div>}
      <div className="tabs noscroll" role="tablist">{section.tools.map((t) => <button key={t.id} role="tab" aria-selected={t.id === tid} data-guide={`tool-${t.id}`} className={'chip' + (t.id === tid ? ' on' : '')} onClick={() => setTid(t.id)}>{t.title}</button>)}</div>
      <div className="card pad fade-in" key={tool.id} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div><div className="h2">{tool.title}</div><div className="muted text-sm">{tool.desc}</div></div>
        {tool.help && <details><summary className="text-sm" style={{ color: 'var(--accent)' }}>كيف أستخدم هذه الأداة؟</summary><div className="muted text-sm" style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>{tool.help}</div></details>}
        <div className="grid gap-3 grid-cols-1 md:grid-cols-2">
          {tool.fields.filter((f) => !f.showIf || f.showIf(cur)).map((f) => <div key={f.key} style={f.kind === 'area' || f.kind === 'matrix' || f.kind === 'data' || f.kind === 'expr' ? { gridColumn: '1/-1' } : {}}><FieldView f={f} v={cur[f.key] ?? ''} set={(s) => setF(f.key, s)} /></div>)}
        </div>
        {tool.examples && tool.examples.length > 0 && <div><div className="label">أمثلة جاهزة (اضغط لتعبئة الحقول ثم احسب)</div><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{tool.examples.map((e, i) => <button key={i} className="chip" onClick={() => setVals((x) => ({ ...x, [tool.id]: { ...cur, ...e.values } }))}>{e.label}</button>)}</div></div>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn primary" onClick={run} disabled={busy} data-guide="tool-run"><Icon name="play" size={16} /> {busy ? 'جارٍ الحساب…' : 'احسب'}</button>
          <button className="btn" onClick={() => setVals((x) => ({ ...x, [tool.id]: {} }))}>إعادة الحقول</button>
          <button className="btn" onClick={() => openAssistant(tool.title)}><Icon name="chat" size={16} /> مساعدة</button>
        </div>
      </div>
      {r?.err && <div className="diag error" role="alert"><b>⛔ تعذّر الحساب</b><div>{r.err}</div><div className="muted text-xs">راجع صيغة المدخلات أو جرّب أحد الأمثلة الجاهزة.</div></div>}
      {r?.blocks && <Blocks blocks={r.blocks} />}
    </div>
  );
}
void getState;
