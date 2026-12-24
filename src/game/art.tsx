// Barakat Merge – the ten pieces of the display case, drawn in react-native-svg.
// Every piece is inscribed in a circle of radius 50 (the physics body); `size` is the diameter in px.
// The viewBox keeps half a unit of air so the rim is never cut by sub-pixel rounding.
// Palette: brand red, white, beige, black, gold. Orange lives only in the gamer lenses.
import React, { memo, useId } from 'react';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme';

/** Game palette. `ink` is the black of the case; everything else comes from the theme. */
export const pal = {
  ink: '#121212',
  velvet: '#1B1A19',
  velvetHi: '#262422',
  red: colors.red,
  white: '#FFFFFF',
  beige: colors.beige,
  gold: colors.gold,
  goldDeep: '#A88F56',
  goldHi: '#F3E6C2',
  lens: colors.amber,
  lensDeep: '#FF7A1A',
} as const;

export const PIECE_COUNT = 10;
export const PIECE_NAMES: readonly { ar: string; en: string }[] = [
  { ar: 'برغي', en: 'Screw' },
  { ar: 'وسادة الأنف', en: 'Nose pad' },
  { ar: 'عدسة لاصقة', en: 'Contact lens' },
  { ar: 'فوطة التنظيف', en: 'Cleaning cloth' },
  { ar: 'علبة النظارة', en: 'Case' },
  { ar: 'إطار دائري', en: 'Round frame' },
  { ar: 'كات آي', en: 'Cat-eye' },
  { ar: 'أفييتور شمسية', en: 'Aviator' },
  { ar: 'نظارة القيمرز', en: 'Gamer glasses' },
  { ar: 'إطار البركات الذهبي', en: 'Golden Barakat frame' },
];

type P = { id: string };

/** Mirrors its children around the vertical axis: the right lens is the left one flipped. */
const Both = ({ children }: { children: React.ReactNode }) => (<><G>{children}</G><G transform="scale(-1,1)">{children}</G></>);

const Screw = ({ id }: P) => (
  <>
    <Defs>
      <RadialGradient id={id} cx="38%" cy="32%" r="80%">
        <Stop offset="0" stopColor={pal.white} /><Stop offset="0.55" stopColor={pal.beige} /><Stop offset="1" stopColor="#8F8C80" />
      </RadialGradient>
    </Defs>
    <Circle r={50} fill={pal.ink} />
    <Circle r={45} fill={`url(#${id})`} />
    <G transform="rotate(-24)">
      <Rect x={-31} y={-7.5} width={62} height={15} rx={5} fill={pal.ink} />
      <Rect x={-7.5} y={-31} width={15} height={62} rx={5} fill={pal.ink} />
    </G>
  </>
);

const NosePad = (_: P) => (
  <>
    <Circle r={50} fill={pal.beige} />
    <Circle r={43} fill={pal.ink} />
    <G transform="rotate(24)">
      <Path d="M0,-32 C17,-32 23,-12 19,9 C16,25 7,33 0,33 C-7,33 -16,25 -19,9 C-23,-12 -17,-32 0,-32Z" fill={pal.white} />
      <Path d="M-9,-20 C-13,-10 -13,4 -9,14" stroke={pal.beige} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Circle cy={-6} r={7.5} fill={pal.gold} stroke={pal.ink} strokeWidth={3} />
    </G>
  </>
);

const Contact = ({ id }: P) => (
  <>
    <Defs>
      <RadialGradient id={id} cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor={pal.white} stopOpacity={0.1} /><Stop offset="0.7" stopColor={pal.white} stopOpacity={0.22} /><Stop offset="1" stopColor={pal.white} stopOpacity={0.6} />
      </RadialGradient>
    </Defs>
    <Circle r={50} fill={pal.ink} />
    <Circle r={47} fill={`url(#${id})`} stroke={pal.white} strokeWidth={5} />
    <Circle r={27} fill="none" stroke={pal.white} strokeOpacity={0.45} strokeWidth={3} />
    <Path d="M-33,-10 A35,35 0 0 1 -8,-34" stroke={pal.white} strokeWidth={8} strokeLinecap="round" fill="none" />
    <Circle cx={24} cy={25} r={5} fill={pal.white} />
  </>
);

