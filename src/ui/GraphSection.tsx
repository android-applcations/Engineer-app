import { useEffect, useMemo, useState } from 'react';
import { PlotView, PALETTE, makeFn, usesVar, type PlotItem, type PlotSpec, type PlotMark } from './PlotView';
import { Plot3D, type Surf } from './Plot3D';
import { Icon } from './Icon';
import { setNav, useNav } from './nav';
import { scanRoots, derive } from '../engine/symbolic';
import { raw } from '../engine/mathenv';
import { toast } from '../store';
import { guide } from '../guide/core';

interface GItem { id: number; kind: PlotItem['type']; a: string; b?: string; color: string; hidden?: boolean; tmin?: string; tmax?: string; rel?: string }
const KINDS: [string, string, string][] = [['fn', 'y = f(x)', 'sin(x)'], ['polar', 'قطبي r(θ)', '1+cos(t)'], ['param', 'بارامتري x(t),y(t)', 'cos(3t)'], ['implicit', 'ضمنية F(x,y)=0', 'x^2+y^2=4'], ['ineq', 'متباينة', 'y>x^2-2'], ['field', 'حقل متجهي', '-y'], ['contour', 'كنتور z=f(x,y)', 'x^2-y^2'], ['points', 'نقاط/بيانات', '0,0; 1,2; 2,3; 3,5']];
const nice = (x: number) => String(+x.toPrecision(7));
let uid = 10;

