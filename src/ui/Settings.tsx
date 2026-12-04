import { useRef, useState } from 'react';
import { actions, defaultShortcuts, shortcutLabels, storageUsage, toast, useStore, getState, type Settings as S } from '../store';
import { download } from './feedback';
import { startTour } from '../guide/core';
import { TOUR_LIST } from '../guide/kb';
import { orderedPanels } from './keys';

function Toggle({ on, set, label }: { on: boolean; set: (b: boolean) => void; label: string }) { return <button className={'sw' + (on ? ' on' : '')} role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} />; }
function Seg<T extends string | number>({ v, opts, set }: { v: T; opts: [T, string][]; set: (x: T) => void }) { return <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>{opts.map(([o, l]) => <button key={String(o)} className={'chip' + (v === o ? ' on' : '')} onClick={() => set(o)}>{l}</button>)}</div>; }
function Row({ t, d, children, col }: { t: string; d?: string; children: any; col?: boolean }) { return <div className="row" style={col ? { flexDirection: 'column', alignItems: 'stretch' } : {}}><div style={{ minWidth: 0 }}><div style={{ fontWeight: 600 }}>{t}</div>{d && <div className="muted text-xs">{d}</div>}</div><div>{children}</div></div>; }
const ACCENTS = ['#4f7cff', '#14a37f', '#e8505b', '#f59f00', '#9b59b6', '#0ea5e9', '#d6336c', '#64748b'];

