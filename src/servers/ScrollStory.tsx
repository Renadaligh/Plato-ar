import { useEffect, useRef, type RefObject } from 'react';

/** Real scroll-driven parallax hero for the Servers Tournament page.
 *
 *  This is a direct, line-by-line port of the user's own ground-truth `Stage.jsx` component
 *  (from the `servers-tournament` React package) — the exact painted-scene mechanism, not a
 *  simplified rebuild: a tall `.sv-story` track holds a pinned `.sv-story-stage`. A single rAF
 *  loop reads scroll progress and drives, from back to front:
 *   - `bg`: the colosseum + sky, panning at `BGF` of the foreground's rate (it lags behind — that's
 *     the depth cue that makes the foreground read as a separate layer above/in front of it).
 *   - `fg`: one rigid group — `mid` (stone band + corridor, with the arena glowing through the door)
 *     with `fgTop` (the pillar/ledge/ninja painting) on top of it, offset upward by `FG_PAD·k` so the
 *     pillar always runs off the top of the screen with no gap — plus, on the mobile scene only,
 *     `near` (the nearest arch), which scales up faster than the rest during the door-zoom so the
 *     corridor has real depth. The whole `fg` group pans at full rate, then zooms through the door.
 *   - `arena`: sky / stands / floor, fading in and settling at different speeds once through the door.
 *  Picks between a tall mobile painting and a wide desktop painting (`isWide`), exactly like the
 *  original — both get the real layered scroll effect now, not just mobile. */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeIn = (t: number) => t * t * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const tf = (x: number, y: number, s = 1) => `translate3d(${x}px,${y}px,0) scale(${s})`;

type Door = { x: number; y: number; h: number };
type Scene = {
  IW: number; IH: number; TOP: number; PAD: number; DOOR: Door;
  near: string | null; NEAR_Y: number; bgF: number; fgF: number; panEnd: number; zoomStart: number;
  bg: string; mid: string; fg: string;
  /** `bg`'s own native pixel height — almost always equal to IH (one unified painting sliced into
   *  layers, the original assumption `k`'s coverage math was built on). The new mobile scene breaks
   *  that: `bg` is only the 1672px-tall hero shot, while `mid`/`fg` now share a much taller 3574px
   *  canvas (hero+gap+corridor stacked). Sizing `bg` with the SAME k chosen for that taller canvas
   *  under-scales it — 1672×k comes out shorter than the viewport, so `bg` can never fully cover it,
   *  showing the stage's own dark background through the gap at some point in every scroll position.
   *  `bgH` lets `bg` get its own independent "cover" scale (`kBg`, computed the same way `k` is, but
   *  against `bgH` instead of `IH`) and its own small pan range, instead of inheriting one sized for
   *  a canvas several times taller than it. */
  bgH: number;
  AW: number; AH: number; FLY: number; sky: string; arMid: string | null; floor: string;
};

