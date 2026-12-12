import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Header from '../components/Header';
import { ArrowIcon, DiscordIcon, GlobeIcon } from '../components/icons';
import { SOCIALS } from '../config/site';
import ScrollStory from './ScrollStory';
import { revealTournamentReturn } from './explorerReturn';
import { BASE, SERVERS, TOURNAMENT_DATE } from './config';
import './servers.css';
import './server-explorer.css';
import './tournament-atmosphere.css';

const FONTS = 'https://fonts.googleapis.com/css2?family=Anton&family=Barlow:wght@400;500;600;700&display=swap';

const T = {
  kicker: 'Season 2', title: 'Servers Tournament', lead: 'Every server sends its best, and the arena decides who rules.',
  roadTitle: 'Enter the arena', roadHint: 'Continue scrolling', arenaTitle: 'Welcome to the arena', arenaLead: 'Where legends rise and rivalries begin.',
  d: 'Days', h: 'Hours', m: 'Min', s: 'Sec', started: 'The tournament is live',
  sponsorsH: 'Sponsors',
};

function useCountdown(target: Date) {
  const [left, setLeft] = useState(() => target.getTime() - Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setLeft(target.getTime() - Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [target]);
  const done = left <= 0;
  const s = Math.max(0, Math.floor(left / 1000));
  return { done, days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), mins: Math.floor((s % 3600) / 60), secs: s % 60 };
}

type Sponsor = { id: number; name: string; amount: string };

