import { goto } from '../ui/nav';
import { ed } from '../ui/MathInput';
import { actions } from '../store';

export interface TourStep { target: string; text: string; before?: () => void }
export const TOURS: Record<string, { title: string; steps: TourStep[] }> = {
  intro: { title: 'جولة تعريفية سريعة', steps: [
    { target: 'display-card', text: 'هذه شاشة الإدخال الرياضية: الكسور والجذور والأس تظهر بالشكل الكتابي المعروف، ويمكنك تعديل أي موضع بالضغط عليه.', before: () => goto('calc') },
    { target: 'key-eq', text: 'اضغط «=» (أو Enter) لحساب النتيجة وحفظها في السجل. النتيجة الفورية تظهر أثناء الكتابة.' },
    { target: 'tab-fn', text: 'لوحات المفاتيح المتخصصة: دوال، تكامل ونهايات، مصفوفات، متجهات، مجموعات، إحصاء، حروف يونانية وثوابت.' },
    { target: 'btn-explain', text: 'زر «اشرح الحل» يعرض خطوات الحل بالتسلسل مع القوانين المستخدمة.' },
    { target: 'btn-assistant', text: 'اسأل «المساعدة الذكية» عن أي وظيفة أو رمز بلغتك الطبيعية.' },
    { target: 'nav-graph', text: 'للانتقال بين الأقسام: الرسم البياني، الجبر، التفاضل والتكامل، الجبر الخطي، الإحصاء والمزيد.' },
  ] },
  fraction: { title: 'كيف أكتب كسراً؟', steps: [
    { target: 'key-frac', text: '١) اضغط زر الكسر a/b. يظهر بسط ومقام فارغان.', before: () => { goto('calc'); window.dispatchEvent(new CustomEvent('kb:tab', { detail: 'main' })); } },
    { target: 'display-card', text: '٢) اكتب البسط، ثم انتقل إلى المقام بالسهم ▼ (أو ▲▼ على اللوحة).' },
    { target: 'key-up', text: '٣) هذا الزر ينقلك بين البسط والمقام والأس. بعد المقام اضغط ▶ للخروج من الكسر.' },
    { target: 'key-eq', text: '٤) اضغط = لتحصل على نتيجة دقيقة بصورة كسر وعشري.' },
  ] },
  sqrt: { title: 'الجذور والأسس', steps: [
    { target: 'key-sq', text: 'اضغط √ ثم اكتب ما تحت الجذر. للجذر النوني اضغط 2nd ثم ʸ√x.', before: () => { goto('calc'); window.dispatchEvent(new CustomEvent('kb:tab', { detail: 'main' })); } },
    { target: 'key-pow', text: 'للأس العام استخدم xʸ ثم اكتب الأس وبعدها ▶ للعودة للخط الرئيسي.' },
  ] },
  integral: { title: 'حساب تكامل', steps: [
    { target: 'tab-calculus', text: 'افتح لوحة ∫ ∑ lim.', before: () => { goto('calc'); window.dispatchEvent(new CustomEvent('kb:tab', { detail: 'calculus' })); } },
    { target: 'key-int', text: 'اضغط زر التكامل المحدد: اكتب الحد السفلي، ثم العلوي، ثم الدالة. لغير المحدد استخدم ∫ البسيطة.' },
    { target: 'display-card', text: 'اكتب الدالة (مثل x^2) ولا تحذف dx في النهاية. النتيجة تظهر فوراً.' },
  ] },
  derivative: { title: 'حساب مشتقة', steps: [
    { target: 'tab-calculus', text: 'افتح لوحة ∫ ∑ lim.', before: () => { goto('calc'); window.dispatchEvent(new CustomEvent('kb:tab', { detail: 'calculus' })); } },
    { target: 'key-ddx', text: 'اضغط d/dx ثم اكتب الدالة داخل القوسين. تظهر المشتقة رمزياً مع خطوات الحل عند الضغط على «اشرح الحل».' },
  ] },
  limit: { title: 'النهايات', steps: [
    { target: 'tab-calculus', text: 'افتح لوحة ∫ ∑ lim.', before: () => { goto('calc'); window.dispatchEvent(new CustomEvent('kb:tab', { detail: 'calculus' })); } },
    { target: 'key-lim', text: 'اضغط lim x→a ثم اكتب القيمة a والدالة. للنهاية من اليمين/اليسار أو عند اللانهاية استخدم الأزرار المجاورة.' },
  ] },
  sum: { title: 'المجاميع والمتسلسلات', steps: [
    { target: 'tab-calculus', text: 'افتح لوحة ∫ ∑ lim.', before: () => { goto('calc'); window.dispatchEvent(new CustomEvent('kb:tab', { detail: 'calculus' })); } },
    { target: 'key-sum', text: 'اضغط Σ: اكتب الحد الأدنى (مثل 1) ثم الأعلى (مثل 10) ثم حدّ الجمع مثل n^2. للمتسلسلة اللانهائية استخدم Σ مع ∞.' },
  ] },
  matrix: { title: 'إدخال مصفوفة', steps: [
    { target: 'tab-matrix', text: 'افتح لوحة المصفوفات.', before: () => { goto('calc'); window.dispatchEvent(new CustomEvent('kb:tab', { detail: 'matrix' })); } },
    { target: 'key-m22', text: 'اختر حجم المصفوفة (2×2 مثلاً) ثم عبّئ الخانات بالأسهم أو Tab.' },
    { target: 'key-addrow', text: 'ضع المؤشر داخل المصفوفة واضغط +صف / +عمود لتغيير الحجم. وللمعكوس أو المنقولة استخدم A⁻¹ و Aᵀ بعد المصفوفة.' },
  ] },
  angle: { title: 'الدرجات والراديان', steps: [
    { target: 'key-angle', text: 'هذا الزر يبدّل وحدة الزاوية: DEG درجات، RAD راديان، GRAD جراد. تؤثر على sin وcos وtan ومعكوساتها.', before: () => { goto('calc'); window.dispatchEvent(new CustomEvent('kb:tab', { detail: 'main' })); } },
  ] },
  solve: { title: 'حل معادلة', steps: [
    { target: 'display-card', text: 'اكتب المعادلة بإشارة = مثل 2x+3=7 أو x^2-5x+6=0 (استخدم زر = من لوحة «رموز وكسور»). الحل يظهر مع الخطوات.', before: () => { goto('calc'); window.dispatchEvent(new CustomEvent('kb:tab', { detail: 'cmp' })); } },
    { target: 'key-eq', text: 'لحل أنظمة ومتباينات ودراسة الدوال استخدم قسم «الجبر وحل المعادلات».' },
  ] },
  memory: { title: 'الذاكرة والمتغيرات', steps: [
    { target: 'key-M+', text: 'M+ تضيف نتيجتك الحالية إلى الذاكرة، M− تطرحها، MR تدرج M في التعبير، MC تمسحها.', before: () => { goto('calc'); window.dispatchEvent(new CustomEvent('kb:tab', { detail: 'main' })); } },
    { target: 'key-STO', text: 'STO تخزّن النتيجة في متغير (A…Y). وللتخزين المباشر اكتب A=5 ثم استخدم A في أي عملية.' },
  ] },
  graph: { title: 'رسم دالة', steps: [
    { target: 'nav-graph', text: 'افتح قسم الرسم البياني.', before: () => goto('graph') },
    { target: 'graph-input', text: 'اكتب الدالة مثل sin(x) أو x^2-3، ثم اضغط «أضف». حرّك الرسم بالسحب وكبّر بالقرصة أو العجلة.' },
  ] },
  history: { title: 'السجل', steps: [
    { target: 'nav-history', text: 'كل عملية تُحفظ تلقائياً. افتح السجل للبحث والتثبيت والنسخ والتعديل وإعادة الحساب.' },
  ] },
  units: { title: 'تحويل الوحدات', steps: [
    { target: 'nav-units', text: 'اختر الفئة ثم الوحدتين وأدخل القيمة؛ يتحقق المحول من توافق الأبعاد الفيزيائية.', before: () => goto('units') },
  ] },
  settings: { title: 'الإعدادات', steps: [
    { target: 'nav-settings', text: 'من هنا تغيّر المظهر والدقة والتنسيق والاختصارات والنسخ الاحتياطي.', before: () => goto('settings') },
  ] },
};
export const TOUR_LIST = Object.entries(TOURS).map(([id, t]) => ({ id, title: t.title }));

