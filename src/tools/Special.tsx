import { useMemo, useState } from 'react';
import { ToolSection } from '../ui/ToolSection';
import { Blocks, type Block } from '../ui/Blocks';
import { Tex } from '../ui/Tex';
import { Icon } from '../ui/Icon';
import { ELEMENTS, CAT_COLORS, parseFormula, molarMass, type El } from '../data/elements';
import { CONSTANTS, CATS, CONST_VERSION } from '../data/constants';
import { actions, toast, useStore } from '../store';
import { copyText, download } from '../ui/feedback';
import { sendToCalc } from '../ui/nav';
import { solveEquation, evalStr, substituteSym, isolateFor } from '../engine/symbolic';
import { UserErr, type SectionDef } from './types';
import { num, list, nm, tx, pl, R, qmat, texQ, nullspaceQ, fnOf, parseExpr } from './util';
import * as X from '../engine/exact';
import type { PlotSpec } from '../ui/PlotView';

// ================= قوانين (حل المجهول تلقائياً) =================
interface Law { id: string; cat: string; name: string; tex: string; eq: string; vars: [string, string, string][]; note?: string }
const L = (cat: string, name: string, tex: string, eq: string, vars: [string, string, string][], note?: string): Law => ({ id: cat + name, cat, name, tex, eq, vars, note });
const PHYS: Law[] = [
  L('الحركة', 'السرعة المنتظمة', 'v=\\frac{d}{t}', 'v = d/t', [['v', 'السرعة', 'm/s'], ['d', 'المسافة', 'm'], ['t', 'الزمن', 's']]),
  L('الحركة', 'السرعة النهائية', 'v=u+at', 'v = u + a*t', [['v', 'السرعة النهائية', 'm/s'], ['u', 'السرعة الابتدائية', 'm/s'], ['a', 'التسارع', 'm/s²'], ['t', 'الزمن', 's']]),
  L('الحركة', 'الإزاحة', 's=ut+\\tfrac12at^2', 's = u*t + a*t^2/2', [['s', 'الإزاحة', 'm'], ['u', 'السرعة الابتدائية', 'm/s'], ['a', 'التسارع', 'm/s²'], ['t', 'الزمن', 's']]),
  L('الحركة', 'معادلة السرعة والإزاحة', 'v^2=u^2+2as', 'v^2 = u^2 + 2*a*s', [['v', 'السرعة النهائية', 'm/s'], ['u', 'السرعة الابتدائية', 'm/s'], ['a', 'التسارع', 'm/s²'], ['s', 'الإزاحة', 'm']], 'قد تعطي قيمتين (±) فاختر الموافقة للمسألة'),
  L('الحركة', 'السقوط الحر', 'h=\\tfrac12gt^2', 'h = g*t^2/2', [['h', 'الارتفاع', 'm'], ['g', 'تسارع الجاذبية', 'm/s²'], ['t', 'الزمن', 's']]),
  L('الحركة', 'الحركة الدائرية: التسارع المركزي', 'a_c=\\frac{v^2}{r}', 'a_c = v^2/r', [['a_c', 'التسارع المركزي', 'm/s²'], ['v', 'السرعة', 'm/s'], ['r', 'نصف القطر', 'm']]),
  L('الحركة', 'السرعة الزاوية', 'v=\\omega r', 'v = omega*r', [['v', 'السرعة الخطية', 'm/s'], ['omega', 'السرعة الزاوية ω', 'rad/s'], ['r', 'نصف القطر', 'm']]),
  L('القوى والطاقة', 'قانون نيوتن الثاني', 'F=ma', 'F = m*a', [['F', 'القوة', 'N'], ['m', 'الكتلة', 'kg'], ['a', 'التسارع', 'm/s²']]),
  L('القوى والطاقة', 'الوزن', 'W=mg', 'W = m*g', [['W', 'الوزن', 'N'], ['m', 'الكتلة', 'kg'], ['g', 'تسارع الجاذبية', 'm/s²']]),
  L('القوى والطاقة', 'الاحتكاك', 'f=\\mu N', 'f = mu*N', [['f', 'قوة الاحتكاك', 'N'], ['mu', 'معامل الاحتكاك μ', ''], ['N', 'القوة العمودية', 'N']]),
  L('القوى والطاقة', 'الشغل', 'W=Fd\\cos\\theta', 'W = F*d*cos(theta)', [['W', 'الشغل', 'J'], ['F', 'القوة', 'N'], ['d', 'الإزاحة', 'm'], ['theta', 'الزاوية θ (راديان)', 'rad']]),
  L('القوى والطاقة', 'الطاقة الحركية', 'E_k=\\tfrac12mv^2', 'E_k = m*v^2/2', [['E_k', 'الطاقة الحركية', 'J'], ['m', 'الكتلة', 'kg'], ['v', 'السرعة', 'm/s']]),
  L('القوى والطاقة', 'طاقة الوضع', 'E_p=mgh', 'E_p = m*g*h', [['E_p', 'طاقة الوضع', 'J'], ['m', 'الكتلة', 'kg'], ['g', 'تسارع الجاذبية', 'm/s²'], ['h', 'الارتفاع', 'm']]),
  L('القوى والطاقة', 'القدرة', 'P=\\frac{W}{t}', 'P = W/t', [['P', 'القدرة', 'W'], ['W', 'الشغل', 'J'], ['t', 'الزمن', 's']]),
  L('القوى والطاقة', 'الزخم', 'p=mv', 'p = m*v', [['p', 'الزخم', 'kg·m/s'], ['m', 'الكتلة', 'kg'], ['v', 'السرعة', 'm/s']]),
  L('القوى والطاقة', 'الدفع', 'J=F\\Delta t=\\Delta p', 'J = F*dt', [['J', 'الدفع', 'N·s'], ['F', 'القوة', 'N'], ['dt', 'زمن التأثير', 's']]),
  L('القوى والطاقة', 'العزم', '\\tau=rF\\sin\\theta', 'tau = r*F*sin(theta)', [['tau', 'العزم', 'N·m'], ['r', 'ذراع القوة', 'm'], ['F', 'القوة', 'N'], ['theta', 'الزاوية (راديان)', 'rad']]),
  L('القوى والطاقة', 'طاقة الدوران', 'E=\\tfrac12I\\omega^2', 'E = I*omega^2/2', [['E', 'الطاقة', 'J'], ['I', 'عزم القصور', 'kg·m²'], ['omega', 'السرعة الزاوية', 'rad/s']]),
  L('الجاذبية', 'قانون الجذب العام', 'F=G\\frac{m_1m_2}{r^2}', 'F = 6.6743e-11*m1*m2/r^2', [['F', 'قوة الجذب', 'N'], ['m1', 'الكتلة 1', 'kg'], ['m2', 'الكتلة 2', 'kg'], ['r', 'المسافة', 'm']], 'G = 6.6743×10⁻¹¹'),
  L('الجاذبية', 'سرعة الإفلات', 'v=\\sqrt{\\frac{2GM}{r}}', 'v = sqrt(2*6.6743e-11*M/r)', [['v', 'سرعة الإفلات', 'm/s'], ['M', 'كتلة الجرم', 'kg'], ['r', 'نصف القطر', 'm']]),
  L('الجاذبية', 'قانون كبلر الثالث', 'T^2=\\frac{4\\pi^2r^3}{GM}', 'T^2 = 4*pi^2*r^3/(6.6743e-11*M)', [['T', 'الزمن الدوري', 's'], ['r', 'نصف المحور', 'm'], ['M', 'الكتلة المركزية', 'kg']]),
  L('الموائع', 'الضغط', 'P=\\frac{F}{A}', 'P = F/A', [['P', 'الضغط', 'Pa'], ['F', 'القوة', 'N'], ['A', 'المساحة', 'm²']]),
  L('الموائع', 'الضغط الهيدروستاتيكي', 'P=\\rho g h', 'P = rho*g*h', [['P', 'الضغط', 'Pa'], ['rho', 'الكثافة ρ', 'kg/m³'], ['g', 'الجاذبية', 'm/s²'], ['h', 'العمق', 'm']]),
  L('الموائع', 'قوة الطفو', 'F_b=\\rho Vg', 'F_b = rho*V*g', [['F_b', 'قوة الطفو', 'N'], ['rho', 'كثافة المائع', 'kg/m³'], ['V', 'الحجم المزاح', 'm³'], ['g', 'الجاذبية', 'm/s²']]),
  L('الموائع', 'معادلة الاستمرارية', 'A_1v_1=A_2v_2', 'A1*v1 = A2*v2', [['A1', 'المساحة 1', 'm²'], ['v1', 'السرعة 1', 'm/s'], ['A2', 'المساحة 2', 'm²'], ['v2', 'السرعة 2', 'm/s']]),
  L('الموائع', 'معادلة برنولي', 'P_1+\\tfrac12\\rho v_1^2+\\rho gh_1=P_2+\\tfrac12\\rho v_2^2+\\rho gh_2', 'P1 + rho*v1^2/2 + rho*9.80665*h1 = P2 + rho*v2^2/2 + rho*9.80665*h2', [['P1', 'الضغط 1', 'Pa'], ['v1', 'السرعة 1', 'm/s'], ['h1', 'الارتفاع 1', 'm'], ['P2', 'الضغط 2', 'Pa'], ['v2', 'السرعة 2', 'm/s'], ['h2', 'الارتفاع 2', 'm'], ['rho', 'الكثافة', 'kg/m³']], 'g = 9.80665'),
  L('الحرارة', 'الغاز المثالي', 'PV=nRT', 'P*V = n*8.314462618*T', [['P', 'الضغط', 'Pa'], ['V', 'الحجم', 'm³'], ['n', 'عدد المولات', 'mol'], ['T', 'درجة الحرارة', 'K']], 'R = 8.314462618 J/(mol·K)'),
  L('الحرارة', 'الحرارة النوعية', 'Q=mc\\Delta T', 'Q = m*c*dT', [['Q', 'الحرارة', 'J'], ['m', 'الكتلة', 'kg'], ['c', 'الحرارة النوعية', 'J/(kg·K)'], ['dT', 'تغير الحرارة', 'K']]),
  L('الحرارة', 'الحرارة الكامنة', 'Q=mL', 'Q = m*L', [['Q', 'الحرارة', 'J'], ['m', 'الكتلة', 'kg'], ['L', 'الحرارة الكامنة', 'J/kg']]),
  L('الحرارة', 'كفاءة كارنو', '\\eta=1-\\frac{T_c}{T_h}', 'eta = 1 - Tc/Th', [['eta', 'الكفاءة', ''], ['Tc', 'الخزان البارد', 'K'], ['Th', 'الخزان الساخن', 'K']]),
  L('الحرارة', 'التوصيل الحراري', 'H=\\frac{kA\\Delta T}{d}', 'H = k*A*dT/d', [['H', 'معدل انتقال الحرارة', 'W'], ['k', 'الموصلية', 'W/(m·K)'], ['A', 'المساحة', 'm²'], ['dT', 'فرق الحرارة', 'K'], ['d', 'السمك', 'm']]),
  L('الاهتزاز والموجات', 'الدوري لنابض', 'T=2\\pi\\sqrt{\\frac{m}{k}}', 'T = 2*pi*sqrt(m/k)', [['T', 'الزمن الدوري', 's'], ['m', 'الكتلة', 'kg'], ['k', 'ثابت النابض', 'N/m']]),
  L('الاهتزاز والموجات', 'البندول البسيط', 'T=2\\pi\\sqrt{\\frac{L}{g}}', 'T = 2*pi*sqrt(L/g)', [['T', 'الزمن الدوري', 's'], ['L', 'الطول', 'm'], ['g', 'الجاذبية', 'm/s²']]),
  L('الاهتزاز والموجات', 'سرعة الموجة', 'v=f\\lambda', 'v = f*lambda', [['v', 'السرعة', 'm/s'], ['f', 'التردد', 'Hz'], ['lambda', 'الطول الموجي λ', 'm']]),
  L('الاهتزاز والموجات', 'دوبلر (مصدر متحرك نحو المراقب)', "f'=f\\frac{v}{v-v_s}", 'fo = f*v/(v - vs)', [['fo', 'التردد المُلاحَظ', 'Hz'], ['f', 'تردد المصدر', 'Hz'], ['v', 'سرعة الصوت', 'm/s'], ['vs', 'سرعة المصدر', 'm/s']]),
  L('الكهرباء', 'قانون أوم', 'V=IR', 'V = I*R', [['V', 'الجهد', 'V'], ['I', 'التيار', 'A'], ['R', 'المقاومة', 'Ω']]),
  L('الكهرباء', 'القدرة الكهربائية', 'P=VI', 'P = V*I', [['P', 'القدرة', 'W'], ['V', 'الجهد', 'V'], ['I', 'التيار', 'A']]),
  L('الكهرباء', 'قانون كولوم', 'F=k\\frac{q_1q_2}{r^2}', 'F = 8.9875517862e9*q1*q2/r^2', [['F', 'القوة', 'N'], ['q1', 'الشحنة 1', 'C'], ['q2', 'الشحنة 2', 'C'], ['r', 'المسافة', 'm']]),
  L('الكهرباء', 'المجال الكهربائي', 'E=\\frac{F}{q}', 'E = F/q', [['E', 'المجال', 'N/C'], ['F', 'القوة', 'N'], ['q', 'الشحنة', 'C']]),
  L('الكهرباء', 'سعة المكثف', 'C=\\frac{Q}{V}', 'C = Q/V', [['C', 'السعة', 'F'], ['Q', 'الشحنة', 'C'], ['V', 'الجهد', 'V']]),
  L('الكهرباء', 'طاقة المكثف', 'E=\\tfrac12CV^2', 'E = C*V^2/2', [['E', 'الطاقة', 'J'], ['C', 'السعة', 'F'], ['V', 'الجهد', 'V']]),
  L('الكهرباء', 'ثابت زمن RC', '\\tau=RC', 'tau = R*C', [['tau', 'ثابت الزمن', 's'], ['R', 'المقاومة', 'Ω'], ['C', 'السعة', 'F']]),
  L('الكهرباء', 'الرنين RLC', 'f_0=\\frac{1}{2\\pi\\sqrt{LC}}', 'f0 = 1/(2*pi*sqrt(L*C))', [['f0', 'تردد الرنين', 'Hz'], ['L', 'الحث', 'H'], ['C', 'السعة', 'F']]),
  L('الكهرباء', 'القوة المغناطيسية على شحنة', 'F=qvB\\sin\\theta', 'F = q*v*B*sin(theta)', [['F', 'القوة', 'N'], ['q', 'الشحنة', 'C'], ['v', 'السرعة', 'm/s'], ['B', 'المجال المغناطيسي', 'T'], ['theta', 'الزاوية (راديان)', 'rad']]),
  L('الكهرباء', 'القوة الدافعة الحثية', '\\varepsilon=-N\\frac{\\Delta\\Phi}{\\Delta t}', 'emf = N*dPhi/dt', [['emf', 'القوة الدافعة (بالقيمة المطلقة)', 'V'], ['N', 'عدد اللفات', ''], ['dPhi', 'تغير التدفق', 'Wb'], ['dt', 'الزمن', 's']]),
  L('البصريات', 'قانون سنل', 'n_1\\sin\\theta_1=n_2\\sin\\theta_2', 'n1*sin(t1) = n2*sin(t2)', [['n1', 'معامل الانكسار 1', ''], ['t1', 'زاوية السقوط (راديان)', 'rad'], ['n2', 'معامل الانكسار 2', ''], ['t2', 'زاوية الانكسار (راديان)', 'rad']]),
  L('البصريات', 'معادلة العدسة الرقيقة', '\\frac1f=\\frac1{d_o}+\\frac1{d_i}', '1/f = 1/do + 1/di', [['f', 'البعد البؤري', 'm'], ['do', 'بعد الجسم', 'm'], ['di', 'بعد الصورة', 'm']]),
  L('الفيزياء الحديثة', 'طاقة الفوتون', 'E=hf', 'E = 6.62607015e-34*f', [['E', 'الطاقة', 'J'], ['f', 'التردد', 'Hz']]),
  L('الفيزياء الحديثة', 'طول موجة دي برولي', '\\lambda=\\frac{h}{mv}', 'lambda = 6.62607015e-34/(m*v)', [['lambda', 'الطول الموجي', 'm'], ['m', 'الكتلة', 'kg'], ['v', 'السرعة', 'm/s']]),
  L('الفيزياء الحديثة', 'التكافؤ كتلة-طاقة', 'E=mc^2', 'E = m*299792458^2', [['E', 'الطاقة', 'J'], ['m', 'الكتلة', 'kg']]),
  L('الفيزياء الحديثة', 'تمدد الزمن النسبي', '\\Delta t=\\frac{\\Delta t_0}{\\sqrt{1-v^2/c^2}}', 'dt = dt0/sqrt(1 - v^2/299792458^2)', [['dt', 'الزمن المقاس', 's'], ['dt0', 'الزمن الذاتي', 's'], ['v', 'السرعة النسبية', 'm/s']]),
  L('الفيزياء الحديثة', 'انكماش الطول', 'L=L_0\\sqrt{1-v^2/c^2}', 'Lr = L0*sqrt(1 - v^2/299792458^2)', [['Lr', 'الطول المقاس', 'm'], ['L0', 'الطول الذاتي', 'm'], ['v', 'السرعة', 'm/s']]),
  L('الفيزياء الحديثة', 'مستويات طاقة الهيدروجين (eV)', 'E_n=-\\frac{13.6057}{n^2}', 'E = -13.605693123/n^2', [['E', 'الطاقة', 'eV'], ['n', 'العدد الكمي الرئيس', '']]),
  L('الفيزياء الحديثة', 'جسيم في صندوق (طاقة المستوى n)', 'E_n=\\frac{n^2h^2}{8mL^2}', 'E = n^2*(6.62607015e-34)^2/(8*m*L^2)', [['E', 'الطاقة', 'J'], ['n', 'المستوى', ''], ['m', 'الكتلة', 'kg'], ['L', 'عرض الصندوق', 'm']]),
  L('الفيزياء الحديثة', 'مبدأ عدم اليقين (الحد الأدنى)', '\\Delta x\\Delta p\\ge\\frac{\\hbar}{2}', 'dx*dp = 1.054571817e-34/2', [['dx', 'عدم اليقين في الموضع', 'm'], ['dp', 'عدم اليقين في الزخم', 'kg·m/s']]),
];
const ENG: Law[] = [
  L('مقاومة المواد', 'الإجهاد العمودي', '\\sigma=\\frac{F}{A}', 'sigma = F/A', [['sigma', 'الإجهاد', 'Pa'], ['F', 'القوة', 'N'], ['A', 'المساحة', 'm²']]),
  L('مقاومة المواد', 'الانفعال', '\\varepsilon=\\frac{\\Delta L}{L}', 'eps = dL/L0', [['eps', 'الانفعال', ''], ['dL', 'التغير في الطول', 'm'], ['L0', 'الطول الأصلي', 'm']]),
  L('مقاومة المواد', 'قانون هوك (معامل يونغ)', '\\sigma=E\\varepsilon', 'sigma = E*eps', [['sigma', 'الإجهاد', 'Pa'], ['E', 'معامل المرونة', 'Pa'], ['eps', 'الانفعال', '']]),
  L('مقاومة المواد', 'الاستطالة المحورية', '\\delta=\\frac{PL}{AE}', 'delta = P*L/(A*E)', [['delta', 'الاستطالة', 'm'], ['P', 'الحمل', 'N'], ['L', 'الطول', 'm'], ['A', 'المساحة', 'm²'], ['E', 'معامل المرونة', 'Pa']]),
  L('مقاومة المواد', 'إجهاد الانحناء', '\\sigma=\\frac{My}{I}', 'sigma = M*y/I', [['sigma', 'الإجهاد', 'Pa'], ['M', 'عزم الانحناء', 'N·m'], ['y', 'البعد عن المحور المحايد', 'm'], ['I', 'عزم القصور المساحي', 'm⁴']]),
  L('مقاومة المواد', 'إجهاد الالتواء', '\\tau=\\frac{Tr}{J}', 'tau = T*r/J', [['tau', 'إجهاد القص', 'Pa'], ['T', 'عزم الالتواء', 'N·m'], ['r', 'نصف القطر', 'm'], ['J', 'العزم القطبي', 'm⁴']]),
  L('مقاومة المواد', 'حمل أويلر الحرج للانبعاج', 'P_{cr}=\\frac{\\pi^2EI}{(KL)^2}', 'Pcr = pi^2*E*I/(K*L)^2', [['Pcr', 'الحمل الحرج', 'N'], ['E', 'معامل المرونة', 'Pa'], ['I', 'عزم القصور', 'm⁴'], ['K', 'معامل الطول الفعال', ''], ['L', 'الطول', 'm']]),
  L('مقاومة المواد', 'أقصى عزم لكمرة بسيطة بحمل منتظم', 'M=\\frac{wL^2}{8}', 'M = w*L^2/8', [['M', 'العزم الأقصى', 'N·m'], ['w', 'الحمل الموزع', 'N/m'], ['L', 'البحر', 'm']]),
  L('مقاومة المواد', 'أقصى هبوط لكمرة بسيطة بحمل منتظم', '\\delta=\\frac{5wL^4}{384EI}', 'delta = 5*w*L^4/(384*E*I)', [['delta', 'الهبوط', 'm'], ['w', 'الحمل الموزع', 'N/m'], ['L', 'البحر', 'm'], ['E', 'معامل المرونة', 'Pa'], ['I', 'عزم القصور', 'm⁴']]),
  L('مقاومة المواد', 'أقصى هبوط لكمرة بحمل مركزي', '\\delta=\\frac{PL^3}{48EI}', 'delta = P*L^3/(48*E*I)', [['delta', 'الهبوط', 'm'], ['P', 'الحمل المركزي', 'N'], ['L', 'البحر', 'm'], ['E', 'معامل المرونة', 'Pa'], ['I', 'عزم القصور', 'm⁴']]),
  L('كهربائية وإلكترونيات', 'مقسم الجهد', 'V_{out}=V_{in}\\frac{R_2}{R_1+R_2}', 'Vout = Vin*R2/(R1+R2)', [['Vout', 'جهد الخرج', 'V'], ['Vin', 'جهد الدخل', 'V'], ['R1', 'المقاومة 1', 'Ω'], ['R2', 'المقاومة 2', 'Ω']]),
  L('كهربائية وإلكترونيات', 'تردد القطع لمرشح RC', 'f_c=\\frac{1}{2\\pi RC}', 'fc = 1/(2*pi*R*C)', [['fc', 'تردد القطع', 'Hz'], ['R', 'المقاومة', 'Ω'], ['C', 'السعة', 'F']]),
  L('كهربائية وإلكترونيات', 'ممانعة المكثف', 'X_C=\\frac{1}{2\\pi fC}', 'Xc = 1/(2*pi*f*C)', [['Xc', 'المفاعلة السعوية', 'Ω'], ['f', 'التردد', 'Hz'], ['C', 'السعة', 'F']]),
  L('كهربائية وإلكترونيات', 'ممانعة الملف', 'X_L=2\\pi fL', 'Xl = 2*pi*f*L', [['Xl', 'المفاعلة الحثية', 'Ω'], ['f', 'التردد', 'Hz'], ['L', 'الحث', 'H']]),
  L('كهربائية وإلكترونيات', 'الممانعة الكلية لدائرة RLC متوالية', 'Z=\\sqrt{R^2+(X_L-X_C)^2}', 'Z = sqrt(R^2 + (Xl-Xc)^2)', [['Z', 'الممانعة', 'Ω'], ['R', 'المقاومة', 'Ω'], ['Xl', 'المفاعلة الحثية', 'Ω'], ['Xc', 'المفاعلة السعوية', 'Ω']]),
  L('كهربائية وإلكترونيات', 'القدرة ثلاثية الأطوار', 'P=\\sqrt3V_LI_L\\cos\\varphi', 'P = sqrt(3)*VL*IL*pf', [['P', 'القدرة الفعلية', 'W'], ['VL', 'جهد الخط', 'V'], ['IL', 'تيار الخط', 'A'], ['pf', 'معامل القدرة', '']]),
  L('كهربائية وإلكترونيات', 'نسبة التحويل للمحول', '\\frac{V_1}{V_2}=\\frac{N_1}{N_2}', 'V1/V2 = N1/N2', [['V1', 'جهد الابتدائي', 'V'], ['V2', 'جهد الثانوي', 'V'], ['N1', 'لفات الابتدائي', ''], ['N2', 'لفات الثانوي', '']]),
  L('كهربائية وإلكترونيات', 'مقاومة LED التسلسلية', 'R=\\frac{V_s-V_f}{I}', 'R = (Vs - Vf)/I', [['R', 'المقاومة', 'Ω'], ['Vs', 'جهد المصدر', 'V'], ['Vf', 'جهد LED الأمامي', 'V'], ['I', 'التيار', 'A']]),
  L('كهربائية وإلكترونيات', 'كسب المضخم العاكس', 'A_v=-\\frac{R_f}{R_{in}}', 'Av = -Rf/Rin', [['Av', 'الكسب', ''], ['Rf', 'مقاومة التغذية الراجعة', 'Ω'], ['Rin', 'مقاومة الدخل', 'Ω']]),
  L('ميكانيكية', 'القدرة من العزم والسرعة', 'P=T\\omega=\\frac{2\\pi NT}{60}', 'P = 2*pi*N*T/60', [['P', 'القدرة', 'W'], ['N', 'السرعة (rpm)', 'rpm'], ['T', 'العزم', 'N·m']]),
  L('ميكانيكية', 'نسبة التروس', 'i=\\frac{N_2}{N_1}=\\frac{z_2}{z_1}', 'i = z2/z1', [['i', 'نسبة التروس', ''], ['z1', 'أسنان المحرك', ''], ['z2', 'أسنان المدفوع', '']]),
  L('ميكانيكية', 'كفاءة الآلة', '\\eta=\\frac{P_{out}}{P_{in}}', 'eta = Pout/Pin', [['eta', 'الكفاءة', ''], ['Pout', 'القدرة الخارجة', 'W'], ['Pin', 'القدرة الداخلة', 'W']]),
  L('مدنية ومعمارية', 'حجم الخرسانة لعمود أسطواني', 'V=\\pi r^2h', 'V = pi*r^2*h', [['V', 'الحجم', 'm³'], ['r', 'نصف القطر', 'm'], ['h', 'الارتفاع', 'm']]),
  L('مدنية ومعمارية', 'الميل (المنحدر) بالنسبة المئوية', 'S=\\frac{\\Delta h}{L}\\times100', 'S = dh/L*100', [['S', 'الميل %', '%'], ['dh', 'فرق الارتفاع', 'm'], ['L', 'المسافة الأفقية', 'm']]),
  L('مدنية ومعمارية', 'معادلة بلوندل للدرج', '2R+T=0.63', '2*Rr + T = 0.63', [['Rr', 'ارتفاع القائمة', 'm'], ['T', 'عرض النائمة', 'm']], 'قاعدة معمارية للراحة: 2×القائمة + النائمة ≈ 0.63 م'),
  L('صناعية', 'كمية الطلب الاقتصادية EOQ', 'Q^*=\\sqrt{\\frac{2DS}{H}}', 'Q = sqrt(2*D*S/H)', [['Q', 'الكمية المثلى', ''], ['D', 'الطلب السنوي', ''], ['S', 'تكلفة الطلب', ''], ['H', 'تكلفة التخزين/وحدة', '']]),
  L('صناعية', 'نقطة التعادل', 'Q=\\frac{F}{p-v}', 'Q = Fc/(p - v)', [['Q', 'كمية التعادل', ''], ['Fc', 'التكاليف الثابتة', ''], ['p', 'سعر البيع', ''], ['v', 'التكلفة المتغيرة', '']]),
  L('صناعية', 'قانون ليتل', 'L=\\lambda W', 'Lq = lam*W', [['Lq', 'متوسط العدد في النظام', ''], ['lam', 'معدل الوصول', ''], ['W', 'متوسط زمن البقاء', '']]),
  L('صناعية', 'استخدام النظام M/M/1', '\\rho=\\frac{\\lambda}{\\mu}', 'rho = lam/mu', [['rho', 'معامل الاستخدام', ''], ['lam', 'معدل الوصول', ''], ['mu', 'معدل الخدمة', '']]),
  L('المساحة', 'فرق الارتفاع بالميل الرأسي', '\\Delta h=d\\tan\\alpha', 'dh = d*tan(alpha)', [['dh', 'فرق الارتفاع', 'm'], ['d', 'المسافة الأفقية', 'm'], ['alpha', 'الزاوية الرأسية (راديان)', 'rad']]),
  L('المساحة', 'تصحيح انحناء الأرض', 'c=\\frac{d^2}{2R}', 'cc = d^2/(2*6371000)', [['cc', 'التصحيح', 'm'], ['d', 'المسافة', 'm']], 'نصف قطر الأرض 6371 كم'),
];
const CHEM_LAWS: Law[] = [
  L('مولات وتراكيز', 'عدد المولات من الكتلة', 'n=\\frac{m}{M}', 'n = m/M', [['n', 'عدد المولات', 'mol'], ['m', 'الكتلة', 'g'], ['M', 'الكتلة المولية', 'g/mol']]),
  L('مولات وتراكيز', 'عدد الجسيمات', 'N=nN_A', 'N = n*6.02214076e23', [['N', 'عدد الجسيمات', ''], ['n', 'عدد المولات', 'mol']]),
  L('مولات وتراكيز', 'التركيز المولاري', 'M=\\frac{n}{V}', 'Mc = n/V', [['Mc', 'المولارية', 'mol/L'], ['n', 'المولات', 'mol'], ['V', 'الحجم', 'L']]),
  L('مولات وتراكيز', 'التركيز المولالي', 'm=\\frac{n}{kg_{solvent}}', 'mm = n/w', [['mm', 'المولالية', 'mol/kg'], ['n', 'المولات', 'mol'], ['w', 'كتلة المذيب', 'kg']]),
  L('مولات وتراكيز', 'النسبة المئوية بالكتلة', '\\%=\\frac{m_{solute}}{m_{solution}}\\times100', 'pc = ms/mt*100', [['pc', 'النسبة المئوية', '%'], ['ms', 'كتلة المذاب', 'g'], ['mt', 'كتلة المحلول', 'g']]),
  L('مولات وتراكيز', 'التخفيف', 'C_1V_1=C_2V_2', 'C1*V1 = C2*V2', [['C1', 'التركيز 1', 'mol/L'], ['V1', 'الحجم 1', 'L'], ['C2', 'التركيز 2', 'mol/L'], ['V2', 'الحجم 2', 'L']]),
  L('مولات وتراكيز', 'ppm', 'ppm=\\frac{m_{solute}}{m_{solution}}\\times10^6', 'ppm = ms/mt*1e6', [['ppm', 'ppm', ''], ['ms', 'كتلة المذاب', 'g'], ['mt', 'كتلة المحلول', 'g']]),
  L('الغازات', 'الغاز المثالي (L·atm)', 'PV=nRT', 'P*V = n*0.082057366*T', [['P', 'الضغط', 'atm'], ['V', 'الحجم', 'L'], ['n', 'المولات', 'mol'], ['T', 'الحرارة', 'K']], 'R = 0.082057 L·atm/(mol·K)'),
  L('الغازات', 'قانون بويل', 'P_1V_1=P_2V_2', 'P1*V1 = P2*V2', [['P1', 'الضغط 1', ''], ['V1', 'الحجم 1', ''], ['P2', 'الضغط 2', ''], ['V2', 'الحجم 2', '']]),
  L('الغازات', 'قانون شارل', '\\frac{V_1}{T_1}=\\frac{V_2}{T_2}', 'V1/T1 = V2/T2', [['V1', 'الحجم 1', ''], ['T1', 'الحرارة 1 (K)', 'K'], ['V2', 'الحجم 2', ''], ['T2', 'الحرارة 2 (K)', 'K']]),
  L('الغازات', 'القانون المشترك للغازات', '\\frac{P_1V_1}{T_1}=\\frac{P_2V_2}{T_2}', 'P1*V1/T1 = P2*V2/T2', [['P1', 'الضغط 1', ''], ['V1', 'الحجم 1', ''], ['T1', 'الحرارة 1 (K)', 'K'], ['P2', 'الضغط 2', ''], ['V2', 'الحجم 2', ''], ['T2', 'الحرارة 2 (K)', 'K']]),
  L('الغازات', 'قانون غراهام للانتشار', '\\frac{r_1}{r_2}=\\sqrt{\\frac{M_2}{M_1}}', 'r1/r2 = sqrt(M2/M1)', [['r1', 'معدل انتشار 1', ''], ['r2', 'معدل انتشار 2', ''], ['M1', 'الكتلة المولية 1', 'g/mol'], ['M2', 'الكتلة المولية 2', 'g/mol']]),
  L('الغازات', 'قانون دالتون', 'P_t=P_1+P_2', 'Pt = P1 + P2', [['Pt', 'الضغط الكلي', ''], ['P1', 'ضغط جزئي 1', ''], ['P2', 'ضغط جزئي 2', '']]),
  L('الحموضة', 'الرقم الهيدروجيني', 'pH=-\\log[H^+]', 'pH = -log10(H)', [['pH', 'pH', ''], ['H', '[H⁺]', 'mol/L']]),
  L('الحموضة', 'الرقم الهيدروكسيدي', 'pOH=-\\log[OH^-]', 'pOH = -log10(OH)', [['pOH', 'pOH', ''], ['OH', '[OH⁻]', 'mol/L']]),
  L('الحموضة', 'العلاقة بين pH وpOH (25°م)', 'pH+pOH=14', 'pH + pOH = 14', [['pH', 'pH', ''], ['pOH', 'pOH', '']]),
  L('الحموضة', 'هندرسون–هاسلباخ', 'pH=pK_a+\\log\\frac{[A^-]}{[HA]}', 'pH = pKa + log10(A/HA)', [['pH', 'pH', ''], ['pKa', 'pKa', ''], ['A', '[A⁻]', 'mol/L'], ['HA', '[HA]', 'mol/L']]),
  L('الحموضة', 'pKa من Ka', 'pK_a=-\\log K_a', 'pKa = -log10(Ka)', [['pKa', 'pKa', ''], ['Ka', 'Ka', '']]),
  L('الاتزان والحرارة', 'الطاقة الحرة وثابت الاتزان', '\\Delta G^\\circ=-RT\\ln K', 'dG = -8.314462618*T*log(K)', [['dG', 'ΔG°', 'J/mol'], ['T', 'الحرارة', 'K'], ['K', 'ثابت الاتزان', '']]),
  L('الاتزان والحرارة', 'غيبس', '\\Delta G=\\Delta H-T\\Delta S', 'dG = dH - T*dS', [['dG', 'ΔG', 'J/mol'], ['dH', 'ΔH', 'J/mol'], ['T', 'الحرارة', 'K'], ['dS', 'ΔS', 'J/(mol·K)']]),
  L('الاتزان والحرارة', 'الحرارة الممتصة', 'q=mc\\Delta T', 'q = m*c*dT', [['q', 'الحرارة', 'J'], ['m', 'الكتلة', 'g'], ['c', 'الحرارة النوعية', 'J/(g·°C)'], ['dT', 'تغير الحرارة', '°C']]),
  L('الاتزان والحرارة', 'معادلة نيرنست', 'E=E^\\circ-\\frac{RT}{nF}\\ln Q', 'E = E0 - 8.314462618*T/(n*96485.33212)*log(Q)', [['E', 'الجهد', 'V'], ['E0', 'الجهد القياسي', 'V'], ['T', 'الحرارة', 'K'], ['n', 'عدد الإلكترونات', ''], ['Q', 'حاصل التفاعل', '']]),
  L('الاتزان والحرارة', 'الطاقة الحرة والجهد', '\\Delta G=-nFE', 'dG = -n*96485.33212*E', [['dG', 'ΔG', 'J/mol'], ['n', 'عدد الإلكترونات', ''], ['E', 'الجهد', 'V']]),
  L('سرعة التفاعل', 'الرتبة الأولى (متكاملة)', '[A]=[A]_0e^{-kt}', 'A = A0*exp(-k*t)', [['A', '[A]', 'mol/L'], ['A0', '[A]₀', 'mol/L'], ['k', 'ثابت السرعة', '1/s'], ['t', 'الزمن', 's']]),
  L('سرعة التفاعل', 'عمر النصف للرتبة الأولى', 't_{1/2}=\\frac{\\ln2}{k}', 'th = log(2)/k', [['th', 'عمر النصف', 's'], ['k', 'ثابت السرعة', '1/s']]),
  L('سرعة التفاعل', 'الرتبة الثانية (متكاملة)', '\\frac{1}{[A]}=\\frac{1}{[A]_0}+kt', '1/A = 1/A0 + k*t', [['A', '[A]', 'mol/L'], ['A0', '[A]₀', 'mol/L'], ['k', 'ثابت السرعة', 'L/(mol·s)'], ['t', 'الزمن', 's']]),
  L('سرعة التفاعل', 'الرتبة الصفرية (متكاملة)', '[A]=[A]_0-kt', 'A = A0 - k*t', [['A', '[A]', 'mol/L'], ['A0', '[A]₀', 'mol/L'], ['k', 'ثابت السرعة', 'mol/(L·s)'], ['t', 'الزمن', 's']]),
  L('سرعة التفاعل', 'أرينيوس', 'k=Ae^{-E_a/RT}', 'k = Af*exp(-Ea/(8.314462618*T))', [['k', 'ثابت السرعة', ''], ['Af', 'عامل التردد A', ''], ['Ea', 'طاقة التنشيط', 'J/mol'], ['T', 'الحرارة', 'K']]),
];

