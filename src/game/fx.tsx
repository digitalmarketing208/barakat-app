// Barakat Merge – effects on top of the display case: the merge (two frames slide into one another and the
// next brand is named on a small tag), combo call-outs, the limit line, the cloth sweep and the Selfie moment.
// Everything animates on the UI thread and collapses to plain fades when the system asks for reduced motion.
// On white, red is never faded: red elements appear and disappear at full strength (no pink).
import React, { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, SharedValue, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { font } from '../theme';
import { Glint, Piece, SELFIE, pal, pieceHeight, pieceWidth, useLineup } from './art';
import { usePrice } from './strings';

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

// ---------- merge: two frames slide into one another, the new brand gets its tag ----------
/** A frame that just left the case: where it was (board px) and how it was turned (radians). */
export type Gone = { x: number; y: number; a: number };
export type MergeFx = {
  /** centre of the new piece, board px */
  x: number; y: number;
  /** level of the new piece (the two that merged were level - 1) */
  level: number;
  /** px per world unit */
  unit: number;
  text: string;
  from?: [Gone, Gone];
};
type BurstHandle = { fire: (m: MergeFx, tagY: number) => void };
const SLIDE = 0.24; // share of the timeline the two frames take to meet

const Ghost = memo(function Ghost({ p, x, y, a, tx, ty, level, unit }: {
  p: SharedValue<number>; x: SharedValue<number>; y: SharedValue<number>; a: SharedValue<number>; tx: SharedValue<number>; ty: SharedValue<number>; level: number; unit: number;
}) {
  const w = pieceWidth(level, unit), h = pieceHeight(level, w);
  const st = useAnimatedStyle(() => {
    const k = Math.min(1, p.value / SLIDE), e = k * k * (3 - 2 * k);
    return {
      opacity: k >= 1 ? 0 : 1,
      transform: [{ translateX: x.value + (tx.value - x.value) * e }, { translateY: y.value + (ty.value - y.value) * e }, { rotate: `${a.value * (1 - e)}rad` }, { scale: 1 - e * 0.25 }],
    };
  });
  return <Animated.View style={[s.ghost, { width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2 }, st]}><Piece level={level} width={w} /></Animated.View>;
});

const Burst = memo(forwardRef<BurstHandle, { reduce: boolean }>(function Burst({ reduce }, ref) {
  const p = useSharedValue(1);
  const tx = useSharedValue(0), ty = useSharedValue(0), tagY = useSharedValue(0);
  const ax = useSharedValue(0), ay = useSharedValue(0), aa = useSharedValue(0);
  const bx = useSharedValue(0), by = useSharedValue(0), ba = useSharedValue(0);
  const [m, setM] = useState<{ level: number; unit: number; text: string; slide: boolean } | null>(null);
  const picks = useLineup(), price = usePrice();
  useImperativeHandle(ref, () => ({
    fire: (f, labelY) => {
      const slide = !!f.from && !reduce;
      setM({ level: f.level, unit: f.unit, text: f.text, slide });
      tx.value = f.x; ty.value = f.y; tagY.value = labelY;
      if (f.from) {
        ax.value = f.from[0].x; ay.value = f.from[0].y; aa.value = f.from[0].a;
        bx.value = f.from[1].x; by.value = f.from[1].y; ba.value = f.from[1].a;
      }
      p.value = 0;
      p.value = withTiming(1, { duration: reduce ? 900 : 1150, easing: Easing.linear });
    },
  }), [aa, ax, ay, ba, bx, by, p, reduce, tagY, tx, ty]);
  const tag = useAnimatedStyle(() => {
    const k = p.value, show = k > SLIDE * 0.6 && k < 1;
    const rise = reduce ? 0 : Math.min(1, Math.max(0, (k - SLIDE * 0.6) / 0.2));
    // leaves by shrinking, not by fading: red text never turns pale on white
    const out = k > 0.9 ? (1 - k) / 0.1 : 1;
    return { opacity: show ? 1 : 0, transform: [{ translateX: tx.value }, { translateY: tagY.value - rise * 8 }, { scale: (0.85 + 0.15 * rise) * out }] };
  });
  if (!m) return null;
  const hero = m.level === SELFIE, pick = picks[m.level], cost = price(pick.price);
  return (
    <>
      {m.slide && m.level > 0 && (<>
        <Ghost p={p} x={ax} y={ay} a={aa} tx={tx} ty={ty} level={m.level - 1} unit={m.unit} />
        <Ghost p={p} x={bx} y={by} a={ba} tx={tx} ty={ty} level={m.level - 1} unit={m.unit} />
      </>)}
      {/* Selfie gets the full-case moment instead of a tag */}
      {!hero && (
        <Animated.View style={[s.tagBox, tag]}>
          <View style={s.tag}>
            <Text style={s.tagBrand}>{pick.brand}</Text>
            {!!cost && <Text style={s.tagPrice}>{cost}</Text>}
            <Text style={s.tagPoints}>{m.text}</Text>
          </View>
        </Animated.View>
      )}
    </>
  );
}));

// ---------- combo call-out ----------
type CalloutHandle = { say: (text: string) => void };
const Callout = memo(forwardRef<CalloutHandle, { top: number; reduce: boolean }>(function Callout({ top, reduce }, ref) {
  const v = useSharedValue(0), on = useSharedValue(0);
  const [text, setText] = useState('');
  useImperativeHandle(ref, () => ({
    say: (t) => {
      setText(t);
      v.value = reduce ? 1 : 0.6;
      if (!reduce) v.value = withSpring(1, { damping: 9, stiffness: 260 });
      on.value = 1;
      on.value = withDelay(820, withTiming(0, { duration: 0 }));
    },
  }), [on, reduce, v]);
  const st = useAnimatedStyle(() => ({ opacity: on.value > 0 ? 1 : 0, transform: [{ scale: v.value }, { rotate: '-3deg' }] }));
  return (
    <Animated.View style={[s.callout, { top }, st]}>
      <View style={s.calloutPill}><Text style={s.calloutText}>{text}</Text></View>
    </Animated.View>
  );
}));

// ---------- the Selfie moment ----------
type HeroHandle = { show: (title: string, sub: string) => void };
const GLINTS: readonly [number, number, number][] = [[-0.38, -0.17, 22], [0.36, -0.2, 30], [0.4, 0.1, 16], [-0.4, 0.08, 26], [-0.14, -0.26, 14], [0.14, 0.22, 18]];
const Hero = memo(forwardRef<HeroHandle, { width: number; height: number; reduce: boolean }>(function Hero({ width, height, reduce }, ref) {
  const top = useLineup()[SELFIE], cost = usePrice()(top.price);
  const o = useSharedValue(0), k = useSharedValue(0.4), tw = useSharedValue(0);
  const [copy, setCopy] = useState({ title: '', sub: '' });
  useImperativeHandle(ref, () => ({
    show: (title, sub) => {
      setCopy({ title, sub });
      o.value = withSequence(withTiming(1, { duration: 140 }), withDelay(1200, withTiming(0, { duration: 320 })));
      k.value = reduce ? 1 : 0.4;
      if (!reduce) {
        k.value = withSpring(1, { damping: 9, stiffness: 150 });
        tw.value = 0;
        tw.value = withRepeat(withTiming(1, { duration: 520 }), 4, true);
      }
    },
  }), [k, o, reduce, tw]);
  const root = useAnimatedStyle(() => ({ opacity: o.value }));
  const frame = useAnimatedStyle(() => ({ transform: [{ scale: k.value }, { rotate: `${(1 - k.value) * -14}deg` }] }));
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 0.55 + tw.value * 0.6 }] }));
  const b = useAnimatedStyle(() => ({ transform: [{ scale: 1.15 - tw.value * 0.6 }] }));
  const w = Math.min(width * 0.78, 330);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.hero, root]}>
      {GLINTS.map(([gx, gy, gs], i) => (
        <Animated.View key={i} style={[{ position: 'absolute', left: width / 2 + gx * width - gs / 2, top: height / 2 + gy * height - gs / 2 }, i % 2 ? a : b]}>
          <Glint size={gs} />
        </Animated.View>
      ))}
      <View style={s.heroTag}><Text style={s.heroTagText}>{top.brand}{cost ? ` · ${cost}` : ''}</Text></View>
      <Animated.View style={frame}><Piece level={SELFIE} width={w} shadow /></Animated.View>
      <Text style={s.heroTitle}>{copy.title}</Text>
      {!!copy.sub && <Text style={s.heroSub}>{copy.sub}</Text>}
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
      x.value = withSequence(withTiming(1, { duration: reduce ? 1 : 520, easing: Easing.inOut(Easing.quad) }), withTiming(-1, { duration: 0 }));
    },
  }), [reduce, x]);
  const st = useAnimatedStyle(() => ({ opacity: x.value < 0 ? 0 : 1, transform: [{ translateX: -130 + x.value * (width + 260) }, { rotate: '14deg' }] }));
  if (reduce) return null;
  return (
    <Animated.View style={[s.sweep, { height: height * 1.3, top: -height * 0.15 }, st]}>
      <View style={s.sweepStitch} />
    </Animated.View>
  );
}));