export interface KBEntry { id: string; kw: string; title: string; answer: string; tour?: string; example?: string; section?: string; ascii?: string }
export const KB: KBEntry[] = [
  { id: 'frac', kw: 'كسر كسور بسط مقام fraction frac a/b قسمة', title: 'كتابة الكسور', answer: 'اضغط زر a/b ثم اكتب البسط، وانتقل للمقام بالسهم ▼ (أو ▲▼). النتيجة تظهر كسراً دقيقاً مع صورته العشرية، ويمكن التبديل بزر S⇔D.', tour: 'fraction', example: '\\frac{3}{4}+\\frac{5}{6}' },
  { id: 'mixed', kw: 'كسر مختلط عدد كسري mixed number', title: 'الأعداد الكسرية المختلطة', answer: 'استخدم زر «عدد كسري مختلط» (لوحة رموز وكسور): يُدخل (عدد + كسر). وتعرض النتيجة صورة العدد المختلط تحت الكسر عند الإمكان.', example: '\\left(2+\\frac{1}{2}\\right)\\times3' },
  { id: 'sqrt', kw: 'جذر تربيعي جذور نوني تكعيبي sqrt root', title: 'الجذور', answer: 'زر √ للجذر التربيعي. للجذر النوني اضغط 2nd ثم ʸ√x واكتب الدليل أولاً. الجذور تُبسَّط تلقائياً (√8 = 2√2).', tour: 'sqrt', example: '\\sqrt{8}' },
  { id: 'power', kw: 'اس قوة اسس تربيع تكعيب power exponent', title: 'الأسس والقوى', answer: 'استخدم x² و xʸ؛ اكتب الأس ثم اضغط ▶ للعودة للخط الرئيسي. الأسس الكسرية والسالبة مدعومة.', example: '2^{10}' },
  { id: 'trig', kw: 'جيب جتا ظل مثلثية sin cos tan زاوية درجات راديان', title: 'الدوال المثلثية ووحدة الزاوية', answer: 'sin وcos وtan في الصف الأول، ومعكوساتها عبر 2nd. وحدة الزاوية الحالية تظهر على الزر DEG/RAD/GRAD؛ تأكد منها قبل الحساب. ويمكنك كتابة الدرجة صراحةً بعلامة °.', tour: 'angle', example: '\\sin\\left(30\\right)' },
  { id: 'angle', kw: 'درجات راديان جراد deg rad grad وحدة الزاوية', title: 'تبديل DEG / RAD / GRAD', answer: 'اضغط الزر المسمى DEG على اللوحة الرئيسية للتبديل بين الدرجات والراديان والجراد. 180° = π راديان = 200 جراد.', tour: 'angle' },
  { id: 'log', kw: 'لوغاريتم log ln طبيعي عشري اساس', title: 'اللوغاريتمات', answer: 'ln طبيعي (أساس e)، log عشري (أساس 10)، ولأي أساس استخدم log_b من لوحة «دوال»: اكتب الأساس ثم العدد. يُشترط أن يكون العدد > 0.', example: '\\log_{2}\\left(8\\right)' },
  { id: 'factorial', kw: 'مضروب عاملي factorial n! تباديل توافيق permutation combination nPr nCr', title: 'المضروب والتباديل والتوافيق', answer: 'n! لإيجاد المضروب (يُحسب بدقة كاملة حتى n=3000)، nPr للتباديل، nCr للتوافيق (أو \\binom).', example: '\\binom{10}{3}' },
  { id: 'percent', kw: 'نسبة مئوية percent % بالمئة', title: 'النسبة المئوية', answer: 'اكتب % بعد العدد: 50% = 0.5. وفي الجمع والطرح تُحسب النسبة من العدد الأول: 200+10% = 220. للمسائل المتقدمة استخدم أداة «النسب المئوية المتقدمة» في أدوات إضافية.', example: '200+10\\%', section: 'tools' },
  { id: 'integral', kw: 'تكامل integral انتجرال محدد غير محدد مشتقة عكسية', title: 'التكامل', answer: 'من لوحة ∫∑lim: التكامل المحدد (بالحدين) يُحسب بدقة عددية عالية ويُعطى دقيقاً عند توفر مشتقة عكسية نسبية؛ وغير المحدد يعطي مشتقة عكسية رمزية مُتحقَّقاً منها بالاشتقاق. للتكاملات المضاعفة والخطية استخدم قسم التفاضل والتكامل.', tour: 'integral', example: '\\int_{0}^{1}x^{2}dx', section: 'calculus' },
  { id: 'derivative', kw: 'مشتقة اشتقاق تفاضل derivative d/dx', title: 'المشتقات', answer: 'استخدم d/dx من لوحة ∫∑lim. المشتقة رمزية مع خطوات (قاعدة السلسلة والضرب والقسمة). للمشتقات الجزئية والتدرج وجاكوبي وهيسيان استخدم قسم التفاضل والتكامل.', tour: 'derivative', example: '\\frac{d}{dx}\\left(x^{3}\\sin\\left(x\\right)\\right)', section: 'calculus' },
  { id: 'limit', kw: 'نهاية نهايات limit lim اللانهاية يمين يسار', title: 'النهايات', answer: 'استخدم lim من لوحة ∫∑lim. تُحسب النهاية بالاستبدال المباشر إن كانت الدالة متصلة، وإلا عددياً من الجهتين مع كشف عدم الوجود واللانهاية.', tour: 'limit', example: '\\lim_{x\\to\\infty}\\frac{1}{x}' },
  { id: 'sum', kw: 'مجموع سيجما sigma sum متسلسلة مجاميع جداء product', title: 'المجاميع والمتسلسلات', answer: 'Σ للمجموع وΠ للجداء. المجاميع المنتهية الدقيقة تُحسب بالكسور؛ واللانهائية عددياً مع كشف التباعد. للاختبارات الكاملة استخدم قسم المتتاليات.', tour: 'sum', example: '\\sum_{n=1}^{10}n^{2}', section: 'discrete' },
  { id: 'matrix', kw: 'مصفوفة مصفوفات محدد معكوس منقولة matrix determinant inverse', title: 'المصفوفات', answer: 'اختر حجماً من لوحة المصفوفات وعبّئ الخانات. اكتب A^{-1} للمعكوس وA^{T} للمنقولة وdet للمحدد. للحذف الغاوسي وLU وQR والقيم الذاتية وSVD استخدم قسم الجبر الخطي.', tour: 'matrix', example: '\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}^{-1}', section: 'linalg' },
  { id: 'solve', kw: 'حل معادلة معادلات تربيعية خطية solve equation متباينة', title: 'حل المعادلات', answer: 'اكتب المعادلة مع إشارة = في الحاسبة (مثل x^2-5x+6=0) فتُحل رمزياً مع الخطوات. للأنظمة والمتباينات والمجال والمدى استخدم قسم الجبر. عند تعذّر الحل الرمزي تُستخدم طريقة عددية ويُنبَّه لذلك.', tour: 'solve', example: 'x^{2}-5x+6=0', section: 'algebra' },
  { id: 'systems', kw: 'نظام معادلات خطية غاوس جوردان systems', title: 'أنظمة المعادلات', answer: 'قسم الجبر ← «أنظمة المعادلات»: أدخل كل معادلة في سطر. الأنظمة الخطية تُحل بالحذف الغاوسي الدقيق مع الخطوات، وغير الخطية بالتعويض أو عددياً.', section: 'algebra' },
  { id: 'complex', kw: 'عدد مركب مركبة تخيلي i complex قطبي', title: 'الأعداد المركبة', answer: 'استخدم الزر i. عند ظهور i في التعبير تُفعّل الحسابات المركبة تلقائياً، وتظهر الصورة القطبية. قسم «الأعداد المركبة» يحوّل بين الصور ويحسب الجذور ودي موافر.', example: '\\left(1+2i\\right)\\left(3-i\\right)', section: 'complex' },
  { id: 'graph', kw: 'رسم بياني ارسم graph plot منحنى دالة', title: 'الرسم البياني', answer: 'افتح قسم الرسم البياني واكتب الدالة. تدعم الدوال ثنائية وثلاثية الأبعاد والقطبية والبارامترية والضمنية والمتباينات والحقول والكنتور مع منزلقات للمعاملات.', tour: 'graph', section: 'graph' },
  { id: 'stats', kw: 'احصاء متوسط وسيط انحراف تباين statistics mean std توزيع طبيعي انحدار', title: 'الإحصاء', answer: 'قسم الإحصاء: الإحصاء الوصفي، التوزيعات، الاختبارات (t,z,χ²,ANOVA)، الانحدار والارتباط. أدخل بياناتك مفصولة بمسافات أو فواصل.', section: 'stats' },
  { id: 'units', kw: 'وحدات تحويل unit convert متر كيلو درجة حرارة', title: 'تحويل الوحدات', answer: 'قسم «محول الوحدات» يحوّل أكثر من 25 فئة ويتحقق من توافق الأبعاد؛ كما يقبل تعابير مثل 90 km/h إلى m/s.', tour: 'units', section: 'units' },
  { id: 'memory', kw: 'ذاكرة M+ M- MR MC متغيرات تخزين STO', title: 'الذاكرة والمتغيرات', answer: 'M+ و M− و MR و MC للذاكرة. STO لتخزين النتيجة في متغير، أو اكتب A=5. Ans هي آخر نتيجة. كل ذلك يُحفظ محلياً.', tour: 'memory' },
  { id: 'history', kw: 'سجل history عمليات سابقة بحث تثبيت مفضلة', title: 'السجل', answer: 'تُحفظ كل عملية تلقائياً. من قسم «السجل والذاكرة» يمكنك البحث والتثبيت والمفضلة وحذف مجموعة وحفظ جلسات.', tour: 'history', section: 'history' },
  { id: 'edit', kw: 'تعديل مؤشر تحديد حذف تراجع undo redo', title: 'تعديل التعبير', answer: 'اضغط في أي موضع داخل الشاشة لوضع المؤشر، استخدم ◀ ▶ ▲▼ للتنقل، واسحب أو Shift+الأسهم للتحديد ثم اكتب لاستبدال المحدد. زرّا التراجع والإعادة على اللوحة، وAC يمكن التراجع عنه.' },
  { id: 'exact', kw: 'دقيق تقريبي exact approx كسر عشري دقة', title: 'النتيجة الدقيقة والتقريبية', answer: 'الشارة تحت النتيجة توضح نوعها: «دقيق =» حساب بالكسور والجذور، «تقريبي ≈» حساب عددي. غيّر الدقة (حتى 100 خانة) من الإعدادات، وبدّل العرض بزر S⇔D.' },
  { id: 'precision', kw: 'دقة خانات عشرية منازل تقريب precision decimals', title: 'ضبط الدقة', answer: 'الإعدادات ← الإعدادات الحسابية: الدقة (15–100 خانة)، عدد المنازل الثابت، الترميز العلمي أو الهندسي، الفاصل العشري، وطريقة التقريب.' },
  { id: 'error', kw: 'خطأ error قسمة على صفر NaN لانهاية مجال', title: 'فهم رسائل الأخطاء', answer: 'تظهر رسالة تحت الشاشة تبيّن السبب والموضع، مع زر تصحيح مقترح لا يُطبَّق إلا بموافقتك. التعبير غير المكتمل يظهر كانتظار وليس كخطأ.' },
  { id: 'explain', kw: 'اشرح الحل خطوات شرح steps', title: 'اشرح الحل', answer: 'زر «اشرح الحل» يعرض الاختزال بحسب ترتيب العمليات، وللمشتقات والتكاملات والمعادلات يعرض القوانين المستخدمة بالتسلسل.', tour: 'intro' },
  { id: 'const', kw: 'ثوابت constant فيزيائية سرعة الضوء بلانك افوجادرو', title: 'الثوابت العلمية', answer: 'لوحة «ثوابت» في لوحة المفاتيح أو قسم الثوابت العلمية (CODATA 2022): الاسم والرمز والقيمة والوحدة وعدم اليقين والمصدر. يمكن إدراجها في أي عملية.', section: 'constants' },
  { id: 'chem', kw: 'كيمياء كتلة مولية موازنة معادلة ph جدول دوري', title: 'الكيمياء', answer: 'قسم الكيمياء: الكتلة المولية من الصيغة، موازنة المعادلات، الستوكيومترية، pH، قوانين الغازات، الاتزان والحركية وجدول دوري كامل.', section: 'chem' },
  { id: 'physics', kw: 'فيزياء قوة طاقة سرعة دوائر كهربائية هندسة physics', title: 'الفيزياء والهندسة', answer: 'قسم الفيزياء والهندسة: اختر القانون، أدخل المعلومات واترك المجهول فارغاً فيُحل تلقائياً. يتضمن أيضاً أدوات الاستاتيكا ومقاومة المواد والدوائر.', section: 'physics' },
  { id: 'offline', kw: 'انترنت offline تثبيت pwa بدون اتصال', title: 'العمل دون إنترنت والتثبيت', answer: 'التطبيق يخزّن كل شيء محلياً بعد أول فتح. لتثبيته: من المتصفح اختر «تثبيت التطبيق / إضافة إلى الشاشة الرئيسية». حالة الاتصال والتخزين تظهر في «حول التطبيق».', section: 'about' },
  { id: 'shortcuts', kw: 'اختصارات لوحة المفاتيح shortcuts keyboard', title: 'اختصارات لوحة المفاتيح', answer: 'Enter للحساب. Ctrl+Z تراجع. Ctrl+H السجل. F1 المساعدة. Ctrl+D تبديل الزاوية. Ctrl+K بحث. ويمكن تخصيصها من الإعدادات ← الاختصارات.', section: 'settings' },
  { id: 'sets', kw: 'مجموعات اتحاد تقاطع منطق set union logic', title: 'المجموعات والمنطق', answer: 'لوحة «مجموعات ومنطق»: اكتب {1,2,3} ∪ {3,4} للحصول على {1,2,3,4}. العمليات المنطقية ∧ ∨ ¬ ⊕ ⇒ ⇔ تعمل على true/false (⊤ ⊥). ولجداول الحقيقة استخدم قسم المتتاليات والمتقطعة.', example: '\\left\\lbrace1,2,3\\right\\rbrace\\cup\\left\\lbrace3,4\\right\\rbrace', section: 'discrete' },
  { id: 'vector', kw: 'متجه ضرب قياسي اتجاهي زاوية vector dot cross', title: 'المتجهات', answer: 'أدخل المتجه كعمود أو كـ (a,b,c) واستخدم cross وdot وangle ونظيم. وللمستقيمات والمستويات والقطوع استخدم قسم المتجهات والهندسة.', section: 'geometry' },
  { id: 'cases', kw: 'دالة معرفة على فترات piecewise cases', title: 'الدوال المعرّفة على فترات', answer: 'زر cases في لوحة «رموز وكسور»: اكتب في كل سطر القيمة ثم & ثم الشرط (مثل x<0). تُحسب بعد تعريف x كمتغير، أو تُرسم في قسم الرسم.', section: 'graph' },
  { id: 'define', kw: 'تعريف دالة function define f(x) متغير', title: 'تعريف دالة أو متغير', answer: 'اكتب f(x)=x^2 ثم =، وبعدها استدعِ f(3). وللمتغيرات اكتب A=5. تُحفظ دائماً محلياً.', example: 'f\\left(x\\right)=x^{2}' },
  { id: 'special', kw: 'غاما بيتا بيسل خطأ erf gamma beta bessel دوال خاصة', title: 'الدوال الخاصة', answer: 'لوحة «دوال» تتضمن Γ، B، erf، erfc، دوال بيسل Jₙ Yₙ Iₙ Kₙ، Si، Ci، Ei، li، ζ، ψ وأعداد فيبوناتشي.', example: '\\Gamma\\left(5\\right)' },
];

