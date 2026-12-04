import { useEffect, useMemo, useState } from 'react';
import { Calculator } from './ui/Calculator';
import { GraphSection } from './ui/GraphSection';
import { HistorySection } from './ui/HistorySection';
import { Settings } from './ui/Settings';
import { About } from './ui/About';
import { ToolSection } from './ui/ToolSection';
import { Icon } from './ui/Icon';
import { Assistant, HintBar, Spotlight } from './guide/Assistant';
import { TOOL_SECTIONS } from './tools/registry';
import { PhysicsSection, ChemSection, UnitsSection, ConstantsSection } from './tools/Special';
import { SECTIONS, goto, openAssistant, setNav, useNav } from './ui/nav';
import { actions, dismissToast, flushNow, getState, toast, useStore } from './store';
import { startTour } from './guide/core';
import { ed } from './ui/MathInput';

const MAIN_NAV = ['calc', 'graph', 'algebra', 'calculus'];

function useTheme() {
  const s = useStore((x) => x.settings);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const t = s.theme === 'system' ? (mq.matches ? 'dark' : 'light') : s.theme; const r = document.documentElement;
      r.setAttribute('data-theme', t); r.style.setProperty('--accent', s.accent); r.style.setProperty('--fs', String(s.fontScale));
      r.style.setProperty('--btn-scale', s.btnSize === 'sm' ? '0.88' : s.btnSize === 'lg' ? '1.15' : '1');
      r.style.setProperty('--key-h', s.btnSize === 'sm' ? '50px' : s.btnSize === 'lg' ? '64px' : '56px');
      const meta = document.querySelector('meta[name=theme-color]'); meta?.setAttribute('content', t === 'amoled' ? '#000000' : t === 'dark' ? '#161c30' : '#ffffff');
    };
    apply(); mq.addEventListener?.('change', apply); return () => mq.removeEventListener?.('change', apply);
  }, [s.theme, s.accent, s.fontScale, s.btnSize]);
}

function matchCombo(e: KeyboardEvent, combo: string) {
  const parts = combo.split('+'); const key = parts[parts.length - 1];
  const ctrl = parts.includes('Ctrl'), alt = parts.includes('Alt'), shift = parts.includes('Shift');
  const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return (e.ctrlKey || e.metaKey) === ctrl && e.altKey === alt && e.shiftKey === shift && k === key;
}

