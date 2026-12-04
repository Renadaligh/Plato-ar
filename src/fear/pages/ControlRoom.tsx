import { useCallback, useEffect, useState } from 'react';
import { adminBoard, adminClear, adminDelete, adminList, adminLogin, adminResetLimits, adminSetStatus, adminTeamCode, hasAccess, signOutAll, teamLogin, ApiError, type AdminItem, type AdminList, type Status } from '../api';
import { BASE } from '../config';
import { BoardGrid, Expand, Lock, RoundDisc } from '../ui';

const STATUS: Record<Status, [string, string]> = { pending: ['WAITING', '#ffcc33'], live: ['LIVE', '#7cff3a'], removed: ['REMOVED', '#9a8a84'] };
const ago = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 6e4));
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
};

/** The team's room. It uses the same login as the site dashboard (/admin): nothing is stored in this page's code. */
export default function ControlRoom() {
  const [authed, setAuthed] = useState(() => hasAccess());
  return authed ? <Dashboard onLogout={() => { signOutAll(); setAuthed(false); }} /> : <Login onOk={() => setAuthed(true)} />;
}

function Login({ onOk }: { onOk: () => void }) {
  const [mode, setMode] = useState<'team' | 'admin'>('team');
  const [user, setUser] = useState('');
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    if (mode === 'team') {
      const r = await teamLogin(code.trim());
      setBusy(false);
      if (r === 'ok') onOk(); else setErr(r === 'too-many' ? 'Too many wrong codes today. Try again tomorrow or ask the owner.' : r === 'error' ? 'Could not reach the server.' : 'Wrong team code');
      return;
    }
    const r = await adminLogin(user.trim().toLowerCase(), pw);
    setBusy(false);
    if (r === 'ok') onOk();
    else setErr(r === 'locked' ? 'This account is locked. Ask the owner.' : r === 'must_change' ? 'Sign in at the site dashboard (/admin) first and set a new password.' : r === 'error' ? 'Could not reach the server.' : 'Wrong username or password');
  };
  return (
    <main className="page page--padded">
      <form className="login" onSubmit={submit}>
        <div className="vt text-red"><span className="blink">●</span> CONTROL ROOM</div>
        <h1 className="h2">Team only</h1>
        <div className="chips">
          <button type="button" className={`chip ${mode === 'team' ? 'is-on' : ''}`} onClick={() => { setMode('team'); setErr(''); }}>Team code</button>
          <button type="button" className={`chip ${mode === 'admin' ? 'is-on' : ''}`} onClick={() => { setMode('admin'); setErr(''); }}>Admin account</button>
        </div>
        {mode === 'team' ? (
          <label className="field">Team code<input type="password" value={code} onChange={(e) => { setCode(e.target.value); setErr(''); }} autoComplete="off" autoCapitalize="off" /></label>
        ) : (
          <>
            <label className="field">Username<input type="text" value={user} onChange={(e) => { setUser(e.target.value); setErr(''); }} autoComplete="username" autoCapitalize="off" /></label>
            <label className="field">Password<input type="password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); }} autoComplete="current-password" /></label>
          </>
        )}
        {err && <div className="form-error">{err}</div>}
        <button type="submit" className="btn btn--red btn--block" disabled={busy || (mode === 'team' ? !code.trim() : !user || !pw)}>{busy ? 'Checking…' : 'Enter'}</button>
      </form>
    </main>
  );
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [data, setData] = useState<AdminList | null>(null);
  const [tab, setTab] = useState<'queue' | 'screen' | 'tools'>('queue');
  const [filter, setFilter] = useState<Status>('pending');
  const [zoomId, setZoomId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [newCode, setNewCode] = useState('');
  const isAdmin = data?.role !== 'team'; // event staff (team code) can do everything here except change the team code

  const load = useCallback(async () => {
    try { setData(await adminList()); } catch (e) { if (e instanceof ApiError && (e.status === 401 || e.status === 403)) onLogout(); else setNote('Could not load. Try again.'); }
  }, [onLogout]);
  useEffect(() => { void load(); }, [load]);

  const run = async (fn: () => Promise<unknown>, done = '') => {
    try { await fn(); setNote(done); } catch (e) { if (e instanceof ApiError && (e.status === 401 || e.status === 403)) { onLogout(); return; } setNote('That did not work. Try again.'); }
    await load();
  };
  const items = data?.items ?? [];
  const count = (s: Status) => items.filter((i) => i.status === s).length;
  const shown = items.filter((i) => i.status === filter);
  const zoom = items.find((i) => i.id === zoomId) ?? null;
  const board = data?.board;
  const pct = board ? Math.round((board.done / board.total) * 100) : 0;
  const setStatus = (it: AdminItem, s: Status) => { setZoomId(null); void run(() => adminSetStatus(it.kind, it.id, s)); };
  const del = (it: AdminItem) => { if (!window.confirm(`Delete this ${it.kind} for good?`)) return; setZoomId(null); void run(() => adminDelete(it.kind, it.id), 'Deleted'); };
  const clear = (scope: 'discs' | 'memories' | 'all', only: 'removed' | 'everything', label: string) => { if (!window.confirm(`${label}? This cannot be undone.`)) return; void run(() => adminClear(scope, only), 'Done'); };

  return (
    <main className="page page--padded">
      <div className="container">
        <div className="cr-head">
          <div>
            <div className="vt text-red"><span className="blink">●</span> CONTROL ROOM · {BASE}/control-room</div>
            <h1 className="h2">Behind the broadcast</h1>
          </div>
          <div className="cr-head__right"><Lock /> {isAdmin ? 'Admin' : 'Team'} · signed in <a href={BASE} className="vt text-green">VIEW SITE</a><button type="button" className="link-btn" onClick={onLogout}>Sign out</button></div>
        </div>

        <div className="stats">
          <Stat label="Waiting for review" value={count('pending')} red />
          <Stat label="Discs on the rack" value={items.filter((i) => i.kind === 'disc' && i.status === 'live').length} />
          <Stat label="Memories playing" value={items.filter((i) => i.kind === 'memory' && i.status === 'live').length} />
          <Stat label="Removed" value={count('removed')} dim />
        </div>

        <div className="chips" role="tablist">
          {([['queue', 'Discs & memories'], ['screen', 'Shared screen'], ['tools', 'Testing & cleanup']] as const).map(([id, l]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={`chip ${tab === id ? 'is-on' : ''}`} onClick={() => setTab(id)}>{l}</button>
          ))}
        </div>
        {note && <div className="vt text-green" style={{ margin: '10px 0' }}>{note}</div>}

        {tab === 'queue' && (
          <>
            <div className="chips">
              {([['pending', 'Waiting'], ['live', 'Published'], ['removed', 'Removed']] as const).map(([id, l]) => (
                <button key={id} type="button" className={`chip chip--green ${filter === id ? 'is-on' : ''}`} onClick={() => setFilter(id)}>{l} ({count(id)})</button>
              ))}
            </div>
            {shown.length === 0 ? <div className="empty empty--box">{data ? 'No signal here. All clear.' : 'Loading…'}</div> : (
              <div className="cards">
                {shown.map((it) => <Card key={`${it.kind}${it.id}`} it={it} onZoom={() => setZoomId(it.id)} onStatus={(s) => setStatus(it, s)} onDelete={() => del(it)} />)}
              </div>
            )}
          </>
        )}

        {tab === 'screen' && board && (
          <div className="cr-screen">
            <div className="cr-screen__tv">
              <div className="cr-screen__inner"><BoardGrid cells={board.cells} /></div>
              <div className="cr-screen__foot"><span>{pct}% restored</span><span className={board.locked ? 'text-red' : 'text-green'}>{board.locked ? 'LOCKED' : 'OPEN'}</span></div>
            </div>
            <div className="cr-screen__side">
              <div className="panel">
                <div className="panel__label">Backup plan</div>
                <p className="small">If people don't finish in time, fill in the rest so the picture is complete on his birthday.</p>
                <button type="button" className="btn btn--green btn--block vt" onClick={() => { if (window.confirm('Fill in the whole picture now?')) void run(() => adminBoard({ complete: true }), 'Picture completed'); }}>COMPLETE THE PICTURE</button>
                <button type="button" className="btn btn--ghost btn--block vt" onClick={() => void run(() => adminBoard({ locked: !board.locked }))}>{board.locked ? 'UNLOCK THE SCREEN' : 'LOCK THE SCREEN NOW'}</button>
              </div>
              <div className="panel">
                <div className="panel__label">Pixels per person, per day</div>
                <div className="stepper">
                  <button type="button" className="btn-square" aria-label="Fewer pixels" onClick={() => void run(() => adminBoard({ perDay: Math.max(5, board.perDay - 5) }))}>−</button>
                  <span className="panel__big text-red">{board.perDay}</span>
                  <button type="button" className="btn-square" aria-label="More pixels" onClick={() => void run(() => adminBoard({ perDay: Math.min(500, board.perDay + 5) }))}>+</button>
                </div>
              </div>
              <div className="panel">
                <div className="panel__label">Preview the finished picture</div>
                <p className="small">Opens the home page the way it will look on the birthday (you are signed in, so you see the whole picture).</p>
                <a className="btn btn--ghost btn--block vt" href={`${BASE}?preview=birthday`} target="_blank" rel="noreferrer">OPEN BIRTHDAY PREVIEW</a>
              </div>
            </div>
          </div>
        )}

        {tab === 'tools' && (
          <div className="tools">
            {isAdmin && <div className="panel">
              <div className="panel__label">Team access</div>
              <p className="small">Event staff sign in at this page with a team code. They get full access to this control room (moderation, shared screen, tests and cleanup). Only an admin can change the code. They never see the site dashboard. {data?.teamOn ? 'A code is ON.' : 'No code yet: nobody but admins can enter.'}</p>
              <label className="field">New team code (6 to 40 characters)<input type="text" value={newCode} onChange={(e) => setNewCode(e.target.value)} autoComplete="off" autoCapitalize="off" /></label>
              <button type="button" className="btn btn--green btn--block vt" disabled={newCode.trim().length < 6} onClick={() => { void run(() => adminTeamCode(newCode.trim()), 'Team code saved. Share it only with the staff.'); setNewCode(''); }}>SAVE TEAM CODE</button>
              <button type="button" className="btn btn--ghost btn--block vt" onClick={() => setNewCode(Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('') + '-fear')}>MAKE ME A RANDOM CODE</button>
              {data?.teamOn && <button type="button" className="btn btn--outline-red btn--block vt" onClick={() => { if (window.confirm('Switch the team code off? Staff will be signed out.')) void run(() => adminTeamCode(''), 'Team code is off'); }}>SWITCH TEAM CODE OFF</button>}
            </div>}
            <div className="panel">
              <div className="panel__label">Let me test again</div>
              <p className="small">Forgets who already painted today, so everyone (you included) gets the full daily pixels back.</p>
              <button type="button" className="btn btn--ghost btn--block vt" onClick={() => void run(() => adminResetLimits(false), 'Daily pixels reset')}>RESET DAILY PIXELS</button>
              <p className="small">Also lets every browser burn a disc again (the "one disc" limit). Existing discs stay.</p>
              <button type="button" className="btn btn--ghost btn--block vt" onClick={() => { if (window.confirm('Let everyone burn a new disc?')) void run(() => adminResetLimits(true), 'Limits reset'); }}>RESET DAILY PIXELS + ONE-DISC LIMIT</button>
            </div>
            <div className="panel">
              <div className="panel__label">Delete my tests</div>
              <p className="small">Or delete single items with the red button on each card.</p>
              <button type="button" className="btn btn--ghost btn--block vt" onClick={() => clear('all', 'removed', 'Delete everything marked REMOVED')}>DELETE ALL REMOVED</button>
              <button type="button" className="btn btn--outline-red btn--block vt" onClick={() => clear('discs', 'everything', 'Delete ALL discs')}>DELETE ALL DISCS</button>
              <button type="button" className="btn btn--outline-red btn--block vt" onClick={() => clear('memories', 'everything', 'Delete ALL memories (and their photos)')}>DELETE ALL MEMORIES</button>
              <button type="button" className="btn btn--red btn--block vt" onClick={() => clear('all', 'everything', 'Delete ALL discs and memories')}>DELETE EVERYTHING</button>
            </div>
            <div className="panel">
              <div className="panel__label">Shared screen</div>
              <p className="small">Wipes the painted pixels (and the daily limits) so the picture starts from nothing.</p>
              <button type="button" className="btn btn--outline-red btn--block vt" onClick={() => { if (window.confirm('Wipe the whole shared screen?')) void run(() => adminBoard({ reset: true }), 'Screen reset'); }}>RESET THE SHARED SCREEN</button>
            </div>
          </div>
        )}
      </div>

      {zoom && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Submission preview" onClick={(e) => e.target === e.currentTarget && setZoomId(null)}>
          <div className="modal__box modal__box--wide">
            <div className="modal__head" style={{ color: STATUS[zoom.status][1] }}><span>{zoom.kind.toUpperCase()} · {STATUS[zoom.status][0]}</span><button type="button" className="modal__x" onClick={() => setZoomId(null)} aria-label="Close">✕</button></div>
            <div className="cr-preview cr-preview--big"><Preview it={zoom} big /></div>
            <div className="card__body"><div className="card__from">{zoom.name}</div><div className="card__text">{zoom.kind === 'disc' ? zoom.message : zoom.text}</div><div className="muted small">{ago(zoom.createdAt)} · from #{zoom.who}</div></div>
            <Actions it={zoom} onStatus={(s) => setStatus(zoom, s)} onDelete={() => del(zoom)} />
          </div>
        </div>
      )}
    </main>
  );
}

