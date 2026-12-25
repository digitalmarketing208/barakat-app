// Barakat Merge – the ten pieces are real frames of the Barakat home brands, cut out of their store photos
// (assets/game/frames, sizes and products in ./frames). Nothing is redrawn: <Piece> shows the photo as it is.
// The game is a lit white display case: white, black text, the brand red. Gold belongs to Selfie alone.
import React, { memo } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from '../theme';
import { FRAMES } from './frames';

export const pal = {
  ink: '#141414',
  soft: '#595959',
  page: '#F6F6F5',
  white: '#FFFFFF',
  line: '#E2E2E0',
  mist: '#EFEFED',
  red: colors.red,
  gold: colors.gold,
  goldDeep: '#7A6126',
  goldHi: '#F3E6C2',
} as const;

export const PIECE_COUNT = FRAMES.length;
/** The hero piece: the top of the ladder. */
export const SELFIE = FRAMES.length - 1;
/** Brand of each level: Latin (shown on tags in both languages) and Arabic (running Arabic text, screen readers). */
export const PIECE_NAMES: readonly { ar: string; en: string }[] = FRAMES.map((f) => ({ ar: f.ar, en: f.brand }));

const SOURCES = [
  require('../../assets/game/frames/0.webp'), require('../../assets/game/frames/1.webp'), require('../../assets/game/frames/2.webp'),
  require('../../assets/game/frames/3.webp'), require('../../assets/game/frames/4.webp'), require('../../assets/game/frames/5.webp'),
  require('../../assets/game/frames/6.webp'), require('../../assets/game/frames/7.webp'), require('../../assets/game/frames/8.webp'),
  require('../../assets/game/frames/9.webp'),
] as const;

const clampLevel = (level: number) => Math.max(0, Math.min(FRAMES.length - 1, level));
/** Height of a piece drawn `width` px wide. */
export const pieceHeight = (level: number, width: number) => { const f = FRAMES[clampLevel(level)]; return (width * f.h) / f.w; };
/** Width that keeps every level at its true relative size: `unit` px per world unit. */
export const pieceWidth = (level: number, unit: number) => FRAMES[clampLevel(level)].w * unit;

/**
 * One frame, as photographed. `width` in px; the height follows the product's own proportions.
 * `shadow` adds the soft contact shadow of a frame lying in a lit white case.
 */
export const Piece = memo(function Piece({ level, width, shadow = false }: { level: number; width: number; shadow?: boolean }) {
  const l = clampLevel(level);
  const height = pieceHeight(l, width);
  return (
    <View style={{ width, height }} accessible={false}>
      {shadow && (
        <Image source={SOURCES[l]} tintColor={pal.ink} blurRadius={3} contentFit="fill" transition={0} cachePolicy="memory"
          style={{ position: 'absolute', left: 0, top: Math.max(1.5, height * 0.07), width, height, opacity: 0.2 }} />
      )}
      <Image source={SOURCES[l]} contentFit="fill" transition={0} cachePolicy="memory" style={{ width, height }} />
    </View>
  );
});

/** Decodes the ten photos once, off screen, so the first drop and the first merge never flash. */
export const PreloadPieces = memo(function PreloadPieces() {
  return (
    <View style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', pointerEvents: 'none' }} accessible={false} importantForAccessibility="no-hide-descendants">
      {SOURCES.map((src, i) => <Image key={i} source={src} priority="high" transition={0} cachePolicy="memory" style={{ width: 1, height: 1 }} />)}
    </View>
  );
});

// Pinked (zigzag) edge square: the microfibre cloth of the cloth booster.
const CLOTH = (() => {
  const s = 29, n = 6, step = (2 * s) / n, d = 4.2;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) pts.push(`${-s + i * step},${-s}`, `${-s + (i + 0.5) * step},${-s - d}`);
  for (let i = 0; i < n; i++) pts.push(`${s},${-s + i * step}`, `${s + d},${-s + (i + 0.5) * step}`);
  for (let i = 0; i < n; i++) pts.push(`${s - i * step},${s}`, `${s - (i + 0.5) * step},${s + d}`);
  for (let i = 0; i < n; i++) pts.push(`${-s},${s - i * step}`, `${-s - d},${s - (i + 0.5) * step}`);
  return `M${pts.join(' L')}Z`;
})();
export const ClothIcon = memo(function ClothIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="-40 -40 80 80" accessible={false}>
      <Path d={CLOTH} fill={pal.red} transform="rotate(-10)" />
      <Rect x={-22} y={-22} width={44} height={44} fill="none" stroke={pal.white} strokeWidth={3} strokeDasharray="5 4.5" transform="rotate(-10)" />
    </Svg>
  );
});

const SPARK = 'M0,-9 C1,-3 3,-1 9,0 C3,1 1,3 0,9 C-1,3 -3,1 -9,0 C-3,-1 -1,-3 0,-9Z';
/** Four-point gold glint: the Selfie moment only. */
export const Glint = memo(function Glint({ size, color = pal.gold }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="-10 -10 20 20" accessible={false}><Path d={SPARK} fill={color} /></Svg>
  );
});
