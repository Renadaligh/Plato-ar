import { useEffect } from 'react';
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
      <ChannelProvider>{page}</ChannelProvider>
    </div>
  );
}
