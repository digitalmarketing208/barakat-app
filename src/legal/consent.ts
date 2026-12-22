// First-run consent (terms + privacy required, marketing optional and separate). Stored locally; version bump re-asks.
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LEGAL_VERSION } from './docs';

export const CONSENT_KEY = 'barakat.consent.v1';

export type Consent = {
  version: string;       // LEGAL_VERSION the user accepted
  terms: true;           // terms + privacy accepted (required)
  marketing: boolean;    // optional marketing messages
  at: string;            // ISO timestamp of the decision
};

const listeners = new Set<(c: Consent | null) => void>();
let cache: Consent | null | undefined;

function valid(x: unknown): x is Consent {
  const c = x as Consent;
  return !!c && c.terms === true && typeof c.version === 'string' && typeof c.at === 'string' && typeof c.marketing === 'boolean';
}

export async function readConsent(): Promise<Consent | null> {
  try {
    const raw = await AsyncStorage.getItem(CONSENT_KEY);
    const v = raw ? JSON.parse(raw) : null;
    cache = valid(v) ? v : null;
  } catch { cache = null; }
  return cache;
}

/** True when the stored consent covers the current legal texts. */
export const isCurrent = (c: Consent | null | undefined): c is Consent => !!c && c.version === LEGAL_VERSION;

export async function saveConsent(marketing: boolean): Promise<Consent> {
  const c: Consent = { version: LEGAL_VERSION, terms: true, marketing, at: new Date().toISOString() };
  cache = c;
  try { await AsyncStorage.setItem(CONSENT_KEY, JSON.stringify(c)); } catch { /* kept in memory for this session */ }
  listeners.forEach((l) => l(c));
  return c;
}

/** Change only the marketing choice later (e.g. from settings); keeps the original terms acceptance. */
export async function setMarketingConsent(marketing: boolean): Promise<Consent | null> {
  const cur = cache ?? (await readConsent());
  if (!cur) return null;
  const c: Consent = { ...cur, marketing, at: new Date().toISOString() };
  cache = c;
  try { await AsyncStorage.setItem(CONSENT_KEY, JSON.stringify(c)); } catch { /* ignore */ }
  listeners.forEach((l) => l(c));
  return c;
}

export async function clearConsent(): Promise<void> {
  cache = null;
  try { await AsyncStorage.removeItem(CONSENT_KEY); } catch { /* ignore */ }
  listeners.forEach((l) => l(null));
}

/** `const { consent, ready, marketing, accept, setMarketing } = useConsent()` */
export function useConsent() {
  const [consent, setConsent] = useState<Consent | null>(cache ?? null);
  const [ready, setReady] = useState(cache !== undefined);
  useEffect(() => {
    let alive = true;
    const l = (c: Consent | null) => { if (alive) setConsent(c); };
    listeners.add(l);
    if (cache === undefined) readConsent().then((c) => { if (alive) { setConsent(c); setReady(true); } });
    return () => { alive = false; listeners.delete(l); };
  }, []);
  const accept = useCallback((marketing: boolean) => saveConsent(marketing), []);
  const setMarketing = useCallback((m: boolean) => setMarketingConsent(m), []);
  return { consent, ready, accepted: isCurrent(consent), marketing: !!consent?.marketing, accept, setMarketing };
}