// Two paintings of the same scene: tall for phones (m), wider for desktop (d). Geometry is in source
// pixels of the images themselves — ported 1:1 from the ground-truth assets.js.
const SCENES: Record<'m' | 'd', Scene> = {
  m: {
    // New hero/corridor art (2026-12-08 replacement). The 6 generated images came back as flat,
    // fully opaque scenes rather than layered transparent exports — mid.webp (the corridor) being
    // fully opaque meant it sat on top of bg (the hero/colosseum) from the very first frame, hiding
    // the hero entirely and showing the corridor first (the "wrong order" bug). First fix stacked
    // hero-then-corridor with a flat solid-dark gap band between them, which fixed the ordering but
    // reads as an abrupt hard-edged cut (sharp line in, sharp line out) — not what the reference image
    // actually does: measuring its brightness per row shows a gradual dip to dark and a gradual rise
    // back out, not a flat block with hard edges. Rebuilt mid.webp accordingly as a 941×3574 canvas:
    // transparent hero rows, then a ~230px gradient fading that transparency UP to solid dark
    // (#0e1430) right where the hero rows end, then the corridor art whose own first ~230 rows are
    // alpha-blended FROM that same dark color back to the real corridor colors — a proper cross-fade
    // through black with no hard seam either direction (widened from an initial ~170px per request,
    // for a visibly bigger dark gap between the two scenes). out-fg.webp (the character) is unchanged:
    // opaque for its own first 1672 rows, transparent for the rest. DOOR is the brightness-threshold
    // measurement from before (source rows 694–1365, columns 300–597 → x-center 450, y-center 1030,
    // height 671 — shifted down by the 1672px hero height the corridor sits after: center y 1030→2702):
    // rendering this exact (x, y, h) through the same rAF transform math at several scroll positions
    // (0.65 through 0.82) keeps the colosseum silhouette and the two walking figures consistently
    // centered through the whole zoom in that render, so this geometry itself checks out. If the live
    // zoom still lands off-center after this round, it's worth a hard refresh before re-testing — mid.webp
    // and out-fg.webp keep the same filenames release to release, so a browser can easily be holding an
    // older cached copy of one of them while running the newest JS built against the newer file's
    // coordinates, which would desync exactly like this.
    // NEAR_Y is unchanged (192→1864), but `near` itself (a separate nearest-arch asset, layered in
    // front of the corridor for extra depth) is dropped for this art: the new corridor art already
    // paints its own complete, detailed archway, so the extra layer was pure redundancy — worse, its
    // own semi-transparent arch shape, revealed mid-pan, didn't line up with the corridor's real
    // doorway and showed as a stray dark patch inside it. `near: null` turns it off completely (same
    // as the desktop scene already does).
    IW: 941, IH: 3574, TOP: 0, PAD: 374, DOOR: { x: 450, y: 2702, h: 671 },
    near: null, NEAR_Y: 0, bgF: 0.7, fgF: 1, panEnd: 0.5, zoomStart: 0.5,
    bg: '/images/servers/mobile/out-bg.webp', mid: '/images/servers/mobile/mid.webp', fg: '/images/servers/mobile/out-fg.webp', bgH: 1672,
    // New arena-reveal art: ar-floor.webp is now a FULL 941×1672 canvas (the stands/crowd/tunnel and
    // the floor combined into one image, with a transparent wedge at its own top for the sky layer
    // to show through — the converging dark side-walls framing that gap are part of this image, not
    // a separate arMid layer), so it's placed at FLY (AR_FLOOR_Y) 0 instead of the old 1305, and
    // arMid is dropped entirely (null), the same way the desktop scene already has no arMid.
    AW: 941, AH: 1672, FLY: 0, sky: '/images/servers/mobile/ar-sky.webp', arMid: null, floor: '/images/servers/mobile/ar-floor.webp',
  },
  d: {
    IW: 1182, IH: 1330, TOP: 0, PAD: 150, DOOR: { x: 582, y: 1053, h: 284 },
    near: null, NEAR_Y: 0, bgF: 0.6, fgF: 1, panEnd: 0.36, zoomStart: 0.34,
    bg: '/images/servers/desktop/d-bg.webp', mid: '/images/servers/desktop/d-front.webp', fg: '/images/servers/desktop/d-fg.webp', bgH: 1330,
    AW: 1672, AH: 941, FLY: 670, sky: '/images/servers/desktop/d-ar.webp', arMid: null, floor: '/images/servers/desktop/d-ar-floor.webp',
  },
};

// Screens wider than 4:5 get the desktop painting — exactly the original's isWide().
const isWide = (w: number, h: number) => w / h > 0.8;

export type ScrollStoryCopy = {
  kicker: string;
  title: string;
  lead: string;
  done: boolean;
  days: number; hours: number; mins: number; secs: number;
  d: string; h: string; m: string; s: string; started: string;
  register: string;
  arenaTitle: string;
  /** Second beat, shown over the corridor (after the hero copy fades, before the door-zoom): its own
   *  kicker/title/body, with the Register CTA — the hero beat never carries the CTA or this copy. */
  roadKicker: string;
  roadTitle: string;
  roadBody: string;
  /** Third beat, "welcome to the arena": fades in once the door-zoom settles and stays up — it only
   *  leaves by lifting away as the real page content (participants, etc.) scrolls up over the still-
   *  pinned arena, exactly like the ground-truth prototype's `#welcome` + `lift` mechanic. */
  madeIt: string;
  arenaBody: string;
};

