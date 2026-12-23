// Barakat icon set v2.6.0: generated from the design kit (uiux/tools/lib.py). 24x24 grid, 1.75 stroke, round caps.
import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { c: string };
/* eslint-disable react/display-name */
const G: Record<string, (p: P) => React.ReactNode> = {
  menu: () => <><Path d="M4 7h16M4 12h16M4 17h10" /></>,
  search: () => <><Circle cx="11" cy="11" r="6.5" /><Path d="m16 16 4 4" /></>,
  bag: () => <><Path d="M5.5 8h13l1 12h-15z" /><Path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></>,
  heart: () => <><Path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z" /></>,
  user: () => <><Circle cx="12" cy="8.5" r="3.7" /><Path d="M4.5 20c1-3.8 4-5.5 7.5-5.5s6.5 1.7 7.5 5.5" /></>,
  home: () => <><Path d="M4 11 12 4l8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5z" /></>,
  grid: () => <><Rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><Rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><Rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><Rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>,
  eye: () => <><Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><Circle cx="12" cy="12" r="3" /></>,
  glasses: () => <><Circle cx="6.8" cy="13.5" r="3.8" /><Circle cx="17.2" cy="13.5" r="3.8" /><Path d="M10.6 13c.9-.8 1.9-.8 2.8 0M3 13l1.2-6M21 13l-1.2-6" /></>,
  face: () => <><Path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><Circle cx="9" cy="11.5" r="2" /><Circle cx="15" cy="11.5" r="2" /><Path d="M11 11.5h2M9.5 16c1.6 1 3.4 1 5 0" /></>,
  chev: () => <><Path d="m9 5 7 7-7 7" /></>,
  back: () => <><Path d="M19 12H5M11 6l-6 6 6 6" /></>,
  x: () => <><Path d="m6 6 12 12M18 6 6 18" /></>,
  down: () => <><Path d="m5 9 7 7 7-7" /></>,
  filter: () => <><Path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><Circle cx="16" cy="7" r="2" /><Circle cx="8" cy="17" r="2" /></>,
  sort: () => <><Path d="M7 5v14M7 19l-3-3M7 19l3-3M17 19V5M17 5l-3 3M17 5l3 3" /></>,
  check: () => <><Path d="m5 12.5 4.5 4.5L19 7.5" /></>,
  plus: () => <><Path d="M12 5v14M5 12h14" /></>,
  minus: () => <><Path d="M5 12h14" /></>,
  truck: () => <><Path d="M3 6.5h11v10H3zM14 10h4l3 3v3.5h-7z" /><Circle cx="7.5" cy="17.5" r="1.8" /><Circle cx="17.5" cy="17.5" r="1.8" /></>,
  store: () => <><Path d="M4 10v9.5h16V10M3 6.5 4.5 4h15L21 6.5v1.2a2.8 2.8 0 0 1-5.6.3 2.8 2.8 0 0 1-5.6 0A2.9 2.9 0 0 1 3 7.7z" /><Path d="M10 19.5v-5h4v5" /></>,
  pin: () => <><Path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><Circle cx="12" cy="10" r="2.4" /></>,
  phone: () => <><Path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 5 5.6 1.5 1.5 0 0 1 6.5 4z" /></>,
  chat: () => <><Path d="M12 4a8 8 0 0 0-6.9 12L4 20l4.2-1.100A8 8 0 1 0 12 4z" /><Path d="M9.3 9.5c0 2.5 2.2 4.8 5 5.2" /></>,
  cal: () => <><Rect x="4" y="5.5" width="16" height="14.5" rx="2" /><Path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  clock: () => <><Circle cx="12" cy="12" r="8" /><Path d="M12 7.5V12l3 2" /></>,
  shield: () => <><Path d="M12 3.5 19 6v5.5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" /><Path d="m9 12 2.2 2.2L15 10.5" /></>,
  ruler: () => <><Rect x="2.5" y="8.5" width="19" height="7" rx="1.5" /><Path d="M6.5 8.5v3M10 8.5v2M13.5 8.5v3M17 8.5v2" /></>,
  star: () => <><Path d="m12 4 2.5 5.2 5.7.8-4.100 4 1 5.7L12 17l-5.100 2.7 1-5.7-4.100-4 5.7-.8z" /></>,
  bell: () => <><Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0" /></>,
  gift: () => <><Rect x="4" y="10" width="16" height="10" rx="1.5" /><Path d="M3 7h18v3H3zM12 7v13M12 7s-1-3.5-3.5-3.5a1.8 1.8 0 0 0 0 3.5zM12 7s1-3.5 3.5-3.5a1.8 1.8 0 0 1 0 3.5z" /></>,
  card: () => <><Rect x="3" y="5.5" width="18" height="13" rx="2" /><Path d="M3 10h18M7 15h4" /></>,
  upload: () => <><Path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M5 19.5h14" /></>,
  edit: () => <><Path d="M5 19.5h3.5L19 9l-3.5-3.5L5 16zM14 7l3.5 3.5" /></>,
  globe: () => <><Circle cx="12" cy="12" r="8.5" /><Path d="M3.5 12h17M12 3.5c2.5 2.3 3.5 5.3 3.5 8.5s-1 6.2-3.5 8.5c-2.5-2.3-3.5-5.3-3.5-8.5s1-6.2 3.5-8.5z" /></>,
  trash: () => <><Path d="M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13" /></>,
  info: () => <><Circle cx="12" cy="12" r="8.5" /><Path d="M12 11v5.5M12 7.8v.2" /></>,
  refresh: () => <><Path d="M19.5 12a7.5 7.5 0 1 1-2.5-5.6M19.5 4.5v4h-4" /></>,
  wifi: () => <><Path d="M3 9a13.5 13.5 0 0 1 18 0M6 12.5a9 9 0 0 1 12 0M9 16a4.5 4.5 0 0 1 6 0M4 4l16 16" /><Circle cx="12" cy="19" r=".6" /></>,
  alert: () => <><Path d="M12 4 21 19.5H3z" /><Path d="M12 10v4.5M12 17v.2" /></>,
  lock: () => <><Rect x="5" y="10.5" width="14" height="9.5" rx="2" /><Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  box: () => <><Path d="m12 3.5 8 4v9l-8 4-8-4v-9zM4 7.5l8 4 8-4M12 11.5v9" /></>,
  ear: () => <><Path d="M7 9.5a5.5 5.5 0 0 1 11 0c0 3.5-3 4-3.5 6.5-.4 2-1.6 3.5-3.5 3.5a3 3 0 0 1-3-3" /><Path d="M10 10a2.5 2.5 0 0 1 5 0c0 1.5-1.5 1.8-2 3" /></>,
  share: () => <><Path d="M12 15V4M8 7.5 12 4l4 3.5M6 12v7.5h12V12" /></>,
  compare: () => <><Path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4" /></>,
  cam: () => <><Path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z" /><Circle cx="12" cy="13" r="3.5" /></>,
  doc: () => <><Path d="M6.5 3.5h8l3.5 3.5v13.5h-11.5zM14.5 3.5V7H18M9.5 12h5M9.5 15.5h5" /></>,
  drop: () => <><Circle cx="12" cy="12" r="7.5" /><Circle cx="12" cy="12" r="3" /></>,
  sun: () => <><Circle cx="12" cy="12" r="4" /><Path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></>,
  wallet: () => <><Path d="M4 7.5h15a1 1 0 0 1 1 1V19H5a1 1 0 0 1-1-1zM4 7.5V6a1.5 1.5 0 0 1 1.5-1.5H17v3" /><Circle cx="16" cy="13.5" r="1" /></>,
  out: () => <><Path d="M10 4.5H5v15h5M9.5 12H20M16 8l4 4-4 4" /></>,
  kid: () => <><Circle cx="12" cy="12" r="8" /><Path d="M9 14.5c1.8 1.6 4.2 1.6 6 0" /><Circle cx="9" cy="10.5" r=".7" /><Circle cx="15" cy="10.5" r=".7" /></>,
  tune: () => <><Path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3" /><Circle cx="12" cy="12" r="5.5" /></>,
  bot: () => <><Path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5z" /><Circle cx="9.1" cy="10.5" r="2" /><Circle cx="14.9" cy="10.5" r="2" /><Path d="M11.1 10.5h1.8" /></>,
  send: () => <><Path d="M20 4 3.5 10.5l6.5 3 3 6.5zM10 13.5 20 4" /></>,
  img: () => <><Rect x="4" y="5" width="16" height="14" rx="2" /><Circle cx="9" cy="10" r="1.6" /><Path d="m5 17 4.5-4 3.5 3 2.5-2 3.5 3" /></>,
  spark: () => <><Path d="m11 4 1.7 4.8L17.5 10.5l-4.8 1.7L11 17l-1.7-4.8L4.5 10.5l4.8-1.7zM18 15l.8 2.2 2.2.8-2.2.8L18 21l-.8-2.2-2.2-.8 2.2-.8z" /></>,
  scan: () => <><Path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16" /></>,
  apple: ({ c }) => <><Path d="M15.5 5.5c-.9 1-2.100 1.3-2.9 1.2 0-1.8 1.5-3.2 2.9-3.2 0 .7-.1 1.3 0 2zM18.5 16.5c-.8 2-2 4-3.5 4-1.2 0-1.6-.7-3-.7s-1.9.7-3 .7c-2 0-4.5-4.2-4.5-7.5 0-3 2-4.8 4-4.8 1.3 0 2.3.8 3.2.8.8 0 2-.9 3.5-.9 1.2 0 2.5.7 3.2 1.8-2.5 1.5-2.100 5.3.1 6.6z" fill={c} stroke="none" /></>,
};

