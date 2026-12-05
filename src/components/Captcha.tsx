import { useEffect, useRef, useState } from 'react';

/**
 * Cloudflare Turnstile widget for the registration forms. Shows nothing (and asks for nothing) while the site has no captcha key.
 * `onToken` gets the token (or '' when it expires / fails). `nonce` changes after every send, because a token works only once.
 * `onNeed` tells the form whether the captcha is on, so it can ask the player to finish it before sending.
 */
type TS = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id?: string) => void };
declare global { interface Window { turnstile?: TS } }
let cfg: Promise<string> | null = null;
const siteKey = () => (cfg ??= fetch('/api/captcha').then((r) => (r.ok ? r.json() : { siteKey: '' })).then((j: { siteKey?: string }) => j.siteKey || '').catch(() => ''));
let script: Promise<void> | null = null;
const load = () => (script ??= new Promise<void>((ok, bad) => {
  if (window.turnstile) { ok(); return; }
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.async = true; s.onload = () => ok(); s.onerror = () => { script = null; bad(new Error('captcha script')); };
  document.head.appendChild(s);
}));

export default function Captcha({ onToken, onNeed, nonce, lang }: { onToken: (t: string) => void; onNeed?: (on: boolean) => void; nonce: number; lang: 'ar' | 'en' }) {
  const box = useRef<HTMLDivElement>(null);
  const wid = useRef<string>('');
  const [on, setOn] = useState(false);
  useEffect(() => {
    let dead = false;
    void siteKey().then(async (k) => {
      if (dead || !k) return;
      try { await load(); } catch { return; }
      if (dead || !box.current || !window.turnstile) return;
      setOn(true); onNeed?.(true);
      wid.current = window.turnstile.render(box.current, {
        sitekey: k, theme: 'auto', language: lang === 'ar' ? 'ar' : 'en',
        callback: (t: string) => onToken(t), 'expired-callback': () => onToken(''), 'error-callback': () => onToken(''),
      });
    });
    return () => { dead = true; try { if (wid.current) window.turnstile?.remove(wid.current); } catch { /* gone */ } wid.current = ''; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (nonce > 0 && wid.current) { onToken(''); try { window.turnstile?.reset(wid.current); } catch { /* gone */ } } }, [nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} style={on ? { minHeight: 65 } : { display: 'none' }} />;
}
