import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { getBoard, getDiscs, getSponsors, type SponsorsData, type Board, type Disc } from '../api';
import { ASSETS, BASE, CURSED_TRIES } from '../config';
import { previewing, useBirthday } from '../hooks';
import { ArrowDown, ArrowUpRight, BoardGrid, ChannelLink, ChevronLeft, ChevronRight, Countdown, DiscSpine, PixelArt, RoundDisc, SignalPiece } from '../ui';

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
        <div className="topbar__live"><span className="dot blink" /> CH 15 · Live</div>
        <div className="topbar__right">
          <span className={found.length === 4 ? 'text-green' : ''}>SIGNAL {found.length}/4</span>
          <span className="text-red">REC ● 15.12.2026</span>
        </div>
      </header>

      <Hero piece={piece('hero')} />
      <DiscSection piece={piece('discs')} />
      <SharedScreenSection piece={piece('screen')} />
      <FrameSection piece={piece('frame')} />
      <SponsorsSection />
      <FinalBroadcast found={found} onRevealAll={() => setFound(PIECES)} />

      <footer className="footer">Broadcast made for Fear · 15.12.2026 · Do not adjust your set.</footer>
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
        <div className="hero__tag">SIGNAL ▮▮▮▯ CH15</div>
      </div>
    </section>
  );
}

