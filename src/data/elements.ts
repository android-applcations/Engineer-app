// العناصر الكيميائية: الكتل الذرية القياسية (IUPAC المختصرة) والسالبية الكهربية (باولنج)
export interface El { z: number; s: string; ar: string; en: string; m: number; en_: number | null; row: number; col: number; cat: string; state: string; cfg: string; block: string; group: number | null; period: number }
const RAW = `H|هيدروجين|Hydrogen|1.008|2.20;He|هيليوم|Helium|4.0026|;Li|ليثيوم|Lithium|6.94|0.98;Be|بريليوم|Beryllium|9.0122|1.57;B|بورون|Boron|10.81|2.04;C|كربون|Carbon|12.011|2.55;N|نيتروجين|Nitrogen|14.007|3.04;O|أكسجين|Oxygen|15.999|3.44;F|فلور|Fluorine|18.998|3.98;Ne|نيون|Neon|20.180|;Na|صوديوم|Sodium|22.990|0.93;Mg|مغنيسيوم|Magnesium|24.305|1.31;Al|ألومنيوم|Aluminium|26.982|1.61;Si|سيليكون|Silicon|28.085|1.90;P|فوسفور|Phosphorus|30.974|2.19;S|كبريت|Sulfur|32.06|2.58;Cl|كلور|Chlorine|35.45|3.16;Ar|أرغون|Argon|39.948|;K|بوتاسيوم|Potassium|39.098|0.82;Ca|كالسيوم|Calcium|40.078|1.00;Sc|سكانديوم|Scandium|44.956|1.36;Ti|تيتانيوم|Titanium|47.867|1.54;V|فاناديوم|Vanadium|50.942|1.63;Cr|كروم|Chromium|51.996|1.66;Mn|منغنيز|Manganese|54.938|1.55;Fe|حديد|Iron|55.845|1.83;Co|كوبالت|Cobalt|58.933|1.88;Ni|نيكل|Nickel|58.693|1.91;Cu|نحاس|Copper|63.546|1.90;Zn|زنك|Zinc|65.38|1.65;Ga|غاليوم|Gallium|69.723|1.81;Ge|جرمانيوم|Germanium|72.630|2.01;As|زرنيخ|Arsenic|74.922|2.18;Se|سيلينيوم|Selenium|78.971|2.55;Br|بروم|Bromine|79.904|2.96;Kr|كريبتون|Krypton|83.798|3.00;Rb|روبيديوم|Rubidium|85.468|0.82;Sr|سترونشيوم|Strontium|87.62|0.95;Y|إتريوم|Yttrium|88.906|1.22;Zr|زركونيوم|Zirconium|91.224|1.33;Nb|نيوبيوم|Niobium|92.906|1.6;Mo|موليبدينوم|Molybdenum|95.95|2.16;Tc|تكنيشيوم|Technetium|98|1.9;Ru|روثينيوم|Ruthenium|101.07|2.2;Rh|روديوم|Rhodium|102.91|2.28;Pd|بلاديوم|Palladium|106.42|2.20;Ag|فضة|Silver|107.87|1.93;Cd|كادميوم|Cadmium|112.41|1.69;In|إنديوم|Indium|114.82|1.78;Sn|قصدير|Tin|118.71|1.96;Sb|أنتيمون|Antimony|121.76|2.05;Te|تيلوريوم|Tellurium|127.60|2.1;I|يود|Iodine|126.90|2.66;Xe|زينون|Xenon|131.29|2.6;Cs|سيزيوم|Caesium|132.91|0.79;Ba|باريوم|Barium|137.33|0.89;La|لانثانوم|Lanthanum|138.91|1.10;Ce|سيريوم|Cerium|140.12|1.12;Pr|براسيوديميوم|Praseodymium|140.91|1.13;Nd|نيوديميوم|Neodymium|144.24|1.14;Pm|بروميثيوم|Promethium|145|;Sm|ساماريوم|Samarium|150.36|1.17;Eu|يوروبيوم|Europium|151.96|;Gd|غادولينيوم|Gadolinium|157.25|1.20;Tb|تيربيوم|Terbium|158.93|;Dy|ديسبروسيوم|Dysprosium|162.50|1.22;Ho|هولميوم|Holmium|164.93|1.23;Er|إربيوم|Erbium|167.26|1.24;Tm|ثوليوم|Thulium|168.93|1.25;Yb|إتربيوم|Ytterbium|173.05|;Lu|لوتيتيوم|Lutetium|174.97|1.27;Hf|هافنيوم|Hafnium|178.49|1.3;Ta|تانتالوم|Tantalum|180.95|1.5;W|تنغستن|Tungsten|183.84|2.36;Re|رينيوم|Rhenium|186.21|1.9;Os|أوزميوم|Osmium|190.23|2.2;Ir|إيريديوم|Iridium|192.22|2.20;Pt|بلاتين|Platinum|195.08|2.28;Au|ذهب|Gold|196.97|2.54;Hg|زئبق|Mercury|200.59|2.00;Tl|ثاليوم|Thallium|204.38|1.62;Pb|رصاص|Lead|207.2|2.33;Bi|بزموت|Bismuth|208.98|2.02;Po|بولونيوم|Polonium|209|2.0;At|أستاتين|Astatine|210|2.2;Rn|رادون|Radon|222|;Fr|فرانسيوم|Francium|223|0.7;Ra|راديوم|Radium|226|0.9;Ac|أكتينيوم|Actinium|227|1.1;Th|ثوريوم|Thorium|232.04|1.3;Pa|بروتأكتينيوم|Protactinium|231.04|1.5;U|يورانيوم|Uranium|238.03|1.38;Np|نبتونيوم|Neptunium|237|1.36;Pu|بلوتونيوم|Plutonium|244|1.28;Am|أمريسيوم|Americium|243|1.3;Cm|كوريوم|Curium|247|1.3;Bk|بيركيليوم|Berkelium|247|1.3;Cf|كاليفورنيوم|Californium|251|1.3;Es|أينشتاينيوم|Einsteinium|252|1.3;Fm|فرميوم|Fermium|257|1.3;Md|مندليفيوم|Mendelevium|258|1.3;No|نوبليوم|Nobelium|259|1.3;Lr|لورنسيوم|Lawrencium|266|;Rf|رذرفورديوم|Rutherfordium|267|;Db|دوبنيوم|Dubnium|268|;Sg|سيبورغيوم|Seaborgium|269|;Bh|بوريوم|Bohrium|270|;Hs|هاسيوم|Hassium|277|;Mt|مايتنريوم|Meitnerium|278|;Ds|دارمشتاتيوم|Darmstadtium|281|;Rg|رونتجينيوم|Roentgenium|282|;Cn|كوبرنيسيوم|Copernicium|285|;Nh|نيهونيوم|Nihonium|286|;Fl|فليروفيوم|Flerovium|289|;Mc|موسكوفيوم|Moscovium|290|;Lv|ليفرموريوم|Livermorium|293|;Ts|تينيسين|Tennessine|294|;Og|أوغانيسون|Oganesson|294|`;
const EXC: Record<number, string> = { 24: '[Ar] 3d5 4s1', 29: '[Ar] 3d10 4s1', 41: '[Kr] 4d4 5s1', 42: '[Kr] 4d5 5s1', 44: '[Kr] 4d7 5s1', 45: '[Kr] 4d8 5s1', 46: '[Kr] 4d10', 47: '[Kr] 4d10 5s1', 57: '[Xe] 5d1 6s2', 58: '[Xe] 4f1 5d1 6s2', 64: '[Xe] 4f7 5d1 6s2', 78: '[Xe] 4f14 5d9 6s1', 79: '[Xe] 4f14 5d10 6s1', 89: '[Rn] 6d1 7s2', 90: '[Rn] 6d2 7s2', 91: '[Rn] 5f2 6d1 7s2', 92: '[Rn] 5f3 6d1 7s2', 93: '[Rn] 5f4 6d1 7s2', 96: '[Rn] 5f7 6d1 7s2', 103: '[Rn] 5f14 7s2 7p1' };
const ORDER = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p', '6s', '4f', '5d', '6p', '7s', '5f', '6d', '7p'];
const CAP: Record<string, number> = { s: 2, p: 6, d: 10, f: 14 };
const NOBLE: [number, string][] = [[86, '[Rn]'], [54, '[Xe]'], [36, '[Kr]'], [18, '[Ar]'], [10, '[Ne]'], [2, '[He]']];
function config(z: number): string {
  if (EXC[z]) return EXC[z];
  let left = z; const filled: string[] = []; const occ: Record<string, number> = {};
  for (const o of ORDER) { const n = Math.min(CAP[o[1]], left); if (n <= 0) break; occ[o] = n; left -= n; filled.push(o); }
  const core = NOBLE.find(([n]) => n < z); let start = 0; let pre = '';
  if (core) { pre = core[1] + ' '; const coreOcc: Record<string, number> = {}; let l2 = core[0]; for (const o of ORDER) { const n = Math.min(CAP[o[1]], l2); if (n <= 0) break; coreOcc[o] = n; l2 -= n; } start = Object.keys(coreOcc).length; }
  const sup = (o: string) => `${o}${occ[o]}`;
  const rest = filled.slice(start).sort((a, b) => (a[0] === b[0] ? 'spdf'.indexOf(a[1]) - 'spdf'.indexOf(b[1]) : +a[0] - +b[0])).map(sup);
  return (pre + rest.join(' ')).trim();
}
function layout(z: number): { row: number; col: number; period: number; group: number | null; block: string } {
  const per = z <= 2 ? 1 : z <= 10 ? 2 : z <= 18 ? 3 : z <= 36 ? 4 : z <= 54 ? 5 : z <= 86 ? 6 : 7;
  const starts = [0, 0, 2, 10, 18, 36, 54, 86]; const i = z - starts[per];
  if (per === 1) return { row: 1, col: z === 1 ? 1 : 18, period: 1, group: z === 1 ? 1 : 18, block: 's' };
  if (per <= 3) { const col = i <= 2 ? i : i + 10; return { row: per, col, period: per, group: col, block: i <= 2 ? 's' : 'p' }; }
  if (per <= 5) { return { row: per, col: i, period: per, group: i, block: i <= 2 ? 's' : i <= 12 ? 'd' : 'p' }; }
  // الدورتان 6 و7
  if (i <= 2) return { row: per, col: i, period: per, group: i, block: 's' };
  if (i <= 17) return { row: per === 6 ? 9 : 10, col: i - 3 + 3, period: per, group: null, block: 'f' };
  const j = i - 14; return { row: per, col: j, period: per, group: j, block: j <= 12 ? 'd' : 'p' };
}
function category(z: number, group: number | null, block: string): string {
  if (z === 1) return 'لا فلز'; if ([2, 10, 18, 36, 54, 86, 118].includes(z)) return 'غاز نبيل';
  if (block === 'f') return z >= 57 && z <= 71 ? 'لانثانيدات' : 'أكتينيدات';
  if (group === 1) return 'فلز قلوي'; if (group === 2) return 'فلز قلوي أرضي'; if (group === 17) return 'هالوجين';
  if ([5, 14, 32, 33, 51, 52].includes(z)) return 'شبه فلز';
  if ([6, 7, 8, 15, 16, 34].includes(z)) return 'لا فلز';
  if (z >= 109 && z <= 118) return 'غير معروف (متوقع فلز)';
  if (block === 'd') return 'فلز انتقالي'; return 'فلز ما بعد الانتقالي';
}
const GAS = new Set([1, 2, 7, 8, 9, 10, 17, 18, 36, 54, 86]);
export const ELEMENTS: El[] = RAW.split(';').map((r, k) => {
  const [s, ar, en, m, e] = r.split('|'); const z = k + 1; const L = layout(z);
  return { z, s, ar, en, m: Number(m), en_: e ? Number(e) : null, ...L, cat: category(z, L.group, L.block), state: z >= 104 || z === 87 || z === 85 ? 'غير معروفة' : GAS.has(z) ? 'غاز' : z === 35 || z === 80 ? 'سائل' : 'صلب', cfg: config(z) };
});
export const EL_BY_SYMBOL: Record<string, El> = Object.fromEntries(ELEMENTS.map((e) => [e.s, e]));
export const CAT_COLORS: Record<string, string> = { 'لا فلز': '#7dd3a8', 'غاز نبيل': '#c4a7f5', 'فلز قلوي': '#ff9b8a', 'فلز قلوي أرضي': '#ffc58a', 'هالوجين': '#ffe07a', 'شبه فلز': '#a8d8e8', 'فلز انتقالي': '#9fb8ff', 'فلز ما بعد الانتقالي': '#b9c4d6', 'لانثانيدات': '#f5a3d4', 'أكتينيدات': '#e8b0e0', 'غير معروف (متوقع فلز)': '#d0d0d0' };
// الكتلة المولية من صيغة كيميائية مع أقواس ومتهدرات
export function parseFormula(f: string): Record<string, number> {
  const s = f.replace(/\s+/g, '').replace(/[·•*]/g, '.').replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 8320));
  const parseGroup = (str: string): Record<string, number> => {
    const stack: Record<string, number>[] = [{}]; let i = 0;
    while (i < str.length) {
      const c = str[i];
      if (c === '(' || c === '[') { stack.push({}); i++; }
      else if (c === ')' || c === ']') { i++; let n = ''; while (/\d/.test(str[i] || '')) n += str[i++]; const top = stack.pop()!; const mult = n ? +n : 1; const t = stack[stack.length - 1]; for (const k in top) t[k] = (t[k] || 0) + top[k] * mult; }
      else if (/[A-Z]/.test(c)) { let sym = c; i++; while (/[a-z]/.test(str[i] || '')) sym += str[i++]; let n = ''; while (/\d/.test(str[i] || '')) n += str[i++]; if (!EL_BY_SYMBOL[sym]) throw new Error(`رمز عنصر غير معروف: ${sym}`); const t = stack[stack.length - 1]; t[sym] = (t[sym] || 0) + (n ? +n : 1); }
      else throw new Error(`محرف غير متوقع «${c}» في الصيغة`);
    }
    if (stack.length !== 1) throw new Error('أقواس غير متوازنة في الصيغة'); return stack[0];
  };
  const total: Record<string, number> = {};
  for (const part of s.split('.')) { const m = /^(\d+)(.*)$/.exec(part); const mult = m && /[A-Z(]/.test(m[2][0] || '') ? +m[1] : 1; const body = m && /[A-Z(]/.test(m[2][0] || '') ? m[2] : part; const g = parseGroup(body); for (const k in g) total[k] = (total[k] || 0) + g[k] * mult; }
  if (!Object.keys(total).length) throw new Error('صيغة فارغة');
  return total;
}
export const molarMass = (comp: Record<string, number>) => Object.entries(comp).reduce((s, [k, n]) => s + EL_BY_SYMBOL[k].m * n, 0);
