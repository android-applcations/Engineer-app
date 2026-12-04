import { useEffect, useMemo, useRef, useState } from 'react';
import { makeFn } from './PlotView';
export interface Surf { kind: 'z' | 'param' | 'curve'; expr?: string; x?: string; y?: string; z?: string; umin?: number; umax?: number; vmin?: number; vmax?: number }
export function Plot3D({ s, params, height = 420, range = 4 }: { s: Surf; params?: Record<string, number>; height?: number; range?: number }) {
  const ref = useRef<HTMLCanvasElement>(null); const wrap = useRef<HTMLDivElement>(null);
  const [rot, setRot] = useState({ yaw: -0.8, pitch: 0.55, zoom: 1 }); const [w, setW] = useState(600);
  const drag = useRef<{ x: number; y: number } | null>(null); const pinch = useRef<Map<number, { x: number; y: number }>>(new Map()); const pd = useRef(0);
  useEffect(() => { const el = wrap.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect(); }, []);
  const mesh = useMemo(() => {
    const N = 44; const verts: number[][][] = []; const R = range;
    if (s.kind === 'z' && s.expr) { const f = makeFn(s.expr, ['x', 'y'], params); if (!f) return null; for (let i = 0; i <= N; i++) { verts[i] = []; for (let j = 0; j <= N; j++) { const x = -R + (2 * R * i) / N, y = -R + (2 * R * j) / N; verts[i][j] = [x, y, f(x, y)]; } } }
    else if (s.kind === 'param' && s.x && s.y && s.z) { const fx = makeFn(s.x, ['u', 'v'], params), fy = makeFn(s.y, ['u', 'v'], params), fz = makeFn(s.z, ['u', 'v'], params); if (!fx || !fy || !fz) return null; const u0 = s.umin ?? 0, u1 = s.umax ?? 2 * Math.PI, v0 = s.vmin ?? 0, v1 = s.vmax ?? Math.PI; for (let i = 0; i <= N; i++) { verts[i] = []; for (let j = 0; j <= N; j++) { const u = u0 + ((u1 - u0) * i) / N, v = v0 + ((v1 - v0) * j) / N; verts[i][j] = [fx(u, v), fy(u, v), fz(u, v)]; } } }
    else if (s.kind === 'curve' && s.x && s.y && s.z) { const fx = makeFn(s.x, ['t'], params), fy = makeFn(s.y, ['t'], params), fz = makeFn(s.z, ['t'], params); if (!fx || !fy || !fz) return null; const t0 = s.umin ?? 0, t1 = s.umax ?? 6 * Math.PI; verts[0] = []; for (let i = 0; i <= 600; i++) { const t = t0 + ((t1 - t0) * i) / 600; verts[0][i] = [fx(t), fy(t), fz(t)]; } }
    else return null;
    return verts;
  }, [s, params, range]);
  useEffect(() => {
    const c = ref.current; if (!c || !mesh) return; const dpr = Math.min(devicePixelRatio || 1, 2); c.width = w * dpr; c.height = height * dpr; const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement); g.fillStyle = css.getPropertyValue('--card').trim() || '#fff'; g.fillRect(0, 0, w, height);
    const pts = mesh.flat().filter((p) => p.every(Number.isFinite)); if (!pts.length) return;
    const mn = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k]))), mx = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])));
    const cen = mn.map((v, k) => (v + mx[k]) / 2); const sc = Math.max(...mx.map((v, k) => v - mn[k])) || 1;
    const cy = Math.cos(rot.yaw), sy = Math.sin(rot.yaw), cp = Math.cos(rot.pitch), sp = Math.sin(rot.pitch); const S = (Math.min(w, height) * 0.62 * rot.zoom) / sc;
    const proj = (p: number[]) => { const x = p[0] - cen[0], y = p[1] - cen[1], z = p[2] - cen[2]; const x1 = x * cy - y * sy, y1 = x * sy + y * cy; const y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp; return [w / 2 + x1 * S, height / 2 - z2 * S, y2] as number[]; };
    const col = css.getPropertyValue('--muted').trim() || '#666'; g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1; g.font = '12px system-ui';
    const corner = (a: number[], b: number[]) => { const A = proj(a), B = proj(b); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); };
    const o = [mn[0], mn[1], mn[2]]; corner(o, [mx[0], mn[1], mn[2]]); corner(o, [mn[0], mx[1], mn[2]]); corner(o, [mn[0], mn[1], mx[2]]);
    [['x', [mx[0], mn[1], mn[2]]], ['y', [mn[0], mx[1], mn[2]]], ['z', [mn[0], mn[1], mx[2]]]].forEach(([l, p]: any) => { const P = proj(p); g.fillText(l, P[0] + 4, P[1] - 4); });
    if (s.kind === 'curve') { g.strokeStyle = css.getPropertyValue('--accent').trim(); g.lineWidth = 2.4; g.beginPath(); let pen = false; mesh[0].forEach((p) => { if (!p.every(Number.isFinite)) { pen = false; return; } const P = proj(p); if (!pen) { g.moveTo(P[0], P[1]); pen = true; } else g.lineTo(P[0], P[1]); }); g.stroke(); return; }
    const quads: { d: number; p: number[][]; z: number }[] = [];
    for (let i = 0; i < mesh.length - 1; i++) for (let j = 0; j < mesh[i].length - 1; j++) { const q = [mesh[i][j], mesh[i + 1][j], mesh[i + 1][j + 1], mesh[i][j + 1]]; if (!q.every((p) => p.every(Number.isFinite))) continue; const P = q.map(proj); quads.push({ d: (P[0][2] + P[1][2] + P[2][2] + P[3][2]) / 4, p: P, z: (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4 }); }
    quads.sort((a, b) => b.d - a.d);
    quads.forEach((q) => { const t = (q.z - mn[2]) / (mx[2] - mn[2] || 1); g.fillStyle = `hsl(${230 - 220 * t},75%,${46 + 12 * t}%)`; g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 0.5; g.beginPath(); q.p.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); g.stroke(); });
  }, [mesh, rot, w, height, s.kind]);
  return (
    <div ref={wrap} className="plot-wrap" style={{ height }}>
      <canvas ref={ref} style={{ width: '100%', height, touchAction: 'none', cursor: 'grab' }} aria-label="رسم ثلاثي الأبعاد: اسحب للتدوير وكبّر بالقرصة أو العجلة" role="img"
        onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag.current = { x: e.clientX, y: e.clientY }; if (pinch.current.size === 2) { const [a, b] = [...pinch.current.values()]; pd.current = Math.hypot(a.x - b.x, a.y - b.y); } }}
        onPointerMove={(e) => { if (!pinch.current.has(e.pointerId)) return; pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch.current.size === 2) { const [a, b] = [...pinch.current.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); setRot((r) => ({ ...r, zoom: Math.max(0.3, Math.min(5, r.zoom * (d / (pd.current || d)))) })); pd.current = d; return; } const d = drag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; drag.current = { x: e.clientX, y: e.clientY }; setRot((r) => ({ ...r, yaw: r.yaw + dx * 0.01, pitch: Math.max(-1.5, Math.min(1.5, r.pitch + dy * 0.01)) })); }}
        onPointerUp={(e) => { pinch.current.delete(e.pointerId); drag.current = null; }} onPointerCancel={(e) => { pinch.current.delete(e.pointerId); drag.current = null; }}
        onWheel={(e) => setRot((r) => ({ ...r, zoom: Math.max(0.3, Math.min(5, r.zoom * (e.deltaY > 0 ? 0.92 : 1.08))) }))} />
      <button className="btn sm" style={{ position: 'absolute', top: 6, insetInlineEnd: 6 }} onClick={() => setRot({ yaw: -0.8, pitch: 0.55, zoom: 1 })}>إعادة</button>
    </div>
  );
}
