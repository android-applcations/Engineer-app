import { useEffect, useRef } from 'react';
import { MathfieldElement } from 'mathlive';

MathfieldElement.fontsDirectory = null as any;
(MathfieldElement as any).soundsDirectory = null;
try { (MathfieldElement as any).plonkSound = null; (MathfieldElement as any).keypressSound = null; } catch { /* */ }

export const editor: { el: any } = { el: null };
export const ed = {
  insert(latex: string) { const el = editor.el; if (!el) return; el.focus(); el.insert(latex, { focus: true, feedback: false, mode: 'math', format: 'latex', selectionMode: 'placeholder' }); },
  cmd(...c: any[]) { const el = editor.el; if (!el) return; el.focus(); el.executeCommand(c.length === 1 ? c[0] : c); },
  set(latex: string) { const el = editor.el; if (!el) return; el.value = latex; el.dispatchEvent(new Event('input', { bubbles: true })); },
  get(): string { return editor.el?.value ?? ''; },
  focus() { editor.el?.focus(); },
  setAscii(t: string) { const el = editor.el; if (!el) return; el.setValue(t, { format: 'ascii-math' }); el.dispatchEvent(new Event('input', { bubbles: true })); el.focus(); },
  selection(): string { try { const el = editor.el; return el.getValue(el.selection, 'latex') || ''; } catch { return ''; } },
};

export function MathInput({ value, onChange, onEnter, sysKb, placeholder }: { value: string; onChange: (v: string) => void; onEnter: () => void; sysKb?: boolean; placeholder?: string }) {
  const ref = useRef<any>(null);
  const cb = useRef({ onChange, onEnter });
  cb.current = { onChange, onEnter };
  useEffect(() => {
    const el: any = ref.current; if (!el) return;
    editor.el = el;
    el.mathVirtualKeyboardPolicy = 'manual';
    el.smartFence = true; el.smartSuperscript = true; el.removeExtraneousParentheses = true;
    el.value = value;
    const onInput = () => cb.current.onChange(el.value);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); cb.current.onEnter(); }
    };
    el.addEventListener('input', onInput); el.addEventListener('keydown', onKey, true);
    return () => { el.removeEventListener('input', onInput); el.removeEventListener('keydown', onKey, true); if (editor.el === el) editor.el = null; };
    // eslint-disable-next-line
  }, []);
  useEffect(() => { const el = ref.current; if (el && el.value !== value) el.value = value; }, [value]);
  useEffect(() => { const el = ref.current; if (!el) return; el.setAttribute('inputmode', sysKb ? 'text' : 'none'); try { el.inputMode = sysKb ? 'text' : 'none'; } catch { /* */ } }, [sysKb]);
  return (
    <div className="mathfield-wrap" data-guide="display">
      {/* @ts-ignore */}
      <math-field ref={ref} aria-label="شاشة إدخال المعادلات الرياضية" placeholder={placeholder} />
    </div>
  );
}
