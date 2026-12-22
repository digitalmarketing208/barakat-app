// The Barakat Spin wheel. Static artwork (react-native-svg wedges, RN Text labels so Arabic shapes correctly)
// inside one rotating Animated.View; every frame of motion runs on the UI thread:
// - start(): free spin driven by a frame callback (accelerates to a cruise speed) while the request is in flight
// - land(i): ease-out-cubic deceleration from the current speed onto the server's segment i
// - reveal(): no matching segment, or reduce motion: fade out, set the angle, fade in
// Each segment crossing kicks the pointer (UI thread) and plays a throttled haptic tick (JS thread).
import React, { useCallback, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, ReduceMotion, cancelAnimation, useAnimatedReaction, useAnimatedStyle, useFrameCallback, useReducedMotion,
  useSharedValue, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Stop } from 'react-native-svg';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { colors, font, shadow } from '../theme';
import type { SpinSegment } from './api';
import { GOLD, GOLD_DEEP, GOLD_LIGHT, defaultColors, labelOn } from './palette';
import { isHexColor, labelRotation, landingDuration, mod, polar, segmentAngle, segmentAtRotation, splitLabel, targetRotation, wedgePath } from './wheel';
import type { SpinLang } from './wheel';

const LOGO = require('../../assets/brand/logo-mark-red.png');

/** Cruise speed of the free spin (deg/ms; 0.9 = 2.5 turns a second) and its acceleration (deg/ms²). */
const CRUISE = 0.9;
const ACCEL = 0.0016;
const LAND_TURNS = 3;
const TICK_MIN_MS = 45;

export interface WheelHandle {
  /** Starts the free spin (or a calm pulse under reduce motion). */
  start: () => void;
  /** Decelerates onto segment `index` (cosmetic `jitter` inside it). Resolves when the wheel has stopped. */
  land: (index: number, jitter: number) => Promise<void>;
  /** Stops without a prize (error): a short glide to rest. */
  stop: () => void;
}

export interface WheelProps {
  segments: SpinSegment[];
  lang: SpinLang;
  size: number;
  /** accessibility label for the whole wheel */
  label: string;
  ref?: React.Ref<WheelHandle>;
}

