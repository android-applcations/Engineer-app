import { useEffect, useMemo, useState } from 'react';
import { PANELS, ALL_KEYS, KEY_BY_ID, DEFAULT_FREQUENT, type KeyDef } from './keys';
import { Tex } from './Tex';
import { ed } from './MathInput';
import { tick } from './feedback';
import { actions, useStore } from '../store';
import { Icon } from './Icon';

const norm = (s: string) => s.toLowerCase().replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

function KeyBtn({ def, cls = '', onPress, sub }: { def: KeyDef; cls?: string; onPress: (d: KeyDef) => void; sub?: string }) {
  return (
    <button className={`key ${def.kind === 'num' ? '' : def.kind || ''} ${cls}`} data-guide={`key-${def.id}`} title={def.tip} aria-label={def.tip} onClick={() => onPress(def)}>
      {def.t ? <Tex tex={def.t} /> : <span>{def.l}</span>}
      {sub && <span className="sub">{sub}</span>}
    </button>
  );
}
const D = (id: string, l: string, ins: string, tip: string, kind: KeyDef['kind'] = 'num', t?: string): KeyDef => ({ id, l, t, ins, tip, kind });

const NUM: KeyDef[][] = [
  [D('n7', '7', '7', 'الرقم 7'), D('n8', '8', '8', 'الرقم 8'), D('n9', '9', '9', 'الرقم 9'), D('op_div', '', '\\div ', 'قسمة', 'op', '\\div')],
  [D('n4', '4', '4', 'الرقم 4'), D('n5', '5', '5', 'الرقم 5'), D('n6', '6', '6', 'الرقم 6'), D('op_mul', '', '\\times ', 'ضرب', 'op', '\\times')],
  [D('n1', '1', '1', 'الرقم 1'), D('n2', '2', '2', 'الرقم 2'), D('n3', '3', '3', 'الرقم 3'), D('op_sub', '', '-', 'طرح', 'op', '-')],
  [D('n0', '0', '0', 'الرقم 0'), D('dot', '.', '.', 'الفاصلة العشرية'), D('exp10', '', '\\times10^{#?}', 'الترميز العلمي ×10ⁿ', 'fn', '\\times10^{n}'), D('op_add', '', '+', 'جمع', 'op', '+')],
];

