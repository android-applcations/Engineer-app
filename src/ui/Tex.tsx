import { memo, useMemo } from 'react';
import katex from 'katex';

export const Tex = memo(function Tex({ tex, block, className }: { tex: string; block?: boolean; className?: string }) {
  const html = useMemo(() => {
    try { return katex.renderToString(tex, { throwOnError: false, displayMode: !!block, strict: 'ignore', output: 'html', trust: false, maxSize: 20, maxExpand: 500 }); }
    catch { return tex.replace(/</g, '&lt;'); }
  }, [tex, block]);
  return <span className={'math ' + (className || '')} dir="ltr" dangerouslySetInnerHTML={{ __html: html }} />;
});
export const texHtml = (tex: string) => { try { return katex.renderToString(tex, { throwOnError: false, strict: 'ignore', output: 'html' }); } catch { return tex; } };
