// The arm of the glasses on the side turned to the camera, as slices of its picture (arm.ts). It ends at the ear, or
// earlier where cloth or hair covers it (cover.ts). Drawn under the front.
import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import type { FrameSource } from './frames';
import { ArmShape, armSlices } from './arm';

const pc = (v: number) => `${v * 100}%` as const;
export const NearArm = memo(function NearArm({ source, rgb, cut, shape, attach }: { source: FrameSource | null; rgb?: [number, number, number]; cut: number; shape: ArmShape; attach: number }) {
  return (
    <>
      {armSlices(cut, shape).map((p, i) => {
        const w = p.t1 - p.t0;
        return (
          <View key={i} style={{ position: 'absolute', left: pc(p.s0), width: pc(p.s1 - p.s0), top: 0, bottom: 0, overflow: 'hidden', opacity: p.o,
            // a scale, not a height: heights are rounded to whole pixels and the edge of the arm would show steps
            transformOrigin: `50% ${attach * 100}%`, transform: [{ scaleY: p.h }] }}>
            {source ? (
              <Image source={source} contentFit="fill" style={{ position: 'absolute', top: 0, bottom: 0, left: pc(-p.t0 / w), width: pc(1 / w) }} />
            ) : rgb ? <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgb(${rgb.join(',')})` }]} /> : null}
          </View>
        );
      })}
    </>
  );
});