// ---------- the layer ----------
export type FxHandle = {
  merge: (m: MergeFx) => void;
  callout: (text: string) => void;
  /** The top of the ladder: Selfie was built (or two Selfies met). */
  selfie: (title: string, sub: string) => void;
  sweep: () => void;
};
const BURSTS = 6;
/** Half the widest tag ("Blue Beat Kids  SAR 519.20  +45"), so it never leaves the case. */
const TAG_HALF = 112;

export const FxLayer = memo(forwardRef<FxHandle, { width: number; height: number; reduce: boolean }>(function FxLayer({ width, height, reduce }, ref) {
  const bursts = useRef<(BurstHandle | null)[]>([]);
  const turn = useRef(0);
  const callout = useRef<CalloutHandle>(null);
  const hero = useRef<HeroHandle>(null);
  const sweep = useRef<SweepHandle>(null);
  useImperativeHandle(ref, () => ({
    merge: (m) => {
      // the tag sits just above the new frame and never leaves the case
      const half = pieceHeight(m.level, pieceWidth(m.level, m.unit)) / 2;
      const x = Math.max(TAG_HALF, Math.min(width - TAG_HALF, m.x)), tagY = Math.max(22, m.y - half - 20);
      bursts.current[turn.current++ % BURSTS]?.fire({ ...m, x }, tagY);
    },
    callout: (t) => callout.current?.say(t),
    selfie: (t, sub) => hero.current?.show(t, sub),
    sweep: () => sweep.current?.run(),
  }), [width]);
  return (
    <View style={[StyleSheet.absoluteFill, s.layer]}>
      <Sweep ref={sweep} width={width} height={height} reduce={reduce} />
      {Array.from({ length: BURSTS }, (_, i) => <Burst key={i} ref={(h) => { bursts.current[i] = h; }} reduce={reduce} />)}
      <Callout ref={callout} top={height * 0.24} reduce={reduce} />
      <Hero ref={hero} width={width} height={height} reduce={reduce} />
    </View>
  );
}));

