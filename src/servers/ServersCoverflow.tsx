import { useCallback, useEffect, useRef, useState } from 'react';
import Header from '../components/Header';
import { SERVERS } from './config';
import ServerBadge from './ServerBadge';

/** Per-server full-bleed picker-card photo, one real unique image per server (no more cycling the scroll-hero
 *  scenery): keyed by `cardArt` in config.ts. */
const CARD_ART: Record<string, string> = {
  ar: '/images/servers/cards/card-ar.webp',
  en: '/images/servers/cards/card-en.webp',
  in: '/images/servers/cards/card-in.webp',
  fr: '/images/servers/cards/card-fr.webp',
  es: '/images/servers/cards/card-es.webp',
  tr: '/images/servers/cards/card-tr.webp',
  ma: '/images/servers/cards/card-ma.webp',
  pe: '/images/servers/cards/card-pe.webp',
  br: '/images/servers/cards/card-br.webp',
  th: '/images/servers/cards/card-th.webp',
};

/** Three cards at once, all the same size and height, same vertical level. The side cards turn in 3D at
 *  different, asymmetric angles (not a mirror of each other) and are dimmed. */
const SIDE = { L: { rot: 38, x: -0.8 }, R: { rot: -29, x: 0.84 } };

function prefersReducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The "choose a server" overlay (opens on location.hash === '#servers'): a full-screen coverflow that takes on
 * the active server's colour. Tap the middle card to register for that server, tap a side card to bring it to
 * the middle. Swipe, drag or arrow keys move between cards. Keeps the `.sv-` prefix (never `.st-`, which the
 * bracket studio already owns).
 */
