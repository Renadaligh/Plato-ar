import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { getBoard, getDiscs, getSponsors, type SponsorsData, type Board, type Disc } from '../api';
import { ASSETS, BASE, CURSED_TRIES } from '../config';
import { previewing, useBirthday } from '../hooks';
import { ArrowDown, ArrowUpRight, BoardGrid, ChannelLink, ChevronLeft, ChevronRight, Countdown, DiscSpine, PixelArt, SignalPiece } from '../ui';

import { canvasBlob, CropControls, CropSurface, loadImage, usePhotoCrop } from '../PhotoCrop';

import redFramePreview from '../assets/fear-birthday-red.webp';
import blackFramePreview from '../assets/fear-birthday-black.webp';
import redFrameDownload from '../assets/fear-birthday-red.png';
import blackFrameDownload from '../assets/fear-birthday-black.png';
import finalBroadcastVideo from '../assets/final-broadcast.mp4';
import finalBroadcastPoster from '../assets/final-broadcast-poster.webp';

const PIECES = ['hero', 'discs', 'screen', 'frame'];
const BIO = ['Take', 'the pain,', 'ignite', 'it.'];

export default function Home() {
  const [found, setFound] = useState<string[]>([]);
  const find = (id: string) => setFound((f) => (f.includes(id) ? f : [...f, id]));
  const piece = (id: string) => <SignalPiece found={found.includes(id)} onFind={() => find(id)} />;

  return (
    <main className="page">
      <div className="scanlines" aria-hidden="true" />
      <header className="topbar">
        <div className="topbar__live"><span className="dot blink" /> CH 14 · Live</div>
        <div className="topbar__right">
          <span className={found.length === 4 ? 'text-green' : ''}>SIGNAL {found.length}/4</span>
          <span className="text-red">REC ● 14.12.2026</span>
        </div>
      </header>

      <Hero piece={piece('hero')} />
      <DiscSection piece={piece('discs')} />
      <SharedScreenSection piece={piece('screen')} />
      <FrameSection piece={piece('frame')} />
      <SponsorsSection />
      <FinalBroadcast found={found} onRevealAll={() => setFound(PIECES)} />

      <footer className="footer">Broadcast made for Fear · 14.12.2026 · Do not adjust your set.</footer>
    </main>
  );
}

// ── 1. Hero ─────────────────────────────────────────────────
function Hero({ piece }: { piece: ReactNode }) {
  return (
    <section className="hero">
      {piece}
      <div className="hero__text">
        <div className="eyebrow muted">// incoming transmission</div>
        <h1 className="hero__title glitch">Mr.<br /><span className="text-red">Watcher.</span></h1>
        <p className="hero__lead">He sees everything. Stay tuned, and don't change the channel… yet.</p>
        <Countdown />
      </div>
      <div className="hero__art flicker">
        <img src={`${ASSETS}/tvhead.webp`} alt="A figure in a dark suit with an old TV for a head and glowing red eyes" />
        <div className="glitch-bar glitch-bar--a" /><div className="glitch-bar glitch-bar--b" /><div className="glitch-bar glitch-bar--c" />
        <div className="hero__name glitch">FEAR</div>
        <div className="hero__tag">SIGNAL ▮▮▮▯ CH14</div>
      </div>
    </section>
  );
}

