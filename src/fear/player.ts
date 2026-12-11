import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

// Minimal surface of the YouTube IFrame Player API that this file touches — the real thing is much
// bigger, this just keeps `any` out of the rest of the file.
interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  loadVideoById(videoId: string): void;
  cueVideoById(videoId: string): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
}
interface YTNamespace {
  Player: new (el: string | HTMLElement, opts: Record<string, unknown>) => YTPlayer;
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number; CUED: number };
}
declare global {
  interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void }
}

// The IFrame API script calls a single global `onYouTubeIframeAPIReady` once it's loaded, however many
// players end up using it — so the loader (and its promise) are module-level, shared by every mount.
let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prevReady?.(); resolve(window.YT!); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  });
  return apiPromise;
}

export type NowPlayingStatus = 'loading' | 'ready' | 'playing' | 'paused' | 'ended' | 'unavailable';
export interface Track { title: string; artist: string; youtubeId: string }

/**
 * Drives one hidden YouTube player mounted at `elementId` for a whole playlist, plus the "start on the
 * visitor's first interaction anywhere on the page" behaviour (true autoplay-with-sound on page load
 * is blocked by every modern browser; a prior user gesture — any click, tap, key press or scroll — is
 * what actually unlocks it). The player itself is created once, for `tracks[0]`; prev/next switch the
 * same player to a different video with `loadVideoById`/`cueVideoById` rather than tearing it down and
 * rebuilding it, so there's no visible reload between tracks.
 */
export function useNowPlaying(tracks: Track[], hostRef: React.RefObject<HTMLElement | null>) {
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<NowPlayingStatus>(tracks.length ? 'loading' : 'unavailable');
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const player = useRef<YTPlayer | null>(null);
  const autoplayOnReady = useRef(false);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const statusRef = useRef(status);
  statusRef.current = status;
  const hasTracks = tracks.length > 0;

  // created once, for the first track; later tracks are swapped into this same player (see the index
  // effect below), so this effect intentionally does not depend on `index`.
  //
  // The target element is created here with plain DOM calls and appended into `hostRef.current`
  // rather than rendered as JSX: the YouTube IFrame API replaces whatever element it's given with its
  // own <iframe>, outside React's knowledge. If that element were instead one React rendered (e.g. a
  // `<div id={elementId} />` in NowPlaying's JSX), React would still believe it owns that node, and the
  // next time NowPlaying re-renders — which happens continuously while a track plays, via the
  // elapsed-time effect below — React's reconciler tries to diff against a node that's no longer there,
  // throwing `NotFoundError: Failed to execute 'insertBefore' on 'Node'` and crashing the whole page
  // (this is exactly what was happening: harmless until the first interaction started playback, fatal
  // on the very next re-render after that, which is why it looked like "any button" crashed the site).
  // `hostRef`'s own element has no JSX children, so React never looks inside it and never notices.
  useEffect(() => {
    if (!hasTracks) return undefined;
    const host = hostRef.current;
    if (!host) return undefined;
    let cancelled = false;
    const mount = document.createElement('div');
    host.appendChild(mount);
    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      player.current = new YT.Player(mount, {
        width: '2',
        height: '2',
        videoId: tracksRef.current[0].youtubeId,
        playerVars: { playsinline: 1, controls: 0, modestbranding: 1, rel: 0, fs: 0 },
        events: {
          onReady: (e: { target: YTPlayer }) => {
            setDuration(e.target.getDuration());
            setStatus('ready');
            if (autoplayOnReady.current) e.target.playVideo();
          },
          onStateChange: (e: { data: number; target: YTPlayer }) => {
            if (e.data === YT.PlayerState.PLAYING) { setStatus('playing'); setDuration(e.target.getDuration()); }
            else if (e.data === YT.PlayerState.PAUSED) setStatus('paused');
            else if (e.data === YT.PlayerState.CUED) { setDuration(e.target.getDuration()); setElapsed(0); setStatus('ready'); }
            else if (e.data === YT.PlayerState.ENDED) {
              const n = tracksRef.current.length;
              if (n <= 1) { e.target.seekTo(0, true); e.target.playVideo(); setElapsed(0); } // loop the one track directly: setIndex to the SAME value below wouldn't re-run the track-switch effect, so nothing would restart it
              else setIndex((i) => (i + 1) % n);
            }
          },
        },
      });
    });
    return () => {
      cancelled = true;
      player.current?.destroy();
      player.current = null;
      host.replaceChildren(); // clears whatever's there now, iframe included — safe regardless of what YouTube did to `mount`
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasTracks]);

  // track switches (prev/next, or auto-advance on end) reuse the same player instead of recreating it
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; } // index 0 is already loaded above
    const t = tracksRef.current[index];
    const p = player.current;
    if (!p || !t) return;
    setElapsed(0);
    if (statusRef.current === 'playing' || statusRef.current === 'ended') p.loadVideoById(t.youtubeId); // autoplays
    else p.cueVideoById(t.youtubeId);
  }, [index]);

  // the elapsed-time readout only needs to move while something is actually playing
  useEffect(() => {
    if (status !== 'playing') return undefined;
    const t = window.setInterval(() => {
      const p = player.current;
      if (p) setElapsed(p.getCurrentTime());
    }, 500);
    return () => window.clearInterval(t);
  }, [status]);

  const play = useCallback(() => {
    if (player.current) player.current.playVideo();
    else autoplayOnReady.current = true; // API/player not ready yet — fire as soon as it is
  }, []);
  const pause = useCallback(() => player.current?.pauseVideo(), []);
  const toggle = useCallback(() => { if (statusRef.current === 'playing') pause(); else play(); }, [play, pause]);
  const seekBy = useCallback((deltaSeconds: number) => {
    const p = player.current;
    if (!p) return;
    const t = Math.max(0, Math.min(duration || Infinity, p.getCurrentTime() + deltaSeconds));
    p.seekTo(t, true);
    setElapsed(t);
  }, [duration]);
  const seekToFraction = useCallback((fraction: number) => {
    const p = player.current;
    if (!p || !duration) return;
    const t = Math.max(0, Math.min(duration, fraction * duration));
    p.seekTo(t, true);
    setElapsed(t);
  }, [duration]);
  const next = useCallback(() => setIndex((i) => (i + 1) % tracksRef.current.length), []);
  const prev = useCallback(() => setIndex((i) => (i - 1 + tracksRef.current.length) % tracksRef.current.length), []);

  // first interaction anywhere on the page (not just on the widget) starts playback once
  useEffect(() => {
    if (!hasTracks) return undefined;
    const start = () => play();
    const opts: AddEventListenerOptions = { once: true, passive: true, capture: true };
    document.addEventListener('pointerdown', start, opts);
    document.addEventListener('keydown', start, opts);
    document.addEventListener('touchstart', start, opts);
    return () => {
      document.removeEventListener('pointerdown', start, true);
      document.removeEventListener('keydown', start, true);
      document.removeEventListener('touchstart', start, true);
    };
  }, [hasTracks, play]);

  return { track: tracks[index], index, count: tracks.length, status, elapsed, duration, toggle, seekBy, seekToFraction, next, prev };
}
