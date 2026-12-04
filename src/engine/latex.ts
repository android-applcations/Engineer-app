// محلل LaTeX → شجرة تعبير رياضي → صيغة mathjs
export type Node =
  | { t: 'num'; v: string }
  | { t: 'val'; s: string; ex?: { n: string; d: string; r: string }; tex?: string }
  | { t: 'sym'; n: string }
  | { t: 'bin'; op: string; a: Node; b: Node; imp?: boolean }
  | { t: 'neg'; a: Node }
  | { t: 'not'; a: Node }
  | { t: 'call'; f: string; args: Node[] }
  | { t: 'fact'; a: Node }
  | { t: 'pct'; a: Node }
  | { t: 'abs'; a: Node }
  | { t: 'norm'; a: Node }
  | { t: 'tuple'; items: Node[] }
  | { t: 'set'; items: Node[] }
  | { t: 'mat'; rows: Node[][]; kind: string }
  | { t: 'cases'; rows: { v: Node; c: Node | null }[] }
  | { t: 'cmp'; op: string; a: Node; b: Node }
  | { t: 'int'; lo?: Node; hi?: Node; body: Node; v: string }
  | { t: 'sum'; prod?: boolean; v: string; lo: Node; hi: Node; body: Node }
  | { t: 'lim'; v: string; to: Node; dir?: string; body: Node }
  | { t: 'deriv'; vars: string[]; body: Node }
  | { t: 'nabla'; kind: 'grad' | 'div' | 'curl' | 'lap'; a: Node };

export class PErr extends Error {
  incomplete: boolean; pos: number; fixKind?: string;
  constructor(msg: string, pos: number, incomplete = false, fixKind?: string) { super(msg); this.pos = pos; this.incomplete = incomplete; this.fixKind = fixKind; }
}

interface Tok { t: 'num' | 'cmd' | 'ch' | 'let'; v: string; pos: number; sp?: boolean }

const GREEK = new Set(['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta', 'theta', 'vartheta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi', 'rho', 'varrho', 'sigma', 'varsigma', 'tau', 'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega', 'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Sigma', 'Upsilon', 'Phi', 'Psi', 'Omega', 'hbar', 'ell', 'aleph', 'Pi', 'varpi']);
const FUN: Record<string, string> = {
  sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'csc', arcsin: 'asin', arccos: 'acos', arctan: 'atan', arccot: 'acot', arcsec: 'asec', arccsc: 'acsc',
  sinh: 'sinh', cosh: 'cosh', tanh: 'tanh', coth: 'coth', sech: 'sech', csch: 'csch', ln: 'ln', log: 'log10', lg: 'lg', lb: 'lb', exp: 'exp', det: 'det', max: 'max', min: 'min', gcd: 'gcd', lcm: 'lcm', arg: 'arg', deg: 'deg', Pr: 'prob', sup: 'max', inf: 'min', lim: 'lim', dim: 'dim',
};
const OPNAMES: Record<string, string> = {
  arsinh: 'asinh', arcosh: 'acosh', artanh: 'atanh', arcsinh: 'asinh', arccosh: 'acosh', arctanh: 'atanh', arsech: 'asech', arcsech: 'asech', arcoth: 'acoth', arccoth: 'acoth', arcsch: 'acsch', arccsch: 'acsch',
  sgn: 'sgn', sign: 'sgn', mod: 'mod', rem: 'rem', tr: 'trace', trace: 'trace', rank: 'rank', Re: 're', Im: 'im', re: 're', im: 'im', conj: 'conj', abs: 'abs', floor: 'floor', ceil: 'ceil', round: 'round', trunc: 'fix', fix: 'fix', ip: 'ip', fp: 'fp', sqrt: 'sqrt', cbrt: 'cbrt', fact: 'fact', nCr: 'nCr', nPr: 'nPr', comb: 'nCr', perm: 'nPr', gamma: 'gamma', lgamma: 'lgamma', beta: 'beta', erf: 'erf', erfc: 'erfc',
  acot: 'acot', asec: 'asec', acsc: 'acsc', sech: 'sech', csch: 'csch', asinh: 'asinh', acosh: 'acosh', atanh: 'atanh', acoth: 'acoth', asech: 'asech', acsch: 'acsch',
  besselJ: 'besselJ', besselY: 'besselY', besselI: 'besselI', besselK: 'besselK', Si: 'Si', Ci: 'Ci', Ei: 'Ei', li: 'li', zeta: 'zeta', digamma: 'digamma', fib: 'fib', hypot: 'hypot', atan2: 'atan2', random: 'random', randInt: 'randInt', dot: 'dot', cross: 'cross', inv: 'inv', transpose: 'transpose', norm: 'norm', angle: 'angle', mean: 'mean', median: 'median', std: 'std', variance: 'variance', sum: 'sum', prod: 'prod', identity: 'identity', diag: 'diag', phi: 'eulerPhi', lcm: 'lcm', gcd: 'gcd', exp: 'exp', ln: 'ln', log: 'log10', lg: 'lg', lb: 'lb', logb: 'logb', sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'csc', asin: 'asin', acos: 'acos', atan: 'atan', sinh: 'sinh', cosh: 'cosh', tanh: 'tanh', det: 'det', cosd: 'cos', eig: 'eigvals', nthRoot: 'nthRoot', root: 'nthRoot', pow: 'pow', min: 'min', max: 'max', isPrime: 'isPrime',
};
export const KNOWN_FUNCS = new Set(Object.values(FUN).concat(Object.values(OPNAMES)));
const LETTER_FUNCS = Array.from(new Set([...Object.keys(OPNAMES), ...Object.keys(FUN)])).filter((s) => s.length >= 2).sort((a, b) => b.length - a.length);
const INVERSE: Record<string, string> = { sin: 'asin', cos: 'acos', tan: 'atan', cot: 'acot', sec: 'asec', csc: 'acsc', sinh: 'asinh', cosh: 'acosh', tanh: 'atanh', coth: 'acoth', sech: 'asech', csch: 'acsch' };
const SKIP_CMDS = new Set([',', ';', '!', ' ', ':', 'quad', 'qquad', 'displaystyle', 'textstyle', 'scriptstyle', 'limits', 'nolimits', 'mathstrut', 'phantom', 'hfill', 'enspace', 'thinspace', 'medspace', 'thickspace', 'nonumber', 'big', 'Big', 'bigg', 'Bigg']);

