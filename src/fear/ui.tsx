import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { go } from '../hooks/nav';
import { BIRTHDAY, BOARD_COLORS, BOARD_W, DISC_GRID, LEGACY_DISC_GRID, DRAW_PALETTE } from './config';
import { useNow } from './hooks';

// ── icons ──
const base = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'square' as const, 'aria-hidden': true };
export const ArrowUpRight = () => <svg className="icon" viewBox="0 0 24 24" strokeWidth="3.2" {...base}><path d="M6 18 L18 6 M9 6 H18 V15" /></svg>;
export const ArrowDown = () => <svg className="icon" viewBox="0 0 24 24" strokeWidth="3.2" {...base}><path d="M12 3 V20 M5 13 L12 20 L19 13" /></svg>;
export const ChevronLeft = () => <svg className="icon" viewBox="0 0 24 24" strokeWidth="3" {...base}><path d="M15 5 L8 12 L15 19" /></svg>;
export const ChevronRight = () => <svg className="icon" viewBox="0 0 24 24" strokeWidth="3" {...base}><path d="M9 5 L16 12 L9 19" /></svg>;
export const Expand = () => <svg className="icon" viewBox="0 0 24 24" strokeWidth="2.4" {...base}><path d="M14 4 H20 V10 M20 4 L13 11 M10 20 H4 V14 M4 20 L11 13" /></svg>;
export const Lock = () => <svg className="icon" viewBox="0 0 24 24" strokeWidth="2.4" {...base}><rect x="5" y="11" width="14" height="10" /><path d="M8 11 V7 a4 4 0 0 1 8 0 V11" /></svg>;
export const PlayIcon = () => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 L19 12 L7 20 Z" fill="currentColor" /></svg>;
export const PauseIcon = () => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" fill="currentColor" /><rect x="13.5" y="4" width="4.5" height="16" fill="currentColor" /></svg>;
export const Back10Icon = () => <svg className="icon" viewBox="0 0 24 24" strokeWidth="2.2" {...base}><path d="M4 9 A9 9 0 1 1 3 15" /><path d="M2 6 V10 H6" /></svg>;
export const Fwd10Icon = () => <svg className="icon" viewBox="0 0 24 24" strokeWidth="2.2" {...base}><path d="M20 9 A9 9 0 1 0 21 15" /><path d="M22 6 V10 H18" /></svg>;
export const Close = () => <svg className="icon" viewBox="0 0 24 24" strokeWidth="2.6" {...base}><path d="M6 6 L18 18 M18 6 L6 18" /></svg>;
export const PrevIcon = () => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="2.6" height="14" fill="currentColor" /><path d="M18 5 L9 12 L18 19 Z" fill="currentColor" /></svg>;
export const NextIcon = () => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="16.4" y="5" width="2.6" height="14" fill="currentColor" /><path d="M6 5 L15 12 L6 19 Z" fill="currentColor" /></svg>;

// ── channel flip: static, the channel number, then the new page tunes in ──
type Change = (to: string, ch: string, label: string) => void;
const ChannelCtx = createContext<Change | null>(null);
interface Shown { ch: string; label: string; phase: 'in' | 'out' }

export function ChannelProvider({ children }: { children: ReactNode }) {
  const [show, setShow] = useState<Shown | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const change = useCallback<Change>((to, ch, label) => {
    timers.current.forEach(clearTimeout);
    setShow({ ch, label, phase: 'in' });
    timers.current = [
      window.setTimeout(() => { go(to); window.scrollTo(0, 0); }, 450),
      window.setTimeout(() => setShow((s) => (s ? { ...s, phase: 'out' } : s)), 700),
      window.setTimeout(() => setShow(null), 1250),
    ];
  }, []);
  return (
    <ChannelCtx.Provider value={change}>
      {children}
      {show && (
        <div className={`channel-overlay ${show.phase === 'out' ? 'is-out' : ''}`} aria-hidden="true">
          <div className="static channel-overlay__noise" />
          <div className="channel-overlay__ch">CH {show.ch}</div>
          <div className="channel-overlay__label">{show.label}</div>
        </div>
      )}
    </ChannelCtx.Provider>
  );
}

/** A link that flips the channel first. */
export function ChannelLink({ to, ch, label, className, children }: { to: string; ch: string; label: string; className?: string; children: ReactNode }) {
  const change = useContext(ChannelCtx);
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (!change || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        change(to, ch, label);
      }}
    >{children}</a>
  );
}

