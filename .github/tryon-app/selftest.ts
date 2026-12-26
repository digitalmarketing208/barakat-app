// CI only: copied into the emulator build (never part of the app). Checks the native side of the dark-room light:
// screen brightness up and back without a permission, and the light sensor. One line to logcat: BOLIGHT {json}.
import * as Brightness from 'expo-brightness';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import { FaceMesh } from '../modules/barakat-face-mesh/src';
import { meshOf } from './tryon/snapshot';
import { readPixels, shrink } from './tryon/pixels';
import { screen } from './tryon/useLight';

async function run() {
  const out: Record<string, unknown> = {};
  try {
    out.savedAtStart = await AsyncStorage.getItem('tryon.brightness');
    out.system0 = await Brightness.isUsingSystemBrightnessAsync();
    await screen.raise();
    out.up = await Brightness.getBrightnessAsync(); out.system1 = await Brightness.isUsingSystemBrightnessAsync(); out.saved = await AsyncStorage.getItem('tryon.brightness');
    await screen.restore();
    out.system2 = await Brightness.isUsingSystemBrightnessAsync(); out.savedAfter = await AsyncStorage.getItem('tryon.brightness');
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- same path as useLight.ts
    const sensor = (require('expo-sensors/build/LightSensor') as typeof import('expo-sensors/build/LightSensor')).default;
    out.sensor = await sensor.isAvailableAsync();
    const lux: number[] = []; const sub = sensor.addListener((m) => { lux.push(Math.round(m.illuminance)); });
    await new Promise((r) => setTimeout(r, 15000)); sub.remove(); out.lux = lux.slice(-3);
    // reading a frame's picture (WebP) from the disk, as look.ts does for the place where the arms join
    const f = new File(Paths.cache, 'selftest.webp');
    await File.downloadFileAsync('https://cdn.shopify.com/s/files/1/0620/6888/3755/files/tryon-r-b-rb1427-99-eyeglasses-f.webp', f, { idempotent: true, headers: { Accept: 'image/webp' } });
    const px = await readPixels(f.uri); let solid = 0; if (px) for (let i = 3; i < px.data.length; i += 4) if (px.data[i] > 250) solid++;
    out.pixels = px ? { w: px.width, h: px.height, corner: px.data[3], solid: Math.round((400 * solid) / px.data.length) } : null;
    const small = await readPixels(await shrink(f.uri, 300, 78)); out.small = small ? { w: small.width, h: small.height, corner: small.data[3] } : null;
    // the way of the hair test: picture in memory -> small copy -> face mesh -> copy deleted (no face here: found false, no error)
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- native module
    const im = await (require('react-native-nitro-image') as typeof import('react-native-nitro-image')).loadImage({ filePath: f.uri });
    const m = FaceMesh ? await meshOf(im, FaceMesh, 480) : null; out.mesh = m ? { found: m.found, w: m.w } : null;
    await screen.raise(); // left on: the next start has to clear it
  } catch (e) { out.error = String(e); }
  console.log('BOLIGHT ' + JSON.stringify(out));
}
setTimeout(run, 6000);
