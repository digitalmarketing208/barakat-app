import { useEffect } from 'react';
import { AppState, InteractionManager } from 'react-native';
import { useI18n } from '../i18n';
import { cachePrune } from '../offline';
import { startNetWatch } from '../net/watch';
import { installGlobalErrorLog } from './errorLog';
import { startPrefetch, stopPrefetch } from './prefetch';
import { autoSyncCatalog } from '../catalog-offline/sync';
import { initOffers, refreshOffers } from '../offers';
import { isOffline, onReconnect } from '../net/status';
import { flushQueue } from '../receipts/queue';
import { feature } from '../config';
import { recoverBrightness } from '../tryon/useLight';

/** Sends receipt claims scanned offline. Never throws: a failure just leaves them queued for the next try. */
function sendQueuedReceipts() {
  if (isOffline() || !feature('receiptScan')) return; // receipt scan is Saudi-only (ZATCA)
  try { flushQueue().catch(() => {}); } catch { /* storage unavailable */ }
}

/** App start-up side effects: connectivity watcher, error log, cache clean-up and the Wi-Fi prefetch. Renders nothing. */
export function Boot() {
  const { lang } = useI18n();
  useEffect(() => { installGlobalErrorLog(); void recoverBrightness(); startNetWatch(); initOffers(); void refreshOffers(); }, []);
  useEffect(() => {
    // Wait until the first screen has painted and settled so start-up stays fast.
    const id = setTimeout(() => startPrefetch(lang), 3000);
    // Offline catalog (only when the user turned it on): throttled to once per 24h, Wi-Fi only.
    const id2 = setTimeout(() => autoSyncCatalog(lang === 'ar' ? 'AR' : 'EN'), 20000);
    return () => { clearTimeout(id); clearTimeout(id2); stopPrefetch(); };
  }, [lang]);
  useEffect(() => {
    const id = setTimeout(() => { InteractionManager.runAfterInteractions(() => { void cachePrune(); }); }, 15000);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    // The receipt screen promises queued scans go out by themselves: retry on reconnect, on foreground and after start-up.
    const id = setTimeout(sendQueuedReceipts, 10000);
    const offNet = onReconnect(sendQueuedReceipts);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') sendQueuedReceipts(); });
    return () => { clearTimeout(id); offNet(); sub.remove(); };
  }, []);
  return null;
}
