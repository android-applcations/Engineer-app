import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { orderedPanels, ALL_KEYS, KEY_BY_ID, DEFAULT_FREQUENT, type KeyDef } from './keys';
import { Tex } from './Tex';
import { ed } from './MathInput';
import { tick } from './feedback';
import { actions, getState, useStore } from '../store';

const norm = (s: string) => s.toLowerCase().replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

const KeyBtn = memo(function KeyBtn({ def, cls = '', onPress, sub }: { def: KeyDef; cls?: string; onPress: (d: KeyDef) => void; sub?: string }) {
  return (
    <button type="button" className={`key ${def.kind === 'num' ? '' : def.kind || ''} ${cls}`} data-guide={`key-${def.id}`} title={def.tip} aria-label={def.tip} onClick={() => onPress(def)}>
      {def.t ? <Tex tex={def.t} /> : <span>{def.l}</span>}
      {sub && <span className="sub">{sub}</span>}
    </button>
  );
});
const D = (id: string, l: string, ins: string, tip: string, kind: KeyDef['kind'] = 'num', t?: string): KeyDef => ({ id, l, t, ins, tip, kind });

const NUM: KeyDef[][] = [
  [D('n7', '7', '7', 'الرقم 7'), D('n8', '8', '8', 'الرقم 8'), D('n9', '9', '9', 'الرقم 9'), D('op_div', '', '\\div ', 'قسمة', 'op', '\\div')],
  [D('n4', '4', '4', 'الرقم 4'), D('n5', '5', '5', 'الرقم 5'), D('n6', '6', '6', 'الرقم 6'), D('op_mul', '', '\\times ', 'ضرب', 'op', '\\times')],
  [D('n1', '1', '1', 'الرقم 1'), D('n2', '2', '2', 'الرقم 2'), D('n3', '3', '3', 'الرقم 3'), D('op_sub', '', '-', 'طرح', 'op', '-')],
  [D('n0', '0', '0', 'الرقم 0'), D('dot', '.', '.', 'الفاصلة العشرية'), D('exp10', '', '\\times10^{#?}', 'الترميز العلمي ×10ⁿ', 'fn', '\\times10^{n}'), D('op_add', '', '+', 'جمع', 'op', '+')],
];

const FreqGrid = memo(function FreqGrid({ onPress }: { onPress: (d: KeyDef) => void }) {
  const learn = useStore((s) => s.learn);
  const ids = useMemo(() => {
    const entries = Object.entries(learn.keys).filter(([id]) => KEY_BY_ID[id] && !/^n\d|^op_|^dot$/.test(id)).sort((a, b) => b[1] - a[1]).map(([id]) => id);
    return [...entries, ...DEFAULT_FREQUENT].filter((x, i, a) => KEY_BY_ID[x] && a.indexOf(x) === i).slice(0, 20);
  }, [learn.keys]);
  return (
    <div className="kgrid fade-in" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
      {ids.map((id) => <KeyBtn key={id} def={KEY_BY_ID[id]} onPress={onPress} />)}
      <div style={{ gridColumn: '1/-1' }} className="muted text-xs">تُرتَّب المفاتيح حسب استخدامك الفعلي (محلياً على جهازك فقط).</div>
    </div>
  );
});

function useViewportWidth() {
  const [w, setW] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1024));
  useEffect(() => {
    let t: any;
    const h = () => { clearTimeout(t); t = setTimeout(() => setW(window.innerWidth), 80); };
    window.addEventListener('resize', h);
    return () => { window.removeEventListener('resize', h); clearTimeout(t); };
  }, []);
  return w;
}

