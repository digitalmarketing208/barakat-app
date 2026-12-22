// Pure helpers for the saved wishlist / recently viewed lists (src/store.tsx). Node-safe, unit-tested.

/** Re-applies heart toggles made before the saved wishlist was read, in order, on top of the saved list. */
export function applyToggles(saved: string[], toggles: string[]): string[] {
  let n = saved.filter((x, i) => saved.indexOf(x) === i);
  for (const h of toggles) n = n.includes(h) ? n.filter((x) => x !== h) : [h, ...n];
  return n;
}

/** Products viewed before the saved list was read come first; duplicates dropped, capped. */
export function mergeRecent(early: string[], saved: string[], max = 12): string[] {
  const out: string[] = [];
  for (const h of [...early, ...saved]) if (!out.includes(h)) out.push(h);
  return out.slice(0, max);
}