export default function ScrollStory({ copy, onRegister, headerRef, suppressHeaderRef, onHeaderSolidChange }: {
  copy: ScrollStoryCopy; onRegister: () => void;
  /** The fixed site-header wrapper (ServersTournamentPage renders it): faded by this component's own
   *  rAF loop, using the exact same scroll-progress values (`p`, `into`) everything else here already
   *  reads — visible at the very top, faded out well before the corridor/door-zoom/"welcome to the
   *  arena" beats (which it was visually fighting), then faded back in as the real page content
   *  (participants onward) scrolls into view. Continuous and reversible, so it fades the same way on
   *  scroll-up as scroll-down, and shares the `p`/`into` smoothing already in this loop — no extra
   *  CSS transition needed. */
  headerRef?: RefObject<HTMLDivElement | null>;
  /** When true, headerRef is forced to opacity 0 instead of its normal scroll-driven value — set
   *  while the full-screen coverflow or register dialog is open, each of which has its own always-
   *  solid header, so the two don't double up on screen. A plain ref (not state) since it's read
   *  every rAF frame and must never retrigger this effect. */
  suppressHeaderRef?: RefObject<boolean>;
  /** Called (only on change, not every frame) with whether the header should show its solid
   *  background + full "Plato AR" wordmark right now — true once scrolled well into the Participants
   *  zone, false everywhere else (Hero, corridor/arena), using the same zone-phase threshold the
   *  opacity fade already reaches full visibility at. Lets the header look collapsed/transparent over
   *  the Hero and solid once real content is behind it, without re-introducing a scrollY-based toggle
   *  independent of this component's own animation phases. */
  onHeaderSolidChange?: (solid: boolean) => void;
}) {
  // `.sv-story` is both the tall scroll track AND the pin container: its own height (set in CSS) is
  // the scroll distance the rAF loop reads progress from, and `.sv-story-stage` sticky-pins inside it.
  // `storyRef.current.nextElementSibling` is the real page content that follows (servers grid, etc.) —
  // used the same way the original's separate `zoneRef` was, without needing to restructure the page.
  const lastHeaderSolidRef = useRef(false);
  const storyRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const bgRef = useRef<HTMLDivElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const fgRef = useRef<HTMLDivElement | null>(null);
  const midImgRef = useRef<HTMLImageElement | null>(null);
  const fgTopRef = useRef<HTMLImageElement | null>(null);
  const nearRef = useRef<HTMLDivElement | null>(null);
  const nearImgRef = useRef<HTMLImageElement | null>(null);
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const arInRef = useRef<HTMLDivElement | null>(null);
  const arSkyRef = useRef<HTMLImageElement | null>(null);
  const arMidRef = useRef<HTMLImageElement | null>(null);
  const arFloorRef = useRef<HTMLImageElement | null>(null);
  const raysRef = useRef<HTMLDivElement | null>(null);
  const shadeRef = useRef<HTMLDivElement | null>(null);
  const scrimBRef = useRef<HTMLDivElement | null>(null);
  const dimRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);
  const heroCopyRef = useRef<HTMLDivElement | null>(null);
  const copyRef = useRef<HTMLDivElement | null>(null);
  const copyTextRef = useRef<HTMLDivElement | null>(null);
  const arenaCopyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Shared tilt input, -1..1 per axis: the phone's gyroscope, or the mouse on desktop — ported
    // from the original's useTilt.js (inlined here since this mounts once).
    const tiltState = { x: 0, y: 0 };
    const clampTilt = (v: number) => Math.max(-1, Math.min(1, v));
    let gyroBase: number | null = null;
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.gamma == null) return;
      if (gyroBase == null) gyroBase = e.beta ?? 0;
      tiltState.x = clampTilt(e.gamma / 40) * 0.6;
      tiltState.y = clampTilt(((e.beta ?? 0) - gyroBase) / 40) * 0.6;
    };
    window.addEventListener('deviceorientation', onOrient);
    const askTiltPermission = () => {
      try {
        const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
        if (D && typeof D.requestPermission === 'function') D.requestPermission().catch(() => undefined);
      } catch { /* not supported */ }
    };
    window.addEventListener('touchend', askTiltPermission, { once: true });
    window.addEventListener('click', askTiltPermission, { once: true });
    const finePointer = matchMedia('(pointer:fine)').matches;
    const onPointerMove = (e: PointerEvent) => {
      tiltState.x = (e.clientX / window.innerWidth - 0.5) * 2;
      tiltState.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    if (finePointer) window.addEventListener('pointermove', onPointerMove);

    let IW = 0, IH = 0, BGH = 0, TOP = 0, FG_PAD = 0, DOOR: Door = { x: 0, y: 0, h: 0 }, AW = 0, AH = 0, AR_FLOOR_Y = 0,
      BGF = 1, FGF = 1, PANEND = 0.5, ZSTART = 0.5, NEAR: number | null = null, mode = '';
    let vw = 0, vh = 0, colw = 0, k = 1, maxPan = 0, kBg = 1, bgOffX = 0, bgMaxPan = 0;

    const layout = () => {
      const stage = stageRef.current, frame = frameRef.current, bg = bgRef.current, fg = fgRef.current, near = nearRef.current;
      if (!stage || !frame || !bg || !fg || !near) return;
      vw = document.documentElement.clientWidth || window.innerWidth;
      vh = stage.clientHeight || window.innerHeight;
      const md: 'm' | 'd' = isWide(vw, vh) ? 'd' : 'm';
      if (md !== mode) {
        mode = md;
        const c = SCENES[md];
        IW = c.IW; IH = c.IH; BGH = c.bgH; TOP = c.TOP; DOOR = c.DOOR; AW = c.AW; AH = c.AH;
        FG_PAD = c.PAD; AR_FLOOR_Y = c.FLY; BGF = c.bgF; FGF = c.fgF; PANEND = c.panEnd; ZSTART = c.zoomStart;
        NEAR = c.near ? c.NEAR_Y : null;
        near.style.display = c.near ? '' : 'none';
        if (c.near && nearImgRef.current) nearImgRef.current.src = c.near;
        if (bgImgRef.current) bgImgRef.current.src = c.bg;
        if (midImgRef.current) midImgRef.current.src = c.mid;
        if (fgTopRef.current) fgTopRef.current.src = c.fg;
        if (arSkyRef.current) arSkyRef.current.src = c.sky;
        if (arFloorRef.current) arFloorRef.current.src = c.floor;
        if (c.arMid && arMidRef.current) { arMidRef.current.src = c.arMid; arMidRef.current.style.display = ''; }
        else if (arMidRef.current) arMidRef.current.style.display = 'none';
        stage.classList.toggle('wide', md === 'd');
      }
      colw = vw;
      stage.style.setProperty('--colw', `${colw}px`);
      // Was `(colw / IW) * 1.04` — fits the painting's WIDTH to the screen and assumes its height
      // then easily covers the screen too, which held for the old art (a 941×2823 canvas, much
      // taller per unit width than any phone screen). The new art's canvas is 941×1672 — not nearly
      // as tall relative to its width — so width-only fitting left it shorter than the viewport,
      // showing a band of the stage's own dark background at the bottom on load and sliding to the
      // top while scrolling. Math.max(…, vh / IH) makes k whichever of the two is larger, so the
      // scaled painting always covers the full screen both ways (like CSS `object-fit: cover`),
      // cropping a bit of width or height instead of ever gapping — and still matches the old art's
      // numbers exactly, since width-fit already covered height there.
      k = Math.max(colw / IW, vh / IH) * 1.04;
      const w = `${IW * k}px`;
      fg.style.width = w; near.style.width = w;
      // `bg` gets its OWN cover-scale against its own native height (`BGH`), not the shared `k` above
      // (which is sized to cover against `IH` — the much taller combined mid/fgTop canvas on the new
      // mobile scene, where bg is only the 1672px-tall hero shot). Using the shared k here left bg
      // under-scaled (1672×k came out shorter than the viewport), so it could never fully cover the
      // screen at any scroll position — the stage's own dark background showed through the gap. See
      // the `bgH` field comment on the Scene type for the full story. For the desktop scene, where
      // bg/mid/fg all share one canvas (bgH === IH), kBg === k and nothing changes.
      kBg = Math.max(colw / IW, vh / BGH) * 1.04;
      bg.style.width = `${IW * kBg}px`;
      bgOffX = (colw - IW * kBg) / 2;
      bgMaxPan = BGH * kBg - vh;
      if (NEAR != null) {
        near.style.top = `${NEAR * k}px`;
        near.style.transformOrigin = `${DOOR.x * k}px ${(DOOR.y - NEAR) * k}px`;
      }
      if (fgTopRef.current) fgTopRef.current.style.top = `${-FG_PAD * k}px`;
      maxPan = IH * k - vh;
    };
    layout();
    window.addEventListener('resize', layout);
    // iOS Safari resizes the *visual* viewport (not `window`) as its address bar collapses/expands
    // on scroll — `window`'s 'resize' event never fires for that. Without this, `vh`/`maxPan`/`k`
    // stay pinned to whatever height was measured on load, so the painted layers end up sized for
    // a shorter (bar-expanded) screen than the one actually visible once the bar hides mid-scroll.
    const vv = window.visualViewport;
    vv?.addEventListener('resize', layout);

    let cur = 0, tx = 0, ty = 0, raf = 0;
    const loop = () => {
      const story = storyRef.current;
      const zone = story?.nextElementSibling as HTMLElement | null;
      if (story && bgRef.current && fgRef.current) {
        const sr = story.getBoundingClientRect();
        const tgt = clamp(-sr.top / (story.offsetHeight - vh));
        cur = reduce ? tgt : lerp(cur, tgt, 0.1);
        const p = cur;
        const zr = zone?.getBoundingClientRect();
        const into = zr ? Math.max(0, vh - zr.top) : 0;
        const q = zr ? clamp(-zr.top / Math.max(1, zr.height - vh)) : 0;
        const m = reduce ? 0 : 1;
        tx = lerp(tx, tiltState.x, 0.06) * m;
        ty = lerp(ty, tiltState.y, 0.06) * m;

        // A: first screen + vertical pan. Foreground moves 1x, the colosseum behind lags at BGF.
        const pan = ease(seg(p, 0.04, PANEND));
        const offX = (colw - IW * k) / 2;
        const top0 = TOP * k;
        const fy = -(top0 + (maxPan - top0) * pan);
        // `bg` pans through its OWN (independently-scaled, see `kBg` above) range, driven by the same
        // `pan` phase-progress rather than `fy` — `fy` is sized for the much taller combined mid/fgTop
        // canvas, and reusing it here (the old code) dragged bg far outside its own short, independently-
        // covering range, reopening the exact gap kBg's bigger scale was meant to close. On the desktop
        // scene bgH===IH so kBg===k and bgTop0/bgMaxPan come out identical to top0/maxPan — this is a
        // no-op change there, `fy` and the expression below produce the same number.
        const bgTop0 = TOP * kBg;
        const bgFy = -(bgTop0 + (bgMaxPan - bgTop0) * pan);
        bgRef.current.style.transform = tf(bgOffX + tx * 3, bgFy * BGF + ty * 4);
        if (fgTopRef.current) fgTopRef.current.style.transform = `translate3d(0,${(FGF - 1) * fy}px,0)`;

        // B: zoom through the lit door.
        const zt = easeIn(seg(p, ZSTART, 0.84));
        const z = lerp(1, Math.max(4, (1.6 * vh) / (DOOR.h * k)), zt);
        const dX = DOOR.x * k, dY = DOOR.y * k;
        const sx = lerp(offX + dX, colw / 2, zt), sy = lerp(dY - maxPan, vh / 2, zt);
        const fx = zt > 0 ? sx - z * dX : offX, fyy = zt > 0 ? sy - z * dY : fy;
        fgRef.current.style.transform = tf(fx + tx * 7, fyy + ty * 6, z);
        if (NEAR != null && nearRef.current) {
          nearRef.current.style.transform = tf(tx * 6, ty * 4, 1 + 0.9 * zt + 0.04 * seg(p, 0.3, 0.5));
          // Hidden on first view (it's the nearest arch, meant to be glimpsed as the corridor
          // approaches) — without this it sits at a fixed offset and its top edge pokes into the
          // bottom of the screen even at p=0, reading as a stray cropped shape rather than a reveal.
          nearRef.current.style.opacity = String(seg(p, 0.32, 0.46));
        }

        // C: the arena comes out of the light; sky, stands and floor arrive at different depths.
        if (flashRef.current) flashRef.current.style.opacity = String(seg(p, 0.66, 0.84) - seg(p, 0.86, 0.97));
        const ar = seg(p, 0.83, 0.9);
        if (arenaRef.current) {
          arenaRef.current.style.opacity = String(ar);
          const arw = lerp(colw, vw, ease(seg(p, 0.9, 1)));
          arenaRef.current.style.setProperty('--arw', `${arw}px`);
          const a = Math.max(arw / AW, vh / (AH * 0.82));
          const aw = AW * a, ah = AH * a;
          if (arInRef.current) {
            arInRef.current.style.width = `${aw}px`;
            arInRef.current.style.height = `${ah}px`;
            arInRef.current.style.transform = tf((arw - aw) / 2, clamp(vh * 0.55 - ah * 0.55, vh - ah, 0));
          }
          const ent = easeOut(seg(p, 0.83, 1));
          const drift = q * vh;
          const origin = `50% ${ah * 0.55}px`;
          if (arSkyRef.current) {
            arSkyRef.current.style.transformOrigin = origin;
            arSkyRef.current.style.transform = tf(tx * -6, ty * -4 + drift * -0.04, lerp(1.12, 1, ent));
          }
          if (arMidRef.current) {
            arMidRef.current.style.transformOrigin = origin;
            arMidRef.current.style.transform = tf(tx * -14, ty * -8 + drift * -0.1, lerp(1.25, 1, ent));
          }
          if (arFloorRef.current) {
            arFloorRef.current.style.top = `${AR_FLOOR_Y * a}px`;
            arFloorRef.current.style.transformOrigin = '50% 0';
            arFloorRef.current.style.transform = tf(tx * -24, ty * -14 + drift * -0.2, lerp(1.5, 1, ent));
          }
        }
        if (frameRef.current) frameRef.current.style.visibility = ar >= 1 ? 'hidden' : 'visible';
        // Reaches fully opaque (not capped at .9) once well into the zone, so the pinned arena
        // (sky/clouds included) is completely hidden behind the sponsors/final-CTA content rather
        // than showing a faint wash of it through a never-quite-solid dim.
        if (dimRef.current) dimRef.current.style.opacity = String(clamp(into / (vh * 0.7)));
        if (raysRef.current) raysRef.current.style.transform = tf(tx * -30, ty * -20);
        if (hintRef.current) hintRef.current.style.opacity = String(1 - seg(p, 0, 0.05));
        if (shadeRef.current) shadeRef.current.style.opacity = String(1 - seg(p, 0.02, 0.16));

        // Hero copy (beat 1): kicker/title/lead/countdown only, top-left, through the walk-up — fades
        // out early so beat 2 can take over before the corridor is fully on screen.
        if (heroCopyRef.current) {
          const o = 1 - seg(p, 0.16, 0.26);
          heroCopyRef.current.style.opacity = String(o);
          heroCopyRef.current.classList.toggle('on', o > 0.5);
          heroCopyRef.current.style.transform = `translate3d(${tx * -6}px,${(1 - o) * 18 + ty * -4}px,0)`;
        }
        // Road copy (beat 2): "fight for your server" + the Register CTA, left-aligned over the
        // corridor, crossfading in as beat 1 leaves and fading out right before the door-zoom takes over.
        const roadO = seg(p, 0.18, 0.3) - seg(p, 0.52, 0.56);
        if (copyRef.current) {
          // Opacity and the pointer-events-enabling '.on' class live on the OUTER wrapper, which is
          // never transformed. The tilt/enter drift below moves only the inner text (copyTextRef) —
          // the Register button stays geometrically still. A continuously-animating transform right
          // under a finger during a tap is exactly the kind of thing iOS Safari's touch-to-click
          // heuristic treats as a drag/scroll rather than a tap, silently swallowing the click; this
          // is almost certainly why this CTA (unlike the identical, untransformed button in the
          // normal-flow final-CTA section) wasn't registering presses.
          copyRef.current.style.opacity = String(roadO);
          copyRef.current.classList.toggle('on', roadO > 0.5);
        }
        if (copyTextRef.current) {
          copyTextRef.current.style.transform = `translate3d(${tx * -6}px,${(1 - roadO) * 24 + ty * -4}px,0)`;
        }
        // Welcome copy (beat 3): "welcome to the arena", fades in once the door-zoom settles (ported
        // from the reference's `#welcome` + `lift`) — it has no p-based fade-out of its own; it only
        // leaves by lifting away as the real page content (participants, etc.) scrolls up over the
        // arena, which is still pinned behind it the whole time.
        let welcomeO = seg(p, 0.88, 0.92);
        if (arenaCopyRef.current) {
          welcomeO *= 1 - clamp(into / (vh * 0.55));
          arenaCopyRef.current.style.opacity = String(welcomeO);
          arenaCopyRef.current.classList.toggle('on', welcomeO > 0.5);
          arenaCopyRef.current.style.transform = `translate3d(${tx * -6}px,${(1 - welcomeO) * 24 + ty * -4 - into}px,0)`;
        }
        if (scrimBRef.current) scrimBRef.current.style.opacity = String(Math.max(roadO, welcomeO));

        // Site header: stays fully visible through the hero's own pan (p up to ~0.3, still "just
        // scenery" — was fading out far too early, at p=0.16, while still clearly in the hero) and
        // only fades out as the corridor/door-zoom actually takes over, well before the "welcome to
        // the arena" beat (p=0.18+ for road-copy, 0.88+ for welcome) — that corridor→arena hide is
        // unchanged (confirmed good). Then faded back in as the real page content (participants
        // onward) scrolls up into view. `.sv-zone` has its own 40svh (0.4·vh) padding-top before the
        // Participants heading actually appears (so the pinned arena stays visible a bit longer
        // first) — subtracting that out and using a short 0.2·vh ramp means the header is already
        // fully back by the time that heading is on screen, instead of still ramping up when the
        // user first sees it. Math.max keeps it continuous and symmetric on scroll-up too.
        const intoContent = Math.max(0, into - vh * 0.4);
        const zonePhase = zr ? clamp(intoContent / (vh * 0.2)) : 0;
        if (headerRef?.current) {
          let hdrO: number;
          if (suppressHeaderRef?.current) {
            hdrO = 0;
          } else {
            const heroPhase = 1 - seg(p, 0.3, 0.42);
            hdrO = Math.max(heroPhase, zonePhase);
          }
          headerRef.current.style.opacity = String(hdrO);
          headerRef.current.style.pointerEvents = hdrO > 0.05 ? 'auto' : 'none';
        }
        if (onHeaderSolidChange) {
          // Solid (background + full wordmark) only once well into the Participants zone — same
          // threshold the opacity fade above is already fully visible at — never during the Hero or
          // the corridor/arena beats in between, where it stays the collapsed transparent look.
          const wantSolid = zonePhase > 0.5;
          if (wantSolid !== lastHeaderSolidRef.current) {
            lastHeaderSolidRef.current = wantSolid;
            onHeaderSolidChange(wantSolid);
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', layout);
      vv?.removeEventListener('resize', layout);
      window.removeEventListener('deviceorientation', onOrient);
      window.removeEventListener('touchend', askTiltPermission);
      window.removeEventListener('click', askTiltPermission);
      if (finePointer) window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <>
      {/* .sv-story-stage and .sv-story are now SIBLINGS (not parent/child): the stage's own
         margin-bottom cancels its height out of the flow, so .sv-story's 640svh is what actually
         provides the scroll distance, and the stage — sticky within the shared `.sv-pin` ancestor
         the page wraps both of these plus everything below in — keeps pinning straight through it
         AND through all the normal-flow content that follows, exactly like the reference's own
         `.pin`/`.stage`/`#story` structure. */}
      <div className="sv-story-stage" ref={stageRef}>
        <div className="sv-story-frame" ref={frameRef}>
          <div className="sv-story-L" ref={bgRef}><img ref={bgImgRef} alt="" draggable={false} /></div>
          <div className="sv-story-L sv-story-fg" ref={fgRef}>
            <img ref={midImgRef} alt="Underground corridor of stone arches leading to a bright gate" draggable={false} />
            <img ref={fgTopRef} className="sv-story-fgtop" alt="A warrior on a stone ledge beside a huge pillar, looking out at a snowy colosseum" draggable={false} />
            <div className="sv-story-L sv-story-near" ref={nearRef}><img ref={nearImgRef} alt="" draggable={false} /></div>
          </div>
        </div>
        <div className="sv-story-arena" ref={arenaRef}>
          <div className="sv-story-L" ref={arInRef}>
            <img ref={arSkyRef} alt="" draggable={false} />
            <img ref={arMidRef} alt="Inside the arena: stone stands and crowd" draggable={false} />
            <img ref={arFloorRef} className="sv-story-arfloor" alt="" draggable={false} />
          </div>
        </div>
        <div className="sv-story-rays" ref={raysRef} />
        <div className="sv-story-shade" ref={shadeRef} />
        <div className="sv-story-scrimB" ref={scrimBRef} />
        <div className="sv-story-dim" ref={dimRef} />
        <div className="sv-story-flash" ref={flashRef} />

        <div className="sv-story-hero" ref={heroCopyRef}>
          <span className="sv-kicker">{copy.kicker}</span>
          <h1>{copy.title}</h1>
          <p>{copy.lead}</p>
          {!copy.done ? (
            <div className="sv-count sm" role="timer" aria-live="off">
              <div><b>{copy.days}</b><span>{copy.d}</span></div>
              <div><b>{copy.hours}</b><span>{copy.h}</span></div>
              <div><b>{copy.mins}</b><span>{copy.m}</span></div>
              <div><b>{copy.secs}</b><span>{copy.s}</span></div>
            </div>
          ) : <p style={{ color: '#f2b56b', fontWeight: 700 }}>{copy.started}</p>}
        </div>

        <div className="sv-story-copy" ref={copyRef}>
          <div ref={copyTextRef}>
            <span className="sv-kicker">{copy.roadKicker}</span>
            <h1>{copy.roadTitle}</h1>
            <p>{copy.roadBody}</p>
          </div>
          <div className="sv-cta">
            <button type="button" className="sv-b p" onClick={onRegister}>{copy.register}</button>
          </div>
        </div>

        <div className="sv-story-welcome" ref={arenaCopyRef}>
          <span className="sv-kicker">{copy.madeIt}</span>
          <h2>{copy.arenaTitle}</h2>
          <p>{copy.arenaBody}</p>
        </div>

        <div className="sv-story-hint" ref={hintRef} aria-hidden="true" />
      </div>
      <div className="sv-story" ref={storyRef} />
    </>
  );
}
