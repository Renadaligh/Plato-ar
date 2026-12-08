import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';

type Row = { id: number; player1: string; player2: string; status: 'pending' | 'approved' | 'rejected'; created_at: string };
const TEAM_CAP = 10; // must match functions/api/servers-tournament/index.ts

const SERVER_NAME: Record<string, { ar: string; en: string }> = {
  ar: { ar: 'العربي', en: 'Arabic' }, en: { ar: 'الإنجليزي', en: 'English' }, in: { ar: 'الهندي', en: 'Indian' },
  fr: { ar: 'الفرنسي', en: 'French' }, es: { ar: 'الإسباني', en: 'Spanish' }, tr: { ar: 'التركي', en: 'Turkish' },
  my: { ar: 'الماليزي', en: 'Malay' }, ir: { ar: 'الإيراني', en: 'Iranian' },
  br: { ar: 'البرازيلي', en: 'Brazil' }, th: { ar: 'التايلندي', en: 'Thai' },
};
const T = {
  ar: { none: 'لا توجد تسجيلات لهذا السيرفر بعد.', player: 'معرّف بلاتو', pending: 'معلّق', approved: 'مقبول', rejected: 'مرفوض', approve: 'قبول', del: 'حذف', addAll: 'إضافة الكل', removeAll: 'إزالة الكل', addAllAsk: 'قبول كل الطلبات المعلّقة لهذا السيرفر؟', removeAllAsk: 'إرجاع كل المقبولين «معلّقين»؟ تسجيلاتهم تبقى ويمكن قبولهم مرة أخرى.', delAsk: 'حذف هذا التسجيل نهائياً؟', refresh: 'تحديث', fail: 'تعذّر تنفيذ العملية' },
  en: { none: 'No sign-ups for this server yet.', player: 'Plato ID', pending: 'Pending', approved: 'Approved', rejected: 'Rejected', approve: 'Approve', del: 'Delete', addAll: 'Add all', removeAll: 'Remove all', addAllAsk: 'Approve every pending sign-up for this server?', removeAllAsk: 'Take every approved player back to pending? Their sign-up stays and can be approved again.', delAsk: 'Delete this sign-up for good?', refresh: 'Refresh', fail: 'Action failed' },
} as const;

function ServerQueue({ serverId, lang }: { serverId: string; lang: 'ar' | 'en' }) {
  const ar = lang !== 'en';
  const t = T[ar ? 'ar' : 'en'];
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState<number | 'all' | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => { api<Row[]>(`/servers-tournament/${serverId}`).then(setRows).catch(() => setRows([])); }, [serverId]);
  useEffect(load, [load]);
  const act = (body: Record<string, unknown>, id: number | 'all') => {
    setBusy(id); setErr('');
    api(`/servers-tournament/${serverId}`, { method: 'POST', body: JSON.stringify(body) }).then(load).catch(() => setErr(t.fail)).finally(() => setBusy(null));
  };
  const pending = rows?.filter((r) => r.status === 'pending').length ?? 0;
  const approved = rows?.filter((r) => r.status === 'approved').length ?? 0;
  const statusLabel = (s: Row['status']) => (s === 'pending' ? t.pending : s === 'approved' ? t.approved : t.rejected);
  const statusColor = (s: Row['status']) => (s === 'pending' ? '#ffc93c' : s === 'approved' ? '#27c27a' : '#ff4d5e');
  return (
    <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--glass-b)', background: 'var(--glass)' }}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-extrabold">{SERVER_NAME[serverId]?.[ar ? 'ar' : 'en'] ?? serverId} <span className="font-normal opacity-60">· {approved}/{TEAM_CAP} {ar ? 'فرق' : 'teams'}</span></h3>
        <div className="flex gap-2">
          <button type="button" disabled={!pending || busy !== null} onClick={() => { if (window.confirm(t.addAllAsk)) act({ action: 'addAll' }, 'all'); }} className="rounded-lg px-3 py-1.5 text-[.82rem] font-bold text-white" style={{ background: '#2b3f9e' }}>{t.addAll}</button>
          <button type="button" disabled={!approved || busy !== null} onClick={() => { if (window.confirm(t.removeAllAsk)) act({ action: 'removeAll' }, 'all'); }} className="rounded-lg border px-3 py-1.5 text-[.82rem] font-bold" style={{ borderColor: 'var(--glass-b)' }}>{t.removeAll}</button>
        </div>
      </div>
      {err && <p className="mb-2 text-[.85rem]" style={{ color: '#ff6b7a' }}>{err}</p>}
      <ul className="space-y-1.5">
        {(rows ?? []).map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[.88rem]" style={{ borderColor: 'var(--glass-b)' }}>
            <span className="flex items-center gap-2"><span dir="ltr" className="font-bold">{r.player1} & {r.player2}</span><span className="rounded-full px-2 py-0.5 text-[.76rem] font-bold" style={{ color: statusColor(r.status), background: `${statusColor(r.status)}1f` }}>{statusLabel(r.status)}</span></span>
            <span className="flex gap-2">
              {r.status !== 'approved' && <button type="button" disabled={busy !== null} onClick={() => act({ action: 'approve', id: r.id }, r.id)} className="rounded-lg px-2.5 py-1 text-[.8rem] font-bold text-white" style={{ background: '#27c27a' }}>{t.approve}</button>}
              <button type="button" disabled={busy !== null} onClick={() => { if (window.confirm(t.delAsk)) act({ action: 'delete', id: r.id }, r.id); }} className="rounded-lg px-2.5 py-1 text-[.8rem] font-bold" style={{ color: '#ff6b7a' }}>{t.del}</button>
            </span>
          </li>
        ))}
        {rows && !rows.length && <li className="px-3 py-4 text-center text-[.85rem] opacity-60">{t.none}</li>}
      </ul>
    </div>
  );
}

/** "بطولة السيرفرات" / "Servers Tournament" section of the bracket tool's own dashboard: shown only to a member the
 *  owner delegated (servers_editors), one queue per server they were given, with the same four controls as a
 *  bracket's own registrants list (approve, delete, add all, remove all). */
export default function ServersEditorPanel({ servers, lang }: { servers: string[]; lang: 'ar' | 'en' }) {
  if (!servers.length) return null;
  return (
    <div className="grid gap-4">
      {servers.map((id) => <ServerQueue key={id} serverId={id} lang={lang} />)}
    </div>
  );
}