function SegmentLabel({ text, fill, deg, size, n, rtl }: { text: string; fill: string; deg: number; size: number; n: number; rtl: boolean }) {
  const c = size / 2;
  const r = c * 0.84;
  const radial = n > 6;
  const fs = Math.round(radial ? size * 0.043 : size * 0.05);
  const at = polar(c, c, r * (radial ? 0.6 : 0.66), deg);
  const a = (segmentAngle(n) * Math.PI) / 180;
  const w = radial ? r * 0.6 : Math.min(r * 0.8, 2 * r * 0.66 * Math.sin(a / 2) * 0.92);
  const h = fs * 3.2;
  const lines = splitLabel(text, radial ? 10 : 12);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: at.x - w / 2, top: at.y - h / 2, width: w, height: h, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${labelRotation(deg, radial)}deg` }] }}>
      {lines.map((l, i) => (
        <Text key={i} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} allowFontScaling={false}
          style={{ color: labelOn(fill), fontFamily: font.black, fontSize: fs, lineHeight: Math.round(fs * 1.35), textAlign: 'center', writingDirection: rtl ? 'rtl' : 'ltr', width: w }}>
          {l}
        </Text>
      ))}
    </View>
  );
}

/** The wheel face: wedges, gold separators, rim bulbs and labels. Memoised: it never re-renders while spinning. */
const WheelFace = React.memo(function WheelFace({ segments, lang, size }: { segments: SpinSegment[]; lang: SpinLang; size: number }) {
  const n = Math.max(1, segments.length);
  const c = size / 2;
  const rim = size * 0.06;
  const R = c - 1;
  const r = R - rim;
  const a = segmentAngle(n);
  const fills = useMemo(() => {
    const d = defaultColors(n);
    return segments.map((s, i) => (isHexColor(s.color) ? s.color.trim() : d[i]));
  }, [segments, n]);
  const bulbs = useMemo(() => Array.from({ length: n * 2 }, (_, i) => polar(c, c, R - rim / 2, (i * a) / 2)), [n, c, R, rim, a]);
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="spinShade" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={colors.card} stopOpacity={0.22} />
            <Stop offset="0.7" stopColor={colors.card} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.dark} stopOpacity={0.22} />
          </RadialGradient>
          <RadialGradient id="spinRim" cx="50%" cy="50%" r="50%">
            <Stop offset="0.86" stopColor={GOLD_DEEP} />
            <Stop offset="0.93" stopColor={GOLD_LIGHT} />
            <Stop offset="1" stopColor={GOLD} />
          </RadialGradient>
        </Defs>
        <Circle cx={c} cy={c} r={R} fill="url(#spinRim)" />
        <Circle cx={c} cy={c} r={r + 1.5} fill={colors.maroon} />
        {segments.map((s, i) => <Path key={s.id + i} d={wedgePath(c, c, r, i * a, (i + 1) * a)} fill={fills[i]} />)}
        <Circle cx={c} cy={c} r={r} fill="url(#spinShade)" />
        {n > 1 && segments.map((s, i) => {
          const p = polar(c, c, r, i * a);
          return <Line key={'l' + s.id + i} x1={c} y1={c} x2={p.x} y2={p.y} stroke={GOLD_LIGHT} strokeWidth={2} strokeOpacity={0.9} />;
        })}
        <G>
          {bulbs.map((p, i) => (
            <Circle key={'b' + i} cx={p.x} cy={p.y} r={rim * 0.2} fill={i % 2 ? colors.card : GOLD_LIGHT} stroke={GOLD_DEEP} strokeWidth={0.8} />
          ))}
        </G>
      </Svg>
      {segments.map((s, i) => (
        <SegmentLabel key={'t' + s.id + i} text={lang === 'ar' ? s.label_ar || s.label_en : s.label_en || s.label_ar} fill={fills[i]}
          deg={(i + 0.5) * a} size={size} n={n} rtl={lang === 'ar'} />
      ))}
    </View>
  );
});

function Pointer({ size }: { size: number }) {
  const w = size * 0.13;
  const h = w * 1.25;
  return (
    <Svg width={w} height={h} viewBox="0 0 40 50">
      <Path d="M20 49 L3 12 A17 17 0 1 1 37 12 Z" fill={colors.red} stroke={GOLD_LIGHT} strokeWidth={3} strokeLinejoin="round" />
      <Circle cx={20} cy={16} r={6} fill={colors.card} stroke={GOLD} strokeWidth={2} />
    </Svg>
  );
}

export function Wheel({ segments, lang, size, label, ref }: WheelProps) {
  const n = Math.max(1, segments.length);
  const reduce = useReducedMotion();
  const rotation = useSharedValue(0);
  const velocity = useSharedValue(0);
  const cruising = useSharedValue(false);
  const kick = useSharedValue(0);
  const fade = useSharedValue(1);
  const lastTick = useRef(0);
  const resolver = useRef<(() => void) | null>(null);

  const tick = useCallback(() => {
    const now = Date.now();
    if (now - lastTick.current < TICK_MIN_MS) return;
    lastTick.current = now;
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const finished = useCallback(() => {
    const r = resolver.current;
    resolver.current = null;
    r?.();
  }, []);

  const frame = useFrameCallback((f) => {
    if (!cruising.value) return;
    const dt = Math.min(f.timeSincePreviousFrame ?? 16, 48);
    velocity.value = Math.min(CRUISE, velocity.value + ACCEL * dt);
    rotation.value = rotation.value + velocity.value * dt;
  }, false);

  useAnimatedReaction(
    () => segmentAtRotation(rotation.value, n),
    (cur, prev) => {
      if (prev === null || cur === prev) return;
      kick.value = withSequence(
        withTiming(-18, { duration: 40, reduceMotion: ReduceMotion.Never }),
        withSpring(0, { damping: 7, stiffness: 420, mass: 0.4, reduceMotion: ReduceMotion.Never }),
      );
      scheduleOnRN(tick);
    },
    [n],
  );

  const wheelStyle = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ rotate: `${mod(rotation.value, 360)}deg` }] }));
  const pointerStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${kick.value}deg` }] }));

  useImperativeHandle(ref, () => ({
    start: () => {
      if (reduce) {
        fade.value = withSequence(
          withTiming(0.55, { duration: 450, reduceMotion: ReduceMotion.Never }),
          withTiming(0.8, { duration: 450, reduceMotion: ReduceMotion.Never }),
        );
        return;
      }
      cancelAnimation(rotation);
      velocity.value = 0;
      cruising.value = true;
      frame.setActive(true);
    },
    land: (index: number, jitter: number) => new Promise<void>((resolve) => {
      resolver.current = resolve;
      const k = n;
      if (reduce) {
        scheduleOnUI((i: number, j: number) => {
          'worklet';
          cruising.value = false;
          const target = targetRotation(0, i, k, 0, j);
          fade.value = withTiming(0, { duration: 180, reduceMotion: ReduceMotion.Never }, (done) => {
            if (!done) return;
            rotation.value = target;
            fade.value = withTiming(1, { duration: 320, reduceMotion: ReduceMotion.Never }, (ok) => { if (ok) scheduleOnRN(finished); });
          });
        }, index, jitter);
        return;
      }
      scheduleOnUI((i: number, j: number) => {
        'worklet';
        cruising.value = false;
        const cur = rotation.value;
        const target = targetRotation(cur, i, k, LAND_TURNS, j);
        const duration = landingDuration(target - cur, velocity.value);
        fade.value = withTiming(1, { duration: 150, reduceMotion: ReduceMotion.Never });
        rotation.value = withTiming(target, { duration, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never }, (done) => {
          velocity.value = 0;
          if (done) scheduleOnRN(finished);
        });
      }, index, jitter);
      setTimeout(() => frame.setActive(false), 50);
    }),
    stop: () => {
      frame.setActive(false);
      scheduleOnUI(() => {
        'worklet';
        cruising.value = false;
        const v = velocity.value;
        velocity.value = 0;
        fade.value = withTiming(1, { duration: 200, reduceMotion: ReduceMotion.Never });
        if (v > 0) rotation.value = withTiming(rotation.value + v * 400, { duration: 1200, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
      });
      finished();
    },
  }), [reduce, n, rotation, velocity, cruising, fade, frame, finished]);

  const pointerW = size * 0.13;
  const hub = size * 0.24;
  return (
    // direction ltr: the artwork uses physical left/top offsets and must not mirror in RTL (angles are not mirrored)
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size + pointerW * 0.5, alignItems: 'center', direction: 'ltr' }}>
      <View style={[styles.shadow, { width: size, height: size, borderRadius: size / 2, marginTop: pointerW * 0.5 }]}>
        <Animated.View style={[{ width: size, height: size }, wheelStyle]} renderToHardwareTextureAndroid shouldRasterizeIOS>
          <WheelFace segments={segments} lang={lang} size={size} />
        </Animated.View>
        <View pointerEvents="none" style={[styles.hub, { width: hub, height: hub, borderRadius: hub / 2, left: (size - hub) / 2, top: (size - hub) / 2, borderWidth: Math.max(3, size * 0.012) }]}>
          <Image source={LOGO} style={{ width: hub * 0.62, height: hub * 0.62 }} contentFit="contain" accessible={false} />
        </View>
      </View>
      <Animated.View pointerEvents="none" style={[styles.pointer, { transformOrigin: '50% 20%' }, pointerStyle]}>
        <Pointer size={size} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { ...shadow, shadowOpacity: 0.22, shadowRadius: 22, shadowOffset: { width: 0, height: 12 }, elevation: 10, backgroundColor: colors.maroon },
  hub: { position: 'absolute', backgroundColor: colors.card, borderColor: GOLD, alignItems: 'center', justifyContent: 'center', ...shadow, shadowOpacity: 0.25, elevation: 6 },
  pointer: { position: 'absolute', top: 0, alignSelf: 'center', zIndex: 2, ...shadow, shadowOpacity: 0.3 },
});