export function Settings() {
  const s = useStore((x) => x.settings); const set = (p: Partial<S>) => actions.set(p);
  const [rec, setRec] = useState<string | null>(null); const [conf, setConf] = useState(''); const file = useRef<HTMLInputElement>(null);
  const [usage, setUsage] = useState(storageUsage());
  const exp = (what: 'all' | 'history') => { const d = actions.exportAll(); download(what === 'all' ? `calculator-backup-${new Date().toISOString().slice(0, 10)}.json` : `calculator-history-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(what === 'all' ? d : { app: d.app, history: d.history }, null, 1)); toast('تم إنشاء الملف'); };
  const imp = async (f: File) => { try { const d = JSON.parse(await f.text()); if (d.app !== 'scientific-calculator' && !d.history) throw 0; if (!confirm('سيتم دمج/استبدال البيانات بالنسخة المستوردة. متابعة؟')) return; actions.importAll(d); toast('تمت استعادة البيانات بنجاح'); setUsage(storageUsage()); } catch { toast('ملف غير صالح كنسخة احتياطية'); } };
  return (
    <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="card pad"><div className="h2">المظهر</div>
        <Row t="النمط"><Seg v={s.theme} opts={[['system', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن'], ['amoled', 'AMOLED أسود']]} set={(v) => set({ theme: v })} /></Row>
        <Row t="لون الواجهة" col><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{ACCENTS.map((c) => <button key={c} aria-label={c} onClick={() => set({ accent: c })} style={{ width: 34, height: 34, borderRadius: 10, background: c, border: s.accent === c ? '3px solid var(--text)' : '2px solid var(--border)' }} />)}<input type="color" value={s.accent} onChange={(e) => set({ accent: e.target.value })} aria-label="لون مخصص" style={{ width: 42, height: 34, border: 0, background: 'none' }} /></div></Row>
        <Row t="حجم الأزرار" d="ينعكس على جميع لوحات المفاتيح والشاشات بصورة متناسقة"><Seg v={s.btnSize} opts={[['sm', 'صغير'], ['md', 'متوسط'], ['lg', 'كبير']]} set={(v) => set({ btnSize: v })} /></Row>
        <Row t={`حجم الخط ${Math.round(s.fontScale * 100)}%`} col><input className="range" type="range" min={0.85} max={1.4} step={0.05} value={s.fontScale} onChange={(e) => set({ fontScale: Number(e.target.value) })} /></Row>
        <Row t="مظهر شاشة النتائج"><Seg v={s.resultStyle} opts={[['card', 'قياسي'], ['plain', 'مدمج'], ['large', 'كبير']]} set={(v) => set({ resultStyle: v })} /></Row>
        <Row t="شكل لوحة المفاتيح"><Seg v={s.keyboardLayout} opts={[['standard', 'قياسية'], ['compact', 'مدمجة'], ['scientific', 'علمية موسّعة']]} set={(v) => set({ keyboardLayout: v })} /></Row>
      </div>
      <div className="card pad"><div className="h2">لوحة المفاتيح</div>
        <Row t="ترتيب اللوحات المتخصصة" d="غيّر ترتيب ظهور اللوحات في تبويبات لوحة المفاتيح. تُحفظ تفضيلاتك على جهازك وتُستعاد تلقائياً." col>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {orderedPanels(s.kbPanelOrder).map((p, i, arr) => (
              <div key={p.id} className="row" style={{ padding: '6px 0' }}>
                <span style={{ fontWeight: 600 }}>{p.title}</span>
                <span style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn sm" disabled={i === 0} onClick={() => { const n = arr.map((x) => x.id); [n[i - 1], n[i]] = [n[i], n[i - 1]]; set({ kbPanelOrder: n }); }} aria-label={'نقل ' + p.title + ' لأعلى'}>▲</button>
                  <button type="button" className="btn sm" disabled={i === arr.length - 1} onClick={() => { const n = arr.map((x) => x.id); [n[i + 1], n[i]] = [n[i], n[i + 1]]; set({ kbPanelOrder: n }); }} aria-label={'نقل ' + p.title + ' لأسفل'}>▼</button>
                </span>
              </div>
            ))}
          </div>
        </Row>
        <Row t="استعادة تخطيط لوحة المفاتيح الافتراضي" d="يعيد ترتيب اللوحات وآخر لوحة مستخدمة إلى الوضع الافتراضي دون تغيير باقي الإعدادات.">
          <button type="button" className="btn sm" onClick={() => { set({ kbPanelOrder: [], kbLastTab: 'main' }); toast('استُعيد تخطيط لوحة المفاتيح الافتراضي'); }}>استعادة الافتراضي</button>
        </Row>
      </div>
      <div className="card pad"><div className="h2">الإعدادات الحسابية</div>
        <Row t="وحدة الزاوية"><Seg v={s.angle} opts={[['deg', 'DEG درجات'], ['rad', 'RAD راديان'], ['grad', 'GRAD جراد']]} set={(v) => set({ angle: v })} /></Row>
        <Row t={`دقة الحساب: ${s.precision} خانة`} d="15 = دقة مضاعفة سريعة. أكثر من 15 = أعداد عشرية عالية الدقة (حتى 100 خانة)." col><input className="range" type="range" min={15} max={100} step={1} value={s.precision} onChange={(e) => set({ precision: Number(e.target.value) })} /></Row>
        <Row t="المنازل العشرية" d="تلقائي = خانات معنوية حسب الدقة"><select className="select" style={{ width: 130 }} value={s.decimals} onChange={(e) => set({ decimals: Number(e.target.value) })}><option value={-1}>تلقائي</option>{Array.from({ length: 16 }, (_, i) => <option key={i} value={i}>{i}</option>)}<option value={20}>20</option><option value={30}>30</option><option value={50}>50</option></select></Row>
        <Row t="الخانات المعنوية المعروضة (تلقائي)"><select className="select" style={{ width: 110 }} value={s.sig} onChange={(e) => set({ sig: Number(e.target.value) })}>{[6, 8, 10, 12, 14, 15].map((n) => <option key={n} value={n}>{n}</option>)}</select></Row>
        <Row t="الترميز"><Seg v={s.notation} opts={[['auto', 'عادي'], ['sci', 'علمي'], ['eng', 'هندسي'], ['fix', 'ثابت']]} set={(v) => set({ notation: v })} /></Row>
        <Row t="عرض النتيجة" d="كسر/جذر دقيق أم عشري"><Seg v={s.display} opts={[['auto', 'تلقائي'], ['exact', 'دقيق'], ['decimal', 'عشري']]} set={(v) => set({ display: v })} /></Row>
        <Row t="الحساب الدقيق أولاً" d="كسور وجذور وأعداد صحيحة ضخمة بلا خطأ تقريب"><Toggle on={s.exactMode} set={(b) => set({ exactMode: b })} label="الحساب الدقيق" /></Row>
        <Row t="الأعداد المركبة دائماً" d="عند الإيقاف تُرفض النتائج المركبة غير المقصودة (جذر سالب…)"><Toggle on={s.complexMode} set={(b) => set({ complexMode: b })} label="الأعداد المركبة" /></Row>
        <Row t="التقريب"><Seg v={s.rounding} opts={[['nearest', 'للأقرب'], ['floor', 'للأسفل'], ['ceil', 'للأعلى'], ['trunc', 'قطع']]} set={(v) => set({ rounding: v })} /></Row>
        <Row t="الفاصل العشري"><Seg v={s.decimalSep} opts={[['.', '.'], [',', ','], ['٫', '٫']]} set={(v) => set({ decimalSep: v })} /></Row>
        <Row t="فاصل الآلاف"><Toggle on={s.grouping} set={(b) => set({ grouping: b })} label="فاصل الآلاف" /></Row>
        <Row t="إصدار الثوابت العلمية"><span className="badge info">{s.constVersion}</span></Row>
      </div>
      <div className="card pad"><div className="h2">الاستخدام</div>
        <Row t="الاهتزاز عند الضغط"><Toggle on={s.vibrate} set={(b) => set({ vibrate: b })} label="الاهتزاز" /></Row>
        <Row t="أصوات الأزرار"><Toggle on={s.sound} set={(b) => set({ sound: b })} label="الأصوات" /></Row>
        <Row t="الحساب المباشر أثناء الكتابة"><Toggle on={s.liveCalc} set={(b) => set({ liveCalc: b })} label="الحساب المباشر" /></Row>
        <Row t="إظهار سجل العمليات بجانب الحاسبة"><Toggle on={s.showHistory} set={(b) => set({ showHistory: b })} label="إظهار السجل" /></Row>
        <Row t="لوحة الإدخال الرياضية"><Toggle on={s.showKeyboard} set={(b) => set({ showKeyboard: b })} label="لوحة الإدخال" /></Row>
        <Row t="استخدام لوحة مفاتيح النظام على الهاتف" d="تظهر لوحة النظام عند الضغط على الشاشة"><Toggle on={s.systemKeyboard} set={(b) => set({ systemKeyboard: b })} label="لوحة النظام" /></Row>
        <Row t="سلوك زر ="><Seg v={s.equalsBehavior} opts={[['keep', 'إبقاء التعبير'], ['replace', 'استبدال بالنتيجة'], ['ans', 'مسح وحفظ في Ans']]} set={(v) => set({ equalsBehavior: v })} /></Row>
        <Row t="طريقة عرض النتائج"><Seg v={s.resultView} opts={[['both', 'النتيجة + الصيغ البديلة'], ['primary', 'النتيجة فقط']]} set={(v) => set({ resultView: v })} /></Row>
      </div>
      <div className="card pad"><div className="h2">الإرشاد الذكي</div>
        <Row t="تفعيل نظام الإرشاد"><Toggle on={s.guideOn} set={(b) => set({ guideOn: b })} label="الإرشاد" /></Row>
        <Row t="التلميحات التلقائية" d="عند تكرار الخطأ أو التوقف طويلاً"><Toggle on={s.hintsOn} set={(b) => set({ hintsOn: b })} label="التلميحات" /></Row>
        <Row t="التعلّم محلياً من استخدامي" d="يحفظ عدّادات الأخطاء والمفاتيح على جهازك فقط"><Toggle on={s.learnOn} set={(b) => set({ learnOn: b })} label="التعلم المحلي" /></Row>
        <Row t="مسح بيانات التعلّم"><button className="btn sm danger" onClick={() => { actions.clearLearn(); toast('مُسحت بيانات التعلّم'); }}>مسح</button></Row>
        <Row t="إعادة مشاهدة الشروحات" col><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{TOUR_LIST.map((t) => <button key={t.id} className="chip" onClick={() => startTour(t.id)}>▶ {t.title}</button>)}</div></Row>
      </div>
      <div className="card pad"><div className="h2">اختصارات لوحة المفاتيح</div>
        <div className="muted text-xs" style={{ marginBottom: 6 }}>اضغط «تعديل» ثم المجموعة المطلوبة. Enter = حساب، Ctrl+Z = تراجع (ثابتة).</div>
        {Object.keys(defaultShortcuts).map((k) => <Row key={k} t={shortcutLabels[k]}><span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><kbd>{rec === k ? 'اضغط المجموعة…' : s.shortcuts[k]}</kbd>
          <button className="btn sm" onClick={() => { setRec(k); const h = (e: KeyboardEvent) => { e.preventDefault(); if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return; const c = [e.ctrlKey || e.metaKey ? 'Ctrl' : '', e.altKey ? 'Alt' : '', e.shiftKey ? 'Shift' : '', e.key.length === 1 ? e.key.toUpperCase() : e.key].filter(Boolean).join('+'); window.removeEventListener('keydown', h, true); setRec(null); if (e.key !== 'Escape') actions.set({ shortcuts: { ...getState().settings.shortcuts, [k]: c } }); }; window.addEventListener('keydown', h, true); }}>تعديل</button>
          <button className="btn sm" onClick={() => actions.set({ shortcuts: { ...s.shortcuts, [k]: defaultShortcuts[k] } })}>افتراضي</button></span></Row>)}
      </div>
      <div className="card pad"><div className="h2">إدارة البيانات</div>
        <div className="muted text-sm">كل البيانات محفوظة محلياً على جهازك فقط. المساحة المستخدمة: <b dir="ltr">{(usage / 1024).toFixed(1)} KB</b></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          <button className="btn" onClick={() => exp('history')}>تصدير سجل الحسابات</button>
          <button className="btn" onClick={() => exp('all')}>نسخة احتياطية كاملة</button>
          <button className="btn" onClick={() => file.current?.click()}>استيراد / استعادة نسخة</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) imp(f); e.target.value = ''; }} />
          <button className="btn danger" onClick={() => { if (confirm('حذف سجل الحسابات بالكامل (بما فيه المثبّت)؟')) { actions.clearHistory(false); toast('تم حذف السجل'); setUsage(storageUsage()); } }}>حذف سجل الحسابات</button>
          <button className="btn danger" onClick={() => { actions.resetSettings(); toast('أُعيدت الإعدادات الافتراضية'); }}>إعادة ضبط الإعدادات</button>
        </div>
        <div style={{ marginTop: 14, padding: 12, border: '1px solid var(--danger)', borderRadius: 12 }}><b style={{ color: 'var(--danger)' }}>إعادة ضبط التطبيق بالكامل</b><div className="muted text-xs">يحذف الإعدادات والسجل والمتغيرات والجلسات والثوابت المخصصة نهائياً. اكتب كلمة «حذف» للتأكيد.</div>
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}><input className="input" value={conf} onChange={(e) => setConf(e.target.value)} placeholder="حذف" /><button className="btn danger" disabled={conf.trim() !== 'حذف'} onClick={() => { actions.resetAll(); setConf(''); toast('أُعيد ضبط التطبيق بالكامل'); setTimeout(() => location.reload(), 600); }}>إعادة ضبط كاملة</button></div></div>
      </div>
    </div>
  );
}