function LawSolver({ laws, title }: { laws: Law[]; title: string }) {
  const cats = useMemo(() => [...new Set(laws.map((l) => l.cat))], [laws]);
  const [cat, setCat] = useState(cats[0]); const list_ = laws.filter((l) => l.cat === cat); const [lid, setLid] = useState(list_[0].id);
  const law = laws.find((l) => l.id === lid && l.cat === cat) || list_[0];
  const [vals, setVals] = useState<Record<string, string>>({}); const [res, setRes] = useState<Block[] | null>(null); const [err, setErr] = useState('');
  const vv = (k: string) => vals[law.id + '|' + k] ?? '';
  const solve = () => {
    setErr(''); setRes(null);
    try {
      const empty = law.vars.filter(([k]) => vv(k).trim() === ''); const known = law.vars.filter(([k]) => vv(k).trim() !== '');
      const [lhs, rhs] = law.eq.split('=');
      if (empty.length !== 1) throw new UserErr(empty.length === 0 ? 'كل الحقول مملوءة: اترك حقلاً واحداً فارغاً (المجهول)' : `اترك مجهولاً واحداً فقط (يوجد ${empty.length} حقول فارغة)`);
      const unknown = empty[0][0]; const sc: Record<string, number> = {}; known.forEach(([k]) => (sc[k] = num(vv(k), law.vars.find((x) => x[0] === k)![1])));
      let f = `(${lhs}) - (${rhs})`; for (const k of Object.keys(sc)) f = substituteSym(f, k, `(${sc[k]})`);
      const iso = isolateFor(f, unknown); const out: Block[] = [];
      const solutions: number[] = [];
      if (iso) { const v = evalStr(iso, {}); if (Number.isFinite(v)) solutions.push(v); }
      if (!solutions.length) { const s = solveEquation(f, unknown, { angle: 'rad' }); (s.roots || []).filter((r) => Math.abs(r.im) < 1e-12).forEach((r) => solutions.push(r.re)); if (!solutions.length) { try { const g = fnOf(f, [unknown]); const xs = Array.from({ length: 4000 }, (_, i) => (i - 2000) / 20); for (let i = 1; i < xs.length; i++) { const a = g(xs[i - 1]), b = g(xs[i]); if (Number.isFinite(a) && Number.isFinite(b) && a * b < 0) { let lo = xs[i - 1], hi = xs[i]; for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (g(lo) * g(m) <= 0) hi = m; else lo = m; } solutions.push((lo + hi) / 2); } } } catch { /* */ } } }
      if (!solutions.length) throw new UserErr('لا يوجد حل حقيقي بهذه القيم (تحقق من القيم والوحدات والمجال الفيزيائي)');
      const u = law.vars.find(([k]) => k === unknown)!; const uniq = solutions.filter((x, i) => solutions.findIndex((y) => Math.abs(x - y) < 1e-9 * Math.max(1, Math.abs(x))) === i);
      out.push({ t: 'tex', tex: uniq.map((s, i) => `${unknown.replace(/(\d)/, '_{$1}')}${uniq.length > 1 ? `_{${i + 1}}` : ''}=${tx(s, 8)}\\ \\text{${u[2]}}`).join(',\\quad '), big: true, label: `المجهول: ${u[1]}` });
      out.push({ t: 'badge', text: iso ? 'حل بالعزل الرمزي ثم التقييم العددي' : 'حل المعادلة الناتجة', kind: 'info' });
      if (uniq.length > 1) out.push({ t: 'text', text: 'توجد أكثر من قيمة رياضية؛ اختر ما يوافق المعنى الفيزيائي (مثل الزمن الموجب).', tone: 'warn' });
      out.push({ t: 'steps', steps: [{ title: 'القانون', tex: law.tex }, { title: 'نعوّض المعلومات المعطاة ونحل بالنسبة للمجهول', tex: known.map(([k]) => `${k.replace(/(\d)/, '_{$1}')}=${tx(sc[k], 8)}`).join(',\\ ') }], title: 'خطوات الحل' });
      if (law.note) out.push({ t: 'text', text: law.note, tone: 'info' });
      setRes(out);
    } catch (e: any) { setErr(e instanceof UserErr ? e.message : 'تعذّر الحل: ' + e.message); }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="muted text-sm">{title}: اختر الفئة ثم القانون، أدخل القيم المعلومة بالوحدات المبيّنة واترك <b>المجهول فارغاً</b> فيُحسب فوراً. الصيغ المثلثية بالراديان.</div>
      <div className="tabs noscroll">{cats.map((c) => <button key={c} className={'chip' + (c === cat ? ' on' : '')} onClick={() => { setCat(c); setLid(laws.find((l) => l.cat === c)!.id); setRes(null); setErr(''); }}>{c}</button>)}</div>
      <select className="select" value={law.id} onChange={(e) => { setLid(e.target.value); setRes(null); setErr(''); }} aria-label="القانون">{list_.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
      <div className="card pad fade-in" key={law.id}>
        <div style={{ textAlign: 'center', padding: 8, overflowX: 'auto' }}><Tex tex={law.tex} block /></div>
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2" style={{ marginTop: 8 }}>{law.vars.map(([k, name, unit]) => <div key={k}><label className="label">{name} {unit && <span dir="ltr">({unit})</span>}</label><input className="input ltr mono" value={vv(k)} placeholder="المجهول؟" onChange={(e) => setVals({ ...vals, [law.id + '|' + k]: e.target.value })} spellCheck={false} /></div>)}</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}><button className="btn primary" onClick={solve}><Icon name="play" size={16} /> احسب المجهول</button><button className="btn" onClick={() => { const n = { ...vals }; law.vars.forEach(([k]) => delete n[law.id + '|' + k]); setVals(n); setRes(null); setErr(''); }}>مسح</button></div>
      </div>
      {err && <div className="diag error" role="alert"><b>⛔ {err}</b></div>}{res && <Blocks blocks={res} />}
    </div>
  );
}