function Stat({ label, value, red, dim }: { label: string; value: number; red?: boolean; dim?: boolean }) {
  return (
    <div className={`stat ${red ? 'stat--red' : ''}`}>
      <div className="panel__label">{label}</div>
      <div className={`stat__num ${red ? 'text-red' : dim ? 'muted' : ''}`}>{value}</div>
    </div>
  );
}

function Preview({ it, big }: { it: AdminItem; big?: boolean }) {
  if (it.kind === 'disc') return <RoundDisc label={it.label} pixels={it.pixels} className={big ? 'cr-disc cr-disc--big' : 'cr-disc'} />;
  if (it.photo) return <img src={it.photo} alt={`Photo from ${it.name}`} className="cr-photo" />;
  return <div className="cr-text">{it.text}</div>;
}

function Actions({ it, onStatus, onDelete }: { it: AdminItem; onStatus: (s: Status) => void; onDelete: () => void }) {
  return (
    <div className="card__actions">
      {it.status === 'pending' && <button type="button" className="act act--ok" onClick={() => onStatus('live')}>✓ PUBLISH</button>}
      {it.status === 'live' && <button type="button" className="act" onClick={() => onStatus('pending')}>↺ UNPUBLISH</button>}
      {it.status !== 'removed' && <button type="button" className="act act--no" onClick={() => onStatus('removed')}>✕ REMOVE</button>}
      {it.status === 'removed' && <button type="button" className="act" onClick={() => onStatus('pending')}>↺ BRING BACK</button>}
      <button type="button" className="act act--no" onClick={onDelete}>🗑 DELETE</button>
    </div>
  );
}

function Card({ it, onZoom, onStatus, onDelete }: { it: AdminItem; onZoom: () => void; onStatus: (s: Status) => void; onDelete: () => void }) {
  const [label, color] = STATUS[it.status];
  return (
    <div className="card" style={{ borderColor: `${color}55` }}>
      <button type="button" className="cr-preview" onClick={onZoom} aria-label="View larger">
        <Preview it={it} />
        <span className="cr-tag" style={{ color, borderColor: color }}>{it.kind.toUpperCase()} · {label}</span>
        <span className="cr-zoom"><Expand /></span>
      </button>
      <div className="card__body">
        <div className="card__from">{it.name}</div>
        <div className="card__text">{it.kind === 'disc' ? it.message : it.text}</div>
        <div className="muted small">{ago(it.createdAt)} · #{it.who}</div>
      </div>
      <Actions it={it} onStatus={onStatus} onDelete={onDelete} />
    </div>
  );
}
