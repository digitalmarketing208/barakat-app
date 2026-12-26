// «وش عدسته؟» / Lens Rush – the lenses themselves and the stage they are played on.
// LensDisc: one round lens blank with its own tint, reflex and mark. LensStage: the customer's view on top, a tray
// of lenses under the thumb. A lens is dragged (or tapped) onto the view and you look THROUGH it: the wrong lens is
// only tinted glass over the same problem, the right one shows the view fixed and then opens up over the whole scene.
import React, { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, {
  Easing, SharedValue, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { colors, font } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import type { Lens, SceneBg, SceneFx } from './types';
import { ClearScene, ProblemScene, focusPoint } from './scenes';

const safe = (p: Promise<unknown>) => { p.catch(() => {}); };
/** Haptics for the lens game. Silent where the device (or the web) has none. */
export const buzz = {
  tap: () => safe(Haptics.selectionAsync()),
  lift: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  right: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  combo: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  wrong: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
  warn: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};

// ---------- lens art ----------
type Mark = 'one' | 'boost' | 'wheel' | 'bands' | 'wave' | 'fit' | 'phone' | 'ball' | 'wheelplus' | 'plane' | 'monitor' | 'pad' | 'shine' | 'wall' | 'sun' | 'drop' | 'thin' | 'half' | 'dots';
interface Look { a: string; b: string; reflex: string; mark: Mark; ink?: string }
const LOOKS: Record<string, Look> = {
  viva: { a: '#F6FBFF', b: '#C9E3F4', reflex: '#9BE8C4', mark: 'one' },
  comfort: { a: '#F3FCF7', b: '#C4E9D8', reflex: '#8FD9B6', mark: 'boost' },
  'signia-drive': { a: '#FFFCEB', b: '#F1DF9C', reflex: '#B9A8FF', mark: 'wheel' },
  prisma: { a: '#F4F7FF', b: '#C7D3F5', reflex: '#9BE8C4', mark: 'bands' },
  'prisma-id': { a: '#F2F5FF', b: '#BFCAF1', reflex: '#9BE8C4', mark: 'wave' },
  camber: { a: '#F7F4FF', b: '#D0C5F2', reflex: '#9BE8C4', mark: 'fit' },
  'plus-mobile': { a: '#F0FBFB', b: '#B8E2E4', reflex: '#9BE8C4', mark: 'phone' },
  'plus-sport': { a: '#F2FBEF', b: '#C0E3B5', reflex: '#B9A8FF', mark: 'ball' },
  'plus-drive': { a: '#FFF9E9', b: '#EED8A0', reflex: '#B9A8FF', mark: 'wheelplus' },
  'plus-pilot': { a: '#EFF7FF', b: '#B5D3F1', reflex: '#9BE8C4', mark: 'plane' },
  office: { a: '#F5F7F9', b: '#C9D2DB', reflex: '#9BE8C4', mark: 'monitor' },
  gamers: { a: '#FFD79A', b: '#F08A24', reflex: '#FFF1C9', mark: 'pad' },
  hmc: { a: '#F4FFF9', b: '#B9ECD2', reflex: '#4CD6A0', mark: 'shine' },
  bluewall: { a: '#F8F6FF', b: '#C3BEFF', reflex: '#4F7BFF', mark: 'wall', ink: '#2F47B8' },
  uvprotect: { a: '#FFF7EE', b: '#F2CFA2', reflex: '#A97BFF', mark: 'sun' },
  lifelong: { a: '#F1FBFF', b: '#B1E0F0', reflex: '#58C8EC', mark: 'drop' },
  thin: { a: '#F8FAFC', b: '#D8E1E8', reflex: '#9BE8C4', mark: 'thin' },
  transitions: { a: '#F4F1EC', b: '#6B625A', reflex: '#FFFFFF', mark: 'half' },
  triomyocare: { a: '#F8FCEA', b: '#D9E9A8', reflex: '#9BE8C4', mark: 'dots' },
};
const GROUP_LOOK: Record<Lens['group'], Look> = {
  single: LOOKS.viva, progressive: LOOKS.prisma, task: LOOKS.office, coating: LOOKS.hmc, material: LOOKS.thin, kids: LOOKS.triomyocare, sun: LOOKS.transitions,
};
export const lensLook = (lens: Lens): Look => LOOKS[lens.id] ?? GROUP_LOOK[lens.group] ?? LOOKS.viva;

function mark(m: Mark, ink: string): React.ReactNode {
  const st = { stroke: ink, strokeWidth: 4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  switch (m) {
    case 'one': return <><Circle cx={50} cy={50} r={15} {...st} /><Circle cx={50} cy={50} r={5} fill={ink} /></>;
    case 'boost': return <><Path d="M30 44 Q50 34 70 44" {...st} /><Path d="M33 58 Q50 74 67 58Z" fill={ink} /><Path d="M44 55 L50 49 L56 55" {...st} strokeWidth={3.5} /></>;
    case 'wheel': return <><Circle cx={50} cy={50} r={17} {...st} /><Circle cx={50} cy={50} r={4.5} fill={ink} /><Path d="M34 47 H66 M50 54 V66" {...st} strokeWidth={3.5} /></>;
    case 'wheelplus': return <><Circle cx={47} cy={54} r={15} {...st} /><Circle cx={47} cy={54} r={4} fill={ink} /><Path d="M33 51 H61 M47 58 V68" {...st} strokeWidth={3.2} /><Path d="M66 28 V42 M59 35 H73" {...st} /></>;
    case 'bands': return <><Rect x={31} y={33} width={38} height={8} rx={4} fill={ink} /><Rect x={36} y={46} width={28} height={8} rx={4} fill={ink} /><Rect x={41} y={59} width={18} height={8} rx={4} fill={ink} /></>;
    case 'wave': return <><Rect x={31} y={32} width={38} height={8} rx={4} fill={ink} /><Rect x={37} y={45} width={26} height={8} rx={4} fill={ink} /><Path d="M30 64 Q37 56 44 64 Q51 72 58 64 Q64 57 70 63" {...st} /></>;
    case 'fit': return <><Path d="M30 40 V30 H40 M60 30 H70 V40 M70 60 V70 H60 M40 70 H30 V60" {...st} /><Rect x={38} y={40} width={24} height={7} rx={3.5} fill={ink} /><Rect x={42} y={52} width={16} height={7} rx={3.5} fill={ink} /></>;
    case 'phone': return <><Rect x={38} y={29} width={24} height={42} rx={6} {...st} /><Circle cx={50} cy={62} r={2.6} fill={ink} /><Path d="M45 37 H55" {...st} strokeWidth={3} /></>;
    case 'ball': return <><Circle cx={50} cy={50} r={17} {...st} /><Path d="M36 40 Q50 50 36 60 M64 40 Q50 50 64 60" {...st} strokeWidth={3.2} /></>;
    case 'plane': return <Path d="M50 28 Q54 28 54 36 V44 L70 54 V59 L54 54 V64 L60 69 V72 L50 69 L40 72 V69 L46 64 V54 L30 59 V54 L46 44 V36 Q46 28 50 28Z" fill={ink} />;
    case 'monitor': return <><Rect x={30} y={32} width={40} height={27} rx={4} {...st} /><Path d="M50 59 V68 M40 69 H60" {...st} /></>;
    case 'pad': return <><Path d="M33 40 H67 Q74 40 75 50 L77 62 Q77 68 71 68 Q67 68 63 61 H37 Q33 68 29 68 Q23 68 23 62 L25 50 Q26 40 33 40Z" fill={ink} /><Path d="M38 46 V56 M33 51 H43" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" /><Circle cx={60} cy={48} r={2.6} fill="#FFFFFF" /><Circle cx={66} cy={54} r={2.6} fill="#FFFFFF" /></>;
    case 'shine': return <><Polygon points="50,27 55,45 73,50 55,55 50,73 45,55 27,50 45,45" fill={ink} /><Circle cx={69} cy={32} r={3} fill={ink} /></>;
    case 'wall': return <>{[[30, 33, 18], [52, 33, 18], [30, 46, 8], [42, 46, 16], [62, 46, 8], [30, 59, 18], [52, 59, 18]].map(([x, y, w], i) => <Rect key={i} x={x} y={y} width={w} height={9} rx={2} fill={ink} />)}</>;
    case 'sun': return <><Circle cx={50} cy={50} r={9} fill={ink} />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <Line key={a} x1={50} y1={32} x2={50} y2={26} stroke={ink} strokeWidth={4} strokeLinecap="round" transform={`rotate(${a} 50 50)`} />)}</>;
    case 'drop': return <><Path d="M50 27 Q66 47 66 57 A16 16 0 0 1 34 57 Q34 47 50 27Z" fill={ink} /><Path d="M43 58 Q44 64 50 65" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" fill="none" /></>;
    case 'thin': return <><Path d="M50 27 Q57 50 50 73 Q43 50 50 27Z" fill={ink} /><Path d="M28 50 H38 M33 45 L38 50 L33 55 M72 50 H62 M67 45 L62 50 L67 55" {...st} strokeWidth={3.4} /></>;
    case 'half': return <><Circle cx={50} cy={50} r={10} stroke="#FFFFFF" strokeWidth={4} fill="none" /><Path d="M50 40 A10 10 0 0 1 50 60Z" fill="#FFFFFF" />{[270, 315, 0, 45, 90].map((a) => <Line key={a} x1={50} y1={33} x2={50} y2={27} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" transform={`rotate(${a + 90} 50 50)`} />)}</>;
    case 'dots': return <><Circle cx={50} cy={50} r={6} fill={ink} />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <Circle key={a} cx={50} cy={31} r={3.6} fill={ink} transform={`rotate(${a} 50 50)`} />)}</>;
    default: return null;
  }
}

/** One lens blank. `locked` draws it as an undiscovered card: plain glass, no mark. */
export const LensDisc = memo(function LensDisc({ lens, size, locked = false }: { lens: Lens; size: number; locked?: boolean }) {
  const look = lensLook(lens);
  const id = `ld-${lens.id}`;
  const a = locked ? '#FAF8F4' : look.a, b = locked ? '#E0DDCE' : look.b;
  const sun = lens.group === 'sun' && !locked;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        {sun
          ? <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="0.45" stopColor="#A79C90" /><Stop offset="1" stopColor={b} /></LinearGradient>
          : <RadialGradient id={id} cx="0.38" cy="0.32" r="0.8"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></RadialGradient>}
      </Defs>
      <Circle cx={50} cy={50} r={47} fill={`url(#${id})`} stroke={locked ? '#CFCABB' : colors.text} strokeWidth={2.5} />
      <Circle cx={50} cy={50} r={41.5} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.75} />
      {!locked && lens.group === 'coating' && <Path d="M88 62 A40 40 0 0 1 62 88" stroke={look.reflex} strokeWidth={5} strokeLinecap="round" fill="none" />}
      {!locked && <Path d="M79 70 A34 34 0 0 1 66 81" stroke={look.reflex} strokeWidth={3.5} strokeLinecap="round" fill="none" opacity={0.9} />}
      <Path d="M17 40 A35 35 0 0 1 44 15" stroke="#FFFFFF" strokeWidth={5.5} strokeLinecap="round" fill="none" />
      <Circle cx={15.5} cy={50} r={2.8} fill="#FFFFFF" />
      {locked
        ? <G><Rect x={38} y={47} width={24} height={19} rx={4} fill="#B9B3A4" /><Path d="M43 47 V41 A7 7 0 0 1 57 41 V47" stroke="#B9B3A4" strokeWidth={4} fill="none" /></G>
        : mark(look.mark, look.ink ?? colors.text)}
    </Svg>
  );
});