export const Keyboard = memo(function Keyboard({ onEval, onMem, onStore, onClear, vars }: { onEval: () => void; onMem: (op: string) => void; onStore: (name: string) => void; onClear: () => void; vars: string[] }) {
  const keyboardLayout = useStore((s) => s.settings.keyboardLayout);
  const angle = useStore((s) => s.settings.angle);
  const kbPanelOrder = useStore((s) => s.settings.kbPanelOrder);
  const [tab, setTab] = useState(() => getState().settings.kbLastTab || 'main');
  const [second, setSecond] = useState(false);
  const [q, setQ] = useState('');
  const vw = useViewportWidth();
  const selectTab = useCallback((id: string) => {
    setTab(id);
    actions.learn('tabs', 'kb-' + id);
    if (getState().settings.kbLastTab !== id) actions.set({ kbLastTab: id });
  }, []);
  useEffect(() => { const h = (e: any) => selectTab(e.detail || 'main'); window.addEventListener('kb:tab', h); return () => window.removeEventListener('kb:tab', h); }, [selectTab]);
  const [stoOpen, setStoOpen] = useState(false);
  const [rcl, setRcl] = useState(false);
  const press = useCallback((d: KeyDef) => {
    tick(); actions.learn('keys', d.id);
    if (d.cmd) ed.cmd(...d.cmd); else if (d.ins) ed.insert(d.ins);
  }, []);
  const ctl = (fn: () => void) => () => { tick(); fn(); };
  const results = useMemo(() => {
    const n = norm(q.trim()); if (!n) return [];
    return ALL_KEYS.filter((k) => norm(`${k.tip} ${k.kw || ''} ${k.id} ${k.l || ''} ${k.t || ''}`).includes(n)).slice(0, 36);
  }, [q]);
  const angleLabel = angle === 'deg' ? 'DEG' : angle === 'rad' ? 'RAD' : 'GRAD';
  const panels = useMemo(() => orderedPanels(kbPanelOrder), [kbPanelOrder]);
  const tabs: [string, string][] = [['main', 'الرئيسية'], ['freq', 'الأكثر استخداماً'], ...panels.map((p) => [p.id, p.title] as [string, string]), ['search', 'بحث']];
  const activeTab = tabs.some(([id]) => id === tab) ? tab : 'main';
  const showSciRows = useMemo(() => {
    const rows: KeyDef[][] = [
      [
        second ? D('asin', '', '\\arcsin\\left(#@\\right)', 'معكوس الجيب', 'fn', '\\sin^{-1}') : KEY_BY_ID.sin,
        second ? D('acos', '', '\\arccos\\left(#@\\right)', 'معكوس جيب التمام', 'fn', '\\cos^{-1}') : KEY_BY_ID.cos,
        second ? D('atan', '', '\\arctan\\left(#@\\right)', 'معكوس الظل', 'fn', '\\tan^{-1}') : KEY_BY_ID.tan,
        second ? D('exp', '', 'e^{#@}', 'الدالة الأسية eˣ', 'fn', 'e^{x}') : KEY_BY_ID.ln,
        second ? D('pow10', '', '10^{#@}', 'عشرة مرفوعة لأس', 'fn', '10^{x}') : KEY_BY_ID.log,
      ],
      [
        second ? D('nroot', '', '\\sqrt[#?]{#@}', 'جذر نوني', 'fn', '\\sqrt[n]{x}') : D('sq', '', '\\sqrt{#@}', 'جذر تربيعي', 'fn', '\\sqrt{x}'),
        second ? D('cube', '', '^{3}', 'التكعيب', 'fn', 'x^{3}') : D('square', '', '^{2}', 'التربيع', 'fn', 'x^{2}'),
        D('pow', '', '^{#?}', 'رفع لأس عام', 'fn', 'x^{y}'),
        D('pi', '', '\\pi', 'العدد π', 'fn', '\\pi'),
        D('e', '', '\\exponentialE', 'عدد أويلر e', 'fn', 'e'),
      ],
      [
        D('abs', '', '\\left|#@\\right|', 'القيمة المطلقة', 'fn', '|x|'),
        D('fact', '', '#@!', 'المضروب', 'fn', 'n!'),
        D('frac', '', '\\frac{#@}{#?}', 'كسر (اكتب البسط ثم انتقل بالسهم للمقام)', 'fn', '\\frac{a}{b}'),
        D('lp', '(', '\\left(#@\\right)', 'قوسان (يحيطان بالمحدد إن وُجد)', 'fn'),
        { id: 'rp', l: ')', cmd: ['moveToNextChar'], tip: 'اخرج من القوس إلى اليمين (تُغلق الأقواس تلقائياً)', kind: 'fn' },
      ],
    ];
    if (keyboardLayout === 'scientific') rows.push([KEY_BY_ID.sinh, KEY_BY_ID.cosh, KEY_BY_ID.tanh, KEY_BY_ID.floor, KEY_BY_ID.ceil]);
    return keyboardLayout === 'compact' ? rows.slice(0, 2) : rows;
  }, [second, keyboardLayout]);
  const panelCols = (c: number) => Math.min(c, vw < 380 ? 5 : 6);
  return (
    <div className="kb" data-guide="keyboard">
      <div className="kbtabs noscroll" role="tablist">
        {tabs.map(([id, t]) => (
          <button key={id} type="button" role="tab" aria-selected={activeTab === id} data-guide={`tab-${id}`} className={'chip' + (activeTab === id ? ' on' : '')} onClick={() => selectTab(id)}>{t}</button>
        ))}
      </div>
      <div className="kb-scroll">
        {activeTab === 'main' && (
          <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--key-gap)' }}>
            <div className="kgrid" style={{ gridTemplateColumns: 'repeat(6,1fr)' }}>
              {[['MC', 'مسح الذاكرة'], ['MR', 'استدعاء الذاكرة'], ['M+', 'إضافة النتيجة للذاكرة'], ['M-', 'طرح النتيجة من الذاكرة'], ['STO', 'تخزين النتيجة في متغير'], ['RCL', 'استدعاء متغير']].map(([m, tip]) => (
                <button key={m} type="button" className="key mem" title={tip} data-guide={`key-${m}`} onClick={ctl(() => { if (m === 'STO' || m === 'RCL') setStoOpen(m === 'STO' ? true : false); if (m === 'RCL') { setStoOpen(false); setRcl((x) => !x); } else if (m !== 'STO') onMem(m); })}>{m}</button>
              ))}
            </div>
            {(stoOpen || rcl) && (
              <div className="hint-bar fade-in" style={{ flexWrap: 'wrap' }}>
                <span>{stoOpen ? 'خزّن النتيجة في:' : 'أدرج المتغير:'}</span>
                {['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y'].map((n) => <button key={n} type="button" className="chip" onClick={() => { tick(); if (stoOpen) { onStore(n); setStoOpen(false); } else { ed.insert(n); setRcl(false); } }}>{n}{vars.includes(n) ? ' ●' : ''}</button>)}
                {rcl && ['M', 'Ans'].map((n) => <button key={n} type="button" className="chip" onClick={() => { tick(); ed.insert(n === 'Ans' ? '\\mathrm{Ans}' : 'M'); setRcl(false); }}>{n}</button>)}
                <button type="button" className="chip" onClick={() => { setStoOpen(false); setRcl(false); }}>إلغاء</button>
              </div>
            )}
            <div className="kgrid" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
              <button type="button" className={'key ctl' + (second ? ' on' : '')} data-guide="key-2nd" title="الوظائف الثانوية (معكوس الدوال والجذر النوني...)" onClick={ctl(() => setSecond((s) => !s))}>2nd</button>
              <button type="button" className="key ctl" data-guide="key-angle" title="وحدة الزاوية الحالية — اضغط للتبديل بين الدرجات والراديان والجراد" onClick={ctl(() => actions.set({ angle: angle === 'deg' ? 'rad' : angle === 'rad' ? 'grad' : 'deg' }))}>{angleLabel}</button>
              <button type="button" className="key ctl" title="حرّك المؤشر لليسار" data-guide="key-left" onClick={ctl(() => ed.cmd('moveToPreviousChar'))}>◀</button>
              <button type="button" className="key ctl" title="حرّك المؤشر لليمين" data-guide="key-right" onClick={ctl(() => ed.cmd('moveToNextChar'))}>▶</button>
              <button type="button" className="key ctl" title="الانتقال بين البسط والمقام/الأس (للأعلى/للأسفل)" data-guide="key-up" onClick={ctl(() => ed.cmd('moveUp'))}>▲▼</button>
            </div>
            {showSciRows.map((row, ri) => (
              <div key={ri} className="kgrid" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
                {row.map((d) => <KeyBtn key={d.id + (second ? '-2' : '')} def={d} onPress={press} />)}
              </div>
            ))}
          </div>
        )}
        {activeTab === 'freq' && <FreqGrid onPress={press} />}
        {panels.map((p) => activeTab === p.id && (
          <div key={p.id} className="fade-in">
            <div className="kgrid" style={{ gridTemplateColumns: `repeat(${panelCols(p.cols)},1fr)` }}>
              {p.keys.map((d) => <KeyBtn key={d.id} def={d} cls={p.id === 'abc' || p.id === 'greek' ? '' : (d.l && d.l.length > 4 ? 'sm' : '')} onPress={press} />)}
            </div>
          </div>
        ))}
        {activeTab === 'search' && (
          <div className="fade-in">
            <input className="input" placeholder="ابحث عن دالة أو رمز: جذر، تكامل، matrix، sin…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
            <div className="kgrid" style={{ gridTemplateColumns: 'repeat(2,1fr)', marginTop: 8 }}>
              {results.map((d) => <div key={d.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}><div style={{ width: 70, flex: 'none' }}><KeyBtn def={d} onPress={press} /></div><span className="text-xs">{d.tip}</span></div>)}
              {q && !results.length && <div className="muted" style={{ gridColumn: '1/-1' }}>لا توجد نتائج. جرّب «المساعدة الذكية» للسؤال بلغة طبيعية.</div>}
            </div>
          </div>
        )}
      </div>
      <div className="kb-numpad">
        <div className="kgrid" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
          {NUM.map((row, ri) => (
            <div key={ri} style={{ display: 'contents' }}>
              {row.map((d) => <KeyBtn key={d.id} def={d} onPress={press} />)}
              {ri === 0 && <button type="button" className="key ctl warn" data-guide="key-bksp" title="حذف الرمز قبل المؤشر" onClick={ctl(() => ed.cmd('deleteBackward'))}>⌫</button>}
              {ri === 1 && <button type="button" className="key ctl warn" data-guide="key-ac" title="مسح كل التعبير (يمكن التراجع)" onClick={ctl(onClear)}>AC</button>}
              {ri === 2 && <button type="button" className="key ctl" data-guide="key-ans" title="آخر نتيجة محسوبة" onClick={ctl(() => ed.insert('\\mathrm{Ans}'))}>Ans</button>}
              {ri === 3 && <button type="button" className="key eq" data-guide="key-eq" title="احسب النتيجة (Enter)" onClick={ctl(onEval)}>=</button>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
