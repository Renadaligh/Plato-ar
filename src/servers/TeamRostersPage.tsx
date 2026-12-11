import { useEffect, useState } from 'react';
import Header from '../components/Header';
import { BASE, SERVERS, TEAM_CAP, TEAM_CAPTAINS } from './config';
import { useRosters } from './useRosters';
import './servers.css';

// Choose the higher-contrast foreground against the exact badge background.
function bannerText(hex: string) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  return luminance > 0.179 ? '#000000' : '#ffffff';
}

export default function TeamRostersPage() {
  const { teams, failed, load } = useRosters();
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const update = () => setShowTop(window.scrollY > 400);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => {
    const prev = document.title; document.title = 'Team Rosters | Servers Tournament';
    if (!document.getElementById('sv-fonts')) { const l = document.createElement('link'); l.id = 'sv-fonts'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Anton&family=Barlow:wght@400;500;600;700&display=swap'; document.head.appendChild(l); }
    return () => { document.title = prev; };
  }, []);
  return <div className="sv-root sv-rosters-page" dir="ltr" lang="en">
    <div className="sv-hdr-boost"><Header page="tournament" forceLang="en" hideControls position="fixed" forceSolid /></div>
    <main className="sv-rosters-wrap">
      <a className="sv-rosters-back" href={BASE}>← Back to Tournament</a>
      <header className="sv-rosters-intro"><p>SEASON 2 · SERVERS TOURNAMENT</p><h1>Team Rosters</h1><div>Meet the teams representing each server.</div></header>
      <div className="sv-rosters-status"><button type="button" className="sv-b" onClick={() => void load()}>Refresh rosters</button>{failed ? <span role="alert">Could not load rosters. Please retry.</span> : !teams ? <span role="status">Loading rosters…</span> : null}</div>
      <div className="sv-rosters-grid">
        {SERVERS.map(server => {
          const list = teams?.[server.id] ?? [];
          return <article className="sv-team-card" key={server.id} style={{ '--team-accent': server.badge.bg, '--team-edge': server.badge.border, '--team-heading': bannerText(server.badge.bg) } as React.CSSProperties}>
            <div className="sv-team-banner"><h2>{server.name.en}</h2></div>
            <div className="sv-team-details"><div><span>Leader</span><b>{server.leader}</b></div><div><span>Team Captain</span><b>{TEAM_CAPTAINS[server.id] ?? 'To Be Assigned'}</b></div></div>
            <div className="sv-team-list-head"><strong>TEAMS</strong><b>{teams ? list.length : '–'}/{TEAM_CAP}</b></div>
            {teams ? <ol>{Array.from({length: Math.max(TEAM_CAP, list.length)}, (_, i) => <li key={list[i]?.id ?? `empty-${i}`} className={list[i] ? '' : 'empty'}><span>{String(i+1).padStart(2,'0')}</span><b>{list[i] ? <>{list[i].player1} <span className="sv-team-separator">|</span> {list[i].player2 || 'Partner not assigned'}</> : 'Empty slot'}</b></li>)}</ol> : <p className="sv-team-unavailable">{failed ? 'Unavailable' : 'Loading…'}</p>}
          </article>;
        })}
      </div>
      <footer className="sv-rosters-foot">© {new Date().getFullYear()} Platour · Season 2</footer>
    </main>
    {showTop && <button type="button" className="sv-rosters-top" aria-label="Back to top" title="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 7-7 7 7M12 5v14"/></svg>
    </button>}
  </div>;
}
