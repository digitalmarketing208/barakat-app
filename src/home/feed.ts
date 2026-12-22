// Home feed: the runtime home manifest (contract: src/home/types.ts, plan: docs/REDESIGN-PLAN.md 4.2).
//
// Public API
//   useHomeFeed(): HomeFeed            React hook for HomeScreen. Returns { sections, source, updatedAt, refresh }.
//                                      Synchronous on first render (cache or bundled default, never empty/blank),
//                                      fetches on first use, on return to foreground when older than 15 min,
//                                      on reconnect, and when refresh() is called (pull-to-refresh). No boot wiring needed.
//   initHome(): void                   Sync restore (last good manifest from disk, else bundled). Idempotent.
//   refreshHome(opts?): Promise<bool>  Fetch the Shopify page "app-home" (Storefront API, body = JSON).
//   getHome() / homeMeta() / subscribeHome(fn)   Non-React access.
//   visibleSections(manifest, now)     Sections inside their startsAt/endsAt window (pure).
//   validateHome(raw, domain)          Untrusted JSON -> HomeManifest | null (pure; never throws).
//   homeCacheKey(country?)             Disk-cache key (per store).
//
// Rules: unknown section types / builtin keys are skipped; media must be https on cdn.shopify.com or the active
// store domain (else the section, or the single slide/tile, is dropped); dates use the offers trusted clock;
// malformed JSON or a network error keeps the last good manifest; no page means the bundled default.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { SHOPIFY, activeCountry, cacheScope, type CountryCode } from '../config';
import { cacheDelete, cacheRead, cacheWrite } from '../offline';
import { onReconnect } from '../net/status';
import { trustedNow } from '../offers/clock';
import { bodyToJson, noteServerDate } from '../offers/manifest';
import bundled from './home.default.json';
import {
  BUILTIN_KEYS, HERO_RATIO, LINK_SCREENS,
  type BuiltinKey, type HomeFeed, type HomeManifest, type HomeSection, type HomeSource, type L10n, type Link, type LinkScreen,
  type HeroSlide, type RailSection, type TileItem, type VideoSection, type VideoTab,
} from './types';

export const HOME_PAGE_HANDLE = 'app-home';
/** Refresh on foreground only when the last fetch is older than this. */
export const HOME_STALE_MS = 15 * 60 * 1000;

// ---- validation (pure) ------------------------------------------------------------------------------------------
const ISO_ZONED = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const HANDLE = /^[a-z0-9][a-z0-9-]*$/i;
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const handle = (v: unknown): string | undefined => { const s = str(v); return HANDLE.test(s) ? s : undefined; };

/** Text in both languages. A plain string is used for both; a missing language falls back to the other. */
function text(v: unknown): L10n | null {
  if (typeof v === 'string') return v.trim() ? { ar: v.trim(), en: v.trim() } : null;
  if (!isObj(v)) return null;
  const ar = str(v.ar), en = str(v.en);
  if (!ar && !en) return null;
  return { ar: ar || en, en: en || ar };
}