// ---------- limit line ----------
/** The line the pile must stay under: a quiet grey dash that becomes a solid, beating red bar as `danger` goes 0..1. */
export const DangerLine = memo(function DangerLine({ danger, y, width, reduce }: { danger: SharedValue<number>; y: number; width: number; reduce: boolean }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    pulse.value = withRepeat(withTiming(1, { duration: 300, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [pulse, reduce]);
  const hot = useAnimatedStyle(() => ({ opacity: danger.value > 0 ? 1 : 0, transform: [{ scaleY: 1 + danger.value * (1 + pulse.value * 1.4) }] }));
  return (
    <View style={[StyleSheet.absoluteFill, s.layer]}>
      <Svg width={width} height={4} style={{ position: 'absolute', left: 0, top: y - 2 }}>
        <Line x1={10} y1={2} x2={width - 10} y2={2} stroke="#9A9A98" strokeWidth={1.5} strokeDasharray="2 7" strokeLinecap="round" />
      </Svg>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: y - 1.5, height: 3, backgroundColor: pal.red }, hot]} />
    </View>
  );
});

const s = StyleSheet.create({
  layer: { pointerEvents: 'none', overflow: 'hidden' },
  ghost: { position: 'absolute', left: 0, top: 0 },
  tagBox: { position: 'absolute', left: -TAG_HALF, top: -15, width: TAG_HALF * 2, height: 30, alignItems: 'center', justifyContent: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: pal.white, borderWidth: 1.5, borderColor: pal.ink, borderRadius: 999, paddingHorizontal: 10, height: 28, direction: 'ltr' },
  tagBrand: { fontFamily: font.black, fontSize: 13, lineHeight: 20, color: pal.ink },
  tagPrice: { fontFamily: font.bold, fontSize: 13, lineHeight: 20, color: pal.ink },
  tagPoints: { fontFamily: font.black, fontSize: 13, lineHeight: 20, color: pal.red },
  callout: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  calloutPill: { backgroundColor: pal.red, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 3 },
  calloutText: { fontFamily: font.black, fontSize: 23, lineHeight: 36, color: pal.white, textAlign: 'center' },
  hero: { alignItems: 'center', justifyContent: 'center', backgroundColor: rgba(pal.white, 0.95), gap: 10 },
  heroTag: { backgroundColor: pal.gold, borderRadius: 999, paddingHorizontal: 16, height: 30, justifyContent: 'center' },
  heroTagText: { fontFamily: font.black, fontSize: 15, lineHeight: 22, color: pal.ink },
  heroTitle: { fontFamily: font.black, fontSize: 26, lineHeight: 40, color: pal.ink, textAlign: 'center', marginTop: 6, paddingHorizontal: 16 },
  heroSub: { fontFamily: font.black, fontSize: 24, lineHeight: 34, color: pal.red, textAlign: 'center' },
  sweep: { position: 'absolute', left: 0, width: 110, backgroundColor: pal.red, alignItems: 'center' },
  sweepStitch: { position: 'absolute', top: 0, bottom: 0, left: 8, right: 8, borderLeftWidth: 2, borderRightWidth: 2, borderColor: pal.white, borderStyle: 'dashed' },
});