function pre(src: string): string {
  return src
    .replace(/\\(?:mathrm|operatorname|text|mathit|mathop)\s*\{\s*d\s*\}/g, '\\differentialD ')
    .replace(/\\(?:mathrm|operatorname|text|mathit)\s*\{\s*e\s*\}/g, '\\exponentialE ')
    .replace(/\\(?:mathrm|operatorname|text|mathit)\s*\{\s*i\s*\}/g, '\\imaginaryI ')
    .replace(/\\(?:mathrm|operatorname|mathit)\s*\{\s*\\pi\s*\}/g, '\\pi ')
    .replace(/\\(?:displaystyle|textstyle)/g, '')
    .replace(/\{,\}/g, '.')
    .replace(/\\(?:dfrac|tfrac)/g, '\\frac')
    .replace(/\\(?:dbinom|tbinom)/g, '\\binom')
    .replace(/\\left\s*\\\{/g, '\\left\\lbrace ').replace(/\\right\s*\\\}/g, '\\right\\rbrace ')
    .replace(/\\left\s*\\(?:vert|lvert)/g, '\\left|').replace(/\\right\s*\\(?:vert|rvert)/g, '\\right|')
    .replace(/\\left\s*\\(?:Vert|lVert|\|)/g, '\\left\\Vert ').replace(/\\right\s*\\(?:Vert|rVert|\|)/g, '\\right\\Vert ');
}

function tokenize(src0: string): Tok[] {
  const src = pre(src0);
  const out: Tok[] = [];
  let i = 0; let sp = false;
  const push = (t: Tok['t'], v: string, pos: number) => { out.push({ t, v, pos, sp }); sp = false; };
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; sp = true; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i; while (/[0-9]/.test(src[j] || '')) j++;
      if (src[j] === '.' && /[0-9]/.test(src[j + 1] || '')) { j++; while (/[0-9]/.test(src[j] || '')) j++; }
      else if (src[j] === '.' && !/[A-Za-z\\]/.test(src[j + 1] || '')) { j++; }
      push('num', src.slice(i, j), i); i = j; continue;
    }
    if (c === '\\') {
      let j = i + 1;
      if (/[A-Za-z]/.test(src[j] || '')) { while (/[A-Za-z]/.test(src[j] || '')) j++; const name = src.slice(i + 1, j); i = j; if (SKIP_CMDS.has(name)) { sp = true; continue; } push('cmd', name, i - name.length - 1); continue; }
      const ch = src[j] || ''; i = j + 1;
      if (SKIP_CMDS.has(ch)) { sp = true; continue; }
      push('cmd', ch, j - 1); continue;
    }
    if (/[A-Za-z]/.test(c)) { push('let', c, i); i++; continue; }
    push('ch', c, i); i++;
  }
  return out;
}

const REL = new Set(['=', '<', '>', 'le', 'leq', 'leqslant', 'ge', 'geq', 'geqslant', 'ne', 'neq', 'approx', 'in', 'notin', 'subset', 'subseteq', 'supset', 'supseteq', 'perp', 'parallel', 'equiv', 'simeq', 'cong']);

class Parser {
  toks: Tok[]; p = 0; stopD = 0; inAbs = 0; limDir: string | undefined; srcLen: number;
  constructor(toks: Tok[], srcLen: number) { this.toks = toks; this.srcLen = srcLen; }
  peek(o = 0): Tok | undefined { return this.toks[this.p + o]; }
  next(): Tok { const t = this.toks[this.p++]; if (!t) throw new PErr('انتهى التعبير قبل اكتماله', this.srcLen, true, 'end'); return t; }
  isCh(v: string, o = 0) { const t = this.peek(o); return !!t && t.t === 'ch' && t.v === v; }
  isCmd(v: string, o = 0) { const t = this.peek(o); return !!t && t.t === 'cmd' && t.v === v; }
  eatCh(v: string) { if (this.isCh(v)) { this.p++; return true; } return false; }
  eatCmd(...vs: string[]) { const t = this.peek(); if (t && t.t === 'cmd' && vs.includes(t.v)) { this.p++; return true; } return false; }
  posNow() { return this.peek()?.pos ?? this.srcLen; }
  expectCh(v: string, what?: string) { if (!this.eatCh(v)) { if (!this.peek()) throw new PErr(`ينقص الرمز «${v}» ${what || ''}`, this.srcLen, true, 'end'); throw new PErr(`متوقع «${v}» ${what || ''}`, this.posNow()); } }

