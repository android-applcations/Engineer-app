import { useSyncExternalStore } from 'react';
import { defaultEngine, type EngineSettings, type Vars } from './engine/calc';

export interface Settings extends EngineSettings {
  theme: 'light' | 'dark' | 'amoled' | 'system';
  accent: string;
  btnSize: 'sm' | 'md' | 'lg';
  fontScale: number;
  resultStyle: 'card' | 'plain' | 'large';
  keyboardLayout: 'standard' | 'compact' | 'scientific';
  vibrate: boolean;
  sound: boolean;
  liveCalc: boolean;
  showHistory: boolean;
  showKeyboard: boolean;
  systemKeyboard: boolean;
  equalsBehavior: 'keep' | 'replace' | 'ans';
  resultView: 'both' | 'primary';
  shortcuts: Record<string, string>;
  guideOn: boolean;
  hintsOn: boolean;
  learnOn: boolean;
  constVersion: string;
  kbPanelOrder: string[];
  kbLastTab: string;
}
export const defaultShortcuts: Record<string, string> = {
  history: 'Ctrl+H', assistant: 'F1', search: 'Ctrl+K', nextTab: 'Ctrl+ArrowDown', prevTab: 'Ctrl+ArrowUp', angle: 'Ctrl+D', copyResult: 'Ctrl+Shift+C', settings: 'Ctrl+,', clear: 'Ctrl+Backspace', explain: 'Ctrl+E', memoryPlus: 'Ctrl+M',
};
export const shortcutLabels: Record<string, string> = {
  history: 'إظهار/إخفاء السجل', assistant: 'المساعدة الذكية', search: 'بحث سريع عن وظيفة', nextTab: 'القسم التالي', prevTab: 'القسم السابق', angle: 'تبديل DEG/RAD/GRAD', copyResult: 'نسخ النتيجة', settings: 'فتح الإعدادات', clear: 'مسح التعبير', explain: 'اشرح الحل', memoryPlus: 'M+ (إضافة النتيجة للذاكرة)',
};
export const defaultSettings: Settings = {
  ...defaultEngine, theme: 'system', accent: '#4f7cff', btnSize: 'md', fontScale: 1, resultStyle: 'card', keyboardLayout: 'standard',
  vibrate: true, sound: false, liveCalc: true, showHistory: true, showKeyboard: true, systemKeyboard: false, equalsBehavior: 'keep', resultView: 'both',
  shortcuts: defaultShortcuts, guideOn: true, hintsOn: true, learnOn: true, constVersion: 'CODATA 2022',
  kbPanelOrder: [], kbLastTab: 'main',
};
export interface HistItem { id: string; latex: string; tex: string; plain: string; section: string; ts: number; pinned?: boolean; fav?: boolean; kind?: string; approx?: boolean }
export interface SavedSession { id: string; name: string; ts: number; latex: string; history: HistItem[]; vars: Vars }
export interface CustomConst { id: string; name: string; value: number; unit: string; tex: string }
export interface Learn { errors: Record<string, number>; keys: Record<string, number>; tabs: Record<string, number>; fns: Record<string, number>; hintsSeen: Record<string, number> }

interface State {
  settings: Settings; history: HistItem[]; vars: Vars; memory: number; session: { latex: string; section: string }; sessions: SavedSession[];
  customConsts: CustomConst[]; learn: Learn; favConsts: string[]; toast: { id: number; text: string; action?: { label: string; run: () => void } } | null;
}
const KEYS = { settings: 'sc.settings.v1', history: 'sc.history.v1', vars: 'sc.vars.v1', memory: 'sc.memory.v1', session: 'sc.session.v1', sessions: 'sc.sessions.v1', custom: 'sc.custom.v1', learn: 'sc.learn.v1', favConsts: 'sc.favconsts.v1' };

function load<T>(k: string, def: T): T { try { const s = localStorage.getItem(k); return s ? { ...(Array.isArray(def) ? {} : (def as any)), ...JSON.parse(s) } : def; } catch { return def; } }
function loadRaw<T>(k: string, def: T): T { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : def; } catch { return def; } }

