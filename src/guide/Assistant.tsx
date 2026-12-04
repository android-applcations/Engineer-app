import { useEffect, useMemo, useRef, useState } from 'react';
import { KB, TOURS, TOUR_LIST, sectionHelp, type KBEntry } from './kb';
import { useHint, dismissHint, useTour, tourNav, endTour, startTour } from './core';
import { getNav, goto, openTool, sendToCalc, setNav, useNav } from '../ui/nav';
import { actions, useStore } from '../store';
import { Icon } from '../ui/Icon';
import { Tex } from '../ui/Tex';
import { ed } from '../ui/MathInput';
import { ALL_KEYS } from '../ui/keys';
import { TOOL_INDEX } from '../tools/registry';
import { evaluate, defaultEngine } from '../engine/calc';

const norm = (s: string) => s.toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[؟?!.,،:;()]/g, ' ');
const STOP = new Set(['ما', 'هو', 'هي', 'كيف', 'اين', 'اريد', 'ان', 'من', 'في', 'على', 'عن', 'الى', 'هل', 'ماذا', 'لو', 'يمكن', 'يمكنني', 'احسب', 'اعمل', 'افعل', 'لي', 'ال', 'و', 'how', 'to', 'the', 'what', 'is', 'do', 'i', 'a', 'an', 'of', 'can']);
function toks(s: string) { return norm(s).split(/\s+/).filter((t) => t && !STOP.has(t)).map((t) => t.replace(/^(ال|بال|وال|لل)/, '')).filter((t) => t.length > 0); }
function lev1(a: string, b: string) { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (++d > 1) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } } return d + (a.length - i) + (b.length - j) <= 1; }
interface Hit { id: string; title: string; answer: string; score: number; tour?: string; example?: string; section?: string; tool?: { section: string; id: string }; ascii?: string }
export function search(query: string): Hit[] {
  const q = toks(query); if (!q.length) return [];
  const cands: Hit[] = [];
  const score = (text: string, title: string) => {
    const tt = toks(text); const tl = norm(title); let s = 0;
    for (const t of q) { let best = 0; for (const w of tt) { if (w === t) best = Math.max(best, 3); else if (t.length >= 3 && (w.startsWith(t) || t.startsWith(w) && w.length >= 3)) best = Math.max(best, 2); else if (t.length >= 4 && w.length >= 4 && lev1(w, t)) best = Math.max(best, 1.5); else if (t.length >= 3 && w.includes(t)) best = Math.max(best, 1.2); } if (tl.includes(t)) best += 1; s += best; }
    return s / q.length;
  };
  KB.forEach((e: KBEntry) => { const s = score(e.kw + ' ' + e.title, e.title); if (s > 0.9) cands.push({ id: 'kb-' + e.id, title: e.title, answer: e.answer, score: s + 0.3, tour: e.tour, example: e.example, section: e.section }); });
  TOOL_INDEX.forEach((t) => { const s = score(t.title + ' ' + t.desc + ' ' + t.sectionTitle, t.title); if (s > 1.2) cands.push({ id: 'tool-' + t.section + t.id, title: `${t.title} — ${t.sectionTitle}`, answer: t.desc || 'أداة حسابية في هذا القسم. افتحها ثم جرّب أحد الأمثلة الجاهزة.', score: s, tool: { section: t.section, id: t.id } }); });
  ALL_KEYS.forEach((k) => { const s = score(k.tip + ' ' + (k.kw || ''), k.tip); if (s > 1.9) cands.push({ id: 'key-' + k.id, title: k.tip, answer: `زر «${k.l || k.t?.replace(/\\/g, '') || k.id}» موجود في لوحة المفاتيح. اضغط «أرِني» لإبراز مكانه.`, score: s - 0.4, tour: undefined, ascii: undefined }); });
  const seen = new Set<string>(); return cands.sort((a, b) => b.score - a.score).filter((c) => (seen.has(c.title) ? false : (seen.add(c.title), true))).slice(0, 4);
}
const looksMath = (s: string) => /[0-9]/.test(s) && /[+\-*/^=()×÷]|sqrt|sin|cos|tan|log|ln|integral|int\b/i.test(s) && !/[\u0600-\u06FF]{3,}/.test(s);

