import { noProto } from '../hooks/nav';
import { standExtras, champion, ffaChampion, ffaRows, groupLabel, groupSub, hasBye, isLeague, packSlots, koSub, layout, leagueRounds, outcome, resolve, roundMatches, standings, plainName, type BMatch, type Bracket, type Who } from './bracket';

/** Draws a bracket straight onto a canvas (no libraries), so "save as image" works the same everywhere. */
const PAD = 36, HEAD = 96, FOOT = 72;

/** Header-style brand mark (cube · Platour) + site address, drawn at the bottom corner of every image. */

/** Colours of the picture. Dark by default; light when the page being viewed is in light mode. */
const DARK = { bg: '#0f1423', fg: '#e8edf8', mut: '#8a95b2', dim: '#6b7690', soft: '#c9d3ea', lose: '#8a95b2', panel: '#1a2236', card: '#1a2236', head: '#26314a', line: 'rgba(138,149,178,.18)', line2: 'rgba(138,149,178,.22)', border: 'rgba(138,149,178,.28)', border2: 'rgba(138,149,178,.4)', ln: '#55627f', acc: '#6f9bff', glow: .05, win: '#ffffff', winBg: '#2f5fd0', chA: '#1a1f6a', chB: '#0b0f3a', chRing: '#3d7bff', chGlow: 'rgba(61,123,255,.5)' };
const LIGHT = { bg: '#f3f5f9', fg: '#1c2433', mut: '#6b778c', dim: '#8795ad', soft: '#3d4a63', lose: '#6b778c', panel: '#e4e9f2', card: '#e4e9f2', head: '#d0d8e6', line: 'rgba(28,36,51,.1)', line2: 'rgba(28,36,51,.14)', border: 'rgba(28,36,51,.16)', border2: 'rgba(28,36,51,.26)', ln: '#8795ad', acc: '#2f5fd0', glow: .04, win: '#0f2a5c', winBg: '#bfd4ff', chA: '#8d9bf8', chB: '#b49cf4', chRing: '#6577f5', chGlow: 'rgba(101,119,245,.35)' };
let P: typeof DARK = DARK;
/** Light when the bracket page on screen is light (dashboard / public view carry data-st, the main site uses data-hero). */
function pageIsLight() {
  const st = document.querySelector('[data-st]')?.getAttribute('data-st');
  return st ? st === 'light' : document.documentElement.dataset.hero === 'day';
}

const IMG: { cube?: HTMLImageElement; wordmark?: HTMLImageElement } = {};
const loadImg = (src: string) => new Promise<HTMLImageElement | undefined>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(undefined); i.src = src; });
async function preloadBrand() {
  if (IMG.cube && IMG.wordmark) return;
  const b = import.meta.env.BASE_URL;
  try { await document.fonts?.load('500 24px Ubuntu'); } catch { /* optional */ }
  [IMG.cube, IMG.wordmark] = await Promise.all([loadImg(`${b}brand/cube-v2.png`), loadImg(`${b}brand/platour-white.png`)]);
}
function brandMark(c: CanvasRenderingContext2D, W: number, cy: number, rtl: boolean, family: string) {
  const ch = 26, gap = 8;
  const cw = IMG.cube ? (ch * IMG.cube.width) / IMG.cube.height : 0;
  c.save(); c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = '500 24px Ubuntu, sans-serif'; const ph = 24; const pw = IMG.wordmark ? ph * IMG.wordmark.width / IMG.wordmark.height : c.measureText('Platour').width;
  const total = cw + (cw ? gap : 0) + pw;
  let x = (W - total) / 2; // centred under the bracket
  const mid = W / 2;
  c.fillStyle = P.fg;
  if (IMG.cube) {
    const t = document.createElement('canvas'); t.width = Math.ceil(cw * 2); t.height = ch * 2;
    const tc = t.getContext('2d')!; tc.drawImage(IMG.cube, 0, 0, t.width, t.height); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = P.fg; tc.fillRect(0, 0, t.width, t.height);
    c.drawImage(t, x, cy - ch / 2, cw, ch); x += cw + gap;
  }
  if (IMG.wordmark) {
    const t = document.createElement('canvas'); t.width = Math.ceil(pw * 2); t.height = ph * 2;
    const tc = t.getContext('2d')!; tc.drawImage(IMG.wordmark, 0, 0, t.width, t.height); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = P.fg; tc.fillRect(0, 0, t.width, t.height);
    c.drawImage(t, x, cy - ph / 2, pw, ph);
  } else { c.font = '500 24px Ubuntu, sans-serif'; c.fillText('Platour', x, cy + 1); }
  c.fillStyle = P.mut; c.font = `600 12px ${family}`; c.textAlign = 'center'; c.fillText(window.location.hostname, mid, cy + 28);
  c.restore();
}

