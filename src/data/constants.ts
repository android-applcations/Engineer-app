// مكتبة الثوابت العلمية — القيم الفيزيائية من CODATA 2022 والقيم المحددة بالنظام الدولي SI (2019)
export interface Const {
  id: string;        // الاسم الذي يفهمه المحلل (c_0 ...)
  tex: string;       // الرمز بصيغة LaTeX للإدخال والعرض
  name: string;
  en: string;
  value: number;
  unc: number;       // عدم اليقين المعياري المطلق (0 = قيمة دقيقة بالتعريف)
  unit: string;
  cat: 'math' | 'universal' | 'em' | 'atomic' | 'thermo' | 'astro' | 'planck';
  src: string;
  exact?: boolean;
  derived?: boolean;
}
export const CONST_VERSION = 'CODATA 2022 / SI 2019';
const PI = Math.PI;
const c = 299792458, h = 6.62607015e-34, kB = 1.380649e-23, NA = 6.02214076e23, e = 1.602176634e-19;
const me = 9.1093837139e-31, mp = 1.67262192595e-27, mn = 1.67492750056e-27, eps0 = 8.8541878188e-12, mu0 = 1.25663706127e-6;
const hbar = h / (2 * PI), Rg = NA * kB, F = NA * e, G = 6.6743e-11;
const alpha = 7.2973525643e-3, Rinf = 10973731.568157, u = 1.66053906892e-27;

