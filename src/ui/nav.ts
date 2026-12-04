import { useSyncExternalStore } from 'react';
import { getState, actions } from '../store';
export const SECTIONS = [
  { id: 'calc', title: 'الحاسبة', icon: 'calc' }, { id: 'graph', title: 'الرسم البياني', icon: 'graph' }, { id: 'algebra', title: 'الجبر وحل المعادلات', icon: 'algebra' },
  { id: 'calculus', title: 'التفاضل والتكامل', icon: 'calculus' }, { id: 'linalg', title: 'الجبر الخطي', icon: 'matrix' }, { id: 'geometry', title: 'المتجهات والهندسة', icon: 'vector' },
  { id: 'stats', title: 'الإحصاء والاحتمالات', icon: 'stats' }, { id: 'complex', title: 'الأعداد المركبة', icon: 'complex' }, { id: 'discrete', title: 'المتتاليات والمتقطعة', icon: 'discrete' },
  { id: 'numeric', title: 'الرياضيات العددية', icon: 'numeric' }, { id: 'physics', title: 'الفيزياء والهندسة', icon: 'physics' }, { id: 'chem', title: 'الكيمياء', icon: 'chem' },
  { id: 'units', title: 'محول الوحدات', icon: 'units' }, { id: 'constants', title: 'الثوابت العلمية', icon: 'const' }, { id: 'tools', title: 'أدوات إضافية', icon: 'tools' },
  { id: 'history', title: 'السجل والذاكرة', icon: 'history' }, { id: 'settings', title: 'الإعدادات', icon: 'settings' }, { id: 'about', title: 'حول التطبيق', icon: 'about' },
];
interface NavState { section: string; calcPending: string | null; graphPending: { expr: string; kind?: string }[] | null; toolPending: { section: string; tool?: string; values?: Record<string, string> } | null; assistantOpen: boolean; assistantQuery: string; moreOpen: boolean; historyOpen: boolean }
let nav: NavState = { section: getState().session.section || 'calc', calcPending: null, graphPending: null, toolPending: null, assistantOpen: false, assistantQuery: '', moreOpen: false, historyOpen: false };
const ls = new Set<() => void>();
export function setNav(p: Partial<NavState>) { nav = { ...nav, ...p }; ls.forEach((l) => l()); }
export function useNav<T>(sel: (n: NavState) => T): T { return useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l); }, () => sel(nav)); }
export const getNav = () => nav;
export function goto(section: string) { actions.learn('tabs', section); actions.setSession({ section }); setNav({ section, moreOpen: false }); }
export function sendToCalc(latex: string) { setNav({ calcPending: latex }); goto('calc'); }
export function sendToGraph(items: { expr: string; kind?: string }[]) { setNav({ graphPending: items }); goto('graph'); }
export function openTool(section: string, tool?: string, values?: Record<string, string>) { setNav({ toolPending: { section, tool, values } }); goto(section); }
export function openAssistant(q = '') { setNav({ assistantOpen: true, assistantQuery: q }); }
