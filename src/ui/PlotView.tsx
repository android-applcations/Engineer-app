import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { raw } from '../engine/mathenv';
import { useStore } from '../store';

export const PALETTE = ['#4f7cff', '#e8505b', '#14a37f', '#f59f00', '#9b59b6', '#e67e22', '#1abc9c', '#2c3e50', '#d6336c', '#7f8c8d'];
export interface PlotItem {
  type: 'fn' | 'polar' | 'param' | 'implicit' | 'ineq' | 'points' | 'bars' | 'field' | 'contour' | 'vectors' | 'box';
  expr?: string; x?: string; y?: string; fx?: string; fy?: string; tmin?: number; tmax?: number;
  pts?: [number, number][]; color?: string; width?: number; label?: string; hidden?: boolean; dashed?: boolean; line?: boolean; rel?: string;
  vecs?: { x: number; y: number; dx: number; dy: number }[]; bars?: { x0: number; x1: number; h: number }[]; box?: { min: number; q1: number; med: number; q3: number; max: number; out: number[]; y: number };
  texts?: { x: number; y: number; s: string }[];
}
export interface PlotMark { x: number; y: number; label?: string; color?: string }
export interface PlotSpec {
  items: PlotItem[]; view?: { xmin: number; xmax: number; ymin: number; ymax: number }; height?: number; params?: Record<string, number>;
  grid?: boolean; axes?: boolean; equal?: boolean; marks?: PlotMark[]; tangent?: { item: number; x: number } | null; vlines?: number[]; hlines?: number[]; xlabel?: string; ylabel?: string; polarGrid?: boolean;
}