const state: State = {
  settings: { ...defaultSettings, ...loadRaw<Partial<Settings>>(KEYS.settings, {}), shortcuts: { ...defaultShortcuts, ...(loadRaw<any>(KEYS.settings, {}).shortcuts || {}) } },
  history: loadRaw<HistItem[]>(KEYS.history, []), vars: loadRaw<Vars>(KEYS.vars, {}), memory: loadRaw<number>(KEYS.memory, 0),
  session: load(KEYS.session, { latex: '', section: 'calc' }), sessions: loadRaw<SavedSession[]>(KEYS.sessions, []),
  customConsts: loadRaw<CustomConst[]>(KEYS.custom, []), learn: { errors: {}, keys: {}, tabs: {}, fns: {}, hintsSeen: {}, ...loadRaw<Partial<Learn>>(KEYS.learn, {}) } as Learn, favConsts: loadRaw<string[]>(KEYS.favConsts, []), toast: null,
};
let snapshot = { ...state };
const listeners = new Set<() => void>();
const timers: Record<string, any> = {};
const pending: Record<string, () => void> = {};
export const storageEvents = { quota: false };

function write(key: string, val: any) {
  const run = () => {
    try { localStorage.setItem(key, JSON.stringify(val)); }
    catch {
      // ذاكرة ممتلئة: نقلّص السجل ثم نعيد المحاولة
      storageEvents.quota = true;
      if (state.history.length > 30) { const keep = state.history.filter((h) => h.pinned || h.fav); const rest = state.history.filter((h) => !h.pinned && !h.fav).slice(0, Math.floor(state.history.length * 0.6)); state.history = [...keep, ...rest]; try { localStorage.setItem(KEYS.history, JSON.stringify(state.history)); localStorage.setItem(key, JSON.stringify(val)); } catch { /* */ } }
      toast('مساحة التخزين المحلية ممتلئة؛ حُذف جزء من السجل القديم. الإعدادات محفوظة.');
    }
  };
  pending[key] = run;
  clearTimeout(timers[key]);
  timers[key] = setTimeout(() => { delete pending[key]; run(); }, 250);
}
/** تنفيذ فوري لكل عمليات الحفظ المؤجلة (عند إخفاء الصفحة أو إغلاقها) */
export function flushNow() {
  for (const k of Object.keys(pending)) {
    clearTimeout(timers[k]);
    try { pending[k](); } catch { /* */ }
    delete pending[k];
  }
}
function emit() { snapshot = { ...state }; listeners.forEach((l) => l()); }
export function subscribe(l: () => void) { listeners.add(l); return () => listeners.delete(l); }
export function useStore<T>(sel: (s: State) => T): T { return useSyncExternalStore(subscribe, () => sel(snapshot)); }
export const getState = () => state;

