import React, { type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server.browser';
import BracketTreeSvg, { treeGeometry } from '../src/components/BracketTreeSvg';
import {
  standExtras, champion, ffaRows, groupLabel, groupSub, isDraft, koSub, leagueRounds,
  outcome, roundMatches, standings, type Bracket,
} from '../src/data/bracket';

type Cell = string | number;
type Lang = 'ar' | 'en';

function Table({ title, headers, rows, widths, ar, rowClass }: {
  title: string; headers: Cell[]; rows: Cell[][]; widths: number[]; ar: boolean; /** class of every body row (the page's search finds league players through it) */ rowClass?: string;
}) {
  const width = widths.reduce((sum, w) => sum + w, 0);
  const height = 38 + (rows.length + 1) * 30;
  const offsets = widths.map((_, i) => widths.slice(0, i).reduce((sum, w) => sum + w, 0));
  return <svg width={width} height={height} data-width={width} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title} direction="ltr">
    <text className="bs-nm" x={width / 2} y="24" textAnchor="middle" fontWeight="700">{title}</text>
    {[headers, ...rows].map((row, i) => <g key={i} className={i && rowClass ? rowClass : undefined}>
      {row.map((value, j) => {
        const w = widths[j];
        const x = ar ? width - offsets[j] - w : offsets[j];
        return <svg key={j} x={x} y={38 + i * 30} width={w} height="30" overflow="hidden">
          <rect className={i ? 'bs-row' : 'bs-hd'} x="1" y="1" width={w - 2} height="28" rx="4" />
          <text className={i ? 'bs-nm' : 'bs-ht'} x={w / 2} y="20" textAnchor="middle" fontSize={w < 80 ? 12 : 14}>{value}</text>
        </svg>;
      })}
    </g>)}
  </svg>;
}

/** One round as cards, like Challonge: the match number beside a two-row card (seed · name · score), the winner's score box in orange. The cards use the same classes as the tree, so the page's "find your opponent" search works on them. */
function RoundSvg({ bracket, round, ar, no, cols, v }: { bracket: Bracket; round: number; ar: boolean; no: Map<string, number>; cols: number; v: string }) {
  const BW = cols > 1 ? 210 : 300, SEED = cols > 1 ? 26 : 30, RH = 30, NUMW = 30, GAP = 14, HEAD = 34, SCW = 40, CGAP = 18;
  const ms = roundMatches(bracket, round);
  const nc = Math.max(1, Math.min(cols, ms.length)), UNIT = NUMW + BW + CGAP, nr = Math.ceil(ms.length / nc);
  const W = nc * UNIT - CGAP + 6, H = HEAD + nr * (RH * 2 + GAP);
  const nm = (s: Bracket['matches'][number]['a']) => ('p' in s ? bracket.players[s.p] || '—' : 'BYE');
  return <svg width={W} height={H} data-width={W} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ar ? `الجولة ${round}` : `Round ${round}`} direction="ltr">
    <text className="bs-ht" x={ar ? W : 0} y="22" textAnchor={ar ? 'end' : 'start'} fontSize="17" fontWeight="800">{ar ? `الجولة ${round}` : `Round ${round}`}</text>
    {ms.map((m, i) => {
      const y0 = HEAD + Math.floor(i / nc) * (RH * 2 + GAP);
      const cx = (ar ? nc - 1 - (i % nc) : i % nc) * UNIT, x0 = cx + (ar ? 0 : NUMW); // card left edge
      const o = outcome(bracket, m);
      const rows = [{ s: m.a, sc: m.sa, win: o === 'a' }, { s: m.b, sc: m.sb, win: o === 'b' }];
      const cid = `lr${v}${round}m${i}`;
      return <g key={m.id}>
        <clipPath id={cid}><rect x={x0} y={y0} width={BW} height={RH * 2} rx={6} /></clipPath>
        <g clipPath={`url(#${cid})`}>{rows.map((r, k) => {
          const y = y0 + k * RH, isBye = !('p' in r.s);
          const sx = ar ? x0 + BW - SEED : x0, bx = ar ? x0 : x0 + SEED, bw = BW - SEED;
          const scx = ar ? x0 : x0 + BW - SCW;
          return <g key={k}>
            <rect className="bs-seed" x={sx} y={y + 1} width={SEED} height={RH - 2} />
            <text className="bs-sn" x={sx + SEED / 2} y={y + RH / 2 + 4} fontSize="12" textAnchor="middle">{'p' in r.s ? r.s.p + 1 : ''}</text>
            <rect className="bs-row" x={bx} y={y + 1} width={bw} height={RH - 2} />
            <rect className={r.win ? 'bs-scbox' : 'bs-seed'} x={scx} y={y + 1} width={SCW} height={RH - 2} />
            <svg x={ar ? x0 + SCW + 8 : x0 + SEED + 10} y={y + 1} width={BW - SEED - SCW - 18} height={RH - 2} overflow="hidden">
              <text className={`bs-nm${r.win ? ' win' : ''}${isBye ? ' bye' : o && o !== 'draw' && !r.win ? ' lose' : ''}`} x={ar ? BW - SEED - SCW - 18 : 0} textAnchor={ar ? 'end' : 'start'} y={RH / 2 + 3} fontSize={Math.max(10, Math.min(14, 14 * 18 / Math.max(1, nm(r.s).length)))}>{nm(r.s)}</text>
            </svg>
            {r.sc ? <text className="bs-sc" style={r.win ? { fill: '#fff' } : undefined} x={scx + SCW / 2} y={y + RH / 2 + 4} fontSize="13" fontWeight="800" textAnchor="middle">{r.sc}</text>
              : r.win ? <text className="bs-ck" style={{ fill: '#fff' }} x={scx + SCW / 2} y={y + RH / 2 + 4} fontSize="13" fontWeight="800" textAnchor="middle">✓</text> : null}
          </g>;
        })}</g>
        <text className="bs-no" x={ar ? x0 + BW + 5 : x0 - 7} y={y0 + RH + 4} fontSize="11" textAnchor={ar ? 'start' : 'end'}>{no.get(m.id)}</text>
      </g>;
    })}
  </svg>;
}