/** The same lens as you look through it: only rim, tint and reflex. */
const LensGlass = memo(function LensGlass({ lens, size, bad }: { lens: Lens; size: number; bad: boolean }) {
  const look = lensLook(lens);
  const tint = lens.id === 'gamers' ? 'rgba(240,138,36,0.42)' : lens.group === 'sun' ? 'rgba(70,56,44,0.42)' : 'rgba(255,255,255,0.10)';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={46} fill={tint} stroke={bad ? colors.red : '#FFFFFF'} strokeWidth={5} />
      <Circle cx={50} cy={50} r={48.6} fill="none" stroke={bad ? colors.red : colors.text} strokeWidth={1.6} />
      <Path d="M16 40 A36 36 0 0 1 43 14" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.9} />
      <Path d="M82 68 A36 36 0 0 1 68 82" stroke={look.reflex} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.9} />
    </Svg>
  );
});

// ---------- the stage ----------
export type Verdict = 'right' | 'wrong' | 'ignored';
export interface StageHandle {
  /** Time ran out (or the round wants to teach): the right lens flies in by itself and clears the view. */
  showAnswer: () => void;
}
interface StageProps {
  width: number; sceneHeight: number;
  bg: SceneBg; fx: SceneFx;
  lenses: Lens[]; answer: number;
  /** Called when a lens is let go over the view. */
  onPick: (trayIndex: number) => Verdict;
  /** Called once the view has opened up clear (after a right pick or after showAnswer). */
  onCleared?: () => void;
  disabled?: boolean; reduce?: boolean; live?: boolean;
  /** drawn over the view (score, hearts…) */
  hud?: React.ReactNode;
  /** drawn between the view and the tray (the customer's line) */
  children?: React.ReactNode;
  /** a moving finger that shows the gesture, for the demo on the first screen */
  hint?: boolean;
  discSize?: number; rounded?: number;
  /** Preview only: hold tray lens `lens` still over the view (or open the view clear), with no input. */
  pose?: { lens: number; cleared?: boolean };
}

