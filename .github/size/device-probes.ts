// CI only: copied into the emulator build (never part of the app). Calls each native feature once, so a class that R8
// removed or renamed shows up as a failed probe. One logcat line per probe: BOPROBE name ok|FAIL detail
import * as Application from 'expo-application';
import * as Brightness from 'expo-brightness';
import { scanFromURLAsync } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { manipulateAsync } from 'expo-image-manipulator';
import * as LocalAuthentication from 'expo-local-authentication';
import { getLocales } from 'expo-localization';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import { getTrackingPermissionsAsync } from 'expo-tracking-transparency';
import * as Updates from 'expo-updates';
import { createVideoPlayer } from 'expo-video';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';
import { captureScreen } from 'react-native-view-shot';
import { createImageFaceDetector } from 'react-native-vision-camera-face-detector';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FaceMesh } from '../modules/barakat-face-mesh/src';
import { saveConsent } from './legal/consent';
import { ONBOARDING_KEY } from './onboarding/Onboarding';
import { FACE, QR } from './zz-images';

const probe = async (name: string, f: () => unknown) => {
  try { console.log(`BOPROBE ${name} ok ${JSON.stringify(await f()) ?? ''}`.slice(0, 600)); }
  catch (e) { console.log(`BOPROBE ${name} FAIL ${String(e)}`.slice(0, 900)); }
};
const write = (name: string, b64: string) => {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  f.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
  return f.uri;
};

async function run() {
  let face = '';
  let qr = '';
  await probe('files', () => { face = write('zz-face.png', FACE); qr = write('zz-qr.png', QR); return 2; });
  await probe('mediapipe-load', async () => FaceMesh!.load());
  await probe('mediapipe-detect', async () => { const r = await FaceMesh!.detect(face); return { found: r.found, count: r.count, w: r.w, h: r.h }; });
  await probe('mlkit-face', () => {
    const faces = createImageFaceDetector({ performanceMode: 'accurate', runLandmarks: true, runClassifications: true }).detectFaces(face);
    return { faces: faces.length, width: faces[0] ? Math.round(faces[0].bounds.width) : null };
  });
  await probe('mlkit-barcode', async () => (await scanFromURLAsync(qr, ['qr'])).map((r) => r.data));
  await probe('image-manipulator', async () => (await manipulateAsync(face, [{ resize: { width: 64 } }])).width);
  await probe('view-shot', async () => (await captureScreen({ format: 'jpg', result: 'tmpfile' })).slice(-4));
  await probe('secure-store', async () => { await SecureStore.setItemAsync('zz', '1'); return SecureStore.getItemAsync('zz'); });
  await probe('crypto', () => Crypto.randomUUID().length);
  await probe('network', async () => (await Network.getNetworkStateAsync()).type);
  await probe('location', async () => (await Location.getForegroundPermissionsAsync()).status);
  await probe('notifications', async () => (await Notifications.getPermissionsAsync()).status);
  await probe('local-auth', () => LocalAuthentication.hasHardwareAsync());
  await probe('brightness', () => Brightness.getBrightnessAsync());
  await probe('clipboard', async () => { await Clipboard.setStringAsync('zz'); return true; });
  await probe('localization', () => getLocales()[0]?.languageTag);
  await probe('application', () => Application.nativeApplicationVersion);
  await probe('haptics', () => Haptics.selectionAsync());
  await probe('sharing', () => Sharing.isAvailableAsync());
  await probe('tracking', async () => (await getTrackingPermissionsAsync()).status);
  await probe('updates', () => Updates.isEnabled);
  await probe('video', () => { createVideoPlayer(null).release(); return true; });
  // Past onboarding and consent on the next launch, so the script can open screens by deep link.
  await probe('onboarding-flags', async () => { await AsyncStorage.setItem(ONBOARDING_KEY, '1'); await saveConsent(false); return true; });
  console.log('BOPROBE done');
}
// The checkout is Shopify's hosted page in the in-app browser: the script asks for it with barakat://zzcheckout.
Linking.addEventListener('url', ({ url }) => {
  if (url.includes('zzcheckout')) void probe('checkout-browser', () => WebBrowser.openBrowserAsync('https://barakatoptical.com.sa/cart'));
});
setTimeout(run, 9000);
