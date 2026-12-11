import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { SERVERS, TEAM_CAP } from '../servers/config';

type Row = { id: number; player1: string; player2: string };
const T = {
  ar: { none: 'لا توجد فرق بعد.', player: 'معرّف اللاعب الأول', partner: 'معرّف اللاعب الثاني', add: 'إضافة', edit: 'تعديل', save: 'حفظ', cancel: 'إلغاء', del: 'حذف', delAsk: 'حذف هذا الفريق؟', refresh: 'تحديث', fail: 'تعذّر تنفيذ العملية', load: 'جارٍ التحميل…', failLoad: 'تعذّر تحميل اللاعبين', full: 'اكتمل عدد اللاعبين لهذا السيرفر.', duplicate: 'هذا اللاعب موجود مسبقًا في أحد السيرفرات.', bad_id: 'استخدم أحرفًا إنجليزية أو أرقامًا أو _ فقط.', players: 'فرق', saved: 'تم تحديث القائمة.' },
  en: { none: 'No teams yet.', player: 'Player 1 username', partner: 'Player 2 username', add: 'Add', edit: 'Edit', save: 'Save', cancel: 'Cancel', del: 'Delete', delAsk: 'Delete this team?', refresh: 'Refresh', fail: 'Action failed', load: 'Loading…', failLoad: 'Could not load players', full: 'This server is full.', duplicate: 'This player is already on a server roster.', bad_id: 'Use English letters, numbers or _ only.', players: 'teams', saved: 'Roster updated.' },
};
function ServerRoster({ serverId, lang }: { serverId: string; lang: 'ar' | 'en' }) {
  const t = T[lang];
  const path = `/servers-tournament/${serverId}`;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [newName, setNewName] = useState('');
  const [newPartner, setNewPartner] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [draftPartner, setDraftPartner] = useState('');
  const load = useCallback(async () => { try { setRows(await api<Row[]>(path, { cache: 'no-store' })); } catch { setErr(t.failLoad); } }, [path, t.failLoad]);
  useEffect(() => { void load(); }, [load]);
  async function act(action: 'add' | 'edit' | 'delete', id?: number, player1?: string, player2?: string) {
    if (busy) return;
    setErr(''); setNotice(''); setBusy(true);
    try {
      await api(path, { method: 'POST', body: JSON.stringify({ action, id, player1, player2 }) });
      if (action === 'add') { setNewName(''); setNewPartner(''); }
      if (action === 'edit' || editing === id) setEditing(null);
      setNotice(t.saved); await load();
    } catch (e) {
      const code = (e as Error & { detail?: string }).detail;
      setErr(code === 'full' ? t.full : code === 'duplicate' ? t.duplicate : code === 'bad_id' ? t.bad_id : t.fail);
    } finally { setBusy(false); }
  }
  const inputClass = 'h-10 min-w-0 flex-1 rounded-xl border bg-transparent px-3 text-[.9rem]';
  const primary = 'rounded-lg px-3 py-2 text-[.85rem] font-bold text-white disabled:opacity-40';
  return <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--glass-b)', background: 'var(--glass)' }}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-extrabold">{SERVERS.find(s => s.id === serverId)?.name[lang] ?? serverId} <span className="font-normal opacity-60">· {rows?.length ?? '–'}/{TEAM_CAP} {t.players}</span></h3>
      <button type="button" disabled={busy} onClick={() => { setErr(''); void load(); }} className="rounded-lg border px-3 py-1.5 text-[.82rem] font-bold" style={{ borderColor: 'var(--glass-b)' }}>{t.refresh}</button>
    </div>
    <form className="mb-4 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void act('add', undefined, newName.trim(), newPartner.trim()); }}>
      <input aria-label={t.player} placeholder={t.player} dir="ltr" value={newName} onChange={e => setNewName(e.target.value)} maxLength={80} required disabled={busy || !rows || rows.length >= TEAM_CAP} className={inputClass} style={{ borderColor: 'var(--glass-b)' }} />
      <input aria-label={t.partner} placeholder={t.partner} dir="ltr" value={newPartner} onChange={e => setNewPartner(e.target.value)} maxLength={80} required disabled={busy || !rows || rows.length >= TEAM_CAP} className={inputClass} style={{ borderColor: 'var(--glass-b)' }} />
      <button type="submit" disabled={busy || !rows || rows.length >= TEAM_CAP || !newName.trim() || !newPartner.trim()} className={primary} style={{ background: '#2b3f9e' }}>{t.add}</button>
    </form>
    {err && <p role="alert" className="mb-2 text-[.85rem]" style={{ color: '#ff6b7a' }}>{err}</p>}
    {notice && <p role="status" className="mb-2 text-[.85rem]" style={{ color: '#27c27a' }}>{notice}</p>}
    <ul className="space-y-1.5">
      {(rows ?? []).map(r => <li key={r.id} className="rounded-xl border px-3 py-2 text-[.88rem]" style={{ borderColor: 'var(--glass-b)' }}>
        {editing === r.id ? <form className="flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); void act('edit', r.id, draft.trim(), draftPartner.trim()); }}><input autoFocus aria-label={t.player} value={draft} onChange={e => setDraft(e.target.value)} maxLength={80} dir="ltr" required className={inputClass} style={{ borderColor: 'var(--glass-b)' }}/><input aria-label={t.partner} placeholder={t.partner} value={draftPartner} onChange={e => setDraftPartner(e.target.value)} maxLength={80} dir="ltr" required className={inputClass} style={{ borderColor: 'var(--glass-b)' }}/><button type="submit" className={primary} style={{ background: '#2b3f9e' }} disabled={busy || !draft.trim() || !draftPartner.trim()}>{t.save}</button><button type="button" disabled={busy} onClick={() => setEditing(null)}>{t.cancel}</button></form> : <div className="flex flex-wrap items-center justify-between gap-2"><b dir="ltr" className="break-all">{r.player1} | {r.player2 || '—'}</b><span className="flex gap-3"><button type="button" disabled={busy} onClick={() => { setEditing(r.id); setDraft(r.player1); setDraftPartner(r.player2); }} className="font-bold">{t.edit}</button><button type="button" disabled={busy} onClick={() => { if (window.confirm(t.delAsk)) void act('delete', r.id); }} className="font-bold" style={{ color: '#ff6b7a' }}>{t.del}</button></span></div>}
      </li>)}
      {rows && !rows.length && <li className="py-4 text-center text-[.85rem] opacity-60">{t.none}</li>}
      {!rows && !err && <li className="py-4 text-center text-[.85rem] opacity-60">{t.load}</li>}
    </ul>
  </div>;
}
/** Existing delegation only: no new role or assignment system. */
export default function ServersEditorPanel({ servers, lang }: { servers: string[]; lang: 'ar' | 'en' }) {
  return <div className="grid gap-4">{servers.map(id => <ServerRoster key={id} serverId={id} lang={lang} />)}</div>;
}