/** Dark page with a soft red glow in the corner where the title sits. */
function bg(c: CanvasRenderingContext2D, W: number, H: number, rtl: boolean) {
  c.fillStyle = P.bg; c.fillRect(0, 0, W, H);
  const R = Math.min(Math.max(W, H) * 0.42, 620), cx = rtl ? W : 0;
  const g = c.createRadialGradient(cx, 0, 0, cx, 0, R); g.addColorStop(0, `rgba(61,123,255,${P.glow})`); g.addColorStop(1, 'rgba(61,123,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const g2 = c.createRadialGradient(W - cx, H, 0, W - cx, H, R * 0.7); g2.addColorStop(0, 'rgba(61,123,255,.04)'); g2.addColorStop(1, 'rgba(61,123,255,0)');
  c.fillStyle = g2; c.fillRect(0, 0, W, H);
}
/** Keeps the canvas inside what browsers (and iPhones: ~16M pixels) can draw, however big the bracket is. */
const fit = (scale: number, W: number, H: number) => Math.min(scale, 8000 / W, 16000 / H, Math.sqrt(16_000_000 / (W * H)));

const withOrg = (br: Bracket, ar: boolean, sub: string) => (br.org ? `${ar ? 'تنظيم' : 'By'}: ${br.org}${sub ? ' · ' + sub : ''}` : sub);

interface Opts { title: string; lang: 'ar' | 'en'; scale?: number; light?: boolean }

/** Gold trophy drawn on the canvas (no emoji fonts needed), centred at (cx, cy), `size` px square. */
function trophy(c: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  c.save(); c.translate(cx - size / 2, cy - size / 2); c.scale(size / 24, size / 24);
  c.lineWidth = 1.9; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#ffc93c'; c.fillStyle = 'rgba(255,201,60,.25)';
  const cup = new Path2D('M7 3h10v6a5 5 0 0 1-10 0V3Z');
  c.fill(cup); c.stroke(cup);
  c.stroke(new Path2D('M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3M12 14v4M8 21h8M10 18h4'));
  c.restore();
}

export async function bracketBlob(br0: Bracket, o: Opts): Promise<Blob> {
  const br: Bracket = { ...br0, players: br0.players.map(plainName) }; // old names that still carry an @
  try { await document.fonts?.ready; } catch { /* fonts are optional */ }
  await preloadBrand();
  P = o.light ?? pageIsLight() ? LIGHT : DARK;
  if (isLeague(br)) return leagueBlob(br, o);
  if (br.format === 'ffa') return canvasBlob(ffaCanvas(br, o));
  if (br.format === 'groups') return groupsBlob(br, o);
  return canvasBlob(await treeCanvas(br, o));
}
const canvasBlob = (cv: HTMLCanvasElement) => new Promise<Blob>((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/png'));

/** Round robin / swiss: standings table, then every round's matches. */
function leagueBlob(br: Bracket, { title, lang, scale = 2 }: Opts): Promise<Blob> {
  const rtl = lang === 'ar';
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const S = standings(br), rounds = leagueRounds(br);
  const W = 920, RHt = 36, NUMW = 26, CG = 14, SEED = 26, SCW = 36, UNIT = (W - PAD * 2 + CG) / 3, MW = UNIT - CG - NUMW, MH = 56, MR = MH / 2;
  const rowsOf = (r: number) => Math.ceil(roundMatches(br, r).length / 3);
  // like the public view: the rounds first, the standings table last
  const no = new Map<string, number>(); [...br.matches].sort((x, z) => x.round - z.round || x.idx - z.idx).forEach((m, i) => no.set(m.id, i + 1));
  let y = HEAD + 6;
  const secY: number[] = [];
  for (const r of rounds) { secY.push(y); y += 28 + rowsOf(r) * (MH + 12) + 10; }
  const stY = y + 4, tableTop = stY + 28, tableH = RHt * (S.length + 1);
  y = tableTop + tableH + 30;
  const H = y + FOOT;
  const k = fit(scale, W, H);
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * k); cv.height = Math.round(H * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k); c.direction = rtl ? 'rtl' : 'ltr';
  const rr = (x: number, y0: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y0, w, h, r); };
  const txt = (str: string, x: number, y0: number, align: 'left' | 'right' | 'center', maxW: number) => {
    let t = str;
    while (t.length > 1 && c.measureText(t).width > maxW) t = t.slice(0, -1);
    c.textAlign = align; c.fillText(t === str ? t : `${t}…`, x, y0);
  };
  // x for the start edge of a box / for text anchored at the start side
  const sx = (x: number, w: number) => (rtl ? W - x - w : x);
  const al = rtl ? 'right' : 'left', alEnd = rtl ? 'left' : 'right';

  bg(c, W, H, rtl); c.fillStyle = '#3d7bff'; c.fillRect(0, 0, W, 4);
  c.fillStyle = P.fg; c.font = `800 28px ${family}`; c.textBaseline = 'alphabetic';
  txt(title, rtl ? W - PAD : PAD, 56, al, W - PAD * 2);
  c.fillStyle = P.mut; c.font = `600 13px ${family}`;
  txt(withOrg(br, rtl, br.format === 'swiss' ? (rtl ? 'سويسري' : 'Swiss') : (rtl ? 'دوري' : 'Round robin')), rtl ? W - PAD : PAD, 80, al, W - PAD * 2);

  // standings (below the rounds)
  c.fillStyle = P.fg; c.font = `800 15px ${family}`; c.textBaseline = 'middle'; txt(rtl ? 'الترتيب' : 'Standings', rtl ? W - PAD : PAD, stY + 8, al, 300);
  const xt = standExtras(br, S, rtl);
  const cols = [{ k: '#', w: 40 }, { k: rtl ? 'اللاعب' : 'Player', w: 0 }, { k: rtl ? 'لعب' : 'P', w: 44 }, { k: rtl ? 'فوز' : 'W', w: 44 }, { k: rtl ? 'تعادل' : 'D', w: 44 }, { k: rtl ? 'خسارة' : 'L', w: 44 }, { k: '+/−', w: 56 }, ...xt.head.map((k) => ({ k, w: 64 })), { k: rtl ? 'نقاط' : 'Pts', w: 58 }];
  const TW = W - PAD * 2; cols[1].w = TW - cols.reduce((t, q) => t + q.w, 0);
  rr(PAD, tableTop, TW, tableH, 12); c.fillStyle = P.panel; c.fill();
  c.save(); rr(PAD, tableTop, TW, tableH, 12); c.clip();
  c.fillStyle = P.head; c.fillRect(PAD, tableTop, TW, RHt);
  const champ = champion(br);
  const drawRow = (vals: string[], ry: number, head: boolean, top: boolean) => {
    if (top) { c.fillStyle = 'rgba(61,123,255,.18)'; c.fillRect(PAD, ry, TW, RHt); }
    let off = 0;
    cols.forEach((col, i) => {
      c.fillStyle = head ? P.mut : i === 7 || i === 1 ? P.fg : P.soft;
      c.font = `${head || i === 7 || i === 1 ? 700 : 500} ${head ? 12 : 14}px ${family}`; c.textBaseline = 'middle';
      const bx = sx(PAD + off, col.w);
      if (i === 1) txt(vals[i], rtl ? bx + col.w - 8 : bx + 8, ry + RHt / 2 + 1, al, col.w - 16); else txt(vals[i], bx + col.w / 2, ry + RHt / 2 + 1, 'center', col.w - 4);
      off += col.w;
    });
    if (!head) { c.fillStyle = P.line; c.fillRect(PAD, ry, TW, 1); }
  };
  drawRow(cols.map((q) => q.k), tableTop, true, false);
  S.forEach((q, i) => drawRow([String(i + 1), br.players[q.p] || '—', String(q.played), String(q.w), String(q.d), String(q.l), `${q.gf - q.ga > 0 ? '+' : ''}${q.gf - q.ga}`, ...xt.cell(q), String(q.pts)], tableTop + RHt * (i + 1), false, i === 0 && champ !== null));
  c.restore();
  c.lineWidth = 1; c.strokeStyle = P.border; rr(PAD, tableTop, TW, tableH, 12); c.stroke();

  // rounds (Challonge style: match number, seed box, name, score box; the winner's score box is blue)
  rounds.forEach((r, ri) => {
    const y0 = secY[ri];
    c.fillStyle = P.fg; c.font = `800 15px ${family}`; c.textBaseline = 'middle';
    txt(rtl ? `الجولة ${r}` : `Round ${r}`, rtl ? W - PAD : PAD, y0 + 8, al, 300);
    roundMatches(br, r).forEach((m, i) => {
      const col = i % 3, row = Math.floor(i / 3), ux = PAD + col * UNIT, bx = sx(ux + NUMW, MW), by = y0 + 28 + row * (MH + 12);
      const bye = 'bye' in m.a || 'bye' in m.b, o = outcome(br, m);
      const lx = (off: number, w: number) => (rtl ? bx + MW - off - w : bx + off);
      c.fillStyle = P.mut; c.font = `600 11px ${family}`; c.textBaseline = 'middle';
      txt(String(no.get(m.id) ?? ''), sx(ux, NUMW) + NUMW / 2, by + MR, 'center', NUMW);
      rr(bx, by, MW, MH, 6); c.fillStyle = P.card; c.fill();
      c.save(); rr(bx, by, MW, MH, 6); c.clip();
      (['a', 'b'] as const).forEach((sd, i2) => {
        const slot = m[sd], isBye = 'bye' in slot, yy = by + i2 * MR, win = o === sd || (bye && !isBye && br.format === 'swiss'), lose = !!o && o !== sd && o !== 'draw';
        if (win) { c.fillStyle = P.winBg; c.fillRect(bx, yy, MW, MR); }
        c.fillStyle = P.head; c.fillRect(lx(0, SEED), yy, SEED, MR); c.fillRect(lx(MW - SCW, SCW), yy, SCW, MR);
        if (!isBye) { c.fillStyle = P.mut; c.font = `600 11px ${family}`; c.textBaseline = 'middle'; txt(String((slot as { p: number }).p + 1), lx(0, SEED) + SEED / 2, yy + MR / 2 + 1, 'center', SEED); }
        c.fillStyle = win ? P.fg : lose || isBye ? P.lose : P.soft; c.font = `${win ? 700 : 500} 13px ${family}`; c.textBaseline = 'middle';
        txt(isBye ? 'BYE' : br.players[(slot as { p: number }).p] || '—', rtl ? bx + MW - SEED - 8 : bx + SEED + 8, yy + MR / 2 + 1, al, MW - SEED - SCW - 16);
        const sc = m[sd === 'a' ? 'sa' : 'sb'], blue = win && !(bye && br.format === 'rr');
        if (blue) { c.fillStyle = '#2f6bff'; c.fillRect(lx(MW - SCW, SCW), yy, SCW, MR); }
        const shown = bye ? (win ? '✓' : '') : sc;
        if (shown) { c.font = `800 14px ${family}`; c.fillStyle = blue ? '#fff' : P.fg; txt(shown, lx(MW - SCW, SCW) + SCW / 2, yy + MR / 2 + 1, 'center', SCW - 4); }
      });
      c.fillStyle = P.line2; c.fillRect(bx, by + MR, MW, 1);
      c.restore();
      c.lineWidth = 1; c.strokeStyle = P.border; rr(bx, by, MW, MH, 6); c.stroke();
    });
  });

  if (champ !== null) {
    const w = Math.min(TW, 360), x = rtl ? W - PAD - w : PAD, yy = H - FOOT - 4;
    c.fillStyle = P.fg; c.font = `800 15px ${family}`; c.textBaseline = 'middle';
    trophy(c, rtl ? x + w - 10 : x + 10, yy, 19); txt(br.players[champ], rtl ? x + w - 30 : x + 30, yy, al, w - 30);
  }
  c.fillStyle = P.dim; c.font = `600 12px ${family}`; c.textBaseline = 'middle';
  brandMark(c, W, H - 46, rtl, family);
  c.textAlign = 'start';
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/png'));
}

/** Elimination bracket picture: the same sheet as the public view page (same palette, rounded matches, no BYE boxes, numbered matches). */
async function treeCanvas(br: Bracket, { title, lang, scale = 2 }: Opts): Promise<HTMLCanvasElement> {
  const ar = lang === 'ar';
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const R = resolve(br);
  const L = layout(br);
  const BW = 180, SEED = 24, RHs = 22, GAP = 36, NUMW = 22, PS = 57, HD = 30, SEC = 56, IP = 28, TT = 76;
  const pos = new Map<string, { x: number; y: number }>();
  const nums = new Map<string, number>();
  const heads: { x: number; y: number; label: string }[] = [];
  let n = 0;
  const rn = (side: 'W' | 'L', round: number, total: number) => {
    if (side === 'L') return ar ? `الخاسرين ${round}` : `Losers R${round}`;
    const left = total - round;
    if (left === 0) return ar ? 'النهائي' : 'Final';
    if (left === 1) return ar ? 'نصف النهائي' : 'Semifinals';
    if (left === 2) return ar ? 'ربع النهائي' : 'Quarterfinals';
    return ar ? `الجولة ${round}` : `Round ${round}`;
  };
  const place = (rounds: BMatch[][], y0: number, tag: 'W' | 'L') => {
    let bottom = y0;
    const slots = packSlots(rounds, R);
    rounds.forEach((ms, r) => {
      const x = IP + r * (BW + NUMW + GAP);
      if (ms.some((m) => !hasBye(R, m.id))) heads.push({ x, y: y0 - HD, label: rn(tag, ms[0].round, rounds.length) });
        ms.forEach((m) => {
          if (hasBye(R, m.id)) { pos.delete(m.id); return; }
        if (!hasBye(R, m.id)) nums.set(m.id, ++n);
        const y = y0 + ((slots.get(m.id) ?? 0) + 0.5) * PS;
        pos.set(m.id, { x, y });
        bottom = Math.max(bottom, y + RHs + 8);
      });
    });
    return bottom;
  };
  const top = TT + HD;
  let bottom = place(L.winners, top, 'W');
  let cols = L.winners.length;
  if (L.losers.length) { bottom = place(L.losers, bottom + SEC + HD, 'L'); cols = Math.max(cols, L.losers.length); }
  if (L.final) {
    const fs = [L.final.a, L.final.b].map((s) => ('w' in s ? pos.get(s.w) : undefined)).filter(Boolean) as { x: number; y: number }[];
    const x = IP + cols * (BW + NUMW + GAP);
    pos.set(L.final.id, { x, y: fs.length ? fs.reduce((t, f) => t + f.y, 0) / fs.length : top + PS / 2 });
    nums.set(L.final.id, ++n);
    heads.push({ x, y: top - HD, label: ar ? 'النهائي الكبير' : 'Grand final' });
    const fy = pos.get(L.final.id)!.y;
    cols += 1;
    if (L.final2 && !hasBye(R, L.final2.id)) { // the reset match
      pos.set(L.final2.id, { x: IP + cols * (BW + NUMW + GAP), y: fy }); nums.set(L.final2.id, ++n);
      heads.push({ x: IP + cols * (BW + NUMW + GAP), y: top - HD, label: ar ? 'النهائي الكبير (إعادة)' : 'Grand final (reset)' });
      cols += 1;
    }
  }
  if (L.third && !hasBye(R, L.third.id)) { // 3rd place match: under the last column of the winners bracket (the final)
    const x = IP + (L.winners.length - 1) * (BW + NUMW + GAP), hy = bottom + 8, y = hy + HD + RHs - 2;
    pos.set(L.third.id, { x, y }); nums.set(L.third.id, ++n);
    heads.push({ x, y: hy, label: ar ? 'المركز الثالث' : '3rd place' });
    bottom = y + RHs + 8;
  }
  // placement matches: columns under their section, a caption over each group
  const pm = L.place.filter((m) => !hasBye(R, m.id));
  if (pm.length) {
    for (const m of pm) nums.set(m.id, ++n);
    for (const sec of ['W', 'L'] as const) {
      const ms = pm.filter((m) => m.sec === sec);
      if (!ms.length) continue;
      const y0 = bottom + SEC / 2;
      let sb = y0;
      for (const rd of [...new Set(ms.map((m) => m.round))].sort((a, b) => a - b)) {
        const x = IP + (rd - 1) * (BW + NUMW + GAP);
        let cy = y0;
        for (const g of [...new Set(ms.filter((m) => m.round === rd).map((m) => m.g))]) {
          const gm = ms.filter((m) => m.round === rd && m.g === g);
          const a = gm[0].pl ?? 0, z = a + (gm[0].gs ?? 2) - 1;
          heads.push({ x, y: cy, label: ar ? `المركز ${a}–${z}` : `Places ${a}–${z}` });
          cy += HD;
          for (const m of gm) { pos.set(m.id, { x, y: cy + RHs }); cy += PS; }
          cy += 8;
        }
        sb = Math.max(sb, cy);
      }
      bottom = sb;
    }
  }
  const W = Math.max(440, IP * 2 + cols * (BW + NUMW + GAP) - GAP);
  const H = bottom + 16 + FOOT;
  const k = fit(scale, W, H);
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * k); cv.height = Math.round(H * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  c.direction = ar ? 'rtl' : 'ltr';
  // Arabic mirrors the whole sheet: first round on the right, final on the left, text and numbers on the opposite sides.
  const mx = (x: number, w: number) => (ar ? W - x - w : x);
  const rr = (x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const txt = (s: string, x: number, y: number, align: CanvasTextAlign, maxW: number) => {
    let t = s;
    while (t.length > 1 && c.measureText(t).width > maxW) t = t.slice(0, -1);
    c.textAlign = align; c.fillText(t === s ? t : `${t}…`, x, y);
  };

  c.fillStyle = P.bg; c.fillRect(0, 0, W, H);
  c.textBaseline = 'alphabetic';
  c.fillStyle = P.fg; c.font = `800 26px ${family}`; txt(title, ar ? W - IP : IP, 46, ar ? 'right' : 'left', W - IP * 2 - 130);
  c.fillStyle = P.mut; c.font = `600 13px ${family}`; txt(window.location.hostname, ar ? IP : W - IP, 44, ar ? 'left' : 'right', 130);
  if (br.org) { c.font = `600 14px ${family}`; txt(`${lang === 'ar' ? 'تنظيم' : 'By'}: ${br.org}`, ar ? W - IP : IP, 66, ar ? 'right' : 'left', W - IP * 2); }

  // round names
  c.textBaseline = 'middle';
  for (const h of heads) {
    const hx = mx(h.x, BW);
    rr(hx, h.y, BW, HD - 6, 6); c.fillStyle = P.head; c.fill();
    c.fillStyle = P.soft; c.font = `600 12px ${family}`; txt(h.label, hx + BW / 2, h.y + (HD - 6) / 2 + 1, 'center', BW - 10);
  }
  // connectors (a hidden BYE match draws nothing)
  c.lineWidth = 1.2; c.strokeStyle = P.ln;
  for (const m of br.matches) {
    const to = pos.get(m.id); if (!to || hasBye(R, m.id)) continue;
    for (const s of [m.a, m.b]) {
      if (!('w' in s) || hasBye(R, s.w)) continue;
      const f = pos.get(s.w); if (!f) continue;
      const x1 = ar ? mx(f.x, BW) - NUMW : f.x + BW + NUMW, x2 = ar ? mx(to.x, BW) + BW : to.x, mid = x1 + (x2 - x1) / 2;
      c.beginPath(); c.moveTo(x1, f.y); c.lineTo(mid, f.y); c.lineTo(mid, to.y); c.lineTo(x2, to.y); c.stroke();
    }
  }
  // matches
  const nm = (w: Who) => (typeof w === 'number' ? br.players[w] ?? '' : '');
  const sd = (w: Who) => (typeof w === 'number' ? String(w + 1) : '');
  for (const m of br.matches) {
    const p = pos.get(m.id); if (!p || hasBye(R, m.id)) continue;
    const r = R.get(m.id)!;
    const bx = mx(p.x, BW);
    c.save(); rr(bx, p.y - RHs, BW, RHs * 2, 6); c.clip();
    c.fillStyle = P.bg; c.fillRect(bx, p.y - RHs, BW, RHs * 2);
    ([['a', r.a, m.sa], ['b', r.b, m.sb]] as const).forEach(([side, w, sc], i) => {
      const y = p.y - RHs + i * RHs, win = m.win === side, lose = !!m.win && !win;
      const seedX = ar ? bx + BW - SEED : bx, bodyX = ar ? bx : bx + SEED;
      c.fillStyle = P.head; c.fillRect(seedX, y + 1, SEED, RHs - 2);
      c.fillStyle = win ? P.winBg : P.card; c.fillRect(bodyX, y + 1, BW - SEED, RHs - 2);
      c.fillStyle = P.soft; c.font = `500 11px ${family}`; txt(sd(w), seedX + SEED / 2, y + RHs / 2 + 1, 'center', SEED - 4);
      c.fillStyle = win ? P.win : lose ? P.lose : P.fg;
      const crown = win && champion(br) !== null && m.id === (L.final2 && !hasBye(R, L.final2.id) ? L.final2.id : L.final ? L.final.id : L.winners[L.winners.length - 1]?.[0]?.id);
      { // long names (a team's IDs) get a smaller font before they are cut
        const maxW = BW - SEED - (crown ? 66 : 40); let f = 12.5;
        for (; f > 9; f -= 0.5) { c.font = `${win ? 800 : 500} ${f}px ${family}`; if (c.measureText(nm(w)).width <= maxW) break; }
        c.font = `${win ? 800 : 500} ${f}px ${family}`;
      }
      txt(nm(w), ar ? bx + BW - SEED - 8 : bx + SEED + 8, y + RHs / 2 + 1, ar ? 'right' : 'left', BW - SEED - (crown ? 66 : 40));
      if (crown) trophy(c, ar ? bx + (sc ? 54 : 42) : bx + BW - (sc ? 54 : 42), y + RHs / 2 + 1, 15);
      if (sc || win) { c.fillStyle = win ? P.win : P.fg; c.font = `800 12px ${family}`; txt(sc || '✓', ar ? bx + 8 : bx + BW - 8, y + RHs / 2 + 1, ar ? 'left' : 'right', 28); }
    });
    c.restore();
    c.fillStyle = P.mut; c.font = `500 10px ${family}`; txt(String(nums.get(m.id) ?? ''), ar ? bx - 5 : bx + BW + 5, p.y + 1, ar ? 'right' : 'left', NUMW);
  }

  brandMark(c, W, H - 46, ar, family);
  c.textAlign = 'start';
  return cv;
}

/** Small canvas helper: a dark card with a title bar, used by the leaderboard and group-table images. */
function tableCanvas(opts: { title: string; sub: string; lang: 'ar' | 'en'; scale: number; blocks: { label?: string; head: string[]; rows: string[][]; widths: number[]; hi?: number; hiColor?: string }[]; footer: boolean; champ?: string }): HTMLCanvasElement {
  const { lang, scale } = opts, rtl = lang === 'ar';
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const W = 920, RHt = 34;
  const tops: number[] = [];
  let y = HEAD - 6;
  for (const b of opts.blocks) { y += b.label ? 26 : 0; tops.push(y); y += RHt * (b.rows.length + 1) + 22; }
  const H = y + (opts.champ ? 50 : 0) + (opts.footer ? FOOT : 20);
  const k = fit(scale, W, H);
  const cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
  const c = cv.getContext('2d')!; c.scale(k, k); c.direction = rtl ? 'rtl' : 'ltr';
  const al = rtl ? 'right' : 'left';
  const rr = (x: number, y0: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y0, w, h, r); };
  const txt = (str: string, x: number, y0: number, align: 'left' | 'right' | 'center', maxW: number) => { let t = str; while (t.length > 1 && c.measureText(t).width > maxW) t = t.slice(0, -1); c.textAlign = align; c.fillText(t === str ? t : `${t}…`, x, y0); };
  bg(c, W, H, rtl); c.fillStyle = '#3d7bff'; c.fillRect(0, 0, W, 4);
  c.fillStyle = P.fg; c.font = `800 28px ${family}`; c.textBaseline = 'alphabetic'; txt(opts.title, rtl ? W - PAD : PAD, 56, al, W - PAD * 2);
  c.fillStyle = P.mut; c.font = `600 13px ${family}`; txt(opts.sub, rtl ? W - PAD : PAD, 80, al, W - PAD * 2);
  const TW = W - PAD * 2;
  opts.blocks.forEach((b, bi) => {
    const top = tops[bi], th = RHt * (b.rows.length + 1);
    if (b.label) { c.fillStyle = P.mut; c.font = `700 12px ${family}`; c.textBaseline = 'middle'; txt(b.label, rtl ? W - PAD : PAD, top - 12, al, 300); }
    const widths = [...b.widths]; widths[1] = TW - widths.reduce((t, w, i) => (i === 1 ? t : t + w), 0);
    rr(PAD, top, TW, th, 12); c.fillStyle = P.panel; c.fill();
    c.save(); rr(PAD, top, TW, th, 12); c.clip();
    c.fillStyle = P.head; c.fillRect(PAD, top, TW, RHt);
    [b.head, ...b.rows].forEach((vals, ri) => {
      const ry = top + ri * RHt, head = ri === 0;
      if (!head && b.hi !== undefined && ri - 1 < b.hi) { c.fillStyle = b.hiColor ?? 'rgba(61,123,255,.18)'; c.fillRect(PAD, ry, TW, RHt); }
      let off = 0;
      vals.forEach((v, i) => {
        const w = widths[i]; const bx = rtl ? W - PAD - off - w : PAD + off;
        c.fillStyle = head ? P.mut : i === 1 || i === vals.length - 1 ? P.fg : P.soft;
        c.font = `${head || i === 1 || i === vals.length - 1 ? 700 : 500} ${head ? 12 : 14}px ${family}`; c.textBaseline = 'middle';
        if (i === 1) txt(v, rtl ? bx + w - 8 : bx + 8, ry + RHt / 2 + 1, al, w - 16); else txt(v, bx + w / 2, ry + RHt / 2 + 1, 'center', w - 4);
        off += w;
      });
      if (!head) { c.fillStyle = P.line; c.fillRect(PAD, ry, TW, 1); }
    });
    c.restore(); c.lineWidth = 1; c.strokeStyle = P.border; rr(PAD, top, TW, th, 12); c.stroke();
  });
  if (opts.champ) { c.fillStyle = P.fg; c.font = `800 15px ${family}`; c.textBaseline = 'middle'; const cy = H - (opts.footer ? FOOT : 20) - 24; trophy(c, rtl ? W - PAD - 10 : PAD + 10, cy, 19); txt(opts.champ, rtl ? W - PAD - 30 : PAD + 30, cy, al, TW - 30); }
  if (opts.footer) { c.fillStyle = P.dim; c.font = `600 12px ${family}`; c.textBaseline = 'middle'; brandMark(c, W, H - 46, rtl, family); }
  c.textAlign = 'start';
  return cv;
}

/** Leaderboard: ranking + the score of every round. */
function ffaCanvas(br: Bracket, { title, lang, scale = 2 }: Opts): HTMLCanvasElement {
  const ar = lang === 'ar', R = br.fs ?? [], rows = ffaRows(br), ch = ffaChampion(br);
  const head = ['#', ar ? 'اللاعب' : 'Player', ...R.map((_, i) => (ar ? `ج${i + 1}` : `R${i + 1}`)), ar ? 'المجموع' : 'Total'];
  const rw = Math.max(40, Math.min(70, Math.floor(520 / Math.max(1, R.length))));
  return tableCanvas({ title, lang, scale, footer: true, sub: withOrg(br, ar, (ar ? 'لوحة صدارة' : 'Leaderboard') + (br.opts?.low ? (ar ? ' · الأقل أفضل' : ' · lower is better') : '')), champ: ch !== null ? br.players[ch] : undefined,
    blocks: [{ head, widths: [40, 0, ...R.map(() => rw), 80], hi: ch !== null ? 1 : undefined, rows: rows.map((r, i) => [String(i + 1), br.players[r.p], ...R.map((x) => x[r.p] || '–'), String(r.total)]) }] });
}

/** Groups: the tables of every group, then the knockout tree (if started) underneath. */
async function groupsBlob(br: Bracket, o: Opts): Promise<Blob> {
  const ar = o.lang === 'ar', adv = br.opts?.adv ?? 2;
  const blocks = (br.groups ?? []).map((_, g) => {
    const sb = groupSub(br, g), S = standings(sb);
    return { label: `${ar ? 'المجموعة' : 'GROUP'} ${groupLabel(g)}`, head: ['#', ar ? 'اللاعب' : 'Player', ar ? 'لعب' : 'P', ar ? 'فوز' : 'W', ar ? 'تعادل' : 'D', ar ? 'خسارة' : 'L', '+/−', ar ? 'نقاط' : 'Pts'], widths: [40, 0, 44, 44, 44, 44, 56, 58], hi: adv, hiColor: 'rgba(39,194,122,.16)',
      rows: S.map((s, i) => [String(i + 1), sb.players[s.p], String(s.played), String(s.w), String(s.d), String(s.l), `${s.gf - s.ga > 0 ? '+' : ''}${s.gf - s.ga}`, String(s.pts)]) };
  });
  const k = koSub(br), ch = champion(br);
  const top = tableCanvas({ title: o.title, lang: o.lang, scale: o.scale ?? 2, footer: !k, sub: withOrg(br, ar, ar ? 'مجموعات ثم إقصائيات' : 'Groups & knockout'), blocks, champ: !k && ch !== null ? br.players[ch] : undefined });
  if (!k) return canvasBlob(top);
  const tree = await treeCanvas(k, { ...o, title: ar ? 'الإقصائيات' : 'Knockout' });
  const W = Math.max(top.width, tree.width), H = top.height + tree.height;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!; c.fillStyle = P.bg; c.fillRect(0, 0, W, H);
  c.drawImage(top, ar ? W - top.width : 0, 0); c.drawImage(tree, ar ? W - tree.width : 0, top.height);
  return canvasBlob(cv);
}
export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** Shares the picture through the phone's share sheet when possible; otherwise shares/copies the link. */
export async function shareBracket(blob: Blob, title: string, url: string): Promise<'shared' | 'copied' | 'failed'> {
  const file = new File([blob], 'bracket.png', { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title, text: `${title}\n${noProto(url)}` }); return 'shared'; }
    if (navigator.share) { await navigator.share({ title, url }); return 'shared'; }
  } catch (e) { if ((e as Error).name === 'AbortError') return 'failed'; }
  try { await navigator.clipboard.writeText(noProto(url)); return 'copied'; } catch { return 'failed'; }
}
