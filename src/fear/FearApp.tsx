import { useEffect } from 'react';
import Header from '../components/Header';
import { BASE } from './config';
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
    return () => { document.title = prev; if (meta && old !== null) meta.setAttribute('content', old); };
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
       *  and shouldn't have the site header re-appearing/competing with it on every later screen. */}
      <Header page="fear" forceLang="en" hideControls position="static" accent="linear-gradient(135deg,#ff2a2a,#7a1414)" />
      <ChannelProvider>{page}</ChannelProvider>
    </div>
  );
}
