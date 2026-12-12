import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { SERVERS, TEAM_CAP } from '../servers/config';
import { ArrowIcon, TrophyIcon } from './icons';

type Count = { count: number } | { error: true };
const copy = {
  en: { season: 'SEASON 2 · SERVERS TOURNAMENT', assigned: 'YOUR ASSIGNED SERVER', teams: 'Registered Teams', manage: 'Manage Teams', hint: 'Add, edit and remove teams for your assigned server.', unavailable: 'Count unavailable', retry: 'Retry' },
  ar: { season: 'الموسم 2 · بطولة السيرفرات', assigned: 'السيرفر المعيّن لك', teams: 'الفرق المسجلة', manage: 'إدارة الفرق', hint: 'أضف وعدّل واحذف فرق السيرفر المعيّن لك.', unavailable: 'تعذّر تحميل العدد', retry: 'إعادة المحاولة' },
};

/** Dashboard shortcut only; the existing server endpoint still enforces delegation. */
export default function AssignedServersCard({ servers, lang }: { servers: string[]; lang: 'ar' | 'en' }) {
  const t = copy[lang];
  const [counts, setCounts] = useState<Record<string, Count>>({});
  const [retry, setRetry] = useState(0);
  const ids = [...new Set(servers)].filter(id => SERVERS.some(s => s.id === id));
  const key = ids.join(',');
  useEffect(() => {
    if (!key) return;
    let active = true;
    let controller: AbortController | undefined;
    const load = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      const entries = await Promise.all(key.split(',').map(async id => {
        try {
          const rows = await api<{ id: number }[]>(`/servers-tournament/${encodeURIComponent(id)}`, { cache: 'no-store', signal: request.signal });
          if (!Array.isArray(rows)) throw new Error('Invalid roster');
          return [id, { count: rows.length }] as const;
        } catch { return [id, { error: true }] as const; }
      }));
      if (active && !request.signal.aborted) setCounts(Object.fromEntries(entries));
    };
    setCounts({});
    void load();
    const refresh = () => { if (!document.hidden) void load(); };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => { active = false; controller?.abort(); clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [key, retry]);
  if (!ids.length) return null;
  return <section aria-label={t.season} className="mb-6 grid gap-3 sm:grid-cols-2" style={{ gridTemplateColumns: ids.length === 1 ? 'minmax(0,1fr)' : undefined }}>
    {ids.map(id => {
      const server = SERVERS.find(s => s.id === id)!;
      const value = counts[id];
      const count = value && 'count' in value ? value.count : null;
      const failed = value && 'error' in value;
      const percent = count === null ? 0 : Math.min(100, Math.max(0, count / TEAM_CAP * 100));
      return <article key={id} className="min-w-0 overflow-hidden rounded-2xl border p-4 sm:p-6" style={{ background: `radial-gradient(ellipse at 100% 0%, ${server.badge.bg}24, transparent 68%), linear-gradient(135deg,#1b2540,#10162a)`, borderColor: '#bca27a', color: '#f6f4ee', boxShadow: '0 12px 32px #0002' }}>
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide" style={{ color: '#dfc59c' }}><TrophyIcon className="h-5 w-5 shrink-0" />{t.season}</div>
        <div className="my-4 h-px" style={{ background: '#ffffff20' }} />
        <div className="text-xs font-semibold tracking-wide" style={{ color: '#bfc8dc' }}>{t.assigned}</div>
        <div className="mt-1 flex items-center gap-3"><span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border" style={{ background: server.badge.bg, borderColor: server.badge.border }} /><h2 className="text-2xl font-extrabold sm:text-3xl" style={{ color: '#fff' }}>{lang === 'en' ? server.name.en.toUpperCase() : server.name.ar}</h2></div>
        <div className="mt-5 flex items-center justify-between gap-3 text-sm"><span style={{ color: '#c5cde0' }}>{t.teams}</span><strong className="text-lg tabular-nums" dir="ltr">{count ?? '–'}/{TEAM_CAP}</strong></div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: '#ffffff20' }} role={count === null ? undefined : 'progressbar'} aria-label={count === null ? undefined : t.teams} aria-valuemin={count === null ? undefined : 0} aria-valuemax={count === null ? undefined : TEAM_CAP} aria-valuenow={count === null ? undefined : Math.min(count, TEAM_CAP)}><div className="h-full rounded-full" style={{ width: `${percent}%`, background: '#d5b783' }} /></div>
        {failed && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: '#dfc59c' }}><span>{t.unavailable}</span><button type="button" className="underline" onClick={() => setRetry(n => n + 1)}>{t.retry}</button></div>}
        <p className="my-4 text-sm" style={{ color: '#c5cde0' }}>{t.hint}</p>
        <a href="/bracket/servers" className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{ background: '#d5b783', color: '#151b2b', outlineColor: '#fff' }}>{t.manage}<ArrowIcon className="h-4 w-4" style={{ transform: lang === 'ar' ? 'rotate(180deg)' : undefined }} /></a>
      </article>;
    })}
  </section>;
}
