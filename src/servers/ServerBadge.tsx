import type { ServerInfo } from './config';

/** The server's small pill badge — the standard "two people" glyph: one bigger figure fully in front,
 *  and a smaller one peeking out behind its upper-right shoulder (matches the user's exact reference
 *  icon), in the server's own badge colours (see `badge` in config.ts). */
export default function ServerBadge({ server, className = 'sv-sbadge' }: { server: ServerInfo; className?: string }) {
  const { bg, fg, border } = server.badge;
  return (
    <svg className={className} viewBox="0 0 48 24" role="img" aria-label={server.id}>
      <rect x="1" y="1" width="46" height="22" rx="11" fill={bg} stroke={border} strokeWidth="2" />
      <g fill={fg} stroke="none">
        {/* Back person: smaller, upper-right, drawn first so the front one overlaps it. */}
        <circle cx="29.5" cy="7.6" r="3.3" />
        <path d="M23.2 19.6c0-4.3 2.6-6.1 6.3-6.1s6.3 1.8 6.3 6.1z" />
        {/* Front person: bigger, centred-left, on top. */}
        <circle cx="18.5" cy="9" r="4.4" />
        <path d="M10 20.6c0-5.1 3.3-7.3 8.5-7.3s8.5 2.2 8.5 7.3z" />
      </g>
    </svg>
  );
}