// Pinked (zigzag) edge square: the classic microfibre cloth.
const CLOTH = (() => {
  const s = 29, n = 6, step = (2 * s) / n, d = 4.2;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) pts.push(`${-s + i * step},${-s}`, `${-s + (i + 0.5) * step},${-s - d}`);
  for (let i = 0; i < n; i++) pts.push(`${s},${-s + i * step}`, `${s + d},${-s + (i + 0.5) * step}`);
  for (let i = 0; i < n; i++) pts.push(`${s - i * step},${s}`, `${s - (i + 0.5) * step},${s + d}`);
  for (let i = 0; i < n; i++) pts.push(`${-s},${s - i * step}`, `${-s - d},${s - (i + 0.5) * step}`);
  return `M${pts.join(' L')}Z`;
})();
const Cloth = (_: P) => (
  <>
    <Circle r={50} fill={pal.beige} />
    <G transform="rotate(-10)">
      <Path d={CLOTH} fill={pal.red} />
      <Rect x={-22} y={-22} width={44} height={44} fill="none" stroke={pal.white} strokeWidth={2.6} strokeDasharray="5 4.5" />
      <Path d="M29,5 L29,29 L5,29Z" fill={pal.beige} />
      <Path d="M29,5 L5,29 L5,5Z" fill={pal.white} />
    </G>
  </>
);

const Case = ({ id }: P) => (
  <>
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#3A3836" /><Stop offset="0.5" stopColor={pal.ink} /><Stop offset="1" stopColor={pal.ink} />
      </LinearGradient>
    </Defs>
    <Circle r={50} fill={pal.white} />
    <Circle r={45} fill="none" stroke={pal.beige} strokeWidth={3} />
    <G transform="rotate(-14)">
      <Rect x={-37} y={-21} width={74} height={42} rx={21} fill={`url(#${id})`} />
      <Path d="M-36,-1 L36,-1" stroke={pal.white} strokeOpacity={0.55} strokeWidth={2.5} />
      <Rect x={-7} y={-6.5} width={14} height={11} rx={3} fill={pal.gold} />
      <Path d="M-24,-13 C-14,-17 6,-17 20,-14" stroke={pal.white} strokeOpacity={0.4} strokeWidth={3} strokeLinecap="round" fill="none" />
    </G>
  </>
);

const RoundFrame = (_: P) => (
  <>
    <Circle r={50} fill={pal.white} />
    <Circle r={43} fill={pal.ink} />
    <Both>
      <Circle cx={-19.5} cy={3} r={14.5} fill={pal.white} fillOpacity={0.14} stroke={pal.white} strokeWidth={5.5} />
      <Path d="M-34,-3 L-40,-7" stroke={pal.white} strokeWidth={5} strokeLinecap="round" />
      <Path d="M-30,-2 A12,12 0 0 1 -21,-8" stroke={pal.white} strokeOpacity={0.7} strokeWidth={2.4} strokeLinecap="round" fill="none" />
    </Both>
    <Path d="M-6,-2 Q0,-9 6,-2" stroke={pal.white} strokeWidth={5} strokeLinecap="round" fill="none" />
  </>
);

const CatEye = (_: P) => (
  <>
    <Circle r={50} fill={pal.white} />
    <Circle r={45.5} fill="none" stroke={pal.red} strokeWidth={3} />
    <Both>
      <Path d="M-5,-3 C-12,-12 -28,-15 -43,-21 C-41,-6 -39,10 -25,13 C-13,15 -5,8 -5,-3Z" fill={pal.ink} stroke={pal.red} strokeWidth={6.5} strokeLinejoin="round" />
      <Path d="M-30,-7 L-22,6" stroke={pal.white} strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />
    </Both>
    <Path d="M-5,-4 Q0,-9 5,-4" stroke={pal.red} strokeWidth={6} strokeLinecap="round" fill="none" />
  </>
);

