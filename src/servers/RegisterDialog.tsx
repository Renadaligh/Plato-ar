import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import Captcha from '../components/Captcha';
import { ChipInput } from '../components/ChipInput';
import { SERVERS, TEAM_CAP } from './config';

type State = 'idle' | 'sending' | 'done' | 'error' | 'dup' | 'dupOther' | 'badId' | 'required' | 'sameId' | 'full' | 'slow' | 'captcha';

const T = {
  ar: {
    title: 'التسجيل في بطولة السيرفرات', server: 'السيرفر', team: 'أعضاء الفريق (معرّفا بلاتو)', teamPh: 'اكتب اسم واضغط مسافة…', send: 'إرسال',
    req: 'لازم اسمين بالضبط (أنت وزميلك)', bad: 'معرّف بلاتو غير صحيح (أحرف إنجليزية وأرقام و _ فقط)', sameId: 'الاسمين لازم يكونوا مختلفين',
    dup: 'أحد الاسمين مسجّل مسبقاً.', dupOther: 'أحد الاسمين مسجّل في سيرفر آخر — سيرفر واحد فقط لكل فريق.', full: `اكتمل عدد الفرق لهذا السيرفر (${TEAM_CAP} فرق).`,
    err: 'تعذّر الإرسال، حاول مرة أخرى.', slow: 'محاولات كثيرة بسرعة، انتظر دقائق وحاول مرة أخرى.',
    cf: 'أكمل التحقق (أنا لست روبوت) ثم أرسل.', doneT: 'تم إرسال طلبك', doneP: 'طلب فريقكم بانتظار موافقة إدارة البطولة. بعد القبول بتلقون اسميكم ضمن قائمة المشاركين.', close: 'إغلاق',
  },
  en: {
    title: 'Register for the Servers Tournament', server: 'Server', team: 'Team members (Plato IDs)', teamPh: 'Type a name, press space…', send: 'Submit',
    req: 'Exactly two names needed (you and your teammate)', bad: 'That Plato ID is not valid (English letters, digits and _ only)', sameId: 'The two names must be different',
    dup: 'One of these IDs is already registered.', dupOther: 'One of these IDs is already registered for another server — only one server per team.', full: `This server's teams are full (${TEAM_CAP} teams).`,
    err: 'Could not submit, please try again.', slow: 'Too many attempts too fast. Wait a few minutes and try again.',
    cf: 'Please complete the check (I am not a robot) and submit again.', doneT: 'Request sent', doneP: 'Your team’s sign-up is waiting for the tournament admin’s approval. Once approved you’ll both show up on the participants list.', close: 'Close',
  },
} as const;

/** The public registration dialog: pick a server, enter both teammates' Plato IDs as chips (type a name, press
 *  space — the site's existing convention, see ChipInput), submit to POST /api/servers-tournament. Mirrors the
 *  site's main RegisterDialog pattern (captcha + honeypot + duplicate/validation error states) but scoped to
 *  this standalone page, and registers a two-player team rather than a solo player. */
export default function RegisterDialog({ lang, defaultServer, onClose }: { lang: 'ar' | 'en'; defaultServer?: string; onClose: () => void }) {
  const t = T[lang];
  const [serverId, setServerId] = useState(defaultServer ?? '');
  const [team, setTeam] = useState<string[]>([]);
  const [state, setState] = useState<State>('idle');
  const [cf, setCf] = useState(''); const [cfNeed, setCfNeed] = useState(false); const [cfN, setCfN] = useState(0);
  const [hp, setHp] = useState('');
  const first = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    // Focus the dialog, not a form control, so mobile pickers stay closed.
    dialogRef.current?.focus({ preventScroll: true });
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); previousFocus?.focus({ preventScroll: true }); };
  }, [onClose]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (state === 'sending') return;
    if (team.length !== 2 || !serverId) { setState('required'); return; }
    const [player1, player2] = team;
    if (player1.toLowerCase() === player2.toLowerCase()) { setState('sameId'); return; }
    if (cfNeed && !cf) { setState('captcha'); return; }
    setState('sending');
    try {
      const res = await fetch('/api/servers-tournament', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ serverId, player1, player2, hp, cf }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      setCfN((n) => n + 1);
      setState(
        data.ok ? 'done'
          : data.error === 'duplicate' ? 'dup'
          : data.error === 'duplicate_other_server' ? 'dupOther'
          : data.error === 'bad_id' || data.error === 'bad_server' ? 'badId'
          : data.error === 'same_id' ? 'sameId'
          : data.error === 'full' ? 'full'
          : data.error === 'slow' ? 'slow'
          : data.error === 'captcha' ? 'captcha'
          : 'error',
      );
    } catch { setState('error'); }
  }

  const msg = state === 'captcha' ? t.cf : state === 'slow' ? t.slow : state === 'required' ? t.req : state === 'badId' ? t.bad
    : state === 'sameId' ? t.sameId : state === 'dup' ? t.dup : state === 'dupOther' ? t.dupOther : state === 'full' ? t.full : state === 'error' ? t.err : '';

  return createPortal(
    <div className="sv-dlg-backdrop" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="sv-reg-title" className="sv-dlg">
        <button type="button" className="x" onClick={onClose} aria-label={t.close}>×</button>
        {state === 'done' ? (
          <div className="sv-done" role="status">
            <b id="sv-reg-title">{t.doneT}</b>
            <p style={{ color: 'var(--mute)' }}>{t.doneP}</p>
          </div>
        ) : (
          <form onSubmit={submit}>
            <h3 id="sv-reg-title">{t.title}</h3>
            <div className="sv-f">
              <label htmlFor="sv-server-select">{t.server}</label>
              <select id="sv-server-select" required value={serverId} disabled={state === 'sending'} onChange={e => { setServerId(e.target.value); setState('idle'); }}>
                <option value="" disabled>{lang === 'ar' ? 'اختر السيرفر' : 'Choose your server'}</option>
                {SERVERS.map(s => <option key={s.id} value={s.id}>{lang === 'en' ? `${s.name.en} Server` : s.name.ar}</option>)}
              </select>
            </div>
            <div className="sv-f">
              <label htmlFor="sv-team">{t.team}</label>
              <ChipInput idOnly maxChips={2} maxLen={80} dir="ltr" value={team} onChange={setTeam} placeholder={t.teamPh} ariaLabel={t.team} className="sv-chipbox" inputRef={first} />
            </div>
            <input type="text" value={hp} onChange={(e) => setHp(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', opacity: 0, height: 0, width: 0, pointerEvents: 'none' }} />
            <div className="sv-f"><Captcha onToken={setCf} onNeed={setCfNeed} nonce={cfN} lang={lang} /></div>
            <p className="sv-err" role={msg ? 'alert' : undefined}>{msg}</p>
            <button type="submit" className="sv-b p" style={{ width: '100%', marginTop: 8 }} disabled={state === 'sending'}>{t.send}</button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