// ================= أدوات هندسية وفيزيائية خاصة =================
const engTools: SectionDef = {
  id: 'physics', title: 'أدوات', tools: [
    { id: 'forces', title: 'محصلة القوى', desc: 'محصلة عدة قوى مستوية (المقدار@الزاوية) مع الاتجاه، والتوازن.', fields: [{ key: 'f', label: 'القوى: كل سطر «مقدار@زاوية بالدرجات»', kind: 'area', def: '100@0\n150@60\n80@135' }], examples: [{ label: '3 قوى', values: { f: '100@0\n150@60\n80@135' } }, { label: 'متزنة', values: { f: '10@0\n10@120\n10@240' } }],
      run: (v) => { const fs = v.f.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => { const [m, a] = s.split('@'); if (a === undefined) throw new UserErr(`السطر «${s}» يحتاج الصيغة مقدار@زاوية`); return [num(m), num(a) * Math.PI / 180]; }); const Rx = fs.reduce((s, [m, a]) => s + m * Math.cos(a), 0), Ry = fs.reduce((s, [m, a]) => s + m * Math.sin(a), 0); const mag = Math.hypot(Rx, Ry); const ang = Math.atan2(Ry, Rx) * 180 / Math.PI; let pos = 0, py = 0; const vecs = fs.map(([m, a]) => { const o = { x: pos, y: py, dx: m * Math.cos(a), dy: m * Math.sin(a) }; pos += o.dx; py += o.dy; return o; });
        return [{ t: 'kv', items: [{ k: 'مجموع المركبات السينية ΣFx', v: nm(Rx, 8) }, { k: 'مجموع المركبات الصادية ΣFy', v: nm(Ry, 8) }, { k: 'المحصلة R', v: mag < 1e-9 ? '0 — القوى متزنة' : nm(mag, 8) }, { k: 'اتجاه المحصلة', v: mag < 1e-9 ? '—' : `${nm(ang, 8)}°` }] }, { t: 'plot', spec: { items: [{ type: 'vectors', vecs: [...vecs, { x: 0, y: 0, dx: Rx, dy: Ry }], color: '#4f7cff' }], equal: true }, title: 'مضلع القوى (ذيل إلى رأس) والمحصلة من الأصل' }]; } },
    { id: 'circuit', title: 'شبكات المقاومات', desc: 'المقاومة المكافئة للتوالي والتوازي.', fields: [{ key: 'r', label: 'قيم المقاومات (Ω)', kind: 'data', def: '100 220 330' }, { key: 'm', label: 'التوصيل', kind: 'select', options: [['s', 'توالٍ'], ['p', 'توازٍ']] }, { key: 'v', label: 'الجهد الكلي (اختياري V)', def: '12' }], examples: [{ label: 'توالٍ', values: { r: '100 220 330', m: 's' } }, { label: 'توازٍ', values: { r: '100 100 50', m: 'p' } }],
      run: (v) => { const r = list(v.r, 'المقاومات'); if (r.some((x) => x <= 0)) throw new UserErr('المقاومات يجب أن تكون موجبة'); const eq = v.m === 's' ? r.reduce((a, b) => a + b, 0) : 1 / r.reduce((a, b) => a + 1 / b, 0); const items = [{ k: 'المقاومة المكافئة', v: `${nm(eq, 8)} Ω` }]; if (v.v.trim()) { const V = num(v.v); const I = V / eq; items.push({ k: 'التيار الكلي', v: `${nm(I, 8)} A` }, { k: 'القدرة الكلية', v: `${nm(V * I, 8)} W` }); r.forEach((x, i) => items.push(v.m === 's' ? { k: `المقاومة ${i + 1}: جهد / تيار`, v: `${nm(I * x, 6)} V / ${nm(I, 6)} A` } : { k: `الفرع ${i + 1}: تيار`, v: `${nm(V / x, 6)} A` })); } return [{ t: 'tex', tex: v.m === 's' ? `R_{eq}=\\sum R_i=${tx(eq)}\\ \\Omega` : `\\frac{1}{R_{eq}}=\\sum\\frac{1}{R_i}\\Rightarrow R_{eq}=${tx(eq)}\\ \\Omega`, big: true }, { t: 'kv', items }]; } },
    { id: 'beam', title: 'ردود أفعال كمرة بسيطة', desc: 'كمرة مسنودة بسيطاً بأحمال مركزة: ردود الأفعال وجدول وعزم الانحناء وقوى القص ومخططها.', fields: [{ key: 'L', label: 'طول البحر L (m)', def: '6' }, { key: 'p', label: 'الأحمال المركزة: كل سطر «P@x» (N للأسفل عند المسافة x من A)', kind: 'area', def: '10000@2\n6000@4.5' }, { key: 'w', label: 'حمل منتظم w على كامل البحر (N/m) اختياري', def: '0' }], examples: [{ label: 'حمل مركزي', values: { L: '4', p: '1000@2', w: '0' } }, { label: 'حمل منتظم', values: { L: '5', p: '', w: '2000' } }],
      run: (v) => { const L_ = num(v.L, 'L'); const w = v.w.trim() ? num(v.w) : 0; const P = v.p.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => { const [a, b] = s.split('@'); return [num(a), num(b)]; }); if (P.some(([, x]) => x < 0 || x > L_)) throw new UserErr('موضع الحمل يجب أن يقع بين 0 وL'); const mB = P.reduce((s, [p, x]) => s + p * x, 0) + w * L_ * L_ / 2; const RB = mB / L_; const RA = P.reduce((s, [p]) => s + p, 0) + w * L_ - RB; const Vx = (x: number) => RA - P.filter(([, a]) => a <= x).reduce((s, [p]) => s + p, 0) - w * x; const Mx = (x: number) => RA * x - P.filter(([, a]) => a < x).reduce((s, [p, a]) => s + p * (x - a), 0) - w * x * x / 2; const xs = Array.from({ length: 401 }, (_, i) => (L_ * i) / 400); let mx = 0, mxx = 0; xs.forEach((x) => { if (Math.abs(Mx(x)) > Math.abs(mx)) { mx = Mx(x); mxx = x; } });
        return [{ t: 'kv', items: [{ k: 'رد الفعل R_A', v: `${nm(RA, 8)} N` }, { k: 'رد الفعل R_B', v: `${nm(RB, 8)} N` }, { k: 'أقصى عزم انحناء', v: `${nm(mx, 8)} N·m عند x = ${nm(mxx, 5)} m` }, { k: 'التحقق: ΣFy', v: `${nm(RA + RB - P.reduce((s, [p]) => s + p, 0) - w * L_, 3)} (يجب 0)` }] }, { t: 'plot', spec: { items: [{ type: 'points', pts: xs.map((x) => [x, Mx(x)] as [number, number]), line: true, label: 'العزم M(x)' }, { type: 'points', pts: xs.map((x) => [x, Vx(x) * 0.2] as [number, number]), line: true, color: '#e8505b', label: 'القص V(x) ×0.2' }] }, title: 'مخططا العزم والقص' }]; } },
    { id: 'mohr', title: 'دائرة موهر (الإجهادات الرئيسية)', desc: 'من σx, σy, τxy: الإجهادات الرئيسية وأقصى قص وزاوية المستوى الرئيسي.', fields: [{ key: 'sx', label: 'σx', def: '80' }, { key: 'sy', label: 'σy', def: '20' }, { key: 'txy', label: 'τxy', def: '30' }], examples: [{ label: 'مثال', values: { sx: '80', sy: '20', txy: '30' } }],
      run: (v) => { const sx = num(v.sx), sy = num(v.sy), t = num(v.txy); const c = (sx + sy) / 2, r = Math.hypot((sx - sy) / 2, t); const th = 0.5 * Math.atan2(2 * t, sx - sy) * 180 / Math.PI; return [{ t: 'kv', items: [{ k: 'σ₁ (الأكبر)', v: nm(c + r, 8) }, { k: 'σ₂ (الأصغر)', v: nm(c - r, 8) }, { k: 'τmax', v: nm(r, 8) }, { k: 'زاوية المستوى الرئيسي θp', v: `${nm(th, 8)}°` }, { k: 'مركز الدائرة', v: nm(c, 8) }] }, { t: 'plot', spec: { items: [{ type: 'param', x: `${c}+${r}*cos(t)`, y: `${r}*sin(t)`, tmin: 0, tmax: 6.2832 }, { type: 'points', pts: [[sx, -t], [sy, t]], line: true, color: '#e8505b' }], equal: true }, title: 'دائرة موهر' }]; } },
    { id: 'collision', title: 'التصادم في بعد واحد', desc: 'السرعات بعد التصادم بمعامل الارتداد e (1 = مرن، 0 = عديم المرونة تماماً)، مع حفظ الزخم والطاقة المفقودة.', fields: [{ key: 'm1', label: 'm₁ (kg)', def: '2' }, { key: 'v1', label: 'v₁ (m/s)', def: '3' }, { key: 'm2', label: 'm₂ (kg)', def: '1' }, { key: 'v2', label: 'v₂ (m/s)', def: '-1' }, { key: 'e', label: 'معامل الارتداد e', def: '1' }], examples: [{ label: 'مرن', values: { e: '1' } }, { label: 'غير مرن تماماً', values: { e: '0' } }],
      run: (v) => { const m1 = num(v.m1), v1 = num(v.v1), m2 = num(v.m2), v2 = num(v.v2), e = num(v.e); if (m1 <= 0 || m2 <= 0) throw new UserErr('الكتلتان يجب أن تكونا موجبتين'); if (e < 0 || e > 1) throw new UserErr('e بين 0 و1'); const f1 = (m1 * v1 + m2 * v2 + m2 * e * (v2 - v1)) / (m1 + m2), f2 = (m1 * v1 + m2 * v2 + m1 * e * (v1 - v2)) / (m1 + m2); const ke0 = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2, ke1 = 0.5 * m1 * f1 * f1 + 0.5 * m2 * f2 * f2; return [{ t: 'kv', items: [{ k: "v₁'", v: nm(f1, 8) + ' m/s' }, { k: "v₂'", v: nm(f2, 8) + ' m/s' }, { k: 'الزخم قبل/بعد', v: `${nm(m1 * v1 + m2 * v2, 8)} / ${nm(m1 * f1 + m2 * f2, 8)} kg·m/s` }, { k: 'الطاقة الحركية قبل/بعد', v: `${nm(ke0, 8)} / ${nm(ke1, 8)} J` }, { k: 'الطاقة المفقودة', v: `${nm(ke0 - ke1, 8)} J` }] }]; } },
    { id: 'projectile', title: 'حركة المقذوفات', desc: 'المدى والزمن والارتفاع الأقصى ومسار المقذوف.', fields: [{ key: 'v0', label: 'السرعة الابتدائية (m/s)', def: '30' }, { key: 'a', label: 'زاوية الإطلاق (درجات)', def: '45' }, { key: 'h', label: 'الارتفاع الابتدائي (m)', def: '0' }, { key: 'g', label: 'g (m/s²)', def: '9.80665' }], examples: [{ label: '45°', values: { v0: '30', a: '45' } }, { label: 'من ارتفاع', values: { v0: '20', a: '30', h: '15' } }],
      run: (v) => { const v0 = num(v.v0), a = num(v.a) * Math.PI / 180, h = num(v.h), g = num(v.g); if (g <= 0) throw new UserErr('g موجبة'); const vx = v0 * Math.cos(a), vy = v0 * Math.sin(a); const T = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g; const H = h + vy * vy / (2 * g); return [{ t: 'kv', items: [{ k: 'زمن الطيران', v: nm(T, 8) + ' s' }, { k: 'المدى الأفقي', v: nm(vx * T, 8) + ' m' }, { k: 'أقصى ارتفاع', v: nm(H, 8) + ' m' }, { k: 'زمن الوصول للقمة', v: nm(Math.max(vy / g, 0), 8) + ' s' }, { k: 'سرعة الاصطدام', v: nm(Math.hypot(vx, vy - g * T), 8) + ' m/s' }] }, { t: 'plot', spec: { items: [{ type: 'points', pts: Array.from({ length: 201 }, (_, i) => { const t = (T * i) / 200; return [vx * t, h + vy * t - 0.5 * g * t * t] as [number, number]; }), line: true }] }, title: 'المسار' }]; } },
    { id: 'polyarea', title: 'مساحة ومحيط مضلع بالإحداثيات (مساحة)', desc: 'مساحة أرض أو مضلع من إحداثياته بطريقة الحزام (Shoelace) مع المحيط والمركز.', fields: [{ key: 'pts', label: 'الرؤوس: كل سطر «x y» بالترتيب', kind: 'area', def: '0 0\n10 0\n12 8\n3 11' }], examples: [{ label: 'رباعي', values: { pts: '0 0\n10 0\n12 8\n3 11' } }],
      run: (v) => { const P = v.pts.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => s.split(/[\s,]+/).map((x) => num(x))); if (P.length < 3 || P.some((p) => p.length !== 2)) throw new UserErr('أدخل 3 رؤوس على الأقل (x y في كل سطر)'); let A = 0, cx = 0, cy = 0, per = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; const cr = p[0] * q[1] - q[0] * p[1]; A += cr; cx += (p[0] + q[0]) * cr; cy += (p[1] + q[1]) * cr; per += Math.hypot(q[0] - p[0], q[1] - p[1]); }); A /= 2; return [{ t: 'kv', items: [{ k: 'المساحة', v: nm(Math.abs(A), 10) }, { k: 'المحيط', v: nm(per, 10) }, { k: 'المركز', v: Math.abs(A) > 0 ? `(${nm(cx / (6 * A), 8)}, ${nm(cy / (6 * A), 8)})` : '—' }, { k: 'اتجاه الترتيب', v: A > 0 ? 'عكس عقارب الساعة' : 'مع عقارب الساعة' }] }, { t: 'plot', spec: { items: [{ type: 'points', pts: [...P, P[0]] as [number, number][], line: true }], equal: true } }]; } },
  ],
};
export function PhysicsSection() {
  const [tab, setTab] = useState('phys');
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="tabs">{[['phys', 'قوانين الفيزياء'], ['eng', 'قوانين هندسية'], ['tools', 'أدوات حسابية']].map(([k, l]) => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'phys' && <LawSolver laws={PHYS} title="الفيزياء (الحركة، القوى، الموائع، الحرارة، الموجات، الكهرباء، البصريات، الحديثة)" />}
      {tab === 'eng' && <LawSolver laws={ENG} title="الهندسة (مقاومة المواد، كهربائية، ميكانيكية، مدنية، صناعية، مساحة)" />}
      {tab === 'tools' && <ToolSection section={engTools} />}
    </div>
  );
}