// ── 2. Discs: rack + Watcher broadcast ──────────────────────
type Phase = 'idle' | 'tuning' | 'static' | 'error' | 'play';
type WatcherSpot = 'antenna' | 'knob' | 'tie' | 'body';
// iOS hides native scrollbars until a swipe. Keep an independent, visible
// indicator inside the tilted CRT, without taking space away from the message.
function WatcherDiscContent({ disc, hasArt, hasMsg }: { disc: Disc; hasArt: boolean; hasMsg: boolean }) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [metrics, setMetrics] = useState({ overflow: false, more: false, thumb: 100, position: 0 });
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const max = Math.max(0, el.scrollHeight - el.clientHeight);
      const overflow = max > 2;
      const offset = Math.min(max, Math.max(0, el.scrollTop));
      const thumb = overflow ? Math.max(12, Math.min(100, el.clientHeight / el.scrollHeight * 100)) : 100;
      const position = overflow ? offset / max * (100 - thumb) : 0;
      const next = { overflow, more: overflow && max - offset > 2, thumb, position };
      setMetrics(old => old.overflow === next.overflow && old.more === next.more && Math.abs(old.thumb - next.thumb) < .05 && Math.abs(old.position - next.position) < .05 ? old : next);
    };
    el.scrollTop = 0;
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    el.addEventListener('load', measure, true);
    el.addEventListener('error', measure, true);
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(el);
    Array.from(el.children).forEach(child => observer?.observe(child));
    document.fonts?.ready.then(measure);
    return () => {
      active = false;
      observer?.disconnect();
      el.removeEventListener('scroll', measure);
      el.removeEventListener('load', measure, true);
      el.removeEventListener('error', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [disc]);
  const scrollMore = () => {
    const el = contentRef.current;
    if (el) el.scrollBy({ top: el.clientHeight * .7, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  return <>
    <div ref={contentRef} className={`watcher-content ${hasArt ? 'has-art' : ''} ${hasMsg ? 'has-message' : ''}`} tabIndex={0} aria-label={`Message from ${disc.name}`}>
      {disc.photo ? <img src={disc.photo} className="watcher-photo" alt={`Photo from ${disc.name}`} /> : hasArt ? <PixelArt pixels={disc.pixels} className="watcher-pixels" /> : null}
      {hasMsg && <div className="watcher-message">{disc.message}</div>}
      <div className="watcher-author">— {disc.name}</div>
    </div>
    {metrics.overflow && <div className="watcher-scroll-track" aria-hidden="true"><span style={{ height: `${metrics.thumb}%`, top: `${metrics.position}%` }} /></div>}
    {metrics.more && <>
      <div className="watcher-scroll-fade" aria-hidden="true" />
      <button type="button" className="watcher-scroll-more" onClick={scrollMore} aria-label="Scroll to read more"><svg viewBox="0 0 16 10" fill="none" aria-hidden="true"><path d="M2 2l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
    </>}
  </>;
}

function DiscSection({ piece }: { piece: ReactNode }) {
  const [discs, setDiscs] = useState<Disc[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState<Disc | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [hits, setHits] = useState(0);
  const [burst, setBurst] = useState(0);
  const [dial, setDial] = useState(0);
  const [frequency, setFrequency] = useState('');
  const [secret, setSecret] = useState<WatcherSpot | null>(null);
  const shelfRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);
  const spineRefs = useRef<Record<string, HTMLElement | null>>({});
  const timers = useRef<number[]>([]);
  const secretTimer = useRef<number | undefined>(undefined);
  const bodyHits = useRef(0);
  const busy = phase === 'tuning' || phase === 'static';

  useEffect(() => { getDiscs().then(setDiscs).catch(() => undefined).finally(() => setLoaded(true)); }, []);
  useEffect(() => () => { timers.current.forEach(clearTimeout); clearTimeout(secretTimer.current); }, []);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? discs.filter((d) => d.name.toLowerCase().includes(q)) : discs;
  }, [discs, query]);
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const cancel = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const clearSecret = () => { clearTimeout(secretTimer.current); setSecret(null); };
  const reveal = (disc: Disc) => {
    setSel(disc); setHits(0); setPhase('static');
    later(() => setPhase(disc.cursed ? 'error' : 'play'), reduced() ? 60 : 480);
  };
  const focusSpine = (disc: Disc) => {
    const shelf = shelfRef.current, spine = spineRefs.current[disc.id];
    if (!shelf || !spine) return;
    const a = shelf.getBoundingClientRect(), b = spine.getBoundingClientRect();
    if (b.left < a.left || b.right > a.right) shelf.scrollBy({ left: b.left - a.left - a.width / 2 + b.width / 2, behavior: reduced() ? 'auto' : 'smooth' });
    if (b.top < a.top || b.bottom > a.bottom) shelf.scrollBy({ top: b.top - a.top - a.height / 2 + b.height / 2, behavior: reduced() ? 'auto' : 'smooth' });
  };
  const play = (disc: Disc, fromShelf = false) => {
    cancel(); clearSecret(); reveal(disc); focusSpine(disc);
    if (fromShelf && window.matchMedia('(max-width: 760px)').matches) {
      const player = playerRef.current;
      if (player && player.getBoundingClientRect().top < 60) player.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    }
  };
  const random = () => {
    if (!discs.length || busy) return;
    cancel(); clearSecret(); setQuery(''); setHits(0);
    const pool = discs.length > 1 ? discs.filter(d => d.id !== sel?.id) : discs;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setBurst(n => n + 1); setDial(n => n + 1);
    if (reduced()) { reveal(pick); later(() => focusSpine(pick), 100); return; }
    setPhase('tuning');
    // Faster at first, then slow down as the tuner locks onto a real disc. Only show names
    // during the search, so cursed discs still require their original FORCE PLAY sequence.
    [0, 100, 220, 370, 560, 800].forEach((ms, i) => later(() => {
      const candidate = i === 5 ? pick : discs[Math.floor(Math.random() * discs.length)];
      setSel(candidate); setFrequency((88 + Math.random() * 20).toFixed(1));
    }, ms));
    later(() => { reveal(pick); focusSpine(pick); }, 1060);
  };
  const forcePlay = () => {
    cancel(); clearSecret(); const n = hits + 1; setHits(n); setPhase('static');
    later(() => setPhase(n >= CURSED_TRIES ? 'play' : 'error'), reduced() ? 60 : 480);
  };
  const interact = (spot: WatcherSpot) => {
    if (busy) return;
    if (spot === 'body') { bodyHits.current += 1; if (bodyHits.current < 3) return; bodyHits.current = 0; }
    clearTimeout(secretTimer.current); setSecret(spot);
    secretTimer.current = window.setTimeout(() => setSecret(null), spot === 'tie' || spot === 'body' ? 2400 : 850);
  };
  const scrollShelf = (dir: number) => {
    const el = shelfRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * .8, behavior: reduced() ? 'auto' : 'smooth' });
  };
  const step = (dir: number) => {
    if (!discs.length || busy) return;
    const i = discs.findIndex(d => d.id === sel?.id);
    const next = i < 0 ? (dir > 0 ? 0 : discs.length - 1) : (i + dir + discs.length) % discs.length;
    setQuery(''); play(discs[next]); later(() => focusSpine(discs[next]), 80);
  };
  const hasArt = !!sel && (!!sel.photo || sel.pixels.some(Boolean));
  const hasMsg = !!sel?.message.trim();
  const signal = phase === 'tuning' ? 'TUNING FREQUENCY' : phase === 'static' ? 'SIGNAL INTERCEPTED' : phase === 'error' ? 'READ ERROR' : phase === 'play' ? 'ON AIR' : 'STANDBY';

  return (
    <section id="discs" className="section">
      {piece}
      <div className="container">
        <div className="section__head">
          <div>
            <div className="eyebrow">01 · Broadcast discs</div>
            <h2 className="h2">Signals for Fear</h2>
            <p className="lead">Every message, photo and memory is a disc. Select a signal from the rack — he remembers everything.</p>
          </div>
          <ChannelLink to={`${BASE}/burn`} ch="02" label="DISC STUDIO" className="btn btn--red">Burn your disc<ArrowUpRight /></ChannelLink>
        </div>
        <div className="watcher-layout">
          <div className="rack watcher-rack">
            <div className="rack__head">
              <div className="rack__count">The rack · <span className="text-green">{shown.length} / {discs.length} discs</span></div>
              <label className="field-inline"><span>FIND</span><input type="text" placeholder="a name" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            </div>
            <div className="shelf" ref={shelfRef}>
              {shown.map(d => <DiscSpine key={d.id} disc={d} active={sel?.id === d.id} onClick={() => play(d, true)} refCb={el => { spineRefs.current[d.id] = el; }} />)}
            </div>
            {shown.length === 0 && loaded && <div className="empty">{discs.length === 0 ? 'The rack is empty. Burn the first disc!' : 'No disc with that name… yet.'}</div>}
            <div className="shelf-arrows">
              <button type="button" className="btn-square" onClick={() => scrollShelf(-1)} aria-label="Scroll shelf left"><ChevronLeft /></button>
              <button type="button" className="btn-square" onClick={() => scrollShelf(1)} aria-label="Scroll shelf right"><ChevronRight /></button>
            </div>
          </div>
          <div className="watcher-player" ref={playerRef}>
            <div className="watcher-portrait">
              <img className="watcher-portrait__image" src={`${ASSETS}/disc-watcher.webp`} width="1122" height="1402" alt="Mr. Watcher tuning an old red television" loading="lazy" />
              <div className={`watcher-glass ${secret === 'knob' ? 'watcher-glass--shift' : ''}`}>
                <div className="watcher-viewport">
                  {phase === 'idle' && <div className="watcher-center"><div className="watcher-standby">AWAITING<br />TRANSMISSION<span className="blink">_</span></div><div className="watcher-hint">Select a disc</div></div>}
                  {phase === 'tuning' && <div className="watcher-center watcher-tuning"><div className="watcher-hint">SEARCHING THE AIRWAVES</div><div className="watcher-standby">{frequency || '88.0'} <small>MHz</small></div><div className="watcher-hint">{sel?.name || 'Scanning…'}</div><div className="watcher-wave" /></div>}
                  {phase === 'static' && <div className="watcher-tuned"><span>SIGNAL INTERCEPTED</span></div>}
                  {phase === 'error' && <div className="watcher-center"><div className="watcher-error">DISC READ ERROR</div><div className="watcher-hint">Something doesn't want this played. ({hits}/{CURSED_TRIES})</div><button type="button" className="watcher-force" onClick={forcePlay}>FORCE PLAY</button></div>}
                  {phase === 'play' && sel && <WatcherDiscContent key={sel.id} disc={sel} hasArt={hasArt} hasMsg={hasMsg} />}
                </div>
                <div className="watcher-scanlines" aria-hidden="true" />
                {(phase === 'static' || secret === 'antenna') && <div className="watcher-interference" aria-hidden="true" />}
                {(secret === 'tie' || secret === 'body') && <div className="watcher-secret" role="status">{secret === 'tie' ? 'CLASSIFIED // YOU FOUND IT.' : "I KNOW WHAT YOU’RE DOING."}</div>}
              </div>
              <button type="button" className="watcher-hotspot watcher-hotspot--antenna" aria-label="Adjust the antenna" onClick={() => interact('antenna')} />
              <button type="button" className="watcher-hotspot watcher-hotspot--knob" aria-label="Turn the television knob" onClick={() => interact('knob')} />
              <button type="button" className="watcher-hotspot watcher-hotspot--tie" aria-label="Inspect the tie" onClick={() => interact('tie')} />
              <button type="button" className="watcher-hotspot watcher-hotspot--body" aria-label="Tap Mr. Watcher" onClick={() => interact('body')} />
            </div>
            <div className="watcher-console">
              <div className="watcher-controls">
                <button type="button" className="btn-square" aria-label="Previous disc" disabled={!discs.length || busy} onClick={() => step(-1)}><ChevronLeft /></button>
                <div className="watcher-random-wrap">
                  {burst > 0 && <div key={burst} className="watcher-burst" aria-hidden="true">
                    <i className="watcher-pulse" /><i className="watcher-pulse watcher-pulse--second" />
                    {Array.from({ length: 14 }, (_, i) => {
                      const angle = (-170 + i * 23) * Math.PI / 180, distance = 44 + (i % 4) * 16;
                      return <i key={i} className="watcher-fragment" style={{ '--dx': `${Math.cos(angle) * distance}px`, '--dy': `${Math.sin(angle) * distance}px`, '--turn': `${i * 39}deg`, '--delay': `${(i % 4) * 30}ms` } as CSSProperties} />;
                    })}
                  </div>}
                  <button type="button" className="watcher-random" disabled={!discs.length || busy} onClick={random} aria-label="Play a random disc">
                    <span className="watcher-dial-ring"><span className="watcher-dial" style={{ transform: `rotate(${dial * 765 - 35}deg)` }} /></span><span>RANDOM</span>
                  </button>
                </div>
                <button type="button" className="btn-square" aria-label="Next disc" disabled={!discs.length || busy} onClick={() => step(1)}><ChevronRight /></button>
              </div>
              <div className="watcher-status" role="status"><span className="watcher-status-dot" />{signal}{sel && phase !== 'tuning' ? ` · ${discs.findIndex(d => d.id === sel.id) + 1}/${discs.length}` : ''}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── 3. Shared screen preview ────────────────────────────────
function SharedScreenSection({ piece }: { piece: ReactNode }) {
  const isBday = useBirthday();
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => { getBoard(previewing()).then(setBoard).catch(() => undefined); }, []);
  const pct = board ? Math.round((board.done / board.total) * 100) : 0;

  return (
    <section className="section section--alt">
      {piece}
      <div className="container split">
        <div className="split__text">
          <div className="eyebrow">02 · The shared screen</div>
          {isBday ? (
            <>
              <h2 className="h2">Painted for you</h2>
              <p className="vt big-line">From all of us.</p>
            </>
          ) : (
            <>
              <h2 className="h2">Paint it together</h2>
              <p className="lead">Every pixel has a number, and every number is a colour. Restore the picture together before the 14th. Nobody knows what it is until it's done.</p>
              <div className="vt text-green progress-line">{pct}% restored</div>
              <ChannelLink to={`${BASE}/paint`} ch="03" label="THE SHARED SCREEN" className="btn btn--green">Paint the screen<ArrowUpRight /></ChannelLink>
            </>
          )}
        </div>
        <div className="mini-tv">
          <div className="mini-tv__screen">
            {board && <BoardGrid cells={board.cells} />}
            <div className="scanlines scanlines--local" />
            <div className="mini-tv__tag"><span className="blink">●</span> LIVE</div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── 4. Frame ────────────────────────────────────────────────
function FrameSection({ piece }: { piece: ReactNode }) {
  const [black, setBlack] = useState(false);
  const crop = usePhotoCrop(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const download = async (isBlack: boolean) => {
    if (exporting || !crop.image) return;
    setExporting(true); setExportError('');
    try {
      const frame = await loadImage(isBlack ? blackFrameDownload : redFrameDownload);
      const size = 2048, inset = size * .11, diameter = size - inset * 2;
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.save(); ctx.beginPath(); ctx.arc(size / 2, size / 2, diameter / 2, 0, Math.PI * 2); ctx.clip();
      crop.draw(ctx, inset, inset, diameter, diameter); ctx.restore();
      ctx.drawImage(frame, 0, 0, size, size);
      const blob = await canvasBlob(canvas, 'image/png');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `fear-birthday-${isBlack ? 'black' : 'red'}-profile.png`;
      document.body.appendChild(a); a.click(); a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch { setExportError('Could not download the framed photo. Please try again.'); }
    finally { setExporting(false); }
  };
  return (
    <section className="section section--alt">
      {piece}
      <div className="container split split--center">
        <div className="frame-gallery">
          <div className="frame-gallery__preview">
            {crop.image ? <CropSurface crop={crop} className="frame-crop" /> : <div className="frame-gallery__placeholder" aria-hidden="true">[your pfp]</div>}
            <img className={!black ? 'is-visible' : ''} src={redFramePreview} onError={e => { if (e.currentTarget.src !== new URL(redFrameDownload, document.baseURI).href) e.currentTarget.src = redFrameDownload; }} alt={!black ? 'Red birthday frame' : ''} aria-hidden={black} width="2048" height="2048" loading="lazy" />
            <img className={black ? 'is-visible' : ''} src={blackFramePreview} onError={e => { if (e.currentTarget.src !== new URL(blackFrameDownload, document.baseURI).href) e.currentTarget.src = blackFrameDownload; }} alt={black ? 'Black birthday frame' : ''} aria-hidden={!black} width="2048" height="2048" loading="lazy" />
          </div>
          <div className="frame-gallery__toggle">
            <span className={!black ? 'is-active' : ''}>RED</span>
            <button type="button" role="switch" aria-checked={black} aria-label="Show Black frame" className={`frame-switch ${black ? 'is-glitch' : ''}`} onClick={() => setBlack(v => !v)}><span /></button>
            <span className={black ? 'is-active' : ''}>BLACK</span>
          </div>
          <CropControls crop={crop} />
        </div>
        <div className="split__text">
          <div className="eyebrow">04 · The frame</div>
          <h2 className="h2">Glitch your profile picture</h2>
          <p className="lead">Two frames, one broadcast. Add your photo and adjust its crop, or download either transparent frame. Sized for Plato's round profile picture.</p>
          <div className="frame-gallery__downloads">
            {crop.image ? <>
              <button type="button" disabled={exporting || crop.loading} onClick={() => void download(false)} className="btn btn--outline-red">Download Red<ArrowDown /></button>
              <button type="button" disabled={exporting || crop.loading} onClick={() => void download(true)} className="btn btn--ghost">Download Black<ArrowDown /></button>
            </> : <>
              <a href={redFrameDownload} download="fear-birthday-red.png" className="btn btn--outline-red">Download Red<ArrowDown /></a>
              <a href={blackFrameDownload} download="fear-birthday-black.png" className="btn btn--ghost">Download Black<ArrowDown /></a>
            </>}
          </div>
          {exportError && <div className="form-error" role="alert">{exportError}</div>}
        </div>
      </div>
    </section>
  );
}

function SponsorsSection() {
  const [data, setData] = useState<SponsorsData | null>(null);
  useEffect(() => { getSponsors().then(setData).catch(() => undefined); }, []);
  if (!data || data.list.length === 0) return null;
  const fmt = (n: number) => n.toLocaleString('en-US');
  return (
    <section className="section section--alt">
      <div className="container split">
        <div className="split__text">
          <div className="eyebrow">05 · Sponsors</div>
          <h2 className="h2">Signal hijackers.</h2>
          <p className="lead">Pips amounts have been converted to Coins.</p>
        </div>
        <div className="sponsors">
          <div className="sponsors__screen">
            <div className="scanlines scanlines--local" />
            <div className="sponsors__top"><span><span className="blink">●</span> COMMERCIAL BREAK</span><span className="text-green">CH 14</span></div>
            <div className="sponsors__cols"><span>SPONSOR</span><span>{data.unit.toUpperCase()}</span></div>
            <ol className="sponsors__list">
              {data.list.map((s, i) => (
                <li key={s.id} className="sponsors__row">
                  <span className="sponsors__rank">#{String(i + 1).padStart(2, '0')}</span>
                  <span className="sponsors__name">{s.name}</span>
                  <span className="sponsors__amount">{fmt(s.amount)} <small>{data.unit}</small></span>
                </li>
              ))}
            </ol>
            <div className="sponsors__total"><span>Total loot</span><span className="sponsors__total-num">{fmt(data.total)} <small>{data.unit}</small></span></div>
            <div className="sponsors__bye">Couldn't have aired without you ♡</div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── 6. Final broadcast (signal hunt) ────────────────────────
function FinalBroadcastFilm() {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const syncPlayback = () => {
      if (visible && !motion.matches && !document.hidden) {
        video.muted = true;
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    }, { threshold: 0.15 });
    observer.observe(video);
    motion.addEventListener('change', syncPlayback);
    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', syncPlayback);
      document.removeEventListener('visibilitychange', syncPlayback);
      video.pause();
    };
  }, []);
  return (
    <div className="final__film" aria-hidden="true">
      <video ref={videoRef} src={finalBroadcastVideo} poster={finalBroadcastPoster}
        muted loop playsInline preload="none" width={1280} height={720} disablePictureInPicture />
    </div>
  );
}

function FinalBroadcast({ found, onRevealAll }: { found: string[]; onRevealAll: () => void }) {
  const [revealed, setRevealed] = useState(false);
  const all = found.length >= 4;
  return (
    <section className={`section final ${revealed ? 'final--on' : ''}`}>
      <div className="container center">
        <div className="eyebrow">06 · Final broadcast</div>
        {revealed ? (
          <>
            <h2 className="final__title">Signal<br /><span className="text-green">restored.</span></h2>
            <p className="vt final__line">We see you too, Mr. Watcher.</p>
          </>
        ) : (
          <>
            <h2 className="final__title glitch text-red">He's<br />watching.</h2>
            <FinalBroadcastFilm />
            <p className="lead center-block">The signal is broken. Four pieces are hidden somewhere on this page. Find them all to restore the broadcast.</p>
          </>
        )}
        <div className="look-for">Look for this <span className="frag" aria-hidden="true" /> · it can be anywhere</div>
        <div className="tiles">
          {BIO.map((w, i) => (
            <div key={w} className={`tile ${found.length > i ? 'is-on' : ''}`}>
              {found.length > i ? <span className="tile__word">{w}</span> : (<><div className="static tv__noise tv__noise--dim" /><span className="tile__lost">NO SIGNAL</span></>)}
            </div>
          ))}
        </div>
        <button type="button" className={`btn ${all ? 'btn--red' : 'btn--locked'}`} disabled={!all} onClick={() => setRevealed((r) => !r)}>
          {revealed ? 'Rewind ↺' : all ? 'Restore the broadcast' : `Signal ${found.length}/4 · keep looking`}
        </button>
        {import.meta.env.DEV && <div><button type="button" className="link-btn" onClick={onRevealAll}>[dev only] reveal all pieces</button></div>}
      </div>
    </section>
  );
}
