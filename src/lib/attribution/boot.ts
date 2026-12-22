// In-house attribution (Adjust replacement) + engage (MoEngage replacement) hookup.
// OFF until keys exist: nothing initialises unless BOTH the endpoint and the SDK token are set in the EAS environment.
//   EXPO_PUBLIC_ATTRIBUTION_ENDPOINT + EXPO_PUBLIC_ATTRIBUTION_SDK_TOKEN  -> attribution (installs, opens, deep links, SKAN)
//   EXPO_PUBLIC_ENGAGE_ENDPOINT + EXPO_PUBLIC_ENGAGE_SDK_TOKEN            -> engage (push token, in-app inbox, events)
import { createEngageClient } from './engage';

const env = (v: string | undefined) => (v ?? '').trim();
export const ATTRIBUTION = { endpoint: env(process.env.EXPO_PUBLIC_ATTRIBUTION_ENDPOINT), sdkToken: env(process.env.EXPO_PUBLIC_ATTRIBUTION_SDK_TOKEN) };
export const ENGAGE = { endpoint: env(process.env.EXPO_PUBLIC_ENGAGE_ENDPOINT), sdkToken: env(process.env.EXPO_PUBLIC_ENGAGE_SDK_TOKEN) };
export const attributionEnabled = !!(ATTRIBUTION.endpoint && ATTRIBUTION.sdkToken);
export const engageEnabled = !!(ENGAGE.endpoint && ENGAGE.sdkToken);
export const engage = engageEnabled ? createEngageClient(ENGAGE) : null;

let started = false;
/** Called once from App.tsx. A no-op while the flags are off. */
export async function startAttribution(onDeepLink?: (route: string) => void): Promise<void> {
  if (started || !attributionEnabled) return;
  started = true;
  try {
    const sdk = await import('./index');
    await sdk.init({ endpoint: ATTRIBUTION.endpoint, sdkToken: ATTRIBUTION.sdkToken, onDeepLink });
  } catch { /* never block the app on attribution */ }
}
