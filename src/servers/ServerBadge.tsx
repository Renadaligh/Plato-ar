import type { ServerInfo } from './config';

/** The server's small pill badge. The two-person glyph itself is the user's own reference image
 *  (public/images/servers/badge-people.png: a solid front person + an outline-only person behind,
 *  exactly as supplied) used as a CSS mask, not a hand-drawn SVG shape — this guarantees a pixel-exact
 *  match instead of an approximation. The mask is colour-agnostic (it's just a shape), so it still
 *  tints to each server's own `fg` colour the same way the old inline SVG did, and the surrounding
 *  pill keeps its own `bg`/`border` colours too (see `badge` in config.ts). */
export default function ServerBadge({ server, className = 'sv-sbadge' }: { server: ServerInfo; className?: string }) {
  const { bg, fg, border } = server.badge;
  return (
    <span className={className} role="img" aria-label={server.id} style={{ background: bg, borderColor: border }}>
      <span className="m" style={{ backgroundColor: fg }} />
    </span>
  );
}
