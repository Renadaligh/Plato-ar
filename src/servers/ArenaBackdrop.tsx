import { useEffect, useRef } from 'react';

/** The arena-pin's sticky background: the SAME sky/stands/floor composite ScrollStory's own
 *  door-reveal settles into at the end of its 640svh track (arSkyRef/arMidRef/arFloorRef there),
 *  rebuilt here as a static (non-scroll-driven) layered picture so the handoff from that reveal
 *  into this section is seamless — before this, `.sv-arena-pin-bg` used only `ar-sky.webp` as a
 *  flat CSS background (no stands/crowd, no floor), so the fully-composited stadium shown a moment
 *  earlier abruptly reverted to an empty sky as soon as you scrolled past the reveal. */

type ArenaScene = { AW: number; AH: number; FLY: number; sky: string; mid: string | null; floor: string };
const isWide = (w: number, h: number) => w / h > 0.8;
const SCENES: Record<'m' | 'd', ArenaScene> = {
  m: { AW: 941, AH: 1672, FLY: 1305, sky: '/images/servers/mobile/ar-sky.webp', mid: '/images/servers/mobile/ar-mid.webp', floor: '/images/servers/mobile/ar-floor.webp' },
  d: { AW: 1672, AH: 941, FLY: 670, sky: '/images/servers/desktop/d-ar.webp', mid: null, floor: '/images/servers/desktop/d-ar-floor.webp' },
};

export default function ArenaBackdrop() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const skyRef = useRef<HTMLImageElement | null>(null);
  const midRef = useRef<HTMLImageElement | null>(null);
  const floorRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    let mode = '';
    const layout = () => {
      const wrap = wrapRef.current, sky = skyRef.current, floor = floorRef.current;
      if (!wrap || !sky || !floor) return;
      const w = wrap.clientWidth || window.innerWidth;
      const h = wrap.clientHeight || window.innerHeight;
      const md: 'm' | 'd' = isWide(w, h) ? 'd' : 'm';
      const c = SCENES[md];
      if (md !== mode) {
        mode = md;
        sky.src = c.sky;
        floor.src = c.floor;
        if (midRef.current) {
          if (c.mid) { midRef.current.src = c.mid; midRef.current.style.display = ''; }
          else midRef.current.style.display = 'none';
        }
      }
      // Same formula as ScrollStory's own arena reveal (`a = max(arw/AW, vh/(AH*0.82))`) — scales up
      // past a pure width-fit whenever that alone would leave the composite shorter than the box, so
      // this static picture always fully covers the pinned background with no gap at the bottom.
      const a = Math.max(w / c.AW, h / (c.AH * 0.82));
      const px = `${c.AW * a}px`;
      sky.style.width = px;
      if (midRef.current) midRef.current.style.width = px;
      floor.style.width = px;
      floor.style.top = `${c.FLY * a}px`;
    };
    layout();
    window.addEventListener('resize', layout);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', layout);
    return () => {
      window.removeEventListener('resize', layout);
      vv?.removeEventListener('resize', layout);
    };
  }, []);

  return (
    <div className="sv-arena-bg-pic" ref={wrapRef} aria-hidden="true">
      <img ref={skyRef} alt="" draggable={false} />
      <img ref={midRef} alt="" draggable={false} />
      <img ref={floorRef} className="sv-arena-bg-floor" alt="" draggable={false} />
    </div>
  );
}