export function GraphSection() {
  const pending = useNav((n) => n.graphPending);
  const [items, setItems] = useState<GItem[]>([{ id: 1, kind: 'fn', a: 'sin(x)', color: PALETTE[0] }, { id: 2, kind: 'fn', a: 'x^2/4-1', color: PALETTE[1] }]);
  const [kind, setKind] = useState('fn'); const [a, setA] = useState(''); const [b, setB] = useState('');
  const [p, setP] = useState({ a: 1, b: 1, c: 1, d: 1 }); const [rng, setRng] = useState({ a: [-5, 5], b: [-5, 5], c: [-5, 5], d: [-5, 5] } as Record<string, number[]>);
  const [grid, setGrid] = useState(true); const [axes, setAxes] = useState(true);
  const [tg, setTg] = useState(''); const [tgItem, setTgItem] = useState(0);
  const [marks, setMarks] = useState<PlotMark[]>([]); const [vl, setVl] = useState<number[]>([]); const [hl, setHl] = useState<number[]>([]);
  const [view, setView] = useState<any>(null); const [mode, setMode] = useState<'2d' | '3d'>('2d');
  const [tbl, setTbl] = useState({ s: '-3', e: '3', st: '1' }); const [tblOn, setTblOn] = useState(false);
  const [surf, setSurf] = useState<{ kind: Surf['kind']; expr: string; x: string; y: string; z: string }>({ kind: 'z', expr: 'sin(sqrt(x^2+y^2))', x: '(2+cos(v))*cos(u)', y: '(2+cos(v))*sin(u)', z: 'sin(v)' });
  const [range3, setRange3] = useState('5');
  useEffect(() => { if (pending) { setItems((it) => [...it, ...pending.map((q) => ({ id: ++uid, kind: (q.kind as any) || 'fn', a: q.expr, color: PALETTE[(it.length + 1) % PALETTE.length] }))]); setNav({ graphPending: null }); } }, [pending]);
  const add = () => { const e = (a || KINDS.find((k) => k[0] === kind)![2]).trim(); if (!e) return; setItems((it) => [...it, { id: ++uid, kind: kind as any, a: e, b: b || undefined, color: PALETTE[it.length % PALETTE.length] }]); setA(''); setB(''); guide.tour; };
  const spec: PlotSpec = useMemo(() => {
    const out: PlotItem[] = items.map((it, i) => {
      const base: PlotItem = { type: it.kind, color: it.color, hidden: it.hidden, label: it.kind === 'points' ? undefined : it.a.length > 22 ? it.a.slice(0, 22) + '…' : it.a };
      if (it.kind === 'fn' || it.kind === 'polar') base.expr = it.a; else if (it.kind === 'param') { base.x = it.a; base.y = it.b || 'sin(t)'; } else if (it.kind === 'implicit' || it.kind === 'contour') base.expr = it.a; else if (it.kind === 'ineq') { base.expr = it.a; } else if (it.kind === 'field') { base.fx = it.a; base.fy = it.b || 'x'; base.label = `⟨${it.a}, ${it.b || 'x'}⟩`; } else if (it.kind === 'points') { base.pts = it.a.split(/;|\n/).map((s) => s.split(/[,\s]+/).filter(Boolean).map(Number) as [number, number]).filter((q) => q.length === 2 && q.every(Number.isFinite)); base.line = true; }
      void i; return base;
    });
    return { items: out, params: p, grid, axes, marks, vlines: vl, hlines: hl, tangent: tg !== '' && Number.isFinite(Number(tg)) ? { item: tgItem, x: Number(tg) } : null, equal: items.some((i) => i.kind === 'implicit' || i.kind === 'field') && items.length === 1 };
  }, [items, p, grid, axes, marks, vl, hl, tg, tgItem]);
  const fnItems = items.map((it, i) => ({ it, i })).filter((x) => x.it.kind === 'fn');
  const analyze = (what: string) => {
    const idx = Number.isFinite(tgItem) && items[tgItem]?.kind === 'fn' ? tgItem : fnItems[0]?.i; if (idx === undefined) { toast('أضف دالة y=f(x) أولاً'); return; }
    const it = items[idx]; const f = makeFn(it.a, ['x'], p)!; const v = view || { xmin: -10, xmax: 10 }; const lo = v.xmin, hi = v.xmax; const sc = { ...p };
    const node = raw.parse(it.a.replace(/\bln\(/g, 'log(')); const comp = (n: any) => { const c = n.compile(); return (x: number) => { try { const r = c.evaluate({ ...sc, x }); return typeof r === 'number' ? r : NaN; } catch { return NaN; } }; };
    const m: PlotMark[] = []; const vls: number[] = []; const hls: number[] = [];
    try {
      if (what === 'roots') scanRoots(node, 'x', lo, hi, 4000).forEach((x) => m.push({ x, y: 0, label: nice(x), color: '#4f7cff' }));
      if (what === 'ext' || what === 'infl') {
        const d1 = derive(it.a.replace(/\bln\(/g, 'log('), ['x']); const n1 = raw.parse(d1.str); const d1f = comp(n1);
        if (what === 'ext') scanRoots(n1, 'x', lo, hi, 4000).forEach((x) => { const h = 1e-4; const a1 = f(x - h), b1 = f(x + h), c = f(x); if (c < a1 && c < b1) m.push({ x, y: c, label: `min (${nice(x)}, ${nice(c)})`, color: '#14a37f' }); else if (c > a1 && c > b1) m.push({ x, y: c, label: `max (${nice(x)}, ${nice(c)})`, color: '#e8505b' }); });
        else { const d2 = derive(d1.str, ['x']); const n2 = raw.parse(d2.str); const d2f = comp(n2); void d1f; scanRoots(n2, 'x', lo, hi, 4000).filter((x) => d2f(x - 0.01) * d2f(x + 0.01) < 0).forEach((x) => m.push({ x, y: f(x), label: `انعطاف (${nice(x)}, ${nice(f(x))})`, color: '#f59f00' })); }
      }
      if (what === 'asym') { for (let i = 0; i <= 2000; i++) { const x = lo + ((hi - lo) * i) / 2000, y = f(x), y2 = f(x + (hi - lo) / 2000); if (Number.isFinite(y) && Number.isFinite(y2) && Math.abs(y) > 1e4 && Math.abs(y2) > 1e4 && y * y2 < 0) { vls.push(+(x + (hi - lo) / 4000).toPrecision(6)); } } [f(1e7), f(-1e7)].forEach((y) => { if (Number.isFinite(y) && Math.abs(y) < 1e6 && !hls.includes(+y.toFixed(6))) hls.push(+y.toFixed(6)); }); }
      if (what === 'inter') { const o = fnItems.find((x) => x.i !== idx); if (!o) { toast('أضف دالة ثانية للتقاطع'); return; } const g = makeFn(o.it.a, ['x'], p)!; const hh = raw.parse(`(${it.a.replace(/\bln\(/g, 'log(')})-(${o.it.a.replace(/\bln\(/g, 'log(')})`); scanRoots(hh, 'x', lo, hi, 4000).forEach((x) => m.push({ x, y: g(x), label: `(${nice(x)}, ${nice(g(x))})`, color: '#9b59b6' })); }
    } catch (e: any) { toast('تعذّر التحليل: ' + e.message); }
    setMarks(m); setVl(vls); setHl(hls); if (!m.length && !vls.length && !hls.length) toast('لا توجد نتائج ضمن النطاق المعروض');
  };
  const needA = (['a', 'b', 'c', 'd'] as const).filter((k) => items.some((it) => usesVar(it.a, k) || (it.b && usesVar(it.b, k))) || (mode === '3d' && [surf.expr, surf.x, surf.y, surf.z].some((e) => usesVar(e, k))));
  const tblRows = useMemo(() => { if (!tblOn) return []; const s = Number(tbl.s), e = Number(tbl.e), st = Number(tbl.st); if (![s, e, st].every(Number.isFinite) || st <= 0 || (e - s) / st > 2000) return []; const fs = fnItems.map((x) => makeFn(x.it.a, ['x'], p)!); const rows: (string | number)[][] = []; for (let x = s; x <= e + 1e-12; x += st) rows.push([nice(+x.toFixed(10)), ...fs.map((f) => { const y = f(x); return Number.isFinite(y) ? nice(y) : 'غير معرّف'; })]); return rows; }, [tblOn, tbl, items, p]);
  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="tabs"><button className={'chip' + (mode === '2d' ? ' on' : '')} onClick={() => setMode('2d')}>ثنائي الأبعاد</button><button className={'chip' + (mode === '3d' ? ' on' : '')} onClick={() => setMode('3d')}>ثلاثي الأبعاد</button></div>
      {mode === '2d' ? (
        <div className="grid gap-3 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px]" style={{ alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <PlotView spec={spec} height={Math.min(520, Math.max(320, Math.round(window.innerHeight * 0.5)))} lock onView={setView} />
            <div className="muted text-xs">اسحب للتحريك • قرصة/عجلة للتكبير • المس المنحنى لإظهار الإحداثيات • نقر مزدوج لإعادة الضبط. الدوال المثلثية بالراديان.</div>
            {tblOn && fnItems.length > 0 && <div className="card pad"><div className="h2">جدول القيم</div><div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>{(['s', 'e', 'st'] as const).map((k) => <input key={k} className="input ltr" placeholder={k === 's' ? 'من' : k === 'e' ? 'إلى' : 'الخطوة'} value={tbl[k]} onChange={(e) => setTbl({ ...tbl, [k]: e.target.value })} />)}</div><div style={{ maxHeight: 300, overflow: 'auto' }}><table className="tbl"><thead><tr><th>x</th>{fnItems.map((x) => <th key={x.it.id}>{x.it.a}</th>)}</tr></thead><tbody>{tblRows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div></div>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="card pad" data-guide="graph-input" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <select className="select" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="نوع الرسم">{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <input className="input ltr mono" value={a} placeholder={kind === 'field' ? 'P(x,y) مثل -y' : kind === 'param' ? 'x(t) مثل cos(3t)' : KINDS.find((k) => k[0] === kind)![2]} onChange={(e) => setA(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} spellCheck={false} />
              {(kind === 'param' || kind === 'field') && <input className="input ltr mono" value={b} placeholder={kind === 'field' ? 'Q(x,y) مثل x' : 'y(t) مثل sin(2t)'} onChange={(e) => setB(e.target.value)} />}
              <button className="btn primary" onClick={add}><Icon name="plus" size={16} /> أضف</button>
              <div className="muted text-xs">المعاملات a,b,c,d تظهر لها منزلقات تلقائياً عند استخدامها. مثال: a*sin(b*x+c)</div>
            </div>
            <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="h2">المنحنيات</div>
              {items.map((it, i) => (
                <div key={it.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input type="color" value={it.color} onChange={(e) => setItems((l) => l.map((x) => (x.id === it.id ? { ...x, color: e.target.value } : x)))} aria-label="لون المنحنى" style={{ width: 30, height: 30, border: 0, background: 'none', padding: 0 }} />
                  <input className="input ltr mono" style={{ minHeight: 34, padding: '4px 8px' }} value={it.a + (it.b ? ' ; ' + it.b : '')} onChange={(e) => { const [x, y] = e.target.value.split(';'); setItems((l) => l.map((q) => (q.id === it.id ? { ...q, a: x.trim(), b: y?.trim() } : q))); }} />
                  <button className="btn sm" title="إظهار/إخفاء" onClick={() => setItems((l) => l.map((x) => (x.id === it.id ? { ...x, hidden: !x.hidden } : x)))}><Icon name="eye" size={14} />{it.hidden ? '✕' : ''}</button>
                  <button className="btn sm danger" title="حذف" onClick={() => { setItems((l) => l.filter((x) => x.id !== it.id)); setMarks([]); if (tgItem >= i) setTgItem(0); }}><Icon name="trash" size={14} /></button>
                </div>
              ))}
              {!items.length && <div className="muted">لا توجد منحنيات.</div>}
            </div>
            {needA.length > 0 && <div className="card pad"><div className="h2">المنزلقات (المعاملات)</div>{needA.map((k) => <div key={k} style={{ marginBottom: 8 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><b dir="ltr">{k} = {nice(p[k])}</b><span style={{ display: 'flex', gap: 4 }}><input className="input ltr" style={{ width: 62, minHeight: 28, padding: '2px 6px' }} value={rng[k][0]} onChange={(e) => setRng({ ...rng, [k]: [Number(e.target.value) || 0, rng[k][1]] })} aria-label="الحد الأدنى" /><input className="input ltr" style={{ width: 62, minHeight: 28, padding: '2px 6px' }} value={rng[k][1]} onChange={(e) => setRng({ ...rng, [k]: [rng[k][0], Number(e.target.value) || 0] })} aria-label="الحد الأعلى" /></span></div><input className="range" type="range" min={rng[k][0]} max={rng[k][1]} step={(rng[k][1] - rng[k][0]) / 400} value={p[k]} onChange={(e) => setP({ ...p, [k]: Number(e.target.value) })} /></div>)}</div>}
            <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="h2">أدوات التحليل التفاعلي</div>
              {fnItems.length > 0 && <select className="select" value={tgItem} onChange={(e) => setTgItem(Number(e.target.value))} aria-label="الدالة المستهدفة">{fnItems.map((x) => <option key={x.it.id} value={x.i}>{x.it.a}</option>)}</select>}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{[['roots', 'الجذور'], ['ext', 'القيم العظمى/الصغرى'], ['infl', 'نقاط الانعطاف'], ['asym', 'خطوط التقارب'], ['inter', 'التقاطع مع دالة ثانية']].map(([k, l]) => <button key={k} className="btn sm" onClick={() => analyze(k)}>{l}</button>)}<button className="btn sm" onClick={() => { setMarks([]); setVl([]); setHl([]); }}>مسح العلامات</button></div>
              <div><label className="label">المماس عند x (اتركه فارغاً لإخفائه)</label><input className="input ltr" value={tg} onChange={(e) => setTg(e.target.value)} placeholder="مثال: 1.5" /></div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button className={'chip' + (grid ? ' on' : '')} onClick={() => setGrid(!grid)}>الشبكة</button><button className={'chip' + (axes ? ' on' : '')} onClick={() => setAxes(!axes)}>المحاور</button><button className={'chip' + (tblOn ? ' on' : '')} onClick={() => setTblOn(!tblOn)}>جدول قيم</button></div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]" style={{ alignItems: 'start' }}>
          <Plot3D s={{ kind: surf.kind, expr: surf.expr, x: surf.x, y: surf.y, z: surf.z, umin: surf.kind === 'param' ? 0 : undefined, umax: surf.kind === 'param' ? 2 * Math.PI : undefined, vmin: 0, vmax: 2 * Math.PI }} params={p} range={Number(range3) || 5} />
          <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <select className="select" value={surf.kind} onChange={(e) => setSurf({ ...surf, kind: e.target.value as any, ...(e.target.value === 'curve' ? { x: 'cos(t)', y: 'sin(t)', z: 't/5' } : e.target.value === 'param' ? { x: '(2+cos(v))*cos(u)', y: '(2+cos(v))*sin(u)', z: 'sin(v)' } : {}) })}><option value="z">سطح z = f(x,y)</option><option value="param">سطح بارامتري (u,v)</option><option value="curve">منحنى فراغي (t)</option></select>
            {surf.kind === 'z' ? <input className="input ltr mono" value={surf.expr} onChange={(e) => setSurf({ ...surf, expr: e.target.value })} placeholder="z = f(x,y)" /> : <>{['x', 'y', 'z'].map((k) => <input key={k} className="input ltr mono" value={(surf as any)[k]} onChange={(e) => setSurf({ ...surf, [k]: e.target.value })} placeholder={`${k}(${surf.kind === 'curve' ? 't' : 'u,v'})`} />)}</>}
            {surf.kind === 'z' && <div><label className="label">نصف مجال x,y</label><input className="input ltr" value={range3} onChange={(e) => setRange3(e.target.value)} /></div>}
            <div className="flex flex-wrap" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{[['sin(sqrt(x^2+y^2))', 'موجة'], ['x^2-y^2', 'سرج'], ['exp(-(x^2+y^2))', 'جرس'], ['sin(x)*cos(y)', 'صندوق بيض']].map(([e, l]) => <button key={e} className="chip" onClick={() => setSurf({ ...surf, kind: 'z', expr: e })}>{l}</button>)}</div>
            {needA.length > 0 && needA.map((k) => <div key={k}><b dir="ltr">{k} = {nice(p[k])}</b><input className="range" type="range" min={-5} max={5} step={0.05} value={p[k]} onChange={(e) => setP({ ...p, [k]: Number(e.target.value) })} /></div>)}
            <div className="muted text-xs">اسحب للتدوير • قرصة/عجلة للتكبير. استخدم a,b,c,d كمعاملات بمنزلقات.</div>
          </div>
        </div>
      )}
    </div>
  );
}
