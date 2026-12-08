import type { ServerInfo } from './config';

/** The server's small pill badge. The two-person glyph itself is the user's own reference image
 *  (public/images/servers/badge-people.png: a solid front person + an outline-only person behind,
 *  exactly as supplied) used as a CSS mask, not a hand-drawn SVG shape — this guarantees a pixel-exact
 *  match instead of an approximation. The mask is colour-agnostic (it's just a shape), so it still
 *  tints to each server's own `fg` colour the same way the old inline SVG did. Only the English server’s black badge receives a thin white inset outline for contrast. */
export default function ServerBadge({ server, className = 'sv-sbadge' }: { server: ServerInfo; className?: string }) {
  const { bg, fg } = server.badge;
  return (
    <span className={className} role="img" aria-label={server.id} style={{ background: bg, ...(server.id === 'en' ? { outline: '1.5px solid #fff', outlineOffset: '-1.5px' } : {}) }}>
      <span className="m" style={{ backgroundColor: fg }} />
    </span>
  );
}
