import { useMemo, useState } from 'react';
import { PencilIcon, TrophyIcon } from './icons';
import { cleanScoreInput, defaultOpts, dropLastRound, leagueChampion, leagueRounds, nameKey, nextSwissRound, outcome, roundDone, roundMatches, setLeagueScore, standExtras, standings, type BMatch, type Bracket, type TieBreak } from '../data/bracket';
import { useI18n } from '../i18n/I18nProvider';

/** Round robin / swiss: standings table + one round at a time. With `onChange` (dashboard / tool) scores are typed straight into the cards. */
interface Props { bracket: Bracket; onChange?: (b: Bracket) => void; /** pencil beside every name (dashboard / tool) */ onRename?: (i: number, v: string) => void; /** highlight the top N rows (they qualify) */ advance?: number }

/** A player name with a pencil: tap it to rename in place (Enter / leaving the field saves). */
export function Nm({ name, onRename, className }: { name: string; onRename?: (v: string) => void; className?: string }) {
  const [ed, setEd] = useState(false);
  if (ed && onRename) return <input autoFocus dir="auto" maxLength={40} defaultValue={name} className="br-rn" onBlur={(e) => { onRename(e.currentTarget.value); setEd(false); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
  return <span className={className}>{name}{onRename && <button type="button" className="br-edit" aria-label="Rename" title="Rename" onClick={() => setEd(true)}><PencilIcon className="br-pen" /></button>}</span>;
}

export default function LeagueView({ bracket: br, onChange, advance }: Props) {
  const { lang, dir } = useI18n();
  const ar = lang === 'ar';
  const rounds = leagueRounds(br);
  const firstOpen = rounds.find((r) => !roundDone(br, r)) ?? rounds[rounds.length - 1];
  const [pick, setPick] = useState<number | 'all' | null>(null);
  const [q, setQ] = useState('');
  const S = standings(br);
  const xt = standExtras(br, S, ar);
  const champ = leagueChampion(br);
  const name = (p: number) => br.players[p] || '—';
  const total = br.format === 'swiss' ? br.opts?.rounds ?? rounds.length : rounds.length;
  const next = br.format === 'swiss' && onChange ? nextSwissRound(br) : null;
  const th = 'px-2 py-2 text-center font-semibold';
  // match numbers run through all rounds (1, 2, 3 …) like in the tree
  const no = useMemo(() => { const m = new Map<string, number>(); [...br.matches].sort((a, b) => a.round - b.round || a.idx - b.idx).forEach((x, i) => m.set(x.id, i + 1)); return m; }, [br.matches]);
  // search: a name part, or a match number
  const k = nameKey(q);
  const hitP = useMemo(() => { const out = new Set<number>(); if (k && !/^\d+$/.test(k)) br.players.forEach((p, i) => { if (nameKey(p).includes(k)) out.add(i); }); return out; }, [k, br.players]);
  const hitM = (m: BMatch) => (/^\d+$/.test(k) ? no.get(m.id) === Number(k) : ('p' in m.a && hitP.has(m.a.p)) || ('p' in m.b && hitP.has(m.b.p)));
  const searching = k !== '';
  const nHits = searching ? br.matches.filter(hitM).length : 0;
  // viewers see every round at once (like Challonge); the organiser works on the first open round
  const sel: number | 'all' = searching ? 'all' : pick !== null && (pick === 'all' || rounds.includes(pick)) ? pick : onChange ? firstOpen : 'all';
  const shown = sel === 'all' ? rounds : [sel];
  const quick = (m: BMatch, s: 'a' | 'b') => { if (!onChange) return; onChange(outcome(br, m) === s ? setLeagueScore(br, m.id, '', '') : setLeagueScore(br, m.id, s === 'a' ? '1' : '0', s === 'a' ? '0' : '1')); };

  const card = (m: BMatch) => {
    const bye = 'bye' in m.a || 'bye' in m.b;
    const o = outcome(br, m);
    const hit = searching && hitM(m);
    const side = (s: 'a' | 'b') => {
      const slot = m[s];
      const isBye = 'bye' in slot;
      const v = m[s === 'a' ? 'sa' : 'sb'] ?? '';
      const win = o === s || (bye && !isBye && br.format === 'swiss');
      const pi = isBye ? -1 : (slot as { p: number }).p;
      const canTap = !!onChange && !bye;
      return (
        <div key={s} className={`br-row ${win && o !== 'draw' ? 'is-win' : ''} ${o && o !== s && o !== 'draw' ? 'is-lose' : ''} ${isBye ? 'is-empty' : ''} ${searching && pi >= 0 && hitP.has(pi) ? 'is-hit' : ''}`}>
          {!isBye && <span className="br-seed" aria-hidden="true">{pi + 1}</span>}
          <button type="button" disabled={!canTap} onClick={() => quick(m, s)} className="br-pick" title={canTap ? (ar ? 'اضغط لتحديده فائزاً' : 'Tap to mark as the winner') : undefined}>
            <span className="br-name">{isBye ? 'BYE' : name(pi)}</span>
          </button>
          {bye ? (isBye || br.format === 'rr' ? null : <span className="br-score br-check">✓</span>) : onChange ? (
            // inputMode "decimal" shows a digits-and-"." keypad on iOS with no "-" key at all — a negative
            // score couldn't be typed on a phone no matter how the field validated it. Plain "text" opens
            // the normal keyboard, whose "123" page has "-" among its symbols like any other phone field
            // that takes a signed number.
            <input dir="ltr" inputMode="text" maxLength={5} className="lg-in" value={v} aria-label={isBye ? 'bye' : name(pi)}
              onChange={(e) => {
                // a score is a whole number, negative allowed (Challonge accepts e.g. "-3") — but only as a
                // leading "-" immediately before the digits. Anything else (a trailing "-", a stray letter,
                // a second "-") is stripped before it's ever stored: a value that can't parse as a clean
                // number used to look saved (the box showed exactly what was typed) while silently never
                // counting in the standings, with no error shown anywhere.
                const clean = cleanScoreInput(e.target.value);
                onChange(setLeagueScore(br, m.id, s === 'a' ? clean : m.sa ?? '', s === 'b' ? clean : m.sb ?? ''));
              }} />
          ) : v ? <span className="br-score">{v}</span> : null}
        </div>
      );
    };
    return (
      <div key={m.id} className="lg-cell">
        <span className="lg-no" aria-hidden="true">{no.get(m.id)}</span>
        <div className={`br-match ${bye ? 'is-bye' : ''} ${hit ? 'is-hit' : ''}`} data-m={m.id}>
          {side('a')}{side('b')}
          {o === 'draw' && <span className="lg-draw">{ar ? 'تعادل' : 'Draw'}</span>}
        </div>
      </div>
    );
  };

  return (
    <div className="lg" dir={dir}>
      <div className="br-chips" style={{ margin: '16px 0 10px' }}>
        <span className="br-sbox"><input type="search" className="br-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={ar ? 'ابحث باسم لاعب أو رقم مباراة' : 'Search a player or match no.'} aria-label={ar ? 'بحث' : 'Search'} />{searching && <i className="br-scount">{nHits ? nHits : (ar ? 'لا نتيجة' : 'None')}</i>}</span>
        <button type="button" className={`br-chip ${sel === 'all' ? 'on' : ''}`} onClick={() => { setQ(''); setPick('all'); }}>{ar ? 'الكل' : 'All'}</button>
        {rounds.map((r) => <button key={r} type="button" className={`br-chip ${r === sel ? 'on' : ''}`} onClick={() => { setQ(''); setPick(r); }}>{ar ? `الجولة ${r}` : `Round ${r}`}{roundDone(br, r) ? ' ✓' : ''}</button>)}
      </div>
      {br.format === 'swiss' && <p className="mb-2 text-[.8rem]" style={{ color: 'var(--muted)' }}>{ar ? `الجولة ${rounds.length} من ${total}` : `Round ${rounds.length} of ${total}`}</p>}
      {onChange && <p className="mb-2 text-[.78rem]" style={{ color: 'var(--muted)' }}>{ar ? 'اضغط اسم اللاعب ليصير فائزاً (1-0)، أو اكتب النتيجة. التعادل بنتيجتين متساويتين.' : 'Tap a name to make that player the winner (1-0), or type the score. Equal scores = a draw.'}</p>}
      {shown.map((r) => {
        const ms = roundMatches(br, r).filter((m) => !searching || hitM(m));
        if (searching && !ms.length) return null;
        return (
          <section key={r} className="lg-round">
            {sel === 'all' && <h3 className="lg-rh">{ar ? `الجولة ${r}` : `Round ${r}`}</h3>}
            <div className="lg-grid">{ms.map(card)}</div>
          </section>
        );
      })}

      <div className="lg-ctl">
      {onChange && (br.format === 'swiss' || br.format === 'rr') && (
        <label className="mt-4 flex flex-wrap items-center gap-2 text-[.82rem]" style={{ color: 'var(--muted)' }}>{ar ? 'كسر التعادل:' : 'Tie-break:'}
          <select className="lg-sel" value={br.opts?.tb ?? 'diff'} onChange={(e) => onChange({ ...br, opts: { ...(br.opts ?? defaultOpts(br.format, br.players.length)), ...(e.target.value === 'diff' ? { tb: undefined } : { tb: e.target.value as TieBreak }) } })}>
            <option value="diff">{ar ? 'فرق النتائج' : 'Score difference'}</option>
            <option value="scored">{ar ? 'النقاط المسجّلة' : 'Points scored'}</option>
            <option value="wins">{ar ? 'عدد الانتصارات' : 'Match wins'}</option>
            <option value="buchholz">{ar ? 'بوخهولتز' : 'Median-Buchholz'}</option>
            <option value="h2h">{ar ? 'المواجهات بين المتعادلين' : 'Wins vs tied players'}</option>
          </select>
        </label>
      )}
      {onChange && br.format === 'swiss' && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {next && <button type="button" className="lg-btn on" onClick={() => { onChange(next); setPick(null); }}>{ar ? 'إنشاء الجولة التالية' : 'Generate next round'}</button>}
          {!next && rounds.length < total && <span className="lg-hint text-[.82rem]" style={{ color: 'var(--muted)' }}>{ar ? 'أدخل كل نتائج الجولة الحالية لإنشاء التالية' : 'Enter every score of this round to generate the next one'}</span>}
          {rounds.length > 1 && <button type="button" className="lg-btn" onClick={() => { if (window.confirm(ar ? 'حذف آخر جولة؟' : 'Remove the last round?')) { onChange(dropLastRound(br)); setPick(null); } }}>{ar ? 'حذف آخر جولة' : 'Remove last round'}</button>}
        </div>
      )}
      </div>

      <h3 className="lg-rh">{ar ? 'الترتيب' : 'Standings'}</h3>
      <div className="lg-table-wrap">
        <table className="lg-table">
          <thead><tr>
            <th className={th}>#</th><th className={`${th} !text-start`}>{ar ? 'اللاعب' : 'Player'}</th>
            <th className={th} title={ar ? 'لعب' : 'Played'}>{ar ? 'لعب' : 'P'}</th><th className={th}>{ar ? 'فوز' : 'W'}</th><th className={th}>{ar ? 'تعادل' : 'D'}</th><th className={th}>{ar ? 'خسارة' : 'L'}</th>
            <th className={th}>+/−</th>{xt.head.map((h) => <th key={h} className={th}>{h}</th>)}<th className={th}>{ar ? 'نقاط' : 'Pts'}</th>
          </tr></thead>
          <tbody>
            {S.map((s, i) => (
              <tr key={s.p} className={`${i === 0 && champ !== null && !advance ? 'is-top' : advance && i < advance ? 'is-adv' : ''} ${searching && hitP.has(s.p) ? 'is-hitrow' : ''}`}>
                <td className="px-2 py-2 text-center" style={{ color: 'var(--muted)' }}>{i + 1}</td>
                <td className="px-2 py-2 font-semibold"><span>{name(s.p)}</span>{i === 0 && champ !== null && !advance && <TrophyIcon className="br-crown" aria-label="winner" />}</td>
                <td className="px-2 py-2 text-center">{s.played}</td><td className="px-2 py-2 text-center">{s.w}</td><td className="px-2 py-2 text-center">{s.d}</td><td className="px-2 py-2 text-center">{s.l}</td>
                <td className="px-2 py-2 text-center" dir="ltr">{s.gf - s.ga > 0 ? '+' : ''}{s.gf - s.ga}</td>
                {xt.cell(s).map((c, j) => <td key={j} className="px-2 py-2 text-center">{c}</td>)}
                <td className="px-2 py-2 text-center font-bold">{s.pts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