export default function ServersCoverflow({ lang, initial, onRegister, onClose }: { lang: 'ar' | 'en'; initial?: string; onRegister: (serverId: string) => void; onClose: () => void }) {
  const ar = lang === 'ar';
  const n = SERVERS.length;
  const [active, setActive] = useState(() => Math.max(0, SERVERS.findIndex((s) => s.id === initial)));
  const page = useRef<HTMLDivElement | null>(null);
  const motesRef = useRef<HTMLCanvasElement | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const s = SERVERS[active];

  const select = useCallback((i: number) => setActive(((i % n) + n) % n), [n]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key === 'ArrowRight') select(active + (ar ? -1 : 1));
      if (e.key === 'ArrowLeft') select(active + (ar ? 1 : -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, select, onClose, ar]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  // floating motes in the server's light colour — unchanged mechanism from the previous picker
  useEffect(() => {
    const c = motesRef.current; if (!c) return;
    const ctx = c.getContext('2d'); if (!ctx) return;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    let motes: { x: number; y: number; r: number; v: number; o: number }[] = [];
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      c!.width = window.innerWidth * dpr; c!.height = window.innerHeight * dpr;
      motes = Array.from({ length: prefersReducedMotion() ? 0 : 40 }, () => ({ x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight, r: 0.6 + Math.random() * 2, v: 0.15 + Math.random() * 0.5, o: Math.random() * 6 }));
    }
    size();
    window.addEventListener('resize', size);
    let raf = 0;
    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.fillStyle = page.current ? getComputedStyle(page.current).getPropertyValue('--c2') || '#f2b56b' : '#f2b56b';
      for (const m of motes) {
        m.y -= m.v; m.x += Math.sin((t || 0) / 1500 + m.o) * 0.25;
        if (m.y < -5) { m.y = window.innerHeight + 5; m.x = Math.random() * window.innerWidth; }
        ctx.globalAlpha = 0.25 + m.r * 0.15; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', size); };
  }, []);

  function cardStyle(i: number): { d: number; style: React.CSSProperties } {
    let d = ((i - active) % n + n) % n;
    if (d > n / 2) d -= n;
    if (d === 0) return { d, style: { transform: 'translateX(0) rotateY(0deg)', opacity: 1, zIndex: 3 } };
    if (d === -1) return { d, style: { transform: `translateX(calc(var(--cw) * ${SIDE.L.x})) translateZ(-60px) rotateY(${SIDE.L.rot}deg)`, opacity: 0.42, zIndex: 2 } };
    if (d === 1) return { d, style: { transform: `translateX(calc(var(--cw) * ${SIDE.R.x})) translateZ(-60px) rotateY(${SIDE.R.rot}deg)`, opacity: 0.42, zIndex: 2 } };
    return { d, style: { transform: `translateX(${d < 0 ? -140 : 140}%) translateZ(-200px)`, opacity: 0, pointerEvents: 'none', zIndex: 1 } };
  }

  return (
    <div ref={page} className="sv-page" style={{ '--c': s.color, '--c2': s.light } as React.CSSProperties} dir={ar ? 'rtl' : 'ltr'}>
      {/* Always solid + full wordmark here (forceSolid) — this screen has its own gradient
         background, not a hero photo, so there's no "transparent over the hero, darken once
         scrolled" moment to fade through the way the main scroll page has; it's independent of that
         page's own opacity-fade logic entirely.
         Wrapped in .sv-hdr-boost (same class the outer page header uses) so the page-wide
         min-width:0 reset skips it too — otherwise its Discord/menu pill buttons collapse into
         tall ovals, the same bug fixed earlier for the outer header. */}
      <div className="sv-hdr-boost">
        <Header page="tournament" forceLang="en" hideControls forceSolid />
      </div>
      <div className="sv-page-bg" />
      <canvas ref={motesRef} className="sv-motes" />
      <div className="sv-sel">
        <div className="sv-cf-head">
          <button type="button" className="sv-back" onClick={onClose}>{ar ? '→ الساحة' : '← Arena'}</button>
        </div>

        <div className="sv-stagep">
          <h1 className="sv-cf-title">{ar ? 'اختر سيرفرك' : 'Choose your server'}</h1>
          <div
            className="sv-cf"
            role="listbox"
            aria-label="Servers"
            onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; swiped.current = false; }}
            onPointerUp={(e) => {
              const d0 = drag.current; drag.current = null; if (!d0) return;
              const dx = e.clientX - d0.x, dy = e.clientY - d0.y;
              if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                swiped.current = true;
                select(active + (dx < 0 ? 1 : -1));
                setTimeout(() => { swiped.current = false; }, 50);
              }
            }}
            onPointerCancel={() => { drag.current = null; }}
          >
            {SERVERS.map((srv, i) => {
              const { d, style } = cardStyle(i);
              return (
                <button
                  key={srv.id}
                  type="button"
                  role="option"
                  aria-selected={d === 0}
                  tabIndex={d === 0 ? 0 : -1}
                  className={`sv-cfc${d === 0 ? ' on' : ''}`}
                  style={{ '--sc': srv.color, ...style } as React.CSSProperties}
                  aria-label={`${srv.name[lang]} server`}
                  onClick={() => { if (swiped.current) return; if (d === 0) onRegister(srv.id); else select(i); }}
                >
                  <div className="art" style={{ backgroundImage: `url(${CARD_ART[srv.cardArt]})` }} />
                  <div className="tint" /><div className="hframe" />
                  {/* Name + description now live ON the card itself (reference: the "Colosseum" title
                     + blurb baked into the card face), not as separate text below the carousel. */}
                  <div className="nm">
                    <span className="t">{srv.name[lang]}</span>
                    <span className="d">{srv.desc[lang]}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* The badge + leader name stay exactly where they were (below the carousel) — only the
             glow around them and the badge's own size/art change; they don't move under the card. */}
          <div className="sv-cf-info" aria-live="polite">
            <div className="sv-cf-lead">
              <ServerBadge server={s} />
              <b>{s.leader}</b>
            </div>
          </div>
        </div>

        <div>
          <div className="sv-cf-dots" role="tablist" aria-label="Servers">
            {SERVERS.map((srv, i) => (
              <button key={srv.id} type="button" className="sv-cf-dot" role="tab" aria-selected={i === active} aria-label={srv.name[lang]} style={{ '--pc': srv.color } as React.CSSProperties} onClick={() => select(i)} />
            ))}
          </div>
          <div className="sv-swipe-hint">{ar ? 'اسحب البطاقات أو استخدم مفاتيح الأسهم، واضغط للتسجيل' : 'Swipe the cards or use the arrow keys, tap to register'}</div>
        </div>
      </div>
    </div>
  );
}
