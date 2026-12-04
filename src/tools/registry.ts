import type { SectionDef } from './types';
import { algebra } from './algebra';
import { calculus } from './calculus';
import { linalg } from './linalg';
import { geometry } from './geometry';
import { stats } from './stats';
import { complex } from './complex';
import { discrete } from './discrete';
import { numeric } from './numeric';
import { tools } from './tools';
export const TOOL_SECTIONS: Record<string, SectionDef> = { algebra, calculus, linalg, geometry, stats, complex, discrete, numeric, tools };
export const TOOL_INDEX = [
  ...Object.values(TOOL_SECTIONS).flatMap((s) => s.tools.map((t) => ({ section: s.id, sectionTitle: s.title, id: t.id, title: t.title, desc: t.desc }))),
  { section: 'physics', sectionTitle: 'الفيزياء والهندسة', id: 'laws', title: 'قوانين الفيزياء والهندسة (حل المجهول)', desc: 'اختر القانون وأدخل المعلوم فيُحسب المجهول: حركة، قوى، موائع، حرارة، كهرباء، بصريات، نسبية.' },
  { section: 'chem', sectionTitle: 'الكيمياء', id: 'periodic', title: 'الجدول الدوري وموازنة المعادلات والكتلة المولية', desc: 'جدول دوري كامل 118 عنصراً، كتلة مولية، موازنة معادلات، pH، اتزان، ستوكيومترية.' },
  { section: 'units', sectionTitle: 'محول الوحدات', id: 'convert', title: 'تحويل الوحدات مع فحص الأبعاد', desc: 'أكثر من 30 فئة وحدات مع التحقق من توافق الأبعاد الفيزيائية.' },
  { section: 'constants', sectionTitle: 'الثوابت العلمية', id: 'consts', title: 'الثوابت العلمية CODATA', desc: 'سرعة الضوء، بلانك، بولتزمان، أفوجادرو وغيرها بقيمها ودقتها ومصدرها.' },
];
