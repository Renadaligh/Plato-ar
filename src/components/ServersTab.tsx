import { useCallback, useEffect, useState } from 'react';
import ServersSponsorsPanel from './ServersSponsorsPanel';
import { api } from '../services/api';
import { SERVERS as SERVER_CONFIG } from '../servers/config';
import { useI18n } from '../i18n/I18nProvider';

type Row = { id: number; server_id: string; player1: string; player2: string };
type Editor = { serverId: string; userId: string; label: string };
const SERVERS = SERVER_CONFIG.map(s => ({ id: s.id, ...s.name }));
const serverLabel = (id: string, ar: boolean) => SERVERS.find((s) => s.id === id)?.[ar ? 'ar' : 'en'] ?? id;

const T = {
  ar: {
    intro: 'قوائم الفرق لكل سيرفر وتعيين الأعضاء المسؤولين عن إدارتها.', refresh: 'تحديث', none: 'لا توجد فرق بعد.',
    server: 'السيرفر', player: 'الفريق', status: 'الحالة', when: 'التاريخ', actions: 'إجراء',
    pending: 'معلّق', approved: 'مقبول', rejected: 'مرفوض', approve: 'قبول', reject: 'رفض',
    editors: 'مسؤولو السيرفرات', editorsNote: 'عضو من أداة البراكت يقدر يدير فرق السيرفر المعيّن له (إضافة، تعديل، حذف) من حسابه — بدون ما يحتاج دخول الداشبورد.',
    addEditor: 'إضافة مسؤول', handlePh: '@اليوزرنيم', add: 'إضافة', remove: 'إزالة', noEditors: 'لا يوجد مسؤولون معيّنون بعد.',
    failLoad: 'تعذّر تحميل اللاعبين', failEditors: 'تعذّر تحميل المسؤولين', failAdd: 'تعذّر الإضافة (تأكد من اليوزرنيم)', failAction: 'تعذّر تنفيذ العملية',
  },
  en: {
    intro: 'Team rosters and existing manager assignments.', refresh: 'Refresh', none: 'No teams yet.',
    server: 'Server', player: 'Team', status: 'Status', when: 'Date', actions: 'Action',
    pending: 'Pending', approved: 'Approved', rejected: 'Rejected', approve: 'Approve', reject: 'Reject',
    editors: 'Server managers', editorsNote: 'A bracket-tool member can add, edit and delete teams on their assigned server from their own account — no dashboard login needed.',
    addEditor: 'Add a manager', handlePh: '@username', add: 'Add', remove: 'Remove', noEditors: 'No managers assigned yet.',
    failLoad: 'Could not load the players', failEditors: 'Could not load the managers', failAdd: 'Could not add (check the username)', failAction: 'Action failed',
  },
} as const;

/** The "بطولة السيرفرات" / "Servers Tournament" admin tab: every server's roster (read-only), and — owner only —
 *  who among the bracket tool's members is delegated to manage one server's roster themselves. */
export default function ServersTab({ k, isOwner, onAuthFail }: { k: string; isOwner: boolean; onAuthFail: () => void }) {
  const { lang } = useI18n();
  const ar = lang !== 'en';
  const t = T[ar ? 'ar' : 'en'];
  const [rows, setRows] = useState<Row[]>([]);
  const [editors, setEditors] = useState<Editor[]>([]);
  const [err, setErr] = useState('');
  const [newServer, setNewServer] = useState(SERVERS[0].id);
  const [newHandle, setNewHandle] = useState('');
  const [addBusy, setAddBusy] = useState(false);

  const load = useCallback(() => {
    api<Row[]>('/admin/servers-tournament', { key: k }).then(setRows).catch((e: Error) => { if (e.message === '401') onAuthFail(); else setErr(t.failLoad); });
    if (isOwner) api<Editor[]>('/admin/servers-tournament/editors', { key: k }).then(setEditors).catch(() => setErr((p) => p || t.failEditors));
  }, [k, isOwner, onAuthFail, t.failLoad, t.failEditors]);
  useEffect(load, [load]);

  const addEditor = () => {
    const handle = newHandle.trim().replace(/^@/, '');
    if (!handle) return;
    setAddBusy(true);
    api<{ editor: Editor }>('/admin/servers-tournament/editors', { key: k, method: 'POST', body: JSON.stringify({ serverId: newServer, handle }) })
      .then(() => { setNewHandle(''); load(); }).catch(() => setErr(t.failAdd)).finally(() => setAddBusy(false));
  };
  const removeEditor = (ed: Editor) => {
    api('/admin/servers-tournament/editors', { key: k, method: 'DELETE', body: JSON.stringify({ serverId: ed.serverId, userId: ed.userId }) })
      .then(load).catch(() => setErr(t.failAction));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[.95rem] opacity-70">{t.intro}</p>
        <button type="button" onClick={load} className="h-10 rounded-xl border border-white/20 px-4 font-bold">{t.refresh}</button>
      </div>
      {err && <p className="rounded-xl border border-[#ff4d5e]/40 bg-[#ff4d5e]/10 p-3 text-[.9rem]">{err}</p>}

      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[18rem] text-start text-[.88rem]">
          <thead className="bg-white/[.06] text-[.8rem] opacity-80">
            <tr>{[t.server, t.player].map((h) => <th key={h} className="px-3 py-2 text-start font-bold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-white/10 align-top">
                <td className="px-3 py-2 font-bold">{serverLabel(r.server_id, ar)}</td>
                <td className="px-3 py-2" dir="ltr">{r.player1} | {r.player2 || '—'}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={2} className="px-3 py-8 text-center opacity-60">{t.none}</td></tr>}
          </tbody>
        </table>
      </div>

      {isOwner && <ServersSponsorsPanel k={k} ar={ar} onAuthFail={onAuthFail} />}

      {isOwner && (
        <div className="rounded-2xl border border-white/10 p-4">
          <h3 className="mb-1 font-extrabold">{t.editors}</h3>
          <p className="mb-3 text-[.85rem] opacity-70">{t.editorsNote}</p>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <select value={newServer} onChange={(e) => setNewServer(e.target.value)} className="h-10 rounded-xl border border-white/15 bg-white/[.06] px-3 text-[.9rem]">
              {SERVERS.map((s) => <option key={s.id} value={s.id}>{ar ? s.ar : s.en}</option>)}
            </select>
            <input value={newHandle} onChange={(e) => setNewHandle(e.target.value)} placeholder={t.handlePh} dir="ltr" className="h-10 w-40 rounded-xl border border-white/15 bg-white/[.06] px-3 text-[.9rem]" />
            <button type="button" disabled={addBusy || !newHandle.trim()} onClick={addEditor} className="h-10 rounded-xl px-4 font-bold text-white" style={{ background: '#2b3f9e' }}>{t.add}</button>
          </div>
          <ul className="space-y-1.5">
            {editors.map((ed) => (
              <li key={`${ed.serverId}:${ed.userId}`} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 px-3 py-2 text-[.88rem]">
                <span><b>{serverLabel(ed.serverId, ar)}</b> · <span dir="ltr">{ed.label}</span></span>
                <button type="button" onClick={() => removeEditor(ed)} className="text-[.82rem] font-bold" style={{ color: '#ff6b7a' }}>{t.remove}</button>
              </li>
            ))}
            {!editors.length && <li className="px-3 py-3 text-center text-[.85rem] opacity-60">{t.noEditors}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
