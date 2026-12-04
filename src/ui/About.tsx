import { useEffect, useState } from 'react';
import { storageUsage, useStore } from '../store';
import { Icon } from './Icon';
import { toast } from '../store';

export function About() {
  const hist = useStore((s) => s.history.length);
  const [online, setOnline] = useState(navigator.onLine); const [sw, setSw] = useState('جارٍ الفحص…'); const [est, setEst] = useState<{ q: number; u: number } | null>(null); const [persist, setPersist] = useState<boolean | null>(null);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone;
  const [canInstall, setCanInstall] = useState(!!(window as any).__installPrompt);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false); window.addEventListener('online', on); window.addEventListener('offline', off);
    const ip = () => setCanInstall(true); window.addEventListener('install-ready', ip);
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then(async (r) => { if (!r) { setSw('غير مفعّل'); return; } const keys = await caches.keys(); const c = keys.length ? await (await caches.open(keys[0])).keys() : []; setSw(r.active ? `مفعّل — ${c.length} ملفاً مخزّناً للعمل دون إنترنت` : 'قيد التفعيل'); }); else setSw('غير مدعوم في هذا المتصفح');
    navigator.storage?.estimate?.().then((e) => setEst({ q: e.quota || 0, u: e.usage || 0 })); navigator.storage?.persisted?.().then(setPersist);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); window.removeEventListener('install-ready', ip); };
  }, []);
  const install = async () => { const p = (window as any).__installPrompt; if (!p) { toast('استخدم قائمة المتصفح ← «تثبيت التطبيق» أو (iOS) مشاركة ← «إضافة إلى الشاشة الرئيسية»'); return; } p.prompt(); await p.userChoice; (window as any).__installPrompt = null; setCanInstall(false); };
  const upd = async () => { const r = await navigator.serviceWorker?.getRegistration(); if (!r) { toast('لا يوجد عامل خدمة'); return; } await r.update(); toast(online ? 'تم فحص التحديثات — إن وُجد تحديث سيُطبَّق دون فقدان بياناتك' : 'أنت غير متصل: سيُفحص التحديث عند عودة الاتصال'); };
  const mb = (n: number) => (n / 1048576).toFixed(1) + ' MB';
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="card pad" style={{ textAlign: 'center', background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 16%, var(--card)), var(--card))' }}>
        <img src="./icons/icon-192.png" alt="" width={84} height={84} style={{ borderRadius: 22, boxShadow: 'var(--shadow)' }} />
        <h1 style={{ margin: '10px 0 2px', fontSize: '1.5rem' }}>الحاسبة العلمية الجامعية</h1>
        <div className="muted">منظومة حسابية وعلمية متكاملة تعمل دون إنترنت</div>
        <div style={{ marginTop: 8 }}><span className="badge info">الإصدار 1.0.0</span></div>
        <div style={{ margin: '20px auto 4px', padding: '16px 18px', maxWidth: 520, borderRadius: 18, border: '1px solid color-mix(in srgb, var(--accent) 45%, var(--border))', background: 'var(--card)' }}>
          <div className="muted text-xs" style={{ letterSpacing: '.08em' }}>حقوق التصميم والتطوير</div>
          <div style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: 6, color: 'var(--accent)' }}>تم تصميمه وتطويره من قبل: المهندس أبو عمر</div>
        </div>
      </div>
      <div className="card pad"><div className="h2">حالة التطبيق</div>
        <div className="row"><span>حالة التثبيت</span><span>{standalone ? '✅ مثبّت (وضع التطبيق)' : 'يعمل داخل المتصفح'}</span></div>
        <div className="row"><span>الاتصال بالإنترنت</span><span><span className={'online-dot' + (online ? '' : ' off')} /> {online ? 'متصل' : 'غير متصل — كل الوظائف متاحة'}</span></div>
        <div className="row"><span>العمل دون إنترنت</span><span className="text-sm">{sw}</span></div>
        <div className="row"><span>التخزين المحلي (الإعدادات والسجل)</span><span dir="ltr">{(storageUsage() / 1024).toFixed(1)} KB — {hist} عملية</span></div>
        {est && <div className="row"><span>مساحة المتصفح</span><span dir="ltr">{mb(est.u)} / {mb(est.q)}</span></div>}
        <div className="row"><span>حماية البيانات من الحذف التلقائي</span><span>{persist === null ? '—' : persist ? '✅ مفعّلة' : <button className="btn sm" onClick={async () => { const ok = await navigator.storage?.persist?.(); setPersist(!!ok); toast(ok ? 'فُعّلت الحماية' : 'رفض المتصفح الطلب'); }}>طلب التفعيل</button>}</span></div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>{!standalone && <button className="btn primary" onClick={install}><Icon name="download" size={16} /> {canInstall ? 'تثبيت التطبيق' : 'طريقة التثبيت'}</button>}<button className="btn" onClick={upd}>فحص التحديثات</button></div>
        {!standalone && <div className="muted text-xs" style={{ marginTop: 8 }}>iPhone/iPad: Safari ← زر المشاركة ← «إضافة إلى الشاشة الرئيسية». Android/Windows/macOS: قائمة المتصفح ← «تثبيت التطبيق».</div>}
      </div>
      <div className="card pad"><div className="h2">ما الذي يتضمنه؟</div>
        <ul className="text-sm" style={{ margin: 0, paddingInlineStart: 18, lineHeight: 1.9 }}>
          <li>حاسبة علمية بإدخال رياضي طبيعي وحساب دقيق بالكسور والجذور والأعداد الصحيحة الضخمة ودقة حتى 100 خانة.</li>
          <li>جبر، تفاضل وتكامل، جبر خطي، متجهات وهندسة، إحصاء واحتمالات، أعداد مركبة، رياضيات متقطعة وعددية.</li>
          <li>رسوم بيانية ثنائية وثلاثية الأبعاد وقطبية وبارامترية وضمنية وحقول وكنتور.</li>
          <li>فيزياء وهندسة وكيمياء وجدول دوري ومحول وحدات بفحص الأبعاد وثوابت CODATA 2022.</li>
          <li>مساعد ذكي محلي وإرشاد خطوة بخطوة وشرح للحلول — دون أي خدمة خارجية.</li>
        </ul></div>
      <div className="card pad"><div className="h2">الخصوصية</div><div className="muted text-sm">لا تُرسل أي بيانات إلى أي خادم. جميع الحسابات تتم على جهازك، والمحفوظات (سجل، إعدادات، متغيرات) تُخزَّن محلياً وتبقى بعد إغلاق التطبيق وتحديثه.</div></div>
    </div>
  );
}
