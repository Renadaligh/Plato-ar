import { useEffect, useState } from 'react';
import { ApiError, getMe, submitDisc } from '../api';
import { BASE, DISC_GRID, DRAW_PALETTE, LABEL_COLORS } from '../config';
import { ChannelLink, DiscSpine, PixelArt, RoundDisc } from '../ui';

const EMPTY = (): number[] => Array(DISC_GRID * DISC_GRID).fill(0);

export default function BurnDisc() {
  const [grid, setGrid] = useState(EMPTY);
  const [col, setCol] = useState(1);
  const [label, setLabel] = useState(LABEL_COLORS[0]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [cursed, setCursed] = useState(false);
  const [state, setState] = useState<'edit' | 'sending' | 'done' | 'already'>('edit');
  const [err, setErr] = useState('');
  const [drawing, setDrawing] = useState(false);

  useEffect(() => { getMe().then((m) => m.disc && setState('already')).catch(() => undefined); }, []);
  useEffect(() => {
    const up = () => setDrawing(false);
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  const paint = (i: number, toggle: boolean) => setGrid((g) => {
    const n = g.slice();
    n[i] = toggle && n[i] === col ? 0 : col;
    return n;
  });

  const burn = async () => {
    if (!name.trim() || !message.trim()) { setErr('Add your name and a message first.'); return; }
    if (!grid.some(Boolean)) { setErr('Draw something on your disc first.'); return; }
    setErr(''); setState('sending');
    try { await submitDisc({ name, message, label, pixels: grid, cursed }); setState('done'); } catch (e) {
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
          <p className="lead">Draw something, write your message, pick a label. Your disc goes on the rack for Fear to play.</p>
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
              <div className="eyebrow text-green">1 · Draw</div>
              <div className="draw-grid" style={{ gridTemplateColumns: `repeat(${DISC_GRID}, minmax(0, 1fr))` }} onPointerLeave={() => setDrawing(false)}>
                {grid.map((v, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Pixel ${i + 1}`}
                    className={`draw-grid__cell ${(Math.floor(i / DISC_GRID) + i) % 2 ? 'is-alt' : ''}`}
                    style={v ? { background: DRAW_PALETTE[v - 1] } : undefined}
                    onPointerDown={(e) => { e.preventDefault(); setDrawing(true); paint(i, true); }}
                    onPointerEnter={() => drawing && paint(i, false)}
                  />
                ))}
              </div>
              <div className="swatches">
                {DRAW_PALETTE.map((c, i) => (
                  <button key={c} type="button" aria-label={`Colour ${i + 1}`} className={`swatch ${col === i + 1 ? 'is-on' : ''}`} style={{ background: c }} onClick={() => setCol(i + 1)} />
                ))}
              </div>
              <button type="button" className="btn btn--outline-red btn--block vt" onClick={() => setGrid(EMPTY())}>↺ RESET DRAWING</button>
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
              <RoundDisc label={label} pixels={grid} name={name || 'your name'} className="preview-disc" />
              <div className="preview-shelf">
                <DiscSpine disc={{ name, label, cursed: false }} preview />
                <div className="vt muted">← how it sits on the rack</div>
              </div>
              <div className="preview-card">
                <div className="eyebrow text-green">When Fear plays it</div>
                <PixelArt pixels={grid} className="preview-card__art" />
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