export default function App() {
  useTheme();
  const section = useNav((n) => n.section); const more = useNav((n) => n.moreOpen);
  const st = useStore((s) => s.settings); const toastS = useStore((s) => s.toast);
  const [visited, setVisited] = useState<Set<string>>(new Set([section, 'calc']));
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => { setVisited((v) => (v.has(section) ? v : new Set(v).add(section))); }, [section]);
  useEffect(() => {
    const on = () => { setOnline(true); toast('عاد الاتصال بالإنترنت'); }, off = () => { setOnline(false); toast('أنت تعمل دون إنترنت — كل الوظائف متاحة'); };
    window.addEventListener('online', on); window.addEventListener('offline', off);
    const upd = () => toast('تم تحديث التطبيق إلى أحدث إصدار — بياناتك محفوظة', { label: 'إعادة التشغيل', run: () => location.reload() }, 9000); window.addEventListener('app-updated', upd);
    const ao = (e: any) => openAssistant(e.detail || ''); window.addEventListener('assistant:open', ao);
    navigator.storage?.persist?.().catch(() => { /* */ });
    const flush = () => flushNow();
    const vis = () => { if (document.visibilityState === 'hidden') flushNow(); };
    window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); window.removeEventListener('app-updated', upd); window.removeEventListener('assistant:open', ao); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', vis); };
  }, []);
  useEffect(() => {
    const first = !localStorage.getItem('sc.seen.intro');
    if (first && getState().settings.guideOn) { localStorage.setItem('sc.seen.intro', '1'); setTimeout(() => toast('أهلاً بك! هل تريد جولة سريعة؟', { label: 'ابدأ الجولة', run: () => startTour('intro') }, 10000), 1200); }
  }, []);
  // اختصارات لوحة المفاتيح
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const sc = getState().settings.shortcuts; const cur = getState().session.section;
      const ids = SECTIONS.map((s) => s.id);
      const run = (name: string) => {
        switch (name) {
          case 'history': actions.set({ showHistory: !getState().settings.showHistory }); break;
          case 'assistant': openAssistant(''); break;
          case 'search': openAssistant(''); break;
          case 'nextTab': goto(ids[(ids.indexOf(cur) + 1) % ids.length]); break;
          case 'prevTab': goto(ids[(ids.indexOf(cur) - 1 + ids.length) % ids.length]); break;
          case 'angle': { const a = getState().settings.angle; actions.set({ angle: a === 'deg' ? 'rad' : a === 'rad' ? 'grad' : 'deg' }); toast('وحدة الزاوية: ' + (a === 'deg' ? 'RAD' : a === 'rad' ? 'GRAD' : 'DEG')); break; }
          case 'copyResult': window.dispatchEvent(new Event('calc:copy')); break;
          case 'settings': goto('settings'); break;
          case 'clear': window.dispatchEvent(new Event('calc:clear')); break;
          case 'explain': window.dispatchEvent(new Event('calc:explain')); break;
          case 'memoryPlus': window.dispatchEvent(new Event('calc:mplus')); break;
        }
      };
      for (const [name, combo] of Object.entries(sc)) if (matchCombo(e, combo)) { e.preventDefault(); run(name); return; }
      if (e.key === 'Escape') { setNav({ assistantOpen: false, moreOpen: false }); }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);
  void ed;
  const title = SECTIONS.find((s) => s.id === section)?.title || '';
  const content = useMemo(() => {
    const cmp = (id: string) => {
      if (id === 'calc') return <Calculator active={section === 'calc'} />;
      if (id === 'graph') return <GraphSection />;
      if (id === 'history') return <HistorySection />;
      if (id === 'settings') return <Settings />;
      if (id === 'about') return <About />;
      if (id === 'physics') return <PhysicsSection />;
      if (id === 'chem') return <ChemSection />;
      if (id === 'units') return <UnitsSection />;
      if (id === 'constants') return <ConstantsSection />;
      const sec = TOOL_SECTIONS[id]; return sec ? <ToolSection section={sec} /> : null;
    };
    return [...visited].map((id) => <div key={id} style={id === 'calc' ? { display: id === section ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0 } : { display: id === section ? 'block' : 'none' }} role="region" aria-label={SECTIONS.find((s) => s.id === id)?.title}>{cmp(id)}</div>);
  }, [visited, section]);
  return (
    <div className="app" dir="rtl">
      <aside className="side" aria-label="الأقسام">
        <div className="brand"><img src="./icons/icon-192.png" alt="" /><span>الحاسبة العلمية<br /><span className="muted text-xs" style={{ fontWeight: 500 }}>الجامعية</span></span></div>
        {SECTIONS.map((s) => <button key={s.id} data-guide={`nav-${s.id}`} className={'sideitem' + (s.id === section ? ' on' : '')} onClick={() => goto(s.id)}><Icon name={s.icon} />{s.title}</button>)}
        <div style={{ flex: 1 }} />
        <button className="btn" onClick={() => openAssistant('')} data-guide="side-assistant"><Icon name="chat" size={18} /> المساعدة الذكية</button>
      </aside>
      <div className="main">
        <header className="topbar">
          <h1 style={{ margin: 0, fontSize: '1.05rem', flex: 1, fontWeight: 800 }}>{title}</h1>
          <span title={online ? 'متصل بالإنترنت' : 'دون اتصال — كل شيء يعمل'} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '.72rem' }} className="muted"><span className={'online-dot' + (online ? '' : ' off')} />{online ? 'متصل' : 'دون إنترنت'}</span>
          {section !== 'calc' && <button className="chip" onClick={() => actions.set({ angle: st.angle === 'deg' ? 'rad' : st.angle === 'rad' ? 'grad' : 'deg' })} title="وحدة الزاوية">{st.angle.toUpperCase()}</button>}
          <button className="btn sm" onClick={() => actions.set({ theme: st.theme === 'light' ? 'dark' : st.theme === 'dark' ? 'amoled' : 'light' })} aria-label="تبديل المظهر" title="تبديل المظهر (فاتح/داكن/AMOLED)"><Icon name={st.theme === 'light' ? 'sun' : 'moon'} size={17} /></button>
          <button className="btn sm" onClick={() => openAssistant('')} aria-label="المساعدة الذكية" title="المساعدة الذكية"><Icon name="help" size={17} /> <span className="hidden sm:inline">المساعدة الذكية</span></button>
        </header>
        <HintBar />
        <main className={'content' + (section === 'calc' ? ' content-calc' : '')} id="content">{content}</main>
        <nav className="bottomnav" aria-label="التنقل">
          {MAIN_NAV.map((id) => { const s = SECTIONS.find((x) => x.id === id)!; return <button key={id} data-guide={`nav-${id}`} className={'navbtn' + (section === id ? ' on' : '')} onClick={() => goto(id)}><Icon name={s.icon} /><span>{s.title.split(' ')[0]}</span></button>; })}
          <button className={'navbtn' + (!MAIN_NAV.includes(section) ? ' on' : '')} onClick={() => setNav({ moreOpen: true })} data-guide="nav-more"><Icon name="more" /><span>المزيد</span></button>
        </nav>
      </div>
      {more && (<><div className="sheet-bg" onClick={() => setNav({ moreOpen: false })} /><div className="sheet bottom" role="dialog" aria-label="كل الأقسام"><div className="pad" style={{ overflow: 'auto' }}><div className="h2">كل الأقسام</div><div className="grid-auto">{SECTIONS.map((s) => <button key={s.id} data-guide={`nav-${s.id}`} className={'btn' + (s.id === section ? ' primary' : '')} style={{ flexDirection: 'column', height: 78, gap: 4, fontSize: '.78rem' }} onClick={() => goto(s.id)}><Icon name={s.icon} /><span>{s.title}</span></button>)}</div></div></div></>)}
      <Assistant /><Spotlight />
      {toastS && <div className="toast" role="status"><span>{toastS.text}</span>{toastS.action && <button onClick={() => { toastS.action!.run(); dismissToast(); }}>{toastS.action.label}</button>}</div>}
    </div>
  );
}