// ================= الكيمياء =================
function balance(reac: string[], prod: string[]): { coeffs: bigint[]; comps: Record<string, number>[] } {
  const comps = [...reac, ...prod].map((f) => parseFormula(f)); const els = [...new Set(comps.flatMap((c) => Object.keys(c)))];
  const M: X.Ex[][] = els.map((e) => comps.map((c, i) => X.fromInt((c[e] || 0) * (i < reac.length ? 1 : -1))));
  const ns = nullspaceQ(M); if (ns.length !== 1) throw new UserErr(ns.length === 0 ? 'لا يمكن موازنة المعادلة (تحقق من الصيغ: العناصر في الطرفين يجب أن تتطابق)' : 'المعادلة لها أكثر من حل مستقل (تركيبات متعددة)؛ قسّمها إلى تفاعلات منفصلة');
  let v = ns[0].map((r) => r[0]); let L = 1n; v.forEach((c) => (L = (L / X.bgcd(L, c.d)) * c.d)); let ints = v.map((c) => (c.n * L) / c.d); const g = ints.reduce((a, b) => X.bgcd(a, b), 0n); ints = ints.map((x) => x / g); if (ints.some((x) => x < 0n)) ints = ints.map((x) => -x); if (ints.some((x) => x <= 0n)) throw new UserErr('لا يوجد حل بمعاملات موجبة: تحقق من المعادلة'); return { coeffs: ints, comps };
}
const chemTools: SectionDef = {
  id: 'chem', title: 'أدوات الكيمياء', tools: [
    { id: 'molar', title: 'الكتلة المولية', desc: 'من الصيغة الكيميائية (تدعم الأقواس والمتهدرات مثل CuSO4.5H2O).', fields: [{ key: 'f', label: 'الصيغة', def: 'Ca(OH)2' }, { key: 'm', label: 'كتلة العينة (g) اختياري', def: '' }], examples: [{ label: 'H₂SO₄', values: { f: 'H2SO4' } }, { label: 'متهدرت', values: { f: 'CuSO4.5H2O' } }, { label: 'سكر', values: { f: 'C12H22O11', m: '10' } }],
      run: (v) => { let comp: Record<string, number>; try { comp = parseFormula(v.f); } catch (e: any) { throw new UserErr(e.message); } const M = molarMass(comp); const tot = M; const rows = Object.entries(comp).map(([s, n]) => { const el = ELEMENTS.find((e) => e.s === s)!; return [s, el.ar, n, el.m, nm(el.m * n, 8), nm((el.m * n * 100) / tot, 6) + '%']; }); const out: Block[] = [{ t: 'tex', tex: `M=${tx(M, 8)}\\ \\text{g/mol}`, big: true }, { t: 'table', head: ['الرمز', 'العنصر', 'العدد', 'الكتلة الذرية', 'المساهمة', 'النسبة المئوية'], rows }]; if (v.m.trim()) { const m = num(v.m); const n = m / M; out.push({ t: 'kv', items: [{ k: 'عدد المولات', v: nm(n, 8) + ' mol' }, { k: 'عدد الجزيئات/الوحدات', v: (n * 6.02214076e23).toExponential(5) }] }); } return out; } },
    { id: 'balance', title: 'موازنة المعادلات', desc: 'موازنة جبرية دقيقة (نظام معادلات خطية بالأعداد الصحيحة) لتفاعل بصيغ منفصلة بفاصلة.', fields: [{ key: 'r', label: 'المتفاعلات (مفصولة بـ +)', def: 'Fe + O2' }, { key: 'p', label: 'النواتج (مفصولة بـ +)', def: 'Fe2O3' }], examples: [{ label: 'صدأ الحديد', values: { r: 'Fe + O2', p: 'Fe2O3' } }, { label: 'احتراق البروبان', values: { r: 'C3H8 + O2', p: 'CO2 + H2O' } }, { label: 'تفاعل معقد', values: { r: 'KMnO4 + HCl', p: 'KCl + MnCl2 + H2O + Cl2' } }],
      run: (v) => { const rs = v.r.split('+').map((s) => s.trim()).filter(Boolean), ps = v.p.split('+').map((s) => s.trim()).filter(Boolean); if (!rs.length || !ps.length) throw new UserErr('أدخل متفاعلاً وناتجاً على الأقل'); let r; try { r = balance(rs, ps); } catch (e: any) { if (e instanceof UserErr) throw e; throw new UserErr(e.message); } const fm = (f: string, c: bigint) => `${c === 1n ? '' : c}${f.replace(/(\d+)/g, '_{$1}').replace(/_\{(\d+)\}/g, '_{$1}')}`; const left = rs.map((f, i) => fm(f, r.coeffs[i])).join(' + '), right = ps.map((f, i) => fm(f, r.coeffs[rs.length + i])).join(' + '); return [{ t: 'tex', tex: `${left}\\longrightarrow ${right}`, big: true, label: 'المعادلة الموزونة' }, { t: 'badge', text: 'دقيق (حل صحيح بأقل أعداد صحيحة)', kind: 'exact' }, { t: 'text', text: 'تحقق: كتل الطرفين — ' + `${nm(rs.reduce((s, f, i) => s + Number(r.coeffs[i]) * molarMass(parseFormula(f)), 0), 8)} g = ${nm(ps.reduce((s, f, i) => s + Number(r.coeffs[rs.length + i]) * molarMass(parseFormula(f)), 0), 8)} g (لكل وحدة تفاعل)`, tone: 'ok' }]; } },
    { id: 'stoich', title: 'الحسابات الستوكيومترية والمادة المحددة', desc: 'من المعادلة وكتل المتفاعلات: المادة المحددة، الناتج النظري، النسبة المئوية للمردود.', fields: [{ key: 'r', label: 'المتفاعلات: كل سطر «صيغة, كتلة بالغرام»', kind: 'area', def: 'H2, 4\nO2, 40' }, { key: 'p', label: 'النواتج (مفصولة بـ +)', def: 'H2O' }, { key: 'act', label: 'الناتج الفعلي للناتج الأول (g) اختياري', def: '' }], examples: [{ label: 'الماء', values: { r: 'H2, 4\nO2, 40', p: 'H2O' } }, { label: 'الأمونيا', values: { r: 'N2, 28\nH2, 10', p: 'NH3', act: '30' } }],
      run: (v) => { const rl = v.r.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => { const [f, m] = s.split(','); return [f.trim(), num(m, 'الكتلة')] as [string, number]; }); const ps = v.p.split('+').map((s) => s.trim()).filter(Boolean); const b = balance(rl.map((x) => x[0]), ps); const moles = rl.map(([f, m]) => m / molarMass(parseFormula(f))); const ext = moles.map((n, i) => n / Number(b.coeffs[i])); const lim = ext.indexOf(Math.min(...ext)); const xi = ext[lim]; const rows = ps.map((f, i) => { const n = xi * Number(b.coeffs[rl.length + i]); return [f, nm(n, 8), nm(n * molarMass(parseFormula(f)), 8)]; }); const out: Block[] = [{ t: 'kv', items: [{ k: 'المعاملات', v: [...rl.map((x) => x[0]), ...ps].map((f, i) => `${b.coeffs[i]} ${f}`).join(' ، ') }, { k: 'المادة المحددة', v: rl[lim][0] }, ...rl.map(([f], i) => ({ k: `المولات ${f}`, v: nm(moles[i], 8) + ' mol' })), ...rl.map(([f], i) => i === lim ? null : ({ k: `الفائض من ${f}`, v: nm((moles[i] - xi * Number(b.coeffs[i])) * molarMass(parseFormula(f)), 8) + ' g' })).filter(Boolean) as any] }, { t: 'table', head: ['الناتج', 'المولات', 'الكتلة النظرية (g)'], rows }]; if (v.act.trim()) out.push({ t: 'tex', tex: `\\text{المردود}=\\frac{${tx(num(v.act))}}{${tx(Number(rows[0][2]))}}\\times100=${tx(num(v.act) / Number(rows[0][2]) * 100, 6)}\\%`, big: true }); return out; } },
    { id: 'acidbase', title: 'حسابات pH للأحماض والقواعد', desc: 'أحماض/قواعد قوية وضعيفة (حل تربيعي دقيق) ومحاليل منظمة.', fields: [{ key: 't', label: 'النوع', kind: 'select', options: [['sa', 'حمض قوي'], ['sb', 'قاعدة قوية'], ['wa', 'حمض ضعيف (Ka)'], ['wb', 'قاعدة ضعيفة (Kb)'], ['buf', 'محلول منظم (Henderson–Hasselbalch)']] }, { key: 'c', label: 'التركيز C (mol/L) (للمنظم: [HA])', def: '0.1' }, { key: 'k', label: 'Ka أو Kb (للمنظم: pKa)', def: '1.8e-5' }, { key: 'c2', label: '[A⁻] للمنظم (mol/L)', def: '0.1' }], examples: [{ label: 'HCl 0.01M', values: { t: 'sa', c: '0.01' } }, { label: 'حمض الخل', values: { t: 'wa', c: '0.1', k: '1.8e-5' } }, { label: 'منظم', values: { t: 'buf', c: '0.2', k: '4.76', c2: '0.1' } }],
      run: (v) => { const c = num(v.c, 'C'); let pH: number; const out: Block[] = []; if (c <= 0) throw new UserErr('التركيز يجب أن يكون موجباً'); if (v.t === 'sa') pH = -Math.log10(c); else if (v.t === 'sb') pH = 14 + Math.log10(c); else if (v.t === 'wa' || v.t === 'wb') { const K = num(v.k, 'K'); const x = (-K + Math.sqrt(K * K + 4 * K * c)) / 2; pH = v.t === 'wa' ? -Math.log10(x) : 14 + Math.log10(x); out.push({ t: 'tex', tex: `x^2+K x-KC=0\\Rightarrow x=${tx(x)}\\ \\text{mol/L}`, label: 'حل المعادلة التربيعية للتفكك (دون إهمال x)' }); out.push({ t: 'kv', items: [{ k: 'نسبة التأين', v: nm((x / c) * 100, 6) + '%' }] }); } else { const pKa = num(v.k, 'pKa'), a = num(v.c2, '[A⁻]'); pH = pKa + Math.log10(a / c); } return [{ t: 'tex', tex: `pH=${tx(pH, 6)}\\quad pOH=${tx(14 - pH, 6)}`, big: true }, { t: 'kv', items: [{ k: '[H⁺]', v: nm(10 ** -pH, 6) + ' mol/L' }, { k: '[OH⁻]', v: nm(10 ** (pH - 14), 6) + ' mol/L' }, { k: 'الوسط', v: Math.abs(pH - 7) < 0.005 ? 'متعادل' : pH < 7 ? 'حمضي' : 'قاعدي' }] }, ...out, { t: 'text', text: 'الحسابات عند 25°م (Kw = 10⁻¹⁴).', tone: 'info' }]; } },
    { id: 'equil', title: 'الاتزان الكيميائي (جدول ICE)', desc: 'aA + bB ⇌ cC + dD: من التراكيز الابتدائية وKc تُحسب التراكيز عند الاتزان عددياً.', fields: [{ key: 'co', label: 'المعاملات a b c d', def: '1 1 1 1' }, { key: 'i0', label: 'التراكيز الابتدائية [A] [B] [C] [D]', def: '1 1 0 0' }, { key: 'K', label: 'Kc', def: '4' }], examples: [{ label: 'A+B⇌C+D', values: { co: '1 1 1 1', i0: '1 1 0 0', K: '4' } }, { label: 'تفكك N₂O₄', values: { co: '1 0 2 0', i0: '1 0 0 0', K: '0.15' } }],
      run: (v) => { const co = list(v.co, 'المعاملات'), c0 = list(v.i0, 'التراكيز'), K = num(v.K, 'Kc'); if (co.length !== 4 || c0.length !== 4) throw new UserErr('أدخل 4 قيم لكل من المعاملات والتراكيز'); const sgn = [-1, -1, 1, 1]; const conc = (x: number) => c0.map((c, i) => c + sgn[i] * co[i] * x); const Q = (x: number) => { const c = conc(x); if (c.some((y) => y < -1e-15)) return NaN; const num_ = Math.pow(c[2], co[2]) * Math.pow(c[3], co[3]), den = Math.pow(c[0], co[0]) * Math.pow(c[1], co[1]); return Math.log((num_ + 1e-300) / (den + 1e-300)) - Math.log(K); }; let lo = -Math.min(...[2, 3].map((i) => (co[i] > 0 ? c0[i] / co[i] : Infinity))) + 1e-12, hi = Math.min(...[0, 1].map((i) => (co[i] > 0 ? c0[i] / co[i] : Infinity))) - 1e-12; if (!isFinite(lo)) lo = -1e3; if (!isFinite(hi)) hi = 1e3; let a = lo, b = hi; if (Q(a) * Q(b) > 0) throw new UserErr('لا يوجد حل فيزيائي (تحقق من القيم)'); for (let i = 0; i < 200; i++) { const m = (a + b) / 2; if (Q(a) * Q(m) <= 0) b = m; else a = m; } const x = (a + b) / 2; const c = conc(x); return [{ t: 'table', head: ['الصنف', 'ابتدائي', 'التغير', 'عند الاتزان'], rows: ['A', 'B', 'C', 'D'].map((n, i) => [n, nm(c0[i], 6), nm(sgn[i] * co[i] * x, 6), nm(c[i], 8)]), title: 'جدول ICE' }, { t: 'kv', items: [{ k: 'مدى التفاعل x', v: nm(x, 8) }, { k: 'اتجاه التفاعل', v: x > 0 ? 'نحو النواتج' : 'نحو المتفاعلات' }] }, { t: 'badge', text: 'حل عددي (تنصيف) بدقة 10⁻¹²', kind: 'approx' }]; } },
    { id: 'thermo', title: 'الحرارة الكيميائية (قانون هس)', desc: 'ΔH° للتفاعل = Σ(n·ΔHf للنواتج) − Σ(n·ΔHf للمتفاعلات).', fields: [{ key: 'p', label: 'النواتج: كل سطر «معامل, ΔHf (kJ/mol)»', kind: 'area', def: '1, -393.5\n2, -285.8' }, { key: 'r', label: 'المتفاعلات', kind: 'area', def: '1, -74.8\n2, 0' }], examples: [{ label: 'احتراق الميثان', values: { p: '1, -393.5\n2, -285.8', r: '1, -74.8\n2, 0' } }],
      run: (v) => { const P = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => { const [a, b] = x.split(','); return num(a) * num(b); }); const dH = P(v.p).reduce((a, b) => a + b, 0) - P(v.r).reduce((a, b) => a + b, 0); return [{ t: 'tex', tex: `\\Delta H^\\circ=${tx(dH, 8)}\\ \\text{kJ}`, big: true }, { t: 'text', text: dH < 0 ? 'التفاعل طارد للحرارة' : dH > 0 ? 'التفاعل ماص للحرارة' : 'لا تغير حراري', tone: 'info' }]; } },
  ],
};

