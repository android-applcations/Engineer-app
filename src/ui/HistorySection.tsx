import { useMemo, useState } from 'react';
import { actions, toast, useStore, getState, type HistItem } from '../store';
import { Tex } from './Tex';
import { Icon } from './Icon';
import { copyText } from './feedback';
import { sendToCalc, goto, SECTIONS } from './nav';

const secName = (id: string) => SECTIONS.find((s) => s.id === id)?.title || id;
const norm = (s: string) => s.toLowerCase();

export function HistoryList({ compact, limit = 100, onPick, query }: { compact?: boolean; limit?: number; onPick?: (latex: string) => void; query?: string }) {
  const hist = useStore((s) => s.history);
  const latestId = useMemo(() => hist.reduce((m, h) => (h.ts > (m?.ts ?? -1) ? h : m), null as HistItem | null)?.id, [hist]);
  const items = useMemo(() => {
    const q = (query || '').trim().toLowerCase();
    return [...hist]
      .filter((h) => !q || (h.latex + ' ' + h.plain).toLowerCase().includes(q))
      .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.ts - a.ts).slice(0, limit);
  }, [hist, limit, query]);
  if (!items.length) return <div className="muted text-sm">{query ? 'لا توجد نتائج مطابقة للبحث.' : 'لا توجد عمليات محفوظة بعد. ستُحفظ كل عملية تلقائياً عند الضغط على «='}</div>;
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{items.map((h) => <Item key={h.id} h={h} compact={compact} onPick={onPick} latest={h.id === latestId} />)}</div>;
}
function Item({ h, compact, onPick, latest }: { h: HistItem; compact?: boolean; onPick?: (l: string) => void; latest?: boolean }) {
  return (
    <div className={'card hist-item' + (latest ? ' latest' : '')} style={{ padding: '8px 10px', boxShadow: 'none', background: h.pinned ? 'color-mix(in srgb, var(--accent) 8%, var(--card))' : undefined }}>
      <button style={{ display: 'block', width: '100%', textAlign: 'start', background: 'none', border: 0, padding: 0 }} onClick={() => (h.latex && h.section === 'calc' ? (onPick ? onPick(h.latex) : sendToCalc(h.latex)) : goto(h.section))} title="فتح لتعديله وإعادة حسابه">
        {h.latex && h.section === 'calc' ? <div style={{ overflowX: 'auto', direction: 'ltr' }}><Tex tex={h.latex} /></div> : <div className="text-sm">{h.plain.split('\n')[0]}</div>}
        {h.section === 'calc' && <div style={{ overflowX: 'auto', direction: 'ltr', textAlign: 'end' }} className="muted"><Tex tex={`${h.approx && !/^\\approx/.test(h.tex) ? '\\approx ' : h.kind === 'solutions' ? '' : '='}${h.tex}`} /></div>}
      </button>
      <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap', alignItems: 'center' }}>
        {latest && <span className="latest-badge">الأحدث</span>}
        <span className="badge info">{secName(h.section)}</span>
        {!compact && <span className="muted text-xs">{new Date(h.ts).toLocaleString('ar')}</span>}
        <span style={{ flex: 1 }} />
        <button className="btn sm" style={{ minHeight: 28, padding: '2px 7px' }} title="تثبيت" onClick={() => actions.updateHistory(h.id, { pinned: !h.pinned })}><Icon name="pin" size={14} /></button>
        <button className="btn sm" style={{ minHeight: 28, padding: '2px 7px' }} title="مفضلة" onClick={() => actions.updateHistory(h.id, { fav: !h.fav })}><Icon name="star" size={14} className={h.fav ? 'text-yellow-500' : ''} /></button>
        <button className="btn sm" style={{ minHeight: 28, padding: '2px 7px' }} title="نسخ النتيجة" onClick={async () => toast((await copyText(h.plain)) ? 'نُسخت النتيجة' : 'تعذّر')}><Icon name="copy" size={14} /></button>
        {h.section === 'calc' && <button className="btn sm" style={{ minHeight: 28, padding: '2px 7px' }} title="نسخ التعبير" onClick={async () => toast((await copyText(h.latex)) ? 'نُسخ التعبير' : 'تعذّر')}>LaTeX</button>}
        <button className="btn sm" style={{ minHeight: 28, padding: '2px 7px' }} title="حذف" onClick={() => actions.deleteHistory([h.id])}><Icon name="trash" size={14} /></button>
      </div>
    </div>
  );
}