/** Decorative atmosphere only: no layout height or pointer interception. */
function TournamentAtmosphere() {
  const motes = [
    [8, 8], [91, 10], [19, 17], [82, 21], [5, 28], [94, 31],
    [12, 38], [87, 43], [26, 49], [74, 54], [7, 62], [92, 66],
    [16, 76], [85, 79], [31, 88], [71, 91],
  ];
  return (
    <div className="sv-atmosphere" aria-hidden="true">
      <svg className="sv-atmosphere-arches" viewBox="0 0 960 660" fill="none" preserveAspectRatio="xMidYMid slice">
        <g stroke="currentColor" strokeWidth="1">
          <circle cx="480" cy="316" r="245" />
          <circle cx="480" cy="316" r="266" />
          <path d="M-40 58 480 574 1000 58M-40 90 480 606 1000 90M-40 122 480 638 1000 122" />
          <path d="M480 50v-12M214 316h-12M746 316h12M480 582v12" />
        </g>
      </svg>
      {motes.map(([x, y], i) => (
        <i key={i} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 1.31}s`, animationDuration: `${9 + i % 5 * 2}s` }} />
      ))}
    </div>
  );
}

/** A tournament-only closing scene, independent of the main site's footer. */
function TournamentFooter() {
  const backToTop = () => window.scrollTo({
    top: 0,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
  const base = import.meta.env.BASE_URL;
  return (
    <footer className="sv-tournament-footer">
      <div className="sv-footer-inner sv-atmosphere-reveal">
        <div className="sv-footer-ornament" aria-hidden="true"><span /></div>
        <p className="sv-footer-season">Season 2</p>
        <h2>The arena awaits.</h2>
        <p className="sv-footer-lead">Until the banners rise again.</p>
        <nav className="sv-footer-actions" aria-label="Tournament footer links">
          <a href="/" aria-label="Main website" title="Main website"><GlobeIcon /></a>
          <a href={SOCIALS.discord} target="_blank" rel="noopener noreferrer" aria-label="Discord" title="Discord"><DiscordIcon /></a>
          <button type="button" onClick={backToTop} aria-label="Back to top" title="Back to top"><ArrowIcon className="sv-footer-up" /></button>
        </nav>
        <div className="sv-footer-bottom">
          <a href="/" className="sv-footer-brand" aria-label="Platour — main website">
            <img src={`${base}brand/cube-v2.png`} alt="" width="228" height="256" />
            <img src={`${base}brand/platour-white.png`} alt="Platour" width="928" height="284" />
          </a>
          <p>© {new Date().getFullYear()} Platour · All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

export default function ServersTournamentPage() {
  const cd = useCountdown(TOURNAMENT_DATE);
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [sponsorStatus, setSponsorStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/servers-tournament/sponsors', { cache: 'no-store', signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error('Sponsors unavailable'); return r.json(); })
      .then((data: unknown) => {
        if (!Array.isArray(data) || !data.every(s => s && typeof s.id === 'number' && typeof s.name === 'string' && typeof s.amount === 'string')) throw new Error('Invalid sponsors');
        if (!controller.signal.aborted) { setSponsors(data); setSponsorStatus('ready'); }
      })
      .catch(() => { if (!controller.signal.aborted) setSponsorStatus('error'); });
    return () => controller.abort();
  }, []);
  const headerWrapRef = useRef<HTMLDivElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  // Animate content gently once it enters view; it stays readable without JS or reduced motion.
  useEffect(() => {
    const zone = zoneRef.current;
    if (!zone || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('sv-atmosphere-arrived');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12 });
    zone.querySelectorAll('.sv-atmosphere-reveal').forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, []);
  const [headerSolid, setHeaderSolid] = useState(false);

  useEffect(() => {
    if (!document.getElementById('sv-fonts')) {
      const l = document.createElement('link'); l.id = 'sv-fonts'; l.rel = 'stylesheet'; l.href = FONTS; document.head.appendChild(l);
    }
    const prev = document.title;
    document.title = 'Servers Tournament';
    return () => { document.title = prev; };
  }, []);
  // Restore the participants anchor before painting the returning arena.
  useLayoutEffect(() => {
    const follow = () => {
      if (!/^(?:#sv-servers|#servers(?::[a-z]+)?)$/.test(window.location.hash)) return;
      document.getElementById('sv-servers')?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
      history.replaceState(null, '', window.location.pathname + window.location.search + '#sv-servers');
      revealTournamentReturn();
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  return (
    <div className="sv-root" dir="ltr" lang="en">
      <div className="sv-hdr-boost sv-tournament-header" ref={headerWrapRef}>
        <Header page="tournament" forceLang="en" hideControls position="static" forceSolid={headerSolid} forceTransparent />
      </div>
      <div className="sv-pin">
        <ScrollStory headerRef={headerWrapRef} onHeaderSolidChange={setHeaderSolid}
          copy={{ kicker: T.kicker, title: T.title, lead: T.lead, done: cd.done, days: cd.days, hours: cd.hours, mins: cd.mins, secs: cd.secs,
            d: T.d, h: T.h, m: T.m, s: T.s, started: T.started, arenaTitle: T.arenaTitle, arenaLead: T.arenaLead, roadTitle: T.roadTitle, roadHint: T.roadHint }} />
        <div className="sv-story-hold" aria-hidden="true" />
        <div className="sv-zone sv-zone-decorated" ref={zoneRef}>
          <TournamentAtmosphere />
          <section id="sv-servers" aria-label="Participating servers">
            <div className="sv-explore-entry">
              <p className="sv-explore-kicker">{SERVERS.length} SERVERS · ONE ARENA</p>
              <h2>Participating Servers</h2>
              <p>Meet the servers and the teams representing them.</p>
              <a className="sv-explore-cta" href={`${BASE}/rosters`}>Explore Servers <span aria-hidden="true">↗</span></a>
            </div>
          </section>
          <section className="sv-section sv-sponsors">
            <div className="sv-wrap sv-atmosphere-reveal">
              <div className="sv-footer-ornament sv-sponsors-ornament" aria-hidden="true"><span /></div>
              <h2>{T.sponsorsH}</h2>
              {sponsors.length > 0 ? <div className="sv-sponslist">
                {sponsors.map(sp => <div key={sp.id}><b dir="auto">{sp.name}</b><span dir="auto">{sp.amount}</span></div>)}
              </div> : <p className="sv-lead" role="status">{sponsorStatus === 'loading' ? 'Loading sponsors…' : sponsorStatus === 'error' ? 'Sponsors are temporarily unavailable.' : 'Stay tuned! Our sponsors will be announced here.'}</p>}
            </div>
          </section>
          <TournamentFooter />
        </div>
      </div>
    </div>
  );
}
