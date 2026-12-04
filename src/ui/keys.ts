import { CONSTANTS } from '../data/constants';

export interface KeyDef { id: string; l?: string; t?: string; ins?: string; cmd?: any[]; tip: string; kw?: string; kind?: 'fn' | 'op' | 'ctl' | 'num' | 'sm' }
export interface Panel { id: string; title: string; cols: number; keys: KeyDef[]; note?: string }

const k = (id: string, t: string, ins: string, tip: string, kw = '', kind: KeyDef['kind'] = 'fn'): KeyDef => ({ id, t, ins, tip, kw, kind });
const kl = (id: string, l: string, ins: string, tip: string, kw = '', kind: KeyDef['kind'] = 'fn'): KeyDef => ({ id, l, ins, tip, kw, kind });
const kc = (id: string, l: string, cmd: any[], tip: string, kw = '', kind: KeyDef['kind'] = 'ctl'): KeyDef => ({ id, l, cmd, tip, kw, kind });
const F = (name: string) => `\\${name}\\left(#@\\right)`;

const fnKeys: KeyDef[] = [
  k('sin', '\\sin', F('sin'), 'جيب الزاوية', 'sine جيب'), k('cos', '\\cos', F('cos'), 'جيب تمام الزاوية', 'cosine'), k('tan', '\\tan', F('tan'), 'ظل الزاوية', 'tangent'),
  k('cot', '\\cot', F('cot'), 'ظل تمام الزاوية', 'cotangent'), k('sec', '\\sec', F('sec'), 'قاطع الزاوية 1/cos', 'secant'), k('csc', '\\csc', F('csc'), 'قاطع التمام 1/sin', 'cosecant'),
  k('asin', '\\sin^{-1}', '\\arcsin\\left(#@\\right)', 'معكوس الجيب', 'arcsin inverse'), k('acos', '\\cos^{-1}', '\\arccos\\left(#@\\right)', 'معكوس جيب التمام', 'arccos'), k('atan', '\\tan^{-1}', '\\arctan\\left(#@\\right)', 'معكوس الظل', 'arctan'),
  k('acot', '\\cot^{-1}', '\\operatorname{acot}\\left(#@\\right)', 'معكوس ظل التمام', 'arccot'), k('asec', '\\sec^{-1}', '\\operatorname{asec}\\left(#@\\right)', 'معكوس القاطع', 'arcsec'), k('acsc', '\\csc^{-1}', '\\operatorname{acsc}\\left(#@\\right)', 'معكوس قاطع التمام', 'arccsc'),
  k('sinh', '\\sinh', F('sinh'), 'جيب زائدي', 'hyperbolic'), k('cosh', '\\cosh', F('cosh'), 'جيب تمام زائدي', 'hyperbolic'), k('tanh', '\\tanh', F('tanh'), 'ظل زائدي', 'hyperbolic'),
  k('asinh', '\\sinh^{-1}', '\\operatorname{arsinh}\\left(#@\\right)', 'معكوس الجيب الزائدي', 'arsinh'), k('acosh', '\\cosh^{-1}', '\\operatorname{arcosh}\\left(#@\\right)', 'معكوس جيب التمام الزائدي', 'arcosh'), k('atanh', '\\tanh^{-1}', '\\operatorname{artanh}\\left(#@\\right)', 'معكوس الظل الزائدي', 'artanh'),
  k('coth', '\\coth', F('coth'), 'ظل تمام زائدي', ''), k('sech', '\\mathrm{sech}', '\\operatorname{sech}\\left(#@\\right)', 'قاطع زائدي', ''), k('csch', '\\mathrm{csch}', '\\operatorname{csch}\\left(#@\\right)', 'قاطع تمام زائدي', ''),
  k('ln', '\\ln', F('ln'), 'اللوغاريتم الطبيعي (أساس e)', 'log natural'), k('log', '\\log', '\\log\\left(#@\\right)', 'اللوغاريتم العشري (أساس 10)', 'log10'), k('logb', '\\log_{b}', '\\log_{#?}\\left(#@\\right)', 'لوغاريتم بأي أساس: اكتب الأساس ثم العدد', 'log base أساس'),
  k('lb', '\\log_2', '\\log_{2}\\left(#@\\right)', 'اللوغاريتم الثنائي', 'log2'), k('exp', 'e^{x}', 'e^{#@}', 'الدالة الأسية eˣ', 'exp'), k('pow10', '10^{x}', '10^{#@}', 'عشرة مرفوعة للأس', ''),
  k('powa', 'a^{x}', '#?^{#@}', 'أساس مرفوع لأس', ''), k('abs', '|x|', '\\left|#@\\right|', 'القيمة المطلقة', 'abs absolute'), k('floor', '\\lfloor x\\rfloor', '\\left\\lfloor#@\\right\\rfloor', 'الأرضية: أكبر عدد صحيح ≤ x', 'floor جزء صحيح'),
  k('ceil', '\\lceil x\\rceil', '\\left\\lceil#@\\right\\rceil', 'السقف: أصغر عدد صحيح ≥ x', 'ceil'), kl('round', 'round', '\\operatorname{round}\\left(#@\\right)', 'التقريب لأقرب عدد صحيح', 'round تقريب'), kl('trunc', 'fix', '\\operatorname{fix}\\left(#@\\right)', 'القطع: حذف الجزء الكسري', 'trunc قطع'),
  kl('ip', 'ip', '\\operatorname{ip}\\left(#@\\right)', 'الجزء الصحيح', 'integer part'), kl('fp', 'fp', '\\operatorname{fp}\\left(#@\\right)', 'الجزء الكسري', 'fractional part'), kl('sgn', 'sgn', '\\operatorname{sgn}\\left(#@\\right)', 'دالة الإشارة', 'sign'),
  k('fact', 'n!', '#@!', 'العامل المضروب', 'factorial'), k('npr', 'nPr', '\\operatorname{nPr}\\left(#?,#?\\right)', 'التباديل nPr', 'permutation تباديل'), k('ncr', 'nCr', '\\operatorname{nCr}\\left(#?,#?\\right)', 'التوافيق nCr', 'combination توافيق binomial'),
  kl('mod', 'mod', '#@\\bmod #?', 'باقي القسمة', 'modulo باقي'), kl('gcd', 'gcd', '\\gcd\\left(#?,#?\\right)', 'القاسم المشترك الأكبر', 'gcd'), kl('lcm', 'lcm', '\\operatorname{lcm}\\left(#?,#?\\right)', 'المضاعف المشترك الأصغر', 'lcm'),
  k('gamma', '\\Gamma', '\\Gamma\\left(#@\\right)', 'دالة غاما', 'gamma'), k('beta', 'B', '\\operatorname{beta}\\left(#?,#?\\right)', 'دالة بيتا B(a,b)', 'beta'), k('erf', 'erf', '\\operatorname{erf}\\left(#@\\right)', 'دالة الخطأ', 'error function'),
  kl('erfc', 'erfc', '\\operatorname{erfc}\\left(#@\\right)', 'دالة الخطأ المتممة', ''), kl('bj', 'J_n', '\\operatorname{besselJ}\\left(#?,#@\\right)', 'دالة بيسل من النوع الأول Jₙ(x)', 'bessel'), kl('by', 'Y_n', '\\operatorname{besselY}\\left(#?,#@\\right)', 'دالة بيسل من النوع الثاني Yₙ(x)', 'bessel'),
  kl('bi', 'I_n', '\\operatorname{besselI}\\left(#?,#@\\right)', 'دالة بيسل المعدلة Iₙ(x)', 'bessel'), kl('bk', 'K_n', '\\operatorname{besselK}\\left(#?,#@\\right)', 'دالة بيسل المعدلة Kₙ(x)', 'bessel'), kl('si', 'Si', '\\operatorname{Si}\\left(#@\\right)', 'الجيب التكاملي Si(x)', 'sine integral'),
  kl('ci', 'Ci', '\\operatorname{Ci}\\left(#@\\right)', 'جيب التمام التكاملي Ci(x)', 'cosine integral'), kl('ei', 'Ei', '\\operatorname{Ei}\\left(#@\\right)', 'التكامل الأسي Ei(x)', 'exponential integral'), kl('li', 'li', '\\operatorname{li}\\left(#@\\right)', 'التكامل اللوغاريتمي li(x)', ''),
  k('zeta', '\\zeta', '\\zeta\\left(#@\\right)', 'دالة زيتا لريمان (s>1)', 'zeta riemann'), kl('digamma', 'ψ', '\\operatorname{digamma}\\left(#@\\right)', 'دالة ديغاما ψ(x)', 'digamma'), kl('fib', 'F_n', '\\operatorname{fib}\\left(#@\\right)', 'عدد فيبوناتشي Fₙ', 'fibonacci فيبوناتشي'),
  kl('hypot', 'hypot', '\\operatorname{hypot}\\left(#?,#?\\right)', 'الوتر √(a²+b²)', ''), kl('atan2', 'atan2', '\\operatorname{atan2}\\left(#?,#?\\right)', 'الزاوية atan2(y,x)', ''), kl('cbrt', '∛', '\\sqrt[3]{#@}', 'الجذر التكعيبي', 'cbrt'),
  kl('re', 'Re', '\\operatorname{re}\\left(#@\\right)', 'الجزء الحقيقي', 'real'), kl('im', 'Im', '\\operatorname{im}\\left(#@\\right)', 'الجزء التخيلي', 'imag'), kl('arg', 'arg', '\\operatorname{arg}\\left(#@\\right)', 'سعة العدد المركب', 'argument'), k('conj', '\\bar{z}', '\\overline{#@}', 'المرافق المركب', 'conjugate'), kl('rand', 'rand', '\\operatorname{random}\\left(\\right)', 'عدد عشوائي بين 0 و1', 'random عشوائي'), kl('randint', 'randInt', '\\operatorname{randInt}\\left(#?,#?\\right)', 'عدد صحيح عشوائي ضمن مجال', 'random'),
];