interface LensSV { tx: SharedValue<number>; ty: SharedValue<number>; glass: SharedValue<number>; op: SharedValue<number>; shake: SharedValue<number>; z: SharedValue<number>; pop: SharedValue<number> }
function useLensSV(): LensSV {
  const tx = useSharedValue(0), ty = useSharedValue(0), glass = useSharedValue(0), op = useSharedValue(1), shake = useSharedValue(0), z = useSharedValue(0), pop = useSharedValue(0);
  return useMemo(() => ({ tx, ty, glass, op, shake, z, pop }), [glass, op, pop, shake, tx, ty, z]);
}

const TRAY_PAD = 8;
const SPRING = { damping: 16, stiffness: 220, mass: 0.7 };

const TrayLens = memo(function TrayLens({ lens, index, sv, d, loupe, cx, sceneH, trayY, width, isAnswer, clearOp, locked, bad, dim, reduce, onDrop, onLift, fxp, fyp }: {
  lens: Lens; index: number; sv: LensSV; d: number; loupe: number; cx: number; sceneH: number; trayY: SharedValue<number>; width: number;
  isAnswer: boolean; clearOp: SharedValue<number>; locked: boolean; bad: boolean; dim: boolean; reduce: boolean;
  onDrop: (i: number) => void; onLift: () => void; fxp: number; fyp: number;
}) {
  const { lang } = useI18n();
  const over = useSharedValue(0);
  const k = loupe / d;
  const settle = useCallback(() => {
    'worklet';
    sv.tx.set(withSpring(0, SPRING)); sv.ty.set(withSpring(0, SPRING));
    sv.glass.set(withTiming(0, { duration: 160 }));
    sv.z.set(withDelay(260, withTiming(0, { duration: 1 })));
    if (isAnswer) clearOp.set(withTiming(0, { duration: 120 }));
    over.set(0);
  }, [clearOp, isAnswer, over, sv]);

  const pan = useMemo(() => Gesture.Pan().enabled(!locked).minDistance(4).maxPointers(1)
    .onStart(() => { sv.z.set(1); runOnJS(onLift)(); })
    .onUpdate((e) => {
      const cy = trayY.value + TRAY_PAD + d / 2;
      // the lens rides above the finger once it is over the view, so the finger never hides it
      const lift = Math.min(1, Math.max(0, -e.translationY / 70)) * (loupe * 0.42);
      const x = Math.min(width - loupe * 0.3, Math.max(loupe * 0.3, cx + e.translationX));
      const y = Math.max(loupe * 0.34, cy + e.translationY - lift);
      sv.tx.set(x - cx); sv.ty.set(y - cy);
      const o = y < sceneH - d * 0.15 ? 1 : 0;
      if (o !== over.value) {
        over.set(o);
        sv.glass.set(withTiming(o, { duration: reduce ? 80 : 180 }));
        if (isAnswer) clearOp.set(o ? withDelay(reduce ? 0 : 140, withTiming(1, { duration: reduce ? 120 : 360, easing: Easing.out(Easing.cubic) })) : withTiming(0, { duration: 120 }));
      }
    })
    .onEnd(() => { if (over.value) runOnJS(onDrop)(index); else settle(); })
    .onFinalize((_e, ok) => { if (!ok) settle(); }),
  [clearOp, cx, d, index, isAnswer, locked, loupe, onDrop, onLift, over, reduce, sceneH, settle, sv, trayY, width]);

  const fly = useCallback(() => {
    'worklet';
    const cy = trayY.value + TRAY_PAD + d / 2;
    sv.z.set(1); over.set(1);
    const cfg = { duration: reduce ? 140 : 300, easing: Easing.out(Easing.cubic) };
    sv.tx.set(withTiming(fxp - cx, cfg));
    sv.ty.set(withTiming(fyp - cy, cfg, (done) => { if (done) runOnJS(onDrop)(index); }));
    sv.glass.set(withTiming(1, cfg));
    if (isAnswer) clearOp.set(withDelay(reduce ? 0 : 160, withTiming(1, { duration: reduce ? 120 : 300 })));
  }, [clearOp, cx, d, fxp, fyp, index, isAnswer, onDrop, over, reduce, sv, trayY]);

  const tap = useMemo(() => Gesture.Tap().enabled(!locked).maxDuration(400).onEnd((_e, ok) => { if (ok) { runOnJS(onLift)(); fly(); } }), [fly, locked, onLift]);
  const gesture = useMemo(() => Gesture.Race(pan, tap), [pan, tap]);

  const wrap = useAnimatedStyle(() => ({
    zIndex: sv.z.value ? 30 : 1, opacity: sv.op.value,
    transform: [{ translateX: sv.tx.value + sv.shake.value }, { translateY: sv.ty.value }, { scale: (0.6 + 0.4 * sv.pop.value) * (1 + (k - 1) * sv.glass.value) }],
  }));
  const disc = useAnimatedStyle(() => ({ opacity: 1 - sv.glass.value }));
  const glass = useAnimatedStyle(() => ({ opacity: sv.glass.value }));
  const label = useAnimatedStyle(() => ({ opacity: (1 - sv.glass.value) * sv.pop.value }));
  const cellStyle = useAnimatedStyle(() => ({ zIndex: sv.z.value ? 30 : 1 }));
  const name = lang === 'ar' ? lens.ar : lens.en;
  return (
    <Animated.View style={[{ flex: 1, alignItems: 'center', opacity: dim ? 0.38 : 1 }, cellStyle]}>
      <GestureDetector gesture={gesture}>
        <Animated.View accessible accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ disabled: locked }}
          onAccessibilityTap={() => { if (!locked) { onLift(); onDrop(index); } }}
          style={[{ width: d, height: d, marginTop: TRAY_PAD }, s.touch, wrap]}>
          <Animated.View style={[StyleSheet.absoluteFill, s.discShadow, { borderRadius: d / 2 }, disc]}><LensDisc lens={lens} size={d} /></Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, glass]}><LensGlass lens={lens} size={d} bad={bad} /></Animated.View>
        </Animated.View>
      </GestureDetector>
      <Animated.View style={[{ marginTop: 5, paddingHorizontal: 2, minHeight: 36 }, label]} pointerEvents="none">
        <T numberOfLines={2} style={s.name}>{name}</T>
      </Animated.View>
    </Animated.View>
  );
});

