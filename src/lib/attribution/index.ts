// @barakat/attribution-expo - drop-in module for the Expo app (src/lib/attribution in barakat-app).
// Usage: see docs/INTEGRATION.md. Nothing is sent before init(); no ad IDs are read before consent.
import { Platform, NativeModules } from "react-native";
import * as Application from "expo-application";
import * as Linking from "expo-linking";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { skanUpdate, skanWindow, trimQueue, type SdkEvent } from "./core";

type Cfg = { endpoint: string; sdkToken: string; onDeepLink?: (route: string) => void; debug?: boolean };
const K = { install: "bo_attr_install", first: "bo_attr_first_open", queue: "bo_attr_queue", skan: "bo_attr_skan", consent: "bo_attr_consent", sent: "bo_attr_install_sent" };
let cfg: Cfg | null = null;
let installId = "";
let firstOpen = "";
let flushing = false;
const Skan: { update?: (fine: number, coarse: string, lock: boolean) => Promise<void> } = NativeModules.BarakatSkan || {};

async function post(path: string, body: unknown) {
  const r = await fetch(cfg!.endpoint + path, { method: "POST", headers: { "content-type": "application/json", "x-sdk-token": cfg!.sdkToken }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`attr ${path} ${r.status}`);
  return r.json();
}

/** Call once at app start (before navigation is ready is fine; deep links are delivered via onDeepLink). */
export async function init(c: Cfg) {
  cfg = c;
  installId = (await AsyncStorage.getItem(K.install)) || "";
  if (!installId) { installId = crypto.randomUUID(); await AsyncStorage.multiSet([[K.install, installId], [K.first, new Date().toISOString()]]); }
  firstOpen = (await AsyncStorage.getItem(K.first)) || new Date().toISOString();
  if (!(await AsyncStorage.getItem(K.sent))) await sendInstall();
  else await maybeOpenedByLink(await Linking.getInitialURL());
  Linking.addEventListener("url", ({ url }) => maybeOpenedByLink(url));
  track("open");
  // iOS: register the first conversion value immediately so SKAN/AdAttributionKit postbacks are eligible (no ATT needed).
  if (Platform.OS === "ios") Skan.update?.(0, "low", false).catch(() => {});
}

async function sendInstall() {
  const consent = (await AsyncStorage.getItem(K.consent)) === "1";
  const body: any = { install_id: installId, platform: Platform.OS, app_version: Application.nativeApplicationVersion, os_version: String(Platform.Version),
    first_open_at: firstOpen, consent_ads: consent, opened_url: await Linking.getInitialURL() };
  if (Platform.OS === "android") {
    try { body.play_referrer = await Application.getInstallReferrerAsync(); } catch { /* not from Play */ }
  } else {
    body.idfv = consent ? await Application.getIosIdForVendorAsync() : undefined;
    try { const TT = require("expo-tracking-transparency"); const p = await TT.getTrackingPermissionsAsync(); body.att_status = p.status === "granted" ? "authorized" : p.status === "denied" ? "denied" : "not_determined";
      if (consent && p.status === "granted") body.idfa = TT.getAdvertisingId(); } catch { body.att_status = "n/a"; }
  }
  try {
    const r: any = await post("/v1/install", body);
    await AsyncStorage.setItem(K.sent, "1");
    if (r.deep_link && cfg?.onDeepLink) cfg.onDeepLink(r.deep_link); // deferred deep link
  } catch (e) { if (cfg?.debug) console.warn(e); }
}

async function maybeOpenedByLink(url: string | null) {
  if (!url || !/\/l\/[a-z0-9-]+/.test(url)) return;
  try { const r: any = await post("/v1/open", { install_id: installId, url }); if (r.deep_link && cfg?.onDeepLink) cfg.onDeepLink(r.deep_link); } catch { /* offline */ }
}

/** PDPL consent from the app's privacy screen (separate from ATT). Call with true only after an explicit opt-in. */
export async function setAdConsent(granted: boolean) { await AsyncStorage.setItem(K.consent, granted ? "1" : "0"); }

/** iOS: show the ATT prompt only after your own explainer screen. Safe to skip; SKAN still works without it. */
export async function requestAtt(): Promise<string> {
  if (Platform.OS !== "ios") return "n/a";
  const TT = require("expo-tracking-transparency");
  const r = await TT.requestTrackingPermissionsAsync();
  return r.status;
}

export function track(name: string, data: { revenue_sar?: number; order_ref?: string; props?: Record<string, unknown> } = {}) {
  if (!cfg || !installId) return;
  const ev: SdkEvent = { event_id: crypto.randomUUID(), install_id: installId, name, at: new Date().toISOString(), ...data };
  enqueue(ev).then(flush).catch(() => {});
  if (Platform.OS === "ios") updateSkan(ev).catch(() => {});
}

export const purchase = (revenueSar: number, orderRef: string) => track("purchase", { revenue_sar: revenueSar, order_ref: orderRef });
/** After login: link the CRM customer id (server hashes it). */
export async function identify(customerId: string) { try { await post("/v1/identify", { install_id: installId, customer_id: customerId }); } catch { /* retry next login */ } }
/** For Shopify checkout: add as cart note attribute so server-side purchases are attributed. */
export const cartAttribute = () => ({ key: "bo_install_id", value: installId });

async function enqueue(ev: SdkEvent) {
  const q: SdkEvent[] = JSON.parse((await AsyncStorage.getItem(K.queue)) || "[]");
  q.push(ev);
  await AsyncStorage.setItem(K.queue, JSON.stringify(trimQueue(q)));
}

export async function flush() {
  if (flushing || !cfg) return;
  flushing = true;
  try {
    const q: SdkEvent[] = JSON.parse((await AsyncStorage.getItem(K.queue)) || "[]");
    if (!q.length) return;
    if (!(await AsyncStorage.getItem(K.sent))) await sendInstall();
    const batch = q.slice(0, 100);
    await post("/v1/events", { events: batch });
    const rest: SdkEvent[] = JSON.parse((await AsyncStorage.getItem(K.queue)) || "[]").filter((e: SdkEvent) => !batch.some((b) => b.event_id === e.event_id));
    await AsyncStorage.setItem(K.queue, JSON.stringify(rest));
  } catch { /* offline: retry on next track */ } finally { flushing = false; }
}

async function updateSkan(ev: SdkEvent) {
  const prev = JSON.parse((await AsyncStorage.getItem(K.skan)) || '{"revenueSar":0,"registered":false,"addToCart":false,"bookedOrReorder":false}');
  const { state, update } = skanUpdate(prev, ev, skanWindow(firstOpen));
  await AsyncStorage.setItem(K.skan, JSON.stringify(state));
  if (update && Skan.update) await Skan.update(update.fine, update.coarse, update.lock);
}