function PeriodicTable() {
  const [sel, setSel] = useState<El | null>(ELEMENTS[0]); const [q, setQ] = useState('');
  const match = (e: El) => !q || [e.s, e.ar, e.en, String(e.z)].some((x) => x.toLowerCase().includes(q.toLowerCase()));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <input className="input" placeholder="ابحث بالاسم أو الرمز أو العدد الذري…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ overflowX: 'auto', direction: 'ltr' }}>
        <div className="pt" style={{ display: 'grid', gridTemplateColumns: 'repeat(18, minmax(46px,1fr))', gap: 3, minWidth: 860 }}>
          {ELEMENTS.map((e) => <button key={e.z} className="pt-cell" onClick={() => setSel(e)} style={{ gridColumn: e.col, gridRow: e.row, background: CAT_COLORS[e.cat], opacity: match(e) ? 1 : 0.25, outline: sel?.z === e.z ? '3px solid var(--text)' : 'none' }} aria-label={`${e.ar} ${e.s}`}><span>{e.z}</span><b>{e.s}</b><span>{e.m.toFixed(e.m < 10 ? 3 : 2)}</span></button>)}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{Object.entries(CAT_COLORS).map(([c, col]) => <span key={c} className="chip" style={{ borderColor: col }}><span style={{ width: 10, height: 10, background: col, borderRadius: 3 }} />{c}</span>)}</div>
      {sel && <Blocks blocks={[{ t: 'kv', title: `${sel.ar} — ${sel.en} (${sel.s})`, items: [{ k: 'العدد الذري Z', v: String(sel.z) }, { k: 'الكتلة الذرية', v: `${sel.m} u` }, { k: 'الدورة', v: String(sel.period) }, { k: 'المجموعة', v: sel.group ? String(sel.group) : sel.block === 'f' ? 'سلسلة f (خارج المجموعات)' : '—' }, { k: 'الفئة', v: sel.cat }, { k: 'القطاع (Block)', v: sel.block }, { k: 'السالبية الكهربية (باولنج)', v: sel.en_ ? String(sel.en_) : 'غير معرّفة/غير متاحة' }, { k: 'التوزيع الإلكتروني', v: sel.cfg }, { k: 'الحالة عند 25°م', v: sel.state }] }]} />}
      <div className="muted text-xs">الكتل الذرية القياسية المختصرة (IUPAC). العناصر المشعة بلا نظير مستقر تُعطى بكتلة العدد الكتلي لأطول نظائرها عمراً. التوزيعات الإلكترونية للعناصر الثقيلة جداً متوقعة.</div>
    </div>
  );
}
export function ChemSection() {
  const [tab, setTab] = useState('tools');
  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="tabs">{[['tools', 'أدوات الكيمياء'], ['laws', 'قوانين وثوابت'], ['pt', 'الجدول الدوري']].map(([k, l]) => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'tools' && <ToolSection section={chemTools} />}{tab === 'laws' && <LawSolver laws={CHEM_LAWS} title="الكيمياء (مولات، تراكيز، غازات، حموضة، اتزان، حركية)" />}{tab === 'pt' && <PeriodicTable />}
    </div>
  );
}

