import { go } from '../hooks/nav';

// A solid navy cover lives outside React's route tree, so lazy loading cannot
// expose the outgoing snapshot, white corridor or an empty Suspense fallback.
let pending: { cover: HTMLDivElement; timeout: number; fade: Animation | null; leaving: boolean } | null = null;

function clearReturn() {
  const current = pending;
  if (!current) return;
  pending = null;
  window.clearTimeout(current.timeout);
  current.fade?.cancel();
  current.cover.remove();
}

export function startExplorerReturn(to: string) {
  if (pending) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof Element.prototype.animate !== 'function') {
    go(to);
    return;
  }
  const cover = document.createElement('div');
  cover.setAttribute('aria-hidden', 'true');
  cover.dataset.svReturnCover = '';
  Object.assign(cover.style, { position: 'fixed', inset: '0', zIndex: '2147483647', background: '#0e1430', opacity: '0', pointerEvents: 'auto' });
  document.body.appendChild(cover);
  const current = { cover, timeout: window.setTimeout(clearReturn, 5000), fade: null as Animation | null, leaving: false };
  pending = current;
  current.fade = cover.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
  void current.fade.finished.then(() => {
    if (pending !== current) return;
    cover.style.opacity = '1';
    current.fade?.cancel();
    current.fade = null;
    current.leaving = true;
    go(to);
  }).catch(() => {});
}

// If the explorer unmounts for a different reason before navigation, cancel.
export function cancelUncommittedExplorerReturn() {
  if (pending && !pending.leaving) clearReturn();
}

// Called only by the tournament after the anchor has been restored. Two frames
// let the scroll story and fixed header settle behind the opaque cover.
export function revealTournamentReturn() {
  const current = pending;
  if (!current?.leaving || current.fade) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (pending !== current || current.fade) return;
    current.fade = current.cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'cubic-bezier(.2,.65,.3,1)', fill: 'forwards' });
    void current.fade.finished.then(() => { if (pending === current) clearReturn(); }).catch(() => {});
  }));
}
