// شرح الحل: يحوّل التعبير إلى خطوات اختزال متسلسلة وفق ترتيب العمليات
import { parseLatex, type Node, mapNode } from './latex';
import * as X from './exact';
import { evaluate, type EngineSettings, type Vars, defaultEngine } from './calc';
import type { Step } from './symbolic';

const GREEK_T = new Set(['alpha', 'beta', 'gamma', 'delta', 'theta', 'lambda', 'mu', 'sigma', 'omega', 'phi', 'varphi', 'rho', 'tau', 'epsilon', 'eta', 'hbar']);
const PREC: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };
export function toTex(n: Node, parent = 0): string {
  const wrap = (s: string, need: boolean) => (need ? `\\left(${s}\\right)` : s);
  switch (n.t) {
    case 'num': return n.v;
    case 'val': return n.tex ?? n.s;
    case 'sym': {
      if (n.n === 'pi') return '\\pi'; if (n.n === 'inf') return '\\infty';
      const [b, s] = n.n.split('_'); const base = GREEK_T.has(b) ? `\\${b}` : b;
      return s ? `${base}_{${s}}` : base;
    }
    case 'neg': return wrap('-' + toTex(n.a, 3), parent >= 3);
    case 'not': return `\\neg ${toTex(n.a, 5)}`;
    case 'fact': return `${toTex(n.a, 5)}!`;
    case 'pct': return `${toTex(n.a, 5)}\\%`;
    case 'abs': return `\\left|${toTex(n.a)}\\right|`;
    case 'norm': return `\\left\\|${toTex(n.a)}\\right\\|`;
    case 'tuple': case 'set': return `\\left(${n.items.map((i) => toTex(i)).join(',')}\\right)`;
    case 'mat': return `\\begin{pmatrix}${n.rows.map((r) => r.map((c) => toTex(c)).join('&')).join('\\\\')}\\end{pmatrix}`;
    case 'bin': {
      if (n.op === '/') return `\\frac{${toTex(n.a)}}{${toTex(n.b)}}`;
      if (n.op === '^') return `${toTex(n.a, 5)}^{${toTex(n.b)}}`.replace(/^(.*)$/, (m) => (n.a.t === 'bin' || n.a.t === 'neg' ? `\\left(${toTex(n.a)}\\right)^{${toTex(n.b)}}` : m));
      const p = PREC[n.op] ?? 0;
      const sym: any = { '+': '+', '-': '-', '*': n.imp ? '' : '\\times ', mod: '\\bmod ', and: '\\land ', or: '\\lor ' };
      const s = `${toTex(n.a, p)}${sym[n.op] ?? n.op}${toTex(n.b, p + (n.op === '-' || n.op === '/' ? 1 : 0))}`;
      return wrap(s, parent > p);
    }
    case 'call': {
      const a = n.args.map((x) => toTex(x));
      if (n.f === 'sqrt') return `\\sqrt{${a[0]}}`;
      if (n.f === 'nthRoot') return `\\sqrt[${a[1]}]{${a[0]}}`;
      if (n.f === 'deg') return `${toTex(n.args[0], 5)}^{\\circ}`;
      if (n.f === 'nCr') return `\\binom{${a[0]}}{${a[1]}}`;
      const nm: any = { asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan', ln: '\\ln', log10: '\\log', lg: '\\log', lb: '\\log_2', sin: '\\sin', cos: '\\cos', tan: '\\tan', cot: '\\cot', sec: '\\sec', csc: '\\csc', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh', exp: '\\exp' };
      if (n.f === 'logb') return `\\log_{${a[1]}}\\left(${a[0]}\\right)`;
      return `${nm[n.f] || `\\operatorname{${n.f.replace('user:', '')}}`}\\left(${a.join(',')}\\right)`;
    }
    case 'cmp': return `${toTex(n.a)}${n.op === '<=' ? '\\le ' : n.op === '>=' ? '\\ge ' : n.op === '!=' ? '\\ne ' : n.op}${toTex(n.b)}`;
    case 'sum': return `\\sum_{${n.v}=${toTex(n.lo)}}^{${toTex(n.hi)}}${toTex(n.body)}`;
    case 'int': return `\\int ${n.lo ? `_{${toTex(n.lo)}}^{${toTex(n.hi!)}}` : ''}${toTex(n.body)}\\,d${n.v}`;
    default: return '?';
  }
}

