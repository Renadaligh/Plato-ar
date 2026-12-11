import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { translations } from '../i18n/translations';
import { NAV, SOCIALS } from '../config/site';
import BrandLockup from './BrandLockup';
import HeroThemeToggle from './HeroThemeToggle';
import { CloseIcon, DiscordIcon, MenuIcon } from './icons';
import LanguageSwitcher from './LanguageSwitcher';

export default function Header({ page, forceLang, hideControls, position = 'fixed', forceTransparent, forceSolid, accent }: {
  page: 'home' | 'news' | 'game' | 'tournament' | 'tournaments' | 'bracket' | 'admin' | 'fear';
  /** Pin this header to one language regardless of the site's own toggle — for a page (like Servers
   *  Tournament) that forces its own content to a single language too. */
  forceLang?: 'en' | 'ar';
  /** Hide the language switcher and the light/dark toggle entirely. */
  hideControls?: boolean;
  /** 'fixed' (default, every other page): glued to the viewport top for the whole scroll.
   *  'sticky': normal document flow until this element's own position scrolls to the top, then it
   *  sticks — used where a page only wants the header to kick in partway down (e.g. Servers
   *  Tournament, where a `fixed` header fought visually with its own pinned-background hero).
   *  'static': plain normal-flow element, like any other piece of the page — takes its own space at
   *  the top once and then scrolls away with everything below it, never pinning back to the viewport
   *  top. For a page (Mr. Watcher's /fear) that already has its own in-page top bar meant to scroll
   *  normally, where a lingering site header would compete with it on every screen after the first. */
  position?: 'fixed' | 'sticky' | 'static';
  /** Never switch to the solid dark-glass background / full wordmark, no matter how far the real
   *  page has scrolled — for a page (Servers Tournament) whose own JS already fades the whole
   *  header's opacity, and which never wants the separate "scrolled" background swap at all, just
   *  the collapsed icon, fading in and out. */
  forceTransparent?: boolean;
  /** The opposite: always show the solid dark-glass background + full wordmark, regardless of the
   *  real page's own scroll position — for a header placed inside a full-screen overlay (like the
   *  server-picker/coverflow) that has no "hero photo" to be transparent over in the first place, so
   *  there's no `window.scrollY` signal to trust here. Independent of forceTransparent/opacity-fade
   *  logic elsewhere — this component doesn't know or care whether some other page is fading it. */
  forceSolid?: boolean;
  /** Background for the "my account" pill (links to /bracket) — the one hardcoded colour in this
   *  component, so a page with its own fixed palette (recoloured via CSS variables around this
   *  header) can pass a matching gradient instead of fighting the site's usual blue one. */
  accent?: string;
}) {
  const ctx = useI18n();
  const lang = forceLang ?? ctx.lang;
  const dir = forceLang ? (forceLang === 'ar' ? 'rtl' : 'ltr') : ctx.dir;
  const t = forceLang ? translations[forceLang] : ctx.t;
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState('#top');
  const burger = useRef<HTMLButtonElement>(null);
  // After a nav click the page scrolls past other sections; ignore the scroll-spy until it settles so the clicked item stays selected.
  const lockUntil = useRef(0);
  const pick = (href: string) => { setActive(href); lockUntil.current = Date.now() + 1000; };

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    // 'fear' is a standalone, unlinked page: none of the main NAV items correspond to it, so nothing
    // should read as "on" (an empty string never matches any real href below).
    if (page === 'fear') { setActive(''); return; }
    if (page !== 'home') { setActive(page === 'news' ? '#news' : page === 'bracket' ? '/bracket' : page === 'tournament' || page === 'tournaments' ? '#tournaments' : '#games'); return; }
    setActive('#top');
    const els = NAV.map((n) => document.getElementById(n.href.slice(1))).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver((es) => { if (Date.now() < lockUntil.current) return; es.forEach((e) => e.isIntersecting && setActive(`#${e.target.id}`)); }, { rootMargin: '-45% 0px -50% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [page]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); burger.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Transparent over the hero (soft dark fade behind the text); becomes dark glass once scrolled or when the mobile menu is open.
  const solid = forceSolid ? true : forceTransparent ? open : (scrolled || open);
  return (
    <header data-solid={solid} className={`hdr ${position} inset-x-0 top-0 z-50`}>
      <div dir="ltr" className="flex items-center justify-between gap-4 px-[clamp(1rem,4vw,3.5rem)] py-3 sm:py-4">
        <BrandLockup collapsed={!solid} />
        {page !== 'fear' && <nav dir={dir} aria-label="Primary" className="hidden lg:absolute lg:left-1/2 lg:block lg:-translate-x-1/2">
          <ul className="flex items-center gap-[clamp(1rem,2.2vw,2.1rem)]">
            {NAV.map((n) => {
              const on = active === n.href;
              return (
                <li key={n.href}>
                  <a href={n.href} onClick={() => pick(n.href)} aria-current={on ? 'page' : undefined} className="border-b-2 py-1.5 text-[1.05rem] rtl:font-bold transition-colors hover:text-[var(--text)]" style={{ color: on ? 'var(--text)' : 'var(--muted)', borderColor: on ? 'var(--link-on)' : 'transparent' }}>
                    {t[n.key]}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>}
        <div className="flex items-center gap-2">
          <a href={SOCIALS.discord} target="_blank" rel="noopener noreferrer" className="pill hdr-discord" aria-label="Discord"><DiscordIcon className="h-5 w-5" /><span>Discord</span></a>
          {!hideControls && (
            <>
              <HeroThemeToggle />
              <LanguageSwitcher />
            </>
          )}
          {page === 'fear' ? (
            <a href="/" className="pill !px-0" aria-label="Platour home" title="Back to Platour home">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z" />
              </svg>
            </a>
          ) : <>
          <a href="/bracket" aria-current={active === '/bracket' ? 'page' : undefined} className="pill hidden !px-4 font-bold lg:inline-flex" style={{ background: accent ?? 'linear-gradient(135deg,#3d7bff,#5b5ff0)', borderColor: 'transparent', color: '#fff' }}>{t.navAccount}</a>
          <button ref={burger} type="button" className="pill !px-0 lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? t.closeMenu : t.menu}>
            {open ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
          </>}
        </div>
      </div>
      {page !== 'fear' && open && (
        <nav id="mobile-menu" aria-label="Mobile" className="border-t px-[clamp(1rem,4vw,3.5rem)] pb-4 pt-2 lg:hidden" style={{ borderColor: 'var(--glass-b)' }}>
          <ul className="flex flex-col">
            {NAV.map((n) => (
              <li key={n.href}><a href={n.href} onClick={() => { pick(n.href); setOpen(false); }} className="block py-3 text-lg rtl:font-bold" style={{ color: active === n.href ? 'var(--text)' : 'var(--muted)' }}>{t[n.key]}</a></li>
            ))}
            <li><a href="/bracket" onClick={() => setOpen(false)} className="block py-3 text-lg rtl:font-bold" style={{ color: active === '/bracket' ? 'var(--text)' : 'var(--muted)' }}>{t.navAccount}</a></li>
          </ul>
        </nav>
      )}
    </header>
  );
}
