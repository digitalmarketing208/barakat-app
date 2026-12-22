// Barakat branches: 36 optical branches (Barakat Optical) + 8 Al Barakat Hearing Care Centers.
// Source of truth for hours/phones = Google Business Profile (via the website branch locator). Bundled copy in
// src/data/branches.json; optional remote refresh from EXPO_PUBLIC_BRANCHES_URL (same JSON shape) with an
// on-disk cache, so a changed hour or phone ships without an app release. Invalid remote data is ignored.
import { useEffect, useMemo, useState } from 'react';
import raw from './data/branches.json';
import { cacheRead, cacheWrite } from './offline';
import { activeStore, cacheScope } from './config';
import { dayHours, fmt12 as fmt12Impl, isOpenAt, ksaNow as ksaNowImpl, parseShifts, hhmm } from './central/hours';

export type BranchType = 'optical' | 'hearing';
export type Branch = {
  /** shop code (B1xx optical, C1xx hearing); used for bookings and the ERP gateway branchId */
  code: string;
  type: BranchType;
  name: string; nameAr: string;
  city: string; cityAr: string;
  addr: string;
  /** Arabic address when the data has one ('' = none). */
  addrAr: string;
  /** dialable number, '' = none (falls back to the hotline) */
  tel: string;
  lat: number; lng: number;
  /** Sat–Thu hours "HH:MM-HH:MM[,HH:MM-HH:MM]"; '' = closed */
  hours: string;
  /** Friday hours, same format; '' = closed */
  fri: string;
  /** Google Maps place link ('' = use coordinates) */
  maps: string;
};

const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validates one entry; returns null if anything the app relies on is missing or malformed. */
export function toBranch(v: unknown): Branch | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!str(o.code) || !o.code || !str(o.name) || !o.name || !num(o.lat) || !num(o.lng)) return null;
  if (Math.abs(o.lat) > 90 || Math.abs(o.lng) > 180) return null;
  const type: BranchType = o.type === 'hearing' ? 'hearing' : 'optical';
  const hours = str(o.hours) ? o.hours : '';
  const fri = str(o.fri) ? o.fri : '';
  if ((hours && !parseShifts(hours).length) || (fri && !parseShifts(fri).length)) return null;
  const tel = str(o.tel) ? o.tel.replace(/[^\d+]/g, '') : '';
  const maps = str(o.maps) && /^https:\/\//.test(o.maps) ? o.maps : '';
  return {
    code: o.code, type, name: o.name, nameAr: str(o.nameAr) && o.nameAr ? o.nameAr : o.name,
    city: str(o.city) ? o.city : '', cityAr: str(o.cityAr) ? o.cityAr : str(o.city) ? o.city : '',
    addr: str(o.addr) ? o.addr : '', addrAr: str(o.addrAr) ? o.addrAr : '', tel, lat: o.lat, lng: o.lng, hours, fri, maps,
  };
}

/** Whole-list validation. A list with too few valid entries is rejected (keeps the bundled data). */
export function parseBranches(v: unknown, min = 10): Branch[] | null {
  const arr = Array.isArray(v) ? v : v && typeof v === 'object' && Array.isArray((v as { branches?: unknown }).branches) ? (v as { branches: unknown[] }).branches : null;
  if (!arr) return null;
  const seen = new Set<string>();
  const out: Branch[] = [];
  for (const x of arr) { const b = toBranch(x); if (b && !seen.has(b.code)) { seen.add(b.code); out.push(b); } }
  return out.length >= min ? out : null;
}

const BUNDLED = parseBranches(raw, 1) ?? [];
// Per country: Saudi = bundled list + optional EXPO_PUBLIC_BRANCHES_URL; UAE = only EXPO_PUBLIC_AE_BRANCHES_URL (none = no branches).
const remoteUrl = () => activeStore().branchesUrl;
const cacheKey = () => `${cacheScope()}central:branches:v1`;

let all: Branch[] = BUNDLED;
// The country is set at launch, after this module loaded: drop the Saudi list on first use when the store has none.
let countryApplied = false;
const applyCountry = () => {
  if (countryApplied) return;
  countryApplied = true;
  if (!activeStore().bundledBranches) { all = []; BRANCHES.splice(0, BRANCHES.length); }
};
/** False when the active country has no branch list (UAE without EXPO_PUBLIC_AE_BRANCHES_URL): Branches tab and booking hide. */
export const hasBranches = () => activeStore().bundledBranches || !!remoteUrl();
/** Optical branches only, kept as the same array instance (updated in place) for older importers. */
export const BRANCHES: Branch[] = BUNDLED.filter((b) => b.type === 'optical');
const listeners = new Set<() => void>();

