import { useCallback, useEffect, useRef, useState } from 'react';
import { BASE, SERVERS, TEAM_CAP, TEAM_CAPTAINS } from './config';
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

/** Inline coverflow: preserve the existing card art, geometry, order, and badges. */
export default function ServersCoverflow({ lang, onPlayers, counts, paused }: { lang: 'ar' | 'en'; onPlayers: (serverId: string) => void; counts: Record<string, number> | null; paused: boolean }) {
  const ar = lang === 'ar';
  const n = SERVERS.length;
  const [active, setActive] = useState(0);
  const page = useRef<HTMLDivElement | null>(null);
  const motesRef = useRef<HTMLCanvasElement | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const s = SERVERS[active];

  const select = useCallback((i: number) => setActive(((i % n) + n) % n), [n]);

  useEffect(() => {
    const el = page.current;
    const onKey = (e: KeyboardEvent) => {
      if (paused || !el?.contains(document.activeElement)) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); select(active + (e.key === 'ArrowRight' ? (ar ? -1 : 1) : (ar ? 1 : -1)));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, select, paused, ar]);

  // floating motes in the server's light colour — unchanged mechanism from the previous picker
  useEffect(() => {
    const c = motesRef.current; if (!c) return;
    const ctx = c.getContext('2d'); if (!ctx) return;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    let motes: { x: number; y: number; r: number; v: number; o: number }[] = [];
    let w = 0, h = 0;
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = page.current?.clientWidth ?? 0; h = page.current?.clientHeight ?? 0;
      c!.width = w * dpr; c!.height = h * dpr;
      motes = Array.from({ length: prefersReducedMotion() ? 0 : 40 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 0.6 + Math.random() * 2, v: 0.15 + Math.random() * 0.5, o: Math.random() * 6 }));
    }
    size();
    const observer = new ResizeObserver(size); if (page.current) observer.observe(page.current);
    let raf = 0;
    const draw = (t: number) => {
      const rect = page.current?.getBoundingClientRect();
      if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) { raf = requestAnimationFrame(draw); return; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = page.current ? getComputedStyle(page.current).getPropertyValue('--c2') || '#f2b56b' : '#f2b56b';
      for (const m of motes) {
        m.y -= m.v; m.x += Math.sin((t || 0) / 1500 + m.o) * 0.25;
        if (m.y < -5) { m.y = h + 5; m.x = Math.random() * w; }
        ctx.globalAlpha = 0.25 + m.r * 0.15; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); };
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
    <div ref={page} className="sv-page sv-inline-picker" style={{ '--c': s.color, '--c2': s.light, '--badge-glow': s.badge.bg, '--badge-edge': s.badge.border } as React.CSSProperties} dir={ar ? 'rtl' : 'ltr'}>
      <div className="sv-page-bg" />
      <canvas ref={motesRef} className="sv-motes" />
      <div className="sv-sel">
        <div className="sv-stagep">
          <h2 className="sv-cf-title">{ar ? 'السيرفرات المشاركة' : 'Participating Servers'}</h2>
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
            onPointerCancel={() => { drag.current = null; swiped.current = true; }}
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
                  style={{ '--sc': srv.color, '--badge-glow': srv.badge.bg, '--badge-edge': srv.id === 'en' ? '#000000' : srv.badge.border, ...style } as React.CSSProperties}
                  aria-label={ar ? srv.name.ar : srv.name.en}
                  onClick={() => { if (swiped.current) return; if (Math.abs(d) > 1) return; if (d !== 0) select(i); onPlayers(srv.id); }}
                >
                  <div className="art" style={{ backgroundImage: `url(${CARD_ART[srv.cardArt]})` }} />
                  <div className="tint" /><div className="hframe" />
                  {/* Name + description now live ON the card itself (reference: the "Colosseum" title
                     + blurb baked into the card face), not as separate text below the carousel. */}
                  <div className="nm">
                    <span className="t">{ar ? srv.name.ar : srv.name.en}</span>
                    <span className="d">Team Captain: {TEAM_CAPTAINS[srv.id] ?? 'To Be Assigned'}</span><span className="sv-card-count">{counts ? counts[srv.id] ?? 0 : '–'}/{TEAM_CAP} teams</span>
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
              <button key={srv.id} type="button" className="sv-cf-dot" role="tab" aria-selected={i === active} aria-label={srv.name[lang]} style={{ '--pc': srv.badge.bg, '--pc-edge': srv.badge.border } as React.CSSProperties} onClick={() => select(i)} />
            ))}
          </div>
          <div className="sv-swipe-hint">{ar ? 'اسحب البطاقات أو استخدم مفاتيح الأسهم، واضغط البطاقة لمعرفة طريقة التسجيل' : 'Swipe the cards or use the arrow keys, tap a card for registration details'}</div>
        </div>
        <div className="sv-cta sv-inline-register"><a className="sv-b p" href={`${BASE}/rosters`}>{ar ? 'قوائم اللاعبين' : 'Team Rosters'}</a></div>
      </div>
    </div>
  );
}
