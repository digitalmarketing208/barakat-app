// Barakat Merge – the pieces are real frames of the Barakat home brands, cut out of their store photos
// (assets/game/frames; sizes in ./frames, the ten products of a round in ./lineup). Nothing is redrawn: <Piece> shows the photo as it is.
// The game is a lit white display case: white, black text, the brand red. Gold belongs to Selfie alone.
import React, { createContext, memo, useContext } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from '../theme';
import { FRAMES, RATIO } from './frames';
import { pickLineup, type Pick } from './lineup';
import { POOL_IMAGES } from './poolImages';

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
/** The hero piece: the top of the ladder, always a Selfie. */
export const SELFIE = FRAMES.length - 1;

/** The ten products on show. Outside a round (promo cards) it is the mix of the day. */
export const LineupContext = createContext<readonly Pick[] | null>(null);
let ofDay: { day: number; picks: Pick[] } | null = null;
export function lineupOfDay(): readonly Pick[] {
  const day = Math.floor((Date.now() + 3 * 3600_000) / 86400_000);
  if (ofDay?.day !== day) ofDay = { day, picks: pickLineup(day) };
  return ofDay.picks;
}
export const useLineup = (): readonly Pick[] => useContext(LineupContext) ?? lineupOfDay();

const clampLevel = (level: number) => Math.max(0, Math.min(FRAMES.length - 1, level));
/** Height of a piece drawn `width` px wide (the body the game uses; the photo may be a touch flatter or taller). */
export const pieceHeight = (level: number, width: number) => { const f = FRAMES[clampLevel(level)]; return (width * f.h) / f.w; };
/** Width that keeps every level at its true relative size: `unit` px per world unit. */
export const pieceWidth = (level: number, unit: number) => FRAMES[clampLevel(level)].w * unit;
/** The photo inside its body: never stretched, centred, about the same area as the body. */
const fit = (ratio: number, width: number, height: number) => {
  const w = width * Math.max(0.92, Math.min(1.05, Math.sqrt(ratio / RATIO))), h = w / ratio;
  return { left: (width - w) / 2, top: (height - h) / 2, width: w, height: h };
};

/**
 * One frame, as photographed. `width` in px; the photo keeps the product's own proportions.
 * `shadow` adds the soft contact shadow of a frame lying in a lit white case (stronger for rimless frames).
 */
export const Piece = memo(function Piece({ level, width, shadow = false }: { level: number; width: number; shadow?: boolean }) {
  const l = clampLevel(level), pick = useLineup()[l], src = POOL_IMAGES[pick.i];
  const height = pieceHeight(l, width), box = fit(pick.ratio, width, height);
  return (
    <View style={{ width, height }} accessible={false}>
      {/* rimless frames stand on a small tray, or nobody could see where they end */}
      {pick.faint && <View style={{ position: 'absolute', width, height, borderRadius: height / 2, backgroundColor: '#F3F3F1', borderWidth: 1, borderColor: '#D4D4D0' }} />}
      {(shadow || pick.faint) && (
        <Image source={src} tintColor={pal.ink} blurRadius={pick.faint ? 0 : 3} contentFit="fill" transition={0} cachePolicy="memory"
          style={{ position: 'absolute', ...box, top: box.top + (pick.faint ? 0 : Math.max(1.5, height * 0.07)), opacity: pick.faint ? 0.75 : 0.2 }} />
      )}
      <Image source={src} contentFit="fill" transition={0} cachePolicy="memory" style={{ position: 'absolute', ...box }} />
    </View>
  );
});

/** Decodes the ten photos of the round once, off screen, so the first drop and the first merge never flash. */
export const PreloadPieces = memo(function PreloadPieces() {
  const picks = useLineup();
  return (
    <View style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', pointerEvents: 'none' }} accessible={false} importantForAccessibility="no-hide-descendants">
      {picks.map((p) => <Image key={p.i} source={POOL_IMAGES[p.i]} priority="high" transition={0} cachePolicy="memory" style={{ width: 1, height: 1 }} />)}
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
