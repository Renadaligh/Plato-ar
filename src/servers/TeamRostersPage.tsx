import { useEffect } from 'react';
import Header from '../components/Header';
import { BASE, SERVERS, TEAM_CAP, TEAM_CAPTAINS } from './config';
import ServerBadge from './ServerBadge';
import { useRosters } from './useRosters';
import './servers.css';

export default function TeamRostersPage() {
  const { teams, failed, load } = useRosters();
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
          return <article className="sv-team-card" key={server.id} style={{ '--team-accent': server.badge.bg, '--team-dark': server.color } as React.CSSProperties}>
            <div className="sv-team-banner" style={{ backgroundImage: `linear-gradient(0deg,#090c17 0%,#090c1744 100%),url(/images/servers/cards/card-${server.cardArt}.webp)` }}><ServerBadge server={server}/><h2>{server.name.en}</h2></div>
            <div className="sv-team-details"><div><span>Leader</span><b>{server.leader}</b></div><div><span>Team Captain</span><b>{TEAM_CAPTAINS[server.id] ?? 'To Be Assigned'}</b></div></div>
            <div className="sv-team-list-head"><strong>TEAMS</strong><b>{teams ? list.length : '–'}/{TEAM_CAP}</b></div>
            {teams ? <ol>{Array.from({length: Math.max(TEAM_CAP, list.length)}, (_, i) => <li key={list[i]?.id ?? `empty-${i}`} className={list[i] ? '' : 'empty'}><span>{String(i+1).padStart(2,'0')}</span><b>{list[i] ? <>{list[i].player1} <span className="sv-team-separator">|</span> {list[i].player2 || 'Partner not assigned'}</> : 'Empty slot'}</b></li>)}</ol> : <p className="sv-team-unavailable">{failed ? 'Unavailable' : 'Loading…'}</p>}
          </article>;
        })}
      </div>
      <footer className="sv-rosters-foot">© {new Date().getFullYear()} Platour · Season 2</footer>
    </main>
  </div>;
}
