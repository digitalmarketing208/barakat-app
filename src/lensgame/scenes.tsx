// «وش عدسته؟» / Lens Rush – what the customer sees. Every SceneBg is a layered SVG drawn in a 360x480 box and
// every SceneFx is the vision problem laid over it. There is no native blur module in this app, so blur is a
// stack of offset copies of the same drawing with falling opacity (a small box blur), clipped to the zone that
// is out of focus. ClearScene is the same view through the right lens.
import React, { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, SharedValue, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { SceneBg, SceneFx } from './types';

export const SCENE_BOX = { w: 360, h: 480 } as const;
type Box = [number, number, number, number];
interface Meta {
  /** bright points that flare at night or in the sun: x, y, strength */
  lights: [number, number, number][];
  /** a glowing display, if the scene has one */
  screen: Box | null;
  far: Box; mid: Box; near: Box;
}
const ALL: Box = [0, 0, 360, 480];

const META: Record<SceneBg, Meta> = {
  night_road: { lights: [[106, 285, 1.25], [141, 285, 1.25], [161, 245, 0.55], [175, 245, 0.55], [84, 143, 0.9], [280, 153, 0.9]], screen: null, far: [0, 100, 360, 150], mid: [60, 225, 240, 110], near: [0, 396, 360, 84] },
  day_road: { lights: [[292, 66, 1.9]], screen: null, far: [78, 96, 204, 84], mid: [110, 232, 150, 80], near: [0, 396, 360, 84] },
  laptop: { lights: [[180, 196, 1.5]], screen: [72, 118, 216, 150], far: [0, 0, 360, 108], mid: [72, 118, 216, 150], near: [0, 284, 360, 196] },
  phone: { lights: [[180, 270, 1.4]], screen: [121, 150, 118, 236], far: [0, 0, 360, 140], mid: [0, 0, 360, 140], near: [121, 150, 118, 236] },
  gaming: { lights: [[180, 172, 1.7]], screen: [42, 92, 276, 164], far: [0, 0, 360, 84], mid: [42, 92, 276, 164], near: [0, 300, 360, 180] },
  beach: { lights: [[262, 74, 2], [128, 212, 0.5], [214, 226, 0.45], [70, 236, 0.4]], screen: null, far: [0, 96, 360, 150], mid: [0, 246, 360, 100], near: [84, 356, 192, 124] },
  street_sun: { lights: [[186, 70, 2.2], [150, 318, 0.5]], screen: null, far: [0, 96, 360, 170], mid: [0, 266, 360, 110], near: [0, 376, 360, 104] },
  majlis_menu: { lights: [[60, 60, 0.9], [300, 60, 0.9]], screen: null, far: [0, 0, 360, 236], mid: [0, 0, 360, 236], near: [74, 236, 212, 244] },
  office_desk: { lights: [[180, 168, 1.2]], screen: [88, 108, 184, 122], far: [0, 14, 360, 82], mid: [88, 108, 184, 122], near: [40, 330, 186, 150] },
  meeting_room: { lights: [[180, 108, 1.3]], screen: [98, 58, 164, 104], far: [98, 58, 164, 104], mid: [0, 176, 360, 140], near: [70, 340, 220, 140] },
  mirror_face: { lights: [[180, 40, 1]], screen: null, far: [70, 66, 220, 300], mid: [70, 66, 220, 300], near: [0, 392, 360, 88] },
  kids_class: { lights: [[180, 30, 1]], screen: null, far: [56, 56, 248, 128], mid: [0, 200, 360, 130], near: [70, 348, 220, 132] },
  sport_field: { lights: [[44, 58, 1.3], [316, 58, 1.3]], screen: null, far: [0, 96, 360, 120], mid: [0, 216, 360, 130], near: [0, 346, 360, 134] },
  market_walk: { lights: [[180, 96, 1], [110, 120, 0.6], [250, 120, 0.6]], screen: null, far: [120, 180, 120, 130], mid: [0, 110, 360, 200], near: [0, 98, 122, 100] },
  photo_selfie: { lights: [[180, 60, 1]], screen: [30, 44, 300, 330], far: [30, 44, 300, 330], mid: [30, 44, 300, 330], near: [30, 44, 300, 330] },
  cockpit: { lights: [[258, 170, 1.6]], screen: [40, 286, 280, 110], far: [34, 150, 292, 96], mid: [0, 262, 360, 150], near: [60, 70, 240, 66] },
  kitchen: { lights: [[292, 58, 1.7], [138, 262, 0.5]], screen: null, far: [0, 10, 232, 110], mid: [60, 196, 240, 130], near: [70, 332, 220, 148] },
  supermarket: { lights: [[180, 15, 1.2], [180, 40, 0.8], [180, 57, 0.5]], screen: null, far: [112, 66, 136, 160], mid: [0, 66, 360, 250], near: [96, 296, 168, 184] },
  tv_majlis: { lights: [[180, 126, 1.6], [26, 86, 0.8], [334, 86, 0.8]], screen: [84, 70, 192, 112], far: [76, 62, 208, 128], mid: [0, 196, 360, 150], near: [128, 348, 104, 132] },
  airport: { lights: [[258, 176, 1.7], [180, 85, 0.7]], screen: [56, 38, 248, 96], far: [50, 32, 260, 106], mid: [0, 200, 360, 142], near: [40, 344, 280, 136] },
  gym: { lights: [[90, 22, 1.1], [270, 22, 1.1], [180, 22, 0.9]], screen: [84, 356, 192, 88], far: [0, 44, 360, 136], mid: [0, 184, 360, 150], near: [64, 346, 232, 134] },
  desert_camp: { lights: [[180, 292, 1.5], [148, 198, 0.8], [264, 222, 0.75], [312, 222, 0.75]], screen: [194, 358, 92, 122], far: [0, 136, 360, 122], mid: [40, 258, 280, 110], near: [60, 350, 250, 130] },
  workshop: { lights: [[318, 104, 1.8], [130, 31, 0.8]], screen: null, far: [10, 36, 240, 130], mid: [40, 156, 220, 190], near: [72, 336, 216, 144] },
  teacher_board: { lights: [[310, 64, 1.4]], screen: null, far: [0, 28, 360, 196], mid: [30, 226, 300, 122], near: [0, 356, 290, 124] },
  night_rain: { lights: [[106, 285, 1.3], [141, 285, 1.3], [290, 126, 0.85], [84, 143, 0.9], [213, 270, 0.5], [243, 270, 0.5], [37, 196, 0.6], [328, 195, 0.55]], screen: null, far: [0, 60, 360, 180], mid: [60, 240, 240, 100], near: [0, 396, 360, 84] },
  coffee_shop: { lights: [[26, 122, 1], [334, 122, 1]], screen: [206, 346, 94, 134], far: [42, 30, 276, 112], mid: [0, 160, 360, 150], near: [20, 330, 320, 150] },
  stadium: { lights: [[90, 40, 2]], screen: [116, 26, 128, 56], far: [0, 22, 360, 162], mid: [0, 184, 360, 188], near: [0, 372, 360, 108] },
  book_reading: { lights: [[62, 170, 1.5]], screen: null, far: [170, 6, 190, 158], mid: [240, 200, 120, 70], near: [24, 284, 312, 196] },
};

export type SceneVariant = 'plain' | 'thick' | 'glare';

// ---------- shared drawing pieces ----------
const Palm = ({ x, y, s = 1, dark = '#2F6B3A', trunk = '#8A6A45' }: { x: number; y: number; s?: number; dark?: string; trunk?: string }) => (
  <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Path d="M-3 0 Q-7 -40 -1 -78 L5 -78 Q1 -40 4 0Z" fill={trunk} />
    {[[-46, -74], [-34, -104], [-6, -116], [26, -106], [44, -78], [-40, -56], [40, -58]].map(([dx, dy], i) => (
      <Path key={i} d={`M2 -78 Q${dx * 0.5} ${dy - 14} ${dx} ${dy} Q${dx * 0.45} ${dy + 4} 2 -72Z`} fill={i % 2 ? dark : '#3E8748'} />
    ))}
  </G>
);

const Person = ({ x, y, s = 1, body = '#FFFFFF', head = '#C99A72', top = '#DD1721' }: { x: number; y: number; s?: number; body?: string; head?: string; top?: string }) => (
  <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Path d="M-11 0 L-9 -44 Q0 -52 9 -44 L11 0Z" fill={body} />
    <Circle cx={0} cy={-56} r={8} fill={head} />
    <Path d="M-9 -58 Q0 -72 9 -58 L10 -46 Q0 -52 -10 -46Z" fill={top} />
  </G>
);

/** A face with glasses, for the mirror and the selfie. 'thick' = heavy lens edges and shrunken eyes, 'glare' = reflections hide the eyes. */
function Face({ cx, cy, s = 1, variant }: { cx: number; cy: number; s?: number; variant: SceneVariant }) {
  const thick = variant === 'thick', glare = variant === 'glare';
  const eye = (ex: number) => (thick ? (
    <G key={ex}>
      <Path d={ex < 0 ? `M${ex - 24} -14 L${ex - 40} -20 V22 L${ex - 24} 16Z` : `M${ex + 24} -14 L${ex + 40} -20 V22 L${ex + 24} 16Z`} fill="#A9D3EA" stroke="#6FA3C0" strokeWidth={2} />
      <Rect x={ex - 24} y={-16} width={48} height={34} rx={12} fill="#CFE8F5" />
      <Rect x={ex - 13} y={-8} width={26} height={18} rx={7} fill="#E7B48D" />
      <Ellipse cx={ex} cy={1} rx={4.6} ry={2.8} fill="#FFFFFF" />
      <Circle cx={ex} cy={1} r={1.9} fill="#2A1A14" />
      <Rect x={ex - 20} y={-12.500} width={40} height={27} rx={10} fill="none" stroke="#FFFFFF" strokeWidth={3.5} opacity={0.9} />
      <Rect x={ex - 15.500} y={-9.500} width={31} height={21} rx={8} fill="none" stroke="#7FB2CE" strokeWidth={2.5} />
      <Rect x={ex - 24} y={-16} width={48} height={34} rx={12} fill="none" stroke="#1E1415" strokeWidth={3.5} />
    </G>
  ) : (
    <G key={ex}>
      {!glare && <Ellipse cx={ex} cy={1} rx={10} ry={6.5} fill="#FFFFFF" />}
      {!glare && <Circle cx={ex} cy={1} r={4.6} fill="#3A241A" />}
      {!glare && <Circle cx={ex + 1.6} cy={-0.6} r={1.4} fill="#FFFFFF" />}
      {glare && <Rect x={ex - 24} y={-16} width={48} height={34} rx={12} fill="#F6FFF9" />}
      {glare && <Polygon points={`${ex - 20},14 ${ex - 6},-15 ${ex + 8},-15 ${ex - 6},14`} fill="#9BE8C4" opacity={0.9} />}
      {glare && <Polygon points={`${ex + 2},14 ${ex + 13},-9 ${ex + 21},-9 ${ex + 10},14`} fill="#C9B8FF" opacity={0.8} />}
      {glare && <Circle cx={ex + 12} cy={-6} r={5} fill="#FFFFFF" />}
      <Rect x={ex - 24} y={-16} width={48} height={34} rx={12} fill={glare ? 'none' : '#FFFFFF'} fillOpacity={0.12} stroke="#1E1415" strokeWidth={3.5} />
    </G>
  ));
  return (
    <G transform={`translate(${cx} ${cy}) scale(${s})`}>
      <Path d="M-92 150 Q-88 92 -30 78 L30 78 Q88 92 92 150Z" fill="#FFFFFF" />
      <Path d="M-30 78 L0 104 L30 78" fill="none" stroke="#D9D4C8" strokeWidth={3} />
      <Rect x={-17} y={48} width={34} height={38} rx={10} fill="#D9A47C" />
      <Ellipse cx={-58} cy={4} rx={8} ry={13} fill="#D9A47C" />
      <Ellipse cx={58} cy={4} rx={8} ry={13} fill="#D9A47C" />
      <Path d="M-54 -8 Q-56 -70 0 -70 Q56 -70 54 -8 Q54 44 26 62 Q0 74 -26 62 Q-54 44 -54 -8Z" fill="#E7B48D" />
      <Path d="M-56 -14 Q-64 -84 0 -84 Q64 -84 56 -14 Q50 -52 20 -56 Q-24 -52 -40 -40 Q-52 -32 -56 -14Z" fill="#2B1B16" />
      <Path d="M-40 34 Q-28 66 0 68 Q28 66 40 34 Q24 52 0 50 Q-24 52 -40 34Z" fill="#2B1B16" opacity={0.9} />
      <Path d="M-38 -24 Q-26 -30 -14 -25" stroke="#2B1B16" strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M14 -25 Q26 -30 38 -24" stroke="#2B1B16" strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M-3 4 Q-7 22 0 24 Q5 24 4 20" stroke="#C98F66" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Path d="M-13 38 Q0 47 13 38" stroke="#8A3B32" strokeWidth={3.5} strokeLinecap="round" fill="none" />
      <Path d="M-7 -2 Q0 -6 7 -2" stroke="#1E1415" strokeWidth={3.5} fill="none" />
      <Line x1={-50} y1={-4} x2={-60} y2={-8} stroke="#1E1415" strokeWidth={3.5} />
      <Line x1={50} y1={-4} x2={60} y2={-8} stroke="#1E1415" strokeWidth={3.5} />
      {eye(-28)}
      {eye(28)}
    </G>
  );
}

/** The road, seen from the driver's seat. */
function Road({ night }: { night: boolean }) {
  const asphalt = night ? '#1B1E27' : '#5B6068';
  const edge = night ? '#C9CED8' : '#FFFFFF';
  const dash = night ? '#E9C04A' : '#FFFFFF';
  return (
    <G>
      <Polygon points="150,235 210,235 440,480 -80,480" fill={asphalt} />
      <Line x1={150} y1={235} x2={-80} y2={480} stroke={edge} strokeWidth={3} opacity={0.75} />
      <Line x1={210} y1={235} x2={440} y2={480} stroke={edge} strokeWidth={3} opacity={0.75} />
      {[[242, 8, 1.6], [262, 14, 3], [292, 24, 5], [336, 40, 8]].map(([y, len, w], i) => (
        <Polygon key={i} points={`${180 - w / 2},${y} ${180 + w / 2},${y} ${180 + w * 0.8},${y + len} ${180 - w * 0.8},${y + len}`} fill={dash} />
      ))}
    </G>
  );
}

function Dashboard({ night }: { night: boolean }) {
  const body = night ? '#10131E' : '#23262D';
  return (
    <G>
      <Path d="M0 414 Q180 372 360 414 V480 H0Z" fill={body} />
      <Path d="M0 414 Q180 372 360 414" stroke={night ? '#2C3350' : '#3B3F48'} strokeWidth={3} fill="none" />
      <Rect x={214} y={416} width={84} height={50} rx={7} fill="#0B1220" />
      <Rect x={218} y={420} width={76} height={42} rx={4} fill={night ? '#12324A' : '#CDE7F5'} />
      <Path d="M228 454 L250 430 L262 442 L284 424" stroke="#DD1721" strokeWidth={3} fill="none" strokeLinecap="round" />
      <Circle cx={284} cy={424} r={3.5} fill="#DD1721" />
      <Path d="M52 500 A130 130 0 0 1 200 392" stroke={night ? '#232A40' : '#3A3E47'} strokeWidth={22} fill="none" strokeLinecap="round" />
      <Circle cx={110} cy={450} r={25} fill="#0B0E16" />
      <Path d="M92 462 A22 22 0 1 1 128 462" stroke={night ? '#2ED3C6' : '#FFFFFF'} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Line x1={110} y1={450} x2={122} y2={436} stroke="#DD1721" strokeWidth={3} strokeLinecap="round" />
      {[0, 1, 2, 3, 4].map((i) => <Rect key={i} x={98 + i * 6} y={460} width={3.4} height={3.4} fill={night ? '#2ED3C6' : '#FFFFFF'} />)}
    </G>
  );
}

const bars = (x: number, y: number, widths: number[], gap: number, h: number, fill: string, opacity = 1) =>
  widths.map((w, i) => <Rect key={`${x}-${y}-${i}`} x={x} y={y + i * gap} width={w} height={h} rx={h / 2} fill={fill} opacity={opacity} />);

// ---------- the views ----------
function art(bg: SceneBg, v: SceneVariant): React.ReactNode {
  switch (bg) {
    case 'night_road': return (<>
      <Defs>
        <LinearGradient id="nr-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#060A1C" /><Stop offset="0.65" stopColor="#151D47" /><Stop offset="1" stopColor="#40376A" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={236} fill="url(#nr-sky)" />
      {[[30, 40], [80, 82], [128, 28], [182, 62], [228, 22], [330, 96], [262, 110], [20, 120]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={i % 3 ? 1.1 : 1.7} fill="#FFFFFF" opacity={0.8} />)}
      <Circle cx={300} cy={52} r={15} fill="#F3EED6" />
      <Circle cx={307} cy={47} r={13.5} fill="#0A1028" />
      <Path d="M0 236V214h16v-12h14v18h18v-28h18v34h20v-16h14v22h16v-10h18v14h44v-12h14v-16h16v22h18v-30h20v36h16v-18h18v24h20v-14h20v22Z" fill="#090D22" />
      {[[36, 206], [54, 198], [58, 212], [240, 218], [278, 204], [282, 216], [318, 222]].map(([x, y], i) => <Rect key={i} x={x} y={y} width={3} height={4} fill="#F5D575" />)}
      <Rect x={0} y={235} width={360} height={245} fill="#0C0F17" />
      <Road night />
      <Path d="M62 240 V152 Q62 142 74 142 H86" stroke="#2A2F42" strokeWidth={4} fill="none" />
      <Ellipse cx={84} cy={144} rx={9} ry={4} fill="#FFE9A8" />
      <Path d="M300 240 V162 Q300 152 288 152 H278" stroke="#2A2F42" strokeWidth={4} fill="none" />
      <Ellipse cx={280} cy={154} rx={9} ry={4} fill="#FFE9A8" />
      <Rect x={156} y={238} width={24} height={12} rx={3} fill="#0E1119" />
      <Circle cx={161} cy={245} r={2.4} fill="#FFF6D0" /><Circle cx={175} cy={245} r={2.4} fill="#FFF6D0" />
      <Path d="M94 296 V276 Q96 262 108 260 H139 Q151 262 153 276 V296Z" fill="#0F121B" />
      <Path d="M103 274 Q105 265 111 264 H136 Q142 265 144 274Z" fill="#1E2740" />
      <Ellipse cx={106} cy={285} rx={7} ry={4.6} fill="#FFF8DC" /><Ellipse cx={141} cy={285} rx={7} ry={4.6} fill="#FFF8DC" />
      <Rect x={206} y={256} width={40} height={24} rx={5} fill="#141823" />
      <Rect x={208} y={266} width={9} height={4.5} rx={2} fill="#FF3B30" /><Rect x={235} y={266} width={9} height={4.5} rx={2} fill="#FF3B30" />
      <Dashboard night />
    </>);
    case 'day_road': return (<>
      <Defs>
        <LinearGradient id="dr-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#58B4EE" /><Stop offset="1" stopColor="#D8F0FC" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={236} fill="url(#dr-sky)" />
      <Circle cx={292} cy={66} r={22} fill="#FFF3B0" /><Circle cx={292} cy={66} r={15} fill="#FFFFFF" />
      <Path d="M0 236 Q50 204 110 222 Q150 200 200 220 Q260 196 360 226 V236Z" fill="#E8C48A" />
      <Rect x={0} y={235} width={360} height={245} fill="#DDB877" />
      <Road night={false} />
      <Rect x={70} y={96} width={5} height={140} fill="#7C8490" /><Rect x={285} y={96} width={5} height={140} fill="#7C8490" />
      <Rect x={66} y={88} width={228} height={8} fill="#8C949F" />
      <Rect x={84} y={102} width={92} height={70} rx={5} fill="#12804A" stroke="#FFFFFF" strokeWidth={2.5} />
      <Rect x={184} y={102} width={92} height={70} rx={5} fill="#12804A" stroke="#FFFFFF" strokeWidth={2.5} />
      {bars(94, 114, [66, 48], 13, 6, '#FFFFFF')}
      <Path d="M130 164 V146 M122 153 L130 144 L138 153" stroke="#FFFFFF" strokeWidth={4} fill="none" strokeLinecap="round" />
      {bars(194, 114, [58, 70], 13, 6, '#FFFFFF')}
      <Path d="M222 162 V150 Q222 144 232 144 H240 M234 138 L241 144 L234 150" stroke="#FFFFFF" strokeWidth={4} fill="none" strokeLinecap="round" />
      <Rect x={196} y={236} width={50} height={52} rx={4} fill="#F4F4F2" />
      <Rect x={196} y={236} width={50} height={8} fill="#DD1721" />
      <Rect x={200} y={276} width={10} height={5} rx={2} fill="#C2261D" /><Rect x={232} y={276} width={10} height={5} rx={2} fill="#C2261D" />
      <Rect x={202} y={288} width={8} height={7} fill="#1E1415" /><Rect x={232} y={288} width={8} height={7} fill="#1E1415" />
      <Rect x={122} y={244} width={26} height={16} rx={4} fill="#2E6FB5" /><Rect x={126} y={247} width={18} height={6} rx={2} fill="#BFE0F5" />
      <Dashboard night={false} />
    </>);
    case 'laptop': return (<>
      <Defs>
        <LinearGradient id="lp-wall" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#10202E" /><Stop offset="1" stopColor="#1E3445" /></LinearGradient>
        <RadialGradient id="lp-lamp" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFD98A" stopOpacity="0.55" /><Stop offset="1" stopColor="#FFD98A" stopOpacity="0" /></RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={300} fill="url(#lp-wall)" />
      <Rect x={232} y={20} width={96} height={78} rx={4} fill="#0A1420" stroke="#33485A" strokeWidth={4} />
      <Line x1={280} y1={20} x2={280} y2={98} stroke="#33485A" strokeWidth={3} />
      <Circle cx={258} cy={46} r={9} fill="#EDE8CF" />
      {[[300, 40], [312, 70], [246, 80]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={1.3} fill="#FFFFFF" />)}
      <Circle cx={36} cy={150} r={90} fill="url(#lp-lamp)" />
      <Path d="M22 300 V190 L44 150" stroke="#C9CED6" strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M30 138 L60 150 L46 176 L22 162Z" fill="#DD1721" />
      <Rect x={0} y={292} width={360} height={188} fill="#8A5A3A" />
      <Rect x={0} y={292} width={360} height={7} fill="#A26D48" />
      <Rect x={64} y={110} width={232} height={168} rx={10} fill="#1B1F27" />
      <Rect x={72} y={118} width={216} height={150} rx={3} fill="#F7FAFF" />
      <Rect x={72} y={118} width={216} height={16} fill="#E2E8F2" />
      {[82, 92, 102].map((x, i) => <Circle key={i} cx={x} cy={126} r={3} fill={['#DD1721', '#F0B429', '#34A853'][i]} />)}
      {bars(84, 146, [112, 96, 104, 70, 108, 88, 100, 60], 13, 5, '#2A3140')}
      <Rect x={208} y={146} width={68} height={52} rx={4} fill="#E8F0FE" />
      {[0, 1, 2, 3].map((i) => <Rect key={i} x={216 + i * 15} y={190 - [16, 30, 22, 38][i]} width={9} height={[16, 30, 22, 38][i]} fill={i === 3 ? '#DD1721' : '#4285F4'} />)}
      {bars(208, 208, [68, 52, 60], 13, 5, '#2A3140')}
      <Polygon points="58,278 302,278 336,344 24,344" fill="#C9CED6" />
      <Polygon points="74,286 286,286 306,326 54,326" fill="#2A2E36" />
      {[0, 1, 2].map((r) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((c) => (
        <Rect key={`${r}-${c}`} x={78 - r * 6 + c * (19 + r * 1.1)} y={290 + r * 12} width={14 + r} height={8} rx={2} fill="#4A505C" />
      )))}
      <Rect x={150} y={330} width={60} height={10} rx={3} fill="#AEB4BE" />
      <Ellipse cx={306} cy={398} rx={26} ry={9} fill="#6E472D" />
      <Path d="M282 372 H330 V398 Q306 410 282 398Z" fill="#FFFFFF" />
      <Ellipse cx={306} cy={372} rx={24} ry={7} fill="#4A2C1A" />
      <Path d="M330 378 Q346 380 344 390 Q342 398 330 396" stroke="#FFFFFF" strokeWidth={5} fill="none" />
      <Rect x={40} y={382} width={64} height={84} rx={4} fill="#FFFDF6" transform="rotate(-8 72 424)" />
      <G transform="rotate(-8 72 424)">{bars(50, 396, [44, 36, 40, 28], 12, 4, '#B9B2A2')}</G>
    </>);
    case 'phone': return (<>
      <Rect x={0} y={0} width={360} height={480} fill="#EFE6D6" />
      <Rect x={0} y={0} width={360} height={150} fill="#F6EFE2" />
      <Rect x={28} y={22} width={82} height={96} rx={4} fill="#BFE3F7" stroke="#FFFFFF" strokeWidth={6} />
      <Path d="M28 100 Q60 74 110 96 V118 H28Z" fill="#E8C48A" />
      <Rect x={250} y={30} width={74} height={54} rx={3} fill="#FFFFFF" stroke="#C9B48A" strokeWidth={4} />
      <Path d="M258 76 L278 52 L292 66 L302 56 L316 76Z" fill="#DD1721" opacity={0.85} />
      <Path d="M0 150 H360 V260 H0Z" fill="#B83A3F" />
      <Rect x={0} y={136} width={360} height={36} rx={16} fill="#C9474B" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Polygon key={i} points={`${i * 44 - 10},190 ${i * 44 + 12},172 ${i * 44 + 34},190 ${i * 44 + 12},208`} fill={i % 2 ? '#1E1415' : '#FFFFFF'} opacity={0.9} />)}
      <Rect x={0} y={250} width={360} height={230} fill="#D9C7A6" />
      <Path d="M70 480 Q72 380 110 350 L128 330 Q140 322 142 338 L140 400 L252 392 Q276 420 262 480Z" fill="#D9A47C" />
      <Rect x={112} y={136} width={136} height={264} rx={22} fill="#15171C" />
      <Rect x={121} y={150} width={118} height={236} rx={12} fill="#F2F5F1" />
      <Rect x={121} y={150} width={118} height={30} rx={12} fill="#128C7E" />
      <Circle cx={138} cy={165} r={8} fill="#FFFFFF" opacity={0.9} />
      {bars(152, 160, [50], 0, 5, '#FFFFFF')}
      <Rect x={128} y={190} width={78} height={32} rx={9} fill="#FFFFFF" />
      {bars(135, 199, [62, 44], 9, 4, '#3B4046')}
      <Rect x={156} y={230} width={76} height={42} rx={9} fill="#DCF8C6" />
      {bars(163, 239, [60, 62, 34], 9, 4, '#3B4046')}
      <Rect x={128} y={280} width={86} height={32} rx={9} fill="#FFFFFF" />
      {bars(135, 289, [70, 50], 9, 4, '#3B4046')}
      <Rect x={170} y={320} width={62} height={24} rx={9} fill="#DCF8C6" />
      {bars(177, 330, [46], 0, 4, '#3B4046')}
      <Rect x={128} y={356} width={86} height={22} rx={11} fill="#FFFFFF" stroke="#D3D8D2" strokeWidth={1.5} />
      <Circle cx={226} cy={367} r={10} fill="#128C7E" />
      <Path d="M100 372 Q92 342 108 330 Q122 326 124 346 L124 388Z" fill="#E2AE86" />
      <Path d="M250 330 Q268 326 268 346 L266 400 L246 404Z" fill="#E2AE86" />
    </>);
    case 'gaming': return (<>
      <Defs>
        <LinearGradient id="gm-wall" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#1A1036" /><Stop offset="1" stopColor="#0D1A3A" /></LinearGradient>
        <LinearGradient id="gm-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#2B1B6B" /><Stop offset="0.6" stopColor="#E0518A" /><Stop offset="1" stopColor="#FFB45C" /></LinearGradient>
        <LinearGradient id="gm-led" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#00E5FF" /><Stop offset="0.5" stopColor="#B14DFF" /><Stop offset="1" stopColor="#FF3D8B" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={480} fill="url(#gm-wall)" />
      <Rect x={0} y={70} width={360} height={5} fill="url(#gm-led)" opacity={0.9} />
      <Rect x={0} y={60} width={360} height={26} fill="url(#gm-led)" opacity={0.16} />
      <Polygon points="24,30 52,14 80,30 80,58 52,74 24,58" fill="none" stroke="#00E5FF" strokeWidth={3} opacity={0.8} />
      <Polygon points="284,26 308,12 332,26 332,50 308,64 284,50" fill="none" stroke="#FF3D8B" strokeWidth={3} opacity={0.8} />
      <Rect x={34} y={84} width={292} height={180} rx={10} fill="#0A0A12" />
      <Rect x={42} y={92} width={276} height={164} rx={3} fill="url(#gm-sky)" />
      <Circle cx={236} cy={176} r={26} fill="#FFE27A" />
      <Polygon points="42,214 96,150 132,190 170,138 222,206 264,170 318,216 318,256 42,256" fill="#3B1D6E" />
      <Polygon points="42,256 42,226 110,206 180,230 252,208 318,232 318,256" fill="#1D0F45" />
      <Circle cx={180} cy={176} r={14} fill="none" stroke="#FFFFFF" strokeWidth={2.2} />
      <Line x1={180} y1={156} x2={180} y2={168} stroke="#FFFFFF" strokeWidth={2.2} /><Line x1={180} y1={184} x2={180} y2={196} stroke="#FFFFFF" strokeWidth={2.2} />
      <Line x1={160} y1={176} x2={172} y2={176} stroke="#FFFFFF" strokeWidth={2.2} /><Line x1={188} y1={176} x2={200} y2={176} stroke="#FFFFFF" strokeWidth={2.2} />
      <Rect x={52} y={102} width={84} height={10} rx={5} fill="#000000" opacity={0.45} /><Rect x={52} y={102} width={58} height={10} rx={5} fill="#3DDC84" />
      <Rect x={52} y={117} width={60} height={7} rx={3.5} fill="#000000" opacity={0.45} /><Rect x={52} y={117} width={38} height={7} rx={3.5} fill="#4FC3F7" />
      <Circle cx={286} cy={122} r={22} fill="#000000" opacity={0.45} /><Circle cx={286} cy={122} r={22} fill="none" stroke="#FFFFFF" strokeWidth={2} />
      <Polygon points="286,112 292,128 286,124 280,128" fill="#FF3D3D" />
      {bars(56, 232, [44, 30], 9, 5, '#FFFFFF', 0.9)}
      <Rect x={258} y={232} width={50} height={16} rx={4} fill="#000000" opacity={0.45} />
      {bars(264, 238, [38], 0, 4, '#FFD54F')}
      <Rect x={166} y={264} width={28} height={30} fill="#15151F" /><Rect x={128} y={292} width={104} height={8} rx={4} fill="#22222E" />
      <Rect x={0} y={300} width={360} height={180} fill="#15121F" />
      <Rect x={0} y={300} width={360} height={5} fill="#2A2440" />
      <Polygon points="52,330 262,330 280,416 34,416" fill="#0C0C14" />
      {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => (
        <Rect key={`${r}-${c}`} x={58 - r * 4.4 + c * (20 + r * 0.9)} y={337 + r * 19} width={15 + r} height={13} rx={3}
          fill={['#00E5FF', '#3D8BFF', '#B14DFF', '#FF3D8B', '#FF7A3D'][(c + r) % 5]} opacity={0.92} />
      )))}
      <Ellipse cx={316} cy={376} rx={22} ry={34} fill="#0C0C14" />
      <Path d="M316 344 V366" stroke="#00E5FF" strokeWidth={3} strokeLinecap="round" />
      <Path d="M298 388 Q316 398 334 388" stroke="#B14DFF" strokeWidth={3} fill="none" />
    </>);
    case 'beach': return (<>
      <Defs>
        <LinearGradient id="bc-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#3FA9F0" /><Stop offset="1" stopColor="#CFEFFF" /></LinearGradient>
        <LinearGradient id="bc-sea" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#0E86C7" /><Stop offset="1" stopColor="#4FD3D8" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={200} fill="url(#bc-sky)" />
      <Circle cx={262} cy={74} r={30} fill="#FFF1A6" /><Circle cx={262} cy={74} r={20} fill="#FFFFFF" />
      <Path d="M36 78 Q50 62 70 72 Q84 58 104 72 Q120 74 118 86 H40 Q30 86 36 78Z" fill="#FFFFFF" opacity={0.95} />
      <Rect x={0} y={196} width={360} height={72} fill="url(#bc-sea)" />
      {[[128, 212, 34], [214, 226, 30], [70, 236, 26], [280, 244, 30], [170, 250, 22]].map(([x, y, w], i) => <Rect key={i} x={x - w / 2} y={y} width={w} height={2.6} rx={1.3} fill="#FFFFFF" opacity={0.9} />)}
      <Polygon points="296,196 310,168 314,196" fill="#FFFFFF" /><Path d="M288 198 H322 L316 206 H294Z" fill="#DD1721" />
      <Path d="M0 262 Q90 248 180 262 Q270 276 360 258 V480 H0Z" fill="#F4DCA6" />
      <Path d="M0 262 Q90 248 180 262 Q270 276 360 258 V270 Q270 288 180 274 Q90 260 0 274Z" fill="#FFFFFF" opacity={0.8} />
      <Palm x={46} y={330} s={1.25} />
      <Line x1={250} y1={206} x2={236} y2={346} stroke="#8A6A45" strokeWidth={4} />
      <Path d="M176 232 Q250 160 324 232Z" fill="#DD1721" />
      <Path d="M206 232 Q228 186 250 176 Q238 200 236 232Z" fill="#FFFFFF" /><Path d="M264 232 Q262 196 250 176 Q282 190 294 232Z" fill="#FFFFFF" />
      <Rect x={270} y={326} width={76} height={26} rx={6} fill="#2E86C1" transform="rotate(-6 308 339)" />
      <Circle cx={150} cy={318} r={17} fill="#FFFFFF" /><Path d="M150 301 A17 17 0 0 1 167 318 L150 318Z" fill="#DD1721" /><Path d="M150 335 A17 17 0 0 1 133 318 L150 318Z" fill="#F0B429" />
      <Path d="M40 480 Q50 420 96 400 L140 404 L140 480Z" fill="#D9A47C" /><Path d="M320 480 Q310 420 264 400 L220 404 L220 480Z" fill="#D9A47C" />
      <Polygon points="90,364 178,372 178,474 84,462" fill="#FFFDF6" /><Polygon points="270,364 182,372 182,474 276,462" fill="#FFFDF6" />
      <Line x1={180} y1={372} x2={180} y2={474} stroke="#CFC6B2" strokeWidth={3} />
      <G transform="rotate(4 134 420)">{bars(100, 384, [64, 58, 66, 50, 62, 40], 12, 4.5, '#4A4338')}</G>
      <G transform="rotate(-4 226 420)">{bars(194, 388, [66, 56, 64, 48, 60, 54], 12, 4.5, '#4A4338')}</G>
    </>);
    case 'street_sun': return (<>
      <Defs>
        <LinearGradient id="ss-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#62B8EE" /><Stop offset="1" stopColor="#FCEBC6" /></LinearGradient>
        <LinearGradient id="ss-kt" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#9FC3DA" /><Stop offset="0.5" stopColor="#E4F1F8" /><Stop offset="1" stopColor="#7FA6BF" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={280} fill="url(#ss-sky)" />
      <Circle cx={186} cy={70} r={34} fill="#FFF3B8" /><Circle cx={186} cy={70} r={23} fill="#FFFFFF" />
      <Path d="M244 268 V104 Q244 60 252 40 Q262 104 271 118 Q280 104 290 40 Q298 60 298 104 V268Z" fill="url(#ss-kt)" />
      <Path d="M252 40 Q262 104 271 118 Q280 104 290 40" fill="none" stroke="#FFFFFF" strokeWidth={2} opacity={0.8} />
      <Polygon points="76,268 100,96 124,268" fill="#C9D6DE" /><Polygon points="100,96 124,268 106,268" fill="#A9BAC5" />
      <Circle cx={100} cy={128} r={10} fill="#F0C75E" /><Line x1={100} y1={74} x2={100} y2={98} stroke="#A9BAC5" strokeWidth={2.5} />
      <Rect x={0} y={200} width={70} height={76} fill="#E9D3A8" /><Rect x={130} y={184} width={54} height={92} fill="#F1DFBB" /><Rect x={188} y={214} width={52} height={62} fill="#E2C690" /><Rect x={302} y={196} width={58} height={80} fill="#EBD6AE" />
      {[[10, 212], [30, 212], [50, 212], [10, 236], [30, 236], [50, 236], [140, 198], [158, 198], [140, 222], [158, 222], [140, 246], [158, 246], [198, 226], [218, 226], [198, 248], [218, 248], [312, 210], [334, 210], [312, 236], [334, 236]].map(([x, y], i) => <Rect key={i} x={x} y={y} width={10} height={13} rx={1.5} fill="#6E8FA8" opacity={0.85} />)}
      <Rect x={0} y={272} width={360} height={208} fill="#D7C4A0" />
      <Polygon points="120,274 240,274 420,480 -60,480" fill="#676B72" />
      {[[282, 10, 2.5], [306, 18, 4.5], [342, 30, 7], [396, 50, 11]].map(([y, len, w], i) => <Polygon key={i} points={`${180 - w / 2},${y} ${180 + w / 2},${y} ${180 + w * 0.8},${y + len} ${180 - w * 0.8},${y + len}`} fill="#FFFFFF" />)}
      <Palm x={56} y={330} s={1.05} /><Palm x={306} y={322} s={0.95} /><Palm x={96} y={292} s={0.5} /><Palm x={266} y={290} s={0.48} />
      <Path d="M126 330 V314 Q128 302 140 300 H164 Q176 302 178 314 V330Z" fill="#FFFFFF" />
      <Path d="M134 312 Q136 305 142 304 H162 Q168 305 170 312Z" fill="#7FA6BF" />
      <Rect x={128} y={318} width={9} height={5} rx={2} fill="#FFE9A8" /><Rect x={167} y={318} width={9} height={5} rx={2} fill="#FFE9A8" />
      <Rect x={132} y={330} width={9} height={6} fill="#1E1415" /><Rect x={163} y={330} width={9} height={6} fill="#1E1415" />
      <Person x={300} y={420} s={1.5} /><Person x={334} y={404} s={1.15} body="#1E1415" head="#C99A72" top="#1E1415" />
      <Rect x={18} y={352} width={8} height={90} fill="#7C8490" /><Rect x={0} y={330} width={46} height={30} rx={4} fill="#1565C0" />
      {bars(6, 338, [32, 22], 9, 4.5, '#FFFFFF')}
    </>);
    case 'majlis_menu': return (<>
      <Defs>
        <RadialGradient id="mj-lamp" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFE2A0" stopOpacity="0.9" /><Stop offset="1" stopColor="#FFE2A0" stopOpacity="0" /></RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={480} fill="#F2E3C6" />
      {[40, 180, 320].map((x) => <Path key={x} d={`M${x - 44} 150 V70 Q${x - 44} 22 ${x} 14 Q${x + 44} 22 ${x + 44} 70 V150Z`} fill="#E6D0A6" stroke="#D2B67E" strokeWidth={3} />)}
      <Circle cx={60} cy={60} r={44} fill="url(#mj-lamp)" /><Circle cx={300} cy={60} r={44} fill="url(#mj-lamp)" />
      <Path d="M60 0 V40 M48 40 H72 L68 70 H52Z" stroke="#8A6A2E" strokeWidth={3} fill="#F7C95A" />
      <Path d="M300 0 V40 M288 40 H312 L308 70 H292Z" stroke="#8A6A2E" strokeWidth={3} fill="#F7C95A" />
      <Rect x={0} y={150} width={360} height={70} fill="#B3262B" />
      <Rect x={0} y={150} width={360} height={10} fill="#1E1415" /><Rect x={0} y={210} width={360} height={10} fill="#1E1415" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => <Polygon key={i} points={`${i * 32 - 6},185 ${i * 32 + 10},166 ${i * 32 + 26},185 ${i * 32 + 10},204`} fill={i % 2 ? '#FFFFFF' : '#1E1415'} />)}
      <Rect x={0} y={220} width={360} height={34} rx={8} fill="#8E1B20" />
      <Rect x={0} y={250} width={360} height={230} fill="#C9A26B" />
      {[0, 1, 2, 3, 4, 5].map((i) => <Polygon key={i} points={`${i * 72 - 20},300 ${i * 72 + 16},272 ${i * 72 + 52},300 ${i * 72 + 16},328`} fill="#B3262B" opacity={0.55} />)}
      <Ellipse cx={300} cy={300} rx={50} ry={14} fill="#7A5A32" />
      <Path d="M286 296 Q274 270 290 252 L286 240 H306 L302 252 Q322 268 310 296Z" fill="#E0B24A" />
      <Path d="M290 252 Q270 250 268 236" stroke="#E0B24A" strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M308 262 Q326 266 322 284" stroke="#C4952F" strokeWidth={4} fill="none" />
      <Path d="M326 290 h14 l-2 10 h-10Z" fill="#FFFFFF" /><Path d="M252 290 h14 l-2 10 h-10Z" fill="#FFFFFF" />
      <Path d="M34 480 Q40 396 86 372 L104 378 L104 480Z" fill="#D9A47C" /><Path d="M326 480 Q320 396 274 372 L256 378 L256 480Z" fill="#D9A47C" />
      <Rect x={82} y={244} width={196} height={250} rx={8} fill="#FFFBF0" stroke="#D8C9A6" strokeWidth={2} />
      <Rect x={82} y={244} width={196} height={38} rx={8} fill="#DD1721" />
      {bars(140, 258, [80], 0, 9, '#FFFFFF')}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <G key={i}>
          <Circle cx={104} cy={304 + i * 30} r={7} fill={['#E0B24A', '#7CB342', '#DD1721', '#8D6E63', '#F0B429', '#5C9CCB'][i]} />
          <Rect x={118} y={297 + i * 30} width={[86, 70, 92, 64, 80, 74][i]} height={6} rx={3} fill="#2A211B" />
          <Rect x={118} y={308 + i * 30} width={[56, 64, 48, 60, 44, 58][i]} height={4} rx={2} fill="#8D8272" />
          <Rect x={236} y={298 + i * 30} width={26} height={7} rx={3.5} fill="#DD1721" />
        </G>
      ))}
      <Path d="M70 440 Q64 398 84 384 Q96 384 96 400 L94 450Z" fill="#E2AE86" /><Path d="M290 440 Q296 398 276 384 Q264 384 264 400 L266 450Z" fill="#E2AE86" />
    </>);
    case 'office_desk': return (<>
      <Rect x={0} y={0} width={360} height={300} fill="#EAF1F6" />
      <Rect x={218} y={0} width={142} height={170} fill="#BFE3F7" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Rect key={i} x={218} y={i * 21} width={142} height={7} fill="#FFFFFF" opacity={0.95} />)}
      <Rect x={212} y={0} width={7} height={176} fill="#C8D2DA" /><Rect x={212} y={170} width={148} height={7} fill="#C8D2DA" />
      <Circle cx={52} cy={54} r={28} fill="#FFFFFF" stroke="#1E1415" strokeWidth={4} />
      <Line x1={52} y1={54} x2={52} y2={36} stroke="#1E1415" strokeWidth={3.5} strokeLinecap="round" /><Line x1={52} y1={54} x2={66} y2={60} stroke="#DD1721" strokeWidth={3} strokeLinecap="round" />
      {[0, 1, 2, 3].map((i) => <Rect key={i} x={[50.5, 74, 50.5, 27][i]} y={[29, 52.5, 76, 52.5][i]} width={3} height={3} fill="#1E1415" />)}
      <Rect x={104} y={20} width={92} height={62} rx={3} fill="#FFFFFF" stroke="#D5DEE5" strokeWidth={3} />
      {bars(114, 32, [72, 56, 64, 40], 11, 4.5, '#5C6B78')}
      <Rect x={0} y={290} width={360} height={190} fill="#F4F1EA" /><Rect x={0} y={290} width={360} height={6} fill="#D9D4C8" />
      <Rect x={80} y={100} width={200} height={140} rx={8} fill="#22262E" />
      <Rect x={88} y={108} width={184} height={122} rx={2} fill="#FFFFFF" />
      <Rect x={88} y={108} width={184} height={14} fill="#187A44" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((r) => [0, 1, 2, 3, 4].map((c) => (
        <Rect key={`${r}-${c}`} x={92 + c * 36} y={127 + r * 12.6} width={32} height={9} rx={1.5} fill={c === 0 ? '#DCE9E1' : r === 0 ? '#BFD9CB' : '#EEF2F0'} />
      )))}
      {[0, 1, 2, 3, 4, 5, 6].map((r) => [1, 2, 3, 4].map((c) => <Rect key={`t${r}-${c}`} x={98 + c * 36} y={142.5 + r * 12.6} width={[16, 20, 12, 18][c - 1]} height={3.4} rx={1.7} fill="#33413A" />))}
      <Rect x={170} y={240} width={20} height={34} fill="#3A3F49" /><Rect x={134} y={272} width={92} height={10} rx={5} fill="#4A505C" />
      <Rect x={96} y={300} width={168} height={24} rx={5} fill="#D0D5DC" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((c) => <Rect key={c} x={101 + c * 13.4} y={305} width={10} height={14} rx={2.5} fill="#FFFFFF" />)}
      <Path d="M296 290 Q286 250 300 226 Q304 256 310 262 Q314 232 328 220 Q326 258 322 290Z" fill="#2E8B57" />
      <Path d="M290 288 H334 L328 322 H296Z" fill="#DD1721" />
      <Rect x={48} y={338} width={170} height={150} rx={3} fill="#FFFFFF" stroke="#D9D4C8" strokeWidth={2} transform="rotate(-4 133 410)" />
      <G transform="rotate(-4 133 410)">
        <Rect x={62} y={352} width={80} height={9} rx={4.5} fill="#1E1415" />
        {bars(62, 372, [140, 128, 136, 110, 132, 122, 138, 90], 12, 4.6, '#3E3A36')}
        <Rect x={150} y={348} width={54} height={16} rx={3} fill="#DD1721" />
      </G>
      <Rect x={250} y={372} width={12} height={96} rx={6} fill="#1E5FA8" transform="rotate(24 256 420)" />
      <Ellipse cx={316} cy={400} rx={26} ry={9} fill="#D9D4C8" /><Path d="M294 372 H338 V398 Q316 410 294 398Z" fill="#1E1415" /><Ellipse cx={316} cy={372} rx={22} ry={6.5} fill="#5A3A22" />
    </>);
    case 'meeting_room': return (<>
      <Rect x={0} y={0} width={360} height={250} fill="#E8EDF2" />
      <Rect x={0} y={0} width={60} height={250} fill="#DCE3EA" /><Rect x={300} y={0} width={60} height={250} fill="#DCE3EA" />
      <Rect x={92} y={52} width={176} height={116} rx={4} fill="#8A929C" />
      <Rect x={98} y={58} width={164} height={104} fill="#FFFFFF" />
      {bars(108, 68, [90], 0, 8, '#1E1415')}
      {[0, 1, 2, 3, 4].map((i) => <Rect key={i} x={112 + i * 17} y={148 - [22, 34, 28, 46, 58][i]} width={11} height={[22, 34, 28, 46, 58][i]} fill={i === 4 ? '#DD1721' : '#9FB4C7'} />)}
      <Line x1={106} y1={148} x2={200} y2={148} stroke="#1E1415" strokeWidth={2} />
      {bars(208, 88, [44, 36, 40, 28, 42], 12, 4.5, '#3E4A56')}
      <Rect x={0} y={236} width={360} height={244} fill="#C9D1DA" />
      <Polygon points="96,236 264,236 380,480 -20,480" fill="#A9774D" />
      <Polygon points="96,236 264,236 270,246 90,246" fill="#C08A5C" />
      {[[70, 262, 1], [290, 262, 1], [44, 322, 1.35], [316, 322, 1.35]].map(([x, y, s], i) => (
        <G key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <Path d="M-24 34 Q-24 4 0 0 Q24 4 24 34Z" fill={['#1E3A5F', '#FFFFFF', '#FFFFFF', '#3E4A56'][i]} />
          <Circle cx={0} cy={-14} r={13} fill="#D9A47C" />
          <Path d="M-14 -16 Q0 -36 14 -16 Q4 -24 -14 -16Z" fill={i === 1 || i === 2 ? '#DD1721' : '#2B1B16'} />
        </G>
      ))}
      <Rect x={150} y={262} width={24} height={16} rx={2} fill="#FFFFFF" /><Rect x={196} y={272} width={20} height={14} rx={2} fill="#FFFFFF" />
      <Path d="M130 300 h14 l-2 14 h-10Z" fill="#FFFFFF" /><Path d="M222 310 h14 l-2 14 h-10Z" fill="#FFFFFF" />
      <Rect x={78} y={348} width={204} height={140} rx={6} fill="#FFFDF6" stroke="#D8CFBB" strokeWidth={2} />
      <Line x1={180} y1={348} x2={180} y2={488} stroke="#D8CFBB" strokeWidth={3} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <Circle key={i} cx={180} cy={360 + i * 18} r={3.4} fill="#8A929C" />)}
      {bars(92, 364, [74, 62, 70, 50, 68, 58, 72], 13, 4.6, '#2E3A46')}
      {bars(194, 364, [70, 58, 74, 46, 62], 13, 4.6, '#2E3A46')}
      <Rect x={196} y={432} width={66} height={30} rx={4} fill="none" stroke="#DD1721" strokeWidth={3} />
      <Rect x={292} y={380} width={10} height={100} rx={5} fill="#1E1415" transform="rotate(18 297 430)" />
    </>);
    case 'mirror_face': return (<>
      <Rect x={0} y={0} width={360} height={480} fill="#FFFFFF" />
      <Rect x={0} y={0} width={360} height={392} fill="#F6F2EA" />
      <Rect x={0} y={0} width={360} height={10} fill="#DD1721" />
      <Rect x={58} y={54} width={244} height={324} rx={30} fill="#C9A66B" />
      <Rect x={70} y={66} width={220} height={300} rx={20} fill="#F3EFE6" />
      <Polygon points="70,66 150,66 70,170" fill="#FFFFFF" opacity={0.6} />
      <Face cx={180} cy={196} s={1.12} variant={v} />
      <Polygon points="250,366 290,286 290,366" fill="#FFFFFF" opacity={0.35} />
      <Rect x={58} y={54} width={244} height={324} rx={30} fill="none" stroke="#B08D52" strokeWidth={3} />
      {[100, 180, 260].map((x) => <Circle key={x} cx={x} cy={32} r={9} fill="#FFF6D8" stroke="#E5D9B8" strokeWidth={2} />)}
      <Rect x={0} y={392} width={360} height={88} fill="#E9E2D4" /><Rect x={0} y={392} width={360} height={6} fill="#D2C7B1" />
      {[[70, '#1E1415'], [180, '#DD1721'], [290, '#8A6A45']].map(([x, c], i) => (
        <G key={i} transform={`translate(${x} 434)`}>
          <Rect x={-36} y={-12} width={30} height={24} rx={9} fill="#DDEBF3" stroke={c as string} strokeWidth={3.5} />
          <Rect x={6} y={-12} width={30} height={24} rx={9} fill="#DDEBF3" stroke={c as string} strokeWidth={3.5} />
          <Path d="M-6 -2 Q0 -7 6 -2" stroke={c as string} strokeWidth={3.5} fill="none" />
        </G>
      ))}
    </>);
    case 'kids_class': return (<>
      <Rect x={0} y={0} width={360} height={480} fill="#FFF3CF" />
      <Rect x={0} y={212} width={360} height={268} fill="#E9C98F" />
      <Rect x={48} y={48} width={264} height={144} rx={6} fill="#9A6B3F" />
      <Rect x={56} y={56} width={248} height={128} fill="#1F6B4A" />
      <Path d="M76 92 V120 M62 106 H90" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" />
      <Circle cx={118} cy={106} r={13} fill="none" stroke="#FFFFFF" strokeWidth={5} />
      <Path d="M146 100 H170 M146 113 H170" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" />
      <Polygon points="204,86 226,124 182,124" fill="none" stroke="#FFE27A" strokeWidth={5} strokeLinejoin="round" />
      <Rect x={244} y={90} width={34} height={32} fill="none" stroke="#8FE3FF" strokeWidth={5} strokeLinejoin="round" />
      {bars(70, 142, [120, 96], 14, 5.5, '#FFFFFF', 0.92)}
      <Path d="M214 160 Q226 140 238 158 Q250 176 262 152 Q272 138 284 158" stroke="#FFB3C1" strokeWidth={5} fill="none" strokeLinecap="round" />
      <Rect x={56} y={176} width={248} height={8} fill="#7A5230" /><Rect x={250} y={170} width={26} height={7} rx={2} fill="#FFFFFF" />
      <Circle cx={30} cy={84} r={18} fill="#FFFFFF" stroke="#DD1721" strokeWidth={4} /><Path d="M30 84 V72 M30 84 L38 88" stroke="#1E1415" strokeWidth={3} strokeLinecap="round" />
      <Rect x={322} y={62} width={30} height={40} rx={3} fill="#FFFFFF" stroke="#F0B429" strokeWidth={3} /><Circle cx={337} cy={78} r={7} fill="#F0B429" />
      {[[92, 262, '#2B1B16', '#4FA3E0'], [268, 262, '#5A3A22', '#DD1721']].map(([x, y, hair, shirt], i) => (
        <G key={i} transform={`translate(${x} ${y})`}>
          <Rect x={-52} y={34} width={104} height={12} rx={3} fill="#B98852" /><Rect x={-44} y={46} width={8} height={40} fill="#8E6537" /><Rect x={36} y={46} width={8} height={40} fill="#8E6537" />
          <Path d="M-30 40 Q-30 4 0 0 Q30 4 30 40Z" fill={shirt as string} />
          <Circle cx={0} cy={-16} r={19} fill={hair as string} />
          <Ellipse cx={-19} cy={-12} rx={4} ry={6} fill="#D9A47C" /><Ellipse cx={19} cy={-12} rx={4} ry={6} fill="#D9A47C" />
        </G>
      ))}
      <Rect x={20} y={352} width={320} height={140} rx={8} fill="#C99A5E" /><Rect x={20} y={352} width={320} height={8} rx={4} fill="#DDB278" />
      <Polygon points="76,372 178,378 178,476 70,468" fill="#FFFFFF" /><Polygon points="284,372 182,378 182,476 290,468" fill="#FFFFFF" />
      <Line x1={180} y1={378} x2={180} y2={476} stroke="#DD1721" strokeWidth={3} />
      <G transform="rotate(3 126 424)">{bars(88, 392, [74, 60, 70, 52, 66], 14, 5, '#3B4A8C')}</G>
      <G transform="rotate(-3 234 424)">{bars(196, 394, [72, 58, 68], 14, 5, '#3B4A8C')}
        <Circle cx={222} cy={448} r={12} fill="none" stroke="#DD1721" strokeWidth={3.5} /><Path d="M246 438 L270 438 L258 458Z" fill="none" stroke="#187A44" strokeWidth={3.5} />
      </G>
      <Rect x={300} y={380} width={11} height={84} rx={3} fill="#F0B429" transform="rotate(14 305 420)" />
      <Polygon points="300,464 311,464 305.500,478" fill="#1E1415" transform="rotate(14 305 420)" />
    </>);
    case 'sport_field': return (<>
      <Defs>
        <LinearGradient id="sf-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#1C3F7A" /><Stop offset="1" stopColor="#7FB6E8" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={130} fill="url(#sf-sky)" />
      <Rect x={38} y={30} width={5} height={100} fill="#8C949F" /><Rect x={22} y={44} width={44} height={26} rx={3} fill="#D7DDE4" />
      <Rect x={317} y={30} width={5} height={100} fill="#8C949F" /><Rect x={294} y={44} width={44} height={26} rx={3} fill="#D7DDE4" />
      {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <Circle key={`${r}${c}`} cx={28 + c * 10.6} cy={50 + r * 7} r={3} fill="#FFFCE8" />))}
      {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <Circle key={`b${r}${c}`} cx={300 + c * 10.6} cy={50 + r * 7} r={3} fill="#FFFCE8" />))}
      <Rect x={0} y={96} width={360} height={56} fill="#3B4A63" />
      {[0, 1, 2].map((r) => Array.from({ length: 30 }, (_, c) => <Circle key={`${r}-${c}`} cx={6 + c * 12 + (r % 2) * 6} cy={106 + r * 13} r={4} fill={['#DD1721', '#FFFFFF', '#F0B429', '#4FA3E0', '#FFFFFF'][(c * 3 + r) % 5]} />))}
      <Rect x={0} y={148} width={360} height={10} fill="#FFFFFF" /><Rect x={0} y={150} width={360} height={6} fill="#DD1721" />
      <Rect x={0} y={156} width={360} height={324} fill="#2E9B4B" />
      {[0, 1, 2, 3, 4].map((i) => <Polygon key={i} points={`${-200 + i * 190},480 ${-90 + i * 190},480 ${128 + i * 30},156 ${104 + i * 30},156`} fill="#38AE56" />)}
      <Rect x={132} y={126} width={96} height={46} fill="#FFFFFF" opacity={0.16} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Line key={i} x1={132 + i * 13.7} y1={126} x2={132 + i * 13.7} y2={172} stroke="#FFFFFF" strokeWidth={1} opacity={0.6} />)}
      <Path d="M132 172 V126 H228 V172" stroke="#FFFFFF" strokeWidth={5} fill="none" />
      <Polygon points="96,172 264,172 286,214 74,214" fill="none" stroke="#FFFFFF" strokeWidth={3} />
      <Polygon points="40,172 320,172 380,290 -20,290" fill="none" stroke="#FFFFFF" strokeWidth={3} />
      <Path d="M112 290 Q180 250 248 290" stroke="#FFFFFF" strokeWidth={3} fill="none" />
      <Person x={180} y={196} s={0.6} body="#F0B429" top="#1E1415" />
      <Person x={104} y={268} s={0.95} body="#DD1721" top="#2B1B16" /><Person x={262} y={254} s={0.9} body="#FFFFFF" top="#2B1B16" />
      <Person x={60} y={356} s={1.5} body="#FFFFFF" top="#2B1B16" /><Person x={306} y={378} s={1.7} body="#DD1721" top="#2B1B16" />
      <Ellipse cx={184} cy={416} rx={30} ry={7} fill="#1F7A38" />
      <Circle cx={184} cy={386} r={28} fill="#FFFFFF" />
      <Polygon points="184,370 197,380 192,395 176,395 171,380" fill="#1E1415" />
      <Path d="M184 370 V358 M197 380 L209 376 M192 395 L200 406 M176 395 L168 406 M171 380 L159 376" stroke="#1E1415" strokeWidth={3} />
    </>);
    case 'market_walk': return (<>
      <Defs>
        <LinearGradient id="mk-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#F9C267" /><Stop offset="1" stopColor="#FCE6B4" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={480} fill="#E4C493" />
      <Polygon points="120,0 240,0 214,214 146,214" fill="url(#mk-sky)" />
      <Polygon points="0,0 120,0 146,214 146,268 0,400" fill="#CDA66B" /><Polygon points="360,0 240,0 214,214 214,268 360,400" fill="#D8B47A" />
      <Path d="M150 268 V216 Q180 192 210 216 V268Z" fill="#8A6A45" /><Path d="M158 268 V222 Q180 204 202 222 V268Z" fill="#F7DFA9" />
      <Polygon points="146,268 214,268 420,480 -60,480" fill="#C7AE8A" />
      {[0, 1, 2, 3, 4, 5].map((r) => {
        const y0 = 268 + r * r * 5.6 + r * 6, y1 = 268 + (r + 1) * (r + 1) * 5.6 + (r + 1) * 6;
        const edge = (y: number, t: number) => 146 + 68 * t + ((y - 268) / 212) * (-206 + 480 * t);
        return [0, 1, 2, 3, 4, 5].filter((c) => (c + r) % 2 === 0).map((c) => (
          <Polygon key={`${r}-${c}`} points={`${edge(y0, c / 6)},${y0} ${edge(y0, (c + 1) / 6)},${y0} ${edge(y1, (c + 1) / 6)},${y1} ${edge(y1, c / 6)},${y1}`} fill="#A98C66" />
        ));
      })}
      <Path d="M120 30 Q180 74 240 30" stroke="#5A3A22" strokeWidth={2} fill="none" /><Path d="M132 96 Q180 128 228 96" stroke="#5A3A22" strokeWidth={2} fill="none" />
      {[[150, 50], [180, 54], [210, 50], [160, 112], [200, 112]].map(([x, y], i) => (
        <G key={i}><Path d={`M${x - 7} ${y} h14 l-3 16 h-8Z`} fill={['#DD1721', '#F0B429', '#187A44', '#F0B429', '#DD1721'][i]} /><Circle cx={x} cy={y + 8} r={3} fill="#FFF6D8" /></G>
      ))}
      <Polygon points="0,150 118,188 118,196 0,162" fill="#6E4A2A" />
      {[[4, 106, 44, 44, '#C99A5E'], [52, 122, 38, 44, '#B98852'], [92, 142, 24, 38, '#C99A5E']].map(([x, y, w, hh, c], i) => (
        <G key={i}>
          <Rect x={x as number} y={y as number} width={w as number} height={hh as number} fill={c as string} stroke="#8A6234" strokeWidth={1.5} />
          <Rect x={(x as number) + 5} y={(y as number) + 8} width={(w as number) - 10} height={20} fill="#FFFFFF" />
          <Rect x={(x as number) + 8} y={(y as number) + 12} width={(w as number) - 18} height={4} rx={2} fill="#1E1415" />
          <Rect x={(x as number) + 8} y={(y as number) + 20} width={(w as number) - 24} height={3.5} rx={1.7} fill="#DD1721" />
        </G>
      ))}
      <Polygon points="0,196 112,232 112,250 0,230" fill="#DD1721" />
      {[0, 1, 2, 3].map((i) => <Polygon key={i} points={`${i * 30 + 8},${198.6 + i * 9.6} ${i * 30 + 22},${203 + i * 9.6} ${i * 30 + 22},${234 + i * 5.4} ${i * 30 + 8},${232 + i * 5.4}`} fill="#FFFFFF" />)}
      <Polygon points="360,140 248,192 248,212 360,176" fill="#187A44" />
      {[0, 1, 2, 3].map((i) => <Polygon key={i} points={`${352 - i * 30},${143.500 + i * 13.900} ${338 - i * 30},${150 + i * 13.900} ${338 - i * 30},${181 + i * 9.600} ${352 - i * 30},${178.500 + i * 9.600}`} fill="#FFFFFF" />)}
      <Polygon points="0,330 104,278 104,300 0,372" fill="#8A6A45" /><Polygon points="360,330 256,278 256,300 360,372" fill="#8A6A45" />
      {[[22, 308, '#DD1721'], [52, 294, '#F0B429'], [82, 280, '#7CB342']].map(([x, y, c], i) => <G key={i}><Ellipse cx={x as number} cy={(y as number) + 8} rx={15} ry={6} fill="#5A3A22" /><Path d={`M${(x as number) - 13} ${(y as number) + 6} Q${x} ${(y as number) - 20} ${(x as number) + 13} ${(y as number) + 6}Z`} fill={c as string} /></G>)}
      {[[338, 308, '#8D6E63'], [308, 294, '#E65100'], [278, 280, '#FDD835']].map(([x, y, c], i) => <G key={i}><Ellipse cx={x as number} cy={(y as number) + 8} rx={15} ry={6} fill="#5A3A22" /><Path d={`M${(x as number) - 13} ${(y as number) + 6} Q${x} ${(y as number) - 20} ${(x as number) + 13} ${(y as number) + 6}Z`} fill={c as string} /></G>)}
      <Person x={168} y={284} s={0.55} /><Person x={194} y={290} s={0.62} body="#1E1415" top="#1E1415" />
      <Person x={128} y={352} s={1.2} /><Person x={246} y={340} s={1.05} body="#1E1415" top="#1E1415" />
    </>);
    case 'photo_selfie': return (<>
      <Defs>
        <LinearGradient id="ps-bg" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#F7C873" /><Stop offset="1" stopColor="#F4E3B8" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={480} fill="#15171C" />
      <Rect x={30} y={44} width={300} height={330} rx={16} fill="url(#ps-bg)" />
      <Rect x={44} y={64} width={76} height={96} rx={4} fill="#BFE3F7" stroke="#FFFFFF" strokeWidth={5} />
      <Path d="M270 216 Q262 170 280 144 Q284 180 294 188 Q298 156 316 142 Q314 190 306 216Z" fill="#2E8B57" />
      <Path d="M262 214 H314 L308 256 H268Z" fill="#DD1721" />
      <G>
        <Face cx={180} cy={220} s={1.12} variant={v} />
      </G>
      <Rect x={30} y={352} width={300} height={22} fill="#15171C" />
      <Rect x={30} y={44} width={300} height={330} rx={16} fill="none" stroke="#15171C" strokeWidth={6} />
      {[130, 230].map((x) => <Line key={x} x1={x} y1={50} x2={x} y2={352} stroke="#FFFFFF" strokeWidth={1} opacity={0.35} />)}
      {[146, 250].map((y) => <Line key={y} x1={36} y1={y} x2={324} y2={y} stroke="#FFFFFF" strokeWidth={1} opacity={0.35} />)}
      <Circle cx={180} cy={22} r={5} fill="#2A2E36" />
      <Circle cx={180} cy={420} r={32} fill="none" stroke="#FFFFFF" strokeWidth={4} /><Circle cx={180} cy={420} r={25} fill="#FFFFFF" />
      <Rect x={50} y={398} width={44} height={44} rx={8} fill="#F7C873" stroke="#FFFFFF" strokeWidth={2.5} />
      <Circle cx={288} cy={420} r={22} fill="#2A2E36" />
      <Path d="M278 416 A11 11 0 0 1 298 414 M298 424 A11 11 0 0 1 278 426" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" />
      <Polygon points="300,408 300,418 291,414" fill="#FFFFFF" /><Polygon points="276,432 276,422 285,426" fill="#FFFFFF" />
    </>);
    case 'cockpit': return (<>
      <Defs>
        <LinearGradient id="cp-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#3F9BE8" /><Stop offset="1" stopColor="#D6EEFC" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={260} fill="url(#cp-sky)" />
      <Circle cx={258} cy={170} r={17} fill="#FFF6C8" /><Circle cx={258} cy={170} r={11} fill="#FFFFFF" />
      <Path d="M60 184 Q76 170 96 180 Q112 170 126 184 H64Z" fill="#FFFFFF" opacity={0.95} />
      <Path d="M0 196 Q90 176 180 190 Q270 176 360 196 V262 H0Z" fill="#C9B37E" />
      <Polygon points="168,196 192,196 250,262 110,262" fill="#4A4F57" />
      {[[202, 5, 2], [214, 8, 3], [230, 12, 5], [248, 14, 7]].map(([y, len, w], i) => <Rect key={i} x={180 - w / 2} y={y} width={w} height={len} fill="#FFFFFF" />)}
      <Line x1={168} y1={196} x2={110} y2={262} stroke="#FFFFFF" strokeWidth={2} /><Line x1={192} y1={196} x2={250} y2={262} stroke="#FFFFFF" strokeWidth={2} />
      {bars(132, 180, [96], 0, 5, '#1E6B3A', 0.8)}
      <Path d="M0 0 H360 V150 Q180 128 0 150Z" fill="#2B2F37" />
      <Rect x={70} y={76} width={220} height={54} rx={6} fill="#15181F" stroke="#4A505C" strokeWidth={2} />
      {[0, 1].map((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => (
        <G key={`o${r}${c}`}>
          <Rect x={82 + c * 29} y={83 + r * 24} width={18} height={5} rx={2.5} fill="#FFFFFF" opacity={0.9} />
          <Rect x={87 + c * 29} y={91 + r * 24} width={8} height={11} rx={3} fill={['#C9CED6', '#3DDC84', '#C9CED6', '#FFD54F', '#C9CED6', '#FF5C5C', '#C9CED6'][c]} />
        </G>
      )))}
      <Polygon points="0,0 34,0 22,262 0,262" fill="#2B2F37" /><Polygon points="360,0 326,0 338,262 360,262" fill="#2B2F37" />
      <Polygon points="172,132 188,132 186,252 174,252" fill="#353A43" />
      <Path d="M0 252 Q180 222 360 252 V480 H0Z" fill="#23262D" />
      <Path d="M0 252 Q180 222 360 252" stroke="#4A505C" strokeWidth={4} fill="none" />
      <Rect x={40} y={286} width={84} height={84} rx={6} fill="#0B0E14" />
      <Rect x={46} y={292} width={72} height={36} fill="#3F9BE8" /><Rect x={46} y={328} width={72} height={36} fill="#9A6B3F" />
      <Line x1={46} y1={328} x2={118} y2={328} stroke="#FFFFFF" strokeWidth={2} /><Path d="M62 328 H74 L82 336 L90 328 H102" stroke="#FFD54F" strokeWidth={3.5} fill="none" />
      <Rect x={138} y={286} width={84} height={84} rx={6} fill="#0B0E14" />
      <Circle cx={180} cy={328} r={30} fill="none" stroke="#3DDC84" strokeWidth={2} /><Circle cx={180} cy={328} r={16} fill="none" stroke="#3DDC84" strokeWidth={1.5} opacity={0.7} />
      <Polygon points="180,312 186,334 180,330 174,334" fill="#FFFFFF" /><Path d="M180 328 L204 306" stroke="#FF5CA8" strokeWidth={2.5} />
      <Rect x={236} y={286} width={84} height={84} rx={6} fill="#0B0E14" />
      {[0, 1].map((r) => [0, 1].map((c) => (
        <G key={`${r}${c}`}>
          <Circle cx={258 + c * 40} cy={308 + r * 40} r={15} fill="#15181F" stroke="#C9CED6" strokeWidth={2} />
          <Line x1={258 + c * 40} y1={308 + r * 40} x2={258 + c * 40 + [8, -6][c]} y2={308 + r * 40 - [8, 9][r]} stroke={r ? '#FFFFFF' : '#FF5C5C'} strokeWidth={2.5} strokeLinecap="round" />
        </G>
      )))}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => <Rect key={i} x={48 + i * 27.4} y={384} width={18} height={10} rx={2.5} fill={['#3DDC84', '#C9CED6', '#C9CED6', '#FFD54F', '#C9CED6'][i % 5]} />)}
      <Rect x={150} y={404} width={60} height={76} rx={8} fill="#15181F" />
      <Rect x={162} y={412} width={12} height={46} rx={5} fill="#C9CED6" /><Rect x={186} y={424} width={12} height={46} rx={5} fill="#C9CED6" />
      <Path d="M40 480 V446 Q40 424 62 424 H112 Q122 424 122 436 V446" stroke="#0B0E14" strokeWidth={14} fill="none" strokeLinecap="round" />
      <Path d="M320 480 V446 Q320 424 298 424 H248 Q238 424 238 436 V446" stroke="#0B0E14" strokeWidth={14} fill="none" strokeLinecap="round" />
    </>);
    case 'kitchen': return (<>
      <Rect x={0} y={0} width={360} height={230} fill="#F4EBDD" />
      <Rect x={0} y={132} width={360} height={86} fill="#DCEAEC" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => <Line key={i} x1={i * 32 + 4} y1={132} x2={i * 32 + 4} y2={218} stroke="#FFFFFF" strokeWidth={2} />)}
      <Line x1={0} y1={160} x2={360} y2={160} stroke="#FFFFFF" strokeWidth={2} /><Line x1={0} y1={189} x2={360} y2={189} stroke="#FFFFFF" strokeWidth={2} />
      <Rect x={238} y={18} width={104} height={100} rx={4} fill="#BFE3F7" stroke="#FFFFFF" strokeWidth={6} />
      <Circle cx={292} cy={58} r={17} fill="#FFF3B0" /><Circle cx={292} cy={58} r={11} fill="#FFFFFF" />
      <Path d="M241 104 Q270 88 300 100 Q322 92 339 102 V115 H241Z" fill="#E8C48A" />
      <Line x1={290} y1={18} x2={290} y2={118} stroke="#FFFFFF" strokeWidth={4} />
      <Rect x={0} y={12} width={96} height={104} fill="#A9774D" />
      <Rect x={5} y={18} width={41} height={92} rx={3} fill="#C08A5C" /><Rect x={50} y={18} width={41} height={92} rx={3} fill="#C08A5C" />
      <Rect x={38} y={56} width={4} height={18} rx={2} fill="#F4EBDD" /><Rect x={54} y={56} width={4} height={18} rx={2} fill="#F4EBDD" />
      <Rect x={102} y={12} width={124} height={104} fill="#8E6537" />
      <Rect x={106} y={16} width={116} height={46} fill="#F7EEDC" /><Rect x={106} y={66} width={116} height={46} fill="#F7EEDC" />
      {[0, 1, 2, 3].map((i) => (
        <G key={i}>
          <Rect x={111 + i * 28} y={28} width={22} height={34} rx={4} fill={['#E0B24A', '#B3262B', '#7CB342', '#8D6E63'][i]} />
          <Rect x={113 + i * 28} y={22} width={18} height={8} rx={2} fill="#5A3A22" />
          <Rect x={113 + i * 28} y={38} width={18} height={15} fill="#FFFFFF" />
          <Rect x={115 + i * 28} y={41} width={14} height={3} rx={1.5} fill="#1E1415" /><Rect x={115 + i * 28} y={47} width={9} height={2.6} rx={1.3} fill="#DD1721" />
        </G>
      ))}
      {[0, 1, 2].map((i) => (
        <G key={i}>
          <Rect x={112 + i * 38} y={76} width={30} height={36} rx={3} fill={['#FFFFFF', '#F0B429', '#5C9CCB'][i]} stroke="#D2C7B1" strokeWidth={1.5} />
          <Rect x={116 + i * 38} y={83} width={22} height={4.5} rx={2} fill="#1E1415" /><Rect x={116 + i * 38} y={92} width={16} height={3.5} rx={1.7} fill="#3E3A36" /><Rect x={116 + i * 38} y={100} width={19} height={3.5} rx={1.7} fill="#3E3A36" />
        </G>
      ))}
      <Rect x={0} y={218} width={360} height={262} fill="#EDE6D8" /><Rect x={0} y={218} width={360} height={7} fill="#D2C7B1" />
      <Polygon points="92,234 268,234 290,322 70,322" fill="#22262E" />
      <Ellipse cx={138} cy={266} rx={34} ry={11} fill="none" stroke="#5A606C" strokeWidth={4} /><Ellipse cx={224} cy={266} rx={34} ry={11} fill="none" stroke="#5A606C" strokeWidth={4} />
      {[120, 132, 144, 156].map((x) => <Polygon key={x} points={`${x - 5},268 ${x},256 ${x + 5},268`} fill="#4FC3F7" />)}
      <Path d="M108 262 V220 H168 V262 Q138 274 108 262Z" fill="#C9CED6" />
      <Ellipse cx={138} cy={220} rx={32} ry={8} fill="#AEB4BE" /><Rect x={132} y={207} width={12} height={8} rx={3} fill="#1E1415" />
      <Rect x={96} y={230} width={14} height={7} rx={3} fill="#1E1415" /><Rect x={166} y={230} width={14} height={7} rx={3} fill="#1E1415" />
      <Path d="M124 200 Q114 186 126 174 Q136 164 126 150 M150 200 Q142 188 152 176 Q160 166 152 154" stroke="#FFFFFF" strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.75} />
      <G transform="translate(-74 -28)">
        <Path d="M286 296 Q274 270 290 252 L286 240 H306 L302 252 Q322 268 310 296Z" fill="#E0B24A" />
        <Path d="M290 252 Q270 250 268 236" stroke="#E0B24A" strokeWidth={5} fill="none" strokeLinecap="round" />
        <Path d="M308 262 Q326 266 322 284" stroke="#C4952F" strokeWidth={4} fill="none" />
      </G>
      {[122, 158, 202, 238].map((x) => <Circle key={x} cx={x} cy={308} r={6} fill="#C9CED6" />)}
      <Rect x={4} y={246} width={64} height={54} rx={6} fill="#C99A5E" transform="rotate(-6 36 273)" />
      <Circle cx={26} cy={266} r={11} fill="#DD1721" /><Circle cx={46} cy={280} r={10} fill="#E53935" /><Rect x={22} y={284} width={30} height={9} rx={4.5} fill="#7CB342" transform="rotate(-20 37 288)" />
      <Path d="M24 258 l4 4 l4 -4" stroke="#2E8B57" strokeWidth={3} fill="none" />
      <Ellipse cx={320} cy={276} rx={32} ry={11} fill="#FFFFFF" stroke="#D2C7B1" strokeWidth={2} />
      {[[306, 272], [320, 270], [334, 273], [313, 278], [328, 279]].map(([x, y], i) => <Ellipse key={i} cx={x} cy={y} rx={7} ry={4} fill="#5A3A22" />)}
      <Path d="M34 480 Q40 396 86 376 L104 382 L104 480Z" fill="#D9A47C" /><Path d="M326 480 Q320 396 274 376 L256 382 L256 480Z" fill="#D9A47C" />
      <Rect x={80} y={338} width={200} height={156} rx={8} fill="#FFFBF0" stroke="#D8C9A6" strokeWidth={2} />
      <Rect x={80} y={338} width={200} height={30} rx={8} fill="#187A44" />
      {bars(98, 349, [96], 0, 8, '#FFFFFF')}
      <Circle cx={244} cy={404} r={24} fill="#F0B429" /><Circle cx={244} cy={404} r={15} fill="#E0B24A" /><Circle cx={238} cy={400} r={4} fill="#B3262B" /><Circle cx={250} cy={408} r={4} fill="#7CB342" />
      {[0, 1, 2, 3].map((i) => (
        <G key={i}>
          <Circle cx={98} cy={385 + i * 15} r={3.4} fill="#DD1721" />
          <Rect x={108} y={382 + i * 15} width={[88, 70, 96, 64][i]} height={5} rx={2.5} fill="#2A211B" />
        </G>
      ))}
      {bars(94, 446, [170, 150, 160], 11, 4.4, '#6B6256')}
      <Path d="M68 450 Q62 408 82 394 Q94 394 94 410 L92 460Z" fill="#E2AE86" /><Path d="M292 450 Q298 408 278 394 Q266 394 266 410 L268 460Z" fill="#E2AE86" />
    </>);
    case 'supermarket': {
      const L0 = [34, 128, 222, 316], L1 = [90, 128, 166, 204];
      const ly = (i: number, x: number) => L0[i] + ((L1[i] - L0[i]) * x) / 112;
      const shelf = (flip: boolean) => {
        const X = (x: number) => (flip ? 360 - x : x);
        const cols = flip ? ['#187A44', '#F0B429', '#5C9CCB', '#DD1721', '#8D6E63'] : ['#DD1721', '#F0B429', '#4FA3E0', '#7CB342', '#E65100'];
        return (
          <G>
            <Polygon points={`${X(0)},0 ${X(112)},66 ${X(112)},226 ${X(0)},420`} fill={flip ? '#D3DBE2' : '#C8D2DA'} />
            {[0, 1, 2].map((i) => [0, 1, 2, 3, 4].map((c) => {
              const x0 = 3 + c * 22, x1 = x0 + 18, t = (x: number) => ly(i + 1, x) - (ly(i + 1, x) - ly(i, x)) * 0.72;
              return (
                <G key={`${i}-${c}`}>
                  <Polygon points={`${X(x0)},${t(x0)} ${X(x1)},${t(x1)} ${X(x1)},${ly(i + 1, x1) - 2} ${X(x0)},${ly(i + 1, x0) - 2}`} fill={cols[(c + i * 2) % 5]} />
                  <Polygon points={`${X(x0 + 3)},${t(x0 + 3) + (ly(i + 1, x0) - t(x0)) * 0.28} ${X(x1 - 3)},${t(x1 - 3) + (ly(i + 1, x1) - t(x1)) * 0.28} ${X(x1 - 3)},${t(x1 - 3) + (ly(i + 1, x1) - t(x1)) * 0.6} ${X(x0 + 3)},${t(x0 + 3) + (ly(i + 1, x0) - t(x0)) * 0.6}`} fill="#FFFFFF" opacity={0.92} />
                </G>
              );
            }))}
            {[0, 1, 2, 3].map((i) => <Polygon key={i} points={`${X(0)},${ly(i, 0) - 3} ${X(112)},${ly(i, 112) - 2} ${X(112)},${ly(i, 112) + 3} ${X(0)},${ly(i, 0) + 6}`} fill="#F4F6F8" />)}
            {[1, 2, 3].map((i) => [0, 1, 2].map((c) => <Rect key={`p${i}-${c}`} x={X(10 + c * 38) - 7} y={ly(i, 10 + c * 38) - 2} width={14} height={7 - i * 0.6} rx={1.5} fill="#FFD54F" />))}
          </G>
        );
      };
      return (<>
        <Rect x={0} y={0} width={360} height={480} fill="#EEF1F4" />
        <Polygon points="0,0 360,0 248,66 112,66" fill="#DDE3E8" />
        <Rect x={146} y={10} width={68} height={10} rx={3} fill="#FFFFFF" /><Rect x={158} y={36} width={44} height={7} rx={3} fill="#FFFFFF" /><Rect x={166} y={54} width={28} height={5} rx={2} fill="#FFFFFF" />
        <Rect x={112} y={66} width={136} height={160} fill="#F7F3E8" />
        <Rect x={120} y={136} width={120} height={90} fill="#C9E4F2" stroke="#8C949F" strokeWidth={3} />
        {[160, 200].map((x) => <Line key={x} x1={x} y1={136} x2={x} y2={226} stroke="#8C949F" strokeWidth={3} />)}
        {[0, 1, 2].map((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => <Rect key={`${r}-${c}`} x={124 + c * 14.4} y={146 + r * 26} width={10} height={17} rx={2} fill={['#FFFFFF', '#F0B429', '#DD1721', '#7CB342'][(c + r) % 4]} />))}
        <Line x1={140} y1={66} x2={140} y2={80} stroke="#8C949F" strokeWidth={2} /><Line x1={220} y1={66} x2={220} y2={80} stroke="#8C949F" strokeWidth={2} />
        <Rect x={124} y={80} width={112} height={44} rx={4} fill="#187A44" stroke="#FFFFFF" strokeWidth={2.5} />
        <Circle cx={144} cy={102} r={12} fill="#FFFFFF" /><Rect x={139} y={99.5} width={10} height={5} rx={2.5} fill="#187A44" />
        {bars(164, 91, [62, 44, 54], 9, 5, '#FFFFFF')}
        <Polygon points="112,226 248,226 430,480 -70,480" fill="#E4DFD2" />
        <Polygon points="168,226 192,226 216,480 144,480" fill="#F3EFE6" />
        {shelf(false)}
        {shelf(true)}
        <Person x={164} y={252} s={0.62} /><Person x={206} y={268} s={0.8} body="#1E1415" top="#1E1415" />
        <Rect x={212} y={258} width={22} height={16} rx={3} fill="none" stroke="#8C949F" strokeWidth={2.5} />
        <Polygon points="56,400 304,400 286,480 74,480" fill="none" stroke="#9AA1A9" strokeWidth={4} />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <Line key={i} x1={86 + i * 31.4} y1={400} x2={96 + i * 28} y2={480} stroke="#9AA1A9" strokeWidth={2.5} />)}
        <Line x1={62} y1={432} x2={298} y2={432} stroke="#9AA1A9" strokeWidth={2.5} /><Line x1={68} y1={460} x2={292} y2={460} stroke="#9AA1A9" strokeWidth={2.5} />
        <Rect x={30} y={390} width={300} height={15} rx={7.5} fill="#DD1721" />
        <Path d="M40 480 Q46 396 90 372 L108 378 L108 480Z" fill="#D9A47C" /><Path d="M320 480 Q314 396 270 372 L252 378 L252 480Z" fill="#D9A47C" />
        <Rect x={104} y={300} width={152} height={176} rx={6} fill="#FFFFFF" stroke="#D5DEE5" strokeWidth={2} />
        <Rect x={104} y={300} width={152} height={40} rx={6} fill="#F0B429" />
        <Circle cx={130} cy={320} r={13} fill="#FFFFFF" /><Circle cx={130} cy={320} r={7} fill="#DD1721" />
        {bars(152, 311, [86, 60], 12, 7, '#1E1415')}
        <Rect x={114} y={350} width={132} height={86} rx={3} fill="none" stroke="#1E1415" strokeWidth={2} />
        <Rect x={114} y={350} width={132} height={13} fill="#1E1415" />
        {[0, 1, 2, 3, 4].map((i) => (
          <G key={i}>
            <Rect x={120} y={369 + i * 13} width={[62, 48, 70, 54, 60][i]} height={4.4} rx={2.2} fill="#2A3140" />
            <Rect x={212} y={369 + i * 13} width={[26, 20, 28, 18, 24][i]} height={4.4} rx={2.2} fill="#2A3140" />
            <Line x1={114} y1={378.5 + i * 13} x2={246} y2={378.5 + i * 13} stroke="#B7BDC6" strokeWidth={1} />
          </G>
        ))}
        {bars(116, 444, [128, 112, 120], 9, 3.6, '#6B7280')}
        <Path d="M92 444 Q86 402 106 388 Q118 388 118 404 L116 454Z" fill="#E2AE86" /><Path d="M268 444 Q274 402 254 388 Q242 388 242 404 L244 454Z" fill="#E2AE86" />
      </>);
    }
    case 'tv_majlis': return (<>
      <Defs>
        <LinearGradient id="tv-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#3FA9F0" /><Stop offset="1" stopColor="#FCE6B4" /></LinearGradient>
        <RadialGradient id="tv-lamp" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFE2A0" stopOpacity="0.9" /><Stop offset="1" stopColor="#FFE2A0" stopOpacity="0" /></RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={240} fill="#E6D3B0" />
      <Rect x={56} y={36} width={248} height={186} rx={6} fill="#D9C39A" />
      {[[26, 86], [334, 86]].map(([x, y], i) => (
        <G key={i}>
          <Circle cx={x} cy={y} r={46} fill="url(#tv-lamp)" />
          <Path d={`M${x - 12} ${y - 14} H${x + 12} L${x + 8} ${y + 14} H${x - 8}Z`} fill="#F7C95A" stroke="#8A6A2E" strokeWidth={2.5} />
          <Rect x={x - 3} y={y + 14} width={6} height={14} fill="#8A6A2E" />
        </G>
      ))}
      <Rect x={76} y={62} width={208} height={128} rx={6} fill="#15171C" />
      <Rect x={84} y={70} width={192} height={112} fill="url(#tv-sky)" />
      <Circle cx={236} cy={104} r={15} fill="#FFF3B0" />
      <Path d="M84 152 Q130 122 176 142 Q220 118 276 146 V182 H84Z" fill="#E8B76A" />
      <Path d="M84 166 Q150 146 210 160 Q250 150 276 160 V182 H84Z" fill="#D19A4E" />
      <Palm x={120} y={160} s={0.5} />
      <Path d="M186 150 q4 -12 12 -8 l6 -8 l2 9 q8 0 10 8 l-4 0 l0 9 h-4 l-1 -8 h-12 l-1 8 h-4 l0 -10Z" fill="#6E4A2A" />
      <Rect x={84} y={160} width={192} height={22} fill="#000000" opacity={0.55} />
      {bars(104, 165, [152], 0, 4.6, '#FFFFFF')}{bars(126, 174, [108], 0, 4.6, '#FFFFFF')}
      <Rect x={92} y={76} width={34} height={12} rx={3} fill="#DD1721" />{bars(97, 80, [24], 0, 4, '#FFFFFF')}
      <Circle cx={262} cy={84} r={8} fill="#FFFFFF" opacity={0.85} />
      <Rect x={60} y={196} width={240} height={28} rx={3} fill="#8A6A45" /><Rect x={60} y={196} width={240} height={6} rx={3} fill="#A8845A" />
      <Rect x={150} y={206} width={60} height={11} rx={2} fill="#22262E" /><Circle cx={202} cy={211.5} r={2} fill="#3DDC84" />
      <Path d="M84 196 Q78 176 86 164 Q90 180 94 182 Q96 168 104 162 Q104 182 100 196Z" fill="#2E8B57" />
      <Rect x={0} y={236} width={360} height={244} fill="#C9A26B" />
      <Polygon points="70,246 290,246 380,480 -20,480" fill="#B3262B" />
      <Polygon points="86,256 274,256 350,468 10,468" fill="none" stroke="#F2E3C6" strokeWidth={3} />
      {[0, 1, 2, 3].map((i) => <Polygon key={i} points={`${180},${272 + i * 46 + i * i * 4} ${180 + 22 + i * 10},${290 + i * 46 + i * i * 4} ${180},${308 + i * 46 + i * i * 4} ${180 - 22 - i * 10},${290 + i * 46 + i * i * 4}`} fill="#F2E3C6" opacity={i % 2 ? 0.45 : 0.85} />)}
      <Polygon points="0,214 64,222 92,348 0,400" fill="#8E1B20" /><Polygon points="0,196 58,206 64,222 0,214" fill="#B3262B" />
      <Polygon points="360,214 296,222 268,348 360,400" fill="#8E1B20" /><Polygon points="360,196 302,206 296,222 360,214" fill="#B3262B" />
      {[0, 1, 2].map((i) => <Polygon key={i} points={`${6 + i * 18},${218 + i * 3} ${16 + i * 18},${208 + i * 3} ${26 + i * 18},${220 + i * 3} ${16 + i * 18},${232 + i * 3}`} fill="#FFFFFF" opacity={0.9} />)}
      {[0, 1, 2].map((i) => <Polygon key={i} points={`${354 - i * 18},${218 + i * 3} ${344 - i * 18},${208 + i * 3} ${334 - i * 18},${220 + i * 3} ${344 - i * 18},${232 + i * 3}`} fill="#FFFFFF" opacity={0.9} />)}
      <Person x={50} y={376} s={2.1} /><Person x={110} y={352} s={1.3} body="#4FA3E0" top="#2B1B16" />
      <Person x={310} y={378} s={2.05} body="#1E1415" top="#1E1415" /><Person x={252} y={352} s={1.25} body="#F0B429" top="#2B1B16" />
      <Ellipse cx={180} cy={312} rx={58} ry={16} fill="#7A5A32" /><Ellipse cx={180} cy={308} rx={58} ry={16} fill="#9A7444" />
      <G transform="translate(-134 4) scale(1)">
        <Path d="M286 296 Q274 270 290 252 L286 240 H306 L302 252 Q322 268 310 296Z" fill="#E0B24A" />
        <Path d="M290 252 Q270 250 268 236" stroke="#E0B24A" strokeWidth={5} fill="none" strokeLinecap="round" />
      </G>
      <Path d="M192 298 h13 l-2 10 h-9Z" fill="#FFFFFF" /><Path d="M210 304 h13 l-2 10 h-9Z" fill="#FFFFFF" />
      <Ellipse cx={136} cy={306} rx={15} ry={5} fill="#FFFFFF" /><Ellipse cx={132} cy={304} rx={5} ry={3} fill="#5A3A22" /><Ellipse cx={140} cy={305} rx={5} ry={3} fill="#5A3A22" />
      <Path d="M206 480 Q200 430 226 404 L244 412 L262 480Z" fill="#D9A47C" />
      <Rect x={136} y={352} width={88} height={140} rx={16} fill="#22262E" stroke="#3A3F49" strokeWidth={2} />
      <Circle cx={156} cy={372} r={8} fill="#DD1721" />{bars(176, 368, [34], 0, 5, '#FFFFFF', 0.9)}
      <Circle cx={180} cy={410} r={21} fill="#3A3F49" /><Circle cx={180} cy={410} r={9} fill="#C9CED6" />
      <Polygon points="180,392 185,399 175,399" fill="#FFFFFF" /><Polygon points="180,428 185,421 175,421" fill="#FFFFFF" /><Polygon points="162,410 169,405 169,415" fill="#FFFFFF" /><Polygon points="198,410 191,405 191,415" fill="#FFFFFF" />
      {[0, 1].map((r) => [0, 1, 2].map((c) => (
        <G key={`${r}${c}`}>
          <Rect x={147 + c * 24} y={442 + r * 20} width={18} height={12} rx={4} fill="#4A505C" />
          <Rect x={151 + c * 24} y={446.5 + r * 20} width={10} height={3} rx={1.5} fill="#FFFFFF" />
        </G>
      )))}
      <Path d="M226 440 Q238 400 226 388 Q214 388 214 406 L216 456Z" fill="#E2AE86" />
    </>);
    case 'airport': return (<>
      <Defs>
        <LinearGradient id="ap-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#58B4EE" /><Stop offset="1" stopColor="#E3F3FC" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={260} fill="#E8EDF2" />
      <Polygon points="0,0 360,0 360,30 180,14 0,30" fill="#CBD5DE" />
      <Rect x={0} y={146} width={360} height={98} fill="url(#ap-sky)" />
      <Circle cx={258} cy={176} r={17} fill="#FFF3B0" /><Circle cx={258} cy={176} r={11} fill="#FFFFFF" />
      <Rect x={0} y={226} width={360} height={18} fill="#C9B37E" />
      <Path d="M30 226 Q34 210 60 206 H150 Q176 208 186 222 L150 228 H40Z" fill="#FFFFFF" />
      <Polygon points="44,208 30,172 46,172 70,206" fill="#187A44" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <Rect key={i} x={76 + i * 11} y={211} width={6} height={5} rx={1.5} fill="#5C9CCB" />)}
      <Polygon points="104,222 150,222 128,234 96,234" fill="#C9CED6" />
      <Path d="M300 168 Q308 160 320 164 Q330 158 338 168Z" fill="#FFFFFF" opacity={0.95} />
      {[0, 72, 144, 216, 288, 356].map((x) => <Rect key={x} x={x} y={146} width={4} height={98} fill="#8C949F" />)}
      <Rect x={0} y={142} width={360} height={6} fill="#8C949F" />
      <Rect x={96} y={14} width={5} height={22} fill="#8C949F" /><Rect x={259} y={14} width={5} height={22} fill="#8C949F" />
      <Rect x={50} y={32} width={260} height={106} rx={6} fill="#0B1220" stroke="#4A505C" strokeWidth={2} />
      <Rect x={56} y={38} width={248} height={15} rx={2} fill="#F0B429" />
      <Path d="M64 49 l9 -7 l3 1 l-5 6 l7 -1 l2 -3 l2 0 l-1 6Z" fill="#0B1220" />{bars(92, 42.5, [70], 0, 6, '#0B1220')}{bars(250, 42.5, [44], 0, 6, '#0B1220')}
      {[0, 1, 2, 3, 4].map((i) => (
        <G key={i}>
          <Rect x={56} y={57 + i * 15.6} width={248} height={13} fill={i % 2 ? '#111A2C' : '#16223A'} />
          <Rect x={62} y={61 + i * 15.6} width={26} height={5} rx={2.5} fill="#FFFFFF" />
          <Rect x={98} y={61 + i * 15.6} width={[74, 58, 86, 64, 70][i]} height={5} rx={2.5} fill="#FFFFFF" />
          <Rect x={198} y={61 + i * 15.6} width={18} height={5} rx={2.5} fill="#FFD54F" />
          <Rect x={230} y={59.5 + i * 15.6} width={[62, 50, 62, 56, 50][i]} height={8} rx={4} fill={['#3DDC84', '#FFD54F', '#3DDC84', '#FF5C5C', '#3DDC84'][i]} />
        </G>
      ))}
      <Rect x={0} y={244} width={360} height={236} fill="#D5DCE3" />
      <Polygon points="120,244 240,244 300,480 60,480" fill="#E4E9EE" opacity={0.8} />
      {[[20, '#1E5FA8'], [138, '#1E5FA8'], [256, '#1E5FA8']].map(([x, c], i) => (
        <G key={i}>
          <Rect x={(x as number) + 22} y={206} width={40} height={24} rx={3} fill="#15181F" /><Rect x={(x as number) + 26} y={210} width={32} height={16} fill="#BFE0F5" />
          <Rect x={(x as number) + 31} y={215} width={22} height={5} rx={2.5} fill="#1E5FA8" />
          <Rect x={x as number} y={234} width={84} height={52} rx={4} fill={c as string} /><Rect x={x as number} y={234} width={84} height={9} rx={3} fill="#FFFFFF" />
          <Rect x={(x as number) + 26} y={256} width={32} height={8} rx={4} fill="#FFFFFF" opacity={0.9} />
        </G>
      ))}
      <Person x={84} y={332} s={1.2} /><Rect x={102} y={300} width={22} height={32} rx={4} fill="#DD1721" /><Line x1={108} y1={300} x2={108} y2={284} stroke="#3A3F49" strokeWidth={2.5} /><Line x1={118} y1={300} x2={118} y2={284} stroke="#3A3F49" strokeWidth={2.5} />
      <Person x={278} y={340} s={1.3} body="#1E1415" top="#1E1415" /><Person x={250} y={334} s={0.8} body="#F0B429" top="#2B1B16" />
      <Rect x={298} y={306} width={26} height={36} rx={4} fill="#1E5FA8" /><Line x1={311} y1={306} x2={311} y2={288} stroke="#3A3F49" strokeWidth={2.5} />
      <Person x={186} y={302} s={0.7} body="#3E4A56" top="#2B1B16" />
      <Path d="M30 480 Q36 400 82 378 L100 384 L100 480Z" fill="#D9A47C" /><Path d="M330 480 Q324 404 280 384 L262 390 L262 480Z" fill="#D9A47C" />
      <Rect x={196} y={348} width={106} height={140} rx={8} fill="#14532D" transform="rotate(9 249 418)" />
      <G transform="rotate(9 249 418)"><Rect x={226} y={370} width={46} height={5} rx={2.5} fill="#E0B24A" /><Circle cx={249} cy={402} r={13} fill="none" stroke="#E0B24A" strokeWidth={2.5} /><Rect x={232} y={428} width={34} height={4} rx={2} fill="#E0B24A" /></G>
      <G transform="rotate(-5 170 408)">
        <Rect x={54} y={358} width={236} height={104} rx={8} fill="#FFFFFF" stroke="#C8D2DA" strokeWidth={2} />
        <Rect x={54} y={358} width={236} height={24} rx={8} fill="#1E5FA8" />
        <Path d="M66 376 l11 -9 l4 1 l-6 8 l9 -1 l3 -4 l3 0 l-2 8Z" fill="#FFFFFF" />{bars(100, 366, [78], 0, 7, '#FFFFFF')}
        <Line x1={222} y1={358} x2={222} y2={462} stroke="#8C949F" strokeWidth={2} strokeDasharray="5 4" />
        {bars(66, 392, [40], 0, 4, '#8C949F')}{bars(66, 400, [92], 0, 9, '#1E1415')}
        {bars(66, 420, [26], 0, 4, '#8C949F')}{bars(66, 428, [34], 0, 8, '#1E1415')}
        {bars(116, 420, [26], 0, 4, '#8C949F')}{bars(116, 428, [28], 0, 8, '#DD1721')}
        {bars(166, 420, [26], 0, 4, '#8C949F')}{bars(166, 428, [38], 0, 8, '#1E1415')}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((i) => <Rect key={i} x={66 + i * 8} y={444} width={[2, 4, 1.5, 3, 5, 2, 1.5, 4, 3, 2, 5, 1.5, 3, 4, 2, 3, 1.5, 4][i]} height={12} fill="#1E1415" />)}
        {bars(230, 392, [50, 38], 14, 6, '#1E1415')}{bars(230, 428, [28], 0, 8, '#DD1721')}{bars(230, 446, [46], 0, 4, '#8C949F')}
      </G>
      <Path d="M70 452 Q62 412 82 398 Q94 398 94 414 L92 464Z" fill="#E2AE86" />
    </>);
    case 'gym': return (<>
      <Defs>
        <LinearGradient id="gy-mir" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#E6F1F7" /><Stop offset="1" stopColor="#B9D3E2" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={200} fill="#E9EDF1" />
      <Rect x={0} y={0} width={360} height={30} fill="#2A2E36" /><Rect x={0} y={30} width={360} height={5} fill="#DD1721" />
      {[90, 180, 270].map((x) => <Ellipse key={x} cx={x} cy={22} rx={16} ry={5} fill="#FFF6D8" />)}
      <Rect x={14} y={44} width={238} height={156} rx={3} fill="url(#gy-mir)" stroke="#8C949F" strokeWidth={3} />
      <Polygon points="20,48 76,48 20,124" fill="#FFFFFF" opacity={0.55} />
      <G opacity={0.6}><Person x={226} y={196} s={0.8} body="#DD1721" top="#2B1B16" /><Rect x={30} y={150} width={36} height={6} rx={3} fill="#3A3F49" /><Rect x={26} y={142} width={8} height={22} rx={3} fill="#3A3F49" /><Rect x={62} y={142} width={8} height={22} rx={3} fill="#3A3F49" /></G>
      <Face cx={134} cy={118} s={0.85} variant={v} />
      <Polygon points="204,196 248,110 248,160 228,196" fill="#FFFFFF" opacity={0.3} />
      <Rect x={14} y={44} width={238} height={156} rx={3} fill="none" stroke="#8C949F" strokeWidth={3} />
      <Rect x={264} y={50} width={86} height={62} rx={5} fill="#15181F" />
      <Rect x={269} y={55} width={76} height={52} fill="#0E2A3A" />
      {bars(275, 61, [46], 0, 5, '#FFFFFF')}
      {[0, 1, 2, 3, 4].map((i) => <Rect key={i} x={276 + i * 13} y={101 - [12, 20, 16, 26, 30][i]} width={8} height={[12, 20, 16, 26, 30][i]} fill={i === 4 ? '#DD1721' : '#3DDC84'} />)}
      <Circle cx={307} cy={152} r={18} fill="#FFFFFF" stroke="#1E1415" strokeWidth={3.5} /><Path d="M307 152 V140 M307 152 L315 156" stroke="#1E1415" strokeWidth={3} strokeLinecap="round" />
      <Rect x={0} y={196} width={360} height={284} fill="#3A3F49" />
      <Rect x={0} y={196} width={360} height={6} fill="#22262E" />
      {[0, 1, 2, 3].map((i) => <Line key={i} x1={150 + i * 20} y1={202} x2={-40 + i * 146} y2={480} stroke="#4A505C" strokeWidth={2} />)}
      <Rect x={16} y={206} width={128} height={7} rx={3} fill="#15181F" /><Rect x={16} y={238} width={128} height={7} rx={3} fill="#15181F" />
      <Rect x={20} y={196} width={7} height={76} fill="#15181F" /><Rect x={133} y={196} width={7} height={76} fill="#15181F" />
      {[0, 1].map((r) => [0, 1, 2, 3].map((c) => (
        <G key={`${r}${c}`}>
          <Rect x={34 + c * 26} y={198 + r * 32} width={18} height={5} fill="#C9CED6" />
          <Rect x={30 + c * 26} y={192 + r * 32} width={7} height={16} rx={2} fill={r ? '#1E1415' : '#DD1721'} /><Rect x={49 + c * 26} y={192 + r * 32} width={7} height={16} rx={2} fill={r ? '#1E1415' : '#DD1721'} />
        </G>
      )))}
      <Polygon points="196,246 290,246 300,266 186,266" fill="#DD1721" /><Rect x={200} y={266} width={8} height={26} fill="#15181F" /><Rect x={278} y={266} width={8} height={26} fill="#15181F" />
      <Person x={318} y={300} s={1.35} body="#F0B429" top="#2B1B16" />
      <Line x1={282} y1={236} x2={350} y2={236} stroke="#C9CED6" strokeWidth={5} strokeLinecap="round" />
      <Rect x={276} y={222} width={9} height={28} rx={3} fill="#15181F" /><Rect x={347} y={222} width={9} height={28} rx={3} fill="#15181F" />
      <Person x={172} y={252} s={0.75} body="#FFFFFF" top="#2B1B16" />
      {[[70, 312, 15], [104, 318, 12]].map(([x, y, r], i) => (
        <G key={i}><Path d={`M${x - r * 0.6} ${y - r * 0.6} Q${x} ${y - r * 2.2} ${x + r * 0.6} ${y - r * 0.6}`} stroke="#15181F" strokeWidth={5} fill="none" /><Circle cx={x} cy={y} r={r} fill="#15181F" /><Circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.28} fill="#DD1721" /></G>
      ))}
      <Path d="M26 480 V400 Q26 366 60 356" stroke="#15181F" strokeWidth={16} fill="none" strokeLinecap="round" />
      <Path d="M334 480 V400 Q334 366 300 356" stroke="#15181F" strokeWidth={16} fill="none" strokeLinecap="round" />
      <Polygon points="64,344 296,344 312,480 48,480" fill="#15181F" />
      <Rect x={84} y={356} width={192} height={88} rx={8} fill="#0E2A3A" stroke="#3A3F49" strokeWidth={2} />
      {bars(96, 366, [34], 0, 4.5, '#8FD3F4')}
      <Rect x={96} y={378} width={15} height={32} rx={4} fill="#FFFFFF" /><Rect x={116} y={398} width={6} height={6} rx={3} fill="#FFFFFF" /><Rect x={127} y={378} width={15} height={32} rx={4} fill="#FFFFFF" />
      <Rect x={100.5} y={384} width={6} height={20} rx={3} fill="#0E2A3A" /><Rect x={131.5} y={384} width={6} height={9} rx={3} fill="#0E2A3A" />
      {bars(96, 420, [46], 0, 5, '#3DDC84')}
      <Path d="M168 374 q6 -8 12 0 q6 -8 12 0 q0 8 -12 16 q-12 -8 -12 -16Z" fill="#FF5C5C" />{bars(198, 376, [26], 0, 6, '#FFFFFF')}{bars(198, 387, [16], 0, 4, '#8FD3F4')}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => <Rect key={i} x={166 + i * 10} y={434 - [8, 12, 18, 14, 22, 26, 20, 28, 16, 10][i]} width={6.5} height={[8, 12, 18, 14, 22, 26, 20, 28, 16, 10][i]} rx={1.5} fill={i < 6 ? '#3DDC84' : '#4A6A7A'} />)}
      <Circle cx={180} cy={462} r={11} fill="#DD1721" /><Rect x={96} y={454} width={50} height={16} rx={8} fill="#3DDC84" /><Rect x={214} y={454} width={50} height={16} rx={8} fill="#4A505C" />
      {bars(108, 460, [26], 0, 4, '#0E2A3A')}{bars(226, 460, [26], 0, 4, '#FFFFFF')}
    </>);
    case 'desert_camp': return (<>
      <Defs>
        <LinearGradient id="dc-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#070B1E" /><Stop offset="0.6" stopColor="#1B2450" /><Stop offset="0.86" stopColor="#6A4468" /><Stop offset="1" stopColor="#E08A4A" /></LinearGradient>
        <RadialGradient id="dc-fire" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFB45C" stopOpacity="0.75" /><Stop offset="1" stopColor="#FFB45C" stopOpacity="0" /></RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={236} fill="url(#dc-sky)" />
      {[[30, 36], [76, 80], [124, 26], [170, 58], [214, 20], [326, 92], [258, 108], [18, 120], [296, 30], [146, 110], [236, 64]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={i % 3 ? 1.1 : 1.8} fill="#FFFFFF" opacity={0.85} />)}
      <Circle cx={292} cy={58} r={15} fill="#F3EED6" /><Circle cx={299} cy={53} r={13.5} fill="#0C1230" />
      <Path d="M0 214 Q60 180 130 206 Q190 176 250 204 Q310 184 360 208 V240 H0Z" fill="#2A1F3C" />
      <Path d="M0 232 Q90 206 180 226 Q270 208 360 230 V250 H0Z" fill="#3B2A36" />
      <Rect x={0} y={240} width={360} height={240} fill="#5A4030" />
      <Ellipse cx={180} cy={318} rx={170} ry={84} fill="url(#dc-fire)" />
      <Rect x={252} y={200} width={72} height={36} rx={7} fill="#8C8F96" /><Path d="M260 204 Q262 186 274 184 H302 Q314 186 316 204Z" fill="#6E727A" />
      <Path d="M266 202 Q268 191 276 190 H300 Q308 191 310 202Z" fill="#1E2740" />
      <Ellipse cx={264} cy={222} rx={7} ry={5} fill="#FFF8DC" /><Ellipse cx={312} cy={222} rx={7} ry={5} fill="#FFF8DC" />
      <Rect x={276} y={218} width={24} height={10} rx={2} fill="#3A3F49" /><Rect x={256} y={234} width={14} height={10} rx={3} fill="#15171C" /><Rect x={306} y={234} width={14} height={10} rx={3} fill="#15171C" />
      <Polygon points="0,158 58,140 148,170 148,256 0,270" fill="#2B1B16" />
      <Polygon points="0,158 58,140 148,170 148,182 58,154 0,172" fill="#F2E3C6" /><Polygon points="0,172 58,154 148,182 148,188 58,161 0,179" fill="#B3262B" />
      <Polygon points="20,196 136,200 136,252 20,262" fill="#C9824A" />
      <Rect x={20} y={236} width={116} height={20} fill="#8E1B20" />
      {[0, 1, 2, 3].map((i) => <Polygon key={i} points={`${30 + i * 28},246 ${40 + i * 28},238 ${50 + i * 28},246 ${40 + i * 28},254`} fill="#FFFFFF" opacity={0.9} />)}
      <Rect x={76} y={182} width={4} height={76} fill="#5A3A22" />
      <Line x1={148} y1={170} x2={176} y2={262} stroke="#8A6A45" strokeWidth={1.5} />
      <Rect x={156} y={186} width={4} height={74} fill="#5A3A22" /><Path d="M158 186 h-10" stroke="#5A3A22" strokeWidth={3} />
      <Rect x={142} y={190} width={12} height={16} rx={3} fill="#FFE9A8" stroke="#8A6A2E" strokeWidth={2} />
      <Polygon points="52,300 308,300 350,372 10,372" fill="#8E1B20" />
      <Polygon points="66,308 294,308 326,364 34,364" fill="none" stroke="#F2E3C6" strokeWidth={3} />
      <Ellipse cx={180} cy={318} rx={48} ry={15} fill="#2A1A14" />
      {[[140, 318], [156, 328], [180, 332], [204, 328], [220, 318], [206, 308], [180, 305], [154, 308]].map(([x, y], i) => <Ellipse key={i} cx={x} cy={y} rx={9} ry={5.5} fill={i % 2 ? '#7C6A5C' : '#94816F'} />)}
      <Path d="M158 322 L204 306 M160 306 L202 322" stroke="#3A2414" strokeWidth={8} strokeLinecap="round" />
      <Path d="M156 316 Q150 286 170 270 Q168 290 180 252 Q196 284 192 270 Q212 290 204 316 Q180 328 156 316Z" fill="#FF7A1A" />
      <Path d="M166 316 Q162 296 176 284 Q178 298 182 276 Q198 298 194 316 Q180 322 166 316Z" fill="#FFC53D" />
      <Path d="M174 316 Q172 304 180 296 Q188 304 186 316Z" fill="#FFF6D0" />
      <G transform="translate(-26 44) scale(0.9)">
        <Path d="M286 296 Q274 270 290 252 L286 240 H306 L302 252 Q322 268 310 296Z" fill="#E0B24A" />
        <Path d="M290 252 Q270 250 268 236" stroke="#E0B24A" strokeWidth={5} fill="none" strokeLinecap="round" />
        <Path d="M308 262 Q326 266 322 284" stroke="#C4952F" strokeWidth={4} fill="none" />
      </G>
      <Person x={84} y={350} s={1.35} /><Person x={284} y={352} s={1.3} body="#6E4A2A" top="#DD1721" />
      <Path d="M40 480 Q46 410 92 388 L112 396 L112 480Z" fill="#D9A47C" /><Path d="M330 480 Q324 404 282 386 L262 392 L262 480Z" fill="#D9A47C" />
      <Path d="M82 400 H126 L120 456 Q104 462 88 456Z" fill="#FFFFFF" opacity={0.55} /><Path d="M85 414 H123 L119 454 Q104 459 89 454Z" fill="#C9641C" />
      <Ellipse cx={104} cy={400} rx={22} ry={5} fill="none" stroke="#E0B24A" strokeWidth={2.5} />
      <Path d="M70 452 Q66 420 84 410 L90 450Z" fill="#E2AE86" />
      <Rect x={186} y={348} width={108} height={150} rx={18} fill="#15171C" />
      <Rect x={194} y={358} width={92} height={130} rx={9} fill="#F2EBDD" />
      <Path d="M194 420 Q226 400 250 416 Q270 404 286 412 V438 H194Z" fill="#E8C48A" />
      <Path d="M200 474 Q226 440 240 420 Q252 400 276 372" stroke="#4285F4" strokeWidth={4} fill="none" strokeDasharray="7 5" />
      <Path d="M276 372 m-9 -8 a9 9 0 1 1 18 0 q0 7 -9 17 q-9 -10 -9 -17Z" fill="#DD1721" /><Circle cx={276} cy={364} r={3.4} fill="#FFFFFF" />
      <Rect x={200} y={364} width={60} height={22} rx={6} fill="#FFFFFF" />{bars(206, 369, [44, 30], 7, 3.6, '#2A211B')}
      <Circle cx={206} cy={474} r={5} fill="#4285F4" stroke="#FFFFFF" strokeWidth={2} />
      <Path d="M296 450 Q304 410 290 398 Q278 398 280 416 L280 464Z" fill="#E2AE86" />
    </>);
    case 'workshop': return (<>
      <Defs>
        <LinearGradient id="ws-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#62B8EE" /><Stop offset="1" stopColor="#FCEBC6" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={250} fill="#DCE1E6" />
      <Rect x={0} y={150} width={360} height={100} fill="#B9C2CB" /><Rect x={0} y={148} width={360} height={5} fill="#DD1721" />
      <Rect x={264} y={36} width={96} height={214} fill="url(#ws-sky)" />
      <Circle cx={318} cy={104} r={19} fill="#FFF3B0" /><Circle cx={318} cy={104} r={12} fill="#FFFFFF" />
      <Path d="M264 214 Q300 196 360 208 V250 H264Z" fill="#E8C48A" /><Palm x={340} y={236} s={0.55} />
      <Rect x={258} y={20} width={102} height={34} fill="#8C949F" />
      {[0, 1, 2, 3].map((i) => <Line key={i} x1={258} y1={26 + i * 8} x2={360} y2={26 + i * 8} stroke="#6B7280" strokeWidth={2} />)}
      <Rect x={256} y={20} width={8} height={230} fill="#6B7280" />
      <Line x1={130} y1={0} x2={130} y2={18} stroke="#3A3F49" strokeWidth={3} /><Path d="M116 30 Q118 16 130 16 Q142 16 144 30Z" fill="#3A3F49" /><Ellipse cx={130} cy={31} rx={12} ry={5} fill="#FFF6D0" />
      <Rect x={14} y={40} width={230} height={100} rx={4} fill="#C99A5E" stroke="#8E6537" strokeWidth={4} />
      {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((c) => <Circle key={`${r}${c}`} cx={28 + c * 20.4} cy={52 + r * 26} r={1.4} fill="#8E6537" />))}
      {[[36, 0], [62, 6], [88, 12]].map(([x, d], i) => (
        <G key={i}><Line x1={x} y1={64} x2={x} y2={118 - d} stroke="#5A606C" strokeWidth={6} strokeLinecap="round" /><Circle cx={x} cy={60} r={8} fill="none" stroke="#5A606C" strokeWidth={5} /><Circle cx={x} cy={120 - d} r={5} fill="#5A606C" /></G>
      ))}
      <Rect x={112} y={54} width={34} height={18} rx={3} fill="#3A3F49" /><Rect x={125} y={72} width={8} height={54} rx={3} fill="#8A5A3A" />
      {[[164, '#DD1721'], [182, '#F0B429'], [200, '#1E5FA8'], [218, '#187A44']].map(([x, c], i) => (
        <G key={i}><Rect x={(x as number) - 5} y={54} width={10} height={30} rx={4} fill={c as string} /><Rect x={(x as number) - 1.5} y={84} width={3} height={[40, 32, 44, 28][i]} fill="#5A606C" /></G>
      ))}
      <Rect x={14} y={156} width={150} height={7} fill="#6B7280" />
      {[[20, '#DD1721', 30], [56, '#F0B429', 26], [88, '#1E5FA8', 32], [126, '#FFFFFF', 28]].map(([x, c, hh], i) => (
        <G key={i}>
          <Rect x={x as number} y={156 - (hh as number)} width={30} height={hh as number} rx={3} fill={c as string} stroke="#6B7280" strokeWidth={1.2} />
          <Rect x={(x as number) + 4} y={156 - (hh as number) + 7} width={22} height={11} fill="#FFFFFF" /><Rect x={(x as number) + 7} y={156 - (hh as number) + 10} width={15} height={3} rx={1.5} fill="#1E1415" />
        </G>
      ))}
      <Rect x={0} y={246} width={360} height={234} fill="#9AA1A9" />
      <Polygon points="264,246 360,246 360,300 300,290" fill="#D9C7A6" opacity={0.75} />
      <Ellipse cx={150} cy={338} rx={86} ry={12} fill="#6B7280" opacity={0.7} />
      <Polygon points="70,214 230,214 216,158 84,158" fill="#8E1B20" /><Polygon points="78,208 222,208 211,166 89,166" fill="#6E1418" />
      <Line x1={212} y1={214} x2={196} y2={170} stroke="#C9CED6" strokeWidth={3} />
      <Rect x={62} y={212} width={176} height={46} fill="#15181F" />
      <Rect x={108} y={220} width={70} height={30} rx={4} fill="#5A606C" />{[0, 1, 2, 3].map((i) => <Rect key={i} x={114 + i * 16} y={224} width={10} height={6} rx={2} fill="#C9CED6" />)}
      <Rect x={74} y={224} width={26} height={24} rx={2} fill="#22262E" /><Rect x={78} y={220} width={6} height={6} fill="#DD1721" /><Rect x={90} y={220} width={6} height={6} fill="#1E5FA8" />
      <Circle cx={204} cy={234} r={11} fill="#FFFFFF" stroke="#F0B429" strokeWidth={3} /><Path d="M184 250 Q190 232 180 222" stroke="#F0B429" strokeWidth={3.5} fill="none" strokeLinecap="round" />
      <Path d="M50 330 V276 Q52 256 70 254 H230 Q248 256 250 276 V330Z" fill="#DD1721" />
      <Rect x={104} y={272} width={92} height={30} rx={5} fill="#15181F" />{[0, 1, 2, 3].map((i) => <Line key={i} x1={108} y1={278 + i * 6} x2={192} y2={278 + i * 6} stroke="#4A505C" strokeWidth={2} />)}
      <Ellipse cx={76} cy={284} rx={17} ry={11} fill="#FFF8DC" stroke="#C9CED6" strokeWidth={2.5} /><Ellipse cx={224} cy={284} rx={17} ry={11} fill="#FFF8DC" stroke="#C9CED6" strokeWidth={2.5} />
      <Rect x={44} y={310} width={212} height={18} rx={6} fill="#C9CED6" /><Rect x={126} y={312} width={48} height={14} rx={2} fill="#FFFFFF" />{bars(133, 317, [34], 0, 4, '#1E1415')}
      <Rect x={56} y={328} width={30} height={16} rx={3} fill="#15171C" /><Rect x={214} y={328} width={30} height={16} rx={3} fill="#15171C" />
      <Rect x={270} y={282} width={46} height={50} rx={3} fill="#B3262B" />{[0, 1, 2].map((i) => <G key={i}><Rect x={273} y={286 + i * 15} width={40} height={12} rx={2} fill="#DD1721" /><Rect x={287} y={290 + i * 15} width={12} height={3.5} rx={1.7} fill="#C9CED6" /></G>)}
      <Circle cx={278} cy={336} r={5} fill="#15171C" /><Circle cx={308} cy={336} r={5} fill="#15171C" />
      <Person x={336} y={332} s={1.4} body="#1E5FA8" top="#2B1B16" />
      <Path d="M34 480 Q40 400 86 378 L104 384 L104 480Z" fill="#D9A47C" /><Path d="M326 480 Q320 400 274 378 L256 384 L256 480Z" fill="#D9A47C" />
      <Rect x={82} y={346} width={196} height={150} rx={6} fill="#6E4A2A" />
      <Rect x={92} y={358} width={176} height={138} rx={2} fill="#FFFDF6" />
      <Rect x={146} y={338} width={68} height={24} rx={5} fill="#8C949F" /><Rect x={160} y={332} width={40} height={12} rx={6} fill="#C9CED6" />
      {bars(104, 372, [84], 0, 8, '#1E1415')}<Rect x={214} y={368} width={44} height={16} rx={3} fill="#DD1721" />
      {[0, 1, 2, 3, 4].map((i) => (
        <G key={i}>
          <Rect x={104} y={394 + i * 16} width={10} height={10} rx={2} fill="none" stroke="#1E1415" strokeWidth={2} />
          {i % 2 === 0 && <Path d={`M106 ${399 + i * 16} l3 3 l6 -7`} stroke="#DD1721" strokeWidth={2.6} fill="none" strokeLinecap="round" />}
          <Rect x={122} y={396.5 + i * 16} width={[92, 76, 100, 68, 84][i]} height={5} rx={2.5} fill="#3E3A36" />
          <Rect x={232} y={396.5 + i * 16} width={24} height={5} rx={2.5} fill="#6B7280" />
        </G>
      ))}
      <Path d="M70 452 Q64 410 84 396 Q96 396 96 412 L94 462Z" fill="#E2AE86" /><Path d="M290 452 Q296 410 276 396 Q264 396 264 412 L266 462Z" fill="#E2AE86" />
    </>);
    case 'teacher_board': {
      const pupil = (x: number, y: number, s: number, shirt: string, hair: string, hand = false) => (
        <G key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`}>
          <Path d="M-26 40 Q-26 6 0 2 Q26 6 26 40Z" fill={shirt} />
          {hand && <Path d="M20 14 L33 -28" stroke={shirt} strokeWidth={10} strokeLinecap="round" />}
          {hand && <Circle cx={34} cy={-36} r={6.5} fill="#D9A47C" />}
          <Circle cx={0} cy={-14} r={15} fill="#D9A47C" />
          <Path d="M-15.5 -15 Q-16 -33 0 -32 Q16 -33 15.5 -15 Q6 -24 -15.5 -15Z" fill={hair} />
          <Circle cx={-5} cy={-11} r={1.7} fill="#2A1A14" /><Circle cx={5} cy={-11} r={1.7} fill="#2A1A14" />
          <Path d="M-5 -5 Q0 -1 5 -5" stroke="#8A3B32" strokeWidth={1.8} fill="none" strokeLinecap="round" />
          <Rect x={-46} y={30} width={92} height={10} rx={3} fill="#B98852" /><Rect x={-40} y={40} width={7} height={30} fill="#8E6537" /><Rect x={33} y={40} width={7} height={30} fill="#8E6537" />
          <Rect x={-18} y={24} width={36} height={7} rx={1.5} fill="#FFFFFF" /><Line x1={0} y1={24} x2={0} y2={31} stroke="#DD1721" strokeWidth={1.5} />
        </G>
      );
      return (<>
        <Rect x={0} y={0} width={360} height={480} fill="#FFF3CF" />
        <Rect x={0} y={150} width={360} height={56} fill="#F4DFAE" /><Rect x={0} y={148} width={360} height={5} fill="#E0B24A" />
        <Rect x={0} y={204} width={360} height={276} fill="#E9C98F" />
        <Rect x={22} y={34} width={190} height={104} rx={5} fill="#9A6B3F" /><Rect x={30} y={42} width={174} height={88} fill="#D9A968" />
        {[[36, 48, 46, 34, '#FFFFFF'], [90, 50, 40, 46, '#FFF6D8'], [138, 48, 58, 30, '#FFFFFF'], [36, 90, 46, 34, '#DFF3E4'], [138, 86, 58, 38, '#E3F0FB']].map(([x, y, w, hh, c], i) => (
          <G key={i}>
            <Rect x={x as number} y={y as number} width={w as number} height={hh as number} fill={c as string} />
            <Circle cx={(x as number) + (w as number) / 2} cy={(y as number) + 3} r={2.4} fill="#DD1721" />
            <Rect x={(x as number) + 5} y={(y as number) + 9} width={(w as number) - 12} height={4} rx={2} fill="#1E1415" />
            <Rect x={(x as number) + 5} y={(y as number) + 17} width={(w as number) - 18} height={3} rx={1.5} fill="#6B6256" />
            <Rect x={(x as number) + 5} y={(y as number) + 24} width={(w as number) - 14} height={3} rx={1.5} fill="#6B6256" />
          </G>
        ))}
        <Polygon points="110,76 114,86 124,86 116,92 119,102 110,96 101,102 104,92 96,86 106,86" fill="#F0B429" />
        <Circle cx={238} cy={62} r={19} fill="#FFFFFF" stroke="#DD1721" strokeWidth={4} /><Path d="M238 62 V49 M238 62 L247 66" stroke="#1E1415" strokeWidth={3} strokeLinecap="round" />
        <Rect x={270} y={30} width={78} height={104} rx={3} fill="#BFE3F7" stroke="#FFFFFF" strokeWidth={6} />
        <Circle cx={310} cy={64} r={13} fill="#FFF3B0" /><Circle cx={310} cy={64} r={8} fill="#FFFFFF" />
        <Path d="M273 116 Q300 100 345 112 V131 H273Z" fill="#E8C48A" /><Line x1={309} y1={30} x2={309} y2={134} stroke="#FFFFFF" strokeWidth={4} />
        <Rect x={226} y={92} width={30} height={40} rx={3} fill="#FFFFFF" stroke="#F0B429" strokeWidth={3} />{bars(231, 100, [20, 14, 18], 8, 3.4, '#3B4A8C')}
        {pupil(64, 186, 0.78, '#FFFFFF', '#2B1B16')}{pupil(180, 184, 0.78, '#FFFFFF', '#5A3A22', true)}{pupil(296, 186, 0.78, '#FFFFFF', '#2B1B16')}
        {pupil(104, 262, 1.14, '#FFFFFF', '#5A3A22')}{pupil(256, 262, 1.14, '#FFFFFF', '#2B1B16')}
        <Rect x={0} y={352} width={360} height={128} fill="#A9774D" /><Rect x={0} y={352} width={360} height={8} fill="#C08A5C" />
        {[0, 1, 2].map((i) => <Rect key={i} x={10 + i * 2} y={376 + i * 12} width={58 - i * 3} height={11} rx={2} fill={['#DD1721', '#1E5FA8', '#187A44'][i]} />)}
        <Rect x={72} y={366} width={190} height={130} rx={3} fill="#FFFFFF" stroke="#D9D4C8" strokeWidth={2} transform="rotate(-3 167 430)" />
        <G transform="rotate(-3 167 430)">
          <Rect x={72} y={366} width={190} height={20} fill="#3B4A8C" />{bars(84, 372, [70], 0, 7, '#FFFFFF')}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <G key={i}>
              <Line x1={72} y1={402 + i * 15} x2={262} y2={402 + i * 15} stroke="#C8D2DA" strokeWidth={1.2} />
              <Rect x={80} y={392 + i * 15} width={[64, 52, 70, 58, 66, 48][i]} height={4.6} rx={2.3} fill="#2A3140" />
              {[0, 1, 2, 3].map((c) => <Rect key={c} x={162 + c * 25} y={389.5 + i * 15} width={19} height={10} rx={2} fill="none" stroke="#8C949F" strokeWidth={1.2} />)}
              {[0, 1, 2, 3].filter((c) => (c + i) % 3 !== 0).map((c) => <Path key={`k${c}`} d={`M${166 + c * 25} ${395 + i * 15} l3.5 3 l6.5 -6.5`} stroke="#DD1721" strokeWidth={2.2} fill="none" strokeLinecap="round" />)}
            </G>
          ))}
          {[160, 185, 210, 235].map((x) => <Line key={x} x1={x} y1={386} x2={x} y2={482} stroke="#C8D2DA" strokeWidth={1.2} />)}
        </G>
        <Ellipse cx={316} cy={398} rx={24} ry={8} fill="#8E6537" /><Path d="M296 372 H336 V396 Q316 406 296 396Z" fill="#FFFFFF" /><Ellipse cx={316} cy={372} rx={20} ry={6} fill="#8A3B1E" />
        <Path d="M326 480 Q322 430 286 420 L262 430 L270 480Z" fill="#D9A47C" />
        <Rect x={254} y={388} width={11} height={78} rx={4} fill="#DD1721" transform="rotate(28 259 427)" /><Polygon points="254,466 265,466 259.5,479" fill="#1E1415" transform="rotate(28 259 427)" />
        <Path d="M252 462 Q246 432 264 424 Q278 426 276 442 L270 472Z" fill="#E2AE86" />
      </>);
    }
    case 'night_rain': return (<>
      <Defs>
        <LinearGradient id="rn-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#05070F" /><Stop offset="1" stopColor="#1A2140" /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={236} fill="url(#rn-sky)" />
      <Path d="M0 236 V96 h34 v-26 h30 v54 h22 v-20 h26 v60 h18 v68Z" fill="#0B1024" /><Path d="M360 236 V84 h-30 v-30 h-34 v64 h-24 v-18 h-22 v52 h-20 v84Z" fill="#0D1228" />
      <Path d="M130 236 v-56 h18 v-14 h16 v26 h28 v-20 h18 v64Z" fill="#101731" />
      {[[8, 108], [20, 108], [8, 126], [42, 84], [54, 84], [42, 102], [54, 120], [70, 136], [94, 116], [106, 134], [94, 152], [338, 98], [338, 116], [326, 134], [304, 68], [316, 68], [304, 86], [316, 104], [304, 122], [278, 132], [256, 118], [244, 136], [154, 178], [198, 184]].map(([x, y], i) => <Rect key={i} x={x} y={y} width={7} height={9} fill={i % 4 === 0 ? '#8FD3F4' : '#F5D575'} opacity={0.9} />)}
      <Rect x={6} y={186} width={62} height={20} rx={3} fill="#FF3D8B" /><Rect x={12} y={193} width={50} height={6} rx={3} fill="#FFFFFF" opacity={0.9} />
      <Rect x={76} y={198} width={38} height={15} rx={3} fill="#00C2D1" /><Rect x={300} y={184} width={56} height={22} rx={3} fill="#3DDC84" /><Rect x={306} y={192} width={44} height={6} rx={3} fill="#FFFFFF" opacity={0.9} />
      <Rect x={250} y={200} width={40} height={14} rx={3} fill="#F0B429" />
      <Rect x={0} y={235} width={360} height={245} fill="#0A0D15" />
      <Road night />
      <Path d="M62 240 V152 Q62 142 74 142 H86" stroke="#2A2F42" strokeWidth={4} fill="none" /><Ellipse cx={84} cy={144} rx={9} ry={4} fill="#FFE9A8" />
      <Rect x={288} y={150} width={4} height={90} fill="#2A2F42" /><Rect x={281} y={116} width={18} height={46} rx={4} fill="#10131E" />
      <Circle cx={290} cy={126} r={5.5} fill="#FF3B30" /><Circle cx={290} cy={139} r={5} fill="#3A3320" /><Circle cx={290} cy={152} r={5} fill="#16321F" />
      <Path d="M94 296 V276 Q96 262 108 260 H139 Q151 262 153 276 V296Z" fill="#0F121B" /><Path d="M103 274 Q105 265 111 264 H136 Q142 265 144 274Z" fill="#1E2740" />
      <Ellipse cx={106} cy={285} rx={7} ry={4.6} fill="#FFF8DC" /><Ellipse cx={141} cy={285} rx={7} ry={4.6} fill="#FFF8DC" />
      <Rect x={206} y={256} width={44} height={26} rx={5} fill="#141823" /><Rect x={212} y={259} width={32} height={8} rx={3} fill="#1E2740" />
      <Rect x={208} y={268} width={10} height={5} rx={2} fill="#FF3B30" /><Rect x={238} y={268} width={10} height={5} rx={2} fill="#FF3B30" />
      {[[106, 300, 60, '#FFF8DC'], [141, 300, 60, '#FFF8DC'], [213, 286, 54, '#FF3B30'], [243, 286, 54, '#FF3B30'], [290, 300, 80, '#FF3B30'], [80, 300, 70, '#FFE9A8'], [40, 310, 60, '#FF3D8B'], [326, 312, 60, '#3DDC84']].map(([x, y, hh, c], i) => (
        <Rect key={i} x={(x as number) - 4} y={y as number} width={8} height={hh as number} rx={4} fill={c as string} opacity={0.3} />
      ))}
      {[[20, 30], [58, 90], [96, 14], [140, 70], [178, 20], [220, 96], [262, 34], [300, 110], [340, 50], [36, 170], [120, 150], [200, 150], [250, 190], [322, 170], [70, 230], [160, 250], [280, 250], [336, 280], [24, 300], [190, 320]].map(([x, y], i) => <Line key={i} x1={x} y1={y} x2={x - 7} y2={y + 26} stroke="#CFE0FF" strokeWidth={1.6} opacity={0.42} strokeLinecap="round" />)}
      {[[48, 60, 5], [130, 118, 4], [226, 52, 6], [318, 150, 5], [176, 196, 4], [30, 250, 6], [264, 300, 5], [330, 340, 6], [70, 350, 5], [200, 370, 4]].map(([x, y, r], i) => (
        <G key={i}><Ellipse cx={x} cy={y} rx={r} ry={r * 1.25} fill="#CFE0FF" opacity={0.2} /><Circle cx={x - r * 0.3} cy={y - r * 0.4} r={r * 0.3} fill="#FFFFFF" opacity={0.7} /></G>
      ))}
      <Line x1={30} y1={406} x2={262} y2={374} stroke="#05060A" strokeWidth={6} strokeLinecap="round" /><Line x1={24} y1={408} x2={110} y2={398} stroke="#05060A" strokeWidth={9} strokeLinecap="round" />
      <Dashboard night />
    </>);
    case 'coffee_shop': return (<>
      <Defs>
        <RadialGradient id="cf-lamp" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFE2A0" stopOpacity="0.85" /><Stop offset="1" stopColor="#FFE2A0" stopOpacity="0" /></RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={240} fill="#3A2A22" />
      <Rect x={0} y={152} width={360} height={90} fill="#EADFCB" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => <Rect key={i} x={i * 30 + 1} y={154} width={28} height={13} rx={1.5} fill="#FFFFFF" opacity={0.6} />)}
      <Rect x={42} y={30} width={276} height={112} rx={6} fill="#141110" stroke="#8A5A3A" strokeWidth={4} />
      {[0, 1, 2].map((c) => (
        <G key={c}>
          <Rect x={56 + c * 88} y={42} width={[56, 64, 48][c]} height={8} rx={4} fill="#F0B429" />
          <Line x1={56 + c * 88} y1={56} x2={128 + c * 88} y2={56} stroke="#8A5A3A" strokeWidth={1.5} />
          {[0, 1, 2, 3, 4].map((r) => (
            <G key={r}>
              <Rect x={56 + c * 88} y={64 + r * 14.5} width={[44, 36, 48, 30, 40][(r + c) % 5]} height={5} rx={2.5} fill="#FFFFFF" />
              <Rect x={112 + c * 88} y={64 + r * 14.5} width={16} height={5} rx={2.5} fill="#FFD54F" />
            </G>
          ))}
        </G>
      ))}
      {[[26, 120], [334, 120]].map(([x, y], i) => (
        <G key={i}>
          <Line x1={x} y1={0} x2={x} y2={y - 16} stroke="#15171C" strokeWidth={2.5} />
          <Circle cx={x} cy={y + 4} r={40} fill="url(#cf-lamp)" />
          <Path d={`M${x - 15} ${y} Q${x - 13} ${y - 18} ${x} ${y - 18} Q${x + 13} ${y - 18} ${x + 15} ${y}Z`} fill="#C4952F" /><Ellipse cx={x} cy={y + 1} rx={11} ry={4} fill="#FFF6D0" />
        </G>
      ))}
      <Person x={184} y={258} s={1.65} body="#FFFFFF" head="#C99A72" top="#2B1B16" />
      <Path d="M170 258 V204 Q184 214 198 204 V258Z" fill="#187A44" />
      <Rect x={40} y={170} width={100} height={62} rx={6} fill="#C9CED6" /><Rect x={40} y={170} width={100} height={16} rx={6} fill="#8C949F" />
      <Rect x={58} y={196} width={18} height={12} fill="#22262E" /><Rect x={102} y={196} width={18} height={12} fill="#22262E" /><Circle cx={90} cy={178} r={4} fill="#DD1721" />
      <Path d="M60 222 h14 l-2 10 h-10Z" fill="#FFFFFF" /><Path d="M104 222 h14 l-2 10 h-10Z" fill="#FFFFFF" />
      <Path d="M132 166 Q124 152 134 142 Q142 132 134 122" stroke="#FFFFFF" strokeWidth={4.5} fill="none" strokeLinecap="round" opacity={0.6} />
      <Rect x={226} y={180} width={112} height={52} rx={5} fill="#DCEFF6" stroke="#8C949F" strokeWidth={3} /><Line x1={226} y1={206} x2={338} y2={206} stroke="#8C949F" strokeWidth={2.5} />
      {[[246, 198], [276, 198], [306, 198]].map(([x, y], i) => <Path key={i} d={`M${x - 11} ${y + 4} Q${x} ${y - 12} ${x + 11} ${y + 4} Q${x} ${y - 1} ${x - 11} ${y + 4}Z`} fill="#D99A3D" />)}
      {[[250, 224, '#8A3B1E'], [284, 224, '#F3D9A0'], [316, 224, '#B3262B']].map(([x, y, c], i) => <Polygon key={i} points={`${(x as number) - 12},${y} ${(x as number) + 12},${y} ${(x as number) + 8},${(y as number) - 12} ${(x as number) - 12},${(y as number) - 12}`} fill={c as string} />)}
      <Rect x={0} y={230} width={360} height={10} fill="#D9D4C8" /><Rect x={0} y={240} width={360} height={70} fill="#8A5A3A" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((i) => <Line key={i} x1={i * 25 + 5} y1={240} x2={i * 25 + 5} y2={310} stroke="#6E472D" strokeWidth={2.5} />)}
      <Rect x={154} y={214} width={22} height={17} rx={3} fill="#22262E" /><Rect x={157} y={217} width={16} height={7} fill="#8FD3F4" />
      <Rect x={0} y={306} width={360} height={174} fill="#C9A26B" /><Rect x={0} y={306} width={360} height={7} fill="#DDB278" />
      <Path d="M20 350 Q120 338 200 352 M40 440 Q160 428 340 446" stroke="#B98F58" strokeWidth={2.5} fill="none" />
      <Ellipse cx={106} cy={408} rx={72} ry={25} fill="#FFFFFF" stroke="#E2D9C6" strokeWidth={2} />
      <Path d="M58 386 Q58 428 106 430 Q154 428 154 386Z" fill="#F4F1EA" />
      <Path d="M152 392 Q178 390 174 408 Q170 420 148 416" stroke="#F4F1EA" strokeWidth={8} fill="none" />
      <Ellipse cx={106} cy={386} rx={48} ry={17} fill="#FFFFFF" /><Ellipse cx={106} cy={387} rx={41} ry={13.5} fill="#9A6236" />
      <Path d="M106 396 Q84 386 92 379 Q100 375 106 383 Q112 375 120 379 Q128 386 106 396Z" fill="#F7E7CF" />
      <Path d="M106 393 Q96 387 100 383 Q104 382 106 386 Q108 382 112 383 Q116 387 106 393Z" fill="#9A6236" opacity={0.7} />
      <Rect x={22} y={428} width={46} height={7} rx={3.5} fill="#C9CED6" transform="rotate(-12 45 431)" />
      <Path d="M336 480 Q330 414 300 398 L276 408 L262 480Z" fill="#D9A47C" />
      <Rect x={198} y={336} width={110} height={166} rx={18} fill="#15171C" />
      <Rect x={206} y={346} width={94} height={150} rx={9} fill="#F7FAFF" />
      <Rect x={206} y={346} width={94} height={26} rx={9} fill="#187A44" />{bars(216, 356, [48], 0, 6, '#FFFFFF')}<Circle cx={286} cy={359} r={7} fill="#FFFFFF" opacity={0.9} />
      {[0, 1, 2].map((i) => (
        <G key={i}>
          <Rect x={212} y={380 + i * 30} width={82} height={25} rx={6} fill="#FFFFFF" stroke="#D5DEE5" strokeWidth={1.5} />
          <Circle cx={225} cy={392.5 + i * 30} r={8} fill={['#9A6236', '#F0B429', '#B3262B'][i]} />
          <Rect x={238} y={386 + i * 30} width={[40, 32, 44][i]} height={4.4} rx={2.2} fill="#2A3140" /><Rect x={238} y={395 + i * 30} width={[26, 30, 22][i]} height={3.6} rx={1.8} fill="#8C949F" />
          <Rect x={278} y={390 + i * 30} width={12} height={5} rx={2.5} fill="#DD1721" />
        </G>
      ))}
      <Rect x={214} y={472} width={78} height={18} rx={9} fill="#DD1721" />
      <Path d="M312 452 Q322 412 306 400 Q294 400 296 418 L296 466Z" fill="#E2AE86" />
    </>);
    case 'stadium': {
      const fan = (x: number, y: number, s: number, body: string, kind: 0 | 1 | 2 | 3, hair = '#2B1B16') => (
        <G key={`${x}`} transform={`translate(${x} ${y}) scale(${s})`}>
          <Path d="M-36 70 Q-36 20 0 12 Q36 20 36 70Z" fill={body} />
          {kind === 0 && <><Rect x={-7} y={2} width={14} height={14} fill="#D9A47C" /><Circle cx={0} cy={-8} r={19} fill={hair} /><Ellipse cx={-19} cy={-6} rx={3.5} ry={6} fill="#D9A47C" /><Ellipse cx={19} cy={-6} rx={3.5} ry={6} fill="#D9A47C" /></>}
          {(kind === 1 || kind === 2) && <>
            <Path d="M-21 -8 Q-21 -30 0 -30 Q21 -30 21 -8 Q26 26 18 42 H-18 Q-26 26 -21 -8Z" fill={kind === 1 ? '#FFFFFF' : '#DD1721'} />
            {kind === 2 && [[-10, 6], [8, 14], [-4, 26], [12, 30], [-12, 34], [2, -6]].map(([dx, dy], i) => <Rect key={i} x={dx} y={dy} width={5} height={5} fill="#FFFFFF" opacity={0.85} />)}
            <Path d="M-19 -18 Q0 -30 19 -18" stroke="#1E1415" strokeWidth={5} fill="none" strokeLinecap="round" />
          </>}
          {kind === 3 && <><Rect x={-7} y={2} width={14} height={14} fill="#D9A47C" /><Circle cx={0} cy={-8} r={19} fill={hair} /><Path d="M-20 -10 Q-20 -30 0 -30 Q20 -30 20 -10Z" fill="#1E5FA8" /><Ellipse cx={-19} cy={-4} rx={3.5} ry={6} fill="#D9A47C" /><Ellipse cx={19} cy={-4} rx={3.5} ry={6} fill="#D9A47C" /></>}
        </G>
      );
      return (<>
        <Defs>
          <LinearGradient id="st-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#3F9BE8" /><Stop offset="1" stopColor="#CFEFFF" /></LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={360} height={110} fill="url(#st-sky)" />
        <Circle cx={90} cy={40} r={21} fill="#FFF3B0" /><Circle cx={90} cy={40} r={14} fill="#FFFFFF" />
        <Rect x={22} y={30} width={5} height={76} fill="#8C949F" /><Rect x={4} y={40} width={48} height={30} rx={3} fill="#D7DDE4" />
        <Rect x={317} y={30} width={5} height={76} fill="#8C949F" /><Rect x={292} y={40} width={48} height={30} rx={3} fill="#D7DDE4" />
        {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <Circle key={`${r}${c}`} cx={11 + c * 11.4} cy={47 + r * 8} r={3.4} fill="#AEB8C4" />))}
        {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <Circle key={`b${r}${c}`} cx={299 + c * 11.4} cy={47 + r * 8} r={3.4} fill="#AEB8C4" />))}
        <Path d="M0 92 Q180 70 360 92 V106 H0Z" fill="#C9CED6" />
        <Rect x={116} y={26} width={128} height={56} rx={5} fill="#0B1220" stroke="#4A505C" strokeWidth={2.5} />
        <Rect x={124} y={34} width={22} height={22} rx={3} fill="#DD1721" /><Rect x={214} y={34} width={22} height={22} rx={3} fill="#1E5FA8" />
        <Rect x={156} y={34} width={14} height={22} rx={3} fill="#FFFFFF" /><Rect x={160} y={39} width={6} height={12} rx={2} fill="#0B1220" />
        <Rect x={177} y={41} width={6} height={3} fill="#FFFFFF" /><Rect x={177} y={48} width={6} height={3} fill="#FFFFFF" />
        <Rect x={190} y={34} width={5} height={22} rx={2} fill="#FFFFFF" />
        {bars(124, 64, [44], 0, 5, '#FFFFFF')}<Rect x={182} y={62} width={54} height={9} rx={4.5} fill="#FFD54F" />{bars(190, 64.5, [38], 0, 4, '#0B1220')}
        <Rect x={0} y={104} width={360} height={68} fill="#27324D" />
        {[0, 1, 2, 3].map((r) => Array.from({ length: 22 }, (_, c) => <Circle key={`${r}-${c}`} cx={8 + c * 16.4 + (r % 2) * 8} cy={114 + r * 14} r={5.2} fill={['#DD1721', '#FFFFFF', '#1E5FA8', '#F0B429', '#FFFFFF', '#3DDC84'][(c * 5 + r * 2) % 6]} />))}
        <Rect x={0} y={168} width={360} height={16} fill="#FFFFFF" />
        {[0, 1, 2, 3, 4, 5].map((i) => <G key={i}><Rect x={i * 60 + 2} y={170} width={56} height={12} rx={2} fill={['#DD1721', '#1E5FA8', '#F0B429', '#187A44', '#DD1721', '#1E5FA8'][i]} /><Rect x={i * 60 + 12} y={174} width={36} height={4} rx={2} fill="#FFFFFF" /></G>)}
        <Rect x={0} y={184} width={360} height={196} fill="#2E9B4B" />
        {[0, 1, 2, 3, 4, 5].map((i) => <Polygon key={i} points={`${28 + i * 53},184 ${54 + i * 53},184 ${14 + i * 72},380 ${-22 + i * 72},380`} fill="#38AE56" />)}
        <Polygon points="24,196 336,196 400,366 -40,366" fill="none" stroke="#FFFFFF" strokeWidth={3} />
        <Line x1={180} y1={196} x2={180} y2={366} stroke="#FFFFFF" strokeWidth={3} /><Ellipse cx={180} cy={270} rx={50} ry={22} fill="none" stroke="#FFFFFF" strokeWidth={3} /><Circle cx={180} cy={270} r={3} fill="#FFFFFF" />
        <Polygon points="24,228 70,228 62,312 -6,312" fill="none" stroke="#FFFFFF" strokeWidth={3} /><Polygon points="336,228 290,228 298,312 366,312" fill="none" stroke="#FFFFFF" strokeWidth={3} />
        <Path d="M22 262 V236 H8 V268" stroke="#FFFFFF" strokeWidth={3.5} fill="none" /><Path d="M338 262 V236 H352 V268" stroke="#FFFFFF" strokeWidth={3.5} fill="none" />
        {[[40, 262, 0.5, '#F0B429'], [104, 240, 0.48, '#DD1721'], [132, 300, 0.62, '#DD1721'], [226, 252, 0.5, '#DD1721'], [84, 324, 0.68, '#FFFFFF'], [206, 304, 0.62, '#FFFFFF'], [270, 284, 0.56, '#FFFFFF'], [296, 340, 0.7, '#DD1721'], [322, 262, 0.5, '#3DDC84']].map(([x, y, sc, c], i) => <Person key={i} x={x as number} y={y as number} s={sc as number} body={c as string} top="#2B1B16" />)}
        <Circle cx={170} cy={296} r={5} fill="#FFFFFF" stroke="#1E1415" strokeWidth={1.5} />
        <Rect x={0} y={372} width={360} height={108} fill="#1D2740" /><Rect x={0} y={372} width={360} height={6} fill="#C9CED6" />
        <Line x1={300} y1={300} x2={300} y2={420} stroke="#C9CED6" strokeWidth={4} /><Polygon points="300,300 348,308 300,334" fill="#DD1721" /><Polygon points="300,311 328,315 300,323" fill="#FFFFFF" />
        {fan(40, 416, 1, '#FFFFFF', 2)}{fan(112, 426, 1.05, '#DD1721', 0)}{fan(184, 418, 1, '#FFFFFF', 1)}{fan(250, 432, 0.82, '#F0B429', 3)}{fan(318, 422, 1.05, '#1E5FA8', 0, '#5A3A22')}
        <Path d="M84 440 L70 386" stroke="#DD1721" strokeWidth={13} strokeLinecap="round" /><Circle cx={68} cy={378} r={9} fill="#D9A47C" />
        <Path d="M140 440 L152 388" stroke="#DD1721" strokeWidth={13} strokeLinecap="round" /><Circle cx={154} cy={380} r={9} fill="#D9A47C" />
      </>);
    }
    case 'book_reading': return (<>
      <Defs>
        <RadialGradient id="bk-lamp" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFDf9A" stopOpacity="0.8" /><Stop offset="1" stopColor="#FFDf9A" stopOpacity="0" /></RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={360} height={260} fill="#5B4A42" />
      <Circle cx={62} cy={176} r={150} fill="url(#bk-lamp)" />
      <Rect x={96} y={18} width={62} height={84} rx={3} fill="#0E1730" stroke="#E6D3B0" strokeWidth={5} />
      <Circle cx={136} cy={42} r={9} fill="#F3EED6" /><Circle cx={140} cy={39} r={8} fill="#0E1730" />
      {[[108, 36], [118, 66], [144, 76], [106, 86]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={1.3} fill="#FFFFFF" />)}
      <Rect x={176} y={10} width={176} height={150} rx={3} fill="#8A5A3A" />
      <Rect x={183} y={17} width={162} height={62} fill="#3A2A22" /><Rect x={183} y={86} width={162} height={67} fill="#3A2A22" />
      {[[186, 13, 50, '#DD1721'], [200, 10, 54, '#187A44'], [211, 14, 46, '#F0B429'], [226, 11, 52, '#1E5FA8'], [238, 9, 56, '#F4F1EA'], [248, 13, 48, '#8E1B20'], [262, 12, 50, '#5C9CCB'], [275, 10, 54, '#E65100']].map(([x, w, hh, c], i) => (
        <G key={i}>
          <Rect x={x as number} y={79 - (hh as number)} width={w as number} height={hh as number} rx={1.5} fill={c as string} />
          <Rect x={(x as number) + 2.5} y={79 - (hh as number) + 8} width={(w as number) - 5} height={4} fill={i % 2 ? '#1E1415' : '#FFE9A8'} /><Rect x={(x as number) + 2.5} y={79 - (hh as number) + 16} width={(w as number) - 5} height={2.5} fill={i % 2 ? '#1E1415' : '#FFE9A8'} />
        </G>
      ))}
      <Path d="M300 79 Q296 58 310 50 Q324 58 320 79Z" fill="#E0B24A" /><Circle cx={310} cy={46} r={5} fill="#E0B24A" /><Rect x={330} y={60} width={12} height={19} rx={2} fill="#F4F1EA" />
      {[[186, 12, 56, '#5C9CCB'], [199, 14, 50, '#F4F1EA'], [214, 10, 58, '#B3262B'], [225, 13, 52, '#F0B429'], [239, 12, 60, '#2E8B57']].map(([x, w, hh, c], i) => (
        <G key={i}>
          <Rect x={x as number} y={153 - (hh as number)} width={w as number} height={hh as number} rx={1.5} fill={c as string} />
          <Rect x={(x as number) + 2.5} y={153 - (hh as number) + 9} width={(w as number) - 5} height={4} fill={i % 2 ? '#1E1415' : '#FFE9A8'} />
        </G>
      ))}
      {[0, 1, 2, 3].map((i) => <G key={i}><Rect x={262} y={141 - i * 11} width={62 - i * 5} height={10} rx={1.5} fill={['#DD1721', '#F4F1EA', '#1E5FA8', '#F0B429'][i]} /><Rect x={268} y={144 - i * 11} width={30} height={3.4} rx={1.7} fill={i % 2 ? '#1E1415' : '#FFFFFF'} opacity={0.9} /></G>)}
      <Rect x={58} y={176} width={5} height={110} fill="#C4952F" /><Path d="M30 180 L44 128 H80 L94 180Z" fill="#F7C95A" /><Path d="M30 180 L44 128 H80 L94 180Z" fill="#FFFFFF" opacity={0.25} /><Ellipse cx={62} cy={180} rx={32} ry={6} fill="#FFF6D0" />
      <Rect x={0} y={250} width={360} height={230} fill="#4A3329" />
      <Ellipse cx={304} cy={250} rx={58} ry={16} fill="#8A5A3A" /><Ellipse cx={304} cy={246} rx={58} ry={16} fill="#A9774D" />
      <Path d="M270 218 h28 l-4 28 q-10 4 -20 0Z" fill="#FFFFFF" opacity={0.5} /><Path d="M272 228 h24 l-3 17 q-9 3 -18 0Z" fill="#C9641C" />
      <Ellipse cx={330} cy={246} rx={19} ry={6} fill="#FFFFFF" />{[[322, 244], [332, 243], [338, 247]].map(([x, y], i) => <Ellipse key={i} cx={x} cy={y} rx={5.5} ry={3} fill="#5A3A22" />)}
      <Path d="M0 300 Q180 262 360 300 V480 H0Z" fill="#8E1B20" />
      {[0, 1, 2, 3, 4, 5].map((i) => <Polygon key={i} points={`${i * 72 - 20},${326 - Math.sin((i + 0.3) * 0.6) * 22} ${i * 72 + 16},${304 - Math.sin((i + 0.3) * 0.6) * 22} ${i * 72 + 52},${326 - Math.sin((i + 0.3) * 0.6) * 22} ${i * 72 + 16},${348 - Math.sin((i + 0.3) * 0.6) * 22}`} fill={i % 2 ? '#1E1415' : '#F2E3C6'} opacity={0.8} />)}
      <Path d="M10 480 Q20 392 62 368 L84 376 L84 480Z" fill="#D9A47C" /><Path d="M350 480 Q340 392 298 368 L276 376 L276 480Z" fill="#D9A47C" />
      <Polygon points="36,296 180,310 180,482 26,468" fill="#6E1418" /><Polygon points="324,296 180,310 180,482 334,468" fill="#6E1418" />
      <Polygon points="44,290 178,304 178,474 34,460" fill="#FFFDF6" /><Polygon points="316,290 182,304 182,474 326,460" fill="#FFFDF6" />
      <Polygon points="160,302 178,304 178,474 160,472" fill="#EFE7D6" /><Polygon points="200,302 182,304 182,474 200,472" fill="#EFE7D6" />
      <G transform="rotate(5 106 380)">{bars(56, 308, [108, 100, 110, 92, 106, 98, 110, 84, 104, 96, 70], 13.4, 4.6, '#3A332B')}</G>
      <G transform="rotate(-5 254 380)">
        <Rect x={196} y={306} width={50} height={42} rx={3} fill="#E8C48A" /><Circle cx={232} cy={320} r={6} fill="#FFF3B0" /><Path d="M196 348 L214 326 L226 338 L236 330 L246 348Z" fill="#B98852" />
        {bars(254, 310, [52, 46, 50], 13.4, 4.6, '#3A332B')}
        {bars(196, 358, [108, 98, 110, 90, 104, 96, 108, 76], 13.4, 4.6, '#3A332B')}
      </G>
      <Path d="M180 304 V474" stroke="#CFC6B2" strokeWidth={2} /><Path d="M188 304 L190 480" stroke="#DD1721" strokeWidth={5} />
      <Path d="M24 440 Q22 398 44 386 Q58 388 56 406 L50 452Z" fill="#E2AE86" /><Path d="M336 440 Q338 398 316 386 Q302 388 304 406 L310 452Z" fill="#E2AE86" />
    </>);
    default: return <Rect x={0} y={0} width={360} height={480} fill="#F6F2EA" />;
  }
}

/** One view, drawn to fill its parent (cropped like `cover`). */
export const SceneArt = memo(function SceneArt({ bg, variant = 'plain' }: { bg: SceneBg; variant?: SceneVariant }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 480" preserveAspectRatio="xMidYMid slice">
      {art(bg, variant)}
    </Svg>
  );
});

const fit = (w: number, h: number) => {
  const k = Math.max(w / SCENE_BOX.w, h / SCENE_BOX.h);
  return { k, ox: (w - SCENE_BOX.w * k) / 2, oy: (h - SCENE_BOX.h * k) / 2 };
};

const variantOf = (bg: SceneBg, fx: SceneFx): SceneVariant =>
  ((bg === 'mirror_face' || bg === 'photo_selfie' || bg === 'gym') && fx === 'thick_edges' ? 'thick' : (bg === 'mirror_face' || bg === 'photo_selfie') && fx === 'reflections' ? 'glare' : 'plain');

/** Where the problem shows best: a tapped lens flies here. In pixels of a w x h view. */
export function focusPoint(bg: SceneBg, fx: SceneFx, w: number, h: number): { x: number; y: number } {
  const m = META[bg] ?? META.street_sun;
  const mid = (b: Box): [number, number] => [b[0] + b[2] / 2, b[1] + b[3] / 2];
  let p: [number, number] = [180, 240];
  if (fx === 'near_blur') p = mid(m.near);
  else if (fx === 'far_blur' || fx === 'kid_myopia' || fx === 'multi_distance') p = mid(m.far);
  else if (fx === 'desk_mid_blur') p = mid(m.mid);
  else if (fx === 'screen_blue' || fx === 'screen_fatigue') p = mid(m.screen ?? m.mid);
  else if (fx === 'night_glare' || fx === 'sun_uv') p = [m.lights[0][0], m.lights[0][1]];
  else if (fx === 'sport_wide') p = [70, 250];
  else if (fx === 'thick_edges' || fx === 'reflections') p = bg === 'mirror_face' ? [180, 196] : bg === 'photo_selfie' ? [180, 220] : bg === 'gym' && fx === 'thick_edges' ? [134, 118] : [180, 230];
  const { k, ox, oy } = fit(w, h);
  return { x: Math.max(w * 0.22, Math.min(w * 0.78, ox + p[0] * k)), y: Math.max(h * 0.2, Math.min(h * 0.74, oy + p[1] * k)) };
}

// ---------- blur without a blur module ----------
const TAPS: [number, number][] = [[0, -1], [0.95, -0.31], [0.59, 0.81], [-0.59, 0.81], [-0.95, -0.31], [0, 0]];
/** The drawing again, out of focus, inside `zone` (viewBox units). */
const BlurZone = memo(function BlurZone({ bg, variant, w, h, zone, r = 4.5 }: { bg: SceneBg; variant: SceneVariant; w: number; h: number; zone: Box; r?: number }) {
  const { k, ox, oy } = fit(w, h);
  const x = Math.max(0, ox + zone[0] * k), y = Math.max(0, oy + zone[1] * k);
  const zw = Math.min(w, ox + (zone[0] + zone[2]) * k) - x, zh = Math.min(h, oy + (zone[1] + zone[3]) * k) - y;
  if (zw <= 0 || zh <= 0) return null;
  const rr = r * k;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: zw, height: zh, overflow: 'hidden' }}>
      {TAPS.map((t, i) => (
        <View key={i} style={{ position: 'absolute', left: -x + t[0] * rr, top: -y + t[1] * rr, width: w, height: h, opacity: 1 / (i + 1) }}>
          <SceneArt bg={bg} variant={variant} />
        </View>
      ))}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.07)' }]} />
    </View>
  );
});

/** Indoor places with no sun in the drawing: walking out of them, the daylight fills the doorway. */
const NO_SUN: SceneBg[] = ['coffee_shop', 'supermarket', 'gym', 'tv_majlis', 'book_reading'];
/** Places where the dirt on the lens is blown sand. */
const DUSTY: SceneBg[] = ['desert_camp', 'street_sun'];

// ---------- overlays ----------
function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 360 480" preserveAspectRatio="xMidYMid slice">
      {children}
    </Svg>
  );
}

function Star({ x, y, s, warm }: { x: number; y: number; s: number; warm?: boolean }) {
  const c = warm ? '#FFF4C9' : '#FFFFFF';
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Circle cx={0} cy={0} r={64} fill="url(#fx-halo)" />
      <Circle cx={0} cy={0} r={30} fill="url(#fx-halo)" />
      <Polygon points="-112,0 0,-3.200 112,0 0,3.200" fill={c} opacity={0.92} />
      <Polygon points="0,-74 2.600,0 0,74 -2.600,0" fill={c} opacity={0.85} />
      <Polygon points="-52,-52 2,-2 52,52 -2,2" fill={c} opacity={0.6} />
      <Polygon points="52,-52 2,2 -52,52 -2,-2" fill={c} opacity={0.6} />
      <Polygon points="-70,-26 0,-1.500 70,26 0,1.500" fill={c} opacity={0.4} />
      <Polygon points="70,-26 0,1.500 -70,26 0,-1.500" fill={c} opacity={0.4} />
      <Circle cx={0} cy={0} r={11} fill="#FFFFFF" />
    </G>
  );
}

const Halo = () => (
  <RadialGradient id="fx-halo" cx="0.5" cy="0.5" r="0.5">
    <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" /><Stop offset="0.35" stopColor="#FFF6D6" stopOpacity="0.5" /><Stop offset="1" stopColor="#FFF6D6" stopOpacity="0" />
  </RadialGradient>
);

/** Heavy eyelids: the view narrows from top and bottom. `amount` 0..1. */
function Lids({ t, base, swing, h }: { t: SharedValue<number>; base: number; swing: number; h: number }) {
  const top = useAnimatedStyle(() => ({ transform: [{ translateY: (-1 + base + swing * t.value) * h }] }));
  const bottom = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - (base + swing * t.value) * 0.7) * h }] }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[s.lid, { top: 0 }, top]}>
        <Svg width="100%" height="100%" viewBox="0 0 360 240" preserveAspectRatio="none">
          <Defs><LinearGradient id="fx-lid-t" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#2A0F0C" stopOpacity="1" /><Stop offset="0.78" stopColor="#2A0F0C" stopOpacity="0.97" /><Stop offset="1" stopColor="#2A0F0C" stopOpacity="0" /></LinearGradient></Defs>
          <Path d="M0 0 H360 V190 Q180 290 0 190Z" fill="url(#fx-lid-t)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[s.lid, { bottom: 0 }, bottom]}>
        <Svg width="100%" height="100%" viewBox="0 0 360 240" preserveAspectRatio="none">
          <Defs><LinearGradient id="fx-lid-b" x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor="#2A0F0C" stopOpacity="1" /><Stop offset="0.8" stopColor="#2A0F0C" stopOpacity="0.97" /><Stop offset="1" stopColor="#2A0F0C" stopOpacity="0" /></LinearGradient></Defs>
          <Path d="M0 240 H360 V44 Q180 -36 0 44Z" fill="url(#fx-lid-b)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

function Pulse({ t, from, to, scale = 0, children }: { t: SharedValue<number>; from: number; to: number; scale?: number; children: React.ReactNode }) {
  const st = useAnimatedStyle(() => ({ opacity: from + (to - from) * t.value, transform: [{ scale: 1 + scale * t.value }] }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>{children}</Animated.View>;
}

function Sway({ t, bg, variant }: { t: SharedValue<number>; bg: SceneBg; variant: SceneVariant }) {
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: (t.value - 0.5) * 26 }, { rotate: `${(t.value - 0.5) * 5}deg` }, { scale: 1.1 }] }));
  const b = useAnimatedStyle(() => ({ opacity: 0.5, transform: [{ translateX: (0.5 - t.value) * 34 }, { rotate: `${(0.5 - t.value) * 7}deg` }, { scale: 1.12 }] }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, a]}><SceneArt bg={bg} variant={variant} /></Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, b]}><SceneArt bg={bg} variant={variant} /></Animated.View>
    </View>
  );
}

function AltBlur({ t, flip, children }: { t: SharedValue<number>; flip?: boolean; children: React.ReactNode }) {
  const st = useAnimatedStyle(() => ({ opacity: flip ? 1 - t.value : t.value }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>{children}</Animated.View>;
}

/** The view with the problem on it: what the customer sees before the right lens. */
export const ProblemScene = memo(function ProblemScene({ bg, fx, w, h, reduce = false, live = true }: { bg: SceneBg; fx: SceneFx; w: number; h: number; reduce?: boolean; live?: boolean }) {
  const m = META[bg] ?? META.street_sun;
  const variant = variantOf(bg, fx);
  const t = useSharedValue(0.5);
  const slow = fx === 'screen_fatigue' || fx === 'multi_distance' || fx === 'sun_dark_change';
  useEffect(() => {
    if (reduce || !live) { cancelAnimation(t); t.set(fx === 'screen_fatigue' ? 0.7 : fx === 'swim_motion' ? 0.9 : 0.5); return; }
    t.set(0);
    t.set(withRepeat(withTiming(1, { duration: slow ? 1700 : fx === 'swim_motion' ? 1300 : 1100, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(t);
  }, [fx, live, reduce, slow, t]);
  const sc = m.screen ?? m.mid;
  const door = NO_SUN.includes(bg) ? [180, 190, 1.9] : m.lights[0];
  const blur = (zone: Box, r?: number) => <BlurZone bg={bg} variant={variant} w={w} h={h} zone={zone} r={r} />;
  let layers: React.ReactNode = null;
  switch (fx) {
    case 'night_glare': layers = (<>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(190,200,255,0.10)' }]} />
      {bg === 'night_rain' && (
        <Overlay>
          <Defs><LinearGradient id="fx-wet" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" /><Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></LinearGradient></Defs>
          {m.lights.map(([x, y, k], i) => <Rect key={i} x={x - 9 * k} y={Math.max(y, 240)} width={18 * k} height={150 * k} rx={9 * k} fill={i === 2 || i === 4 || i === 5 ? '#FF5A4D' : 'url(#fx-wet)'} opacity={i === 2 || i === 4 || i === 5 ? 0.5 : 0.75} />)}
          <Path d="M-10 380 Q120 150 330 110" stroke="#DCE6FF" strokeWidth={34} fill="none" opacity={0.2} strokeLinecap="round" />
          <Path d="M20 410 Q150 220 360 190" stroke="#DCE6FF" strokeWidth={22} fill="none" opacity={0.18} strokeLinecap="round" />
          {[[60, 120, 13], [150, 60, 10], [236, 150, 14], [320, 70, 11], [40, 250, 12], [300, 250, 13], [180, 110, 9], [120, 200, 11], [270, 320, 12], [210, 350, 10]].map(([x, y, r], i) => (
            <G key={i}><Circle cx={x} cy={y} r={r} fill="#DCE6FF" opacity={0.34} /><Circle cx={x} cy={y} r={r} fill="none" stroke="#FFFFFF" strokeWidth={1.5} opacity={0.6} /><Circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.28} fill="#FFFFFF" opacity={0.9} /></G>
          ))}
        </Overlay>
      )}
      <Pulse t={t} from={0.82} to={1} scale={0.035}><Overlay><Defs><Halo /></Defs>{m.lights.map(([x, y, k], i) => <Star key={i} x={x} y={y} s={k} warm />)}</Overlay></Pulse>
    </>); break;
    case 'screen_blue': layers = (<>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(40,110,255,0.26)' }]} />
      <Pulse t={t} from={0.8} to={1} scale={0.03}><Overlay>
        <Defs><RadialGradient id="fx-blue" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#E8F2FF" stopOpacity="0.98" /><Stop offset="0.3" stopColor="#6FA8FF" stopOpacity="0.8" /><Stop offset="1" stopColor="#2D6BFF" stopOpacity="0" /></RadialGradient></Defs>
        <Ellipse cx={sc[0] + sc[2] / 2} cy={sc[1] + sc[3] / 2} rx={sc[2] * 1.15} ry={sc[3] * 1.2} fill="url(#fx-blue)" />
        <Polygon points={`${sc[0] - 150},${sc[1] + sc[3] / 2} ${sc[0] + sc[2] / 2},${sc[1] + sc[3] / 2 - 5} ${sc[0] + sc[2] + 150},${sc[1] + sc[3] / 2} ${sc[0] + sc[2] / 2},${sc[1] + sc[3] / 2 + 5}`} fill="#DCEBFF" opacity={0.9} />
      </Overlay></Pulse>
    </>); break;
    case 'screen_fatigue': layers = (<>
      {blur(ALL, 5.5)}
      <Overlay>
        <Defs><RadialGradient id="fx-tired" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" /><Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></RadialGradient></Defs>
        <Ellipse cx={sc[0] + sc[2] / 2} cy={sc[1] + sc[3] / 2} rx={sc[2] * 0.9} ry={sc[3] * 0.95} fill="url(#fx-tired)" />
      </Overlay>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(120,40,30,0.10)' }]} />
      <Lids t={t} base={0.3} swing={0.2} h={h} />
    </>); break;
    case 'sun_uv': layers = (<>
      <Pulse t={t} from={0.86} to={1} scale={0.03}><Overlay>
        <Defs><Halo /><RadialGradient id="fx-sun" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" /><Stop offset="0.45" stopColor="#FFFBE8" stopOpacity="0.9" /><Stop offset="1" stopColor="#FFF6D0" stopOpacity="0" /></RadialGradient></Defs>
        <Rect x={0} y={0} width={360} height={480} fill="#FFFDF2" opacity={0.42} />
        <Circle cx={m.lights[0][0]} cy={m.lights[0][1]} r={250} fill="url(#fx-sun)" />
        {m.lights.map(([x, y, k], i) => <Star key={i} x={x} y={y} s={k * 1.2} />)}
      </Overlay></Pulse>
      <Lids t={t} base={0.24} swing={0.04} h={h} />
    </>); break;
    case 'sun_dark_change': layers = (<>
      <Pulse t={t} from={0.35} to={1}><Overlay>
        <Defs><Halo /><RadialGradient id="fx-sun2" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" /><Stop offset="0.5" stopColor="#FFFBE8" stopOpacity="0.88" /><Stop offset="1" stopColor="#FFF6D0" stopOpacity="0" /></RadialGradient></Defs>
        <Rect x={0} y={0} width={360} height={480} fill="#FFFDF2" opacity={0.45} />
        <Circle cx={door[0]} cy={door[1]} r={260} fill="url(#fx-sun2)" />
        <Star x={door[0]} y={door[1]} s={door[2] * 1.15} />
      </Overlay></Pulse>
      <Overlay>
        <Path d="M0 0 H360 V480 H306 V96 Q306 52 262 52 H98 Q54 52 54 96 V480 H0Z" fill="#241512" />
        <Path d="M54 480 V96 Q54 52 98 52 H262 Q306 52 306 96 V480" stroke="#4A2E22" strokeWidth={7} fill="none" />
        <Circle cx={288} cy={282} r={7} fill="#DBC28A" />
      </Overlay>
    </>); break;
    case 'reflections': layers = variant === 'glare' ? (
      <Pulse t={t} from={0.0} to={0.22}><View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }]} /></Pulse>
    ) : (
      <Pulse t={t} from={0.74} to={1} scale={0.02}><Overlay>
        <Defs>
          <LinearGradient id="fx-ref" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.9" /><Stop offset="1" stopColor="#B8F5DC" stopOpacity="0.55" /></LinearGradient>
          <RadialGradient id="fx-ring" cx="0.5" cy="0.5" r="0.5"><Stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0" /><Stop offset="0.78" stopColor="#FFFFFF" stopOpacity="0.95" /><Stop offset="1" stopColor="#D8C9FF" stopOpacity="0" /></RadialGradient>
        </Defs>
        <G transform="rotate(-10 110 150)">
          {[[30, 70], [118, 70], [30, 166], [118, 166]].map(([x, y], i) => <Rect key={i} x={x} y={y} width={80} height={88} rx={4} fill="url(#fx-ref)" opacity={0.78} />)}
        </G>
        <Circle cx={262} cy={150} r={64} fill="url(#fx-ring)" />
        <G transform="rotate(-8 180 300)">
          <Rect x={36} y={262} width={150} height={15} rx={7.5} fill="#FFFFFF" opacity={0.92} />
          <Rect x={206} y={262} width={132} height={15} rx={7.5} fill="#FFFFFF" opacity={0.92} />
          <Rect x={30} y={254} width={162} height={31} rx={15} fill="#DFFFF2" opacity={0.4} />
          <Rect x={200} y={254} width={144} height={31} rx={15} fill="#DFFFF2" opacity={0.4} />
        </G>
        <Polygon points="190,480 286,250 340,250 250,480" fill="#FFFFFF" opacity={0.42} />
        <Polygon points="264,480 332,318 356,318 300,480" fill="#C9F5E4" opacity={0.42} />
        <Ellipse cx={120} cy={372} rx={62} ry={18} fill="#FFFFFF" opacity={0.5} />
      </Overlay></Pulse>
    ); break;
    case 'smudge_scratch': layers = (
      <Overlay>
        <Defs><RadialGradient id="fx-grease" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.78" /><Stop offset="0.6" stopColor="#F3EEDD" stopOpacity="0.5" /><Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></RadialGradient></Defs>
        <Rect x={0} y={0} width={360} height={480} fill="#F5F0E4" opacity={0.2} />
        {DUSTY.includes(bg) && (<>
          <Rect x={0} y={0} width={360} height={480} fill="#D9A85C" opacity={0.34} />
          {[[-20, 90, 26], [-20, 230, 34], [-20, 360, 24]].map(([x, y, sw], i) => <Path key={i} d={`M${x} ${y} Q90 ${y - 44} 180 ${y - 6} Q270 ${y + 34} 380 ${y - 20}`} stroke="#F0D9A8" strokeWidth={sw} fill="none" opacity={0.42} strokeLinecap="round" />)}
          {Array.from({ length: 34 }, (_, i) => <Circle key={i} cx={(i * 97 + 23) % 360} cy={(i * 151 + 41) % 480} r={1.6 + (i % 4) * 0.9} fill={i % 3 ? '#F6E2B4' : '#A87B3E'} opacity={0.8} />)}
        </>)}
        <Ellipse cx={120} cy={170} rx={120} ry={84} fill="url(#fx-grease)" transform="rotate(-24 120 170)" />
        <Ellipse cx={256} cy={318} rx={110} ry={80} fill="url(#fx-grease)" transform="rotate(18 256 318)" />
        <Ellipse cx={90} cy={388} rx={70} ry={48} fill="url(#fx-grease)" />
        {[[128, 176, -24], [250, 310, 30]].map(([x, y, a], i) => (
          <G key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
            {[10, 18, 26, 34, 42].map((r) => <Ellipse key={r} cx={0} cy={0} rx={r * 0.8} ry={r} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.75} strokeDasharray={`${r * 1.5} ${r * 0.35}`} />)}
          </G>
        ))}
        {[[20, 120, 210, 40], [150, 30, 330, 170], [40, 300, 190, 430], [210, 210, 350, 250], [250, 380, 330, 470], [60, 230, 120, 250]].map(([x1, y1, x2, y2], i) => (
          <G key={i}>
            <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFFFFF" strokeWidth={2.4} opacity={0.95} strokeLinecap="round" />
            <Line x1={x1 + 2} y1={y1 + 2.5} x2={x2 + 2} y2={y2 + 2.5} stroke="#3A3A3A" strokeWidth={1} opacity={0.4} strokeLinecap="round" />
          </G>
        ))}
        {[[300, 90], [44, 60], [200, 420], [320, 230], [160, 250]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={3 + (i % 3)} fill="#FFFFFF" opacity={0.7} />)}
      </Overlay>
    ); break;
    case 'near_blur': layers = blur(m.near, 6); break;
    case 'far_blur': layers = blur(m.far, 6); break;
    case 'kid_myopia': layers = blur(m.far, 7); break;
    case 'desk_mid_blur': layers = blur(m.mid, 6); break;
    case 'multi_distance': layers = reduce || !live ? (<>{blur(m.near, 6)}{blur(m.far, 6)}</>) : (<>
      <AltBlur t={t}>{blur(m.near, 6)}</AltBlur>
      <AltBlur t={t} flip>{blur(m.far, 6)}</AltBlur>
    </>); break;
    case 'swim_motion': layers = <Sway t={t} bg={bg} variant={variant} />; break;
    case 'thick_edges': layers = variant === 'thick' ? null : (
      <Overlay>
        {[0, 1, 2, 3, 4].map((i) => <Rect key={i} x={-30 + i * 9} y={-30 + i * 9} width={420 - i * 18} height={540 - i * 18} rx={120} fill="none" stroke={i % 2 ? '#BFD9E8' : '#FFFFFF'} strokeWidth={9} opacity={0.75 - i * 0.1} />)}
        <Rect x={-40} y={-40} width={440} height={560} rx={130} fill="none" stroke="#1E1415" strokeWidth={46} />
      </Overlay>
    ); break;
    case 'sport_wide': layers = (<>
      {blur([0, 0, 104, 480], 9)}
      {blur([256, 0, 104, 480], 9)}
      <Overlay>
        <Defs>
          <LinearGradient id="fx-side-l" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#1E1415" stopOpacity="0.9" /><Stop offset="1" stopColor="#1E1415" stopOpacity="0" /></LinearGradient>
          <LinearGradient id="fx-side-r" x1="1" y1="0" x2="0" y2="0"><Stop offset="0" stopColor="#1E1415" stopOpacity="0.9" /><Stop offset="1" stopColor="#1E1415" stopOpacity="0" /></LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={104} height={480} fill="url(#fx-side-l)" /><Rect x={256} y={0} width={104} height={480} fill="url(#fx-side-r)" />
        <Path d="M104 0 Q88 240 104 480" stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.7} /><Path d="M256 0 Q272 240 256 480" stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.7} />
      </Overlay>
    </>); break;
    default: layers = null;
  }
  return (
    <View pointerEvents="none" style={{ width: w, height: h, overflow: 'hidden', backgroundColor: '#F6F2EA' }}>
      <View style={StyleSheet.absoluteFill}><SceneArt bg={bg} variant={variant} /></View>
      {layers}
    </View>
  );
});

/** The same view through the right lens: sharp and calm. The lens that darkens outdoors and the orange gaming lens keep their tint. */
export const ClearScene = memo(function ClearScene({ bg, fx, w, h }: { bg: SceneBg; fx: SceneFx; w: number; h: number }) {
  const sun = fx === 'sun_dark_change';
  return (
    <View pointerEvents="none" style={{ width: w, height: h, overflow: 'hidden', backgroundColor: '#F6F2EA' }}>
      <View style={StyleSheet.absoluteFill}><SceneArt bg={bg} /></View>
      {sun && <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(64,40,18,0.26)' }]} />}
      {fx === 'screen_blue' && <View style={[StyleSheet.absoluteFill, { backgroundColor: bg === 'gaming' ? 'rgba(240,138,36,0.20)' : 'rgba(255,214,140,0.10)' }]} />}
    </View>
  );
});

const s = StyleSheet.create({
  lid: { position: 'absolute', left: 0, right: 0, height: '100%' },
});
