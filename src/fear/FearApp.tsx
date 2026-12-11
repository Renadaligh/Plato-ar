import { useEffect } from 'react';
import Header from '../components/Header';
import { BASE } from './config';
import NowPlaying from './NowPlaying';
import BurnDisc from './pages/BurnDisc';
import ControlRoom from './pages/ControlRoom';
import Home from './pages/Home';
import PaintScreen from './pages/PaintScreen';
import { ChannelProvider } from './ui';
import './fear.css';

const FONTS = 'https://fonts.googleapis.com/css2?family=Anton&family=VT323&family=Space+Mono:wght@400;700&family=Permanent+Marker&display=swap';

/** Mr. Watcher · Fear's birthday. /fear · /fear/burn · /fear/paint · /fear/control-room (not linked from anywhere). English only, on purpose. */
export default function FearApp({ sub }: { sub?: string }) {
  useEffect(() => {
    // this page's fonts load only here, never on the rest of the site
    if (!document.getElementById('fear-fonts')) {
      const l = document.createElement('link'); l.id = 'fear-fonts'; l.rel = 'stylesheet'; l.href = FONTS; document.head.appendChild(l);
    }
    const prev = document.title;
    document.title = 'Mr. Watcher · 15.12';
    const meta = document.querySelector('meta[name="theme-color"]'); const old = meta?.getAttribute('content') ?? null; meta?.setAttribute('content', '#070404');
    // index.html's own <style> paints <html>/<body> the main site's navy (#070a26) so there's never a
    // flash of white before the app mounts — but that's also what shows through on this page whenever
    // there's more viewport than content (a short page, or the browser's own overscroll/rubber-band at
    // the very top or bottom), which is the navy sliver above the header and below the footer. An
    // inline style beats that stylesheet rule without touching it for every other page.
    const html = document.documentElement;
    const prevHtmlBg = html.style.background; const prevBodyBg = document.body.style.background;
    html.style.background = '#070404'; document.body.style.background = '#070404';
    return () => {
      document.title = prev; if (meta && old !== null) meta.setAttribute('content', old);
      html.style.background = prevHtmlBg; document.body.style.background = prevBodyBg;
    };
  }, []);

  // the home page can be opened at #discs (the back link of the disc studio)
  useEffect(() => {
    const id = window.location.hash.slice(1);
    const el = id ? document.getElementById(id) : null;
    if (el) el.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
  }, [sub]);

  const page = sub === 'burn' ? <BurnDisc /> : sub === 'paint' ? <PaintScreen /> : sub === 'control-room' ? <ControlRoom /> : <Home />;
  return (
    <div className="fear" dir="ltr" lang="en" data-base={BASE}>
      {/* The site's own shared header, recoloured to Mr. Watcher's red-on-black palette (see the
       *  `.fear .hdr` overrides in fear.css) instead of the main site's blue — this page is English
       *  only with one fixed dark theme, so the language switcher and light/dark toggle never apply
       *  here (`hideControls`, `forceLang="en"`). `position="static"`: a plain normal-flow element
       *  that scrolls away with the rest of the page like everything else here — not `sticky` (which
       *  would pin it back to the viewport top once scrolled past) and not `fixed` (floating over the
       *  page for the whole scroll), since this page already has its own in-page CH15/SIGNAL topbar
       *  and shouldn't have the site header re-appearing/competing with it on every later screen.
       *  `forceSolid`: the header's "transparent, floating over a hero photo" look fades in a navy
       *  gradient (`.hdr::before`, meant to darken that photo) behind itself while not scrolled — fear
       *  has no hero photo there, so that gradient just showed up as a stray navy band above the header.
       *  Forcing the solid state skips that fade entirely and always shows the plain dark panel
       *  background already set for it below (`.fear .hdr[data-solid='true']`), which matches the page. */}
      <Header page="fear" forceLang="en" hideControls position="static" forceSolid accent="linear-gradient(135deg,#ff2a2a,#7a1414)" />
      <ChannelProvider>{page}</ChannelProvider>
      {/* Floats over every public /fear screen, independent of scroll — see NowPlaying.tsx. Not on
       *  control-room: that's the team's working dashboard, not part of the broadcast, so music has no
       *  reason to follow them in there (and autoplaying over whatever they're already listening to
       *  while moderating would just be annoying). */}
      {sub !== 'control-room' && <NowPlaying />}
    </div>
  );
}