const Aviator = ({ id }: P) => (
  <>
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={pal.ink} /><Stop offset="1" stopColor="#6E6A60" />
      </LinearGradient>
    </Defs>
    <Circle r={50} fill={pal.red} />
    <Circle r={45.5} fill="none" stroke={pal.gold} strokeWidth={2.5} />
    <Both>
      <Path d="M-4,-9 L-34,-11 C-42,-11 -43,2 -39,11 C-34,22 -17,24 -9,15 C-4,9 -4,0 -4,-9Z" fill={`url(#${id})`} stroke={pal.gold} strokeWidth={4.5} strokeLinejoin="round" />
      <Path d="M-33,-4 L-27,8" stroke={pal.white} strokeOpacity={0.6} strokeWidth={3} strokeLinecap="round" />
    </Both>
    <Path d="M-30,-13 Q0,-22 30,-13" stroke={pal.gold} strokeWidth={3.6} strokeLinecap="round" fill="none" />
    <Path d="M-4,-3 Q0,-7 4,-3" stroke={pal.gold} strokeWidth={3.6} strokeLinecap="round" fill="none" />
  </>
);

const Gamer = ({ id }: P) => (
  <>
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={pal.lens} /><Stop offset="1" stopColor={pal.lensDeep} />
      </LinearGradient>
    </Defs>
    <Circle r={50} fill={pal.white} />
    <Circle r={44.5} fill={pal.ink} />
    <Both>
      <Path d="M-5,-10 L-39,-13 L-42,3 L-33,14 L-11,14 L-5,5Z" fill={`url(#${id})`} stroke={pal.white} strokeWidth={5.5} strokeLinejoin="round" />
      <Path d="M-32,-6 L-24,7 M-25,-7 L-20,1" stroke={pal.white} strokeOpacity={0.75} strokeWidth={2.6} strokeLinecap="round" />
    </Both>
    <Line x1={-5} y1={-5} x2={5} y2={-5} stroke={pal.white} strokeWidth={7} />
    <Path d="M-14,26 L-5,26 M1,26 L14,26" stroke={pal.white} strokeOpacity={0.5} strokeWidth={3} strokeLinecap="round" />
  </>
);

const SPARK = 'M0,-9 C1,-3 3,-1 9,0 C3,1 1,3 0,9 C-1,3 -3,1 -9,0 C-3,-1 -1,-3 0,-9Z';
const Golden = ({ id }: P) => (
  <>
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={pal.goldHi} /><Stop offset="0.45" stopColor={pal.gold} /><Stop offset="0.75" stopColor={pal.goldDeep} /><Stop offset="1" stopColor={pal.goldHi} />
      </LinearGradient>
    </Defs>
    <Circle r={50} fill={`url(#${id})`} />
    <Circle r={41} fill={pal.ink} />
    <Circle r={37.5} fill="none" stroke={pal.gold} strokeOpacity={0.55} strokeWidth={1.2} />
    <Both>
      <Path d="M-5,-8 C-5,-12 -9,-13 -20,-13 C-31,-13 -35,-11 -35,-3 C-35,8 -29,14 -20,14 C-10,14 -5,7 -5,-8Z" fill={pal.gold} fillOpacity={0.16} stroke={`url(#${id})`} strokeWidth={5.5} strokeLinejoin="round" />
      <Path d="M-29,-5 L-24,5" stroke={pal.goldHi} strokeOpacity={0.8} strokeWidth={2.4} strokeLinecap="round" />
    </Both>
    <Path d="M-5,-6 Q0,-10 5,-6" stroke={pal.gold} strokeWidth={5} strokeLinecap="round" fill="none" />
    <Path d={SPARK} fill={pal.goldHi} transform="translate(22,-25) scale(0.8)" />
    <Path d={SPARK} fill={pal.gold} transform="translate(-21,25) scale(0.5)" />
  </>
);

const ART = [Screw, NosePad, Contact, Cloth, Case, RoundFrame, CatEye, Aviator, Gamer, Golden] as const;

/** One piece of the chain. `level` 0 (screw) .. 9 (golden frame); `size` = diameter in px. */
export const Piece = memo(function Piece({ level, size }: { level: number; size: number }) {
  const id = `bm${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const Art = ART[Math.max(0, Math.min(ART.length - 1, level))];
  return (
    <Svg width={size} height={size} viewBox="-50.5 -50.5 101 101" accessible={false}>
      <Art id={id} />
    </Svg>
  );
});

/** Four-point glint used by the effects and the golden moment. */
export const Glint = memo(function Glint({ size, color = pal.goldHi }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="-10 -10 20 20" accessible={false}><Path d={SPARK} fill={color} /></Svg>
  );
});