export type IconName = 'menu' | 'search' | 'bag' | 'heart' | 'user' | 'home' | 'grid' | 'eye' | 'glasses' | 'face' | 'chev' | 'back' | 'x' | 'down' | 'filter' | 'sort' | 'check' | 'plus' | 'minus' | 'truck' | 'store' | 'pin' | 'phone' | 'chat' | 'cal' | 'clock' | 'shield' | 'ruler' | 'star' | 'bell' | 'gift' | 'card' | 'upload' | 'edit' | 'globe' | 'trash' | 'info' | 'refresh' | 'wifi' | 'alert' | 'lock' | 'box' | 'ear' | 'share' | 'compare' | 'cam' | 'doc' | 'drop' | 'sun' | 'wallet' | 'out' | 'kid' | 'tune' | 'bot' | 'send' | 'img' | 'spark' | 'scan' | 'apple';
const MIRROR = new Set<string>(['chev', 'back', 'truck', 'out', 'send']);

/** Stroke icon from the design kit. `flip` mirrors direction icons in RTL (pass the screen's rtl flag). `filled` fills the shape (wished heart). */
export function Icon({ name, size = 24, color = '#111111', flip, filled, weight }: { name: IconName; size?: number; color?: string; flip?: boolean; filled?: boolean; weight?: number }) {
  const g = G[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth={weight ?? (size <= 14 ? 2.2 : 1.75)} strokeLinecap="round" strokeLinejoin="round"
      style={flip && MIRROR.has(name) ? { transform: [{ scaleX: -1 }] } : undefined}>
      {g ? g({ c: color }) : null}
    </Svg>
  );
}
