// F9 compare frames: up to 3 handles, kept in memory for the session.
import { useEffect, useState } from 'react';

export const MAX_COMPARE = 3;
let list: string[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const compareList = () => list;
/** Adds or removes a handle. Returns 'full' (and changes nothing) when a fourth frame is chosen. */
export function toggleCompare(h: string): 'added' | 'removed' | 'full' {
  if (list.includes(h)) { list = list.filter((x) => x !== h); emit(); return 'removed'; }
  if (list.length >= MAX_COMPARE) return 'full';
  list = [...list, h]; emit(); return 'added';
}
export function clearCompare() { list = []; emit(); }
export function setCompare(next: string[]) { list = next.slice(0, MAX_COMPARE); emit(); }

export function useCompare() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return list;
}
