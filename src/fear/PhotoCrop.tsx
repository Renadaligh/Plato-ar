import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const initial = { x: .5, y: .5, zoom: 1 };
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not open that image.'));
    img.src = src;
  });
}
export function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not export image.')), type, quality));
}
export function usePhotoCrop(aspect: number) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [position, setPosition] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const serial = useRef(0);
  const url = useRef<string | null>(null);
  const pending = useRef<string | null>(null);
  useEffect(() => () => {
    serial.current++;
    if (url.current) URL.revokeObjectURL(url.current);
    if (pending.current) URL.revokeObjectURL(pending.current);
  }, []);
  const reset = () => setPosition(initial);
  const remove = () => {
    serial.current++;
    if (url.current) URL.revokeObjectURL(url.current);
    if (pending.current) URL.revokeObjectURL(pending.current);
    url.current = pending.current = null;
    setImage(null); setError(''); setLoading(false); reset();
  };
  const pick = async (file?: File) => {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) { setError('That photo is too large (max 12 MB).'); return; }
    const id = ++serial.current;
    if (pending.current) URL.revokeObjectURL(pending.current);
    const next = URL.createObjectURL(file); pending.current = next;
    setLoading(true); setError('');
    try {
      const img = await loadImage(next);
      if (id !== serial.current) return;
      if (url.current) URL.revokeObjectURL(url.current);
      url.current = next; pending.current = null;
      setImage(img); reset();
    } catch {
      URL.revokeObjectURL(next);
      if (id === serial.current) { pending.current = null; setError('Could not open that photo. Try JPG, PNG or WebP.'); }
    } finally { if (id === serial.current) setLoading(false); }
  };
  const ratio = image ? image.naturalWidth / image.naturalHeight : aspect;
  const width = Math.max(1, ratio / aspect) * position.zoom;
  const height = Math.max(1, aspect / ratio) * position.zoom;
  const left = -(width - 1) * position.x;
  const top = -(height - 1) * position.y;
  const move = (dx: number, dy: number) => setPosition(p => ({ ...p,
    x: width > 1 ? clamp(p.x - dx / (width - 1)) : p.x,
    y: height > 1 ? clamp(p.y - dy / (height - 1)) : p.y,
  }));
  const draw = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    if (!image) return;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.drawImage(image, x + left * w, y + top * h, width * w, height * h); ctx.restore();
  };
  return { image, position, width, height, left, top, move, reset, remove, pick, loading, error, draw,
    zoom: (zoom: number) => setPosition(p => ({ ...p, zoom })), aspect };
}
export type PhotoCrop = ReturnType<typeof usePhotoCrop>;
export function CropSurface({ crop, editable = true, className = '' }: { crop: PhotoCrop; editable?: boolean; className?: string }) {
  const last = useRef<{ id: number; x: number; y: number } | null>(null);
  const stop = () => { last.current = null; };
  const start = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!editable || !crop.image || !e.isPrimary || e.button !== 0) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    last.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  return <div className={`crop-surface ${editable ? 'is-editable' : ''} ${className}`} style={{ aspectRatio: crop.aspect }}
    tabIndex={editable && crop.image ? 0 : undefined} aria-label={editable ? 'Photo crop. Drag or use arrow keys to reposition.' : undefined}
    onPointerDown={start} onPointerMove={e => {
      const p = last.current; if (!p || p.id !== e.pointerId) return;
      const r = e.currentTarget.getBoundingClientRect();
      crop.move((e.clientX - p.x) / r.width, (e.clientY - p.y) / r.height);
      last.current = { id: p.id, x: e.clientX, y: e.clientY };
    }} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
    onKeyDown={e => {
      if (!editable || !crop.image) return;
      const offsets: Record<string, [number, number]> = { ArrowLeft: [-.035, 0], ArrowRight: [.035, 0], ArrowUp: [0, -.035], ArrowDown: [0, .035] };
      if (offsets[e.key]) { e.preventDefault(); crop.move(...offsets[e.key]); }
    }}>
    {crop.image && <img draggable={false} src={crop.image.src} alt="" style={{ width: `${crop.width * 100}%`, height: `${crop.height * 100}%`, left: `${crop.left * 100}%`, top: `${crop.top * 100}%` }} />}
  </div>;
}
export function CropControls({ crop }: { crop: PhotoCrop }) {
  return <div className="crop-controls">
    {crop.image && <><span className="muted small">Drag the photo to adjust the crop.</span>
      <label className="crop-zoom">Zoom <input type="range" min="1" max="3" step=".01" value={crop.position.zoom} onChange={e => crop.zoom(Number(e.target.value))} /></label></>}
    <div className="crop-actions">
      <label className="btn btn--outline-red btn--small crop-pick">{crop.loading ? 'Loading…' : crop.image ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" disabled={crop.loading} onChange={e => { void crop.pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {crop.image && <><button type="button" className="link-btn" onClick={crop.reset}>Reset crop</button><button type="button" className="link-btn" onClick={crop.remove}>Remove</button></>}
    </div>
    {crop.error && <div role="alert" className="form-error">{crop.error}</div>}
  </div>;
}
