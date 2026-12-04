import { evaluate, defaultEngine } from '../src/engine/calc';
const st = { ...defaultEngine };
const tests: [string, any?][] = [
 ['2+3\\times4'], ['\\frac{1}{3}+\\frac{1}{6}'], ['\\sqrt{8}'], ['\\sqrt{2}\\times\\sqrt{2}'], ['\\sin(30)'], ['\\cos\\left(60\\right)'], ['\\sin(45)'],
 ['100!'], ['2^{100}'], ['0.1+0.2'], ['\\frac{1}{0}'], ['\\sqrt{-4}'], ['\\ln(0)'], ['\\tan(90)'], ['\\frac{22}{7}'], ['\\pi'], ['e^{2}'],
 ['\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}\\times\\begin{pmatrix}1&0\\\\0&1\\end{pmatrix}'],
 ['\\det\\left(\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}\\right)'], ['\\sum_{n=1}^{10}n^2'], ['\\sum_{n=1}^{\\infty}\\frac{1}{n^2}'],
 ['\\int_{0}^{1}x^2dx'], ['\\int_{0}^{\\pi}\\sin(x)dx'], ['\\int x^2\\,dx'], ['\\int x\\cos(x)dx'], ['\\int \\frac{1}{x^2-1}dx'], ['\\int 2x\\cos(x^2)dx'], ['\\int \\sin(x)^2 dx'],
 ['\\frac{d}{dx}\\left(x^3\\sin(x)\\right)'], ['\\lim_{x\\to0}\\frac{\\sin(x)}{x}'], ['\\lim_{x\\to\\infty}\\frac{1}{x}'],
 ['2x+3=7'], ['x^2-5x+6=0'], ['x^2+x+1=0'], ['x^2=2'], ['\\sin(x)=0.5'], ['2^x=8'], ['x^3-6x^2+11x-6=0'], ['\\ln(x)=2'], ['x^2-4>0'], ['\\frac{x+1}{x-2}=3'],
 ['x+x+2x'], ['A=5'], ['\\gcd(12,18)'], ['\\binom{5}{2}'], ['5!'], ['50\\%'], ['200+10\\%'], ['3\\pi'], ['\\sqrt[3]{-8}'], ['(-8)^{1/3}'], ['\\log(1000)'], ['\\log_{2}(8)'], ['i^2'], ['\\left|-5\\right|'],
 ['\\sin^{-1}(0.5)'], ['2('], ['2+'], ['\\frac{}{2}'], ['\\sqrt{2}\\times'],['(1,2,3)\\cdot(4,5,6)'], ['\\{1,2,3\\}\\cup\\{3,4\\}'], ['\\nabla\\left(x^2y\\right)'],
 ['1.5\\times10^{3}'], ['\\sin(x)'], ['f(x)=x^2'], ['\\operatorname{erf}(1)'], ['\\Gamma(5)'], ['\\operatorname{gamma}(0.5)'], ['\\operatorname{besselJ}(0,1)'],
];
for (const [t] of tests) { const r = evaluate(t, st, {}); console.log(t.padEnd(52), r.ok ? `${r.kind} | ${r.plain.replace(/\n/g,' ; ')} | tex=${r.tex.slice(0,60)} ${r.alt.length? '| alt='+r.alt.map(a=>a.tex).join(' ; ').slice(0,60):''}${r.notes.length? ' | notes: '+r.notes.join(' / ').slice(0,80):''}` : `ERR[${r.error!.code}] ${r.error!.msg}`); }
