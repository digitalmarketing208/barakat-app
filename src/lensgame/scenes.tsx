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

// ---------- the sixteen views ----------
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
  ((bg === 'mirror_face' || bg === 'photo_selfie') && fx === 'thick_edges' ? 'thick' : (bg === 'mirror_face' || bg === 'photo_selfie') && fx === 'reflections' ? 'glare' : 'plain');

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
  else if (fx === 'thick_edges' || fx === 'reflections') p = bg === 'mirror_face' ? [180, 196] : bg === 'photo_selfie' ? [180, 220] : [180, 230];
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
  const blur = (zone: Box, r?: number) => <BlurZone bg={bg} variant={variant} w={w} h={h} zone={zone} r={r} />;
  let layers: React.ReactNode = null;
  switch (fx) {
    case 'night_glare': layers = (<>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(190,200,255,0.10)' }]} />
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
        <Circle cx={m.lights[0][0]} cy={m.lights[0][1]} r={260} fill="url(#fx-sun2)" />
        <Star x={m.lights[0][0]} y={m.lights[0][1]} s={m.lights[0][2] * 1.15} />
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
