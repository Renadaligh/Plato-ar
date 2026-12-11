import { useCallback, useEffect, useState } from 'react';
import { getSponsors, adminSaveSponsor, adminDeleteSponsor, adminSetSponsorUnit, type SponsorsData, adminBoard, adminClear, adminDelete, adminList, adminLogin, adminResetLimits, adminSetStatus, adminTeamCode, hasAccess, signOutAll, teamLogin, ApiError, type AdminItem, type AdminList, type Status } from '../api';
import { BASE } from '../config';
import { BoardGrid, Expand, Lock, PixelArt } from '../ui';
import './control-room-artwork.css';

const STATUS: Record<Status, [string, string]> = { pending: ['WAITING', '#ffcc33'], live: ['LIVE', '#7cff3a'], removed: ['REMOVED', '#9a8a84'] };
const ago = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 6e4));
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
};

/** The team's room. One plain login screen for everyone — see the comment on `Login` below for why
 *  there's no visible admin/team split here, unlike the site dashboard (/admin) this still shares its
 *  admin accounts with. */
export default function ControlRoom() {
  const [authed, setAuthed] = useState(() => hasAccess());
  return authed ? <Dashboard onLogout={() => { signOutAll(); setAuthed(false); }} /> : <Login onOk={() => setAuthed(true)} />;
}

/**
 * A single field, no mode toggle: event staff see one plain "Access code" box and have no reason to
 * suspect there's an admin tier at all. An admin's own sign-in still needs a username and a password
 * (the same account as the site dashboard), so the one field doubles as both — typing `username:password`
 * (with a colon) signs in as that admin; anything else is tried as a team code. Only someone who already
 * knows this convention (i.e. the owner/admins themselves, who set it up) can use it; it's never hinted
 * at on the page.
 */