export const LensStage = memo(forwardRef<StageHandle, StageProps>(function LensStage(
  { width, sceneHeight, bg, fx, lenses, answer, onPick, onCleared, disabled = false, reduce = false, live = true, hud, children, hint = false, discSize, rounded = 0, pose }, ref) {
  const n = lenses.length;
  const cell = width / Math.max(1, n);
  const d = discSize ?? Math.round(Math.min(72, cell - 14));
  const loupe = Math.round(width < 280 ? width * 0.5 : Math.min(156, Math.max(118, width * 0.38)));
  const a = useLensSV(), b = useLensSV(), c = useLensSV(), e = useLensSV();
  const svs = useMemo(() => [a, b, c, e], [a, b, c, e]);
  const trayY = useSharedValue(sceneHeight + 60);
  const clearOp = useSharedValue(0), win = useSharedValue(0), snap = useSharedValue(1);
  const [state, setState] = useState<{ done: boolean; wrong: number[] }>({ done: false, wrong: [] });
  const doneRef = useRef(false);
  const cover = Math.hypot(width, sceneHeight) + 8;
  const A = svs[Math.max(0, Math.min(3, answer))];
  const ansCx = cell * (answer + 0.5);
  const focus = useMemo(() => focusPoint(bg, fx, width, sceneHeight), [bg, fx, sceneHeight, width]);

  useEffect(() => {
    svs.forEach((sv, i) => { sv.pop.set(reduce ? 1 : withDelay(60 + i * 55, withSpring(1, { damping: 11, stiffness: 240 }))); });
  }, [reduce, svs]);

  const cleared = useCallback(() => { onCleared?.(); }, [onCleared]);
  const open = useCallback(() => {
    doneRef.current = true;
    setState((st) => ({ ...st, done: true }));
    clearOp.set(withTiming(1, { duration: 120 }));
    win.set(withTiming(1, { duration: reduce ? 200 : 520, easing: Easing.out(Easing.cubic) }, (ok) => { if (ok) runOnJS(cleared)(); }));
    if (!reduce) snap.set(withSequence(withTiming(1.035, { duration: 140 }), withSpring(1, { damping: 9, stiffness: 180 })));
    A.op.set(withDelay(140, withTiming(0, { duration: 260 })));
  }, [A, clearOp, cleared, reduce, snap, win]);

  const flyAnswer = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    const cfg = { duration: reduce ? 160 : 420, easing: Easing.inOut(Easing.cubic) };
    A.z.set(1);
    A.glass.set(withTiming(1, cfg));
    A.tx.set(withTiming(focus.x - ansCx, cfg));
    A.ty.set(withTiming(focus.y - (trayY.value + TRAY_PAD + d / 2), cfg, (ok) => { if (ok) runOnJS(open)(); }));
    clearOp.set(withDelay(cfg.duration * 0.5, withTiming(1, { duration: 200 })));
  }, [A, ansCx, clearOp, d, focus, open, reduce, trayY]);

  useImperativeHandle(ref, () => ({ showAnswer: flyAnswer }), [flyAnswer]);

  const drop = useCallback((i: number) => {
    const sv = svs[i];
    const back = () => {
      sv.tx.set(withSpring(0, SPRING)); sv.ty.set(withSpring(0, SPRING)); sv.glass.set(withTiming(0, { duration: 160 }));
      sv.z.set(withDelay(260, withTiming(0, { duration: 1 })));
      if (i === answer) clearOp.set(withTiming(0, { duration: 120 }));
    };
    if (doneRef.current) { back(); return; }
    const v = onPick(i);
    if (v === 'ignored') { back(); return; }
    if (v === 'right') { buzz.right(); open(); return; }
    buzz.wrong();
    setState((st) => ({ ...st, wrong: [...st.wrong, i] }));
    if (!reduce) sv.shake.set(withSequence(withTiming(-10, { duration: 50 }), withTiming(10, { duration: 70 }), withTiming(-7, { duration: 60 }), withTiming(6, { duration: 60 }), withTiming(0, { duration: 50 })));
    const wait = reduce ? 200 : 420;
    sv.tx.set(withDelay(wait, withSpring(0, SPRING))); sv.ty.set(withDelay(wait, withSpring(0, SPRING)));
    sv.glass.set(withDelay(wait, withTiming(0, { duration: 160 })));
    sv.z.set(withDelay(wait + 260, withTiming(0, { duration: 1 })));
    setTimeout(flyAnswer, wait + 120);
  }, [answer, clearOp, flyAnswer, onPick, open, reduce, svs]);

  const lift = useCallback(() => { buzz.lift(); }, []);

  // the round window that shows the view through the right lens, and then grows over everything
  const windowStyle = useAnimatedStyle(() => {
    const x = ansCx + A.tx.value, y = trayY.value + TRAY_PAD + d / 2 + A.ty.value;
    const r = loupe / 2 - 3 + (cover - loupe / 2) * win.value;
    return { left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, opacity: clearOp.value };
  });
  const innerStyle = useAnimatedStyle(() => {
    const x = ansCx + A.tx.value, y = trayY.value + TRAY_PAD + d / 2 + A.ty.value;
    const r = loupe / 2 - 3 + (cover - loupe / 2) * win.value;
    return { transform: [{ translateX: -(x - r) }, { translateY: -(y - r) }] };
  });
  const snapStyle = useAnimatedStyle(() => ({ transform: [{ scale: snap.value }] }));
  const posed = useRef(false);
  const onTray = (ev: LayoutChangeEvent) => {
    const y = ev.nativeEvent.layout.y;
    trayY.set(y);
    if (!pose || posed.current) return;
    posed.current = true;
    const sv = svs[pose.lens];
    sv.z.set(1); sv.glass.set(1);
    sv.tx.set(focus.x - cell * (pose.lens + 0.5));
    sv.ty.set(focus.y - (y + TRAY_PAD + d / 2));
    if (pose.lens === answer) clearOp.set(1);
    if (pose.cleared) { setState((st) => ({ ...st, done: true })); win.set(1); sv.op.set(0); }
  };

  // demo finger: shows the drag once, on a loop, until the player touches a lens
  const finger = useSharedValue(0);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!hint || touched || reduce || state.done) { finger.set(0); return; }
    const id = setInterval(() => {
      finger.set(0);
      finger.set(withSequence(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.cubic) }), withDelay(500, withTiming(0, { duration: 10 }))));
    }, 2600);
    return () => clearInterval(id);
  }, [finger, hint, reduce, state.done, touched]);
  const fingerStyle = useAnimatedStyle(() => ({
    opacity: finger.value > 0.02 ? 1 : 0,
    transform: [{ translateX: ansCx - 8 + (focus.x - ansCx) * finger.value }, { translateY: trayY.value + d * 0.7 - (trayY.value + d * 0.7 - focus.y - 20) * finger.value }],
  }));

  return (
    <View style={{ width, direction: 'ltr' }}>
      <View style={{ width, height: sceneHeight, overflow: 'hidden', borderBottomLeftRadius: rounded, borderBottomRightRadius: rounded, borderTopLeftRadius: rounded, borderTopRightRadius: rounded, backgroundColor: '#F6F2EA' }}>
        <Animated.View style={[StyleSheet.absoluteFill, snapStyle]}>
          <ProblemScene bg={bg} fx={fx} w={width} h={sceneHeight} reduce={reduce} live={live && !state.done} />
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', overflow: 'hidden' }, windowStyle]}>
            <Animated.View style={[{ width, height: sceneHeight }, innerStyle]}>
              <ClearScene bg={bg} fx={fx} w={width} h={sceneHeight} />
            </Animated.View>
          </Animated.View>
        </Animated.View>
        {hud}
      </View>
      {children}
      <View onLayout={onTray} style={{ flexDirection: 'row', width, zIndex: 5 }}>
        {lenses.map((lens, i) => (
          <TrayLens key={lens.id} lens={lens} index={i} sv={svs[i]} d={d} loupe={loupe} cx={cell * (i + 0.5)} sceneH={sceneHeight} trayY={trayY} width={width}
            isAnswer={i === answer} clearOp={clearOp} locked={disabled || state.done || state.wrong.length > 0} bad={state.wrong.includes(i)} dim={state.wrong.includes(i) || (state.done && i !== answer)} reduce={reduce}
            onDrop={drop} onLift={() => { setTouched(true); lift(); }} fxp={focus.x} fyp={focus.y} />
        ))}
      </View>
      {hint && !touched && !reduce && (
        <Animated.View pointerEvents="none" style={[s.finger, fingerStyle]}>
          <Svg width={34} height={40} viewBox="0 0 34 40">
            <Path d="M12 38 Q4 30 3 22 Q3 18 7 19 L10 23 V6 Q10 2 13.500 2 Q17 2 17 6 V16 Q24 16 28 19 Q31 22 30 28 L28 38Z" fill="#FFFFFF" stroke={colors.text} strokeWidth={2} strokeLinejoin="round" />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}));

const s = StyleSheet.create({
  touch: { alignItems: 'center', justifyContent: 'center' },
  discShadow: { shadowColor: '#3B0204', shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4, backgroundColor: 'transparent' },
  name: { fontFamily: font.bold, fontSize: 12, lineHeight: 18, textAlign: 'center', color: colors.text },
  finger: { position: 'absolute', left: 0, top: 0, zIndex: 40 },
});
