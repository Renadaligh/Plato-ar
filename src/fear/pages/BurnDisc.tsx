import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, getMe, submitDisc } from '../api';
import { BASE, DISC_GRID, DISC_MESSAGE_LIMIT, DRAW_PALETTE, LABEL_COLORS, pixelValue, pixelColour } from '../config';
import { ChannelLink, DiscSpine, PixelArt } from '../ui';

import { canvasBlob, CropControls, CropSurface, usePhotoCrop } from '../PhotoCrop';
import { Freehand, freehandImage } from '../Freehand';
import type { Stroke } from '../Freehand';

const EMPTY = (): number[] => Array(DISC_GRID * DISC_GRID).fill(0);

export default function BurnDisc() {
  const [mode, setMode] = useState<'draw' | 'pen' | 'photo'>('draw');
  const [grid, setGrid] = useState(EMPTY);
  const [col, setCol] = useState(1);
  const [pixelPicker, setPixelPicker] = useState(DRAW_PALETTE[0]);
  const [label, setLabel] = useState(LABEL_COLORS[0]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [cursed, setCursed] = useState(false);
  const [state, setState] = useState<'edit' | 'sending' | 'done' | 'already'>('edit');
  const [err, setErr] = useState('');
  const [gridHistory, setGridHistory] = useState<number[][]>([]);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [penColour, setPenColour] = useState(DRAW_PALETTE[0]);
  const [penSize, setPenSize] = useState(8);
  const [penErase, setPenErase] = useState(false);
  const activePointer = useRef<number | null>(null);
  const crop = usePhotoCrop(2);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const drawRef = useRef<HTMLDivElement | null>(null);
  const lastCell = useRef<number | null>(null);

  useEffect(() => { getMe().then((m) => m.disc && setState('already')).catch(() => undefined); }, []);
  // iOS Safari may start native text selection/callouts on a held finger,
  // even when Pointer Events and touch-action are used for drawing.
  // Cancel native touch defaults only on the editable art surfaces, not on
  // tabs, colour pickers, sliders, upload controls or the message fields.
  useEffect(() => {
    const el = drawRef.current;
    if (!el) return;
    const blockDrawingTouch = (e: TouchEvent) => {
      if (e.target instanceof Element && e.target.closest('.draw-grid, .freehand-canvas, .disc-crop.is-editable') && e.cancelable) {
        e.preventDefault();
      }
    };
    const blockSelection = (e: Event) => { if (e.cancelable) e.preventDefault(); };
    el.addEventListener('touchstart', blockDrawingTouch, { passive: false });
    el.addEventListener('touchmove', blockDrawingTouch, { passive: false });
    el.addEventListener('selectstart', blockSelection);
    el.addEventListener('contextmenu', blockSelection);
    return () => {
      el.removeEventListener('touchstart', blockDrawingTouch);
      el.removeEventListener('touchmove', blockDrawingTouch);
      el.removeEventListener('selectstart', blockSelection);
      el.removeEventListener('contextmenu', blockSelection);
    };
  }, [state]);

  const stopPixel = (id: number) => {
    if (activePointer.current === id) { activePointer.current = null; lastCell.current = null; }
  };
  const paint = (from: number, to: number) => setGrid(g => {
    const n = g.slice();
    let x = from % DISC_GRID, y = Math.floor(from / DISC_GRID);
    const tx = to % DISC_GRID, ty = Math.floor(to / DISC_GRID);
    const dx = Math.abs(tx - x), dy = -Math.abs(ty - y), sx = x < tx ? 1 : -1, sy = y < ty ? 1 : -1;
    let error = dx + dy;
    // Fill the cells between pointer events so even a fast swipe stays continuous.
    for (;;) {
      n[y * DISC_GRID + x] = col;
      if (x === tx && y === ty) break;
      const e = 2 * error;
      if (e >= dy) { error += dy; x += sx; }
      if (e <= dx) { error += dx; y += sy; }
    }
    return n;
  });
  const rememberGrid = () => setGridHistory(h => [...h.slice(-49), grid]);
  const undoGrid = () => {
    if (!gridHistory.length) return;
    setGrid(gridHistory[gridHistory.length - 1]); setGridHistory(h => h.slice(0, -1));
  };

  const cellFromPoint = useCallback((clientX: number, clientY: number): number | null => {
    const el = gridRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (clientX < r.left || clientX >= r.right || clientY < r.top || clientY >= r.bottom) return null;
    const colI = Math.floor(((clientX - r.left) / r.width) * DISC_GRID);
    const rowI = Math.floor(((clientY - r.top) / r.height) * DISC_GRID);
    if (colI < 0 || colI >= DISC_GRID || rowI < 0 || rowI >= DISC_GRID) return null;
    return rowI * DISC_GRID + colI;
  }, []);

  const burn = async () => {
    if (crop.loading || state === 'sending') return;
    if (!name.trim()) { setErr('Add your name first.'); return; }
    const penCanvas = mode === 'pen' ? freehandImage(strokes) : null;
    const hasArt = mode === 'draw' ? grid.some(Boolean) : mode === 'pen' ? !!penCanvas : !!crop.image;
    if (!hasArt && !message.trim()) { setErr('Add a drawing or photo, or write a message.'); return; }
    setErr(''); setState('sending');
    try {
      let photo: Blob | null = null;
      if (mode === 'photo' && crop.image) {
        const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 640;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#0a0505'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        crop.draw(ctx, 0, 0, canvas.width, canvas.height);
        photo = await canvasBlob(canvas, 'image/jpeg', .88);
      }
      if (penCanvas) photo = await canvasBlob(penCanvas, 'image/png');
      await submitDisc({ name, message, label, cursed, pixels: mode === 'draw' && grid.some(Boolean) ? grid : null, photo });
      setState('done');
    } catch (e) {
      const code = e instanceof ApiError ? e.code : '';
      if (code === 'already') { setState('already'); return; }
      setErr(code === 'name_taken' ? 'Someone already burned a disc with that name. Pick another name.' : code === 'ip_limit' ? 'Too many discs were burned from this connection.' : code === 'invalid' ? 'Check your name, message and drawing.' : 'Could not burn the disc. Try again in a moment.');
      setState('edit');
    }
  };

  return (
    <main className="page page--padded">
      <div className="container">
        <ChannelLink to={`${BASE}#discs`} ch="01" label="THE BROADCAST" className="back-link">← Back to the broadcast</ChannelLink>
        <div className="section__head">
          <div>
            <div className="eyebrow">Channel Fear · Disc studio</div>
            <h1 className="h1 glitch">Burn your disc</h1>
          </div>
          <p className="lead">Draw something or add a photo, write your message, pick a label. Your disc goes on the rack for Fear to play.</p>
        </div>

        {state === 'already' || state === 'done' ? (
          <div className="notice">
            <div className="h3">{state === 'done' ? 'Disc burned' : 'You already burned a disc'}</div>
            <p className="muted">{state === 'done' ? 'It goes on the rack once the team checks it. Thank you!' : 'Everyone gets one disc. It will show on the rack once it is approved.'}</p>
            <ChannelLink to={BASE} ch="01" label="THE BROADCAST" className="btn btn--ghost-green">BACK TO THE BROADCAST</ChannelLink>
          </div>
        ) : (
          <div className="studio">
            <div className="studio__draw" ref={drawRef}>
              <div className="eyebrow text-green">1 · Draw or add a photo</div>
              <div className="chips" role="tablist">
                <button type="button" role="tab" aria-selected={mode === 'draw'} className={`chip ${mode === 'draw' ? 'is-on' : ''}`} onClick={() => setMode('draw')}>Pixel Art</button>
                <button type="button" role="tab" aria-selected={mode === 'pen'} className={`chip ${mode === 'pen' ? 'is-on' : ''}`} onClick={() => setMode('pen')}>Freehand</button>
                <button type="button" role="tab" aria-selected={mode === 'photo'} className={`chip ${mode === 'photo' ? 'is-on' : ''}`} onClick={() => setMode('photo')}>Upload Image</button>
              </div>
              {mode === 'draw' ? (
                <>
                  <div
                    ref={gridRef}
                    className="draw-grid"
                    style={{ gridTemplateColumns: `repeat(${DISC_GRID}, minmax(0, 1fr))` }}
                    onPointerDown={(e) => {
                      if (activePointer.current !== null || e.button !== 0) return;
                      const i = cellFromPoint(e.clientX, e.clientY);
                      if (i === null) return;
                      e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
                      activePointer.current = e.pointerId; lastCell.current = i;
                      rememberGrid(); paint(i, i);
                    }}
                    onPointerMove={(e) => {
                      if (activePointer.current !== e.pointerId) return;
                      const i = cellFromPoint(e.clientX, e.clientY);
                      if (i === null) { lastCell.current = null; return; }
                      if (i === lastCell.current) return;
                      paint(lastCell.current ?? i, i); lastCell.current = i;
                    }}
                    onPointerUp={e => stopPixel(e.pointerId)}
                    onPointerCancel={e => stopPixel(e.pointerId)}
                    onLostPointerCapture={e => stopPixel(e.pointerId)}
                  >
                    {grid.map((v, i) => (
                      <button
                        key={i}
                        type="button"
                        tabIndex={-1}
                        aria-label={`Pixel ${i + 1}`}
                        className={`draw-grid__cell ${(Math.floor(i / DISC_GRID) + i) % 2 ? 'is-alt' : ''}`}
                        style={v ? { background: pixelColour(v) } : undefined}
                      />
                    ))}
                  </div>
                  <div className="swatches">
                    {DRAW_PALETTE.map((c, i) => (
                      <button key={c} type="button" aria-label={`Colour ${i + 1}`} className={`swatch ${col === i + 1 ? 'is-on' : ''}`} style={{ background: c }} onClick={() => { setCol(i + 1); setPixelPicker(c); }} />
                    ))}
                    <label className="art-custom-colour" title="Custom colour"><input aria-label="Custom pixel colour" type="color" value={pixelPicker} onClick={() => setCol(pixelValue(pixelPicker))} onChange={e => { setPixelPicker(e.target.value); setCol(pixelValue(e.target.value)); }} /></label>
                  </div>
                  <div className="art-tools">
                    <button type="button" className={`chip ${col === 0 ? 'is-on' : ''}`} onClick={() => setCol(0)} aria-pressed={col === 0}>Eraser</button>
                    <button type="button" className="chip" disabled={!gridHistory.length} onClick={undoGrid}>Undo</button>
                    <button type="button" className="chip" disabled={!grid.some(Boolean)} onClick={() => { rememberGrid(); setGrid(EMPTY()); }}>Reset</button>
                  </div>
                  <div className="muted small">{DISC_GRID} × {DISC_GRID} pixels · Drag to draw</div>
                </>
              ) : mode === 'pen' ? (
                <>
                  <Freehand strokes={strokes} setStrokes={setStrokes} colour={penColour} size={penSize} erase={penErase} />
                  <div className="swatches">
                    {DRAW_PALETTE.map((c, i) => <button key={c} type="button" aria-label={`Pen colour ${i + 1}`} className={`swatch ${!penErase && penColour === c ? 'is-on' : ''}`} style={{ background: c }} onClick={() => { setPenColour(c); setPenErase(false); }} />)}
                    <label className="art-custom-colour" title="Custom colour"><input aria-label="Custom pen colour" type="color" value={penColour} onChange={e => { setPenColour(e.target.value); setPenErase(false); }} /></label>
                  </div>
                  <div className="art-tools">
                    <button type="button" className={`chip ${!penErase ? 'is-on' : ''}`} aria-pressed={!penErase} onClick={() => setPenErase(false)}>Pen</button>
                    <button type="button" className={`chip ${penErase ? 'is-on' : ''}`} aria-pressed={penErase} onClick={() => setPenErase(true)}>Eraser</button>
                    <button type="button" className="chip" disabled={!strokes.length} onClick={() => setStrokes(s => s.slice(0, -1))}>Undo</button>
                    <button type="button" className="chip" disabled={!strokes.length} onClick={() => setStrokes([])}>Reset</button>
                  </div>
                  <label className="art-size">Brush size <input type="range" min={2} max={48} value={penSize} onChange={e => setPenSize(Number(e.target.value))} /> <span>{penSize}px</span></label>
                </>
              ) : (
                <>
                  {crop.image ? <CropSurface crop={crop} className="disc-crop" /> : <div className="photo-drop crop-empty"><span className="muted small">Add a photo to choose your 2:1 crop.</span></div>}
                  <CropControls crop={crop} />
                </>
              )}
            </div>

            <div className="studio__write">
              <div className="eyebrow text-green">2 · Write</div>
              <label className="field">Your name<input type="text" maxLength={14} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label className="field">Message on the disc
                <textarea rows={4} maxLength={DISC_MESSAGE_LIMIT} aria-describedby="disc-message-count" placeholder="Your message for Fear" value={message} onChange={(e) => setMessage(e.target.value)} />
                <span id="disc-message-count" className={`disc-message-count ${message.length >= DISC_MESSAGE_LIMIT ? 'is-limit' : ''}`}>{message.length}/{DISC_MESSAGE_LIMIT}</span>
              </label>
              <div className="field-label">Disc label colour</div>
              <div className="swatches">
                {LABEL_COLORS.map((c) => (
                  <button key={c} type="button" aria-label={`Label ${c}`} className={`swatch swatch--round ${label === c ? 'is-on' : ''}`} style={{ background: c }} onClick={() => setLabel(c)} />
                ))}
              </div>
              <label className="check"><input type="checkbox" checked={cursed} onChange={(e) => setCursed(e.target.checked)} /> Make it a cursed disc (it glitches until someone forces it to play)</label>
            </div>

            <div className="studio__preview">
              <div className="eyebrow text-green">3 · Preview</div>
              <div className="preview-shelf">
                <DiscSpine disc={{ name, label, cursed }} preview />
                <div className="vt muted">← how it sits on the rack</div>
              </div>
              <div className="preview-card">
                <div className="eyebrow text-green">When Fear plays it</div>
                {mode === 'photo' ? (crop.image && <CropSurface crop={crop} editable={false} className="preview-card__photo" />) : mode === 'pen' ? (strokes.length > 0 && <Freehand strokes={strokes} preview />) : (grid.some(Boolean) && <PixelArt pixels={grid} className="preview-card__art" />)}
                <div className={`tv__msg ${message ? '' : 'is-dim'}`}>{message || 'Your message shows up here…'}</div>
                <div className="muted small">— {name || 'your name'}</div>
              </div>
              {err && <div className="form-error">{err}</div>}
              <button type="button" className="btn btn--red btn--block" onClick={burn} disabled={state === 'sending' || crop.loading}>{state === 'sending' ? 'Burning…' : 'Burn disc ●'}</button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
