// Confetti burst made of plain Reanimated views (no extra dependency). One shared progress value drives every
// piece on the UI thread. Piece paths come from a seeded hash (deterministic, no random source).
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors } from '../theme';
import { GOLD, GOLD_LIGHT } from './palette';

const COUNT = 34;
const PIECE_COLORS = [colors.red, GOLD, colors.card, GOLD_LIGHT, colors.maroon];

/** Deterministic 0..1 value for (i, salt). */
function hash01(i: number, salt: number): number {
  let x = (i + 1) * 374761393 + salt * 668265263;
  x = (x ^ (x >>> 13)) * 1274126177;
  x = x ^ (x >>> 16);
  return ((x >>> 0) % 10000) / 10000;
}

interface PieceSpec { angle: number; dist: number; spin: number; w: number; h: number; color: string; delay: number; round: boolean }

function specs(seed: number): PieceSpec[] {
  return Array.from({ length: COUNT }, (_, i) => ({
    angle: (i / COUNT) * Math.PI * 2 + (hash01(i, seed) - 0.5) * 0.5,
    dist: 0.55 + hash01(i, seed + 1) * 0.6,
    spin: (hash01(i, seed + 2) - 0.5) * 900,
    w: 6 + hash01(i, seed + 3) * 6,
    h: 9 + hash01(i, seed + 4) * 8,
    color: PIECE_COLORS[i % PIECE_COLORS.length],
    delay: hash01(i, seed + 5) * 0.12,
    round: i % 5 === 0,
  }));
}

function Piece({ p, s, radius }: { p: PieceSpec; s: SharedValue<number>; radius: number }) {
  const st = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (s.value - p.delay) / (1 - p.delay)));
    const out = 1 - Math.pow(1 - t, 3);
    const x = Math.cos(p.angle) * radius * p.dist * out;
    const y = Math.sin(p.angle) * radius * p.dist * out + radius * 0.9 * t * t;
    return {
      opacity: t <= 0 ? 0 : 1 - t * t,
      transform: [{ translateX: x }, { translateY: y }, { rotate: `${p.spin * t}deg` }, { scale: 1 - 0.3 * t }],
    };
  });
  return <Animated.View style={[styles.piece, { width: p.w, height: p.round ? p.w : p.h, borderRadius: p.round ? p.w / 2 : 2, backgroundColor: p.color, marginLeft: -p.w / 2, marginTop: -p.h / 2 }, st]} />;
}

/** Fires a burst from the centre each time `burst` changes to a positive number. Renders nothing for 0 or when the OS asks for reduced motion. */
export function Confetti({ burst, size }: { burst: number; size: number }) {
  const s = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (burst <= 0 || reduce) return;
    s.set(0);
    s.set(withTiming(1, { duration: 1600, easing: Easing.linear, reduceMotion: ReduceMotion.Never }));
  }, [burst, s, reduce]);
  if (burst <= 0 || reduce) return null;
  const list = specs(burst);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wrap]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={styles.origin}>
        {list.map((p, i) => <Piece key={`${burst}-${i}`} p={p} s={s} radius={size / 2} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  origin: { width: 0, height: 0 },
  piece: { position: 'absolute', left: 0, top: 0 },
});
