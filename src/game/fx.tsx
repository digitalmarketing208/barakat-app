// Barakat Merge – effects that sit on top of the display case: merge burst, floating points, combo call-outs,
// the danger line, the cloth sweep and the golden-frame moment. Everything animates on the UI thread and
// collapses to plain fades when the system asks for reduced motion.
import React, { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, SharedValue, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { font } from '../theme';
import { Glint, Piece, pal } from './art';

const safe = (p: Promise<unknown>) => { p.catch(() => {}); };
/** Haptics for the game. Silent where the device (or the web) has none. */
export const buzz = {
  tap: () => safe(Haptics.selectionAsync()),
  drop: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  merge: (level: number) => safe(Haptics.impactAsync(level >= 7 ? Haptics.ImpactFeedbackStyle.Heavy : level >= 4 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light)),
  golden: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warn: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  over: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// ---------- merge burst + floating points ----------
type BurstHandle = { fire: (x: number, y: number, r: number, text: string) => void };
const ANGLES = [-0.6, 0.9, 2.4, 3.9];

const Spark = memo(function Spark({ p, r, angle }: { p: SharedValue<number>; r: SharedValue<number>; angle: number }) {
  const st = useAnimatedStyle(() => {
    const d = r.value * (0.75 + p.value * 0.8);
    return { opacity: 1 - p.value, transform: [{ translateX: Math.cos(angle) * d }, { translateY: Math.sin(angle) * d }, { scale: 1 - p.value * 0.4 }] };
  });
  return <Animated.View style={[s.spark, st]}><Glint size={14} /></Animated.View>;
});

const Burst = memo(forwardRef<BurstHandle, { reduce: boolean }>(function Burst({ reduce }, ref) {
  const x = useSharedValue(0), y = useSharedValue(0), r = useSharedValue(20), p = useSharedValue(1);
  const [text, setText] = useState('');
  useImperativeHandle(ref, () => ({
    fire: (nx, ny, nr, t) => {
      setText(t);
      x.value = nx; y.value = ny; r.value = nr;
      p.value = 0;
      p.value = withTiming(1, { duration: reduce ? 500 : 700, easing: Easing.out(Easing.cubic) });
    },
  }), [p, r, reduce, x, y]);
  const root = useAnimatedStyle(() => ({ opacity: p.value >= 1 ? 0 : 1, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const ring = useAnimatedStyle(() => ({
    width: r.value * 2, height: r.value * 2, borderRadius: r.value, marginLeft: -r.value, marginTop: -r.value,
    opacity: (1 - p.value) * 0.9, transform: [{ scale: 0.85 + p.value * 0.55 }],
  }));
  const label = useAnimatedStyle(() => ({
    opacity: p.value < 0.65 ? 1 : (1 - p.value) / 0.35,
    transform: [{ translateY: -r.value - 14 - (reduce ? 0 : p.value * 26) }],
  }));
  return (
    <Animated.View style={[s.origin, root]}>
      {!reduce && <Animated.View style={[s.ring, ring]} />}
      {!reduce && ANGLES.map((a) => <Spark key={a} p={p} r={r} angle={a} />)}
      <Animated.View style={[s.labelBox, label]}><Text style={s.points}>{text}</Text></Animated.View>
    </Animated.View>
  );
}));

// ---------- combo call-out ----------
type CalloutHandle = { say: (text: string) => void };
const Callout = memo(forwardRef<CalloutHandle, { top: number; reduce: boolean }>(function Callout({ top, reduce }, ref) {
  const v = useSharedValue(0), o = useSharedValue(0);
  const [text, setText] = useState('');
  useImperativeHandle(ref, () => ({
    say: (t) => {
      setText(t);
      v.value = reduce ? 1 : 0.6;
      if (!reduce) v.value = withSpring(1, { damping: 9, stiffness: 260 });
      o.value = withSequence(withTiming(1, { duration: 90 }), withDelay(650, withTiming(0, { duration: 260 })));
    },
  }), [o, reduce, v]);
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: v.value }, { rotate: '-4deg' }] }));
  return (
    <Animated.View style={[s.callout, { top }, st]}>
      <View style={s.calloutPill}><Text style={s.calloutText}>{text}</Text></View>
    </Animated.View>
  );
}));

