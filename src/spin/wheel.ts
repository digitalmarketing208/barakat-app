// Pure maths for the Barakat Spin wheel. No React, no native modules: runs in tests (npx tsx) and as
// Reanimated worklets on the UI thread (functions marked 'worklet').
//
// Conventions
// - Angles are degrees. Wheel-frame angle 0 is 12 o'clock and grows clockwise (the order the API lists segments).
// - Segment i covers [i * a, (i + 1) * a) with a = 360 / n.
// - `rotation` is the clockwise rotation applied to the wheel view. The pointer is fixed at 12 o'clock, so the
//   wheel-frame angle under the pointer is mod(-rotation, 360).
// - The prize is ALWAYS decided by the server. The only randomness here is a cosmetic offset inside the
//   server's segment (`jitter`), so the wheel does not stop dead centre every time.

export type SpinLang = 'ar' | 'en';

/** Largest cosmetic offset from the segment centre, as a fraction of the segment width (keeps clear of the edges). */
export const JITTER_MAX = 0.32;
/** Full extra turns before the wheel settles on the server's segment. */
export const DEFAULT_TURNS = 4;

export function mod(a: number, n: number): number {
  'worklet';
  return ((a % n) + n) % n;
}

export function clamp(v: number, lo: number, hi: number): number {
  'worklet';
  return v < lo ? lo : v > hi ? hi : v;
}

/** Width of one segment in degrees. n must be a positive integer. */
export function segmentAngle(n: number): number {
  'worklet';
  return n >= 1 ? 360 / Math.floor(n) : 360;
}

/** [start, end) of segment i in wheel-frame degrees. */
export function segmentBounds(i: number, n: number): [number, number] {
  'worklet';
  const a = segmentAngle(n);
  return [i * a, (i + 1) * a];
}

/** Wheel-frame angle of the centre of segment i. */
export function segmentCentre(i: number, n: number): number {
  'worklet';
  return (i + 0.5) * segmentAngle(n);
}

/** Index of the segment under the 12 o'clock pointer for a given wheel rotation. */
export function segmentAtRotation(rotation: number, n: number): number {
  'worklet';
  if (!(n >= 1)) return 0;
  const k = Math.floor(n);
  const i = Math.floor(mod(-rotation, 360) / (360 / k));
  return i >= k ? k - 1 : i;
}

/**
 * Rotation at which the wheel must stop so the pointer sits on segment `index`, offset by `jitter`
 * (fraction of the segment width, clamped to ±JITTER_MAX) and at least `turns` full turns past `current`.
 * Always returns a value > current (the wheel only turns clockwise).
 */
export function targetRotation(current: number, index: number, n: number, turns: number = DEFAULT_TURNS, jitter: number = 0): number {
  'worklet';
  const k = n >= 1 ? Math.floor(n) : 1;
  const i = clamp(Math.floor(index), 0, k - 1);
  const a = 360 / k;
  const j = clamp(Number.isFinite(jitter) ? jitter : 0, -JITTER_MAX, JITTER_MAX);
  const wheelAngle = (i + 0.5 + j) * a;
  const restMod = mod(-wheelAngle, 360);
  const base = current + Math.max(0, Math.floor(turns)) * 360;
  let delta = mod(restMod - base, 360);
  if (delta < 1e-6 && turns <= 0) delta = 360;
  return base + delta;
}

/** Cosmetic offset only: never used to choose a segment. `rand` is injectable for tests. */
export function cosmeticJitter(rand: () => number = Math.random): number {
  return (clamp(rand(), 0, 1) * 2 - 1) * JITTER_MAX;
}

/**
 * Duration (ms) of an ease-out-cubic deceleration over `distance` degrees that starts at `velocity` deg/ms.
 * Ease-out cubic has initial speed 3 * distance / duration, so matching it keeps the hand-over seamless.
 */
export function landingDuration(distance: number, velocity: number, min = 2600, max = 6800): number {
  'worklet';
  const v = velocity > 0.05 ? velocity : 0.05;
  return clamp((3 * Math.abs(distance)) / v, min, max);
}

/** Point on a circle for a wheel-frame angle (0 = 12 o'clock, clockwise). */
/**
 * Rotation (deg, clockwise) for a segment label so it never reads upside-down at rest.
 * `centreDeg` is the segment centre (0 = 12 o'clock, clockwise). Tangential labels (few segments) would be
 * upside-down on the lower half and radial labels (many segments, rotated by centre - 90) on the left half;
 * in both cases a label whose rotation falls strictly between 90 and 270 degrees gets an extra 180.
 */