export const actions = {
  set(p: Partial<Settings>) { state.settings = { ...state.settings, ...p }; write(KEYS.settings, state.settings); emit(); },
  addHistory(h: Omit<HistItem, 'id' | 'ts'>) {
    const last = state.history[state.history.length - 1];
    if (last && last.latex === h.latex && last.plain === h.plain) return;
    state.history = [...state.history, { ...h, id: Math.random().toString(36).slice(2, 10), ts: Date.now() }].slice(-1500);
    write(KEYS.history, state.history); emit();
  },
  updateHistory(id: string, p: Partial<HistItem>) { state.history = state.history.map((h) => (h.id === id ? { ...h, ...p } : h)); write(KEYS.history, state.history); emit(); },
  deleteHistory(ids: string[]) { const s = new Set(ids); state.history = state.history.filter((h) => !s.has(h.id)); write(KEYS.history, state.history); emit(); },
  clearHistory(keepPinned = true) { state.history = keepPinned ? state.history.filter((h) => h.pinned || h.fav) : []; write(KEYS.history, state.history); emit(); },
  setVar(name: string, v: Vars[string] | null) { const vars = { ...state.vars }; if (v) vars[name] = v; else delete vars[name]; state.vars = vars; write(KEYS.vars, vars); emit(); },
  setMemory(m: number) { state.memory = m; write(KEYS.memory, m); emit(); },
  setSession(p: Partial<State['session']>) { state.session = { ...state.session, ...p }; write(KEYS.session, state.session); },
  saveSession(name: string, latex: string) { state.sessions = [{ id: Math.random().toString(36).slice(2, 9), name, ts: Date.now(), latex, history: state.history, vars: state.vars }, ...state.sessions].slice(0, 30); write(KEYS.sessions, state.sessions); emit(); },
  deleteSession(id: string) { state.sessions = state.sessions.filter((s) => s.id !== id); write(KEYS.sessions, state.sessions); emit(); },
  restoreSession(id: string) { const s = state.sessions.find((x) => x.id === id); if (!s) return null; state.history = s.history; state.vars = s.vars; write(KEYS.history, state.history); write(KEYS.vars, state.vars); emit(); return s; },
  setCustomConsts(c: CustomConst[]) { state.customConsts = c; write(KEYS.custom, c); emit(); },
  toggleFavConst(id: string) { state.favConsts = state.favConsts.includes(id) ? state.favConsts.filter((x) => x !== id) : [...state.favConsts, id]; write(KEYS.favConsts, state.favConsts); emit(); },
  learn(kind: keyof Learn, key: string) { if (!state.settings.learnOn) return; const l = state.learn; l[kind][key] = (l[kind][key] || 0) + 1; write(KEYS.learn, l); },
  clearLearn() { state.learn = { errors: {}, keys: {}, tabs: {}, fns: {}, hintsSeen: {} }; write(KEYS.learn, state.learn); emit(); },
  resetSettings() { state.settings = { ...defaultSettings }; write(KEYS.settings, state.settings); emit(); },
  importAll(data: any) {
    if (data.settings) state.settings = { ...defaultSettings, ...data.settings, shortcuts: { ...defaultShortcuts, ...(data.settings.shortcuts || {}) } };
    if (Array.isArray(data.history)) state.history = data.history;
    if (data.vars) state.vars = data.vars;
    if (typeof data.memory === 'number') state.memory = data.memory;
    if (Array.isArray(data.sessions)) state.sessions = data.sessions;
    if (Array.isArray(data.customConsts)) state.customConsts = data.customConsts;
    if (data.learn) state.learn = { ...state.learn, ...data.learn };
    persistAll(); emit();
  },
  exportAll() { return { app: 'scientific-calculator', version: 1, ts: Date.now(), settings: state.settings, history: state.history, vars: state.vars, memory: state.memory, sessions: state.sessions, customConsts: state.customConsts, learn: state.learn, favConsts: state.favConsts }; },
  resetAll() { Object.values(KEYS).forEach((k) => { try { localStorage.removeItem(k); } catch { /* */ } }); state.settings = { ...defaultSettings }; state.history = []; state.vars = {}; state.memory = 0; state.session = { latex: '', section: 'calc' }; state.sessions = []; state.customConsts = []; state.learn = { errors: {}, keys: {}, tabs: {}, fns: {}, hintsSeen: {} }; state.favConsts = []; emit(); },
};
function persistAll() { write(KEYS.settings, state.settings); write(KEYS.history, state.history); write(KEYS.vars, state.vars); write(KEYS.memory, state.memory); write(KEYS.sessions, state.sessions); write(KEYS.custom, state.customConsts); write(KEYS.learn, state.learn); }
let toastSeq = 0;
export function toast(text: string, action?: { label: string; run: () => void }, ms = 4500) {
  const id = ++toastSeq; state.toast = { id, text, action }; emit();
  setTimeout(() => { if (state.toast?.id === id) { state.toast = null; emit(); } }, ms);
}
export function dismissToast() { state.toast = null; emit(); }
export function storageUsage(): number {
  let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; n += (k.length + (localStorage.getItem(k) || '').length) * 2; } } catch { /* */ }
  return n;
}
export const STORAGE_KEYS = KEYS;
window.addEventListener('pagehide', () => { for (const k of Object.keys(timers)) clearTimeout(timers[k]); try { localStorage.setItem(KEYS.settings, JSON.stringify(state.settings)); localStorage.setItem(KEYS.history, JSON.stringify(state.history)); localStorage.setItem(KEYS.vars, JSON.stringify(state.vars)); localStorage.setItem(KEYS.session, JSON.stringify(state.session)); localStorage.setItem(KEYS.memory, JSON.stringify(state.memory)); } catch { /* */ } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') window.dispatchEvent(new Event('pagehide')); });