// ---------- golden-frame moment ----------
type GoldenHandle = { show: (title: string, sub: string) => void };
const GLINTS: readonly [number, number, number][] = [[-0.36, -0.2, 22], [0.34, -0.26, 30], [0.4, 0.12, 16], [-0.4, 0.1, 26], [-0.14, -0.34, 14], [0.12, 0.3, 18]];
const Golden = memo(forwardRef<GoldenHandle, { width: number; height: number; reduce: boolean }>(function Golden({ width, height, reduce }, ref) {
  const o = useSharedValue(0), k = useSharedValue(0.4), tw = useSharedValue(0);
  const [copy, setCopy] = useState({ title: '', sub: '' });
  useImperativeHandle(ref, () => ({
    show: (title, sub) => {
      setCopy({ title, sub });
      o.value = withSequence(withTiming(1, { duration: 140 }), withDelay(1500, withTiming(0, { duration: 420 })));
      k.value = reduce ? 1 : 0.4;
      if (!reduce) {
        k.value = withSpring(1, { damping: 8, stiffness: 150 });
        tw.value = 0;
        tw.value = withRepeat(withTiming(1, { duration: 520 }), 4, true);
      }
    },
  }), [k, o, reduce, tw]);
  const root = useAnimatedStyle(() => ({ opacity: o.value }));
  const medal = useAnimatedStyle(() => ({ transform: [{ scale: k.value }, { rotate: `${(1 - k.value) * -40}deg` }] }));
  const a = useAnimatedStyle(() => ({ opacity: 0.35 + tw.value * 0.65, transform: [{ scale: 0.7 + tw.value * 0.5 }] }));
  const b = useAnimatedStyle(() => ({ opacity: 1 - tw.value * 0.65, transform: [{ scale: 1.2 - tw.value * 0.5 }] }));
  const size = Math.min(width * 0.46, 176);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.golden, root]}>
      {GLINTS.map(([gx, gy, gs], i) => (
        <Animated.View key={i} style={[{ position: 'absolute', left: width / 2 + gx * width - gs / 2, top: height / 2 + gy * height - gs / 2 }, i % 2 ? a : b]}>
          <Glint size={gs} />
        </Animated.View>
      ))}
      <Animated.View style={medal}><Piece level={9} size={size} /></Animated.View>
      <Text style={s.goldenTitle}>{copy.title}</Text>
      {!!copy.sub && <Text style={s.goldenSub}>{copy.sub}</Text>}
    </Animated.View>
  );
}));

// ---------- cloth sweep ----------
type SweepHandle = { run: () => void };
const Sweep = memo(forwardRef<SweepHandle, { width: number; height: number; reduce: boolean }>(function Sweep({ width, height, reduce }, ref) {
  const x = useSharedValue(-1);
  useImperativeHandle(ref, () => ({
    run: () => {
      x.value = 0;
      x.value = withSequence(withTiming(1, { duration: reduce ? 300 : 520, easing: Easing.inOut(Easing.quad) }), withTiming(-1, { duration: 0 }));
    },
  }), [reduce, x]);
  const st = useAnimatedStyle(() => (reduce
    ? { opacity: x.value < 0 ? 0 : 0.5 * (1 - x.value), transform: [{ translateX: 0 }, { rotate: '0deg' }] }
    : { opacity: x.value < 0 ? 0 : 1, transform: [{ translateX: -120 + x.value * (width + 240) }, { rotate: '14deg' }] }));
  return (
    <Animated.View style={[reduce ? [StyleSheet.absoluteFill, { backgroundColor: pal.white }] : [s.sweep, { height: height * 1.3, top: -height * 0.15 }], st]}>
      {!reduce && <View style={s.sweepStitch} />}
    </Animated.View>
  );
}));

// ---------- the layer ----------
export type FxHandle = {
  /** x, y, r in board pixels. `text` is the floating label, e.g. "+12". */
  merge: (x: number, y: number, r: number, text: string) => void;
  callout: (text: string) => void;
  golden: (title: string, sub: string) => void;
  sweep: () => void;
};
const BURSTS = 6;