export function sectionHelp(section: string): { intro: string; tips: string[]; examples: { label: string; latex?: string; tool?: string }[] } {
  const H: Record<string, any> = {
    calc: { intro: 'الحاسبة الرئيسية: إدخال رياضي طبيعي، نتائج دقيقة وتقريبية، ذاكرة ومتغيرات.', tips: ['اضغط على أي موضع داخل التعبير لتعديله دون إعادة الكتابة.', 'استخدم تبويبات لوحة المفاتيح للدوال والتكامل والمصفوفات.', 'أي خطأ يُشرح مع اقتراح تصحيح لا يُطبَّق إلا بموافقتك.'], examples: [{ label: 'كسر دقيق', latex: '\\frac{3}{4}+\\frac{5}{6}' }, { label: 'جذر مبسّط', latex: '\\sqrt{50}' }, { label: 'تكامل', latex: '\\int_{0}^{1}x^{2}dx' }, { label: 'معادلة', latex: 'x^{2}-5x+6=0' }] },
    graph: { intro: 'ارسم دوالاً بمختلف الأنواع وتفاعل معها.', tips: ['اسحب للتحريك، واستخدم القرصة أو العجلة للتكبير.', 'المس المنحنى لإظهار الإحداثيات.', 'استخدم المنزلقات لتغيير a,b,c,d مباشرة.'], examples: [{ label: 'sin(x)' }] },
    algebra: { intro: 'تبسيط وتحليل وحل معادلات وأنظمة ومتباينات ودراسة الدوال.', tips: ['استخدم صيغة الإدخال: x^2+3x، sqrt(x)، sin(x)، pi.', 'الحلول الدقيقة تُميَّز عن التقريبية بشارة واضحة.'], examples: [] },
    calculus: { intro: 'مشتقات وتكاملات ونهايات ومتسلسلات ومعادلات تفاضلية.', tips: ['الاشتقاق رمزي مع خطوات.', 'التكامل يجرّب مشتقة عكسية ويتحقق منها ثم يرجع للعددي.'], examples: [] },
    linalg: { intro: 'مصفوفات: كل صف في سطر والعناصر مفصولة بمسافات.', tips: ['الحساب بالكسور الدقيقة عند كون العناصر نسبية.', 'جرّب الحذف الغاوسي لرؤية الخطوات.'], examples: [] },
  };
  return H[section] || { intro: 'أدوات هذا القسم تقبل أمثلة جاهزة: اضغط «مثال» ثم «احسب».', tips: ['كل أداة تتضمن أمثلة قابلة للتجربة.', 'اسأل المساعدة الذكية عن أي مصطلح.'], examples: [] };
}
export const applyExample = (latex: string) => { goto('calc'); setTimeout(() => ed.set(latex), 80); };
export const enableComplex = () => actions.set({ complexMode: true });