  parseAll(): Node {
    if (!this.toks.length) throw new PErr('التعبير فارغ', 0, true, 'empty');
    const n = this.parseExpr();
    if (this.peek()) {
      const t = this.peek()!;
      if (t.t === 'ch' && (t.v === ')' || t.v === ']')) throw new PErr(`القوس «${t.v}» زائد بلا قوس فتح مقابل`, t.pos, false, 'extra-close');
      throw new PErr(`رمز غير متوقع «${t.t === 'cmd' ? '\\' + t.v : t.v}» في هذا الموضع`, t.pos);
    }
    return n;
  }
  // ----- منطق وعلاقات
  parseExpr(): Node { return this.parseIff(); }
  parseIff(): Node { let a = this.parseImpl(); while (this.eatCmd('iff', 'Leftrightarrow', 'leftrightarrow')) a = { t: 'bin', op: 'iff', a, b: this.parseImpl() }; return a; }
  parseImpl(): Node { const a = this.parseOr(); if (this.eatCmd('Rightarrow', 'implies', 'rightarrow')) return { t: 'bin', op: 'impl', a, b: this.parseImpl() }; return a; }
  parseOr(): Node { let a = this.parseAnd(); for (;;) { if (this.eatCmd('lor', 'vee')) a = { t: 'bin', op: 'or', a, b: this.parseAnd() }; else if (this.eatCmd('oplus', 'veebar', 'barwedge')) a = { t: 'bin', op: 'xor', a, b: this.parseAnd() }; else return a; } }
  parseAnd(): Node { let a = this.parseNot(); while (this.eatCmd('land', 'wedge')) a = { t: 'bin', op: 'and', a, b: this.parseNot() }; return a; }
  parseNot(): Node { if (this.eatCmd('neg', 'lnot')) return { t: 'not', a: this.parseNot() }; return this.parseRel(); }
  relOp(): string | null {
    const t = this.peek(); if (!t) return null;
    if (t.t === 'ch' && (t.v === '=' || t.v === '<' || t.v === '>')) return t.v;
    if (t.t === 'cmd' && REL.has(t.v)) return t.v;
    return null;
  }
  parseRel(): Node {
    const first = this.parseAdd();
    let op = this.relOp(); if (!op) return first;
    const parts: Node[] = [first]; const ops: string[] = [];
    while (op) {
      this.p++;
      if (op === '<' || op === '>') { if (this.isCh('=')) { this.p++; op = op === '<' ? 'le' : 'ge'; } }
      ops.push(this.norm(op));
      parts.push(this.parseAdd());
      op = this.relOp();
    }
    let res: Node | null = null;
    for (let i = 0; i < ops.length; i++) { const c: Node = { t: 'cmp', op: ops[i], a: parts[i], b: parts[i + 1] }; res = res ? { t: 'bin', op: 'and', a: res, b: c } : c; }
    return res!;
  }
  norm(op: string) { return ({ le: '<=', leq: '<=', leqslant: '<=', ge: '>=', geq: '>=', geqslant: '>=', ne: '!=', neq: '!=', equiv: '=', simeq: 'approx', cong: 'approx' } as any)[op] || op; }
  // ----- جمع وطرح وعمليات المجموعات
  parseAdd(): Node {
    let a = this.parseTerm();
    for (;;) {
      const t = this.peek(); if (!t) return a;
      if (t.t === 'ch' && (t.v === '+' || t.v === '-')) { this.p++; const b = this.parseTerm(); a = { t: 'bin', op: t.v, a, b }; }
      else if (t.t === 'cmd' && (t.v === 'pm' || t.v === 'mp')) { throw new PErr('الرمز ± يعطي قيمتين؛ احسب كل حالة على حدة (+ ثم −)', t.pos); }
      else if (t.t === 'cmd' && (t.v === 'cup' || t.v === 'cap' || t.v === 'setminus' || t.v === 'triangle')) { this.p++; const b = this.parseTerm(); a = { t: 'bin', op: t.v, a, b }; }
      else return a;
    }
  }
  startsAtom(t?: Tok): boolean {
    if (!t) return false;
    if (t.t === 'num' || t.t === 'let') return !(this.stopD > 0 && t.t === 'let' && t.v === 'd' && this.isDiffVar(this.p));
    if (t.t === 'ch') return t.v === '(' || t.v === '[' || (t.v === '|' && !this.inAbs) || t.v === '{';
    const v = t.v;
    if (v === 'left') { const n = this.peek(1); return !!n && (n.v === '(' || n.v === '[' || n.v === '|' || n.v === 'lbrace' || n.v === 'lfloor' || n.v === 'lceil' || n.v === 'Vert' || n.v === 'langle') && !(this.inAbs && n.v === '|'); }
    return ['frac', 'sqrt', 'pi', 'exponentialE', 'imaginaryI', 'infty', 'binom', 'lfloor', 'lceil', 'lvert', 'langle', 'overline', 'bar', 'vec', 'hat', 'mathbf', 'boldsymbol', 'operatorname', 'mathrm', 'mathit', 'sum', 'prod', 'int', 'lim', 'begin', 'lbrace', 'nabla', 'top', 'bot', 'angle', 'placeholder', 'tau', 'text', 'mathbb', 'mathcal'].includes(v) || GREEK.has(v) || v in FUN || (t.v === 'differentialD' && !(this.stopD > 0 && this.isDiffVar(this.p)));
  }
  isDiffVar(i: number): boolean {
    const a = this.toks[i], b = this.toks[i + 1]; if (!a || !b) return false;
    const isD = (a.t === 'let' && a.v === 'd') || (a.t === 'cmd' && a.v === 'differentialD');
    return isD && (b.t === 'let' || (b.t === 'cmd' && GREEK.has(b.v)));
  }
  parseTerm(): Node {
    let a = this.parseUnary();
    for (;;) {
      const t = this.peek(); if (!t) return a;
      if (t.t === 'cmd' && (t.v === 'times' || t.v === 'cdot' || t.v === 'ast' || t.v === 'star')) { this.p++; a = { t: 'bin', op: '*', a, b: this.parseUnary() }; }
      else if (t.t === 'ch' && t.v === '*') { this.p++; a = { t: 'bin', op: '*', a, b: this.parseUnary() }; }
      else if ((t.t === 'ch' && (t.v === '/' || t.v === ':')) || (t.t === 'cmd' && t.v === 'div')) { this.p++; a = { t: 'bin', op: '/', a, b: this.parseUnary() }; }
      else if (t.t === 'cmd' && (t.v === 'bmod' || t.v === 'mod')) { this.p++; a = { t: 'bin', op: 'mod', a, b: this.parseUnary() }; }
      else if (this.startsAtom(t)) { const b = this.parseUnary(); a = { t: 'bin', op: '*', a, b, imp: true }; }
      else return a;
    }
  }
  parseUnary(): Node {
    const t = this.peek();
    if (t && t.t === 'ch' && t.v === '-') { this.p++; return { t: 'neg', a: this.parseUnary() }; }
    if (t && t.t === 'ch' && t.v === '+') { this.p++; return this.parseUnary(); }
    if (t && t.t === 'cmd' && t.v === 'nabla') return this.parseNabla();
    return this.parsePower();
  }
  parseNabla(): Node {
    this.p++;
    if (this.eatCmd('cdot')) return { t: 'nabla', kind: 'div', a: this.parsePower() };
    if (this.eatCmd('times')) return { t: 'nabla', kind: 'curl', a: this.parsePower() };
    if (this.isCh('^')) { this.p++; const e = this.scriptArg(); if (e.t === 'num' && e.v === '2') return { t: 'nabla', kind: 'lap', a: this.parseFuncArg() }; throw new PErr('∇ مع أس يُدعم فقط بالصورة ∇² (لابلاسيان)', this.posNow()); }
    return { t: 'nabla', kind: 'grad', a: this.parseFuncArg() };
  }
  scriptArg(): Node {
    if (this.isCh('{')) { this.p++; if (this.isCh('}')) throw new PErr('خانة فارغة في الأس/الدليل', this.posNow(), true, 'hole'); const n = this.parseExpr(); this.expectCh('}'); return n; }
    const t = this.peek(); if (!t) throw new PErr('ينقص الأس/الدليل', this.srcLen, true, 'end');
    if (t.t === 'num') { this.p++; if (t.v.length > 1 && !t.v.includes('.')) { this.toks.splice(this.p, 0, { ...t, v: t.v.slice(1), sp: false }); return { t: 'num', v: t.v[0] }; } return { t: 'num', v: t.v }; }
    if (t.t === 'ch' && t.v === '-') { this.p++; return { t: 'neg', a: this.scriptArg() }; }
    return this.parsePrimaryNoPost();
  }
  parsePower(): Node {
    let base = this.parsePostfix();
    while (this.isCh('^')) {
      const save = this.p; this.p++;
      // ^{\circ} → درجة
      const t = this.peek();
      if (t && ((t.t === 'cmd' && (t.v === 'circ' || t.v === 'degree')) || (t.t === 'ch' && t.v === '{' && this.peek(1)?.t === 'cmd' && (this.peek(1)!.v === 'circ' || this.peek(1)!.v === 'degree') && this.isCh('}', 2)))) {
        this.p += t.t === 'ch' ? 3 : 1; base = { t: 'call', f: 'deg', args: [base] }; continue;
      }
      // اتجاه النهاية  x→a^+ 
      if (t && t.t === 'ch' && t.v === '{' && (this.isCh('+', 1) || this.isCh('-', 1)) && this.isCh('}', 2)) { this.limDir = this.peek(1)!.v; this.p += 3; return base; }
      if (t && t.t === 'ch' && (t.v === '+') && (this.peek(1) === undefined || this.isCh('}', 1))) { this.limDir = '+'; this.p++; return base; }
      void save;
      const e = this.scriptArg();
      // قوة لقوة :  x^a^b  (يمين الترابط)
      base = { t: 'bin', op: '^', a: base, b: e };
    }
    return base;
  }
  parsePostfix(): Node {
    let n = this.parsePrimary();
    for (;;) {
      const t = this.peek(); if (!t) return n;
      if (t.t === 'ch' && t.v === '!') { this.p++; n = { t: 'fact', a: n }; }
      else if (t.t === 'cmd' && t.v === '%') { this.p++; n = { t: 'pct', a: n }; }
      else if (t.t === 'ch' && t.v === '%') { this.p++; n = { t: 'pct', a: n }; }
      else if (t.t === 'cmd' && (t.v === 'degree' || t.v === 'circ')) { this.p++; n = { t: 'call', f: 'deg', args: [n] }; }
      else if (t.t === 'ch' && t.v === "'") { throw new PErr("الرمز ′ للتدوين؛ استخدم قسم التفاضل لحساب المشتقات", t.pos); }
      else return n;
    }
  }
  parsePrimaryNoPost(): Node { return this.parsePrimary(); }
  group(): Node {
    this.expectCh('{');
    if (this.isCh('}')) throw new PErr('خانة فارغة تحتاج إلى قيمة', this.posNow(), true, 'hole');
    const n = this.parseExpr(); this.expectCh('}'); return n;
  }
  rawGroup(): string {
    this.expectCh('{'); let s = ''; let depth = 1;
    while (depth > 0) { const t = this.next(); if (t.t === 'ch' && t.v === '{') depth++; else if (t.t === 'ch' && t.v === '}') { depth--; if (!depth) break; } s += (t.t === 'cmd' ? '\\' + t.v + ' ' : t.v); }
    return s.trim();
  }
  tokText(from: number, to: number): string { return this.toks.slice(from, to).map((t) => (t.t === 'cmd' ? (t.v === 'differentialD' ? 'd' : t.v === 'partial' ? '∂' : '\\' + t.v) : t.v)).join(''); }
  closeParen(open: string) {
    const close = open === '(' ? ')' : ']';
    if (!this.eatCh(close)) {
      if (!this.peek()) throw new PErr(`قوس «${open}» مفتوح لم يُغلق`, this.srcLen, true, 'open-paren');
      throw new PErr(`متوقع «${close}» لإغلاق القوس`, this.posNow());
    }
  }
  parseList(close: () => boolean): Node[] {
    const items: Node[] = [];
    if (close()) return items;
    for (;;) { items.push(this.parseExpr()); if (this.eatCh(',') || this.eatCh(';')) continue; break; }
    return items;
  }
  parseFuncArg(): Node {
    const t = this.peek();
    if (!t) throw new PErr('الدالة تحتاج إلى مُدخل', this.srcLen, true, 'end');
    if (t.t === 'ch' && t.v === '-') { this.p++; return { t: 'neg', a: this.parseFuncArg() }; }
    let n = this.parsePower();
    for (;;) {
      const u = this.peek();
      if (!u || !this.startsAtom(u)) return n;
      if (u.t === 'cmd' && (u.v in FUN || u.v === 'sum' || u.v === 'int' || u.v === 'lim' || u.v === 'prod' || u.v === 'operatorname')) return n;
      n = { t: 'bin', op: '*', a: n, b: this.parsePower(), imp: true };
    }
  }
  parseCall(name: string): Node {
    let pow: Node | undefined, sub: Node | undefined;
    for (;;) { if (this.isCh('^')) { this.p++; pow = this.scriptArg(); } else if (this.isCh('_')) { this.p++; sub = this.scriptArg(); } else break; }
    let args: Node[];
    if (this.isCh('(') || (this.isCmd('left') && (this.peek(1)?.v === '(' ))) {
      const lft = this.eatCmd('left'); this.p++;
      args = this.parseList(() => this.isCh(')') || this.isCmd('right'));
      if (lft) { if (!this.eatCmd('right')) throw new PErr('ينقص \\right', this.srcLen, true, 'open-paren'); this.expectCh(')'); } else this.closeParen('(');
      // دالة ذات فاصلة: sin(x)^2 يعالجها parsePower
    } else if (name === 'max' || name === 'min' || name === 'gcd' || name === 'lcm' || name === 'det' || name === 'prob') {
      args = [this.parseFuncArg()];
    } else args = [this.parseFuncArg()];
    if (name === 'log10' && sub) { name = 'logb'; args = [args[0], sub]; }
    let node: Node = { t: 'call', f: name, args };
    if (pow) {
      if (pow.t === 'neg' && pow.a.t === 'num' && pow.a.v === '1' && INVERSE[name]) node = { t: 'call', f: INVERSE[name], args };
      else node = { t: 'bin', op: '^', a: node, b: pow };
    }
    return node;
  }
  varName(): string {
    const t = this.next();
    let nm: string;
    if (t.t === 'let') nm = t.v; else if (t.t === 'cmd' && GREEK.has(t.v)) nm = t.v; else throw new PErr('متوقع اسم متغير', t.pos);
    if (this.isCh('_')) { this.p++; const s = this.isCh('{') ? this.rawGroup() : this.next().v; nm += '_' + s.replace(/[\\ ]/g, ''); }
    return nm;
  }
  parsePrimary(): Node {
    const t = this.next();
    if (t.t === 'num') return { t: 'num', v: t.v };
    if (t.t === 'let') {
      // اسم دالة مكتوب حروفاً: gcd( ...
      let run = t.v, k = 0;
      while (this.peek(k) && this.peek(k)!.t === 'let' && !this.peek(k)!.sp) { run += this.peek(k)!.v; k++; }
      if (run.length >= 2) {
        const hit = LETTER_FUNCS.find((f) => run.startsWith(f));
        const after = this.peek(hit ? hit.length - 1 : 0);
        void after;
        if (hit && hit.length >= 2 && run === hit) {
          const nt = this.peek(k);
          if (nt && (nt.v === '(' || (nt.t === 'cmd' && nt.v === 'left'))) { this.p += k; return this.parseCall(OPNAMES[hit] || FUN[hit] || hit); }
        }
        if (run === 'Ans' || run === 'ans') { this.p += k; return { t: 'sym', n: 'Ans' }; }
      }
      let nm = t.v;
      if (this.isCh('_')) { this.p++; const s = this.isCh('{') ? this.rawGroup() : this.next().v; nm += '_' + s.replace(/[\\ ]/g, ''); }
      else if (this.isCh("'")) { /* مشتقة */ }
      // استدعاء دالة معرّفة من المستخدم f(x)
      if (/^[a-z]$/.test(t.v) && (this.isCh('(') && !this.toks[this.p].sp) && 'fgh'.includes(t.v)) {
        this.p++; const args = this.parseList(() => this.isCh(')')); this.closeParen('(');
        return { t: 'call', f: 'user:' + nm, args };
      }
      return { t: 'sym', n: nm };
    }
    if (t.t === 'ch') {
      if (t.v === '(' || t.v === '[') {
        const items = this.parseList(() => this.isCh(t.v === '(' ? ')' : ']'));
        this.closeParen(t.v);
        if (!items.length) throw new PErr('أقواس فارغة', t.pos, true, 'hole');
        if (items.length === 1) return items[0];
        return { t: 'tuple', items };
      }
      if (t.v === '{') { this.p--; return this.group(); }
      if (t.v === '|') {
        this.inAbs++; const saveD = this.stopD; this.stopD = 0;
        const e = this.parseAdd(); this.inAbs--; this.stopD = saveD;
        if (!this.eatCh('|')) throw new PErr('القيمة المطلقة تحتاج إلى شريط إغلاق |', this.srcLen, true, 'abs');
        return { t: 'abs', a: e };
      }
      if (t.v === ')' || t.v === ']') throw new PErr(`القوس «${t.v}» في غير موضعه`, t.pos, false, 'extra-close');
      if (t.v === '+' || t.v === '-' || t.v === '*' || t.v === '/' || t.v === '^' || t.v === '=' || t.v === '<' || t.v === '>' || t.v === ',' || t.v === '&') throw new PErr(`العملية «${t.v}» تحتاج إلى حد قبلها`, t.pos, !this.peek() ? true : false, 'op-start');
      throw new PErr(`رمز غير مدعوم «${t.v}»`, t.pos);
    }
    // أوامر
    const v = t.v;
    if (v === 'left') {
      const o = this.next();
      if (o.t === 'ch' && (o.v === '(' || o.v === '[')) {
        const items = this.parseList(() => this.isCmd('right'));
        if (!this.eatCmd('right')) throw new PErr(`قوس «${o.v}» مفتوح لم يُغلق`, this.srcLen, true, 'open-paren');
        const c = this.next(); void c;
        if (!items.length) throw new PErr('أقواس فارغة', t.pos, true, 'hole');
        return items.length === 1 ? items[0] : { t: 'tuple', items };
      }
      if (o.t === 'ch' && o.v === '|') {
        this.inAbs++; const sd = this.stopD; this.stopD = 0; const e = this.parseExpr(); this.inAbs--; this.stopD = sd;
        if (!this.eatCmd('right')) throw new PErr('ينقص إغلاق القيمة المطلقة', this.srcLen, true, 'abs'); this.next();
        return { t: 'abs', a: e };
      }
      if (o.t === 'cmd' && o.v === 'Vert') { const e = this.parseExpr(); if (!this.eatCmd('right')) throw new PErr('ينقص إغلاق النظيم', this.srcLen, true); this.next(); return { t: 'norm', a: e }; }
      if (o.t === 'cmd' && o.v === 'lbrace') { const items = this.parseList(() => this.isCmd('right')); this.eatCmd('right'); this.next(); return { t: 'set', items }; }
      if (o.t === 'cmd' && (o.v === 'lfloor' || o.v === 'lceil')) { const e = this.parseExpr(); this.eatCmd('right'); this.next(); return { t: 'call', f: o.v === 'lfloor' ? 'floor' : 'ceil', args: [e] }; }
      if (o.t === 'cmd' && o.v === 'langle') { const items = this.parseList(() => this.isCmd('right')); this.eatCmd('right'); this.next(); return { t: 'tuple', items }; }
      throw new PErr('قوس غير مدعوم', o.pos);
    }
    if (v === 'lbrace') { const items = this.parseList(() => this.isCmd('rbrace')); if (!this.eatCmd('rbrace')) throw new PErr('المجموعة تحتاج إلى }', this.srcLen, true); return { t: 'set', items }; }
    if (v === '{') { const items = this.parseList(() => this.isCmd('}')); if (!this.eatCmd('}')) throw new PErr('المجموعة تحتاج إلى }', this.srcLen, true); return { t: 'set', items }; }
    if (v === 'lvert') { const e = this.parseExpr(); this.eatCmd('rvert'); return { t: 'abs', a: e }; }
    if (v === 'Vert' || v === '|') { const sd = this.inAbs; this.inAbs++; const e = this.parseAdd(); this.inAbs = sd; if (!this.eatCmd('Vert') && !this.eatCmd('|')) throw new PErr('النظيم يحتاج إلى إغلاق', this.srcLen, true); return { t: 'norm', a: e }; }
    if (v === 'lfloor') { const e = this.parseExpr(); if (!this.eatCmd('rfloor')) throw new PErr('الأرضية تحتاج ⌋', this.srcLen, true); return { t: 'call', f: 'floor', args: [e] }; }
    if (v === 'lceil') { const e = this.parseExpr(); if (!this.eatCmd('rceil')) throw new PErr('السقف يحتاج ⌉', this.srcLen, true); return { t: 'call', f: 'ceil', args: [e] }; }
    if (v === 'langle') { const items = this.parseList(() => this.isCmd('rangle')); if (!this.eatCmd('rangle')) throw new PErr('المتجه يحتاج ⟩', this.srcLen, true); return { t: 'tuple', items }; }
    if (v === 'frac') return this.parseFrac(t);
    if (v === 'binom') { const a = this.group(), b = this.group(); return { t: 'call', f: 'nCr', args: [a, b] }; }
    if (v === 'sqrt') {
      let idx: Node | undefined;
      if (this.isCh('[')) { this.p++; idx = this.parseExpr(); this.expectCh(']'); }
      const rad = this.isCh('{') ? this.group() : this.parseFuncArg();
      return idx ? { t: 'call', f: 'nthRoot', args: [rad, idx] } : { t: 'call', f: 'sqrt', args: [rad] };
    }
    if (v === 'pi') return { t: 'sym', n: 'pi' };
    if (v === 'exponentialE') return { t: 'sym', n: 'e' };
    if (v === 'imaginaryI') return { t: 'sym', n: 'i' };
    if (v === 'infty') return { t: 'sym', n: 'inf' };
    if (v === 'top') return { t: 'sym', n: 'true' };
    if (v === 'bot') return { t: 'sym', n: 'false' };
    if (v === 'differentialD') return { t: 'sym', n: 'd' };
    if (v === 'overline' || v === 'bar') { const g = this.isCh('{') ? this.group() : this.parsePrimary(); return { t: 'call', f: 'conj', args: [g] }; }
    if (v === 'vec' || v === 'hat' || v === 'mathbf' || v === 'boldsymbol' || v === 'mathbb' || v === 'mathcal') { if (this.isCh('{')) { this.p++; const n = this.parseExpr(); this.expectCh('}'); return n; } return this.parsePrimary(); }
    if (v === 'placeholder') { if (this.isCh('{')) this.rawGroup(); throw new PErr('توجد خانة فارغة تحتاج إلى قيمة', t.pos, true, 'hole'); }
    if (v === 'angle') { return this.parseCall('angle'); }
    if (v === 'operatorname' || v === 'mathrm' || v === 'mathit' || v === 'text') {
      const nm = this.rawGroup().replace(/\\ /g, '').replace(/\s+/g, '');
      if (v === 'text' && !nm) throw new PErr('نص فارغ', t.pos);
      const key = OPNAMES[nm] || FUN[nm];
      if (key && !(this.isCh('_') && false)) {
        if (this.isCh('(') || this.isCmd('left') || this.isCh('^') || this.isCh('_') || v === 'operatorname') return this.parseCall(key);
      }
      if (nm === 'e') return { t: 'sym', n: 'e' };
      if (nm === 'i') return { t: 'sym', n: 'i' };
      if (/^[A-Za-z][A-Za-z0-9]*$/.test(nm)) {
        let name = nm; if (this.isCh('_')) { this.p++; const s = this.isCh('{') ? this.rawGroup() : this.next().v; name += '_' + s.replace(/[\\ ]/g, ''); }
        return { t: 'sym', n: name };
      }
      throw new PErr(`الدالة أو الرمز «${nm}» غير معروف`, t.pos);
    }
    if (v in FUN && v !== 'lim' && v !== 'dim') return this.parseCall(FUN[v]);
    if ((v === 'Gamma' || v === 'zeta' || v === 'psi') && (this.isCh('(') || this.isCmd('left'))) return this.parseCall(v === 'Gamma' ? 'gamma' : v === 'zeta' ? 'zeta' : 'digamma');
    if (GREEK.has(v)) { let nm = v; if (this.isCh('_')) { this.p++; const s = this.isCh('{') ? this.rawGroup() : this.next().v; nm += '_' + s.replace(/[\\ ]/g, ''); } return { t: 'sym', n: nm }; }
    if (v === 'sum' || v === 'prod') return this.parseSum(v === 'prod');
    if (v === 'int') return this.parseInt();
    if (v === 'lim') return this.parseLim();
    if (v === 'begin') return this.parseEnv();
    if (v === 'right') throw new PErr('\\right بلا \\left مقابل', t.pos);
    if (v === 'rbrace') throw new PErr('قوس مجموعة } زائد', t.pos);
    if (v === 'partial' || v === 'nabla') throw new PErr('الرمز يحتاج صيغة مشتقة كاملة، مثل ∂/∂x ثم الدالة', t.pos);
    const notation: Record<string, string> = { propto: 'التناسب ∝ رمز تدوين؛ استخدم أداة «النسب والتناسب» في قسم الأدوات', forall: '∀ رمز منطقي للتدوين (لا يُحسب)', exists: '∃ رمز منطقي للتدوين (لا يُحسب)', oint: 'التكامل الخطي المغلق ∮ يُحسب من قسم «التفاضل والتكامل» بالمعاملة البارامترية', iint: 'استخدم تكاملين متداخلين ∫∫', iiint: 'استخدم ثلاثة تكاملات متداخلة ∫∫∫' };
    throw new PErr(notation[v] || `الرمز \\${v} غير مدعوم في الحساب المباشر`, t.pos, false, 'unsupported');
  }
  parseFrac(t: Tok): Node {
    // مشتقة d/dx ?
    const nStart = this.p;
    if (this.isCh('{')) {
      let depth = 0, k = this.p;
      do { const x = this.toks[k]; if (!x) break; if (x.t === 'ch' && x.v === '{') depth++; if (x.t === 'ch' && x.v === '}') depth--; k++; } while (depth > 0);
      let depth2 = 0, k2 = k;
      if (this.toks[k2]?.t === 'ch' && this.toks[k2].v === '{') { do { const x = this.toks[k2]; if (!x) break; if (x.t === 'ch' && x.v === '{') depth2++; if (x.t === 'ch' && x.v === '}') depth2--; k2++; } while (depth2 > 0); }
      const num = this.tokText(nStart + 1, k - 1), den = this.tokText(k + 1, k2 - 1);
      const mn = /^([d∂])(?:\^\{?(\d+)\}?)?$/.exec(num);
      if (mn && den) {
        const vars: string[] = []; let m2; const re = /([d∂])(\\?[A-Za-z]+|[A-Za-z])(?:\^\{?(\d+)\}?)?/g; let tot = 0;
        while ((m2 = re.exec(den))) { const times = m2[3] ? +m2[3] : 1; for (let q = 0; q < times; q++) vars.push(m2[2].replace('\\', '')); tot += times; }
        const order = mn[2] ? +mn[2] : 1;
        if (vars.length && tot === order && den.replace(re, '') === '') {
          this.p = k2;
          const body = this.parseFuncArg();
          return { t: 'deriv', vars, body };
        }
      }
    }
    const a = this.group(); const b = this.group();
    void t;
    return { t: 'bin', op: '/', a, b };
  }
  scripts(): { lo?: Node; hi?: Node; loRaw?: number } {
    const out: any = {};
    for (;;) {
      if (this.isCh('_')) { this.p++; out.loStart = this.p; out.lo = this.scriptArg(); }
      else if (this.isCh('^')) { this.p++; out.hi = this.scriptArg(); }
      else break;
    }
    return out;
  }
  parseSum(prod: boolean): Node {
    if (!this.isCh('_')) throw new PErr('المجموع يحتاج إلى حد سفلي مثل n=1', this.posNow(), !this.peek(), 'sum-bounds');
    this.p++;
    // _{n=1}
    let v: string, lo: Node;
    this.expectCh('{'); v = this.varName(); this.expectCh('='); lo = this.parseExpr(); this.expectCh('}');
    if (!this.isCh('^')) throw new PErr('المجموع يحتاج إلى حد علوي', this.posNow(), !this.peek(), 'sum-bounds');
    this.p++; const hi = this.scriptArg();
    const body = this.parseTerm();
    return { t: 'sum', prod, v, lo, hi, body };
  }
  parseInt(): Node {
    const s = this.scripts();
    this.stopD++; const sd = this.inAbs;
    let body: Node;
    if (this.isDiffVar(this.p)) body = { t: 'num', v: '1' };
    else body = this.parseAdd();
    this.stopD--; this.inAbs = sd;
    const d = this.peek();
    if (!d || !this.isDiffVar(this.p)) throw new PErr('التكامل يحتاج إلى رمز التفاضل dx في نهايته', this.srcLen, true, 'int-d');
    this.p++;
    const v = this.varName();
    return { t: 'int', lo: s.lo, hi: s.hi, body, v };
  }
  parseLim(): Node {
    if (!this.isCh('_')) throw new PErr('النهاية تحتاج إلى x→a تحت الرمز lim', this.posNow(), !this.peek(), 'lim-sub');
    this.p++; this.expectCh('{');
    const v = this.varName();
    if (!this.eatCmd('to', 'rightarrow')) throw new PErr('متوقع → في النهاية', this.posNow());
    this.limDir = undefined;
    const to = this.parseAdd();
    const dir = this.limDir; this.limDir = undefined;
    this.expectCh('}');
    const body = this.parseTerm();
    return { t: 'lim', v, to, dir, body };
  }
  parseEnv(): Node {
    const env = this.rawGroup();
    if (env === 'array') { if (this.isCh('{')) this.rawGroup(); }
    const rows: Node[][] = []; let row: Node[] = [];
    const cases: { v: Node; c: Node | null }[] = [];
    if (env === 'cases') {
      for (;;) {
        if (this.isCmd('end')) break;
        const v = this.parseExpr(); let c: Node | null = null;
        if (this.eatCh('&')) {
          if (this.isCmd('text') || this.isCmd('mathrm')) { const save = this.p; this.p++; const txt = this.rawGroup(); if (/otherwise|else|غير ذلك/i.test(txt)) c = null; else if (/^(if|when)?$/i.test(txt.trim()) || /^(if|when)/i.test(txt)) { c = this.isCmd('end') || this.isCmd('\\') ? null : this.parseExpr(); } else { this.p = save; c = this.parseExpr(); } }
          else c = this.parseExpr();
        }
        cases.push({ v, c });
        if (this.eatCmd('\\')) continue; break;
      }
      if (!this.eatCmd('end')) throw new PErr('البيئة cases تحتاج \\end', this.srcLen, true);
      this.rawGroup();
      return { t: 'cases', rows: cases };
    }
    for (;;) {
      if (this.isCmd('end')) break;
      row.push(this.parseExpr());
      if (this.eatCh('&')) continue;
      if (this.eatCmd('\\')) { rows.push(row); row = []; continue; }
      break;
    }
    if (row.length) rows.push(row);
    if (!this.eatCmd('end')) throw new PErr('المصفوفة تحتاج \\end', this.srcLen, true);
    this.rawGroup();
    const w = Math.max(...rows.map((r) => r.length));
    if (rows.some((r) => r.length !== w)) throw new PErr('صفوف المصفوفة يجب أن تتساوى في عدد الأعمدة', this.srcLen);
    return { t: 'mat', rows, kind: env };
  }
}

