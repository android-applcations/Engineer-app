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

/** عنوان قسم داخل اللوحة — يوضّح التجميع دون ازدحام */
function Sec({ children, tight }: { children: string; tight?: boolean }) {
  return <div className={'kb-sec' + (tight ? ' tight' : '')}><span className="kb-sec-l">{children}</span></div>;
}

const FreqGrid = memo(function FreqGrid({ onPress }: { onPress: (d: KeyDef) => void }) {
  const learn = useStore((s) => s.learn);
  const ids = useMemo(() => {
    const entries = Object.entries(learn.keys).filter(([id]) => KEY_BY_ID[id] && !/^n\d|^op_|^dot$/.test(id)).sort((a, b) => b[1] - a[1]).map(([id]) => id);
    return [...entries, ...DEFAULT_FREQUENT].filter((x, i, a) => KEY_BY_ID[x] && a.indexOf(x) === i).slice(0, 20);
  }, [learn.keys]);
  return (
    <div className="kb-panel">
      <Sec>الأكثر استخداماً عندك</Sec>
      <div className="kgrid" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
        {ids.map((id) => <KeyBtn key={id} def={KEY_BY_ID[id]} onPress={onPress} />)}
      </div>
      <div className="muted text-xs" style={{ marginTop: 6 }}>يُرتَّب هذا التبويب حسب استخدامك الفعلي — محلياً على جهازك فقط.</div>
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
  const [stoOpen, setStoOpen] = useState(false);
  const [rcl, setRcl] = useState(false);
  const vw = useViewportWidth();
  const selectTab = useCallback((id: string) => {
    setTab(id);
    actions.learn('tabs', 'kb-' + id);
    if (getState().settings.kbLastTab !== id) actions.set({ kbLastTab: id });
  }, []);
  useEffect(() => { const h = (e: any) => selectTab(e.detail || 'main'); window.addEventListener('kb:tab', h); return () => window.removeEventListener('kb:tab', h); }, [selectTab]);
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

  const sciRows = useMemo(() => {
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
        D('exp10', '', '\\times10^{#?}', 'الترميز العلمي ×10ⁿ', 'fn', '\\times10^{n}'),
        D('cbrt2', '', '\\sqrt[3]{#@}', 'الجذر التكعيبي', 'fn', '\\sqrt[3]{x}'),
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

      <div className="kb-body">
        {/* كتلة الأرقام — مستقلة ومثبتة، بأولوية دائمة على الشاشة */}
        <div className="kb-num" data-guide="numpad">
          <div className="kb-num-head"><span>الأرقام والعمليات</span></div>
          <div className="kgrid kgrid-num">
            {[['n7', '7', '7', 'الرقم 7'], ['n8', '8', '8', 'الرقم 8'], ['n9', '9', '9', 'الرقم 9']].map(([id, l, ins, tip]) => (
              <button key={id} type="button" className="key" data-guide={`key-${id}`} title={tip} onClick={() => press(D(id, l, ins, tip))}>{l}</button>
            ))}
            <button type="button" className="key ctl danger" data-guide="key-bksp" title="حذف الرمز قبل المؤشر" onClick={ctl(() => ed.cmd('deleteBackward'))}>⌫</button>
            <button type="button" className="key ctl danger solid" data-guide="key-ac" title="مسح كل التعبير (يمكن التراجع)" onClick={ctl(onClear)}>AC</button>

            {[['n4', '4', '4', 'الرقم 4'], ['n5', '5', '5', 'الرقم 5'], ['n6', '6', '6', 'الرقم 6']].map(([id, l, ins, tip]) => (
              <button key={id} type="button" className="key" data-guide={`key-${id}`} title={tip} onClick={() => press(D(id, l, ins, tip))}>{l}</button>
            ))}
            <button type="button" className="key op" data-guide="key-op_mul" title="ضرب" onClick={() => press(D('op_mul', '', '\\times ', 'ضرب', 'op', '\\times'))}><Tex tex="\times" /></button>
            <button type="button" className="key op" data-guide="key-op_div" title="قسمة" onClick={() => press(D('op_div', '', '\\div ', 'قسمة', 'op', '\div'))}><Tex tex="\div" /></button>

            {[['n1', '1', '1', 'الرقم 1'], ['n2', '2', '2', 'الرقم 2'], ['n3', '3', '3', 'الرقم 3']].map(([id, l, ins, tip]) => (
              <button key={id} type="button" className="key" data-guide={`key-${id}`} title={tip} onClick={() => press(D(id, l, ins, tip))}>{l}</button>
            ))}
            <button type="button" className="key op" data-guide="key-op_add" title="جمع" onClick={() => press(D('op_add', '', '+', 'جمع', 'op'))}>+</button>
            <button type="button" className="key op" data-guide="key-op_sub" title="طرح" onClick={() => press(D('op_sub', '', '-', 'طرح', 'op'))}>−</button>

            <button type="button" className="key" data-guide="key-n0" title="الرقم 0" onClick={() => press(D('n0', '0', '0', 'الرقم 0'))}>0</button>
            <button type="button" className="key" data-guide="key-dot" title="الفاصلة العشرية" onClick={() => press(D('dot', '.', '.', 'الفاصلة العشرية'))}>.</button>
            <button type="button" className="key ctl fn" data-guide="key-lp" title="قوسان — يحيطان بالمحدد إن وُجد" onClick={ctl(() => ed.insert('\\left(#@\\right)'))}>(</button>
            <button type="button" className="key ctl fn" data-guide="key-rp" title="اخرج من القوس إلى اليمين" onClick={ctl(() => ed.cmd('moveToNextChar'))}>)</button>
            <button type="button" className="key eq" data-guide="key-eq" title="احسب النتيجة (Enter)" onClick={ctl(onEval)}>=</button>
          </div>
        </div>

        <div className="kb-scroll">
          {activeTab === 'main' && (
            <div className="fade-in kb-main">
              <Sec>الذاكرة</Sec>
              <div className="kgrid" style={{ gridTemplateColumns: 'repeat(6,1fr)' }}>
                {[['MC', 'مسح الذاكرة'], ['MR', 'استدعاء الذاكرة'], ['M+', 'إضافة النتيجة للذاكرة'], ['M-', 'طرح النتيجة من الذاكرة'], ['STO', 'تخزين النتيجة في متغير'], ['RCL', 'استدعاء متغير']].map(([m, tip]) => (
                  <button key={m} type="button" className="key mem" title={tip} data-guide={`key-${m}`} onClick={ctl(() => { if (m === 'STO' || m === 'RCL') setStoOpen(m === 'STO' ? true : false); if (m === 'RCL') { setStoOpen(false); setRcl((x) => !x); } else if (m !== 'STO') onMem(m); })}>{m}</button>
                ))}
              </div>
              {(stoOpen || rcl) && (
                <div className="hint-bar fade-in" style={{ flexWrap: 'wrap', marginTop: 6 }}>
                  <span>{stoOpen ? 'خزّن النتيجة في:' : 'أدرج المتغير:'}</span>
                  {['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y'].map((n) => <button key={n} type="button" className="chip" onClick={() => { tick(); if (stoOpen) { onStore(n); setStoOpen(false); } else { ed.insert(n); setRcl(false); } }}>{n}{vars.includes(n) ? ' ●' : ''}</button>)}
                  {rcl && ['M', 'Ans'].map((n) => <button key={n} type="button" className="chip" onClick={() => { tick(); ed.insert(n === 'Ans' ? '\\mathrm{Ans}' : 'M'); setRcl(false); }}>{n}</button>)}
                  <button type="button" className="chip" onClick={() => { setStoOpen(false); setRcl(false); }}>إلغاء</button>
                </div>
              )}

              <Sec>التحكم والزاوية</Sec>
              <div className="kgrid" style={{ gridTemplateColumns: 'repeat(6,1fr)' }}>
                <button type="button" className={'key ctl' + (second ? ' on' : '')} data-guide="key-2nd" title="الوظائف الثانوية (معكوس الدوال والجذر النوني...)" onClick={ctl(() => setSecond((s) => !s))}>2nd</button>
                <button type="button" className="key ctl" data-guide="key-angle" title="وحدة الزاوية الحالية — اضغط للتبديل بين DEG وRAD وGRAD" onClick={ctl(() => actions.set({ angle: angle === 'deg' ? 'rad' : angle === 'rad' ? 'grad' : 'deg' }))}>{angleLabel}</button>
                <button type="button" className="key ctl" title="حرّك المؤشر لليسار" data-guide="key-left" onClick={ctl(() => ed.cmd('moveToPreviousChar'))}>◀</button>
                <button type="button" className="key ctl" title="حرّك المؤشر لليمين" data-guide="key-right" onClick={ctl(() => ed.cmd('moveToNextChar'))}>▶</button>
                <button type="button" className="key ctl" title="انتقل بين البسط والمقام والأس" data-guide="key-up" onClick={ctl(() => ed.cmd('moveUp'))}>▲▼</button>
                <button type="button" className="key ctl" data-guide="key-ans" title="آخر نتيجة محسوبة" onClick={ctl(() => ed.insert('\\mathrm{Ans}'))}>Ans</button>
              </div>

              <Sec>الدوال العلمية</Sec>
              {sciRows.map((row, ri) => (
                <div key={ri} className="kgrid" style={{ gridTemplateColumns: 'repeat(5,1fr)', marginBottom: 6 }}>
                  {row.map((d) => <KeyBtn key={d.id + (second ? '-2' : '')} def={d} onPress={press} />)}
                </div>
              ))}
            </div>
          )}

          <div className="kb-extra">
            {activeTab === 'freq' && <FreqGrid onPress={press} />}
            {panels.map((p) => activeTab === p.id && (
              <div key={p.id} className="kb-panel fade-in">
                <Sec>{p.title}</Sec>
                <div className="kgrid" style={{ gridTemplateColumns: `repeat(${panelCols(p.cols)},1fr)` }}>
                  {p.keys.map((d) => <KeyBtn key={d.id} def={d} cls={p.id === 'abc' || p.id === 'greek' ? '' : (d.l && d.l.length > 4 ? 'sm' : '')} onPress={press} />)}
                </div>
              </div>
            ))}
            {activeTab === 'search' && (
              <div className="kb-panel fade-in">
                <input className="input" placeholder="ابحث عن دالة أو رمز: جذر، تكامل، matrix، sin…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus aria-label="بحث في المفاتيح" />
                <div className="kgrid" style={{ gridTemplateColumns: 'repeat(2,1fr)', marginTop: 8 }}>
                  {results.map((d) => <div key={d.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}><div style={{ width: 70, flex: 'none' }}><KeyBtn def={d} onPress={press} /></div><span className="text-xs">{d.tip}</span></div>)}
                  {q && !results.length && <div className="muted" style={{ gridColumn: '1/-1' }}>لا توجد نتائج. جرّب «المساعدة الذكية» للسؤال بلغة طبيعية.</div>}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
