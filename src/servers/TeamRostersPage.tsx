import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import Header from '../components/Header';
import ServerBadge from './ServerBadge';
import { BASE, SERVERS, TEAM_CAP, TEAM_CAPTAINS } from './config';
import { useRosters } from './useRosters';
import { startExplorerReturn, cancelUncommittedExplorerReturn } from './explorerReturn';
import './servers.css';
import './server-explorer.css';

const art = (key: string) => `${import.meta.env.BASE_URL}images/servers/cards/card-${key}.webp`;
const n = SERVERS.length;
const wrap = (i: number) => (i + n) % n;

export default function TeamRostersPage() {
  const { teams, failed, load } = useRosters();
  const [active, setActive] = useState(0);
  const [copyStatus, setCopyStatus] = useState<{ captain: string; message: string } | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const server = SERVERS[active];
  const captain = TEAM_CAPTAINS[server.id];
  const list = teams?.[server.id] ?? [];
  const select = (i: number) => { setActive(wrap(i)); setCopyStatus(null); };
  useEffect(() => {
    const prev = document.title; document.title = 'Participating Servers | Servers Tournament';
    if (!document.getElementById('sv-fonts')) { const l = document.createElement('link'); l.id = 'sv-fonts'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Anton&family=Barlow:wght@400;500;600;700&display=swap'; document.head.appendChild(l); }
    return () => { document.title = prev; };
  }, []);
  useEffect(() => {
    // Only preload the adjacent illustrations, rather than all ten full-size assets.
    for (const i of [wrap(active - 1), wrap(active + 1)]) { const image = new Image(); image.src = art(SERVERS[i].cardArt); }
  }, [active]);
  useEffect(() => () => cancelUncommittedExplorerReturn(), []);
  async function copyCaptain() {
    if (!captain) return;
    try { await navigator.clipboard.writeText(captain); setCopyStatus({ captain, message: `Copied ${captain}!` }); }
    catch { setCopyStatus({ captain, message: `Copy manually: ${captain}` }); }
  }
  return <div className="sv-root sv-explorer" dir="ltr" lang="en">
    <div className="sv-hdr-boost"><Header page="tournament" forceLang="en" hideControls position="fixed" forceSolid /></div>
    <main className="sv-explore-scene" style={{ '--explore-accent': server.badge.bg, '--explore-edge': server.badge.border, '--explore-light': server.light } as CSSProperties}
      onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); select(active + (e.key === 'ArrowRight' ? 1 : -1)); } }}
      onTouchStart={e => { if ((e.target as HTMLElement).closest('button,a')) { drag.current = null; return; } const t = e.touches[0]; drag.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }}
      onTouchEnd={e => { const d = drag.current; drag.current = null; const t = e.changedTouches[0]; if (!d || !t) return; const dx = t.clientX - d.x, dy = t.clientY - d.y; if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) select(active + (dx < 0 ? 1 : -1)); }}
      onTouchCancel={() => { drag.current = null; }}>
      <div className="sv-explore-art" aria-hidden="true"><img key={server.id} src={art(server.cardArt)} alt="" fetchPriority="high" /></div>
      <div className="sv-explore-shade" aria-hidden="true" />
      <header className="sv-explore-heading"><a href={`${BASE}#sv-servers`} className="sv-explore-back" aria-label="Back to Tournament" onClick={e => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        startExplorerReturn(`${BASE}#sv-servers`);
      }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7M5 12h14"/></svg>Back to Tournament</a><h1>Participating Servers</h1></header>
      <button className="sv-explore-arrow prev" type="button" aria-label="Previous server" onClick={() => select(active - 1)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
      <button className="sv-explore-arrow next" type="button" aria-label="Next server" onClick={() => select(active + 1)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
      <article className="sv-explore-info" key={server.id} aria-label={`${server.name.en} server`}>
        <h2 aria-live="polite">{server.name.en}</h2>
        <div className="sv-explore-label">Representative</div>
        <div className="sv-explore-rep"><ServerBadge server={server} /><strong>{server.leader}</strong></div>
        <div className="sv-explore-captain">Team Captain: <strong>{captain || 'To Be Assigned'}</strong></div>
        <section className="sv-explore-register" aria-label="How to register">
          <h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M20 8v6m-3-3h6"/><circle cx="9" cy="7" r="4"/></svg>How to register</h3>
          {captain ? <>
            <p>Add the team captain on Plato to register your team.</p>
            <button type="button" className="sv-explore-copy" onClick={() => void copyCaptain()}><span>Copy {captain}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button>
            <p className="sv-explore-copy-status" role="status">{copyStatus?.captain === captain ? copyStatus.message : ''}</p>
          </> : <p>Registration details will be available once a team captain is assigned.</p>}
        </section>
        <div className="sv-explore-roster-heading"><h3>Rosters</h3><span className="sv-explore-line"/><span>{teams ? list.length : '–'}/{TEAM_CAP} Teams</span></div>
        <div className="sv-explore-roster">
          {teams && list.length > 0 ? <ul>{list.map(team => <li key={team.id}><span className="sv-explore-team-mark" aria-hidden="true"/><span dir="auto">{team.player1} <span className="sv-explore-separator">&amp;</span> {team.player2 || 'Partner not assigned'}</span></li>)}</ul> : <p role="status">{!teams ? failed ? 'Could not load rosters.' : 'Loading rosters…' : 'No teams registered yet.'}</p>}
          {failed && <button type="button" className="sv-explore-retry" onClick={() => void load()}>Refresh rosters</button>}
        </div>
      </article>
      <nav className="sv-explore-dots" aria-label="Choose a server">{SERVERS.map((s, i) => <button key={s.id} type="button" aria-label={s.name.en} aria-current={active === i ? 'true' : undefined} onClick={() => select(i)} style={{ '--dot': s.badge.bg, '--dot-edge': s.badge.border } as CSSProperties}><span/></button>)}</nav>
    </main>
  </div>;
}
