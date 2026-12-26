// The arm of the glasses on the side turned to the camera. It ends at the ear, or earlier where cloth or hair covers it
// (cover.ts). React Native has no image mask, so the soft end is a few strips of the same picture, each fainter.
import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import type { FrameSource } from './frames';

const STRIPS = 5;
/** Where the fade starts for an arm that ends at `cut` (parts of the arm's length). */
export const fadeFrom = (cut: number) => (cut < 1 ? Math.max(0, cut - 0.1) : 0.72);

export const NearArm = memo(function NearArm({ source, rgb, cut }: { source: FrameSource | null; rgb?: [number, number, number]; cut: number }) {
  if (cut < 0.16) return null;
  const from = fadeFrom(cut), step = (cut - from) / STRIPS;
  const parts = [{ a: 0, b: from, o: 1 }, ...Array.from({ length: STRIPS }, (_, i) => ({ a: from + i * step, b: from + (i + 1) * step, o: 1 - (i + 0.5) / STRIPS }))].filter((p) => p.b - p.a > 0.001);
  return (
    <>
      {parts.map((p) => {
        const w = p.b - p.a;
        return (
          <View key={p.a.toFixed(3)} style={{ position: 'absolute', top: 0, bottom: 0, left: `${p.a * 100}%`, width: `${w * 100}%`, overflow: 'hidden', opacity: p.o }}>
            {source ? (
              <Image source={source} contentFit="fill" style={{ position: 'absolute', top: 0, bottom: 0, left: `${(-p.a / w) * 100}%`, width: `${100 / w}%` }} />
            ) : rgb ? <View style={[StyleSheet.absoluteFill, { top: '12%', bottom: '12%', backgroundColor: `rgb(${rgb.join(',')})` }]} /> : null}
          </View>
        );
      })}
    </>
  );
});