const greekLower = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi', 'pi', 'rho', 'sigma', 'tau', 'upsilon', 'phi', 'chi', 'psi', 'omega'];
const greekUpper = ['Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon', 'Phi', 'Psi', 'Omega'];
const gk = greekLower.map((g) => k('g_' + g, `\\${g}`, `\\${g}`, 'حرف يوناني ' + g, 'greek يوناني ' + g, 'num')).concat(greekUpper.map((g) => k('G_' + g, `\\${g}`, `\\${g}`, 'حرف يوناني كبير ' + g, 'greek ' + g, 'num')),
  [k('g_varphi', '\\varphi', '\\varphi', 'φ — العدد الذهبي (ثابت)', 'golden ratio ذهبي', 'num'), k('g_hbar', '\\hbar', '\\hbar', 'ħ ثابت بلانك المختزل (ثابت فيزيائي)', 'planck', 'num'), k('g_ell', '\\ell', '\\ell', 'ℓ', 'ell', 'num')]);

const latin = 'abcdefghijklmnopqrstuvwxyz'.split('').map((c) => k('l_' + c, c, c, 'حرف لاتيني ' + c, 'latin', 'num')).concat('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => k('L_' + c, c, c, 'حرف لاتيني كبير ' + c, 'latin', 'num')));

const calculus: KeyDef[] = [
  k('int', '\\int_{a}^{b}', '\\int_{#?}^{#?}#@\\,dx', 'تكامل محدد (اكتب الحدين ثم الدالة)', 'integral تكامل'), k('intu', '\\int', '\\int #@\\,dx', 'تكامل غير محدد', 'integral antiderivative'), k('int2', '\\iint', '\\int_{#?}^{#?}\\int_{#?}^{#?}#@\\,dx\\,dy', 'تكامل مزدوج (تكاملان متداخلان: الداخلي dx والخارجي dy)', 'double integral'),
  k('int3', '\\iiint', '\\int_{#?}^{#?}\\int_{#?}^{#?}\\int_{#?}^{#?}#@\\,dx\\,dy\\,dz', 'تكامل ثلاثي (ثلاثة تكاملات متداخلة)', 'triple integral'), k('intinf', '\\int_{-\\infty}^{\\infty}', '\\int_{-\\infty}^{\\infty}#@\\,dx', 'تكامل غير فعلي من −∞ إلى ∞', 'improper'), k('int0inf', '\\int_{0}^{\\infty}', '\\int_{0}^{\\infty}#@\\,dx', 'تكامل غير فعلي من 0 إلى ∞', 'improper'),
  k('ddx', '\\frac{d}{dx}', '\\frac{d}{dx}\\left(#@\\right)', 'المشتقة بالنسبة إلى x', 'derivative اشتقاق'), k('ddx2', '\\frac{d^2}{dx^2}', '\\frac{d^{2}}{dx^{2}}\\left(#@\\right)', 'المشتقة الثانية', 'second derivative'), k('ddx3', '\\frac{d^3}{dx^3}', '\\frac{d^{3}}{dx^{3}}\\left(#@\\right)', 'المشتقة الثالثة', 'third derivative'),
  k('pdx', '\\frac{\\partial}{\\partial x}', '\\frac{\\partial}{\\partial x}\\left(#@\\right)', 'مشتقة جزئية بالنسبة إلى x', 'partial جزئية'), k('pdy', '\\frac{\\partial}{\\partial y}', '\\frac{\\partial}{\\partial y}\\left(#@\\right)', 'مشتقة جزئية بالنسبة إلى y', 'partial'), k('pdxy', '\\frac{\\partial^2}{\\partial x\\partial y}', '\\frac{\\partial^{2}}{\\partial x\\partial y}\\left(#@\\right)', 'مشتقة جزئية مختلطة', 'mixed partial'),
  k('lim', '\\lim_{x\\to a}', '\\lim_{x\\to #?}#@', 'نهاية عند نقطة', 'limit نهاية'), k('limr', '\\lim_{x\\to a^+}', '\\lim_{x\\to #?^{+}}#@', 'نهاية من اليمين', 'right limit'), k('liml', '\\lim_{x\\to a^-}', '\\lim_{x\\to #?^{-}}#@', 'نهاية من اليسار', 'left limit'),
  k('limi', '\\lim_{x\\to\\infty}', '\\lim_{x\\to\\infty}#@', 'نهاية عند اللانهاية', 'limit infinity'), k('sum', '\\sum_{n=a}^{b}', '\\sum_{n=#?}^{#?}#@', 'مجموع (Σ)', 'sigma sum مجموع'), k('sumi', '\\sum_{n=1}^{\\infty}', '\\sum_{n=1}^{\\infty}#@', 'متسلسلة لانهائية', 'series'),
  k('prod', '\\prod_{n=a}^{b}', '\\prod_{n=#?}^{#?}#@', 'جداء (Π)', 'product'), k('grad', '\\nabla f', '\\nabla\\left(#@\\right)', 'التدرج ∇f (متغيرات x,y,z)', 'gradient'), k('div', '\\nabla\\cdot', '\\nabla\\cdot\\left(#@\\right)', 'التباعد ∇·F (للمتجه (P,Q,R))', 'divergence'),
  k('curl', '\\nabla\\times', '\\nabla\\times\\left(#@\\right)', 'الدوران ∇×F (متجه ثلاثي)', 'curl'), k('lap', '\\nabla^2', '\\nabla^{2}\\left(#@\\right)', 'لابلاسيان ∇²f', 'laplacian'), k('infty', '\\infty', '\\infty', 'اللانهاية', 'infinity'),
  k('dx', 'dx', '\\,dx', 'رمز التفاضل dx', ''), k('dy', 'dy', '\\,dy', 'رمز التفاضل dy', ''), k('dt', 'dt', '\\,dt', 'رمز التفاضل dt', ''), k('fdef', 'f(x)=', 'f\\left(x\\right)=#@', 'عرّف دالة ثم استدعها: f(2)', 'define function'),
];
const matrix: KeyDef[] = [
  k('m22', '\\begin{smallmatrix}a&b\\\\c&d\\end{smallmatrix}', '\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}', 'مصفوفة 2×2', 'matrix مصفوفة'), k('m33', '3\\times3', '\\begin{pmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{pmatrix}', 'مصفوفة 3×3', 'matrix'), k('m44', '4\\times4', '\\begin{pmatrix}#?&#?&#?&#?\\\\#?&#?&#?&#?\\\\#?&#?&#?&#?\\\\#?&#?&#?&#?\\end{pmatrix}', 'مصفوفة 4×4', 'matrix'),
  k('m23', '2\\times3', '\\begin{pmatrix}#?&#?&#?\\\\#?&#?&#?\\end{pmatrix}', 'مصفوفة 2×3', ''), k('m32', '3\\times2', '\\begin{pmatrix}#?&#?\\\\#?&#?\\\\#?&#?\\end{pmatrix}', 'مصفوفة 3×2', ''), k('m12', '1\\times2', '\\begin{pmatrix}#?&#?\\end{pmatrix}', 'مصفوفة صف 1×2', ''),
  k('m13', '1\\times3', '\\begin{pmatrix}#?&#?&#?\\end{pmatrix}', 'مصفوفة صف 1×3', ''), k('m21', '2\\times1', '\\begin{pmatrix}#?\\\\#?\\end{pmatrix}', 'متجه عمودي 2×1', 'vector'), k('m31', '3\\times1', '\\begin{pmatrix}#?\\\\#?\\\\#?\\end{pmatrix}', 'متجه عمودي 3×1', 'vector'),
  k('det2', '\\begin{vmatrix}a&b\\\\c&d\\end{vmatrix}', '\\begin{vmatrix}#?&#?\\\\#?&#?\\end{vmatrix}', 'محدد 2×2', 'determinant محدد'), k('det3', '|A_{3}|', '\\begin{vmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{vmatrix}', 'محدد 3×3', 'determinant'), k('detf', '\\det', '\\det\\left(#@\\right)', 'محدد مصفوفة', 'det'),
  k('inv', 'A^{-1}', '^{-1}', 'معكوس المصفوفة (ضعه بعد المصفوفة)', 'inverse معكوس'), k('tr', 'A^{T}', '^{T}', 'المنقولة (ضعه بعد المصفوفة)', 'transpose منقولة'), kl('trace', 'tr', '\\operatorname{tr}\\left(#@\\right)', 'أثر المصفوفة', 'trace'),
  kl('rank', 'rank', '\\operatorname{rank}\\left(#@\\right)', 'رتبة المصفوفة', 'rank'), kl('eig', 'eig', '\\operatorname{eig}\\left(#@\\right)', 'القيم الذاتية', 'eigenvalues'), kl('idn', 'I₃', '\\operatorname{identity}\\left(3\\right)', 'مصفوفة الوحدة 3×3', 'identity'),
  kc('addrow', '+صف', ['addRowAfter'], 'إضافة صف بعد الصف الحالي (المؤشر داخل المصفوفة)', 'add row'), kc('addcol', '+عمود', ['addColumnAfter'], 'إضافة عمود بعد العمود الحالي', 'add column'), kc('delrow', '−صف', ['removeRow'], 'حذف الصف الحالي', 'remove row'), kc('delcol', '−عمود', ['removeColumn'], 'حذف العمود الحالي', 'remove column'),
];
const vec: KeyDef[] = [
  k('v2', '\\vec{v}_2', '\\begin{pmatrix}#?\\\\#?\\end{pmatrix}', 'متجه ثنائي الأبعاد', 'vector متجه'), k('v3', '\\vec{v}_3', '\\begin{pmatrix}#?\\\\#?\\\\#?\\end{pmatrix}', 'متجه ثلاثي الأبعاد', 'vector'), k('vt2', '\\langle a,b\\rangle', '\\left(#?,#?\\right)', 'متجه/نقطة (a,b)', ''), k('vt3', '\\langle a,b,c\\rangle', '\\left(#?,#?,#?\\right)', 'متجه/نقطة (a,b,c)', ''),
  k('dot', '\\cdot', '\\cdot ', 'الضرب القياسي (بين متجهين مكتوبين كأزواج/أعمدة)', 'dot scalar'), k('cross', '\\times', '\\operatorname{cross}\\left(#?,#?\\right)', 'الضرب الاتجاهي cross(u,v) لمتجهين ثلاثيين', 'cross اتجاهي'), kl('dotf', 'dot', '\\operatorname{dot}\\left(#?,#?\\right)', 'الضرب القياسي dot(u,v)', 'dot'),
  k('norm', '\\|v\\|', '\\left\\Vert #@\\right\\Vert', 'طول المتجه (النظيم)', 'norm magnitude طول'), k('ang', '\\angle', '\\operatorname{angle}\\left(#?,#?\\right)', 'الزاوية بين متجهين (بوحدة الزاوية الحالية)', 'angle زاوية'), k('perp', '\\perp', '\\perp ', 'تعامد متجهين: يعطي صحيح/خاطئ', 'orthogonal تعامد'),
  k('par', '\\parallel', '\\parallel ', 'توازي متجهين: يعطي صحيح/خاطئ', 'parallel توازي'), k('vvec', '\\vec{x}', '\\vec{#@}', 'سهم متجه فوق الرمز (للتدوين)', ''), k('nab', '\\nabla', '\\nabla\\left(#@\\right)', 'مؤثر ديل: التدرج', 'nabla'), k('nabd', '\\nabla\\cdot', '\\nabla\\cdot\\left(#@\\right)', 'التباعد', ''), k('nabc', '\\nabla\\times', '\\nabla\\times\\left(#@\\right)', 'الدوران', ''),
];
const sets: KeyDef[] = [
  k('set', '\\{\\ldots\\}', '\\left\\lbrace #?,#?\\right\\rbrace', 'مجموعة {a,b,c}', 'set مجموعة'), k('cup', '\\cup', '\\cup ', 'الاتحاد', 'union اتحاد'), k('cap', '\\cap', '\\cap ', 'التقاطع', 'intersection تقاطع'), k('setm', '\\setminus', '\\setminus ', 'الفرق بين مجموعتين', 'difference'), k('symd', '\\triangle', '\\triangle ', 'الفرق التناظري', 'symmetric difference'),
  k('in', '\\in', '\\in ', 'ينتمي إلى', 'element'), k('notin', '\\notin', '\\notin ', 'لا ينتمي إلى', ''), k('sub', '\\subset', '\\subset ', 'مجموعة جزئية فعلية', 'subset'), k('sube', '\\subseteq', '\\subseteq ', 'مجموعة جزئية', 'subset'), k('sup', '\\supset', '\\supset ', 'يحتوي فعلياً', ''), k('supe', '\\supseteq', '\\supseteq ', 'يحتوي', ''),
  k('empty', '\\varnothing', '\\varnothing', 'المجموعة الخالية (للتدوين)', 'empty'), k('R', '\\mathbb{R}', '\\mathbb{R}', 'الأعداد الحقيقية (للتدوين)', ''), k('N', '\\mathbb{N}', '\\mathbb{N}', 'الأعداد الطبيعية (للتدوين)', ''), k('Z', '\\mathbb{Z}', '\\mathbb{Z}', 'الأعداد الصحيحة (للتدوين)', ''), k('Q', '\\mathbb{Q}', '\\mathbb{Q}', 'الأعداد النسبية (للتدوين)', ''), k('C', '\\mathbb{C}', '\\mathbb{C}', 'الأعداد المركبة (للتدوين)', ''),
  k('land', '\\land', '\\land ', 'و (AND) بين قيمتين منطقيتين', 'and منطق'), k('lor', '\\lor', '\\lor ', 'أو (OR)', 'or'), k('lnot', '\\neg', '\\neg ', 'النفي (NOT)', 'not'), k('xor', '\\oplus', '\\oplus ', 'أو الحصرية (XOR)', 'xor'), k('imp', '\\Rightarrow', '\\Rightarrow ', 'استلزام (إذا… فإن…)', 'implies'), k('iff', '\\Leftrightarrow', '\\Leftrightarrow ', 'تكافؤ (إذا وفقط إذا)', 'iff'),
  k('top', '\\top', '\\top', 'صواب دائماً (True)', 'true'), k('bot', '\\bot', '\\bot', 'خطأ دائماً (False)', 'false'), k('all', '\\forall', '\\forall ', 'لكل (مكمّم — للتدوين فقط)', 'for all'), k('ex', '\\exists', '\\exists ', 'يوجد (مكمّم — للتدوين فقط)', 'exists'),
];
const cmp: KeyDef[] = [
  k('eq', '=', '=', 'يساوي — لحل معادلة أو تخزين متغير أو اختبار تساوٍ', 'equal'), k('ne', '\\ne', '\\ne ', 'لا يساوي', 'not equal'), k('lt', '<', '<', 'أصغر من', ''), k('gt', '>', '>', 'أكبر من', ''), k('le', '\\le', '\\le ', 'أصغر من أو يساوي', ''), k('ge', '\\ge', '\\ge ', 'أكبر من أو يساوي', ''),
  k('approx', '\\approx', '\\approx ', 'يساوي تقريباً (مقارنة بتسامح 10⁻⁹)', 'approx تقريب'), k('pm', '\\pm', '\\pm ', 'زائد أو ناقص: يُحسب بالحالتين', 'plus minus'), k('inf2', '\\infty', '\\infty', 'اللانهاية', ''), k('deg', '^{\\circ}', '^{\\circ}', 'درجة (تحويل إلى وحدة الزاوية الحالية)', 'degree درجة'), k('pct', '\\%', '\\%', 'نسبة مئوية', 'percent'),
  k('cdot', '\\cdot', '\\cdot ', 'ضرب', ''), k('times', '\\times', '\\times ', 'ضرب', ''), k('div2', '\\div', '\\div ', 'قسمة', ''), k('imag', 'i', '\\imaginaryI', 'الوحدة التخيلية i', 'imaginary complex مركب'), k('conj2', '\\bar{z}', '\\overline{#@}', 'مرافق مركب', ''),
  k('sq', '\\sqrt{x}', '\\sqrt{#@}', 'جذر تربيعي', ''), k('nroot', '\\sqrt[n]{x}', '\\sqrt[#?]{#@}', 'جذر نوني', 'root'), k('frac', '\\frac{a}{b}', '\\frac{#@}{#?}', 'كسر', 'fraction'), k('nfrac', '\\frac{a}{\\frac{b}{c}}', '\\frac{#@}{\\frac{#?}{#?}}', 'كسر متداخل', ''), k('mixed', 'a\\frac{b}{c}', '\\left(#?+\\frac{#?}{#?}\\right)', 'عدد كسري مختلط (عدد صحيح + كسر)', 'mixed number'),
  k('sup2', 'x^{n}', '^{#?}', 'أس علوي', 'power exponent'), k('sub2', 'x_{n}', '_{#?}', 'مؤشر سفلي', 'subscript'), k('brk', '[\\ ]', '\\left[#@\\right]', 'أقواس مربعة', ''), k('par2', '(\\ )', '\\left(#@\\right)', 'أقواس هلالية', ''), k('brc', '\\{\\ \\}', '\\left\\lbrace #@\\right\\rbrace', 'أقواس مجموعة', ''), k('ang2', '\\langle\\ \\rangle', '\\left\\langle #@\\right\\rangle', 'أقواس زاوية (متجه)', ''),
  k('cases', 'cases', '\\begin{cases}#?&#?\\\\#?&#?\\end{cases}', 'دالة معرّفة على فترات: كل سطر «قيمة & شرط»', 'piecewise فترات'),
];
const stats: KeyDef[] = [
  kl('mean', 'mean', '\\operatorname{mean}\\left(#?,#?,#?\\right)', 'المتوسط الحسابي', 'average متوسط'), kl('median', 'median', '\\operatorname{median}\\left(#?,#?,#?\\right)', 'الوسيط', 'median'), kl('std', 'std', '\\operatorname{std}\\left(#?,#?,#?\\right)', 'الانحراف المعياري (عينة)', 'standard deviation'),
  kl('var', 'var', '\\operatorname{variance}\\left(#?,#?,#?\\right)', 'التباين (عينة)', 'variance'), kl('maxf', 'max', '\\max\\left(#?,#?\\right)', 'القيمة العظمى', 'max'), kl('minf', 'min', '\\min\\left(#?,#?\\right)', 'القيمة الصغرى', 'min'),
  k('s_ncr', '\\binom{n}{k}', '\\binom{#?}{#?}', 'معامل ثنائي nCk', 'binomial'), k('s_npr', 'nPr', '\\operatorname{nPr}\\left(#?,#?\\right)', 'التباديل', ''), k('s_fact', 'n!', '#@!', 'المضروب', ''),
  k('xbar', '\\bar{x}', '\\bar{x}', 'رمز x̄ (متغير للتدوين/التخزين)', 'mean'), k('sigma', '\\sigma', '\\sigma', 'σ (متغير)', ''), k('mu', '\\mu', '\\mu', 'μ (متغير)', ''), k('rho', '\\rho', '\\rho', 'ρ (متغير)', ''),
  k('pa', 'P(A)', 'P_{A}', 'احتمال الحدث A (متغير يُخزَّن بقيمته)', 'probability احتمال'), k('pb', 'P(B)', 'P_{B}', 'احتمال الحدث B', ''), k('pab', 'P(A\\cap B)', 'P_{AB}', 'الاحتمال المشترك', ''),
];
const geo: KeyDef[] = [
  k('g_pi', '\\pi', '\\pi', 'العدد π', 'pi باي'), k('g_deg', '^{\\circ}', '^{\\circ}', 'درجة', ''), k('g_ang', '\\angle(u,v)', '\\operatorname{angle}\\left(#?,#?\\right)', 'الزاوية بين متجهين', ''), k('g_perp', '\\perp', '\\perp ', 'التعامد', ''), k('g_par', '\\parallel', '\\parallel ', 'التوازي', ''),
  k('g_hyp', 'hypot', '\\operatorname{hypot}\\left(#?,#?\\right)', 'وتر المثلث القائم', ''), k('g_sin', '\\sin', F('sin'), 'جيب', ''), k('g_cos', '\\cos', F('cos'), 'جيب التمام', ''), k('g_tan', '\\tan', F('tan'), 'ظل', ''), k('g_atan2', 'atan2', '\\operatorname{atan2}\\left(#?,#?\\right)', 'زاوية الاتجاه (y,x)', 'polar قطبي'),
  k('g_sq', '\\sqrt{}', '\\sqrt{#@}', 'جذر', ''), k('g_sq2', 'x^2', '^{2}', 'تربيع', ''), k('g_dist', 'd', '\\sqrt{\\left(#?-#?\\right)^{2}+\\left(#?-#?\\right)^{2}}', 'قالب المسافة بين نقطتين', 'distance مسافة'),
];
const complex: KeyDef[] = [
  k('cx_i', 'i', '\\imaginaryI', 'الوحدة التخيلية i', 'imaginary complex مركب'),
  k('cx_conj', '\\bar{z}', '\\overline{#@}', 'المرافق المركب', 'conjugate مرافق'),
  k('cx_re', 'Re', '\\operatorname{re}\\left(#@\\right)', 'الجزء الحقيقي', 'real حقيقي'),
  k('cx_im', 'Im', '\\operatorname{im}\\left(#@\\right)', 'الجزء التخيلي', 'imag تخيلي'),
  k('cx_arg', 'arg', '\\operatorname{arg}\\left(#@\\right)', 'سعة العدد المركب (بوحدة الزاوية الحالية)', 'argument سعة'),
  k('cx_abs', '|z|', '\\left|#@\\right|', 'معامل العدد المركب |z|', 'modulus معامل'),
  k('cx_euler', 'e^{i\\theta}', 'e^{i#?}', 'صيغة أويلر e^{iθ}', 'euler أويلر'),
  k('cx_exp', 'e^{z}', 'e^{#@}', 'الدالة الأسية لعدد مركب', ''),
  k('cx_sin', '\\sin(z)', '\\sin\\left(#@\\right)', 'جيب عدد مركب', ''),
  k('cx_cos', '\\cos(z)', '\\cos\\left(#@\\right)', 'جيب تمام عدد مركب', ''),
  k('cx_ln', '\\ln(z)', '\\ln\\left(#@\\right)', 'اللوغاريتم الطبيعي لعدد مركب', ''),
  k('cx_sqrt', '\\sqrt{z}', '\\sqrt{#@}', 'الجذر التربيعي لعدد مركب', ''),
  k('cx_pow', 'z^{n}', '\\left(#@\\right)^{#?}', 'عدد مركب مرفوع لأس', ''),
  k('cx_sq', 'z^{2}', '\\left(#@\\right)^{2}', 'تربيع عدد مركب', ''),
  k('cx_inv', '1/z', '\\frac{1}{#@}', 'مقلوب عدد مركب', 'inverse مقلوب'),
];
const constKeys: KeyDef[] = CONSTANTS.map((c) => ({ id: 'c_' + c.id, t: c.tex, ins: c.tex, tip: `${c.name} = ${c.value.toPrecision(10)} ${c.unit}`, kw: 'constant ثابت ' + c.en, kind: 'fn' as const }));
constKeys.unshift(k('c_pi', '\\pi', '\\pi', 'العدد π = 3.14159…', 'pi باي'), k('c_e', 'e', '\\exponentialE', 'عدد أويلر e = 2.71828…', 'euler'), k('c_i', 'i', '\\imaginaryI', 'الوحدة التخيلية', ''));

export const PANELS: Panel[] = [
  { id: 'fn', title: 'دوال', cols: 6, keys: fnKeys },
  { id: 'calculus', title: '∫ ∑ lim', cols: 4, keys: calculus },
  { id: 'matrix', title: 'مصفوفات', cols: 5, keys: matrix },
  { id: 'vec', title: 'متجهات', cols: 5, keys: vec },
  { id: 'complex', title: 'أعداد مركبة', cols: 5, keys: complex },
  { id: 'cmp', title: 'رموز وكسور', cols: 5, keys: cmp },
  { id: 'sets', title: 'مجموعات ومنطق', cols: 6, keys: sets },
  { id: 'stats', title: 'إحصاء واحتمال', cols: 4, keys: stats },
  { id: 'geo', title: 'هندسة', cols: 5, keys: geo },
  { id: 'greek', title: 'αβγ', cols: 7, keys: gk },
  { id: 'abc', title: 'abc', cols: 9, keys: latin },
  { id: 'consts', title: 'ثوابت وفيزياء/كيمياء', cols: 5, keys: constKeys },
];
export const ALL_KEYS: KeyDef[] = PANELS.flatMap((p) => p.keys);
export const KEY_BY_ID: Record<string, KeyDef> = Object.fromEntries(ALL_KEYS.map((x) => [x.id, x]));
export const DEFAULT_FREQUENT = ['sin', 'cos', 'tan', 'ln', 'log', 'int', 'ddx', 'sum', 'frac', 'sq', 'sup2', 'abs', 'm22', 'fact', 'ncr', 'pm'];
export const DEFAULT_PANEL_ORDER: string[] = PANELS.map((p) => p.id);
export function orderedPanels(order: string[]): Panel[] {
  if (!order || !order.length) return PANELS;
  const byId = new Map(PANELS.map((p) => [p.id, p]));
  const out: Panel[] = [];
  for (const id of order) { const p = byId.get(id); if (p) { out.push(p); byId.delete(id); } }
  for (const p of PANELS) if (byId.has(p.id)) out.push(p);
  return out;
}