// ================= محول الوحدات =================
type Dim = number[]; // L M T I Θ N J
interface Unit { s: string; n: string; f: number; d: Dim; off?: number }
const D = (L = 0, M = 0, T = 0, I = 0, Th = 0, N = 0, J = 0): Dim => [L, M, T, I, Th, N, J];
const CATS_U: { id: string; name: string; d: Dim; units: [string, string, number, number?][] }[] = [
  { id: 'len', name: 'الطول', d: D(1), units: [['m', 'متر', 1], ['km', 'كيلومتر', 1e3], ['cm', 'سنتيمتر', 1e-2], ['mm', 'مليمتر', 1e-3], ['um', 'ميكرومتر', 1e-6], ['nm', 'نانومتر', 1e-9], ['angstrom', 'أنغستروم', 1e-10], ['in', 'بوصة', 0.0254], ['ft', 'قدم', 0.3048], ['yd', 'ياردة', 0.9144], ['mi', 'ميل', 1609.344], ['nmi', 'ميل بحري', 1852], ['au', 'وحدة فلكية', 149597870700], ['ly', 'سنة ضوئية', 9460730472580800], ['pc', 'فرسخ فلكي', 3.0856775814913673e16]] },
  { id: 'area', name: 'المساحة', d: D(2), units: [['m2', 'متر مربع', 1], ['km2', 'كم²', 1e6], ['cm2', 'سم²', 1e-4], ['mm2', 'مم²', 1e-6], ['ha', 'هكتار', 1e4], ['acre', 'فدان إنجليزي (أكر)', 4046.8564224], ['ft2', 'قدم²', 0.09290304], ['in2', 'بوصة²', 6.4516e-4], ['yd2', 'ياردة²', 0.83612736], ['mi2', 'ميل²', 2589988.110336]] },
  { id: 'vol', name: 'الحجم', d: D(3), units: [['m3', 'متر مكعب', 1], ['L', 'لتر', 1e-3], ['mL', 'مليلتر', 1e-6], ['cm3', 'سم³', 1e-6], ['gal', 'جالون أمريكي', 3.785411784e-3], ['galuk', 'جالون بريطاني', 4.54609e-3], ['qt', 'كوارت أمريكي', 9.46352946e-4], ['pt', 'باينت أمريكي', 4.73176473e-4], ['cup', 'كوب أمريكي', 2.365882365e-4], ['floz', 'أوقية سائلة', 2.95735295625e-5], ['ft3', 'قدم³', 0.028316846592], ['in3', 'بوصة³', 1.6387064e-5], ['bbl', 'برميل نفط', 0.158987294928]] },
  { id: 'mass', name: 'الكتلة', d: D(0, 1), units: [['kg', 'كيلوغرام', 1], ['g', 'غرام', 1e-3], ['mg', 'مليغرام', 1e-6], ['ug', 'ميكروغرام', 1e-9], ['t', 'طن متري', 1e3], ['lb', 'رطل', 0.45359237], ['oz', 'أوقية', 0.028349523125], ['st', 'ستون', 6.35029318], ['ct', 'قيراط', 2e-4], ['u', 'وحدة كتلة ذرية', 1.66053906892e-27], ['slug', 'سلَغ', 14.5939029372]] },
  { id: 'time', name: 'الزمن', d: D(0, 0, 1), units: [['s', 'ثانية', 1], ['ms', 'ملي ثانية', 1e-3], ['us', 'ميكرو ثانية', 1e-6], ['ns', 'نانو ثانية', 1e-9], ['min', 'دقيقة', 60], ['h', 'ساعة', 3600], ['day', 'يوم', 86400], ['week', 'أسبوع', 604800], ['month', 'شهر (30.4375 يوماً)', 2629800], ['year', 'سنة (365.25 يوماً)', 31557600]] },
  { id: 'speed', name: 'السرعة', d: D(1, 0, -1), units: [['m/s', 'م/ث', 1], ['km/h', 'كم/س', 1 / 3.6], ['mph', 'ميل/س', 0.44704], ['kn', 'عقدة', 1852 / 3600], ['ft/s', 'قدم/ث', 0.3048], ['c', 'سرعة الضوء', 299792458]] },
  { id: 'acc', name: 'التسارع', d: D(1, 0, -2), units: [['m/s2', 'م/ث²', 1], ['g0', 'جاذبية معيارية g', 9.80665], ['ft/s2', 'قدم/ث²', 0.3048], ['Gal', 'غال', 0.01]] },
  { id: 'force', name: 'القوة', d: D(1, 1, -2), units: [['N', 'نيوتن', 1], ['kN', 'كيلونيوتن', 1e3], ['dyn', 'داين', 1e-5], ['lbf', 'رطل قوة', 4.4482216152605], ['kgf', 'كيلوغرام قوة', 9.80665], ['ozf', 'أوقية قوة', 0.2780138509537812]] },
  { id: 'energy', name: 'الطاقة والشغل', d: D(2, 1, -2), units: [['J', 'جول', 1], ['kJ', 'كيلوجول', 1e3], ['MJ', 'ميغاجول', 1e6], ['cal', 'سعر حراري', 4.184], ['kcal', 'كيلو سعر', 4184], ['Wh', 'واط ساعة', 3600], ['kWh', 'كيلوواط ساعة', 3.6e6], ['eV', 'إلكترون فولت', 1.602176634e-19], ['BTU', 'وحدة حرارية بريطانية', 1055.05585262], ['ftlbf', 'قدم·رطل قوة', 1.3558179483314004], ['erg', 'إرغ', 1e-7], ['therm', 'ثرم', 1.05505585262e8]] },
  { id: 'power', name: 'القدرة', d: D(2, 1, -3), units: [['W', 'واط', 1], ['kW', 'كيلوواط', 1e3], ['MW', 'ميغاواط', 1e6], ['hp', 'حصان ميكانيكي', 745.69987158227], ['hpm', 'حصان متري', 735.49875], ['BTU/h', 'BTU/ساعة', 0.29307107017], ['cal/s', 'سعر/ثانية', 4.184]] },
  { id: 'press', name: 'الضغط', d: D(-1, 1, -2), units: [['Pa', 'باسكال', 1], ['kPa', 'كيلوباسكال', 1e3], ['MPa', 'ميغاباسكال', 1e6], ['bar', 'بار', 1e5], ['mbar', 'ميلي بار', 100], ['atm', 'ضغط جوي', 101325], ['mmHg', 'مم زئبق', 133.322387415], ['Torr', 'تور', 133.32236842105263], ['psi', 'psi', 6894.757293168], ['inHg', 'بوصة زئبق', 3386.389]] },
  { id: 'dens', name: 'الكثافة', d: D(-3, 1), units: [['kg/m3', 'كغ/م³', 1], ['g/cm3', 'غ/سم³', 1000], ['g/mL', 'غ/مل', 1000], ['kg/L', 'كغ/لتر', 1000], ['lb/ft3', 'رطل/قدم³', 16.018463373960138]] },
  { id: 'temp', name: 'درجة الحرارة', d: D(0, 0, 0, 0, 1), units: [['K', 'كلفن', 1, 0], ['degC', 'سلسيوس °C', 1, 273.15], ['degF', 'فهرنهايت °F', 5 / 9, 459.67 * 5 / 9], ['degR', 'رانكين °R', 5 / 9, 0]] },
  { id: 'angle', name: 'الزوايا', d: D(), units: [['rad', 'راديان', 1], ['deg', 'درجة', Math.PI / 180], ['grad', 'جراد', Math.PI / 200], ['arcmin', 'دقيقة قوسية', Math.PI / 10800], ['arcsec', 'ثانية قوسية', Math.PI / 648000], ['rev', 'دورة', 2 * Math.PI]] },
  { id: 'freq', name: 'التردد', d: D(0, 0, -1), units: [['Hz', 'هرتز', 1], ['kHz', 'كيلوهرتز', 1e3], ['MHz', 'ميغاهرتز', 1e6], ['GHz', 'جيجاهرتز', 1e9], ['rpm', 'دورة/دقيقة', 1 / 60], ['rad/s', 'راديان/ث', 1 / (2 * Math.PI)]] },
  { id: 'charge', name: 'الشحنة الكهربائية', d: D(0, 0, 1, 1), units: [['C', 'كولوم', 1], ['mC', 'مللي كولوم', 1e-3], ['uC', 'ميكرو كولوم', 1e-6], ['nC', 'نانو كولوم', 1e-9], ['Ah', 'أمبير ساعة', 3600], ['mAh', 'مللي أمبير ساعة', 3.6], ['e', 'شحنة أولية', 1.602176634e-19]] },
  { id: 'current', name: 'التيار الكهربائي', d: D(0, 0, 0, 1), units: [['A', 'أمبير', 1], ['mA', 'مللي أمبير', 1e-3], ['uA', 'ميكرو أمبير', 1e-6], ['kA', 'كيلو أمبير', 1e3]] },
  { id: 'volt', name: 'الجهد الكهربائي', d: D(2, 1, -3, -1), units: [['V', 'فولت', 1], ['mV', 'ملي فولت', 1e-3], ['uV', 'ميكرو فولت', 1e-6], ['kV', 'كيلو فولت', 1e3], ['MV', 'ميغا فولت', 1e6]] },
  { id: 'res', name: 'المقاومة', d: D(2, 1, -3, -2), units: [['ohm', 'أوم Ω', 1], ['mohm', 'ملي أوم', 1e-3], ['kohm', 'كيلو أوم', 1e3], ['Mohm', 'ميغا أوم', 1e6]] },
  { id: 'cap', name: 'السعة الكهربائية', d: D(-2, -1, 4, 2), units: [['F', 'فاراد', 1], ['mF', 'ملي فاراد', 1e-3], ['uF', 'ميكرو فاراد', 1e-6], ['nF', 'نانو فاراد', 1e-9], ['pF', 'بيكو فاراد', 1e-12]] },
  { id: 'ind', name: 'الحث', d: D(2, 1, -2, -2), units: [['H', 'هنري', 1], ['mH', 'ملي هنري', 1e-3], ['uH', 'ميكرو هنري', 1e-6], ['nH', 'نانو هنري', 1e-9]] },
  { id: 'flux', name: 'التدفق المغناطيسي', d: D(2, 1, -2, -1), units: [['Wb', 'ويبر', 1], ['mWb', 'ملي ويبر', 1e-3], ['Mx', 'ماكسويل', 1e-8]] },
  { id: 'bfield', name: 'كثافة التدفق المغناطيسي', d: D(0, 1, -2, -1), units: [['T', 'تسلا', 1], ['mT', 'ملي تسلا', 1e-3], ['uT', 'ميكرو تسلا', 1e-6], ['nT', 'نانو تسلا', 1e-9], ['Gs', 'غاوس', 1e-4]] },
  { id: 'flow', name: 'التدفق (حجمي)', d: D(3, 0, -1), units: [['m3/s', 'م³/ث', 1], ['L/s', 'لتر/ث', 1e-3], ['L/min', 'لتر/دقيقة', 1 / 60000], ['m3/h', 'م³/ساعة', 1 / 3600], ['gpm', 'جالون/دقيقة', 6.30901964e-5], ['ft3/s', 'قدم³/ث', 0.028316846592], ['cfm', 'قدم³/دقيقة', 4.719474432e-4]] },
  { id: 'visc', name: 'اللزوجة الديناميكية', d: D(-1, 1, -1), units: [['Pa.s', 'باسكال·ثانية', 1], ['mPa.s', 'ملي باسكال·ث (cP)', 1e-3], ['P', 'بواز', 0.1], ['lb/ft.s', 'رطل/(قدم·ث)', 1.4881639435695538]] },
  { id: 'kvisc', name: 'اللزوجة الكينماتيكية', d: D(2, 0, -1), units: [['m2/s', 'م²/ث', 1], ['St', 'ستوكس', 1e-4], ['cSt', 'سنتي ستوكس', 1e-6]] },
  { id: 'tcond', name: 'التوصيل الحراري', d: D(1, 1, -3, 0, -1), units: [['W/m.K', 'واط/(م·كلفن)', 1], ['BTU/h.ft.F', 'BTU/(ساعة·قدم·°F)', 1.7307346], ['cal/s.cm.K', 'سعر/(ث·سم·كلفن)', 418.4]] },
  { id: 'act', name: 'النشاط الإشعاعي', d: D(0, 0, -1), units: [['Bq', 'بيكريل', 1], ['kBq', 'كيلو بيكريل', 1e3], ['MBq', 'ميغا بيكريل', 1e6], ['Ci', 'كوري', 3.7e10], ['mCi', 'ملي كوري', 3.7e7]] },
  { id: 'dose', name: 'الجرعة الممتصة / المكافئة', d: D(2, 0, -2), units: [['Gy', 'غراي', 1], ['rad_d', 'راد', 0.01], ['Sv', 'سيفرت', 1], ['rem', 'ريم', 0.01], ['mSv', 'ملي سيفرت', 1e-3]] },
  { id: 'expo', name: 'التعرض الإشعاعي', d: D(0, -1, 1, 1), units: [['C/kg', 'كولوم/كغ', 1], ['R', 'رونتجن', 2.58e-4]] },
];
const ALLU: Record<string, Unit> = {}; CATS_U.forEach((c) => c.units.forEach(([s, n, f, off]) => { if (!ALLU[s]) ALLU[s] = { s, n, f, d: c.d, off: off }; }));
const DIMN = ['L', 'M', 'T', 'I', 'Θ', 'N', 'J']; const DIMAR = ['الطول', 'الكتلة', 'الزمن', 'التيار', 'الحرارة', 'المادة', 'الإضاءة'];
const SUP = (n: number) => String(n).replace(/-/g, '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
const dimStr = (d: Dim) => d.map((e, i) => (e ? DIMN[i] + (e !== 1 ? SUP(e) : '') : '')).filter(Boolean).join('·') || 'بلا أبعاد';
const dimAr = (d: Dim) => d.map((e, i) => (e ? DIMAR[i] + (e !== 1 ? SUP(e) : '') : '')).filter(Boolean).join(' × ') || 'بلا أبعاد';
function parseUnitExpr(s: string): { f: number; d: Dim; single?: Unit } {
  const t = s.replace(/\s+/g, '').replace(/·/g, '*').replace(/²/g, '^2').replace(/³/g, '^3').replace(/°C/g, 'degC').replace(/°F/g, 'degF').replace(/Ω/g, 'ohm').replace(/μ/g, 'u').replace(/µ/g, 'u'); if (!t) throw new UserErr('وحدة فارغة');
  let i = 0;
  const atom = (): { f: number; d: Dim; single?: Unit } => {
    if (t[i] === '(') { i++; const r = expr(); if (t[i] !== ')') throw new UserErr('قوس غير مغلق في الوحدة'); i++; return pw(r); }
    let j = i; while (j < t.length && !'*/^()'.includes(t[j])) j++; const name = t.slice(i, j); i = j;
    // اسم مركب مثل m/s معرّف مباشرة في القاموس
    let u = ALLU[name]; if (!u) { const alt = Object.keys(ALLU).find((k) => k.toLowerCase() === name.toLowerCase() && name.length > 2); if (alt) u = ALLU[alt]; }
    if (!u) throw new UserErr(`وحدة غير معروفة: «${name}». أمثلة: m, km, kg, N, J, Pa, psi, mph, degC, kWh`);
    return pw({ f: u.f, d: u.d, single: u });
  };
  const pw = (a: { f: number; d: Dim; single?: Unit }) => { if (t[i] === '^') { i++; let j = i; if (t[j] === '-') j++; while (/\d/.test(t[j] || '')) j++; const n = Number(t.slice(i, j)); if (!Number.isFinite(n)) throw new UserErr('أس غير صالح'); i = j; return { f: a.f ** n, d: a.d.map((x) => x * n), single: undefined }; } return a; };
  const expr = (): { f: number; d: Dim; single?: Unit } => { let a = atom(); while (i < t.length && (t[i] === '*' || t[i] === '/')) { const op = t[i++]; const b = atom(); a = op === '*' ? { f: a.f * b.f, d: a.d.map((x, k) => x + b.d[k]) } : { f: a.f / b.f, d: a.d.map((x, k) => x - b.d[k]) }; } return a; };
  const r = expr(); if (i < t.length) throw new UserErr('صيغة وحدة غير صحيحة'); return r;
}
function convert(val: number, from: string, to: string) {
  const a = parseUnitExpr(from), b = parseUnitExpr(to);
  if (a.d.some((x, i) => x !== b.d[i])) throw new UserErr(`⛔ تحويل غير صحيح: أبعاد غير متوافقة — «${from}» ← ${dimAr(a.d)} [${dimStr(a.d)}] بينما «${to}» ← ${dimAr(b.d)} [${dimStr(b.d)}]`);
  if (a.single?.off !== undefined || b.single?.off !== undefined) { const ua = a.single!, ub = b.single!; const k = (val + (ua.off ?? 0) / ua.f) * ua.f; const out = k / ub.f - (ub.off ?? 0) / ub.f; return out; }
  return (val * a.f) / b.f;
}
export function UnitsSection() {
  const [cat, setCat] = useState('len'); const c = CATS_U.find((x) => x.id === cat)!;
  const [from, setFrom] = useState('m'); const [to, setTo] = useState('ft'); const [v, setV] = useState('1');
  const [free, setFree] = useState('90 km/h to m/s'); const [fr, setFr] = useState<{ ok: boolean; text: string } | null>(null);
  const setC = (id: string) => { const cc = CATS_U.find((x) => x.id === id)!; setCat(id); setFrom(cc.units[0][0]); setTo(cc.units[Math.min(1, cc.units.length - 1)][0]); };
  const res = useMemo(() => { try { const n = num(v, 'القيمة'); return { ok: true as const, x: convert(n, from, to) }; } catch (e: any) { return { ok: false as const, text: e.message }; } }, [v, from, to]);
  const doFree = () => { try { const m = /^\s*(-?[\d.eE+\-]+)\s*(.+?)\s+(?:to|in|->|إلى|الى|=>)\s+(.+)\s*$/i.exec(free); if (!m) throw new UserErr('الصيغة: «90 km/h to m/s» — قيمة ثم وحدة ثم to ثم وحدة الهدف'); const x = convert(Number(m[1]), m[2], m[3]); setFr({ ok: true, text: `${m[1]} ${m[2]} = ${pl(x, 12)} ${m[3]}` }); } catch (e: any) { setFr({ ok: false, text: e.message }); } };
  const all = res.ok ? c.units.map(([s, n]) => { try { return [s, n, convert(num(v), from, s)] as const; } catch { return null; } }).filter(Boolean) as (readonly [string, string, number])[] : [];
  return (
    <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="tabs noscroll">{CATS_U.map((x) => <button key={x.id} className={'chip' + (x.id === cat ? ' on' : '')} onClick={() => setC(x.id)}>{x.name}</button>)}</div>
      <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="muted text-xs">أبعاد الفئة: {dimAr(c.d)} [{dimStr(c.d)}] — يُرفض أي تحويل بين فئات غير متوافقة الأبعاد.</div>
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-3"><div><label className="label">القيمة</label><input className="input ltr mono" value={v} onChange={(e) => setV(e.target.value)} inputMode="decimal" /></div><div><label className="label">من</label><select className="select" value={from} onChange={(e) => setFrom(e.target.value)}>{c.units.map(([s, n]) => <option key={s} value={s}>{n} ({s})</option>)}</select></div><div><label className="label">إلى</label><select className="select" value={to} onChange={(e) => setTo(e.target.value)}>{c.units.map(([s, n]) => <option key={s} value={s}>{n} ({s})</option>)}</select></div></div>
        <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => { setFrom(to); setTo(from); }}>⇄ تبديل</button>
        {res.ok ? <div style={{ fontSize: '1.4rem', direction: 'ltr', textAlign: 'center', padding: 10, overflowX: 'auto' }}><Tex tex={`${tx(Number(v) || 0, 12)}\\ \\text{${from}}=\\mathbf{${tx(res.x, 12)}}\\ \\text{${to}}`} /></div> : <div className="diag error">{res.text}</div>}
      </div>
      {res.ok && <div className="card pad"><div className="h2">كل وحدات الفئة</div><div style={{ maxHeight: 300, overflow: 'auto' }}><table className="tbl"><tbody>{all.map(([s, n, x]) => <tr key={s}><td>{n}</td><td dir="ltr">{s}</td><td dir="ltr">{pl(x, 10)}</td></tr>)}</tbody></table></div></div>}
      <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><div className="h2">تحويل حر بالتعبير (مع فحص الأبعاد)</div><div className="muted text-xs">أمثلة: «5 kW to hp» ، «30 psi to kPa» ، «100 degF to degC» ، «10 m/s^2 to g0» ، «1 kWh to J» ، «9.8 kg*m/s2 to N»</div>
        <div style={{ display: 'flex', gap: 6 }}><input className="input ltr mono" value={free} onChange={(e) => setFree(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && doFree()} /><button className="btn primary" onClick={doFree}>حوّل</button></div>
        {fr && <div className={'diag ' + (fr.ok ? 'info' : 'error')} dir={fr.ok ? 'ltr' : 'rtl'}>{fr.text}</div>}
      </div>
    </div>
  );
}

// ================= الثوابت العلمية =================
export function ConstantsSection() {
  const fav = useStore((s) => s.favConsts); const custom = useStore((s) => s.customConsts);
  const [q, setQ] = useState(''); const [cat, setCat] = useState('all'); const [nn, setNn] = useState({ name: '', id: '', value: '', unit: '' });
  const rows = CONSTANTS.filter((c) => (cat === 'all' || (cat === 'fav' ? fav.includes(c.id) : c.cat === cat)) && (!q || (c.name + c.en + c.id + c.unit).toLowerCase().includes(q.toLowerCase())));
  const prec = (c: typeof CONSTANTS[number]) => (c.unc === 0 ? 'دقيقة (بالتعريف)' : `±${c.unc.toExponential(1)} (${Math.max(0, Math.round(-Math.log10(c.unc / Math.abs(c.value))))} خانات موثوقة)`);
  return (
    <div style={{ maxWidth: 980, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="muted text-sm">إصدار القيم: <b>{CONST_VERSION}</b>. القيم الدقيقة هي المحددة بتعريف النظام الدولي SI. اضغط «إدراج» لوضع الرمز في الحاسبة (يُحسب بقيمته)، أو أضف ثوابتك الخاصة.</div>
      <input className="input" placeholder="ابحث: سرعة الضوء، Planck، kB…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="tabs noscroll"><button className={'chip' + (cat === 'all' ? ' on' : '')} onClick={() => setCat('all')}>الكل</button><button className={'chip' + (cat === 'fav' ? ' on' : '')} onClick={() => setCat('fav')}>★ المفضلة</button>{Object.entries(CATS).map(([k, l]) => <button key={k} className={'chip' + (cat === k ? ' on' : '')} onClick={() => setCat(k)}>{l}</button>)}</div>
      <div style={{ display: 'grid', gap: 8 }} className="grid-cols-1 md:grid-cols-2">
        {rows.map((c) => (
          <div key={c.id} className="card pad" style={{ boxShadow: 'none' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>{c.name}</b><Tex tex={c.tex} /></div>
            <div dir="ltr" style={{ margin: '6px 0', fontSize: '1.05rem', fontFamily: 'ui-monospace,monospace', overflowX: 'auto' }}>{c.value.toPrecision(12)} {c.unit}</div>
            <div className="muted text-xs">الدقة: {prec(c)} • المصدر: {c.src}{c.derived ? ' • مشتقة' : ''}</div>
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <button className="btn sm primary" onClick={() => sendToCalc(c.tex)}>إدراج في الحاسبة</button>
              <button className="btn sm" onClick={async () => toast((await copyText(String(c.value))) ? 'نُسخت القيمة' : 'تعذّر')}><Icon name="copy" size={14} /> القيمة</button>
              <button className="btn sm" onClick={() => actions.toggleFavConst(c.id)}><Icon name="star" size={14} />{fav.includes(c.id) ? ' مُفضّلة' : ' مفضلة'}</button>
            </div>
          </div>
        ))}
      </div>
      <div className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><div className="h2">ثوابتي المخصصة</div>
        <div className="muted text-xs">اسم الرمز يبدأ بحرف ويحوي حروفاً/أرقاماً/شرطة سفلية (مثل K_1). تُحفظ محلياً وتتوفر في الحاسبة. لتحديث ثوابت CODATA عند صدور إصدار جديد أضفها هنا بالاسم ذاته أو استورد ملف JSON.</div>
        <div className="grid gap-2 grid-cols-2 md:grid-cols-4"><input className="input" placeholder="الاسم" value={nn.name} onChange={(e) => setNn({ ...nn, name: e.target.value })} /><input className="input ltr" placeholder="الرمز مثل K_1" value={nn.id} onChange={(e) => setNn({ ...nn, id: e.target.value })} /><input className="input ltr" placeholder="القيمة" value={nn.value} onChange={(e) => setNn({ ...nn, value: e.target.value })} /><input className="input ltr" placeholder="الوحدة" value={nn.unit} onChange={(e) => setNn({ ...nn, unit: e.target.value })} /></div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button className="btn primary" onClick={() => { try { if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(nn.id)) throw new UserErr('رمز غير صالح'); const value = num(nn.value); actions.setCustomConsts([...custom.filter((x) => x.id !== nn.id), { id: nn.id, name: nn.name || nn.id, value, unit: nn.unit, tex: nn.id.replace(/_(\w+)/, '_{$1}') }]); setNn({ name: '', id: '', value: '', unit: '' }); toast('حُفظ الثابت'); } catch (e: any) { toast(e.message); } }}>إضافة</button>
          <button className="btn" onClick={() => download('my-constants.json', JSON.stringify(custom, null, 1))}>تصدير</button>
          <label className="btn" style={{ cursor: 'pointer' }}>استيراد JSON<input type="file" accept=".json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!Array.isArray(d)) throw 0; actions.setCustomConsts(d.filter((x: any) => x.id && Number.isFinite(x.value))); toast('تم الاستيراد'); } catch { toast('ملف غير صالح'); } }} /></label></div>
        {custom.map((c) => <div className="row" key={c.id}><span><b dir="ltr">{c.id}</b> {c.name} = <span dir="ltr">{c.value} {c.unit}</span></span><span><button className="btn sm" onClick={() => sendToCalc(c.tex)}>إدراج</button> <button className="btn sm danger" onClick={() => actions.setCustomConsts(custom.filter((x) => x.id !== c.id))}><Icon name="trash" size={14} /></button></span></div>)}
      </div>
    </div>
  );
}
void R; void qmat; void texQ; void parseExpr; void tx;
