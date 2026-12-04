import { useState } from 'react';
import { Tex } from './Tex';
import { Icon } from './Icon';
import { copyText } from './feedback';
import { toast } from '../store';
import type { Step } from '../engine/symbolic';
import { PlotView, type PlotSpec } from './PlotView';
import { sendToGraph } from './nav';

export type Block =
  | { t: 'tex'; tex: string; label?: string; big?: boolean }
  | { t: 'text'; text: string; tone?: 'info' | 'warn' | 'ok' | 'err' }
  | { t: 'steps'; title?: string; steps: Step[] }
  | { t: 'table'; head: string[]; rows: (string | number)[][]; title?: string; max?: number }
  | { t: 'plot'; spec: PlotSpec; title?: string }
  | { t: 'kv'; items: { k: string; v: string; tex?: string }[]; title?: string }
  | { t: 'badge'; text: string; kind: 'exact' | 'approx' | 'info' };

export function Steps({ title, steps }: { title?: string; steps: Step[] }) {
  return (
    <details className="card pad" open>
      <summary>{title || 'خطوات الحل'}</summary>
      <ol className="steps" style={{ listStyle: 'none', padding: 0, margin: '10px 0 0' }}>
        {steps.map((s, i) => (
          <li key={i}><div className="t"><b>{i + 1}.</b> {s.title}</div>{s.tex && <div style={{ overflowX: 'auto' }}><Tex tex={s.tex} /></div>}{s.note && <div className="muted text-xs">{s.note}</div>}</li>
        ))}
      </ol>
    </details>
  );
}
export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {blocks.map((b, i) => <BlockView key={i} b={b} />)}
    </div>
  );
}
function BlockView({ b }: { b: Block }) {
  const [all, setAll] = useState(false);
  switch (b.t) {
    case 'tex': return <div className="card pad" style={{ overflowX: 'auto' }}>{b.label && <div className="label">{b.label}</div>}<div style={{ fontSize: b.big ? '1.35rem' : '1.1rem' }}><Tex tex={b.tex} /></div><button className="btn sm" style={{ marginTop: 8 }} onClick={async () => { toast((await copyText(b.tex)) ? 'نُسخت الصيغة (LaTeX)' : 'تعذّر النسخ'); }}><Icon name="copy" size={14} /> نسخ LaTeX</button></div>;
    case 'text': return <div className={`diag ${b.tone === 'err' ? 'error' : b.tone === 'warn' ? 'warn' : 'info'}`} style={{ whiteSpace: 'pre-wrap' }}>{b.text}</div>;
    case 'badge': return <div><span className={`badge ${b.kind}`}>{b.text}</span></div>;
    case 'steps': return <Steps title={b.title} steps={b.steps} />;
    case 'kv': return (
      <div className="card pad">{b.title && <div className="h2">{b.title}</div>}
        {b.items.map((it, i) => <div className="row" key={i}><span className="muted">{it.k}</span><span style={{ direction: 'ltr', textAlign: 'end', overflowX: 'auto', maxWidth: '70%' }}>{it.tex ? <Tex tex={it.tex} /> : it.v}</span></div>)}
      </div>
    );
    case 'table': {
      const max = b.max ?? 60; const rows = all ? b.rows : b.rows.slice(0, max);
      return (
        <div className="card pad">{b.title && <div className="h2">{b.title}</div>}
          <div style={{ overflow: 'auto', maxHeight: 360 }}><table className="tbl"><thead><tr>{b.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>
          {b.rows.length > max && !all && <button className="btn sm" style={{ marginTop: 8 }} onClick={() => setAll(true)}>عرض الكل ({b.rows.length} صف)</button>}
          <button className="btn sm" style={{ marginTop: 8, marginInlineStart: 6 }} onClick={async () => { const t = [b.head.join('\t'), ...b.rows.map((r) => r.join('\t'))].join('\n'); toast((await copyText(t)) ? 'نُسخ الجدول' : 'تعذّر النسخ'); }}><Icon name="copy" size={14} /> نسخ الجدول</button>
        </div>
      );
    }
    case 'plot': return (
      <div className="card pad">{b.title && <div className="h2">{b.title}</div>}<PlotView spec={b.spec} height={b.spec.height || 300} />
        {b.spec.items.some((x) => x.type === 'fn') && <button className="btn sm" style={{ marginTop: 8 }} onClick={() => sendToGraph(b.spec.items.filter((x) => x.type === 'fn').map((x: any) => ({ expr: x.expr })))}><Icon name="graph" size={14} /> افتح في قسم الرسم البياني</button>}
      </div>
    );
  }
}
