// The try-on's lamp on a real phone: reads how dark the room is, switches the light and the screen brightness (light.ts).
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Brightness from 'expo-brightness';
import type { CameraTools } from './AutoCamera';
import { AutoLight, LuxSource, ScreenBrightness } from './light';

const KEY = 'tryon.brightness';
export const screen = new ScreenBrightness({
  android: Platform.OS === 'android',
  get: () => Brightness.getBrightnessAsync(),
  set: (v) => Brightness.setBrightnessAsync(v),
  release: () => Brightness.restoreSystemBrightnessAsync(),
  save: (v) => AsyncStorage.setItem(KEY, v),
  load: () => AsyncStorage.getItem(KEY),
  clear: () => AsyncStorage.removeItem(KEY),
  wait: (ms) => new Promise((r) => setTimeout(r, ms)),
});
/** App start: put the brightness back if the app died while the light was on. */
export const recoverBrightness = async (): Promise<void> => { if (Platform.OS !== 'web') await screen.recover(); };

type Sim = { __BARAKAT_LUX__?: number };

/**
 * `ready` = the live selfie camera is on this screen. `keep` = the light may stay (camera or the photo just taken) and the
 * app is in front. As soon as `keep` ends (close, other screen, background) the old brightness is put back.
 */
export function useLight({ ready, keep, tools }: { ready: boolean; keep: boolean; tools: React.RefObject<CameraTools | null> }) {
  const rule = useRef<AutoLight | null>(null);
  const [state, setState] = useState({ on: false, manual: false });
  const sync = useCallback(() => {
    const r = rule.current; if (!r) return;
    setState((s) => (s.on === r.on && s.manual === r.isManual ? s : { on: r.on, manual: r.isManual }));
  }, []);
  const toggle = useCallback(() => { (rule.current ??= new AutoLight()).toggle(); sync(); }, [sync]);

  useEffect(() => {
    if (!ready) return;
    rule.current ??= new AutoLight();
    const feed = (lux: number | null, src: LuxSource) => { rule.current?.feed(lux, src, Date.now()); sync(); };
    let last: number | null = null;          // Android sends the sensor only when it changes
    let off: (() => void) | null = null, live = true;
    if (Platform.OS === 'android') {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- in the Android build only (package.json autolinking)
        const sensor = (require('expo-sensors/build/LightSensor') as typeof import('expo-sensors/build/LightSensor')).default;
        void sensor.isAvailableAsync().then((yes) => {
          if (!yes || !live) return;
          sensor.setUpdateInterval(500);
          const sub = sensor.addListener((m) => { last = m.illuminance; });
          off = () => sub.remove();
        }).catch(() => {});
      } catch { /* no sensor: the button */ }
    }
    const id = setInterval(() => {
      if (Platform.OS === 'web') feed((globalThis as Sim).__BARAKAT_LUX__ ?? null, 'sensor');
      else if (Platform.OS === 'android') feed(last, 'sensor');
      else feed(tools.current?.lux() ?? null, 'exposure');
      void tools.current?.boost(!!rule.current?.on);
    }, 500);
    return () => { live = false; clearInterval(id); off?.(); };
  }, [ready, sync, tools]);

  const lit = state.on && keep;
  useEffect(() => {
    if (!lit || Platform.OS === 'web') return;
    void screen.raise();
    // straight from the system event: in the background the next render may come too late
    const sub = AppState.addEventListener('change', (st) => { void (st === 'active' ? screen.raise() : screen.restore()); });
    return () => { sub.remove(); void screen.restore(); };
  }, [lit]);

  const room = useCallback(() => ({ dark: !!rule.current?.dark, lamp: !!rule.current?.on }), []);
  return { on: state.on, manual: state.manual, toggle, room };
}