export function parseLatex(src: string): Node {
  const toks = tokenize(src);
  const p = new Parser(toks, src.length);
  return p.parseAll();
}

// ---------- أدوات على الشجرة
export const CONSTS = new Set(['pi', 'e', 'i', 'inf', 'true', 'false']);
export function mapNode(n: Node, f: (x: Node) => Node | undefined): Node {
  const r = f(n); if (r) return r;
  const m = (x: Node) => mapNode(x, f);
  switch (n.t) {
    case 'bin': return { ...n, a: m(n.a), b: m(n.b) };
    case 'neg': case 'not': case 'fact': case 'pct': case 'abs': case 'norm': return { ...n, a: m(n.a) } as Node;
    case 'call': return { ...n, args: n.args.map(m) };
    case 'tuple': case 'set': return { ...n, items: n.items.map(m) };
    case 'mat': return { ...n, rows: n.rows.map((r) => r.map(m)) };
    case 'cases': return { ...n, rows: n.rows.map((r) => ({ v: m(r.v), c: r.c ? m(r.c) : null })) };
    case 'cmp': return { ...n, a: m(n.a), b: m(n.b) };
    case 'int': return { ...n, lo: n.lo && m(n.lo), hi: n.hi && m(n.hi), body: m(n.body) };
    case 'sum': return { ...n, lo: m(n.lo), hi: m(n.hi), body: m(n.body) };
    case 'lim': return { ...n, to: m(n.to), body: m(n.body) };
    case 'deriv': return { ...n, body: m(n.body) };
    case 'nabla': return { ...n, a: m(n.a) };
    default: return n;
  }
}
export function freeSyms(n: Node, bound: Set<string> = new Set(), out: Set<string> = new Set()): Set<string> {
  const go = (x: Node, b: Set<string>) => freeSyms(x, b, out);
  switch (n.t) {
    case 'sym': if (!CONSTS.has(n.n) && !bound.has(n.n)) out.add(n.n); break;
    case 'bin': case 'cmp': go(n.a, bound); go(n.b, bound); break;
    case 'neg': case 'not': case 'fact': case 'pct': case 'abs': case 'norm': case 'nabla': go(n.a, bound); break;
    case 'call': n.args.forEach((x) => go(x, bound)); break;
    case 'tuple': case 'set': n.items.forEach((x) => go(x, bound)); break;
    case 'mat': n.rows.forEach((r) => r.forEach((x) => go(x, bound))); break;
    case 'cases': n.rows.forEach((r) => { go(r.v, bound); if (r.c) go(r.c, bound); }); break;
    case 'int': { if (n.lo) go(n.lo, bound); if (n.hi) go(n.hi, bound); const b = new Set(bound); if (n.lo || n.hi) b.add(n.v); go(n.body, b); break; }
    case 'sum': { go(n.lo, bound); go(n.hi, bound); const b = new Set(bound); b.add(n.v); go(n.body, b); break; }
    case 'lim': { go(n.to, bound); const b = new Set(bound); b.add(n.v); go(n.body, b); break; }
    case 'deriv': go(n.body, bound); break;
  }
  return out;
}
export function subst(n: Node, map: Record<string, Node>): Node {
  return mapNode(n, (x) => (x.t === 'sym' && map[x.n] ? map[x.n] : undefined));
}
export function hasType(n: Node, types: string[]): boolean {
  let found = false;
  mapNode(n, (x) => { if (types.includes(x.t)) found = true; return undefined; });
  return found;
}