export function labelRotation(centreDeg: number, radial: boolean): number {
  const base = radial ? centreDeg - 90 : centreDeg;
  const m = mod(base, 360);
  return m > 90 && m < 270 ? base + 180 : base;
}

export function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const t = (deg * Math.PI) / 180;
  return { x: cx + r * Math.sin(t), y: cy - r * Math.cos(t) };
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** SVG path for the wedge between wheel-frame angles a0 and a1. */
export function wedgePath(cx: number, cy: number, r: number, a0: number, a1: number): string {
  if (a1 - a0 >= 359.999) {
    return `M ${r2(cx)} ${r2(cy - r)} A ${r} ${r} 0 1 1 ${r2(cx - 0.01)} ${r2(cy - r)} Z`;
  }
  const p0 = polar(cx, cy, r, a0);
  const p1 = polar(cx, cy, r, a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${r2(cx)} ${r2(cy)} L ${r2(p0.x)} ${r2(p0.y)} A ${r} ${r} 0 ${large} 1 ${r2(p1.x)} ${r2(p1.y)} Z`;
}

/** Splits a label into at most two balanced lines on a space. */
export function splitLabel(label: string, maxLine = 11): string[] {
  const s = String(label || '').trim().replace(/\s+/g, ' ');
  if (s.length <= maxLine || !s.includes(' ')) return [s];
  const words = s.split(' ');
  let best: string[] = [s];
  let bestScore = Infinity;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' ');
    const b = words.slice(k).join(' ');
    const score = Math.max(a.length, b.length);
    if (score < bestScore) { bestScore = score; best = [a, b]; }
  }
  return best;
}

/** Relative luminance of '#RRGGBB' (0 black .. 1 white). Bad input counts as mid grey. */
export function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(hex || '').trim());
  if (!m) return 0.5;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  const ch = [0, 2, 4].map((o) => parseInt(h.slice(o, o + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export const isHexColor = (v: unknown): v is string => typeof v === 'string' && /^#([0-9a-f]{6}|[0-9a-f]{3})$/i.test(v.trim());

/**
 * Default colours for n segments from [primary, light, accent, deep]: primary / light / accent / light …
 * No two neighbours share a colour; `deep` replaces the last one when it would match the first (odd n).
 */
export function segmentColors(n: number, palette: [string, string, string, string]): string[] {
  const [primary, light, accent, deep] = palette;
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(i % 2 === 1 ? light : i % 4 === 0 ? primary : accent);
  if (n > 2 && out[n - 1] === out[0]) out[n - 1] = deep;
  return out;
}

// ---------- countdown ----------

/** Milliseconds from `now` until the ISO time (0 when past or unparsable). */
export function msUntil(iso: string | null | undefined, now: number = Date.now()): number {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.max(0, t - now) : 0;
}

export function splitDuration(ms: number): { d: number; h: number; m: number; s: number } {
  const total = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  return { d: Math.floor(total / 86400), h: Math.floor((total % 86400) / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

export const toArabicDigits = (s: string) => s.replace(/[0-9]/g, (c) => String.fromCharCode(0x0660 + Number(c)));

const pad = (n: number) => String(n).padStart(2, '0');

function arabicDays(d: number): string {
  if (d === 1) return 'يوم';
  if (d === 2) return 'يومان';
  if (d >= 3 && d <= 10) return `${d} أيام`;
  return `${d} يوماً`;
}

/**
 * Countdown text. Under a day: "03:15:09" (or "03:15" without seconds).
 * With days: EN "2d 03:15:09", AR "يومان و 03:15:09". `arabicDigits` swaps 0-9 for ٠-٩ in Arabic.
 */
export function formatCountdown(ms: number, lang: SpinLang, opts: { seconds?: boolean; arabicDigits?: boolean } = {}): string {
  const { d, h, m, s } = splitDuration(ms);
  const clock = opts.seconds === false ? `${pad(h)}:${pad(m)}` : `${pad(h)}:${pad(m)}:${pad(s)}`;
  let out: string;
  if (lang === 'ar') out = d > 0 ? `${arabicDays(d)} و ${clock}` : clock;
  else out = d > 0 ? `${d}d ${clock}` : clock;
  return lang === 'ar' && opts.arabicDigits ? toArabicDigits(out) : out;
}
