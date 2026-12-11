import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { appPath, BASE, go, goSection, takeAnchor, upgradeLegacyHash } from './nav';

export type Route = { page: 'home' | 'news' | 'game' | 'tournament' | 'tournaments' | 'bracket' | 'view' | 'join' | 'fear' | 'servers-tournament' | 'admin'; id?: string; key: string };

/** Path routing: /news · /tournaments · /games/<id> · /bracket[/<id>] · /v/<id> (view) · /j/<id> (join) · /t/<id> (tournament) · /servers-tournament · /admin.
 *  Anything else (/, /#games, …) is the home page. The server answers every path with index.html. */
function parse(): Route {
  upgradeLegacyHash();
  const p = appPath();
  const seg = p.split('/').filter(Boolean);
  const id = seg[1] ? decodeURIComponent(seg[1]) : undefined;
  if (seg.length === 1 && /^[0-9a-f]{8}$/i.test(seg[0])) return { page: 'join', id: seg[0].toLowerCase(), key: `join:${seg[0].toLowerCase()}` }; // short registration link
  switch (seg[0]) {
    case 'admin': return { page: 'admin', key: 'admin' };
    case 'fear': return { page: 'fear', id, key: `fear:${id ?? ''}` }; // the birthday page: /fear, /fear/burn, /fear/paint, /fear/control-room
    case 'servers-tournament': return { page: 'servers-tournament', id, key: id ? `servers-tournament:${id}` : 'servers-tournament' };
    case 'news': return { page: 'news', key: 'news' };
    case 'games': if (id) return { page: 'game', id, key: `game:${id}` }; break;
    case 'view': case 'v': if (id) return { page: 'view', id, key: `view:${id}` }; break;
    case 'join': case 'j': if (id) return { page: 'join', id, key: `join:${id}` }; break;
    case 'tournaments': if (!id) return { page: 'tournaments', key: 'tournaments' }; // falls through
    case 't': if (id) return { page: 'tournament', id, key: `tournament:${id}` }; break;
    case 'bracket': return { page: 'bracket', id, key: `bracket:${id ?? ''}` };
  }
  return { page: 'home', key: 'home' };
}

/** Clicks on in-site links change the page without a reload; "#games"-style links from another page go home first. */
function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  const raw = a.getAttribute('href') ?? '';
  // These routes are served directly by Cloudflare Pages Functions.
  if (/^\/api(?:[/?#]|$)/.test(raw) || /^\/(?:v|view)\//.test(raw) || /^\/[0-9a-f]{8}v\/?(?:[?#]|$)/i.test(raw)) return;
  if (raw.startsWith('/') && !raw.startsWith('//')) { e.preventDefault(); go(raw); }
  else if (raw.startsWith('#') && raw.length > 1) { e.preventDefault(); goSection(raw.slice(1)); }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(parse);

  useEffect(() => {
    // page switch: the browser cross-fades the old page into the new one (like the language switch); older browsers and "reduce motion" just switch
    let previous = parse();
    const on = () => {
      const r = parse();
      const sameTournament = previous.page === 'servers-tournament' && r.page === 'servers-tournament';
      const unchanged = previous.key === r.key;
      previous = r;
      if (unchanged && sameTournament) return;
      const apply = () => setRoute((p) => (p.key === r.key ? p : r));
      const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
      const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (typeof d.startViewTransition === 'function' && !calm && !sameTournament) d.startViewTransition(() => { flushSync(apply); });
      else apply();
    };
    window.addEventListener('popstate', on);
    window.addEventListener('hashchange', on); // a hand-typed old "#/…" address
    window.addEventListener('plato:nav', on);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('popstate', on); window.removeEventListener('hashchange', on);
      window.removeEventListener('plato:nav', on); document.removeEventListener('click', onClick);
    };
  }, []);

  // After a page switch: new page starts at the top, or jumps to the in-page target (#games, …) once it has rendered.
  useEffect(() => {
    const id = takeAnchor() || window.location.hash.slice(1);
    // The tournament owns its anchor: its lazy page restores it before paint.
    if (route.page === 'servers-tournament' && !route.id && /^(?:sv-servers|servers(?::[a-z]+)?)$/.test(id)) return;
    const target = id && id !== 'top' ? document.getElementById(id) : null;
    if (target) target.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
    else window.scrollTo({ left: 0, top: 0, behavior: 'instant' as ScrollBehavior });
    // an old "/#games" link: scroll there, then drop the hash from the address bar
    if (window.location.hash) window.history.replaceState(null, '', BASE + appPath() + window.location.search);
  }, [route.key]);

  return route;
}
