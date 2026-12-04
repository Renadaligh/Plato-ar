import { useEffect, useState } from 'react';
import { BIRTHDAY } from './config';

/** Current time, refreshed every `ms` milliseconds. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/** True when `?preview=birthday` is in the address (for the team to see the birthday look early; the finished picture also needs the dashboard login). */
export const previewing = () => { try { return new URLSearchParams(window.location.search).get('preview') === 'birthday'; } catch { return false; } };

/** True once the birthday moment has arrived (or while previewing). */
export function useBirthday() {
  const now = useNow(30000);
  return previewing() || now >= BIRTHDAY.getTime();
}