function League({ bracket, ar }: { bracket: Bracket; ar: boolean }) {
  const winner = champion(bracket);
  const name = (p: number) => bracket.players[p] || '—';
  const S = standings(bracket), xt = standExtras(bracket, S, ar);
  const no = new Map<string, number>(); [...bracket.matches].sort((a, b) => a.round - b.round || a.idx - b.idx).forEach((m, i) => no.set(m.id, i + 1)); // match numbers run through all rounds, like in the editor
  return <>
    {(['d', 'm'] as const).map(v => <div key={v} className={`lgv lgv-${v}`}>{leagueRounds(bracket).map(round => <RoundSvg key={round} bracket={bracket} round={round} ar={ar} no={no} cols={v === 'd' ? 3 : 1} v={v} />)}</div>)}
    <Table title={ar ? 'الترتيب' : 'Standings'} ar={ar}
      headers={['#', ...(ar ? ['اللاعب', 'لعب', 'فوز', 'تعادل', 'خسارة', '+/−'] : ['Player', 'P', 'W', 'D', 'L', '+/−']), ...xt.head, ar ? 'نقاط' : 'Pts']}
      widths={[44, 330 - xt.head.length * 64, 64, 64, 64, 64, 64, ...xt.head.map(() => 64), 64]}
      rows={S.map((s, i) => [i + 1, name(s.p) + (s.p === winner ? ' ★' : ''), s.played, s.w, s.d, s.l, s.gf - s.ga, ...xt.cell(s), s.pts])} />
  </>;
}

export function publicBracketSvg(bracket: Bracket, title: string, lang: Lang) {
  const ar = lang === 'ar';
  const tree = (b: Bracket, label: string) => <BracketTreeSvg bracket={b} title={label} lang={lang} uid="match" geometry={treeGeometry(b, ar)} />;
  let content: ReactNode;
  if (isDraft(bracket)) {
    content = <Table ar={ar} title={ar ? 'لم تبدأ البطولة بعد' : 'The tournament has not started'} headers={[ar ? 'اللاعب' : 'Player']}
      widths={[340]} rows={bracket.players.map(player => [player])} />;
  } else if (bracket.format === 'single' || bracket.format === 'double') {
    content = tree(bracket, title);
  } else if (bracket.format === 'groups') {
    const knockout = koSub(bracket);
    content = <>
      {(bracket.groups ?? []).map((_, i) => <section key={i}>
        <h2>{ar ? 'المجموعة' : 'Group'} {groupLabel(i)}</h2><League bracket={groupSub(bracket, i)} ar={ar} />
      </section>)}
      {knockout && <section><h2>{ar ? 'الإقصائيات' : 'Knockout'}</h2>{tree(knockout, title)}</section>}
    </>;
  } else if (bracket.format === 'ffa') {
    const rounds = bracket.fs ?? [];
    const winner = champion(bracket);
    content = <>
      <Table ar={ar} title={ar ? 'الترتيب' : 'Standings'}
        headers={ar ? ['#', 'اللاعب', 'الجولات', 'الأفضل', 'المجموع'] : ['#', 'Player', 'Rounds', 'Best', 'Total']} widths={[44, 330, 84, 84, 84]}
        rows={ffaRows(bracket).map((r, i) => [i + 1, bracket.players[r.p] + (r.p === winner ? ' ★' : ''), r.played, r.best ?? '—', r.total])} />
      {rounds.length > 0 && <Table ar={ar} title={ar ? 'نتائج الجولات' : 'Round scores'}
        headers={[ar ? 'اللاعب' : 'Player', ...rounds.map((_, i) => (ar ? 'ج' : 'R') + (i + 1))]}
        widths={[330, ...rounds.map(() => 68)]} rows={bracket.players.map((player, p) => [player, ...rounds.map(r => r[p] || '—')])} />}
    </>;
  } else {
    content = <League bracket={bracket} ar={ar} />;
  }
  const winner = champion(bracket);
  const winnerName = winner !== null && bracket.players[winner] ? bracket.players[winner] : null;
  return renderToStaticMarkup(<>
    <div className="bracket-meta">
      {bracket.org && <p className="bracket-organizer">{ar ? 'تنظيم' : 'Organised by'} · <bdi>{bracket.org}</bdi></p>}
      {winnerName && <div className="bracket-champion"><svg className="bracket-champion-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3M12 14v4M8 21h8M10 18h4" /></svg><div className="bracket-champion-copy"><span className="bracket-champion-label">{ar ? 'بطل البطولة' : 'Tournament champion'}</span><bdi className="bracket-champion-name">{winnerName}</bdi></div></div>}
    </div>
    {content}
  </>);
}
