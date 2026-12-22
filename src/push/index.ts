// Remote push (Rewards API v1.3: POST/DELETE /me/push). Asks for permission only after the member has signed in to
// Barakat Rewards (first value moment), never at launch. Notification taps carry data.url (barakat://...) which is
// routed through the navigation linking config.
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { REWARDS_API, readToken } from '../rewards/session';

const CHANNEL = 'default';
let lastSent: string | null = null;

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Barakat / البركات', importance: Notifications.AndroidImportance.HIGH, lightColor: '#DD1721',
    });
  } catch { /* channel is best effort */ }
}

/** Expo push token, or null when not allowed / not available (web, simulator, no projectId yet). */
export async function getPushToken(ask: boolean): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    await ensureChannel();
    let p = await Notifications.getPermissionsAsync();
    if (!p.granted && ask && p.canAskAgain !== false) p = await Notifications.requestPermissionsAsync();
    if (!p.granted) return null;
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId
      ?? Constants.easConfig?.projectId;
    if (!projectId) return null; // owner runs `eas init` once; until then push is off
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch { return null; }
}

const PENDING_KEY = 'barakat.push.unregister.v1';

type SendResult = 'ok' | 'rejected' | 'retry';

async function send(method: 'POST' | 'DELETE', body: object, authOverride?: string): Promise<boolean> {
  return (await sendR(method, body, authOverride)) === 'ok';
}

/** 'rejected' = 4xx (e.g. expired session): retrying cannot help. 'retry' = offline or 5xx. */
async function sendR(method: 'POST' | 'DELETE', body: object, authOverride?: string): Promise<SendResult> {
  const auth = authOverride ?? (await readToken());
  if (!auth) return 'rejected';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10000);
  try {
    const r = await fetch(REWARDS_API + '/me/push', {
      method, signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + auth },
      body: JSON.stringify(body),
    });
    return r.ok ? 'ok' : r.status >= 400 && r.status < 500 ? 'rejected' : 'retry';
  } catch { return 'retry'; } finally { clearTimeout(timer); }
}

/** Register this device for pushes for the signed-in rewards member. Safe to call often. */
export async function registerPush(lang: 'ar' | 'en', ask = true): Promise<boolean> {
  const token = await getPushToken(ask);
  if (!token) return false;
  const key = token + '|' + lang;
  if (lastSent === key) return true;
  const ok = await send('POST', { token, platform: Platform.OS === 'ios' ? 'ios' : 'android', lang });
  if (ok) {
    lastSent = key;
    // A fresh registration supersedes any queued sign-out unregister for this device.
    if (Platform.OS !== 'web') { try { await SecureStore.deleteItemAsync(PENDING_KEY); } catch { /* ignore */ } }
  }
  return ok;
}

/** Unregister this device. If the request fails (offline), remember it and retry at next launch so a signed-out
 *  phone never keeps receiving the member's pushes. */
export async function unregisterPush(): Promise<void> {
  lastSent = null;
  const token = await getPushToken(false);
  if (!token) return;
  const auth = await readToken();
  if (await send('DELETE', { token }, auth ?? undefined)) return;
  if (auth && Platform.OS !== 'web') {
    try { await SecureStore.setItemAsync(PENDING_KEY, JSON.stringify({ token, auth })); } catch { /* best effort */ }
  }
}

/** Retry a sign-out unregister that failed earlier. Called once at app start. */
export async function retryPendingUnregister(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const raw = await SecureStore.getItemAsync(PENDING_KEY);
    if (!raw) return;
    const { token, auth } = JSON.parse(raw) as { token?: string; auth?: string };
    const r: SendResult = !token || !auth ? 'ok' : await sendR('DELETE', { token }, auth);
    if (r !== 'retry') await SecureStore.deleteItemAsync(PENDING_KEY); // done, or old session no longer valid
  } catch { /* next launch */ }
}

/** Calls `open(url)` for a notification tap (cold start included). */
export function useNotificationTaps(open: (url: string) => void) {
  const openRef = useRef(open);
  useEffect(() => { openRef.current = open; }, [open]);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const handle = (r: Notifications.NotificationResponse | null) => {
      const url = r?.notification.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('barakat://')) openRef.current(url);
    };
    Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, []);
}
