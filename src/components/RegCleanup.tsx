import { useState } from 'react';
import { api } from '../services/api';
import Fold from './Fold';

/**
 * Spam clean-up: pick a moment, see how many registrations came after it (and when the busiest minutes were), then remove them all at once.
 * The page reloads afterwards so the bracket you see is the cleaned one (nothing old can be saved back over it).
 */
type Dry = { count: number; total: number; busiest: { slot: string; n: number }[] };
const pad = (n: number) => String(n).padStart(2, '0');
const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const T = {
  ar: { title: 'تنظيف تسجيلات وهمية', hint: 'حدّد وقتاً: يُحذف كل من سجّل بعده (من الموقع ومن رابط التسجيل) ويُشطب من الشجرة. اللاعبون المضافون يدوياً لا يُمسّون.', from: 'احذف كل من سجّل بعد', count: 'احسب', busy: 'أكثر الأوقات ازدحاماً (بتوقيتك)', pre: 'اسمه يبدأ بـ (اختياري، يحذف هذا النمط فقط)', n: 'تسجيل', del: 'حذف', sure: 'تأكيد الحذف النهائي', cancel: 'إلغاء', of: 'من', none: 'لا أحد سجّل بعد هذا الوقت.', fail: 'تعذّر التنفيذ، حاول مرة ثانية.', going: 'جارٍ الحذف…' },
  en: { title: 'Spam clean-up', hint: 'Pick a moment: everybody who registered after it (site form and registration link) is deleted and taken out of the bracket. Players added by hand are never touched.', from: 'Delete everybody registered after', count: 'Count', busy: 'Busiest times (your time)', pre: 'Name starts with (optional: only that pattern is deleted)', n: 'sign-ups', del: 'Delete', sure: 'Confirm: delete for good', cancel: 'Cancel', of: 'of', none: 'Nobody registered after this time.', fail: 'Could not do it, try again.', going: 'Deleting…' },
} as const;

export default function RegCleanup({ id, lang, admin }: { id: string; lang: 'ar' | 'en'; /** the dashboard: its own key and the registration's tournament id */ admin?: { key: string; tid: string } }) {
  const t = T[lang];
  const [pre, setPre] = useState('');
  const [at, setAt] = useState(() => local(new Date(Date.now() - 60 * 60 * 1000)));
  const [dry, setDry] = useState<Dry | null>(null);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState('');
  const since = () => { const v = new Date(at).getTime(); return Number.isFinite(v) ? v : 0; };
  const slotLocal = (s: string) => { const d = new Date(`${s.replace(' ', 'T')}Z`); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const call = (extra: object) => admin
    ? api<Dry>('/registrations/cleanup', { key: admin.key, method: 'POST', body: JSON.stringify({ tournamentId: admin.tid, since: since(), prefix: pre, ...extra }) })
    : api<Dry>(`/brackets/${id}/cleanup`, { method: 'POST', body: JSON.stringify({ since: since(), prefix: pre, ...extra }) });
  const count = () => {
    setErr(''); setAsk(false); setBusy(true);
    call({ dry: true }).then(setDry).catch(() => setErr(t.fail)).finally(() => setBusy(false));
  };
  const go = () => {
    setBusy(true); setErr('');
    call({}).then(() => window.location.reload()).catch(() => { setErr(t.fail); setBusy(false); });
  };
  return (
    <Fold title={t.title}>
      <div className="grid gap-3 text-[.92rem]" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <p style={{ color: 'var(--muted)' }}>{t.hint}</p>
        <label className="grid gap-1.5 font-semibold">{t.from}
          <input type="datetime-local" value={at} onChange={(e) => { setAt(e.target.value); setDry(null); setAsk(false); }} className="rounded-xl border px-3 py-2" style={{ borderColor: 'var(--line)', background: 'var(--card)', color: 'var(--text)' }} />
        </label>
        <label className="grid gap-1.5 font-semibold">{t.pre}
          <input type="text" dir="ltr" value={pre} placeholder="SlowFlood_" onChange={(e) => { setPre(e.target.value); setDry(null); setAsk(false); }} className="rounded-xl border px-3 py-2" style={{ borderColor: 'var(--line)', background: 'var(--card)', color: 'var(--text)' }} />
        </label>
        <button type="button" onClick={count} disabled={busy} className="justify-self-start rounded-full border px-4 py-2 font-bold" style={{ borderColor: 'var(--line)' }}>{t.count}</button>
        {dry && (
          <div className="grid gap-2 rounded-xl border p-3" style={{ borderColor: 'var(--line)' }}>
            {dry.count === 0 ? <b>{t.none}</b> : <>
              <b>{dry.count} {t.of} {dry.total} {t.n}</b>
              {dry.busiest.length > 0 && <div style={{ color: 'var(--muted)' }}>{t.busy}: {dry.busiest.map((b) => `${slotLocal(b.slot)} → ${b.n}`).join(' · ')}</div>}
              {!ask
                ? <button type="button" onClick={() => setAsk(true)} disabled={busy} className="justify-self-start rounded-full border px-4 py-2 font-bold" style={{ borderColor: 'rgba(255,120,120,.6)', background: 'rgba(255,90,90,.14)' }}>{t.del} ({dry.count})</button>
                : <div className="flex gap-2"><button type="button" onClick={go} disabled={busy} className="rounded-full px-4 py-2 font-extrabold" style={{ background: '#e5484d', color: '#fff' }}>{busy ? t.going : t.sure}</button><button type="button" onClick={() => setAsk(false)} disabled={busy} className="rounded-full border px-4 py-2 font-bold" style={{ borderColor: 'var(--line)' }}>{t.cancel}</button></div>}
            </>}
          </div>
        )}
        {err && <p role="alert" style={{ color: '#ff8a8a' }}>{err}</p>}
      </div>
    </Fold>
  );
}