export function HistorySection() {
  const st = useStore((s) => s);
  const [tab, setTab] = useState('hist');
  const [q, setQ] = useState(''); const [sec, setSec] = useState('all'); const [only, setOnly] = useState('all');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [vname, setVname] = useState(''); const [vval, setVval] = useState('');
  const [sname, setSname] = useState('');
  const items = useMemo(() => st.history.filter((h) => (sec === 'all' || h.section === sec) && (only === 'all' || (only === 'fav' && h.fav) || (only === 'pin' && h.pinned)) && (!q || norm(h.latex + h.plain).includes(norm(q)))).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.ts - a.ts), [st.history, q, sec, only]);
  const secs = Array.from(new Set(st.history.map((h) => h.section)));
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 900, margin: '0 auto' }}>
      <div className="tabs">{[['hist', 'السجل'], ['vars', 'المتغيرات والذاكرة'], ['sess', 'الجلسات']].map(([id, t]) => <button key={id} className={'chip' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{t}</button>)}</div>
      {tab === 'hist' && (
        <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input className="input" placeholder="ابحث داخل السجل…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="tabs noscroll">
            <button className={'chip' + (sec === 'all' ? ' on' : '')} onClick={() => setSec('all')}>كل الأقسام</button>
            {secs.map((s) => <button key={s} className={'chip' + (sec === s ? ' on' : '')} onClick={() => setSec(s)}>{secName(s)}</button>)}
            <button className={'chip' + (only === 'fav' ? ' on' : '')} onClick={() => setOnly(only === 'fav' ? 'all' : 'fav')}>★ المفضلة</button>
            <button className={'chip' + (only === 'pin' ? ' on' : '')} onClick={() => setOnly(only === 'pin' ? 'all' : 'pin')}>📌 المثبّتة</button>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="btn sm" onClick={() => setSel(new Set(items.map((i) => i.id)))}>تحديد الكل ({items.length})</button>
            <button className="btn sm" onClick={() => setSel(new Set())}>إلغاء التحديد</button>
            <button className="btn sm danger" disabled={!sel.size} onClick={() => { const n = sel.size; actions.deleteHistory([...sel]); setSel(new Set()); toast(`حُذفت ${n} عملية`); }}>حذف المحدد</button>
            <button className="btn sm danger" onClick={() => { if (confirm('حذف كل السجل عدا المثبّت والمفضلة؟')) { actions.clearHistory(true); toast('تم حذف السجل (عدا المثبّت والمفضلة)'); } }}>حذف الكل</button>
          </div>
          {!items.length && <div className="muted">لا توجد نتائج.</div>}
          {items.slice(0, 200).map((h) => (
            <div key={h.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <input type="checkbox" checked={sel.has(h.id)} onChange={() => toggle(h.id)} style={{ marginTop: 14, accentColor: 'var(--accent)' }} aria-label="تحديد" />
              <div style={{ flex: 1, minWidth: 0 }}><Item h={h} latest={h.id === st.history.reduce((m, x) => (x.ts > (m?.ts ?? -1) ? x : m), null as HistItem | null)?.id} /></div>
            </div>
          ))}
        </div>
      )}
      {tab === 'vars' && (
        <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="h2">الذاكرة الرياضية M</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span className="chip">M = {+st.memory.toPrecision(12)}</span>
            <button className="btn sm" onClick={() => { actions.setMemory(0); toast('مُسحت الذاكرة'); }}>MC</button>
            <button className="btn sm" onClick={() => sendToCalc('M')}>MR → الحاسبة</button></div>
          <div className="h2" style={{ marginTop: 8 }}>المتغيرات الشخصية</div>
          <div className="muted text-xs">اكتب في الحاسبة: A=5 أو f(x)=x^2 لتخزين متغير/دالة، أو أضف قيمة هنا. تُحفظ دائماً محلياً.</div>
          <div style={{ display: 'flex', gap: 6 }}><input className="input ltr" style={{ width: 90 }} placeholder="الاسم" value={vname} onChange={(e) => setVname(e.target.value)} /><input className="input ltr" placeholder="القيمة (رقم)" value={vval} onChange={(e) => setVval(e.target.value)} />
            <button className="btn primary" onClick={() => { const n = Number(vval); if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(vname) || !isFinite(n)) { toast('اسم غير صالح أو قيمة غير رقمية'); return; } actions.setVar(vname, { v: n }); setVname(''); setVval(''); toast('حُفظ المتغير'); }}>حفظ</button></div>
          {Object.entries(st.vars).map(([k, v]) => (
            <div className="row" key={k}><span><b dir="ltr">{k}{v.fn ? `(${v.fn.params.join(',')})` : ''}</b> <span className="muted" dir="ltr">= {v.fn ? 'دالة' : typeof v.v === 'number' ? +v.v.toPrecision(15) : Array.isArray(v.v) ? 'مصفوفة' : v.v && 're' in v.v ? `${v.v.re}+${v.v.im}i` : String(v.v)}</span></span>
              <span><button className="btn sm" onClick={() => sendToCalc(k)}>إدراج</button> <button className="btn sm danger" onClick={() => actions.setVar(k, null)}><Icon name="trash" size={14} /></button></span></div>
          ))}
          {!Object.keys(st.vars).length && <div className="muted">لا توجد متغيرات.</div>}
        </div>
      )}
      {tab === 'sess' && (
        <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="muted text-sm">تُستعاد آخر جلسة تلقائياً عند إعادة فتح التطبيق. يمكنك أيضاً حفظ جلسات مسمّاة (التعبير الحالي + السجل + المتغيرات).</div>
          <div style={{ display: 'flex', gap: 6 }}><input className="input" placeholder="اسم الجلسة" value={sname} onChange={(e) => setSname(e.target.value)} /><button className="btn primary" onClick={() => { actions.saveSession(sname || 'جلسة ' + new Date().toLocaleString('ar'), getState().session.latex); setSname(''); toast('حُفظت الجلسة'); }}><Icon name="save" size={16} /> حفظ</button></div>
          {st.sessions.map((s) => <div className="row" key={s.id}><div><b>{s.name}</b><div className="muted text-xs">{new Date(s.ts).toLocaleString('ar')} — {s.history.length} عملية</div></div><span><button className="btn sm" onClick={() => { const r = actions.restoreSession(s.id); if (r) { sendToCalc(r.latex); toast('استُعيدت الجلسة'); } }}>استعادة</button> <button className="btn sm danger" onClick={() => actions.deleteSession(s.id)}><Icon name="trash" size={14} /></button></span></div>)}
          {!st.sessions.length && <div className="muted">لا توجد جلسات محفوظة.</div>}
        </div>
      )}
    </div>
  );
}
