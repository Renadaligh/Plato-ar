import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, getMe, shrinkPhoto, submitDisc } from '../api';
import { BASE, DISC_GRID, DRAW_PALETTE, LABEL_COLORS } from '../config';
import { ChannelLink, DiscSpine, PixelArt, RoundDisc } from '../ui';

const EMPTY = (): number[] => Array(DISC_GRID * DISC_GRID).fill(0);
const PHOTO_MAX = 3 * 1024 * 1024;

export default function BurnDisc() {
  const [mode, setMode] = useState<'draw' | 'photo'>('draw');
  const [grid, setGrid] = useState(EMPTY);
  const [col, setCol] = useState(1);
  const [label, setLabel] = useState(LABEL_COLORS[0]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [cursed, setCursed] = useState(false);
  const [state, setState] = useState<'edit' | 'sending' | 'done' | 'already'>('edit');
  const [err, setErr] = useState('');
  const [drawing, setDrawing] = useState(false);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const lastCell = useRef<number | null>(null);

  useEffect(() => { getMe().then((m) => m.disc && setState('already')).catch(() => undefined); }, []);
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > PHOTO_MAX * 4) { setErr('That photo is too large.'); return; } // shrinkPhoto handles the rest; this just stops something absurd
    setErr('');
    const blob = await shrinkPhoto(file);
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    setPhotoBlob(blob); setPhotoUrl(URL.createObjectURL(blob));
  };
  useEffect(() => {
    const up = () => { setDrawing(false); lastCell.current = null; };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  const paint = (i: number, toggle: boolean) => setGrid((g) => {
    const n = g.slice();
    n[i] = toggle && n[i] === col ? 0 : col;
    return n;
  });

  // Where in the 16x16 grid a pointer currently is, from its raw screen position rather than which
  // button it happens to be "over": on touch, the browser implicitly keeps delivering pointermove to
  // whichever cell received the initial pointerdown, so a per-cell onPointerEnter (the previous
  // approach) never fires while dragging a finger across the grid — it only ever worked with a mouse.
  // Reading real coordinates here and doing the hit-test ourselves is what makes a finger drag paint a
  // continuous stroke, like a pen, instead of one pixel at a time.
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
    if (!name.trim()) { setErr('Add your name first.'); return; }
    const hasArt = mode === 'draw' ? grid.some(Boolean) : !!photoBlob;
    if (!hasArt && !message.trim()) { setErr('Add a drawing or photo, or write a message.'); return; }
    setErr(''); setState('sending');
    try {
      await submitDisc({ name, message, label, cursed, pixels: mode === 'draw' && grid.some(Boolean) ? grid : null, photo: mode === 'photo' ? photoBlob : null });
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
            <div className="studio__draw">
              <div className="eyebrow text-green">1 · Draw or add a photo</div>
              <div className="chips" role="tablist">
                <button type="button" role="tab" aria-selected={mode === 'draw'} className={`chip ${mode === 'draw' ? 'is-on' : ''}`} onClick={() => setMode('draw')}>Draw</button>
                <button type="button" role="tab" aria-selected={mode === 'photo'} className={`chip ${mode === 'photo' ? 'is-on' : ''}`} onClick={() => setMode('photo')}>Add a photo</button>
              </div>
              {mode === 'draw' ? (
                <>
                  <div
                    ref={gridRef}
                    className="draw-grid"
                    style={{ gridTemplateColumns: `repeat(${DISC_GRID}, minmax(0, 1fr))` }}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      const i = cellFromPoint(e.clientX, e.clientY);
                      if (i === null) return;
                      setDrawing(true);
                      lastCell.current = i;
                      paint(i, true); // the very first touch of a stroke can still toggle a pixel off
                    }}
                    onPointerMove={(e) => {
                      if (!drawing) return;
                      const i = cellFromPoint(e.clientX, e.clientY);
                      if (i === null || i === lastCell.current) return;
                      lastCell.current = i;
                      paint(i, false); // the rest of the stroke always paints, like a pen — never erases mid-drag
                    }}
                    onPointerLeave={() => setDrawing(false)}
                  >
                    {grid.map((v, i) => (
                      <button
                        key={i}
                        type="button"
                        tabIndex={-1}
                        aria-label={`Pixel ${i + 1}`}
                        className={`draw-grid__cell ${(Math.floor(i / DISC_GRID) + i) % 2 ? 'is-alt' : ''}`}
                        style={v ? { background: DRAW_PALETTE[v - 1] } : undefined}
                      />
                    ))}
                  </div>
                  <div className="swatches">
                    {DRAW_PALETTE.map((c, i) => (
                      <button key={c} type="button" aria-label={`Colour ${i + 1}`} className={`swatch ${col === i + 1 ? 'is-on' : ''}`} style={{ background: c }} onClick={() => setCol(i + 1)} />
                    ))}
                  </div>
                  <button type="button" className="btn btn--outline-red btn--block vt" onClick={() => setGrid(EMPTY())}>↺ RESET DRAWING</button>
                </>
              ) : (
                <>
                  <label className="photo-drop">
                    {photoUrl ? <img src={photoUrl} alt="" /> : <span className="muted small">Tap to choose a photo<br />Shown cropped to a wide rectangle (2:1) — the middle of your photo is kept, the edges may be trimmed</span>}
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => void pickPhoto(e.target.files?.[0])} />
                  </label>
                  {photoUrl && <button type="button" className="btn btn--outline-red btn--block vt" onClick={() => { if (photoUrl) URL.revokeObjectURL(photoUrl); setPhotoBlob(null); setPhotoUrl(null); }}>↺ REMOVE PHOTO</button>}
                </>
              )}
            </div>

            <div className="studio__write">
              <div className="eyebrow text-green">2 · Write</div>
              <label className="field">Your name<input type="text" maxLength={14} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label className="field">Message on the disc<textarea rows={3} maxLength={160} placeholder="Your message for Fear" value={message} onChange={(e) => setMessage(e.target.value)} /></label>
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
              <RoundDisc label={label} pixels={grid} photo={mode === 'photo' ? photoUrl : null} name={name || 'your name'} className="preview-disc" />
              <div className="preview-shelf">
                <DiscSpine disc={{ name, label, cursed: false }} preview />
                <div className="vt muted">← how it sits on the rack</div>
              </div>
              <div className="preview-card">
                <div className="eyebrow text-green">When Fear plays it</div>
                {mode === 'photo' && photoUrl ? <img src={photoUrl} alt="" className="preview-card__photo" /> : <PixelArt pixels={grid} className="preview-card__art" />}
                <div className={`tv__msg ${message ? '' : 'is-dim'}`}>{message || 'Your message shows up here…'}</div>
                <div className="muted small">— {name || 'your name'}</div>
              </div>
              {err && <div className="form-error">{err}</div>}
              <button type="button" className="btn btn--red btn--block" onClick={burn} disabled={state === 'sending'}>{state === 'sending' ? 'Burning…' : 'Burn disc ●'}</button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
