import { explain } from '../src/engine/explain';
import { evaluate, defaultEngine } from '../src/engine/calc';
for (const s of explain('2+3\\times\\left(4-1\\right)^{2}-\\sqrt{16}')) console.log('-', s.title, '|', s.tex);
for (const s of explain('\\int x\\cos(x)dx')) console.log('-', s.title, '|', s.tex);
const rad = { ...defaultEngine, angle: 'rad' as const };
for (const t of ['\\int_{0}^{\\pi}\\sin(x)dx','\\sin(\\pi)','\\lim_{x\\to0}\\frac{\\sin(x)}{x}','\\lim_{x\\to0}\\frac{1-\\cos(x)}{x^2}','\\lim_{x\\to\\infty}\\left(1+\\frac{1}{x}\\right)^{x}','\\sin(x)=0.5','\\cos(x)=0','\\int_{0}^{1}\\frac{1}{\\sqrt{x}}dx','\\int_{-\\infty}^{\\infty}e^{-x^2}dx','\\sqrt{2}','\\frac{d}{dx}\\left(\\frac{x^2+1}{x-1}\\right)','\\ln(-1)'])
 { const r = evaluate(t, rad, {}); console.log(t.padEnd(46), r.ok ? `${r.kind} | ${r.plain.replace(/\n/g,' ; ')} | ${r.method} | ${r.notes.join('/')}` : `ERR[${r.error!.code}] ${r.error!.msg}`); }
const hp = { ...defaultEngine, precision: 50 };
for (const t of ['\\sqrt{2}','\\pi','\\frac{1}{7}','e^{10}','\\sin(1)']) { const r = evaluate(t, { ...hp, angle: 'rad' }, {}); console.log(t, r.ok?r.plain:r.error!.msg, r.method); }
const cx = { ...defaultEngine, complexMode: true, angle: 'rad' as const };
for (const t of ['\\sqrt{-4}','\\left(1+2i\\right)\\left(3-i\\right)','e^{i\\pi}','\\ln(-1)']) { const r = evaluate(t, cx, {}); console.log(t, r.ok?r.plain+' | '+r.alt.map(a=>a.tex).join(';'):r.error!.msg); }
console.log(evaluate('A+B', defaultEngine, {A:{v:3, ex:{n:'3',d:'1',r:'1'}}, B:{v:0.5}}).plain);
console.log(evaluate('\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}^{-1}', defaultEngine, {}).plain, evaluate('\\operatorname{rank}(\\begin{pmatrix}1&2\\\\2&4\\end{pmatrix})', defaultEngine, {}).plain);
