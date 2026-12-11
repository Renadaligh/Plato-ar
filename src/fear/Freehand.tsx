import { useEffect, useRef } from 'react';
import type { PointerEvent, Dispatch, SetStateAction } from 'react';

export const PEN_W = 640, PEN_H = 320;
export type Point = { x: number; y: number };
export type Stroke = { points: Point[]; colour: string; size: number; erase: boolean };

export function renderStrokes(canvas: HTMLCanvasElement, strokes: Stroke[]) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, PEN_W, PEN_H);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of strokes) {
    if (!s.points.length) continue;
    ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    ctx.strokeStyle = ctx.fillStyle = s.colour;
    ctx.lineWidth = s.size;
    const first = s.points[0];
    ctx.beginPath(); ctx.arc(first.x, first.y, s.size / 2, 0, Math.PI * 2); ctx.fill();
    if (s.points.length > 1) {
      ctx.beginPath(); ctx.moveTo(first.x, first.y);
      for (const p of s.points.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}

export function freehandImage(strokes: Stroke[]): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas'); canvas.width = PEN_W; canvas.height = PEN_H;
  renderStrokes(canvas, strokes);
  const data = canvas.getContext('2d')!.getImageData(0, 0, PEN_W, PEN_H).data;
  for (let i = 3; i < data.length; i += 4) if (data[i]) return canvas;
  return null;
}

export function Freehand({ strokes, setStrokes, colour = '#ff2a2a', size = 8, erase = false, preview = false }: {
  strokes: Stroke[]; setStrokes?: Dispatch<SetStateAction<Stroke[]>>; colour?: string; size?: number; erase?: boolean; preview?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const active = useRef<number | null>(null);
  useEffect(() => { if (ref.current) renderStrokes(ref.current, strokes); }, [strokes]);
  const point = (e: PointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: Math.max(0, Math.min(PEN_W, (e.clientX - r.left) / r.width * PEN_W)), y: Math.max(0, Math.min(PEN_H, (e.clientY - r.top) / r.height * PEN_H)) };
  };
  const stop = (e: PointerEvent<HTMLCanvasElement>) => {
    if (active.current === e.pointerId) active.current = null;
  };
  return <canvas ref={ref} width={PEN_W} height={PEN_H} className={preview ? 'freehand-preview' : 'freehand-canvas'} aria-label={preview ? 'Freehand drawing preview' : 'Freehand drawing area'}
    onPointerDown={e => {
      if (!setStrokes || active.current !== null || e.button !== 0) return;
      e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); active.current = e.pointerId;
      const p = point(e); setStrokes(s => [...s, { colour, size, erase, points: [p] }]);
    }}
    onPointerMove={e => {
      if (!setStrokes || active.current !== e.pointerId) return;
      const p = point(e);
      setStrokes(s => {
        const last = s[s.length - 1]; if (!last) return s;
        const q = last.points[last.points.length - 1];
        if (Math.hypot(p.x - q.x, p.y - q.y) < .5) return s;
        return [...s.slice(0, -1), { ...last, points: [...last.points, p] }];
      });
    }}
    onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} />;
}