const isLeaf = (n: Node) => n.t === 'num' || n.t === 'val' || (n.t === 'sym' && ['pi', 'e', 'i'].includes(n.n));
const OPNAME: Record<string, string> = { '+': 'الجمع', '-': 'الطرح', '*': 'الضرب', '/': 'القسمة', '^': 'الرفع إلى أس', mod: 'باقي القسمة' };
const FNAME: Record<string, string> = { sqrt: 'الجذر التربيعي', sin: 'جيب الزاوية', cos: 'جيب التمام', tan: 'الظل', ln: 'اللوغاريتم الطبيعي', log10: 'اللوغاريتم العشري', exp: 'الدالة الأسية', abs: 'القيمة المطلقة', nCr: 'التوافيق', nPr: 'التباديل', gcd: 'القاسم المشترك الأكبر', lcm: 'المضاعف المشترك الأصغر', nthRoot: 'الجذر النوني', fact: 'المضروب', asin: 'معكوس الجيب', acos: 'معكوس جيب التمام', atan: 'معكوس الظل', cbrt: 'الجذر التكعيبي', logb: 'اللوغاريتم بأساس' };

function findReducible(n: Node): { path: number[]; node: Node } | null {
  const kids: Node[] = childrenOf(n);
  for (let i = 0; i < kids.length; i++) { const r = findReducible(kids[i]); if (r) return { path: [i, ...r.path], node: r.node }; }
  if (isLeaf(n)) return null;
  if (kids.every(isLeaf) && ['bin', 'neg', 'call', 'fact', 'pct', 'abs'].includes(n.t)) return { path: [], node: n };
  return null;
}
function childrenOf(n: Node): Node[] {
  switch (n.t) { case 'bin': return [n.a, n.b]; case 'neg': case 'fact': case 'pct': case 'abs': return [n.a]; case 'call': return n.args; default: return []; }
}
function replaceAt(n: Node, path: number[], by: Node): Node {
  if (!path.length) return by;
  const [i, ...rest] = path;
  switch (n.t) {
    case 'bin': return i === 0 ? { ...n, a: replaceAt(n.a, rest, by) } : { ...n, b: replaceAt(n.b, rest, by) };
    case 'neg': case 'fact': case 'pct': case 'abs': return { ...n, a: replaceAt(n.a, rest, by) } as Node;
    case 'call': return { ...n, args: n.args.map((a, k) => (k === i ? replaceAt(a, rest, by) : a)) };
    default: return n;
  }
}
export function explain(latex: string, st: EngineSettings = defaultEngine, vars: Vars = {}): Step[] {
  const steps: Step[] = [];
  let ast: Node;
  try { ast = parseLatex(latex); } catch { return [{ title: 'لا يمكن شرح تعبير غير مكتمل أو غير صحيح' }]; }
  if (ast.t === 'cmp' || ast.t === 'deriv' || ast.t === 'int' || ast.t === 'nabla') {
    const r = evaluate(latex, st, vars);
    if (r.steps?.length) return [{ title: 'التعبير المُدخل', tex: toTex(ast) }, ...r.steps];
    return [{ title: 'التعبير المُدخل', tex: toTex(ast) }, { title: 'الطريقة المستخدمة', note: r.method || 'حساب مباشر' }, { title: 'النتيجة', tex: r.tex }];
  }
  ast = mapNode(ast, (x) => (x.t === 'sym' && vars[x.n]?.v !== undefined && typeof vars[x.n].v === 'number' ? { t: 'val', s: String(vars[x.n].v), tex: String(vars[x.n].v) } : undefined));
  steps.push({ title: 'نبدأ بالتعبير كما أُدخل', tex: toTex(ast) });
  let cur = ast; let guard = 0;
  while (guard++ < 40) {
    const f = findReducible(cur); if (!f) break;
    const sub = f.node;
    const r = evaluate(`${toTex(sub)}`, st, {});
    if (!r.ok) { steps.push({ title: 'تعذّر إكمال الاختزال', note: r.error?.msg }); return steps; }
    let name = '';
    if (sub.t === 'bin') name = `${OPNAME[sub.op] || 'العملية'}`;
    else if (sub.t === 'call') name = FNAME[sub.f] || `الدالة ${sub.f}`;
    else if (sub.t === 'neg') name = 'تغيير الإشارة'; else if (sub.t === 'fact') name = 'المضروب'; else if (sub.t === 'pct') name = 'النسبة المئوية (÷100)'; else if (sub.t === 'abs') name = 'القيمة المطلقة';
    const valTex = r.tex.replace(/^\\approx\s*/, '');
    const ex = r.value?.ex;
    const rep: Node = { t: 'val', s: String(r.value?.v ?? 0), tex: r.approx ? r.tex : valTex, ex: ex };
    const equals = r.approx && !valTex.includes('\\frac') ? '\\approx' : '=';
    cur = replaceAt(cur, f.path, rep);
    steps.push({ title: `${name}: ${toTex(sub)} ${equals} ${valTex}`, tex: toTex(cur), note: r.approx ? 'قيمة تقريبية' : undefined });
  }
  const fin = evaluate(latex, st, vars);
  if (fin.ok) steps.push({ title: 'النتيجة النهائية', tex: fin.tex, note: fin.method });
  return steps;
}
void X;
