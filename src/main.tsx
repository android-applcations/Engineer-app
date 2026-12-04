import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// منع التكبير بإيماءات اللمس دون التأثير على التمرير
['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault()));
document.addEventListener('touchmove', (e: any) => { if (e.touches && e.touches.length > 1 && !(e.target as HTMLElement)?.closest?.('canvas')) e.preventDefault(); }, { passive: false });
let lastTouch = 0; document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - lastTouch < 300 && !(e.target as HTMLElement)?.closest?.('canvas,input,textarea,math-field')) e.preventDefault(); lastTouch = n; }, { passive: false });
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); (window as any).__installPrompt = e; window.dispatchEvent(new Event('install-ready')); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('./sw.js').catch(() => { /* التسجيل غير متاح في هذه البيئة */ });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) window.dispatchEvent(new Event('app-updated')); });
  });
}