// ── 2. Discs: rack + player ─────────────────────────────────
type Phase = 'idle' | 'static' | 'error' | 'play';
interface Flight { disc: Disc; size: number; l0: number; t0: number; l1: number; t1: number; stage: 'fly0' | 'fly1' | 'insert' }
function DiscSection({ piece }: { piece: ReactNode }) {
  const [discs, setDiscs] = useState<Disc[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState<Disc | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [hits, setHits] = useState(0);
  const [flight, setFlight] = useState<Flight | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const slotRef = useRef<HTMLDivElement | null>(null);
  const shelfRef = useRef<HTMLDivElement | null>(null);
  const spineRefs = useRef<Record<string, HTMLElement | null>>({});
  const timers = useRef<number[]>([]);

  useEffect(() => { getDiscs().then(setDiscs).catch(() => undefined).finally(() => setLoaded(true)); }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? discs.filter((d) => d.name.toLowerCase().includes(q)) : discs;
  }, [discs, query]);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const play = useCallback((disc: Disc) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setSel(disc);
    setHits(0);
    setPhase('idle');
    const from = spineRefs.current[disc.id];
    const sec = sectionRef.current;
    const slot = slotRef.current;
    if (from && sec && slot) {
      const sr = sec.getBoundingClientRect();
      const a = from.getBoundingClientRect();
      const s = slot.getBoundingClientRect();
      const size = s.width;
      setFlight({
        disc, size, stage: 'fly0',
        l0: a.left - sr.left + a.width / 2 - size / 2, t0: a.top - sr.top + a.height / 2 - size / 2,
        l1: s.left - sr.left, t1: s.top - sr.top - size * 0.94,
      });
      requestAnimationFrame(() => requestAnimationFrame(() => setFlight((f) => (f ? { ...f, stage: 'fly1' } : f))));
      later(() => { setFlight((f) => (f ? { ...f, stage: 'insert' } : f)); setPhase('static'); }, 800);
      later(() => { setFlight(null); setPhase(disc.cursed ? 'error' : 'play'); }, 1400);
    } else {
      setPhase('static');
      later(() => setPhase(disc.cursed ? 'error' : 'play'), 600);
    }
  }, []);

  const forcePlay = () => {
    const n = hits + 1;
    setHits(n);
    setPhase('static');
    later(() => setPhase(n >= CURSED_TRIES ? 'play' : 'error'), 600);
  };

  const scrollShelf = (dir: number) => {
    const el = shelfRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  const fly = flight && (flight.stage === 'fly0' || flight.stage === 'fly1');
  const go = flight?.stage === 'fly1';

  return (
    <section id="discs" className="section" ref={sectionRef}>
      {piece}
      {fly && (
        <RoundDisc
          label={flight.disc.label} pixels={flight.disc.pixels} photo={flight.disc.photo} name={flight.disc.name}
          className="flying-disc"
          style={{
            width: flight.size, height: flight.size,
            left: go ? flight.l1 : flight.l0, top: go ? flight.t1 : flight.t0,
            transform: `scale(${go ? 1 : 0.2}) rotate(${go ? 0 : -90}deg)`, opacity: go ? 1 : 0.4,
            transition: go ? 'left .75s cubic-bezier(.3,.6,.3,1), top .75s cubic-bezier(.5,0,.4,1), transform .75s ease-out, opacity .3s' : 'none',
          }}
        />
      )}
      <div className="container">
        <div className="section__head">
          <div>
            <div className="eyebrow">01 · Broadcast discs</div>
            <h2 className="h2">Signals for Fear</h2>
            <p className="lead">Every message, photo and memory is a disc. Pick one from the rack and put it in the player — he remembers everything.</p>
          </div>
          <ChannelLink to={`${BASE}/burn`} ch="02" label="DISC STUDIO" className="btn btn--red">Burn your disc<ArrowUpRight /></ChannelLink>
        </div>

        <div className="rack">
          <div className="rack__head">
            <div className="rack__count">The rack · <span className="text-green">{shown.length} / {discs.length} discs</span></div>
            <label className="field-inline">
              <span>FIND</span>
              <input type="text" placeholder="a name" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          <div className="shelf" ref={shelfRef}>
            {shown.map((d) => (
              <DiscSpine key={d.id} disc={d} active={sel?.id === d.id} onClick={() => play(d)} refCb={(el) => { spineRefs.current[d.id] = el; }} />
            ))}
          </div>
          {shown.length === 0 && loaded && <div className="empty">{discs.length === 0 ? 'The rack is empty. Burn the first disc!' : 'No disc with that name… yet.'}</div>}
          <div className="shelf-arrows">
            <button type="button" className="btn-square" onClick={() => scrollShelf(-1)} aria-label="Scroll shelf left"><ChevronLeft /></button>
            <button type="button" className="btn-square" onClick={() => scrollShelf(1)} aria-label="Scroll shelf right"><ChevronRight /></button>
          </div>
        </div>

        <div className="player">
          <button type="button" className="btn btn--ghost-red" disabled={!discs.length} onClick={() => discs.length && play(discs[Math.floor(Math.random() * discs.length)])}>▶ Play a random disc</button>
          <div className="tv">
            <div className="tv__screen">
              {phase === 'idle' && (
                <div className="tv__center"><div className="tv__insert blink">INSERT DISC</div><div className="muted small">Choose a disc from the rack</div></div>
              )}
              {phase === 'static' && <div className="static tv__noise" />}
              {phase === 'error' && (
                <>
                  <div className="static tv__noise tv__noise--dim" />
                  <div className="tv__center">
                    <div className="tv__error">Disc read error</div>
                    <div className="tv__error-sub">Something doesn't want this played. ({hits}/{CURSED_TRIES})</div>
                    <button type="button" className="btn btn--red btn--small" onClick={forcePlay}>FORCE PLAY</button>
                  </div>
                </>
              )}
              {phase === 'play' && sel && (() => {
                const hasArt = !!sel.photo || sel.pixels.some(Boolean);
                const hasMsg = !!sel.message.trim();
                // No message to make room for → the art fills the screen instead of leaving an empty
                // gap where a caption would have sat.
                return (
                  <div className="tv__center tv__center--play">
                    {sel.photo ? (
                      <img src={sel.photo} alt="" className={hasMsg ? 'tv__photo' : 'tv__photo tv__photo--full'} />
                    ) : hasArt ? (
                      <PixelArt pixels={sel.pixels} className={hasMsg ? 'tv__art' : 'tv__art tv__art--full'} />
                    ) : null}
                    {hasMsg && (
                      <div className={hasArt ? 'tv__subtitle' : 'tv__subtitle tv__subtitle--solo'}>
                        <div className="tv__msg">{sel.message}</div><div className="muted small">— {sel.name}</div>
                      </div>
                    )}
                  </div>
                );
              })()}
              <div className="scanlines scanlines--local" />
            </div>
            <div className="tv__controls">
              <div className="tv__knobs"><span /><span /></div>
              <div className="tv__grille" />
              <div className="text-green vt">CH15</div>
            </div>
          </div>
          <div className="deck">
            <div className="deck__slot" ref={slotRef} />
            {flight?.stage === 'insert' && (
              <div className="deck__clip" aria-hidden="true">
                <RoundDisc label={flight.disc.label} pixels={flight.disc.pixels} photo={flight.disc.photo} name={flight.disc.name} className="inserting-disc" />
              </div>
            )}
            <div className="deck__status">
              <span className={`deck__spin ${phase !== 'idle' ? 'spin' : ''}`} />
              {phase === 'idle' ? 'EMPTY' : phase === 'play' ? 'PLAYING' : 'READING…'}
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
              <p className="lead">Every pixel has a number, and every number is a colour. Restore the picture together before the 15th. Nobody knows what it is until it's done.</p>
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
  const [haveFrame, setHaveFrame] = useState<boolean | null>(null);
  useEffect(() => { fetch(`${ASSETS}/frame.png`, { method: 'HEAD' }).then((r) => setHaveFrame(r.ok && (r.headers.get('content-type') ?? '').startsWith('image/'))).catch(() => setHaveFrame(false)); }, []);
  return (
    <section className="section section--alt">
      {piece}
      <div className="container split split--center">
        <div className="frame-demo">
          <div className="frame-demo__ring frame-demo__ring--red" />
          <div className="frame-demo__ring frame-demo__ring--green" />
          <div className="frame-demo__inner">[your pfp]</div>
          <div className="frame-demo__bar glitch-shake" style={{ left: '-4%', top: '23%', width: '40%', height: 12, background: '#ff2a2a' }} />
          <div className="frame-demo__bar glitch-shake" style={{ right: '-4%', top: '39%', width: '32%', height: 7, background: '#7cff3a' }} />
          <div className="frame-demo__bar glitch-shake" style={{ left: '-2%', bottom: '27%', width: '24%', height: 18, background: '#ece4da', opacity: 0.85 }} />
          <div className="frame-demo__top"><span>HAPPY BIRTHDAY <span className="text-red">FEAR</span></span></div>
          <div className="frame-demo__bottom"><span>◉ REC 15.12</span></div>
        </div>
        <div className="split__text">
          <div className="eyebrow">04 · The frame</div>
          <h2 className="h2">Glitch your profile picture</h2>
          <p className="lead">A red-static frame for everyone to wear on the day. Sized for Plato's round profile picture.</p>
          {haveFrame === false
            ? <button type="button" className="btn btn--outline-green" disabled>Frame coming soon</button>
            : <a href={`${ASSETS}/frame.png`} download="fear-birthday-frame.png" className="btn btn--outline-green">Download frame<ArrowDown /></a>}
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
  const one = data.unit.toLowerCase().replace(/s$/, '');
  return (
    <section className="section section--alt">
      <div className="container split">
        <div className="split__text">
          <div className="eyebrow">05 · Sponsors</div>
          <h2 className="h2">Signal hijackers.</h2>
          <p className="lead">Every {one} kept the signal on.</p>
        </div>
        <div className="sponsors">
          <div className="sponsors__screen">
            <div className="scanlines scanlines--local" />
            <div className="sponsors__top"><span><span className="blink">●</span> COMMERCIAL BREAK</span><span className="text-green">CH 15</span></div>
            <div className="sponsors__cols"><span>SPONSOR</span><span>{data.unit.toUpperCase()}</span></div>
            <ol className="sponsors__list">
              {data.list.map((s, i) => (
                <li key={s.id} className="sponsors__row">
                  <span className="sponsors__rank">#{String(i + 1).padStart(2, '0')}</span>
                  <span className="sponsors__name">{s.name}</span>
                  <span className="sponsors__amount">{fmt(s.amount)}</span>
                </li>
              ))}
            </ol>
            <div className="sponsors__total"><span>Total loot</span><span className="sponsors__total-num">{fmt(data.total)}</span></div>
            <div className="sponsors__bye">Couldn't have aired without you lot ♡</div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── 6. Final broadcast (signal hunt) ────────────────────────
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