/** https on cdn.shopify.com or the store's own domain (with or without www). */
export function isAllowedMedia(url: string, domain: string): boolean {
  const m = /^https:\/\/([^/?#:@\s]+)(?:[/?#]|$)/i.exec(url);
  if (!m) return false;
  const host = m[1].toLowerCase();
  const d = domain.toLowerCase().replace(/^www\./, '');
  return host === 'cdn.shopify.com' || (!!d && (host === d || host === `www.${d}`));
}
const mediaUrl = (v: unknown, domain: string): string | null => { const s = str(v); return s && isAllowedMedia(s, domain) ? s : null; };
/** Per-language media; both URLs must pass. */
function media(v: unknown, domain: string): L10n | null {
  const t = text(v);
  if (!t || !isAllowedMedia(t.ar, domain) || !isAllowedMedia(t.en, domain)) return null;
  return t;
}

function link(v: unknown): Link {
  if (!isObj(v)) return {};
  const out: Link = {};
  const c = handle(v.collection), p = handle(v.product), sc = str(v.screen);
  if (c) out.collection = c;
  if (p) out.product = p;
  if ((LINK_SCREENS as readonly string[]).includes(sc)) out.screen = sc as LinkScreen;
  const t = text(v.title);
  if (t) out.title = t;
  return out;
}

/** Returns the window fields, or null when a date is present but invalid / reversed (the item is then dropped). */
function windowOf(v: Obj): { startsAt?: string; endsAt?: string } | null {
  const out: { startsAt?: string; endsAt?: string } = {};
  for (const k of ['startsAt', 'endsAt'] as const) {
    if (v[k] === undefined || v[k] === null || v[k] === '') continue;
    const s = str(v[k]);
    if (!ISO_ZONED.test(s) || !Number.isFinite(Date.parse(s))) return null;
    out[k] = s;
  }
  if (out.startsAt && out.endsAt && Date.parse(out.endsAt) <= Date.parse(out.startsAt)) return null;
  return out;
}

const ratio = (v: unknown, d?: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v > 0.1 && v < 20 ? v : d);
const posInt = (v: unknown, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 1 ? Math.min(Math.floor(v), max) : undefined);

function section(raw: unknown, i: number, domain: string): HomeSection | null {
  if (!isObj(raw)) return null;
  const id = str(raw.id) || `${str(raw.type) || 'section'}-${i}`;
  switch (raw.type) {
    case 'hero': {
      if (!Array.isArray(raw.slides)) return null;
      const slides: HeroSlide[] = [];
      raw.slides.forEach((x, j) => {
        if (!isObj(x)) return;
        const image = media(x.image, domain);
        const w = windowOf(x);
        if (!image || !w) return;
        slides.push({ id: str(x.id) || `${id}-${j}`, image, ratio: ratio(x.ratio, HERO_RATIO), link: link(x.link), label: text(x.label) ?? { ar: '', en: '' }, ...w });
      });
      return slides.length ? { type: 'hero', id, slides } : null;
    }
    case 'video': {
      const video = media(raw.video, domain), poster = media(raw.poster, domain), heading = text(raw.heading);
      const r = ratio(raw.ratio), w = windowOf(raw);
      if (!video || !poster || !heading || !r || !w) return null;
      const out: VideoSection = { type: 'video', id, video, poster, ratio: r, heading, ...w };
      const low = raw.videoLow === undefined ? null : media(raw.videoLow, domain);
      if (low) out.videoLow = low;
      if (raw.posterFit === 'contain' || raw.posterFit === 'cover') out.posterFit = raw.posterFit;
      const sub = text(raw.sub);
      if (sub) out.sub = sub;
      if (isObj(raw.cta)) { const l = text(raw.cta.label); if (l) out.cta = { label: l, link: link(raw.cta.link) }; }
      if (Array.isArray(raw.tabs)) {
        const tabs: VideoTab[] = [];
        for (const t of raw.tabs) {
          if (!isObj(t)) continue;
          const label = text(t.label), collection = handle(t.collection);
          if (label && collection) tabs.push({ label, collection });
        }
        if (tabs.length) out.tabs = tabs;
      }
      const count = posInt(raw.count, 60);
      if (count) out.count = count;
      return out;
    }
    case 'tiles': {
      if (!Array.isArray(raw.items)) return null;
      const items: TileItem[] = [];
      raw.items.forEach((x, j) => {
        if (!isObj(x)) return;
        const image = mediaUrl(x.image, domain), label = text(x.label);
        if (image && label) items.push({ key: str(x.key) || `${id}-${j}`, label, image, link: link(x.link) });
      });
      return items.length ? { type: 'tiles', id, items } : null;
    }
    case 'rail': {
      const collection = handle(raw.collection), title = text(raw.title);
      if (!collection || !title) return null;
      const out: RailSection = { type: 'rail', id, collection, title };
      const sub = text(raw.sub);
      if (sub) out.sub = sub;
      if (raw.sort === 'best' || raw.sort === 'new') out.sort = raw.sort;
      const limit = posInt(raw.limit, 50);
      if (limit) out.limit = limit;
      return out;
    }
    case 'banner': {
      const image = media(raw.image, domain), r = ratio(raw.ratio);
      if (!image || !r) return null;
      const l = link(raw.link);
      return Object.keys(l).length ? { type: 'banner', id, image, ratio: r, link: l } : { type: 'banner', id, image, ratio: r };
    }
    case 'builtin': {
      const key = str(raw.key);
      return (BUILTIN_KEYS as readonly string[]).includes(key) ? { type: 'builtin', id, key: key as BuiltinKey } : null;
    }
    default:
      return null; // unknown type: skipped, never an error
  }
}

/** Validate untrusted JSON. Bad sections are dropped; returns null only when it is not a v1 manifest at all. */
export function validateHome(raw: unknown, domain: string): HomeManifest | null {
  if (!isObj(raw) || raw.version !== 1 || !Array.isArray(raw.sections)) return null;
  const seen = new Set<string>();
  const sections: HomeSection[] = [];
  raw.sections.forEach((r, i) => {
    const s = section(r, i, domain);
    if (!s) return;
    let id = s.id, n = 2;
    while (seen.has(id)) id = `${s.id}-${n++}`; // unique React keys
    seen.add(id);
    sections.push(id === s.id ? s : { ...s, id });
  });
  return { version: 1, updatedAt: str(raw.updatedAt), sections };
}

/** Page body (Shopify wraps it in HTML) -> manifest, or null when malformed. */
export function parseHomeBody(body: string, domain: string): HomeManifest | null {
  try { return validateHome(JSON.parse(bodyToJson(body)), domain); } catch { return null; }
}

const live = (w: { startsAt?: string; endsAt?: string }, now: number) =>
  (!w.startsAt || now >= Date.parse(w.startsAt)) && (!w.endsAt || now < Date.parse(w.endsAt));

/** Sections inside their date window at `now` (hero slides filtered one by one; an empty hero is removed). */
export function visibleSections(m: HomeManifest, now: number): HomeSection[] {
  const out: HomeSection[] = [];
  for (const s of m.sections) {
    if (s.type === 'hero') {
      const slides = s.slides.filter((x) => live(x, now));
      if (slides.length) out.push(slides.length === s.slides.length ? s : { ...s, slides });
    } else if (s.type === 'video') {
      if (live(s, now)) out.push(s);
    } else out.push(s);
  }
  return out;
}

/** Earliest start/end after `now` (ms), so the hook can re-render exactly when a section appears or ends. */
export function nextHomeBoundary(m: HomeManifest, now: number): number | null {
  let best: number | null = null;
  const see = (iso?: string) => { if (!iso) return; const t = Date.parse(iso); if (t > now && (best === null || t < best)) best = t; };
  for (const s of m.sections) {
    if (s.type === 'hero') s.slides.forEach((x) => { see(x.startsAt); see(x.endsAt); });
    if (s.type === 'video') { see(s.startsAt); see(s.endsAt); }
  }
  return best;
}

// ---- store ------------------------------------------------------------------------------------------------------
/** Per store: the UAE store has its own app-home page, so its manifest is cached apart from the Saudi one. */
export const homeCacheKey = (c?: CountryCode) => `${c ? cacheScope(c) : cacheScope()}home:manifest:v1`;
type Saved = { manifest: HomeManifest; fetchedAt: number };
type State = { manifest: HomeManifest; source: HomeSource; fetchedAt: number | null };

const EMPTY: HomeManifest = { version: 1, updatedAt: '', sections: [] };
/** The bundled snapshot of the live homepage, validated against the active store's domain. */
export const bundledHome = (): HomeManifest => {
  const m = validateHome(bundled, SHOPIFY.domain) ?? EMPTY;
  // The bundled snapshot is the Saudi store's home (sale, collections). Other stores get only the built-in sections.
  let sa = true;
  try { sa = activeCountry() === 'SA'; } catch { /* tests without config */ }
  return sa ? m : { ...m, sections: m.sections.filter((x) => x.type === 'builtin') };
};

let state: State = { manifest: EMPTY, source: 'default', fetchedAt: null };
let inited = false;
let lastAttempt = 0;
let inflight: Promise<boolean> | null = null;
const subs = new Set<() => void>();
const set = (next: State) => { state = next; subs.forEach((f) => { try { f(); } catch { /* ignore */ } }); };

export const subscribeHome = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const getHome = () => state.manifest;
export const homeMeta = () => ({ source: state.source, fetchedAt: state.fetchedAt, updatedAt: state.manifest.updatedAt });

/** Synchronous start-up: last good manifest from disk, else the bundled default. Idempotent. */
export function initHome() {
  if (inited) return;
  inited = true;
  const s = cacheRead<Saved>(homeCacheKey());
  const m = s ? validateHome(s.manifest, SHOPIFY.domain) : null;
  if (s && m) set({ manifest: m, source: 'cache', fetchedAt: typeof s.fetchedAt === 'number' ? s.fetchedAt : null });
  else set({ manifest: bundledHome(), source: 'default', fetchedAt: null });
}

/** Result of reading the page: `{ body: null }` = the page does not exist; `null` = request failed. */
export type HomePageResult = { body: string | null } | null;
export type RefreshHomeOptions = { timeoutMs?: number; fetchPage?: () => Promise<HomePageResult> };

async function storefrontPage(timeoutMs: number): Promise<HomePageResult> {
  if (!SHOPIFY.token) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(`https://${SHOPIFY.domain}/api/${SHOPIFY.apiVersion}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': SHOPIFY.token },
      body: JSON.stringify({ query: `query AppHome { page(handle: "${HOME_PAGE_HANDLE}") { body updatedAt } }` }),
      signal: ctl.signal,
    });
    if (!res.ok) return null;
    noteServerDate(res.headers.get('date'));
    const json = await res.json() as { data?: { page?: { body?: string | null } | null } };
    if (!json.data) return null;
    return { body: json.data.page?.body ?? null };
  } catch { return null; } finally { clearTimeout(timer); }
}

/** Apply a page read. Exported for tests. Returns true when the page was read (even if unchanged). */
export function applyHomePage(r: HomePageResult, now = trustedNow()): boolean {
  initHome();
  if (!r) return false; // network failure: keep what we have
  if (r.body === null || !r.body.trim()) {
    // No page (or empty): the bundled default is the answer. Forget any cached manifest for this store.
    cacheDelete(homeCacheKey());
    if (state.source !== 'default') set({ manifest: bundledHome(), source: 'default', fetchedAt: now });
    else state = { ...state, fetchedAt: now };
    return true;
  }
  const m = parseHomeBody(r.body, SHOPIFY.domain);
  if (!m || !m.sections.length) return false; // malformed or empty: keep the last good manifest
  cacheWrite(homeCacheKey(), { manifest: m, fetchedAt: now } satisfies Saved);
  if (state.source === 'default' || m.updatedAt !== state.manifest.updatedAt || !m.updatedAt) set({ manifest: m, source: 'network', fetchedAt: now });
  else state = { ...state, source: 'network', fetchedAt: now }; // same version: no re-render
  return true;
}

/** Fetch the app-home page now. Concurrent calls share one request. */
export function refreshHome(opts: RefreshHomeOptions = {}): Promise<boolean> {
  initHome();
  if (inflight) return inflight;
  lastAttempt = Date.now();
  const load = opts.fetchPage ?? (() => storefrontPage(opts.timeoutMs ?? 8000));
  inflight = load().then((r) => applyHomePage(r), () => false).finally(() => { inflight = null; });
  return inflight;
}

/** Refresh only when the last attempt is older than HOME_STALE_MS (foreground / reconnect). */
export function refreshHomeIfStale(): Promise<boolean> {
  return Date.now() - lastAttempt >= HOME_STALE_MS ? refreshHome() : Promise.resolve(false);
}

/** Test helper: forget in-memory state (the disk cache is left alone). */
export function __resetHomeForTests() { inited = false; lastAttempt = 0; inflight = null; state = { manifest: EMPTY, source: 'default', fetchedAt: null }; }

// ---- hook -------------------------------------------------------------------------------------------------------
let launched = false;
type AppStateMod = { AppState: { addEventListener(t: 'change', f: (s: string) => void): { remove(): void } } };

/**
 * Home sections for HomeScreen. First render is synchronous (cache or bundled default).
 * Fetches once per launch, on foreground when stale (15 min), on reconnect; `refresh()` forces a fetch.
 * Re-renders when the manifest changes and when a dated section starts or ends.
 */
export function useHomeFeed(): HomeFeed {
  initHome();
  const snap = useSyncExternalStore(subscribeHome, () => state, () => state);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!launched) { launched = true; void refreshHome(); }
    let sub: { remove(): void } | null = null;
    try {
      // Lazy so plain-Node tests can import this module without React Native.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { AppState } = require('react-native') as AppStateMod;
      sub = AppState.addEventListener('change', (s) => { if (s === 'active') { setTick((n) => n + 1); void refreshHomeIfStale(); } });
    } catch { /* not in React Native */ }
    const off = onReconnect(() => { void refreshHomeIfStale(); });
    return () => { sub?.remove(); off(); };
  }, []);

  // Re-render at the next start/end moment (and at least every 30 min, so a long-open app stays right).
  useEffect(() => {
    const now = trustedNow();
    const nb = nextHomeBoundary(snap.manifest, now);
    const wait = Math.min(nb === null ? 30 * 60 * 1000 : Math.max(nb - now + 50, 50), 30 * 60 * 1000);
    const t = setTimeout(() => setTick((n) => n + 1), wait);
    return () => clearTimeout(t);
  }, [snap.manifest, tick]);

  return useMemo<HomeFeed>(() => ({
    sections: (() => {
      const now = trustedNow();
      const v = visibleSections(snap.manifest, now);
      return v.length ? v : visibleSections(bundledHome(), now); // never render an empty home
    })(),
    source: snap.source,
    updatedAt: snap.manifest.updatedAt,
    refresh: () => refreshHome(),
  // tick: re-evaluate date windows
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [snap, tick]);
}
