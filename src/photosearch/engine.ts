// Search by photo engine (2.5.0). Behind two flags, both OFF: PHOTO_SEARCH (the screens) and PHOTO_SEARCH_ENGINE (matching).
// Planned free in-app approach (DESIGN-NOTES "Tech note"): a nightly script embeds every catalogue front photo with
// MobileCLIP into one static int8 file on the Shopify CDN (EXPO_PUBLIC_PHOTO_SEARCH_INDEX_URL); the phone embeds the
// customer's photo on device and takes the nearest by cosine similarity, with a low-confidence cut-off.
// The on-device model is not bundled yet, so matchPhoto() returns { status: 'unavailable' } and the app shows an honest
// "not ready" screen with the assistant / text-search routes. It never invents results.
import { PHOTO_SEARCH_ENGINE } from '../config';

export type Match = { handle: string; score: number; why: ('shape' | 'colour' | 'material')[] };
export type PhotoResult = { status: 'ok'; matches: Match[]; read: { shape?: string; colour?: string; material?: string } }
  | { status: 'low'; matches: Match[] } | { status: 'unavailable' };

/** Below this best similarity the "no clear match" screen shows instead of results (tune on ~100 real photos first). */
export const LOW_CONFIDENCE = 0.24;

/** Cosine similarity of two equal-length vectors (0 when either is empty). */
export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
/** Nearest catalogue entries; status 'low' when the best one is under the cut-off. Pure, for when the engine lands. */
export function rank(query: ArrayLike<number>, index: { handle: string; v: ArrayLike<number> }[], k = 24): PhotoResult {
  const scored = index.map((e) => ({ handle: e.handle, score: cosine(query, e.v), why: [] as Match['why'] })).sort((x, y) => y.score - x.score).slice(0, k);
  if (!scored.length || scored[0].score < LOW_CONFIDENCE) return { status: 'low', matches: scored.slice(0, 2) };
  return { status: 'ok', matches: scored, read: {} };
}

export async function matchPhoto(_uri: string): Promise<PhotoResult> {
  if (!PHOTO_SEARCH_ENGINE) return { status: 'unavailable' };
  // Engine not bundled in 2.5.0: even with the flag on, report unavailable rather than guess.
  return { status: 'unavailable' };
}
