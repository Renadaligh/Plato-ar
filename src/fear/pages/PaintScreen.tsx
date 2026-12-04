import { useCallback, useEffect, useMemo, useState } from 'react';
import { getBoard, getNumbers, paintPixel, type Board } from '../api';
import { BASE, BOARD_COLORS } from '../config';
import { previewing, useBirthday } from '../hooks';
import { BoardGrid, ChannelLink } from '../ui';

const DARK_TEXT = [6, 8, 9, 10];
const narrow = () => { try { return window.matchMedia('(max-width: 640px)').matches; } catch { return false; } };

export default function PaintScreen() {
  const isBday = useBirthday();
  const [board, setBoard] = useState<Board | null>(null);
  const [numbers, setNumbers] = useState<number[]>([]);
  const [col, setCol] = useState(7);
  const [hint, setHint] = useState(true);
  const [msg, setMsg] = useState({ text: 'Pick a colour, then tap a pixel with its number', bad: false });
  const [zoom, setZoom] = useState(narrow); // on a phone the board starts zoomed in, so the numbers can be read
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try { const [b, n] = await Promise.all([getBoard(previewing()), getNumbers()]); setBoard(b); setNumbers(n); } catch { setMsg({ text: 'Could not load the screen. Refresh the page.', bad: true }); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const remaining = useMemo(() => {
    const out: Record<number, number> = {};
    if (board) numbers.forEach((n, i) => { if (board.cells[i] === 0) out[n] = (out[n] || 0) + 1; });
    return out;
  }, [board, numbers]);

  const closed = isBday || !!board?.closed || !!board?.locked;
  const onCell = useCallback(async (i: number, n: number) => {
    if (!board || board.cells[i] > 0 || busy) return;
    void n;
    setBusy(true);
    try {
      const res = await paintPixel(i, col);
      if (res.ok) {
        setBoard((b) => { if (!b) return b; const cells = b.cells.slice(); cells[i] = col; return { ...b, cells, done: b.done + 1, left: Math.max(0, b.left - 1) }; });
        setMsg({ text: 'Pixel restored', bad: false });
      } else {
        const text = ({
          wrong: `That pixel needs colour ${res.needs ?? '?'}, not ${col}`,
          limit: 'No pixels left today. Come back tomorrow',
          locked: 'The screen is locked',
          done: 'Already painted',
        } as Record<string, string>)[res.reason] || 'Try again';
        setMsg({ text, bad: true });
        if (res.reason === 'done') void refresh();
      }
    } catch { setMsg({ text: 'Could not reach the server. Try again', bad: true }); }
    setBusy(false);
  }, [board, col, busy, refresh]);

  const total = board?.total ?? 1440;
  const doneN = board?.done ?? 0;
  const pct = board ? Math.round((doneN / total) * 100) : 0;
  const complete = isBday && !!board?.full;
  const showNumbers = zoom || !narrow();

  return (
    <main className="page page--padded">
      <div className="container">
        <ChannelLink to={BASE} ch="01" label="THE BROADCAST" className="back-link">← Back to the broadcast</ChannelLink>
        <div className="section__head">
          <div>
            <div className="eyebrow">Interactive · Group gift · Paint by numbers</div>
            <h1 className="h1 glitch">Restore the picture</h1>
          </div>
          <p className="lead">Every pixel has a number, and every number is a colour. Pick a colour, find its number, and paint. Nobody knows what the picture is until it's done.</p>
        </div>

        <div className="paint">
          <div className="paint__tv">
            <div className={`paint__screen ${zoom ? 'is-zoomed' : ''}`}>
              <div className="paint__inner">
                {board && (
                  <BoardGrid
                    cells={board.cells}
                    numbers={complete ? undefined : numbers}
                    show={showNumbers}
                    highlight={hint && !closed ? col : null}
                    onCell={closed ? undefined : onCell}
                  />
                )}
              </div>
              <div className="scanlines scanlines--local" />
            </div>
            <div className="paint__foot">
              <span>{complete ? total : doneN} / {total} pixels restored</span>
              <span className={msg.bad ? 'text-red' : 'text-green'}>{closed ? (isBday ? 'Picture complete' : 'Screen locked') : msg.text}</span>
            </div>
            <button type="button" className="btn btn--ghost-green zoom-btn" onClick={() => setZoom((z) => !z)}>{zoom ? '− Zoom out' : '+ Zoom in'}</button>
            {!zoom && narrow() && <div className="frame-note">Zoom in to see the numbers.</div>}
          </div>

          <aside className="paint__panel">
            <div className="panel">
              <div className="panel__label">Picture restored</div>
              <div className="panel__big text-green">{complete ? 100 : pct}%</div>
              <div className="bar"><div style={{ width: `${complete ? 100 : pct}%` }} /></div>
            </div>
            <div className="panel">
              <div className="panel__label panel__label--split"><span>Pick a colour</span><span>left</span></div>
              <div className="colors">
                {Object.keys(BOARD_COLORS).map((k) => {
                  const n = Number(k);
                  return (
                    <button key={k} type="button" className={`color-btn ${col === n ? 'is-on' : ''}`} onClick={() => { setCol(n); setMsg({ text: `Colour ${n} selected`, bad: false }); }}>
                      <span className="color-btn__sw" style={{ background: BOARD_COLORS[n][0], color: DARK_TEXT.includes(n) ? '#070404' : '#ece4da' }}>{n}</span>
                      <span className="color-btn__name">{BOARD_COLORS[n][1]}</span>
                      <span className="color-btn__left">{complete ? 0 : remaining[n] || 0}</span>
                    </button>
                  );
                })}
              </div>
              <label className="check"><input type="checkbox" checked={hint} onChange={(e) => setHint(e.target.checked)} /> Show where this colour goes</label>
            </div>
            <div className="panel">
              <div className="panel__label">Your pixels today</div>
              <div className="panel__big text-red">{board?.left ?? '–'}<span className="muted panel__of"> / {board?.perDay ?? '–'}</span></div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
