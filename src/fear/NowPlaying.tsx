import { useRef, useState } from 'react';
import { TRACKS } from './config';
import { useNowPlaying } from './player';
import { Back10Icon, Close, Fwd10Icon, PauseIcon, PlayIcon } from './ui';

const fmt = (seconds: number) => {
  const s = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

/**
 * Floating now-playing widget for the whole /fear micro-site: a collapsed round "tap to listen"
 * button that expands into a now-playing bar. Plays through a hidden official YouTube embed (see
 * player.ts) started on the visitor's first interaction anywhere on the page, never on load — no
 * browser allows unmuted autoplay before a user gesture, and this is also the only audio source here
 * that isn't a self-hosted copy of someone else's recording.
 *
 * Renders nothing at all while `TRACKS` (config.ts) is empty, rather than guess at a video and risk
 * linking the wrong one. The prev/next question: with only one song queued, the two side buttons seek
 * ±10s on that song instead — once a second track is added, swap them to call `next`/`prev` and move
 * between tracks (see player.ts, which already supports a whole playlist through the same hook).
 */
export default function NowPlaying() {
  const [open, setOpen] = useState(false);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const { track, status, elapsed, duration, toggle, seekBy, seekToFraction } = useNowPlaying(TRACKS, ytHostRef);

  if (!track) return null;

  const playing = status === 'playing';
  const pct = duration ? Math.min(100, (elapsed / duration) * 100) : 0;

  return (
    <>
      {/* A plain host, never given JSX children of its own: the actual YouTube target div is created
         and appended into it imperatively (see player.ts), so React never has a virtual-DOM record of
         anything inside it and can't be upset by YouTube replacing that element with its iframe. Sized
         real and tiny rather than display:none — the IFrame API doesn't reliably keep playing a player
         it can't measure. */}
      <div ref={ytHostRef} className="now-playing__yt" aria-hidden="true" />

      {!open ? (
        <button type="button" className="now-playing-fab" onClick={() => setOpen(true)} aria-label={`Open now playing — ${track.title}`}>
          <span className={`now-playing-fab__disc ${playing ? 'is-spinning' : ''}`} aria-hidden="true" />
          {playing && <span className="now-playing-fab__live" aria-hidden="true" />}
          <span className="now-playing-fab__tag vt">tap to listen</span>
        </button>
      ) : (
        <div className="now-playing-bar" role="dialog" aria-label="Now playing">
          <button type="button" className="now-playing-bar__close" onClick={() => setOpen(false)} aria-label="Minimize"><Close /></button>
          <div className="now-playing-bar__top">
            <span className={`now-playing-bar__disc ${playing ? 'is-spinning' : ''}`} aria-hidden="true" />
            <div className="now-playing-bar__meta">
              <div className="now-playing-bar__eyebrow vt">Now playing</div>
              <div className="now-playing-bar__title">{track.title}</div>
              <div className="now-playing-bar__artist">{track.artist}</div>
            </div>
          </div>

          <div
            className="now-playing-bar__progress"
            role="slider"
            tabIndex={0}
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              seekToFraction((e.clientX - r.left) / r.width);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') seekBy(-5);
              if (e.key === 'ArrowRight') seekBy(5);
            }}
          >
            <span className="now-playing-bar__progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="now-playing-bar__times vt">
            <span>{fmt(elapsed)}</span>
            <span>{fmt(duration)}</span>
          </div>

          <div className="now-playing-bar__controls">
            <button type="button" className="btn-square" onClick={() => seekBy(-10)} aria-label="Back 10 seconds"><Back10Icon /></button>
            <button type="button" className="now-playing-bar__play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <button type="button" className="btn-square" onClick={() => seekBy(10)} aria-label="Forward 10 seconds"><Fwd10Icon /></button>
          </div>
        </div>
      )}
    </>
  );
}