function setAll(list: Branch[]) {
  all = list;
  BRANCHES.splice(0, BRANCHES.length, ...list.filter((b) => b.type === 'optical'));
  listeners.forEach((f) => f());
}

export const allBranches = () => { applyCountry(); return all; };
export const branchesOf = (type?: BranchType | 'all') => { applyCountry(); return !type || type === 'all' ? all : all.filter((b) => b.type === type); };
export const branchByCode = (code: string | undefined | null) => { applyCountry(); return code ? all.find((b) => b.code === code) : undefined; };
/** Finds a branch by code, or by English/Arabic name (old deep links and route params used the name). */
export function findBranch(key: string | undefined | null): Branch | undefined {
  if (!key) return undefined;
  applyCountry();
  const k = key.trim().toLowerCase();
  return all.find((b) => b.code.toLowerCase() === k) ?? all.find((b) => b.name.toLowerCase() === k || b.nameAr === key.trim());
}
export const branchName = (b: Branch, ar: boolean) => (ar ? b.nameAr : b.name);
export const cityName = (b: Branch, ar: boolean) => (ar ? b.cityAr : b.city);
/** Address in the UI language. Arabic uses `addrAr`; with none, Arabic shows no address (the Arabic name and city
 *  are shown instead) so English text is never mixed into the Arabic layout. */
export const branchAddr = (b: Pick<Branch, 'addr' | 'addrAr'>, ar: boolean) => (ar ? b.addrAr || '' : b.addr);
/** Display name for an ERP/gateway branchId (= shop code); falls back to the id itself. */
export const branchLabel = (id: string, ar: boolean) => { const b = findBranch(id); return b ? branchName(b, ar) : id; };

let refreshing: Promise<void> | null = null;
let refreshedAt = 0;
const REFRESH_EVERY_MS = 6 * 3600 * 1000;

/** Loads the cached remote copy, then refreshes from EXPO_PUBLIC_BRANCHES_URL (at most every 6 h). Never throws. */
export function refreshBranches(force = false): Promise<void> {
  applyCountry();
  const REMOTE_URL = remoteUrl();
  if (!REMOTE_URL) return Promise.resolve();
  if (refreshing) return refreshing;
  if (!force && Date.now() - refreshedAt < REFRESH_EVERY_MS) return Promise.resolve();
  refreshing = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(REMOTE_URL, { headers: { Accept: 'application/json' }, signal: ctrl.signal });
      if (!res.ok) return;
      const list = parseBranches(await res.json(), activeStore().bundledBranches ? 10 : 1);
      if (!list) return;
      refreshedAt = Date.now();
      cacheWrite(cacheKey(), list);
      setAll(list);
    } catch { /* offline or bad JSON: keep what we have */ } finally {
      clearTimeout(timer);
      refreshing = null;
    }
  })();
  return refreshing;
}

let cacheLoaded = false;
function loadCache() {
  applyCountry();
  if (cacheLoaded || !remoteUrl()) return;
  cacheLoaded = true;
  try { const c = parseBranches(cacheRead<unknown>(cacheKey()), activeStore().bundledBranches ? 10 : 1); if (c) setAll(c); } catch { /* ignore */ }
}

/** Current branch list (bundled -> cached -> remote), re-rendering when a refresh lands. */
export function useBranches(type: BranchType | 'all' = 'all'): Branch[] {
  loadCache();
  const [version, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    refreshBranches().catch(() => {});
    return () => { listeners.delete(f); };
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- version marks a list change
  return useMemo(() => branchesOf(type), [type, version]);
}

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371, toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(bLat - aLat), dLng = toR(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(aLat)) * Math.cos(toR(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Saudi Arabia is UTC+3 all year, so open/closed does not depend on the phone's own time zone.
export const ksaNow = ksaNowImpl;
export const fmt12 = fmt12Impl;

/**
 * Legacy single span "HH:MM-HH:MM" for a weekday: first opening to last closing (split-shift breaks are not shown).
 * Closed days return "00:00-00:00". Prefer openState()/hoursLabel() from src/central/hours.ts for new code.
 */
export function hoursFor(b: Branch, day: number): string {
  const sh = parseShifts(dayHours(b, day));
  if (!sh.length) return '00:00-00:00';
  return `${hhmm(sh[0][0])}-${hhmm(sh[sh.length - 1][1])}`;
}

/** Split-shift and past-midnight aware. */
export const isOpen = (b: Branch, d = new Date()) => isOpenAt(b, d);
