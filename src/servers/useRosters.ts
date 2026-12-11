import { useCallback, useEffect, useRef, useState } from 'react';
export type Player = { id: number; username: string };
export type Rosters = Record<string, Player[]>;
export function useRosters() {
  const [players, setPlayers] = useState<Rosters | null>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const n = ++seq.current; setFailed(false);
    try {
      const r = await fetch('/api/servers-tournament', { cache: 'no-store' });
      if (!r.ok) throw new Error();
      const j = await r.json();
      if (!j.ok || !j.players || !j.counts) throw new Error();
      if (n === seq.current) { setPlayers(j.players); setCounts(j.counts); }
    } catch { if (n === seq.current) setFailed(true); }
  }, []);
  useEffect(() => { void load(); const refresh = () => { if (!document.hidden) void load(); }; const timer = window.setInterval(refresh, 30000); window.addEventListener('focus', refresh); return () => { ++seq.current; clearInterval(timer); window.removeEventListener('focus', refresh); }; }, [load]);
  return { players, counts, failed, load };
}