interface Msg { who: 'me' | 'bot'; text?: string; hits?: Hit[]; math?: string }
export function Assistant() {
  const open = useNav((n) => n.assistantOpen); const q0 = useNav((n) => n.assistantQuery);
  const st = useStore((s) => s.settings); const section = useNav((n) => n.section);
  const [msgs, setMsgs] = useState<Msg[]>([{ who: 'bot', text: 'مرحباً! اسألني عن أي وظيفة أو رمز أو عملية رياضية بلغتك، مثل: «كيف أحسب تكاملاً؟» أو «أين أحل المعادلات التفاضلية؟». أستند إلى وظائف التطبيق الفعلية وأعمل دون إنترنت.' }]);
  const [q, setQ] = useState(''); const end = useRef<HTMLDivElement>(null);
  const help = useMemo(() => sectionHelp(section), [section]);
  const ask = (text: string) => {
    if (!text.trim()) return; setQ('');
    const m: Msg[] = [{ who: 'me', text }];
    if (looksMath(text)) { const r = evaluate(text.replace(/\^/g, '^').replace(/sqrt\(/g, '\\sqrt('), defaultEngine, {}); void r; m.push({ who: 'bot', text: 'يبدو أنك أدخلت تعبيراً رياضياً. يمكنني نقله إلى شاشة الحساب كما هو لتعدّله وتحسبه.', math: text }); }
    const hits = search(text);
    if (hits.length) m.push({ who: 'bot', text: hits.length > 1 ? 'وجدت هذه الإرشادات الأقرب لسؤالك:' : 'هذا ما وجدته:', hits });
    else if (!looksMath(text)) m.push({ who: 'bot', text: 'لم أعثر على إجابة مطابقة. جرّب كلمات مفتاحية مثل: كسر، جذر، تكامل، مصفوفة، معادلة، رسم، إحصاء، وحدات، ثابت، ذاكرة، دقة. أو اختر أحد الشروحات المصوّرة أدناه.' });
    setMsgs((x) => [...x, ...m]);
  };
  useEffect(() => { if (open && q0) { ask(q0); setNav({ assistantQuery: '' }); } /* eslint-disable-next-line */ }, [open, q0]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, open]);
  if (!open) return null;
  const close = () => setNav({ assistantOpen: false });
  const act = (h: Hit) => (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
      {h.tour && <button className="btn sm primary" onClick={() => { close(); startTour(h.tour!); }}>أرِني خطوة بخطوة</button>}
      {h.example && <button className="btn sm" onClick={() => { close(); sendToCalc(h.example!); }}>جرّب المثال</button>}
      {h.section && <button className="btn sm" onClick={() => { close(); goto(h.section!); }}>انتقل للقسم</button>}
      {h.tool && <button className="btn sm primary" onClick={() => { close(); openTool(h.tool!.section, h.tool!.id); }}>افتح الأداة</button>}
      {h.id.startsWith('key-') && <button className="btn sm" onClick={() => { close(); goto('calc'); const id = h.id.slice(4); const tabFor = ALL_KEYS.find((k) => k.id === id); void tabFor; flash('key-' + id); }}>أرِني مكان الزر</button>}
    </div>
  );
  return (
    <>
      <div className="sheet-bg" onClick={close} />
      <div className="sheet bottom" role="dialog" aria-label="المساعدة الذكية" style={{ height: 'min(82vh,640px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
          <Icon name="chat" /> <b style={{ flex: 1 }}>المساعدة الذكية</b>
          <button className="btn sm" onClick={() => actions.set({ hintsOn: !st.hintsOn })} title="تشغيل/إيقاف التلميحات التلقائية">{st.hintsOn ? 'التلميحات: تعمل' : 'التلميحات: متوقفة'}</button>
          <button className="btn sm" onClick={close} aria-label="إغلاق"><Icon name="close" size={16} /></button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card pad" style={{ boxShadow: 'none' }}><div className="label">سياقك الحالي</div><div className="text-sm" style={{ marginBottom: 6 }}>{help.intro}</div>
            <ul className="text-xs muted" style={{ margin: 0, paddingInlineStart: 18 }}>{help.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
            {help.examples.filter((e) => e.latex).length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{help.examples.filter((e) => e.latex).map((e, i) => <button key={i} className="chip" onClick={() => { close(); sendToCalc(e.latex!); }}>{e.label}</button>)}</div>}
          </div>
          {msgs.map((m, i) => (
            <div key={i} style={{ alignSelf: m.who === 'me' ? 'flex-start' : 'stretch', maxWidth: '100%' }}>
              {m.text && <div className="diag" style={m.who === 'me' ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)', width: 'fit-content' } : {}}>{m.text}</div>}
              {m.math && <div style={{ marginTop: 6 }}><button className="btn sm primary" onClick={() => { close(); goto('calc'); setTimeout(() => ed.setAscii(m.math!), 80); }}>انقل إلى شاشة الحساب</button></div>}
              {m.hits?.map((h) => (
                <div key={h.id} className="card pad" style={{ marginTop: 6, boxShadow: 'none' }}>
                  <b>{h.title}</b><div className="text-sm" style={{ marginTop: 4 }}>{h.answer}</div>
                  {h.example && <div style={{ overflowX: 'auto', margin: '6px 0' }}><Tex tex={h.example} /></div>}
                  {act(h)}
                </div>
              ))}
            </div>
          ))}
          <div><div className="label">شروحات مصوّرة (يمكن إعادتها في أي وقت)</div><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{TOUR_LIST.map((t) => <button key={t.id} className="chip" onClick={() => { close(); startTour(t.id); }}>▶ {t.title}</button>)}</div></div>
          <div ref={end} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(q); }} style={{ display: 'flex', gap: 6, padding: 10, borderTop: '1px solid var(--border)' }}>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="اسأل: كيف أكتب تكاملاً مضاعفاً؟" autoFocus aria-label="سؤال" />
          <button className="btn primary" type="submit" aria-label="إرسال"><Icon name="send" size={18} /></button>
        </form>
      </div>
    </>
  );
}
let flashT: any;
export function flash(id: string) {
  const tab = id.startsWith('key-') ? ALL_KEYS.find((k) => 'key-' + k.id === id) : null; void tab;
  const find = () => document.querySelector(`[data-guide="${id}"]`) as HTMLElement | null;
  let el = find();
  if (!el) {
    // افتح اللوحة التي تحتوي الزر
    import('../ui/keys').then(({ PANELS }) => { const p = PANELS.find((pp) => pp.keys.some((k) => 'key-' + k.id === id)); if (p) window.dispatchEvent(new CustomEvent('kb:tab', { detail: p.id })); setTimeout(() => { el = find(); if (el) show(el); }, 150); });
  } else show(el);
  function show(e: HTMLElement) { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); e.classList.add('hl'); clearTimeout(flashT); flashT = setTimeout(() => e.classList.remove('hl'), 4000); }
}

export function HintBar() {
  const h = useHint(); if (!h) return null;
  return (
    <div className="hint-bar" role="status" style={{ margin: '0 12px 8px', flexWrap: 'wrap' }}>
      <Icon name="bulb" size={18} /><span style={{ flex: 1, minWidth: 180 }}>{h.text}</span>
      {h.actions?.map((a, i) => <button key={i} className="btn sm" onClick={() => { dismissHint(); a.run(); }}>{a.label}</button>)}
      <button className="btn sm" onClick={dismissHint}>إخفاء</button>
      <button className="btn sm" onClick={() => { actions.set({ hintsOn: false }); dismissHint(); }} title="إيقاف التلميحات التلقائية نهائياً">لا تُظهر التلميحات</button>
    </div>
  );
}

export function Spotlight() {
  const t = useTour(); const [box, setBox] = useState<DOMRect | null>(null); const [tick, setTick] = useState(0);
  const step = t ? TOURS[t.id].steps[t.step] : null;
  useEffect(() => {
    if (!t || !step) return; let alive = true; let tries = 0; let last: HTMLElement | null = null;
    const loop = () => {
      if (!alive) return;
      const el = document.querySelector(`[data-guide="${step.target}"]`) as HTMLElement | null;
      if (el) { const r = el.getBoundingClientRect(); if (r.width > 0) { if (last !== el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); last?.classList.remove('hl'); el.classList.add('hl'); last = el; } setBox(r); } }
      else { setBox(null); if (tries++ === 6) { /* لم يوجد العنصر: نعرض الشرح بلا إطار */ } }
      setTimeout(loop, 250);
    };
    const t0 = setTimeout(loop, 120);
    return () => { alive = false; clearTimeout(t0); last?.classList.remove('hl'); document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl')); };
  }, [t?.id, t?.step, tick]);
  useEffect(() => { const h = () => setTick((x) => x + 1); window.addEventListener('resize', h); return () => window.removeEventListener('resize', h); }, []);
  if (!t || !step) return null;
  const tour = TOURS[t.id]; const vh = window.innerHeight, vw = window.innerWidth;
  const below = box ? box.bottom + 150 < vh : true;
  const cardTop = box ? (below ? box.bottom + 18 : Math.max(8, box.top - 170)) : vh / 2 - 80;
  const cardLeft = box ? Math.min(Math.max(8, box.left + box.width / 2 - 170), vw - 350) : Math.max(8, vw / 2 - 170);
  return (
    <>
      {box && <div className="guide-frame" style={{ top: box.top - 5, left: box.left - 5, width: box.width + 10, height: box.height + 10 }} />}
      {box && <div className="guide-arrow" style={{ top: below ? box.bottom + 2 : box.top - 36, left: box.left + box.width / 2 - 10 }}>{below ? '⬆' : '⬇'}</div>}
      <div className="guide-card" style={{ top: cardTop, left: cardLeft }} role="dialog" aria-label={tour.title}>
        <div className="muted text-xs">{tour.title} — الخطوة {t.step + 1} من {tour.steps.length}</div>
        <div style={{ margin: '6px 0 10px' }}>{step.text}</div>
        <div style={{ display: 'flex', gap: 6 }}>
          {t.step > 0 && <button className="btn sm" onClick={() => tourNav(-1)}>السابق</button>}
          <button className="btn sm primary" onClick={() => tourNav(1)}>{t.step === tour.steps.length - 1 ? 'إنهاء' : 'التالي'}</button>
          <span style={{ flex: 1 }} /><button className="btn sm" onClick={endTour}>إيقاف</button>
        </div>
      </div>
    </>
  );
}
void getNav;