export function prep(expr: string): string {
  return expr.replace(/\bln\s*\(/g, 'log(').replace(/\bsgn\s*\(/g, 'sign(').replace(/(\d)\s*\^\s*\{([^}]*)\}/g, '$1^($2)').replace(/÷/g, '/').replace(/×/g, '*').replace(/^\s*(y|f\s*\(\s*x\s*\)|r|z)\s*=(?!=)/, '');
}
export function makeFn(expr: string, args: string[], params: Record<string, number> = {}): ((...a: number[]) => number) | null {
  try {
    const code = raw.compile(prep(expr)); const sc: any = { ...params };
    return (...a: number[]) => {
      for (let i = 0; i < args.length; i++) sc[args[i]] = a[i];
      try { const r = code.evaluate(sc); if (typeof r === 'number') return r; if (typeof r === 'boolean') return r ? 1 : 0; if (r && typeof r.re === 'number' && Math.abs(r.im) < 1e-12) return r.re; return NaN; } catch { return NaN; }
    };
  } catch { return null; }
}
export function usesVar(expr: string, v: string) { try { let f = false; raw.parse(prep(expr)).traverse((n: any, _p: string, par: any) => { if (n.isSymbolNode && n.name === v && !(par?.isFunctionNode && par.fn === n)) f = true; }); return f; } catch { return false; } }

function niceStep(range: number, target: number) { const raw0 = range / target; const p = Math.pow(10, Math.floor(Math.log10(raw0))); const m = raw0 / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }
const fmt = (v: number) => { if (Math.abs(v) < 1e-12) return '0'; const a = Math.abs(v); if (a >= 1e5 || a < 1e-3) return v.toExponential(1).replace('e+', 'e'); return String(+v.toPrecision(6)); };

export function autoView(spec: PlotSpec): { xmin: number; xmax: number; ymin: number; ymax: number } {
  if (spec.view) return spec.view;
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity; let fnOnly = true;
  const upd = (x: number, y: number) => { if (isFinite(x) && isFinite(y)) { xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); } };
  for (const it of spec.items) {
    if (it.hidden) continue;
    if (it.pts) { fnOnly = false; it.pts.forEach(([x, y]) => upd(x, y)); }
    if (it.vecs) { fnOnly = false; it.vecs.forEach((v) => { upd(v.x, v.y); upd(v.x + v.dx, v.y + v.dy); }); }
    if (it.bars) { fnOnly = false; it.bars.forEach((b) => { upd(b.x0, 0); upd(b.x1, b.h); }); }
    if (it.box) { fnOnly = false; upd(it.box.min, it.box.y - 1); upd(it.box.max, it.box.y + 1); }
    if (it.type === 'polar' || it.type === 'param') {
      fnOnly = false; const t0 = it.tmin ?? 0, t1 = it.tmax ?? 2 * Math.PI;
      if (it.type === 'polar') { const f = makeFn(it.expr || '0', ['t', 'theta'], spec.params); if (f) for (let i = 0; i <= 300; i++) { const t = t0 + (t1 - t0) * i / 300; const r = f(t, t); upd(r * Math.cos(t), r * Math.sin(t)); } }
      else { const fx = makeFn(it.x || '0', ['t'], spec.params), fy = makeFn(it.y || '0', ['t'], spec.params); if (fx && fy) for (let i = 0; i <= 300; i++) { const t = t0 + (t1 - t0) * i / 300; upd(fx(t), fy(t)); } }
    }
  }
  if (!isFinite(xmin)) {
    // دوال فقط: نقدّر المدى الرأسي من عيّنات في [-10,10]
    xmin = -10; xmax = 10; const ys: number[] = [];
    for (const it of spec.items) if (it.type === 'fn' && it.expr && !it.hidden) { const f = makeFn(it.expr, ['x'], spec.params); if (f) for (let i = 0; i <= 400; i++) { const y = f(-10 + 20 * i / 400); if (isFinite(y)) ys.push(y); } }
    if (ys.length > 10) { ys.sort((a, b) => a - b); const lo = ys[Math.floor(ys.length * 0.04)], hi = ys[Math.floor(ys.length * 0.96)]; const pad = (hi - lo) * 0.25 || 1; ymin = Math.max(-1e4, lo - pad); ymax = Math.min(1e4, hi + pad); if (ymin > -1 && ymax > 1) ymin = Math.min(ymin, -1); if (ymax < 1 && ymin < -1) ymax = Math.max(ymax, 1); }
    else { ymin = -10; ymax = 10; }
    if (ymax - ymin < 4) { const c = (ymax + ymin) / 2; ymin = c - 2; ymax = c + 2; }
    void fnOnly;
    return { xmin, xmax, ymin, ymax };
  }
  const px = (xmax - xmin) * 0.12 || 1, py = (ymax - ymin) * 0.15 || 1;
  let v = { xmin: xmin - px, xmax: xmax + px, ymin: ymin - py, ymax: ymax + py };
  if (spec.equal) { const cx = (v.xmin + v.xmax) / 2, cy = (v.ymin + v.ymax) / 2; const h = Math.max(v.xmax - v.xmin, v.ymax - v.ymin) / 2; v = { xmin: cx - h, xmax: cx + h, ymin: cy - h, ymax: cy + h }; }
  return v;
}

