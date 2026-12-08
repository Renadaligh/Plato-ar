import type { ServerInfo } from './config';

/** The server's small pill badge — one solid filled person in front, and a second person drawn only as
 *  a thin outline/arc (head + shoulder) peeking out behind its upper-right side — matches the user's
 *  exact reference icon. In the server's own badge colours (see `badge` in config.ts). */
export default function ServerBadge({ server, className = 'sv-sbadge' }: { server: ServerInfo; className?: string }) {
  const { bg, fg, border } = server.badge;
  return (
    <svg className={className} viewBox="0 0 48 24" role="img" aria-label={server.id}>
      <rect x="1" y="1" width="46" height="22" rx="11" fill={bg} stroke={border} strokeWidth="2" />
      <g fill={fg} stroke={fg}>
        <circle cx="20" cy="9" r="4.2" stroke="none" />
        <path d="M12.4 19.6c0-4.6 3.3-6.6 7.6-6.6s7.6 2 7.6 6.6z" stroke="none" />
        <path d="M26 5.1a4 4 0 0 1 0 7.8" fill="none" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M28.6 13.6c3 .8 4.9 2.8 5.1 6" fill="none" strokeWidth="1.9" strokeLinecap="round" />
      </g>
    </svg>
  );
}
