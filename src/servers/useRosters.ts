import { useCallback, useEffect, useRef, useState } from 'react';
export type Team = { id: number; player1: string; player2: string };
export type Rosters = Record<string, Team[]>;
export function useRosters() {
  const [teams, setTeams] = useState<Rosters | null>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const n = ++seq.current; setFailed(false);
    try {
      const r = await fetch('/api/servers-tournament', { cache: 'no-store' });
      if (!r.ok) throw new Error();
      const j = await r.json();
      if (!j.ok || !j.teams || !j.counts) throw new Error();
      if (n === seq.current) { setTeams(j.teams); setCounts(j.counts); }
    } catch { if (n === seq.current) setFailed(true); }
  }, []);
  useEffect(() => { void load(); const refresh = () => { if (!document.hidden) void load(); }; const timer = window.setInterval(refresh, 30000); window.addEventListener('focus', refresh); return () => { ++seq.current; clearInterval(timer); window.removeEventListener('focus', refresh); }; }, [load]);
  return { teams, counts, failed, load };
}
