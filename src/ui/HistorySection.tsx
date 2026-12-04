import { useMemo, useState } from 'react';
import { actions, toast, useStore, getState, type HistItem } from '../store';
import { Tex } from './Tex';
import { Icon } from './Icon';
import { copyText } from './feedback';
import { sendToCalc, goto, SECTIONS } from './nav';

const secName = (id: string) => SECTIONS.find((s) => s.id === id)?.title || id;
const norm = (s: string) => s.toLowerCase();

/** طابع زمني مختصر بأسلوب الآلات الاحترافية */
export function fmtTime(ts: number) {
  const d = new Date(ts); const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} · ${p(d.getHours())}:${p(d.getMinutes())}`;
}
/** نوع العملية كما يظهر في شارة البطاقة */
const kindTag = (h: HistItem) => (h.section !== 'calc' ? secName(h.section) : h.kind === 'solutions' ? 'SOLVE' : h.kind === 'matrix' ? 'MATRIX' : h.kind === 'complex' ? 'CPLX' : h.kind === 'symbolic' ? 'SYMBOLIC' : h.approx ? 'DEC' : 'MATH');
/** نص النتيجة مع بادئة مناسبة */
const resultTex = (h: HistItem) => `${h.approx && !/^\\approx/.test(h.tex) ? '\\approx ' : h.kind === 'solutions' ? '' : '='}${h.tex}`;
/** رقم النتيجة إن كانت عددية — لأجل المقارنة */
export function numOf(h: HistItem): number | null {
  const s = (h.plain || '').replace(/[\s,]/g, '').replace(/^=+/, '');
  if (!/^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(s)) return null;
  const n = Number(s); return Number.isFinite(n) ? n : null;
}

export function HistoryList({ compact, limit = 100, onPick, query, compare = true, filter }: { compact?: boolean; limit?: number; onPick?: (latex: string) => void; query?: string; compare?: boolean; filter?: (h: HistItem) => boolean }) {
  const hist = useStore((s) => s.history);
  const [cmp, setCmp] = useState<string[]>([]);
  const latestId = useMemo(() => hist.reduce((m, h) => (h.ts > (m?.ts ?? -1) ? h : m), null as HistItem | null)?.id, [hist]);
  const items = useMemo(() => {
    const q = (query || '').trim().toLowerCase();
    return [...hist]
      .filter((h) => (!filter || filter(h)) && (!q || (h.latex + ' ' + h.plain).toLowerCase().includes(q)))
      .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.ts - a.ts).slice(0, limit);
  }, [hist, limit, query, filter]);
  const toggleCmp = (id: string) => setCmp((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-2)));
  const chosen = items.filter((i) => cmp.includes(i.id));
  const [a, b] = chosen;
  const diff = a && b ? (() => { const x = numOf(a), y = numOf(b); return x !== null && y !== null ? y - x : null; })() : null;

  if (!items.length) return <div className="muted text-sm">{query ? 'لا توجد نتائج مطابقة للبحث.' : 'لا توجد عمليات محفوظة بعد. ستُحفظ كل عملية تلقائياً عند الضغط على «='}</div>;
  return (
    <div className="hist-list">
      {compare && chosen.length > 0 && (
        <div className="cmp-bar fade-in">
          <div className="cmp-head"><b>مقارنة النتائج</b><span className="muted text-xs">{chosen.length}/2</span><span style={{ flex: 1 }} /><button type="button" className="icon-btn" title="إغلاق المقارنة" aria-label="إغلاق المقارنة" onClick={() => setCmp([])}><Icon name="close" size={14} /></button></div>
          {chosen.map((h, i) => (
            <div key={h.id} className="cmp-row">
              <span className="cmp-idx">{i === 0 ? 'أ' : 'ب'}</span>
              <span className="cmp-expr" dir="ltr"><Tex tex={h.latex || h.tex} /></span>
              <span className="cmp-res" dir="ltr"><Tex tex={resultTex(h)} /></span>
            </div>
          ))}
          {a && b && (
            <div className="cmp-diff">
              {diff !== null ? <>الفرق (ب − أ): <b dir="ltr">{diff.toLocaleString('en-US', { maximumFractionDigits: 12 })}</b>{diff !== 0 && <> · النسبة: <b dir="ltr">{(numOf(b)! / (numOf(a)! || 1)).toFixed(4)}×</b></>}</> : 'إحدى النتيجتين غير عددية — تُعرض القيمتان أعلاه للمقارنة.'}
            </div>
          )}
          {chosen.length === 1 && <div className="muted text-xs">اختر عملية أخرى من السجل لإتمام المقارنة.</div>}
        </div>
      )}
      {items.map((h) => <Item key={h.id} h={h} compact={compact} onPick={onPick} latest={h.id === latestId} compare={compare ? { on: cmp.includes(h.id), toggle: () => toggleCmp(h.id) } : undefined} />)}
    </div>
  );
}

function Item({ h, compact, onPick, latest, compare }: { h: HistItem; compact?: boolean; onPick?: (l: string) => void; latest?: boolean; compare?: { on: boolean; toggle: () => void } }) {
  const open = () => (h.latex && h.section === 'calc' ? (onPick ? onPick(h.latex) : sendToCalc(h.latex)) : goto(h.section));
  return (
    <div className={'hist-card' + (latest ? ' latest' : '') + (h.pinned ? ' pinned' : '') + (compare?.on ? ' cmp-on' : '')}>
      <div className="hist-top">
        <span className={'tag ' + (h.kind === 'solutions' ? 'solve' : h.approx ? 'approx' : 'math')}>{kindTag(h)}</span>
        {latest && <span className="latest-badge">الأحدث</span>}
        <span className="hist-time" title={new Date(h.ts).toLocaleString('ar')}>{fmtTime(h.ts)}</span>
        <span style={{ flex: 1 }} />
        <button type="button" className={'icon-btn' + (h.pinned ? ' on' : '')} title={h.pinned ? 'إلغاء التثبيت' : 'تثبيت العملية'} aria-label="تثبيت" onClick={() => { actions.updateHistory(h.id, { pinned: !h.pinned }); toast(h.pinned ? 'أُلغي تثبيت العملية' : 'ثُبّتت العملية أعلى السجل'); }}><Icon name="pin" size={14} /></button>
        <button type="button" className="icon-btn danger" title="حذف من السجل" aria-label="حذف" onClick={() => actions.deleteHistory([h.id])}><Icon name="trash" size={14} /></button>
      </div>

      <button type="button" className="hist-expr" onClick={open} title="اضغط لإعادة التعبير إلى المحرر">
        <span dir="ltr">{h.latex && h.section === 'calc' ? <Tex tex={h.latex} /> : <span className="hist-plain">{h.plain.split('\n')[0]}</span>}</span>
      </button>

      {h.section === 'calc' && (
        <div className="hist-res" dir="ltr"><Tex tex={resultTex(h)} /></div>
      )}

      <div className="hist-acts">
        {h.section === 'calc' && <button type="button" className="hist-act" title="إدراج في المحرر" onClick={open}><Icon name="send" size={13} /> إدراج</button>}
        <button type="button" className="hist-act" title="نسخ النتيجة" onClick={async () => toast((await copyText(h.plain)) ? 'نُسخت النتيجة' : 'تعذّر النسخ')}><Icon name="copy" size={13} /> نسخ</button>
        {!compact && h.section === 'calc' && <button type="button" className="hist-act" title="نسخ التعبير بصيغة LaTeX" onClick={async () => toast((await copyText(h.latex)) ? 'نُسخ التعبير' : 'تعذّر النسخ')}><Icon name="copy" size={13} /> LaTeX</button>}
        <button type="button" className="hist-act" title="مفضلة" onClick={() => actions.updateHistory(h.id, { fav: !h.fav })}><Icon name="star" size={13} /> <span style={{ color: h.fav ? 'var(--warn)' : undefined }}>{h.fav ? 'مفضلة' : 'تفضيل'}</span></button>
        {compare && <button type="button" className={'hist-act' + (compare.on ? ' on' : '')} title="أضف هذه العملية للمقارنة" onClick={compare.toggle}>⇄ مقارنة</button>}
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
  const latestId = st.history.reduce((m, x) => (x.ts > (m?.ts ?? -1) ? x : m), null as HistItem | null)?.id;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 900, margin: '0 auto' }}>
      <div className="tabs">{[['hist', 'السجل'], ['vars', 'المتغيرات والذاكرة'], ['sess', 'الجلسات']].map(([id, t]) => <button key={id} className={'chip' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{t}</button>)}</div>
      {tab === 'hist' && (
        <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="hist-search"><Icon name="search" size={15} /><input className="input" placeholder="ابحث داخل السجل…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="بحث داخل السجل" /></div>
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
          <HistoryList limit={200} query={q} compare filter={(h) => (sec === 'all' || h.section === sec) && (only === 'all' || (only === 'fav' && !!h.fav) || (only === 'pin' && !!h.pinned))} />
          {items.length > 0 && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="muted text-xs">تحديد جماعي:</span>
              {items.slice(0, 8).map((h) => (
                <label key={h.id} className={'tick' + (sel.has(h.id) ? ' on' : '')}>
                  <input type="checkbox" checked={sel.has(h.id)} onChange={() => toggle(h.id)} aria-label={'تحديد ' + h.plain.slice(0, 20)} />
                  <span dir="ltr">{h.plain.slice(0, 14) || '…'}</span>
                </label>
              ))}
            </div>
          )}
          <span className="muted text-xs">عدد العمليات: {st.history.length} · المحفوظة محلياً فقط · يكفي أن تضغط على أي بطاقة لإعادة تعبيرها إلى المحرر.</span>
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