// ── countdown ──
const pad = (n: number) => String(n).padStart(2, '0');
export function Countdown() {
  const now = useNow(1000);
  let diff = Math.max(0, BIRTHDAY.getTime() - now);
  const d = Math.floor(diff / 864e5); diff -= d * 864e5;
  const h = Math.floor(diff / 36e5); diff -= h * 36e5;
  const m = Math.floor(diff / 6e4); diff -= m * 6e4;
  const s = Math.floor(diff / 1e3);
  const parts: [number, string][] = [[d, 'Days'], [h, 'Hrs'], [m, 'Min'], [s, 'Sec']];
  return (
    <div className="countdown" role="timer" aria-label="Time until the birthday">
      <div className="countdown__label">Active time remaining</div>
      <div className="countdown__row">
        {parts.map(([v, l], i) => (
          <div key={l} className="countdown__part">
            {i > 0 && <span className="countdown__sep">:</span>}
            <div><div className="countdown__num">{pad(v)}</div><div className="countdown__unit">{l}</div></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── one of the 4 hidden glitch pieces (lands somewhere new on every visit) ──
export function SignalPiece({ found, onFind }: { found: boolean; onFind: () => void }) {
  const pos = useMemo<CSSProperties>(() => ({ top: `${6 + Math.random() * 84}%`, left: `${3 + Math.random() * 88}%` }), []);
  return (
    <button type="button" className={`signal-piece ${found ? 'is-found' : ''}`} style={pos} onClick={() => !found && onFind()} aria-label="Hidden signal" title="?">
      <span className={found ? 'signal-piece__done' : 'frag'} />
    </button>
  );
}

// ── the shared screen grid ──
/** `cells[i]` is the colour number of a painted pixel, 0 for an empty one. `numbers` (paint page only) are the numbers to paint by. */
interface BoardProps { cells: number[]; numbers?: number[]; show?: boolean; highlight?: number | null; onCell?: (i: number, n: number) => void }
function BoardGridBase({ cells, numbers, show = false, highlight = null, onCell }: BoardProps) {
  return (
    <div className="board" style={{ gridTemplateColumns: `repeat(${BOARD_W}, minmax(0, 1fr))` }}>
      {cells.map((c, i) => {
        const painted = c > 0;
        const n = painted ? c : numbers?.[i] ?? 0;
        const hl = !painted && highlight === n && n > 0;
        const style: CSSProperties = { background: painted ? BOARD_COLORS[c][0] : hl ? BOARD_COLORS[n][2] : undefined };
        if (!onCell) return <span key={i} className="board__cell" style={style} />;
        return (
          <button key={i} type="button" className={`board__cell ${hl ? 'is-hint' : ''}`} style={style} onClick={() => n > 0 && onCell(i, n)} aria-label={`Pixel ${i + 1}${n ? `, colour ${n}` : ''}`}>
            {show && !painted && n ? n : ''}
          </button>
        );
      })}
    </div>
  );
}
export const BoardGrid = memo(BoardGridBase);

// ── discs ──
export function PixelArt({ pixels, className = '' }: { pixels: number[]; className?: string }) {
  const size = pixels.length === LEGACY_DISC_GRID ** 2 ? LEGACY_DISC_GRID : DISC_GRID;
  return (
    <div className={`pixel-art ${className}`} style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
      {pixels.map((v, i) => <span key={i} style={{ background: v ? DRAW_PALETTE[v - 1] : 'transparent' }} />)}
    </div>
  );
}
export function RoundDisc({ label, pixels, photo, name, className = '', style }: { label: string; pixels: number[]; photo?: string | null; name?: string; className?: string; style?: CSSProperties }) {
  return (
    <div className={`round-disc ${className}`} style={style}>
      <div className="round-disc__label" style={{ background: label }}>
        {photo ? <img src={photo} alt="" className="round-disc__art round-disc__photo" /> : <PixelArt pixels={pixels} className="round-disc__art" />}
      </div>
      {name ? <div className="round-disc__name">{name}</div> : null}
      <div className="round-disc__hole" />
    </div>
  );
}
export function DiscSpine({ disc, active, onClick, refCb, preview }: { disc: { name: string; label: string; cursed: boolean }; active?: boolean; onClick?: () => void; refCb?: Ref<HTMLButtonElement>; preview?: boolean }) {
  const cls = `spine ${active ? 'is-active' : ''} ${disc.cursed ? 'is-cursed' : ''}`;
  const style = { '--label': disc.label } as CSSProperties;
  const inner = <><span className="spine__name">{disc.name || 'your name'}</span><span className="spine__dot" /></>;
  return preview
    ? <div className={cls} style={style}>{inner}</div>
    : <button ref={refCb} type="button" onClick={onClick} aria-label={`Play disc from ${disc.name}`} className={cls} style={style}>{inner}</button>;
}
