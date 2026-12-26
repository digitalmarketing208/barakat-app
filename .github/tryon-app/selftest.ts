// CI only: copied into the emulator build (never part of the app). Checks the native side of the dark-room light:
// screen brightness up and back without a permission, and the light sensor. One line to logcat: BOLIGHT {json}.
import * as Brightness from 'expo-brightness';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
    await screen.raise(); // left on: the next start has to clear it
  } catch (e) { out.error = String(e); }
  console.log('BOLIGHT ' + JSON.stringify(out));
}
setTimeout(run, 6000);