export const FxLayer = memo(forwardRef<FxHandle, { width: number; height: number; reduce: boolean }>(function FxLayer({ width, height, reduce }, ref) {
  const bursts = useRef<(BurstHandle | null)[]>([]);
  const turn = useRef(0);
  const callout = useRef<CalloutHandle>(null);
  const golden = useRef<GoldenHandle>(null);
  const sweep = useRef<SweepHandle>(null);
  useImperativeHandle(ref, () => ({
    merge: (x, y, r, text) => {
      // keep the label inside the case
      const cx = Math.max(28, Math.min(width - 28, x)), cy = Math.max(r + 44, y);
      bursts.current[turn.current++ % BURSTS]?.fire(cx, cy, r, text);
    },
    callout: (t) => callout.current?.say(t),
    golden: (t, sub) => golden.current?.show(t, sub),
    sweep: () => sweep.current?.run(),
  }), [width]);
  return (
    <View style={[StyleSheet.absoluteFill, s.layer]}>
      <Sweep ref={sweep} width={width} height={height} reduce={reduce} />
      {Array.from({ length: BURSTS }, (_, i) => <Burst key={i} ref={(h) => { bursts.current[i] = h; }} reduce={reduce} />)}
      <Callout ref={callout} top={height * 0.26} reduce={reduce} />
      <Golden ref={golden} width={width} height={height} reduce={reduce} />
    </View>
  );
}));

// ---------- danger line ----------
/** The gold line the pile must stay under. It turns red and the zone above it glows as `danger` goes 0..1. */
export const DangerLine = memo(function DangerLine({ danger, y, width, reduce }: { danger: SharedValue<number>; y: number; width: number; reduce: boolean }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    pulse.value = withRepeat(withTiming(0.45, { duration: 380, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [pulse, reduce]);
  const glow = useAnimatedStyle(() => ({ opacity: danger.value > 0 ? Math.min(1, danger.value * 1.4) * 0.42 * pulse.value : 0 }));
  const hot = useAnimatedStyle(() => ({ opacity: danger.value > 0 ? 0.35 + danger.value * 0.65 : 0 }));
  return (
    <View style={[StyleSheet.absoluteFill, s.layer]}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: y, backgroundColor: pal.red }, glow]} />
      <Svg width={width} height={4} style={{ position: 'absolute', left: 0, top: y - 2 }}>
        <Line x1={10} y1={2} x2={width - 10} y2={2} stroke={pal.gold} strokeOpacity={0.75} strokeWidth={1.5} strokeDasharray="2 7" strokeLinecap="round" />
      </Svg>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: y - 1.5, height: 3, backgroundColor: pal.red }, hot]} />
    </View>
  );
});

const s = StyleSheet.create({
  layer: { pointerEvents: 'none', overflow: 'hidden' },
  origin: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  ring: { position: 'absolute', left: 0, top: 0, borderWidth: 2.5, borderColor: pal.goldHi },
  spark: { position: 'absolute', left: -7, top: -7 },
  labelBox: { position: 'absolute', left: -60, width: 120, top: -15, alignItems: 'center' },
  points: {
    fontFamily: font.black, fontSize: 20, lineHeight: 30, color: pal.white, textAlign: 'center',
    textShadowColor: pal.ink, textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 },
  },
  callout: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  calloutPill: { backgroundColor: pal.gold, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 4, borderWidth: 2, borderColor: pal.ink },
  calloutText: { fontFamily: font.black, fontSize: 24, lineHeight: 38, color: pal.ink, textAlign: 'center' },
  golden: { alignItems: 'center', justifyContent: 'center', backgroundColor: rgba(pal.ink, 0.78), gap: 6 },
  goldenTitle: { fontFamily: font.black, fontSize: 26, lineHeight: 40, color: pal.gold, textAlign: 'center', marginTop: 10, paddingHorizontal: 16 },
  goldenSub: { fontFamily: font.black, fontSize: 22, lineHeight: 32, color: pal.white, textAlign: 'center' },
  sweep: { position: 'absolute', left: 0, width: 110, backgroundColor: pal.red, alignItems: 'center' },
  sweepStitch: { position: 'absolute', top: 0, bottom: 0, left: 8, right: 8, borderLeftWidth: 2, borderRightWidth: 2, borderColor: pal.white, borderStyle: 'dashed', opacity: 0.7 },
});