export function Keyboard({ onEval, onMem, onStore, onClear, vars }: { onEval: () => void; onMem: (op: string) => void; onStore: (name: string) => void; onClear: () => void; vars: string[] }) {
  const st = useStore((s) => s.settings);
  const learn = useStore((s) => s.learn);
  const [tab, setTab] = useState('main');
  const [second, setSecond] = useState(false);
  const [q, setQ] = useState('');
  useEffect(() => { const h = (e: any) => setTab(e.detail || 'main'); window.addEventListener('kb:tab', h); return () => window.removeEventListener('kb:tab', h); }, []);
  const [stoOpen, setStoOpen] = useState(false);
  const [rcl, setRcl] = useState(false);
  const press = (d: KeyDef) => {
    tick(); actions.learn('keys', d.id);
    if (d.cmd) ed.cmd(...d.cmd); else if (d.ins) ed.insert(d.ins);
  };
  const ctl = (fn: () => void) => () => { tick(); fn(); };
  const frequent = useMemo(() => {
    const entries = Object.entries(learn.keys).filter(([id]) => KEY_BY_ID[id] && !/^n\d|^op_|^dot$/.test(id)).sort((a, b) => b[1] - a[1]).map(([id]) => id);
    const ids = [...entries, ...DEFAULT_FREQUENT].filter((x, i, a) => KEY_BY_ID[x] && a.indexOf(x) === i).slice(0, 20);
    return ids.map((i) => KEY_BY_ID[i]);
  }, [learn.keys]);
  const results = useMemo(() => {
    const n = norm(q.trim()); if (!n) return [];
    return ALL_KEYS.filter((k) => norm(`${k.tip} ${k.kw || ''} ${k.id} ${k.l || ''} ${k.t || ''}`).includes(n)).slice(0, 36);
  }, [q]);
  const angleLabel = st.angle === 'deg' ? 'DEG' : st.angle === 'rad' ? 'RAD' : 'GRAD';
  const tabs: [string, string][] = [['main', 'الرئيسية'], ['freq', 'الأكثر استخداماً'], ...PANELS.map((p) => [p.id, p.title] as [string, string]), ['search', 'بحث']];
  const fnRows: KeyDef[][] = [
    [
      second ? D('asin', '', '\\arcsin\\left(#@\\right)', 'معكوس الجيب', 'fn', '\\sin^{-1}') : KEY_BY_ID.sin, second ? D('acos', '', '\\arccos\\left(#@\\right)', 'معكوس جيب التمام', 'fn', '\\cos^{-1}') : KEY_BY_ID.cos, second ? D('atan', '', '\\arctan\\left(#@\\right)', 'معكوس الظل', 'fn', '\\tan^{-1}') : KEY_BY_ID.tan,
    ],
    [
      second ? D('exp', '', 'e^{#@}', 'الدالة الأسية eˣ', 'fn', 'e^{x}') : KEY_BY_ID.ln, second ? D('pow10', '', '10^{#@}', 'عشرة مرفوعة لأس', 'fn', '10^{x}') : KEY_BY_ID.log,
      second ? D('nroot', '', '\\sqrt[#?]{#@}', 'جذر نوني', 'fn', '\\sqrt[n]{x}') : D('sq', '', '\\sqrt{#@}', 'جذر تربيعي', 'fn', '\\sqrt{x}'),
      second ? D('cube', '', '^{3}', 'التكعيب', 'fn', 'x^{3}') : D('square', '', '^{2}', 'التربيع', 'fn', 'x^{2}'), D('pow', '', '^{#?}', 'رفع لأس عام', 'fn', 'x^{y}'),
    ],
    [D('lp', '(', '\\left(#@\\right)', 'قوسان (يحيطان بالمحدد إن وُجد)', 'fn'), { id: 'rp', l: ')', cmd: ['moveToNextChar'], tip: 'اخرج من القوس إلى اليمين (تُغلق الأقواس تلقائياً)', kind: 'fn' }, D('pi', '', '\\pi', 'العدد π', 'fn', '\\pi'), D('e', '', '\\exponentialE', 'عدد أويلر e', 'fn', 'e'), D('abs', '', '\\left|#@\\right|', 'القيمة المطلقة', 'fn', '|x|')],
    [second ? D('ncr', '', '\\operatorname{nCr}\\left(#?,#?\\right)', 'التوافيق', 'fn', 'nCr') : D('fact', '', '#@!', 'المضروب', 'fn', 'n!'), D('frac', '', '\\frac{#@}{#?}', 'كسر (اكتب البسط ثم انتقل بالسهم للمقام)', 'fn', '\\frac{a}{b}'), D('mixed', '', '\\left(#?+\\frac{#?}{#?}\\right)', 'عدد كسري مختلط', 'fn', 'a\\frac{b}{c}'), D('imag', '', '\\imaginaryI', 'الوحدة التخيلية i', 'fn', 'i'), D('mod', 'mod', '#@\\bmod #?', 'باقي القسمة', 'fn')],
  ];
  if (st.keyboardLayout === 'scientific') fnRows.push([KEY_BY_ID.sinh, KEY_BY_ID.cosh, KEY_BY_ID.tanh, KEY_BY_ID.floor, KEY_BY_ID.ceil]);
  const showRows = st.keyboardLayout === 'compact' ? fnRows.slice(0, 2) : fnRows;
  return (
    <div className="kb" data-guide="keyboard">
      <div className="kbtabs noscroll" role="tablist">
        {tabs.map(([id, t]) => (
          <button key={id} role="tab" aria-selected={tab === id} data-guide={`tab-${id}`} className={'chip' + (tab === id ? ' on' : '')} onClick={() => { setTab(id); actions.learn('tabs', 'kb-' + id); }}>{t}</button>
        ))}
      </div>
      {tab === 'main' && (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="kgrid" style={{ gridTemplateColumns: 'repeat(6,1fr)' }}>
            {[['MC', 'مسح الذاكرة'], ['MR', 'استدعاء الذاكرة'], ['M+', 'إضافة النتيجة للذاكرة'], ['M-', 'طرح النتيجة من الذاكرة'], ['STO', 'تخزين النتيجة في متغير'], ['RCL', 'استدعاء متغير']].map(([m, tip]) => (
              <button key={m} className="key ctl sm" style={{ height: 34 }} title={tip} data-guide={`key-${m}`} onClick={ctl(() => { if (m === 'STO' || m === 'RCL') setStoOpen(m === 'STO' ? true : false); if (m === 'RCL') { setStoOpen(false); setRcl((x) => !x); } else if (m !== 'STO') onMem(m); })}>{m}</button>
            ))}
          </div>
          {(stoOpen || rcl) && (
            <div className="hint-bar fade-in" style={{ flexWrap: 'wrap' }}>
              <span>{stoOpen ? 'خزّن النتيجة في:' : 'أدرج المتغير:'}</span>
              {['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y'].map((n) => <button key={n} className="chip" onClick={() => { tick(); if (stoOpen) { onStore(n); setStoOpen(false); } else { ed.insert(n); setRcl(false); } }}>{n}{vars.includes(n) ? ' ●' : ''}</button>)}
              {rcl && ['M', 'Ans'].map((n) => <button key={n} className="chip" onClick={() => { tick(); ed.insert(n === 'Ans' ? '\\mathrm{Ans}' : 'M'); setRcl(false); }}>{n}</button>)}
              <button className="chip" onClick={() => { setStoOpen(false); setRcl(false); }}>إلغاء</button>
            </div>
          )}
          <div className="kgrid" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
            <button className={'key ctl' + (second ? ' on' : '')} data-guide="key-2nd" title="الوظائف الثانوية (معكوس الدوال والجذر النوني...)" onClick={ctl(() => setSecond((s) => !s))}>2nd</button>
            {showRows[0].map((d) => <KeyBtn key={d.id} def={d} onPress={press} />)}
            <button className="key ctl" data-guide="key-angle" title="وحدة الزاوية الحالية — اضغط للتبديل بين الدرجات والراديان والجراد" onClick={ctl(() => actions.set({ angle: st.angle === 'deg' ? 'rad' : st.angle === 'rad' ? 'grad' : 'deg' }))}>{angleLabel}</button>
            {showRows.slice(1).flat().map((d) => <KeyBtn key={d.id} def={d} onPress={press} />)}
          </div>
          <div className="kgrid" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
            <button className="key ctl" title="حرّك المؤشر لليسار" data-guide="key-left" onClick={ctl(() => ed.cmd('moveToPreviousChar'))}>◀</button>
            <button className="key ctl" title="حرّك المؤشر لليمين" data-guide="key-right" onClick={ctl(() => ed.cmd('moveToNextChar'))}>▶</button>
            <button className="key ctl" title="تراجع عن آخر تعديل" data-guide="key-undo" onClick={ctl(() => ed.cmd('undo'))}><Icon name="undo" size={18} /></button>
            <button className="key ctl" title="إعادة التراجع" data-guide="key-redo" onClick={ctl(() => ed.cmd('redo'))}><Icon name="redo" size={18} /></button>
            <button className="key ctl" title="الانتقال بين البسط والمقام/الأس (للأعلى)" data-guide="key-up" onClick={ctl(() => ed.cmd('moveUp'))}>▲▼</button>
          </div>
          <div className="kgrid" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
            {NUM.map((row, ri) => (
              <div key={ri} style={{ display: 'contents' }}>
                {row.map((d) => <KeyBtn key={d.id} def={d} onPress={press} />)}
                {ri === 0 && <button className="key ctl warn" data-guide="key-bksp" title="حذف الرمز قبل المؤشر" onClick={ctl(() => ed.cmd('deleteBackward'))}>⌫</button>}
                {ri === 1 && <button className="key ctl warn" data-guide="key-ac" title="مسح كل التعبير (يمكن التراجع)" onClick={ctl(onClear)}>AC</button>}
                {ri === 2 && <button className="key ctl" data-guide="key-ans" title="آخر نتيجة محسوبة" onClick={ctl(() => ed.insert('\\mathrm{Ans}'))}>Ans</button>}
                {ri === 3 && <button className="key eq" data-guide="key-eq" title="احسب النتيجة (Enter)" onClick={ctl(onEval)}>=</button>}
              </div>
            ))}
          </div>
        </div>
      )}
      {tab === 'freq' && <div className="kgrid fade-in" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>{frequent.map((d) => <KeyBtn key={d.id} def={d} onPress={press} />)}<div style={{ gridColumn: '1/-1' }} className="muted text-xs">تُرتَّب المفاتيح حسب استخدامك الفعلي (محلياً على جهازك فقط).</div></div>}
      {PANELS.map((p) => tab === p.id && (
        <div key={p.id} className="fade-in">
          <div className="kgrid" style={{ gridTemplateColumns: `repeat(${Math.min(p.cols, 6)},1fr)` }} >
            {p.keys.map((d) => <KeyBtn key={d.id} def={d} cls={p.id === 'abc' || p.id === 'greek' ? '' : (d.l && d.l.length > 4 ? 'sm' : '')} onPress={press} />)}
          </div>
        </div>
      ))}
      {tab === 'search' && (
        <div className="fade-in">
          <input className="input" placeholder="ابحث عن دالة أو رمز: جذر، تكامل، matrix، sin…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <div className="kgrid" style={{ gridTemplateColumns: 'repeat(2,1fr)', marginTop: 8 }}>
            {results.map((d) => <div key={d.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}><div style={{ width: 70, flex: 'none' }}><KeyBtn def={d} onPress={press} /></div><span className="text-xs">{d.tip}</span></div>)}
            {q && !results.length && <div className="muted" style={{ gridColumn: '1/-1' }}>لا توجد نتائج. جرّب «المساعدة الذكية» للسؤال بلغة طبيعية.</div>}
          </div>
        </div>
      )}
    </div>
  );
}