export function PlotView({ spec, height = 320, lock = false, onView, resetKey, className }: { spec: PlotSpec; height?: number; lock?: boolean; onView?: (v: any) => void; resetKey?: any; className?: string }) {
  const cvs = useRef<HTMLCanvasElement>(null); const wrap = useRef<HTMLDivElement>(null);
  const theme = useStore((s) => s.settings.theme + s.settings.accent);
  const [view, setView] = useState(() => autoView(spec));
  const [info, setInfo] = useState<{ text: string; x: number; y: number } | null>(null);
  const viewRef = useRef(view); viewRef.current = view;
  const specRef = useRef(spec); specRef.current = spec;
  const [size, setSize] = useState({ w: 600, h: height });
  const hasCustomView = !!spec.view;
  const key = useMemo(() => JSON.stringify(spec.items.map((i) => [i.type, i.expr, i.x, i.y, i.fx, i.fy, i.pts?.length, i.bars?.length, i.vecs?.length, i.tmin, i.tmax])) + JSON.stringify(spec.view || null) + resetKey, [spec.items, spec.view, resetKey]);
  useEffect(() => { const v = autoView(spec); setView(v); onView?.(v); /* eslint-disable-next-line */ }, [key]);
  useEffect(() => { const el = wrap.current; if (!el) return; const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: height })); ro.observe(el); setSize({ w: el.clientWidth, h: height }); return () => ro.disconnect(); }, [height]);

  const toPx = useCallback((x: number, y: number, v = viewRef.current, w = size.w, h = size.h) => [((x - v.xmin) / (v.xmax - v.xmin)) * w, h - ((y - v.ymin) / (v.ymax - v.ymin)) * h], [size]);

  useEffect(() => {
    const c = cvs.current; if (!c) return; const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    c.width = Math.round(size.w * dpr); c.height = Math.round(size.h * dpr);
    const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const col = { bg: css.getPropertyValue('--card').trim() || '#fff', grid: css.getPropertyValue('--border').trim() || '#ddd', text: css.getPropertyValue('--muted').trim() || '#555', axis: css.getPropertyValue('--text').trim() || '#000', accent: css.getPropertyValue('--accent').trim() || PALETTE[0] };
    const { w, h } = size; const v = view; const S = specRef.current;
    g.fillStyle = col.bg; g.fillRect(0, 0, w, h);
    const X = (x: number) => ((x - v.xmin) / (v.xmax - v.xmin)) * w, Y = (y: number) => h - ((y - v.ymin) / (v.ymax - v.ymin)) * h;
    const sx = niceStep(v.xmax - v.xmin, Math.max(4, w / 90)), sy = niceStep(v.ymax - v.ymin, Math.max(3, h / 70));
    g.font = '11px system-ui, sans-serif';
    if (S.grid !== false) {
      g.lineWidth = 1; g.strokeStyle = col.grid; g.beginPath();
      for (let x = Math.ceil(v.xmin / sx) * sx; x <= v.xmax; x += sx) { const px = Math.round(X(x)) + 0.5; g.moveTo(px, 0); g.lineTo(px, h); }
      for (let y = Math.ceil(v.ymin / sy) * sy; y <= v.ymax; y += sy) { const py = Math.round(Y(y)) + 0.5; g.moveTo(0, py); g.lineTo(w, py); }
      g.stroke();
    }
    if (S.polarGrid) { g.strokeStyle = col.grid; const mr = Math.max(Math.abs(v.xmin), Math.abs(v.xmax), Math.abs(v.ymin), Math.abs(v.ymax)) * 1.5; for (let r = sx; r < mr; r += sx) { g.beginPath(); g.ellipse(X(0), Y(0), Math.abs(X(r) - X(0)), Math.abs(Y(r) - Y(0)), 0, 0, 7); g.stroke(); } }
    if (S.axes !== false) {
      g.strokeStyle = col.axis; g.fillStyle = col.text; g.lineWidth = 1.4; g.beginPath();
      const ax = Math.min(Math.max(X(0), 0), w), ay = Math.min(Math.max(Y(0), 0), h);
      g.moveTo(0, ay); g.lineTo(w, ay); g.moveTo(ax, 0); g.lineTo(ax, h); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'top';
      for (let x = Math.ceil(v.xmin / sx) * sx; x <= v.xmax; x += sx) { if (Math.abs(x) < sx / 2) continue; const px = X(x); g.fillText(fmt(+x.toFixed(10)), px, Math.min(Math.max(ay + 4, 2), h - 14)); }
      g.textAlign = ax > w - 40 ? 'right' : 'left'; g.textBaseline = 'middle';
      for (let y = Math.ceil(v.ymin / sy) * sy; y <= v.ymax; y += sy) { if (Math.abs(y) < sy / 2) continue; g.fillText(fmt(+y.toFixed(10)), ax > w - 40 ? ax - 5 : ax + 5, Y(y)); }
      if (S.xlabel) { g.textAlign = 'right'; g.fillText(S.xlabel, w - 6, Math.min(ay - 10, h - 20)); } if (S.ylabel) { g.textAlign = 'left'; g.fillText(S.ylabel, Math.max(ax + 8, 4), 10); }
    }
    g.lineJoin = 'round'; g.lineCap = 'round';
    (S.vlines || []).forEach((x) => { g.setLineDash([6, 5]); g.strokeStyle = '#e8505b'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), h); g.stroke(); });
    (S.hlines || []).forEach((y) => { g.setLineDash([6, 5]); g.strokeStyle = '#e8505b'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(w, Y(y)); g.stroke(); });
    g.setLineDash([]);
    const params = S.params;
    S.items.forEach((it, idx) => {
      if (it.hidden) return; const color = it.color || PALETTE[idx % PALETTE.length]; g.strokeStyle = color; g.fillStyle = color; g.lineWidth = it.width || 2.3; g.setLineDash(it.dashed ? [7, 5] : []);
      if (it.type === 'fn' && it.expr) {
        const f = makeFn(it.expr, ['x'], params); if (!f) return;
        const N = Math.ceil(w * 1.5); g.beginPath(); let pen = false; let py = NaN;
        for (let i = 0; i <= N; i++) {
          const x = v.xmin + ((v.xmax - v.xmin) * i) / N; const y = f(x);
          if (!isFinite(y)) { pen = false; py = NaN; continue; }
          const ppx = X(x), ppy = Y(y);
          if (pen && Math.abs(ppy - py) > h * 1.5 && Math.sign(y) !== Math.sign(f(x - (v.xmax - v.xmin) / N))) { pen = false; }
          if (!pen) { g.moveTo(ppx, Math.max(-1e5, Math.min(1e5, ppy))); pen = true; } else g.lineTo(ppx, Math.max(-1e5, Math.min(1e5, ppy)));
          py = ppy;
        }
        g.stroke();
      } else if (it.type === 'polar' && it.expr) {
        const f = makeFn(it.expr, ['t', 'theta'], params); if (!f) return; const t0 = it.tmin ?? 0, t1 = it.tmax ?? 2 * Math.PI; const N = 1500; g.beginPath(); let pen = false;
        for (let i = 0; i <= N; i++) { const t = t0 + ((t1 - t0) * i) / N; const r = f(t, t); if (!isFinite(r)) { pen = false; continue; } const px = X(r * Math.cos(t)), py = Y(r * Math.sin(t)); if (!pen) { g.moveTo(px, py); pen = true; } else g.lineTo(px, py); }
        g.stroke();
      } else if (it.type === 'param' && it.x && it.y) {
        const fx = makeFn(it.x, ['t'], params), fy = makeFn(it.y, ['t'], params); if (!fx || !fy) return; const t0 = it.tmin ?? 0, t1 = it.tmax ?? 2 * Math.PI; const N = 1500; g.beginPath(); let pen = false;
        for (let i = 0; i <= N; i++) { const t = t0 + ((t1 - t0) * i) / N; const xx = fx(t), yy = fy(t); if (!isFinite(xx) || !isFinite(yy)) { pen = false; continue; } if (!pen) { g.moveTo(X(xx), Y(yy)); pen = true; } else g.lineTo(X(xx), Y(yy)); }
        g.stroke();
      } else if ((it.type === 'implicit' || it.type === 'ineq' || it.type === 'contour') && it.expr) {
        let e = it.expr; let rel = it.rel; const m = /^(.*?)(<=|>=|=|<|>)(.*)$/.exec(e);
        if (m && it.type !== 'contour') { e = `(${m[1]})-(${m[3]})`; rel = rel || m[2]; }
        const f = makeFn(e, ['x', 'y'], params); if (!f) return;
        const useY = usesVar(e, 'y'); const cell = it.type === 'ineq' ? 5 : it.type === 'contour' ? 6 : 4; const nx = Math.ceil(w / cell), ny = Math.ceil(h / cell);
        const val = (i: number, j: number) => { const x = v.xmin + ((v.xmax - v.xmin) * i) / nx, y = v.ymax - ((v.ymax - v.ymin) * j) / ny; return useY ? f(x, y) : f(x, y) - (it.type === 'ineq' ? 0 : 0); };
        const grid: number[][] = []; for (let i = 0; i <= nx; i++) { grid[i] = []; for (let j = 0; j <= ny; j++) grid[i][j] = useY || it.type !== 'ineq' ? val(i, j) : f(v.xmin + ((v.xmax - v.xmin) * i) / nx, 0) - (v.ymax - ((v.ymax - v.ymin) * j) / ny); }
        if (it.type === 'ineq') {
          const r = rel || '>'; const gt = r.startsWith('>'); g.globalAlpha = 0.28;
          for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const z = useY ? grid[i][j] : -grid[i][j]; if (isFinite(z) && (gt ? z > 0 : z < 0)) g.fillRect(i * cell, j * cell, cell + 0.6, cell + 0.6); }
          g.globalAlpha = 1;
        }
        const segs = (level: number, colr: string) => {
          g.strokeStyle = colr; g.beginPath();
          for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
            const a = grid[i][j] - level, b = grid[i + 1][j] - level, c2 = grid[i + 1][j + 1] - level, d = grid[i][j + 1] - level; if (![a, b, c2, d].every(isFinite)) continue;
            const pts: number[][] = []; const lerp = (p: number, q: number) => p / (p - q);
            if (a * b < 0) pts.push([i + lerp(a, b), j]); if (b * c2 < 0) pts.push([i + 1, j + lerp(b, c2)]); if (d * c2 < 0) pts.push([i + lerp(d, c2), j + 1]); if (a * d < 0) pts.push([i, j + lerp(a, d)]);
            if (pts.length >= 2) { g.moveTo(pts[0][0] * cell, pts[0][1] * cell); g.lineTo(pts[1][0] * cell, pts[1][1] * cell); if (pts.length === 4) { g.moveTo(pts[2][0] * cell, pts[2][1] * cell); g.lineTo(pts[3][0] * cell, pts[3][1] * cell); } }
          }
          g.stroke();
        };
        if (it.type === 'contour') {
          let mn = Infinity, mx = -Infinity; for (let i = 0; i <= nx; i += 2) for (let j = 0; j <= ny; j += 2) { const z = grid[i][j]; if (isFinite(z)) { mn = Math.min(mn, z); mx = Math.max(mx, z); } }
          const L = 14; for (let k = 1; k < L; k++) { const lev = mn + ((mx - mn) * k) / L; const t = k / L; segs(lev, `hsl(${240 - 240 * t},75%,50%)`); }
        } else if (it.type === 'ineq') { segs(0, color); } else segs(0, color);
      } else if (it.type === 'points' && it.pts) {
        if (it.line) { g.beginPath(); it.pts.forEach(([x, y], i) => { if (i) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); }); g.stroke(); }
        if (!it.line || it.pts.length < 80) it.pts.forEach(([x, y]) => { g.beginPath(); g.arc(X(x), Y(y), it.line ? 3 : 4.5, 0, 7); g.fill(); });
        if (it.texts) { g.fillStyle = col.axis; g.textAlign = 'left'; g.textBaseline = 'bottom'; it.texts.forEach((t) => g.fillText(t.s, X(t.x) + 6, Y(t.y) - 4)); }
      } else if (it.type === 'bars' && it.bars) {
        g.globalAlpha = 0.6; it.bars.forEach((b) => { g.fillRect(X(b.x0), Y(b.h), X(b.x1) - X(b.x0) - 1, Y(0) - Y(b.h)); }); g.globalAlpha = 1; it.bars.forEach((b) => g.strokeRect(X(b.x0), Y(b.h), X(b.x1) - X(b.x0) - 1, Y(0) - Y(b.h)));
      } else if (it.type === 'vectors' && it.vecs) {
        it.vecs.forEach((vc) => { const x0 = X(vc.x), y0 = Y(vc.y), x1 = X(vc.x + vc.dx), y1 = Y(vc.y + vc.dy); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); const a = Math.atan2(y1 - y0, x1 - x0); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - 10 * Math.cos(a - 0.4), y1 - 10 * Math.sin(a - 0.4)); g.lineTo(x1 - 10 * Math.cos(a + 0.4), y1 - 10 * Math.sin(a + 0.4)); g.closePath(); g.fill(); });
        if (it.texts) { g.fillStyle = col.axis; it.texts.forEach((t) => g.fillText(t.s, X(t.x) + 6, Y(t.y) - 6)); }
      } else if (it.type === 'field' && it.fx && it.fy) {
        const ffx = makeFn(it.fx, ['x', 'y'], params), ffy = makeFn(it.fy, ['x', 'y'], params); if (!ffx || !ffy) return;
        const n = Math.max(8, Math.round(w / 38)), m2 = Math.max(6, Math.round(h / 38)); const L = Math.min(w / n, h / m2) * 0.8; let mx = 0; const arr: number[][] = [];
        for (let i = 0; i <= n; i++) for (let j = 0; j <= m2; j++) { const x = v.xmin + ((v.xmax - v.xmin) * i) / n, y = v.ymin + ((v.ymax - v.ymin) * j) / m2; const a = ffx(x, y), b = ffy(x, y); if (isFinite(a) && isFinite(b)) { const mag = Math.hypot(a, b); mx = Math.max(mx, mag); arr.push([x, y, a, b, mag]); } }
        arr.forEach(([x, y, a, b, mag]) => { if (mag === 0) return; const px = X(x), py = Y(y); const ux = a / mag, uy = -b / mag; const t = Math.min(1, mag / (mx || 1)); g.strokeStyle = `hsl(${220 - 200 * t},80%,50%)`; g.fillStyle = g.strokeStyle; g.beginPath(); g.moveTo(px - ux * L / 2, py - uy * L / 2); g.lineTo(px + ux * L / 2, py + uy * L / 2); g.stroke(); const ang = Math.atan2(uy, ux); g.beginPath(); g.moveTo(px + ux * L / 2, py + uy * L / 2); g.lineTo(px + ux * L / 2 - 6 * Math.cos(ang - 0.45), py + uy * L / 2 - 6 * Math.sin(ang - 0.45)); g.lineTo(px + ux * L / 2 - 6 * Math.cos(ang + 0.45), py + uy * L / 2 - 6 * Math.sin(ang + 0.45)); g.closePath(); g.fill(); });
      } else if (it.type === 'box' && it.box) {
        const b = it.box; const y0 = Y(b.y), hh = 22; g.globalAlpha = 0.35; g.fillRect(X(b.q1), y0 - hh, X(b.q3) - X(b.q1), hh * 2); g.globalAlpha = 1; g.strokeRect(X(b.q1), y0 - hh, X(b.q3) - X(b.q1), hh * 2);
        g.beginPath(); g.moveTo(X(b.med), y0 - hh); g.lineTo(X(b.med), y0 + hh); g.moveTo(X(b.min), y0); g.lineTo(X(b.q1), y0); g.moveTo(X(b.q3), y0); g.lineTo(X(b.max), y0); g.moveTo(X(b.min), y0 - 8); g.lineTo(X(b.min), y0 + 8); g.moveTo(X(b.max), y0 - 8); g.lineTo(X(b.max), y0 + 8); g.stroke(); b.out.forEach((o) => { g.beginPath(); g.arc(X(o), y0, 3.5, 0, 7); g.stroke(); });
      }
      g.setLineDash([]);
    });
    // مماس
    if (S.tangent) {
      const it = S.items[S.tangent.item]; if (it?.type === 'fn' && it.expr) { const f = makeFn(it.expr, ['x'], params); if (f) { const x0 = S.tangent.x, y0 = f(x0); const hh = 1e-5 * Math.max(1, Math.abs(x0)); const m3 = (f(x0 + hh) - f(x0 - hh)) / (2 * hh); if (isFinite(m3) && isFinite(y0)) { g.strokeStyle = '#e8505b'; g.lineWidth = 1.8; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X(v.xmin), Y(y0 + m3 * (v.xmin - x0))); g.lineTo(X(v.xmax), Y(y0 + m3 * (v.xmax - x0))); g.stroke(); g.setLineDash([]); g.fillStyle = '#e8505b'; g.beginPath(); g.arc(X(x0), Y(y0), 5, 0, 7); g.fill(); g.fillStyle = col.axis; g.textAlign = 'left'; g.fillText(`ميل المماس = ${fmt(+m3.toPrecision(6))}`, 8, h - 10); } } }
    }
    (S.marks || []).forEach((mk) => { const px = X(mk.x), py = Y(mk.y); if (px < -10 || px > w + 10 || py < -10 || py > h + 10) return; g.fillStyle = mk.color || '#e8505b'; g.strokeStyle = col.bg; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 5.5, 0, 7); g.fill(); g.stroke(); if (mk.label) { g.fillStyle = col.axis; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.font = 'bold 11px system-ui'; g.fillText(mk.label, px + 7, py - 5); g.font = '11px system-ui'; } });
    // مفتاح الدوال
    let ly = 8; g.textAlign = 'left'; g.textBaseline = 'middle';
    S.items.forEach((it, idx) => { if (it.hidden || !it.label) return; g.fillStyle = it.color || PALETTE[idx % PALETTE.length]; g.fillRect(8, ly, 14, 4); g.fillStyle = col.axis; g.fillText(it.label, 28, ly + 2); ly += 15; });
    // نقطة التتبع
    if (info) { g.strokeStyle = col.axis; g.setLineDash([3, 3]); g.lineWidth = 1; g.beginPath(); g.moveTo(info.x, 0); g.lineTo(info.x, h); g.moveTo(0, info.y); g.lineTo(w, info.y); g.stroke(); g.setLineDash([]); g.fillStyle = col.accent; g.beginPath(); g.arc(info.x, info.y, 5, 0, 7); g.fill(); g.font = 'bold 12px system-ui'; const tw = g.measureText(info.text).width + 12; const bx = Math.min(Math.max(info.x + 10, 4), w - tw - 4), by = Math.max(info.y - 30, 4); g.fillStyle = col.axis; g.globalAlpha = 0.92; g.fillRect(bx, by, tw, 22); g.globalAlpha = 1; g.fillStyle = col.bg; g.textBaseline = 'middle'; g.fillText(info.text, bx + 6, by + 11); }
  }, [view, size, spec, info, theme]);

  // التفاعل
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ sx: number; sy: number; v: typeof view; moved: boolean; pinch?: { d: number; v: typeof view; cx: number; cy: number } } | null>(null);
  const setV = (v: typeof view) => { setView(v); onView?.(v); };
  const traceAt = (px: number, py: number) => {
    const v = viewRef.current; const x = v.xmin + ((v.xmax - v.xmin) * px) / size.w; let best: { y: number; d: number; label: string } | null = null;
    specRef.current.items.forEach((it) => { if (it.hidden || it.type !== 'fn' || !it.expr) return; const f = makeFn(it.expr, ['x'], specRef.current.params); if (!f) return; const y = f(x); if (!isFinite(y)) return; const d = Math.abs(toPx(x, y)[1] - py); if (!best || d < best.d) best = { y, d, label: it.label || '' }; });
    const pt = (() => { let b2: { x: number; y: number; d: number } | null = null; specRef.current.items.forEach((it) => it.pts?.forEach(([qx, qy]) => { const [a, b] = toPx(qx, qy); const d = Math.hypot(a - px, b - py); if (d < 24 && (!b2 || d < b2.d)) b2 = { x: qx, y: qy, d }; })); return b2; })();
    if (pt) { const [a, b] = toPx((pt as any).x, (pt as any).y); setInfo({ text: `(${fmt(+(pt as any).x.toPrecision(6))}, ${fmt(+(pt as any).y.toPrecision(6))})`, x: a, y: b }); return; }
    if (best && (best as any).d < 60) { const b = best as any; const [a, bb] = toPx(x, b.y); setInfo({ text: `(${fmt(+x.toPrecision(6))}, ${fmt(+b.y.toPrecision(6))})`, x: a, y: bb }); } else setInfo({ text: `(${fmt(+x.toPrecision(5))}, ${fmt(+(v.ymax - ((v.ymax - v.ymin) * py) / size.h).toPrecision(5))})`, x: px, y: py });
  };
  const rect = () => cvs.current!.getBoundingClientRect();
  const onDown = (e: React.PointerEvent) => {
    if (lock && e.pointerType === 'touch' && false) return;
    (e.target as Element).setPointerCapture?.(e.pointerId); const r = rect(); ptrs.current.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()]; drag.current = { sx: 0, sy: 0, v: viewRef.current, moved: true, pinch: { d: Math.hypot(a.x - b.x, a.y - b.y), v: viewRef.current, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 } }; }
    else drag.current = { sx: e.clientX - r.left, sy: e.clientY - r.top, v: viewRef.current, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const r = rect(); const px = e.clientX - r.left, py = e.clientY - r.top;
    if (!ptrs.current.has(e.pointerId)) { if (e.pointerType === 'mouse') traceAt(px, py); return; }
    ptrs.current.set(e.pointerId, { x: px, y: py });
    const d = drag.current; if (!d) return;
    if (d.pinch && ptrs.current.size >= 2) {
      const [a, b] = [...ptrs.current.values()]; const nd = Math.hypot(a.x - b.x, a.y - b.y); const f = d.pinch.d / Math.max(nd, 1); const v0 = d.pinch.v;
      const cx = v0.xmin + ((v0.xmax - v0.xmin) * d.pinch.cx) / size.w, cy = v0.ymax - ((v0.ymax - v0.ymin) * d.pinch.cy) / size.h;
      setV({ xmin: cx - (cx - v0.xmin) * f, xmax: cx + (v0.xmax - cx) * f, ymin: cy - (cy - v0.ymin) * f, ymax: cy + (v0.ymax - cy) * f }); setInfo(null); return;
    }
    const dx = px - d.sx, dy = py - d.sy; if (!d.moved && Math.hypot(dx, dy) < 5) return; d.moved = true; setInfo(null);
    const v0 = d.v; const kx = (v0.xmax - v0.xmin) / size.w, ky = (v0.ymax - v0.ymin) / size.h;
    setV({ xmin: v0.xmin - dx * kx, xmax: v0.xmax - dx * kx, ymin: v0.ymin + dy * ky, ymax: v0.ymax + dy * ky });
  };
  const onUp = (e: React.PointerEvent) => { const r = rect(); const d = drag.current; ptrs.current.delete(e.pointerId); if (d && !d.moved && ptrs.current.size === 0) traceAt(e.clientX - r.left, e.clientY - r.top); if (ptrs.current.size === 0) drag.current = null; else if (ptrs.current.size === 1) { const p = [...ptrs.current.values()][0]; drag.current = { sx: p.x, sy: p.y, v: viewRef.current, moved: true }; } };
  const zoom = (f: number, cx = size.w / 2, cy = size.h / 2) => { const v = viewRef.current; const x = v.xmin + ((v.xmax - v.xmin) * cx) / size.w, y = v.ymax - ((v.ymax - v.ymin) * cy) / size.h; setV({ xmin: x - (x - v.xmin) * f, xmax: x + (v.xmax - x) * f, ymin: y - (y - v.ymin) * f, ymax: y + (v.ymax - y) * f }); setInfo(null); };
  useEffect(() => { const c = cvs.current; if (!c) return; const h = (e: WheelEvent) => { if (lock || e.ctrlKey || e.metaKey) { e.preventDefault(); const r = c.getBoundingClientRect(); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); } }; c.addEventListener('wheel', h, { passive: false }); return () => c.removeEventListener('wheel', h); /* eslint-disable-next-line */ }, [lock, size]);
  return (
    <div ref={wrap} className={'plot-wrap ' + (className || '')} style={{ height }}>
      <canvas ref={cvs} style={{ width: '100%', height, touchAction: lock ? 'none' : 'pan-y', cursor: 'crosshair' }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !ptrs.current.size) setInfo(null); }} onDoubleClick={() => { setV(autoView(specRef.current)); }} role="img" aria-label="رسم بياني تفاعلي" />
      <div style={{ position: 'absolute', top: 6, insetInlineEnd: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <button className="btn sm" style={{ minHeight: 30, padding: '2px 10px' }} aria-label="تكبير" onClick={() => zoom(0.7)}>＋</button>
        <button className="btn sm" style={{ minHeight: 30, padding: '2px 10px' }} aria-label="تصغير" onClick={() => zoom(1.4)}>－</button>
        <button className="btn sm" style={{ minHeight: 30, padding: '2px 8px', fontSize: '.7rem' }} aria-label="إعادة ضبط العرض" onClick={() => setV(autoView(specRef.current))}>{hasCustomView ? 'ضبط' : 'ملاءمة'}</button>
      </div>
    </div>
  );
}