export const CONSTANTS: Const[] = [
  { id: 'phi_g', tex: '\\varphi', name: 'العدد الذهبي φ', en: 'Golden ratio', value: (1 + Math.sqrt(5)) / 2, unc: 0, unit: '', cat: 'math', src: '(1+√5)/2', derived: true },
  { id: 'gamma_E', tex: '\\gamma_{E}', name: 'ثابت أويلر–ماسكيروني γ', en: 'Euler–Mascheroni', value: 0.5772156649015329, unc: 0, unit: '', cat: 'math', src: 'OEIS A001620' },
  { id: 'Catalan', tex: '\\mathrm{Catalan}', name: 'ثابت كاتالان', en: 'Catalan', value: 0.915965594177219, unc: 0, unit: '', cat: 'math', src: 'OEIS A006752' },
  { id: 'zeta3', tex: '\\zeta_{3}', name: 'ثابت أبيري ζ(3)', en: 'Apéry', value: 1.2020569031595942, unc: 0, unit: '', cat: 'math', src: 'OEIS A002117' },
  { id: 'c_0', tex: 'c_{0}', name: 'سرعة الضوء في الفراغ', en: 'Speed of light', value: c, unc: 0, unit: 'm/s', cat: 'universal', src: 'SI 2019 (دقيق)', exact: true },
  { id: 'h_P', tex: 'h_{P}', name: 'ثابت بلانك', en: 'Planck constant', value: h, unc: 0, unit: 'J·s', cat: 'universal', src: 'SI 2019 (دقيق)', exact: true },
  { id: 'hbar', tex: '\\hbar', name: 'ثابت بلانك المختزل ħ', en: 'Reduced Planck', value: hbar, unc: 0, unit: 'J·s', cat: 'universal', src: 'h/2π', exact: true, derived: true },
  { id: 'G_N', tex: 'G_{N}', name: 'ثابت الجاذبية العام', en: 'Gravitational constant', value: G, unc: 1.5e-15, unit: 'm³/(kg·s²)', cat: 'universal', src: 'CODATA 2022' },
  { id: 'g_n', tex: 'g_{n}', name: 'التسارع المعياري للجاذبية', en: 'Standard gravity', value: 9.80665, unc: 0, unit: 'm/s²', cat: 'universal', src: 'CGPM 1901 (دقيق)', exact: true },
  { id: 'q_e', tex: 'q_{e}', name: 'الشحنة الأولية', en: 'Elementary charge', value: e, unc: 0, unit: 'C', cat: 'em', src: 'SI 2019 (دقيق)', exact: true },
  { id: 'eps_0', tex: '\\varepsilon_{0}', name: 'سماحية الفراغ', en: 'Vacuum permittivity', value: eps0, unc: 1.4e-21, unit: 'F/m', cat: 'em', src: 'CODATA 2022' },
  { id: 'mu_0', tex: '\\mu_{0}', name: 'نفاذية الفراغ', en: 'Vacuum permeability', value: mu0, unc: 2.0e-16, unit: 'N/A²', cat: 'em', src: 'CODATA 2022' },
  { id: 'k_e', tex: 'k_{e}', name: 'ثابت كولوم', en: 'Coulomb constant', value: 1 / (4 * PI * eps0), unc: 1.4e-1, unit: 'N·m²/C²', cat: 'em', src: '1/(4πε₀)', derived: true },
  { id: 'F_c', tex: 'F_{c}', name: 'ثابت فاراداي', en: 'Faraday constant', value: F, unc: 0, unit: 'C/mol', cat: 'em', src: 'N_A·e (دقيق)', exact: true, derived: true },
  { id: 'Z_0', tex: 'Z_{0}', name: 'ممانعة الفراغ', en: 'Impedance of vacuum', value: mu0 * c, unc: 1.3e-7, unit: 'Ω', cat: 'em', src: 'μ₀c', derived: true },
  { id: 'R_K', tex: 'R_{K}', name: 'ثابت فون كليتزينغ', en: 'von Klitzing', value: h / (e * e), unc: 0, unit: 'Ω', cat: 'em', src: 'h/e² (دقيق)', exact: true, derived: true },
  { id: 'mu_B', tex: '\\mu_{B}', name: 'مغنطون بور', en: 'Bohr magneton', value: (e * hbar) / (2 * me), unc: 2.9e-33, unit: 'J/T', cat: 'em', src: 'eħ/2mₑ', derived: true },
  { id: 'N_A', tex: 'N_{A}', name: 'عدد أفوجادرو', en: 'Avogadro constant', value: NA, unc: 0, unit: '1/mol', cat: 'thermo', src: 'SI 2019 (دقيق)', exact: true },
  { id: 'k_B', tex: 'k_{B}', name: 'ثابت بولتزمان', en: 'Boltzmann constant', value: kB, unc: 0, unit: 'J/K', cat: 'thermo', src: 'SI 2019 (دقيق)', exact: true },
  { id: 'R_g', tex: 'R_{g}', name: 'ثابت الغازات العام', en: 'Molar gas constant', value: Rg, unc: 0, unit: 'J/(mol·K)', cat: 'thermo', src: 'N_A·k_B (دقيق)', exact: true, derived: true },
  { id: 'sigma_SB', tex: '\\sigma_{SB}', name: 'ثابت ستيفان–بولتزمان', en: 'Stefan–Boltzmann', value: (PI ** 2 * kB ** 4) / (60 * hbar ** 3 * c ** 2), unc: 0, unit: 'W/(m²·K⁴)', cat: 'thermo', src: 'π²k⁴/60ħ³c² (دقيق)', exact: true, derived: true },
  { id: 'b_W', tex: 'b_{W}', name: 'ثابت إزاحة فين', en: 'Wien displacement', value: (h * c) / (kB * 4.965114231744276), unc: 0, unit: 'm·K', cat: 'thermo', src: 'hc/(k·4.9651…) (دقيق)', exact: true, derived: true },
  { id: 'atm', tex: '\\mathrm{atm}', name: 'الضغط الجوي المعياري', en: 'Standard atmosphere', value: 101325, unc: 0, unit: 'Pa', cat: 'thermo', src: 'CGPM 1954 (دقيق)', exact: true },
  { id: 'V_m', tex: 'V_{m}', name: 'الحجم المولي (273.15K، 1atm)', en: 'Molar volume', value: (Rg * 273.15) / 101325, unc: 0, unit: 'm³/mol', cat: 'thermo', src: 'RT/p (دقيق)', exact: true, derived: true },
  { id: 'm_e', tex: 'm_{e}', name: 'كتلة الإلكترون', en: 'Electron mass', value: me, unc: 2.8e-40, unit: 'kg', cat: 'atomic', src: 'CODATA 2022' },
  { id: 'm_p', tex: 'm_{p}', name: 'كتلة البروتون', en: 'Proton mass', value: mp, unc: 5.2e-37, unit: 'kg', cat: 'atomic', src: 'CODATA 2022' },
  { id: 'm_n', tex: 'm_{n}', name: 'كتلة النيوترون', en: 'Neutron mass', value: mn, unc: 8.5e-37, unit: 'kg', cat: 'atomic', src: 'CODATA 2022' },
  { id: 'm_u', tex: 'm_{u}', name: 'وحدة الكتلة الذرية الموحدة', en: 'Atomic mass unit', value: u, unc: 5.2e-37, unit: 'kg', cat: 'atomic', src: 'CODATA 2022' },
  { id: 'alpha_fs', tex: '\\alpha_{fs}', name: 'ثابت البنية الدقيقة α', en: 'Fine-structure constant', value: alpha, unc: 1.1e-12, unit: '', cat: 'atomic', src: 'CODATA 2022' },
  { id: 'R_inf', tex: 'R_{\\infty}', name: 'ثابت ريدبرغ', en: 'Rydberg constant', value: Rinf, unc: 1.2e-5, unit: '1/m', cat: 'atomic', src: 'CODATA 2022' },
  { id: 'a_0', tex: 'a_{0}', name: 'نصف قطر بور', en: 'Bohr radius', value: 5.29177210544e-11, unc: 8.2e-21, unit: 'm', cat: 'atomic', src: 'CODATA 2022' },
  { id: 'E_h', tex: 'E_{h}', name: 'طاقة هارتري', en: 'Hartree energy', value: 2 * Rinf * h * c, unc: 8.5e-30, unit: 'J', cat: 'atomic', src: '2R∞hc', derived: true },
  { id: 'r_e', tex: 'r_{e}', name: 'نصف القطر التقليدي للإلكترون', en: 'Classical electron radius', value: (alpha * alpha * 5.29177210544e-11), unc: 1.1e-24, unit: 'm', cat: 'atomic', src: 'α²a₀', derived: true },
  { id: 'lam_C', tex: '\\lambda_{C}', name: 'طول كومبتون للإلكترون', en: 'Compton wavelength', value: h / (me * c), unc: 4.0e-22, unit: 'm', cat: 'atomic', src: 'h/mₑc', derived: true },
  { id: 'mp_me', tex: '\\mu_{pe}', name: 'نسبة كتلة البروتون إلى الإلكترون', en: 'Proton–electron mass ratio', value: 1836.152673426, unc: 3.2e-8, unit: '', cat: 'atomic', src: 'CODATA 2022' },
  { id: 'eV', tex: '\\mathrm{eV}', name: 'إلكترون فولت', en: 'Electronvolt', value: e, unc: 0, unit: 'J', cat: 'atomic', src: 'SI 2019 (دقيق)', exact: true },
  { id: 'AU', tex: '\\mathrm{AU}', name: 'الوحدة الفلكية', en: 'Astronomical unit', value: 149597870700, unc: 0, unit: 'm', cat: 'astro', src: 'IAU 2012 (دقيق)', exact: true },
  { id: 'ly', tex: '\\mathrm{ly}', name: 'السنة الضوئية', en: 'Light-year', value: c * 365.25 * 86400, unc: 0, unit: 'm', cat: 'astro', src: 'c × 365.25 يوماً (دقيق)', exact: true, derived: true },
  { id: 'pc', tex: '\\mathrm{pc}', name: 'فرسخ فلكي', en: 'Parsec', value: (648000 / PI) * 149597870700, unc: 0, unit: 'm', cat: 'astro', src: '648000/π AU (دقيق)', exact: true, derived: true },
  { id: 'l_P', tex: 'l_{P}', name: 'طول بلانك', en: 'Planck length', value: Math.sqrt((hbar * G) / c ** 3), unc: 6.0e-40, unit: 'm', cat: 'planck', src: '√(ħG/c³)', derived: true },
  { id: 't_P', tex: 't_{P}', name: 'زمن بلانك', en: 'Planck time', value: Math.sqrt((hbar * G) / c ** 5), unc: 2.0e-48, unit: 's', cat: 'planck', src: '√(ħG/c⁵)', derived: true },
  { id: 'm_P', tex: 'm_{P}', name: 'كتلة بلانك', en: 'Planck mass', value: Math.sqrt((hbar * c) / G), unc: 1.6e-12, unit: 'kg', cat: 'planck', src: '√(ħc/G)', derived: true },
];