function Login({ onOk }: { onOk: () => void }) {
  const [value, setValue] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    const sep = v.indexOf(':');
    setBusy(true); setErr('');
    if (sep > 0) {
      const r = await adminLogin(v.slice(0, sep).toLowerCase(), v.slice(sep + 1));
      setBusy(false);
      if (r === 'ok') onOk();
      else setErr(r === 'locked' ? 'This account is locked. Ask the owner.' : r === 'must_change' ? 'Sign in at the site dashboard (/admin) first and set a new password.' : r === 'error' ? 'Could not reach the server.' : 'Wrong code');
      return;
    }
    const r = await teamLogin(v);
    setBusy(false);
    if (r === 'ok') onOk(); else setErr(r === 'too-many' ? 'Too many wrong codes today. Try again tomorrow or ask the owner.' : r === 'error' ? 'Could not reach the server.' : 'Wrong code');
  };
  return (
    <main className="page page--padded">
      <form className="login" onSubmit={submit}>
        <div className="vt text-red"><span className="blink">●</span> CONTROL ROOM</div>
        <h1 className="h2">Team only</h1>
        <label className="field">Access code<input type="password" value={value} onChange={(e) => { setValue(e.target.value); setErr(''); }} autoComplete="off" autoCapitalize="off" /></label>
        {err && <div className="form-error">{err}</div>}
        <button type="submit" className="btn btn--red btn--block" disabled={busy || !value.trim()}>{busy ? 'Checking…' : 'Enter'}</button>
      </form>
    </main>
  );
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [data, setData] = useState<AdminList | null>(null);
  const [tab, setTab] = useState<'queue' | 'screen' | 'tools' | 'sponsors'>('queue');
  const [filter, setFilter] = useState<Status>('pending');
  const [zoomId, setZoomId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [newCode, setNewCode] = useState('');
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
  const clear = (only: 'removed' | 'everything', label: string) => { if (!window.confirm(`${label}? This cannot be undone.`)) return; void run(() => adminClear(only), 'Done'); };

  return (
    <main className="page page--padded">
      <div className="container">
        <div className="cr-head">
          <div>
            <div className="vt text-red"><span className="blink">●</span> CONTROL ROOM · {BASE}/control-room</div>
            <h1 className="h2">Behind the broadcast</h1>
          </div>
          {/* No "Admin"/"Team" label here on purpose — one login, one set of permissions for anyone
             *  who's signed in (see the Team access panel in Tools, and functions/api/fear). */}
          <div className="cr-head__right"><Lock /> Signed in <a href={BASE} className="vt text-green">VIEW SITE</a><button type="button" className="link-btn" onClick={onLogout}>Sign out</button></div>
        </div>

        <div className="stats">
          <Stat label="Waiting for review" value={count('pending')} red />
          <Stat label="Discs on the rack" value={items.filter((i) => i.status === 'live').length} />
          <Stat label="Removed" value={count('removed')} dim />
        </div>

        <div className="chips" role="tablist">
          {([['queue', 'Discs'], ['screen', 'Shared screen'], ['sponsors', 'Sponsors'], ['tools', 'Testing & cleanup']] as const).map(([id, l]) => (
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

        {tab === 'sponsors' && <SponsorEditor onLogout={onLogout} />}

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
            {/* Shown only until a code exists at all — once it's set the first time, this panel is
             *  gone for good (for everyone, admin included) so nobody can rotate or switch it off by
             *  mistake afterward. Not gated to a role: whoever sets it first, the resulting code works
             *  identically for anyone who signs in with it — see functions/api/fear/[[route]].ts. */}
            {!data?.teamOn && <div className="panel">
              <div className="panel__label">Team access</div>
              <p className="small">Set the one code everyone on the team signs in with. Once saved, this panel disappears — there is no changing or switching it off afterward, by design.</p>
              <label className="field">Team code (6 to 40 characters)<input type="text" value={newCode} onChange={(e) => setNewCode(e.target.value)} autoComplete="off" autoCapitalize="off" /></label>
              <button type="button" className="btn btn--green btn--block vt" disabled={newCode.trim().length < 6} onClick={() => { void run(() => adminTeamCode(newCode.trim()), 'Team code saved. Share it with the team.'); setNewCode(''); }}>SAVE TEAM CODE</button>
              <button type="button" className="btn btn--ghost btn--block vt" onClick={() => setNewCode(Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('') + '-fear')}>MAKE ME A RANDOM CODE</button>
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
              <button type="button" className="btn btn--ghost btn--block vt" onClick={() => clear('removed', 'Delete everything marked REMOVED')}>DELETE ALL REMOVED</button>
              <button type="button" className="btn btn--red btn--block vt" onClick={() => clear('everything', 'Delete ALL discs (and their photos)')}>DELETE ALL DISCS</button>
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
            <Preview it={zoom} big />
            <div className="card__body"><div className="card__from">{zoom.name}</div><div className="card__text cr-submission-message" dir="auto">{zoom.message}</div><div className="muted small">{ago(zoom.createdAt)} · from #{zoom.who}</div></div>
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

/** Review the original artwork without the decorative disc, crop or centre hole. */
function Preview({ it, big = false }: { it: AdminItem; big?: boolean }) {
  const hasArt = Boolean(it.photo) || it.pixels.some(Boolean);
  if (!hasArt) return big ? null : <div className="cr-artwork-empty">TEXT MESSAGE</div>;
  return (
    <div className={`cr-artwork ${big ? 'cr-artwork--large' : ''}`}>
      {it.photo
        ? <img className="cr-artwork__photo" src={it.photo} alt={`Artwork from ${it.name}`} loading={big ? 'eager' : 'lazy'} />
        : <PixelArt pixels={it.pixels} className="cr-artwork__pixels" />}
    </div>
  );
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
      <button type="button" className="cr-preview cr-preview--flat" onClick={onZoom} aria-label={`View submission from ${it.name}`}>
        <span className="cr-submission-head">
          <span className="cr-submission-status" style={{ color }}>{label}</span>
          <span className="cr-submission-expand"><Expand /></span>
        </span>
        <Preview it={it} />
      </button>
      <div className="card__body">
        <div className="card__from">{it.name}</div>
        <div className="card__text cr-submission-message" dir="auto">{it.message}</div>
        <div className="muted small">{ago(it.createdAt)} · #{it.who}</div>
      </div>
      <Actions it={it} onStatus={onStatus} onDelete={onDelete} />
    </div>
  );
}

interface SponsorRow { id?: string; name: string; amount: string; dirty?: boolean; key: string }
function SponsorEditor({ onLogout }: { onLogout: () => void }) {
  const [data, setData] = useState<SponsorsData | null>(null);
  const [rows, setRows] = useState<SponsorRow[]>([]);
  const [unit, setUnit] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const apply = (d: SponsorsData) => { setData(d); setUnit(d.unit); setRows(d.list.map(s => ({ ...s, key: s.id, amount: String(s.amount) }))); };
  const load = useCallback(() => { getSponsors().then(apply).catch(() => setMsg('Could not load sponsors.')); }, []);
  useEffect(load, [load]);
  const edit = (key: string, field: 'name' | 'amount', value: string) => setRows(r => r.map(x => x.key === key ? { ...x, [field]: value, dirty: true } : x));
  const run = async (fn: () => Promise<SponsorsData>, done: string) => {
    setBusy(true); setMsg('');
    try { apply(await fn()); setMsg(done); } catch (e) { if (e instanceof ApiError && [401, 403].includes(e.status)) onLogout(); else setMsg('Could not save changes. Check the name and amount.'); } finally { setBusy(false); }
  };
  if (!data) return <div className="panel">{msg || 'Loading…'} <button className="btn btn--ghost" onClick={load}>Retry</button></div>;
  return <div className="sp-edit">
    <div className="panel">
      <div className="panel__label">Currency name</div>
      <div className="sp-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }}>
        <input disabled={busy} value={unit} maxLength={12} onChange={e => setUnit(e.target.value)} aria-label="Currency name" placeholder="Coins" />
        <button className="btn btn--ghost-green" disabled={busy || rows.some(r => r.dirty)} onClick={() => void run(() => adminSetSponsorUnit(unit), 'Currency saved')}>SAVE</button>
      </div>
      <p className="small muted">Shown above and alongside the sponsor amounts.</p>
    </div>
    <div className="panel">
      <div className="panel__label panel__label--split"><span>Name</span><span>{data.unit}</span></div>
      {rows.map(r => <div key={r.key} className="sp-row">
        <input disabled={busy || rows.some(x => x.key !== r.key && x.dirty)} value={r.name} maxLength={30} placeholder="Sponsor name" aria-label="Sponsor name" onChange={e => edit(r.key, 'name', e.target.value)} />
        <input disabled={busy || rows.some(x => x.key !== r.key && x.dirty)} value={r.amount} inputMode="numeric" placeholder="0" aria-label="Amount" onChange={e => edit(r.key, 'amount', e.target.value.replace(/[^0-9]/g, ''))} />
        <button className="btn btn--ghost-green" disabled={busy || !r.dirty || !r.name.trim() || !r.amount || Number(r.amount) > 1e12 || rows.some(x => x.key !== r.key && x.dirty)} onClick={() => void run(() => adminSaveSponsor(r), 'Saved')}>SAVE</button>
        <button className="btn btn--ghost-red" disabled={busy || rows.some(x => x.key !== r.key && x.dirty)} aria-label={`Remove ${r.name || 'row'}`} onClick={() => { if (!r.id) setRows(xs => xs.filter(x => x.key !== r.key)); else if (window.confirm(`Remove ${r.name} from the sponsors?`)) void run(() => adminDeleteSponsor(r.id!), 'Removed'); }}>✕</button>
      </div>)}
      <button className="btn btn--ghost btn--block vt" disabled={busy || rows.some(r => r.dirty)} onClick={() => setRows(r => [...r, { key: crypto.randomUUID(), name: '', amount: '', dirty: true }])}>+ ADD SPONSOR</button>
      <div className="sp-total">Total loot: {data.total.toLocaleString('en-US')} {data.unit}</div>
      <div role="status" className="small muted">{msg}</div>
    </div>
    <p className="small muted">The site always shows them from highest to lowest. Edit one sponsor at a time.</p>
  </div>;
}
