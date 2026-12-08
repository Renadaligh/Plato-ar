import type { ServerInfo } from './config';

/** The server's small pill badge — two equal, fully-filled person silhouettes side by side (matches the
 *  reference "two people" icon exactly, instead of the old one-solid + one-outline pairing), in the
 *  server's own badge colours (see `badge` in config.ts). */
export default function ServerBadge({ server, className = 'sv-sbadge' }: { server: ServerInfo; className?: string }) {
  const { bg, fg, border } = server.badge;
  return (
    <svg className={className} viewBox="0 0 48 24" role="img" aria-label={server.id}>
      <rect x="1" y="1" width="46" height="22" rx="11" fill={bg} stroke={border} strokeWidth="2" />
      {/* Same person shape (head + shoulders), drawn twice, overlapping slightly in the middle —
         right figure on top, matching the reference's layering. */}
      <g fill={fg} stroke="none">
        <g transform="translate(16,0)">
          <circle cx="0" cy="8.4" r="4.1" />
          <path d="M-7 20.2c0-5.2 3.1-7.6 7-7.6s7 2.4 7 7.6z" />
        </g>
        <g transform="translate(31,0)">
          <circle cx="0" cy="8.4" r="4.1" />
          <path d="M-7 20.2c0-5.2 3.1-7.6 7-7.6s7 2.4 7 7.6z" />
        </g>
      </g>
    </svg>
  );
}