// ---------- توليد صيغة mathjs
const PURE_MAP: Record<string, string> = { ln: 'log', lg: 'log10', lb: 'log2', fact: 'factorial', nCr: 'combinations', nPr: 'permutations', sgn: 'sign', ip: 'fix', logb: 'log', eulerPhi: 'eulerPhi' };
export function emit(n: Node, pure = false): string {
  const e = (x: Node) => emit(x, pure);
  switch (n.t) {
    case 'num': return n.v.startsWith('.') ? '0' + n.v : n.v.endsWith('.') ? n.v + '0' : n.v;
    case 'val': return n.s;
    case 'sym': {
      if (n.n === 'inf') return 'Infinity';
      return n.n;
    }
    case 'neg': return `(-${e(n.a)})`;
    case 'not': return `(not ${e(n.a)})`;
    case 'fact': return `factorial(${e(n.a)})`;
    case 'pct': return `(${e(n.a)}/100)`;
    case 'abs': return `abs(${e(n.a)})`;
    case 'norm': return `norm(${e(n.a)})`;
    case 'tuple': return `[${n.items.map(e).join(',')}]`;
    case 'set': return `[${n.items.map(e).join(',')}]`;
    case 'mat': {
      if (n.kind === 'vmatrix') return `det([${n.rows.map((r) => `[${r.map(e).join(',')}]`).join(',')}])`;
      if (n.rows.every((r) => r.length === 1)) return `[${n.rows.map((r) => e(r[0])).join(',')}]`;
      return `[${n.rows.map((r) => `[${r.map(e).join(',')}]`).join(',')}]`;
    }
    case 'cases': {
      let s = 'NaN';
      for (let i = n.rows.length - 1; i >= 0; i--) { const r = n.rows[i]; s = r.c ? `(${e(r.c)} ? ${e(r.v)} : ${s})` : e(r.v); }
      return s;
    }
    case 'cmp': {
      const m: any = { '=': '==', '!=': '!=', '<': '<', '>': '>', '<=': '<=', '>=': '>=', approx: '==' };
      return `(${e(n.a)} ${m[n.op] || '=='} ${e(n.b)})`;
    }
    case 'bin': {
      const a = e(n.a), b = e(n.b);
      switch (n.op) {
        case '+': if (n.b.t === 'pct') return `(${a}+${a}*${e((n.b as any).a)}/100)`; return `(${a}+${b})`;
        case '-': if (n.b.t === 'pct') return `(${a}-${a}*${e((n.b as any).a)}/100)`; return `(${a}-${b})`;
        case '*': return `(${a}*${b})`;
        case '/': return `(${a}/${b})`;
        case '^': if (n.b.t === 'sym' && n.b.n === 'T') return `transpose(${a})`; return `(${a})^(${b})`;
        case 'mod': return `mod(${a},${b})`;
        case 'and': return `(${a} and ${b})`;
        case 'or': return `(${a} or ${b})`;
        case 'xor': return `(${a} xor ${b})`;
        case 'impl': return `((not ${a}) or ${b})`;
        case 'iff': return `((${a}) == (${b}))`;
        default: throw new PErr('عملية غير مدعومة: ' + n.op, 0);
      }
    }
    case 'call': {
      let f = n.f;
      const f0 = f;
      if (f === 'deg') return pure ? `((${e(n.args[0])})*pi/180)` : `__deg(${e(n.args[0])})`;
      if (pure) f = PURE_MAP[f] || f;
      if (f === 'logb' && pure) return `log(${e(n.args[0])}, ${e(n.args[1])})`;
      if (f.startsWith('user:')) throw new PErr(`الدالة «${f.slice(5)}» غير معرّفة. عرّفها أولاً بكتابة f(x)=…`, 0);
      if (f === 'sum' || f === 'prod' || f === 'prob') throw new PErr('استخدم رمز Σ أو Π لهذه العملية', 0);
      if (!KNOWN_FUNCS.has(f0) && !KNOWN_FUNCS.has(f) && !['sqrt', 'cbrt', 'nthRoot', 'abs', 'floor', 'ceil', 'round', 'fix', 'hypot', 'conj', 're', 'im', 'trace', 'eigvals', 'eulerPhi', 'isPrime', 'pow'].includes(f)) throw new PErr(`الدالة «${f}» غير معروفة`, 0);
      if (f === 'eigvals') return `eigs(${n.args.map(e).join(',')}).values`;
      return `${f}(${n.args.map(e).join(',')})`;
    }
    default: throw new PErr('تعبير غير قابل للتحويل إلى حساب عددي مباشر', 0);
  }
}