export const CATS: Record<string, string> = { math: 'رياضية', universal: 'عامة', em: 'كهرومغناطيسية', atomic: 'ذرية ونووية', thermo: 'حرارية وكيميائية', astro: 'فلكية', planck: 'وحدات بلانك' };

export const CONST_VALUES: Record<string, number> = {};
for (const k of CONSTANTS) CONST_VALUES[k.id] = k.value;
// الرموز الإضافية كما يكتبها المحرر
CONST_VALUES['varphi'] = CONST_VALUES['phi_g'];
CONST_VALUES['zeta_3'] = CONST_VALUES['zeta3'];
CONST_VALUES['Catalan'] = CONST_VALUES['Catalan'];
CONST_VALUES['mu_pe'] = CONST_VALUES['mp_me'];
CONST_VALUES['sigma_SB'] = CONST_VALUES['sigma_SB'];
CONST_VALUES['eps_0'] = CONST_VALUES['eps_0'];
CONST_VALUES['e_0'] = CONST_VALUES['eps_0'];
CONST_VALUES['atm'] = CONST_VALUES['atm'];
CONST_VALUES['eV'] = CONST_VALUES['eV'];
CONST_VALUES['R_infty'] = CONST_VALUES['R_inf'];
CONST_VALUES['varepsilon_0'] = CONST_VALUES['eps_0'];
CONST_VALUES['lambda_C'] = CONST_VALUES['lam_C'];
