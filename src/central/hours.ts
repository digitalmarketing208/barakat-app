// Pure opening-hours maths, always in Saudi time (UTC+3 all year, no DST), independent of the phone's time zone.
// Hours strings: "HH:MM-HH:MM" or split shifts "HH:MM-HH:MM,HH:MM-HH:MM". "" = closed that day.
// A close of "00:00" means midnight; a close earlier than the open (e.g. "21:00-01:00") runs past midnight
// and counts for the early hours of the next day.

import { activeStore } from '../config';

export type Schedule = { hours: string; fri: string };
/** [startMinute, endMinute] of one shift; end may exceed 1440 when the shift runs past midnight. */
export type Shift = [number, number];

export const KSA_OFFSET_MS = 3 * 3600 * 1000;
/** Branch local time of the active country (Saudi UTC+3, UAE UTC+4; neither has DST). */
const offsetMs = () => activeStore().utcOffsetMin * 60000;
const DAY = 1440;

export function ksaNow(d = new Date()) {
  const k = new Date(d.getTime() + offsetMs());
  return { day: k.getUTCDay(), minutes: k.getUTCHours() * 60 + k.getUTCMinutes() };
}

const toMin = (s: string): number | null => {
  const m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(s);
  if (!m) return null;
  const h = Number(m[1]), mm = Number(m[2]);
  return h > 24 || mm > 59 ? null : h * 60 + mm;
};

/** Parses an hours string into sorted shifts. Malformed parts are ignored (so bad data reads as closed, never open). */
export function parseShifts(s: string | undefined | null): Shift[] {
  if (!s) return [];
  const out: Shift[] = [];
  for (const part of s.split(',')) {
    const [a, b] = part.split('-');
    if (a === undefined || b === undefined) continue;
    const o = toMin(a), c0 = toMin(b);
    if (o == null || c0 == null) continue;
    const c = c0 <= o ? c0 + DAY : c0; // "00:00" close or past-midnight close
    if (c - o <= 0 || c - o > DAY) continue;
    out.push([o, c]);
  }
  return out.sort((x, y) => x[0] - y[0]);
}

/** Hours string for a weekday (0 = Sunday … 5 = Friday). */
export const dayHours = (s: Schedule, day: number) => (day === 5 ? s.fri : s.hours);
export const shiftsFor = (s: Schedule, day: number) => parseShifts(dayHours(s, day));

export const hhmm = (min: number) => {
  const m = ((min % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export type OpenState = {
  open: boolean;
  /** open and closing within `soonMin` minutes */
  closingSoon: boolean;
  /** HH:MM closing time of the current shift (when open) */
  closesAt: string | null;
  /** HH:MM of the next opening (when closed); null if no opening in the next 7 days */
  opensAt: string | null;
  /** days from today until `opensAt`: 0 = later today, 1 = tomorrow, … */
  opensInDays: number | null;
  /** closed between two shifts today (split shift break) */
  onBreak: boolean;
};

export function openState(s: Schedule, at: Date = new Date(), soonMin = 60): OpenState {
  const { day, minutes } = ksaNow(at);
  const today = shiftsFor(s, day);
  // shifts of yesterday that run past midnight still count now
  const spill = shiftsFor(s, (day + 6) % 7).filter(([, c]) => c > DAY).map(([o, c]): Shift => [o - DAY, c - DAY]);
  for (const [o, c] of [...spill, ...today]) {
    if (minutes >= o && minutes < c) {
      return { open: true, closingSoon: c - minutes <= soonMin, closesAt: hhmm(c), opensAt: null, opensInDays: null, onBreak: false };
    }
  }
  const later = today.find(([o]) => o > minutes);
  if (later) {
    const onBreak = today.some(([, c]) => c <= minutes);
    return { open: false, closingSoon: false, closesAt: null, opensAt: hhmm(later[0]), opensInDays: 0, onBreak };
  }
  for (let i = 1; i <= 7; i++) {
    const next = shiftsFor(s, (day + i) % 7)[0];
    if (next) return { open: false, closingSoon: false, closesAt: null, opensAt: hhmm(next[0]), opensInDays: i, onBreak: false };
  }
  return { open: false, closingSoon: false, closesAt: null, opensAt: null, opensInDays: null, onBreak: false };
}

export const isOpenAt = (s: Schedule, at: Date = new Date()) => openState(s, at).open;

/**
 * Bookable slot start times (HH:MM) for a day: every `step` minutes inside each shift, the last one at least
 * `tail` minutes before that shift ends. With `afterMin` (minutes since KSA midnight) only later slots are kept.
 */
export function slotsFor(s: Schedule, day: number, opts: { step?: number; tail?: number; afterMin?: number } = {}): string[] {
  const step = opts.step ?? 60, tail = opts.tail ?? 45;
  const res: string[] = [];
  for (const [o, c] of shiftsFor(s, day)) {
    for (let m = Math.ceil(o / 30) * 30; m <= Math.min(c, DAY) - tail; m += step) {
      if (opts.afterMin != null && m <= opts.afterMin) continue;
      res.push(hhmm(m));
    }
  }
  return res;
}

export const fmt12 = (t: string, ar: boolean) => {
  const v = toMin(t);
  if (v == null) return t;
  const h = Math.floor(v / 60) % 24, m = v % 60;
  const suffix = h >= 12 ? (ar ? 'م' : 'PM') : (ar ? 'ص' : 'AM');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
};

/** Human hours line, e.g. "9:30 AM - 12:00 PM, 4:00 PM - 10:00 PM"; `closedLabel` when closed. */
export function hoursLabel(s: string, ar: boolean, closedLabel: string): string {
  const sh = parseShifts(s);
  if (!sh.length) return closedLabel;
  return sh.map(([o, c]) => `${fmt12(hhmm(o), ar)} - ${fmt12(hhmm(c), ar)}`).join(ar ? '، ' : ', ');
}

/** YYYY-MM-DD of a Saudi calendar day `offset` days after `at`. */
export function ksaDate(at: Date | number, offset = 0) {
  const d = new Date((typeof at === 'number' ? at : at.getTime()) + offsetMs() + offset * 86400000);
  return { iso: d.toISOString().slice(0, 10), dow: d.getUTCDay(), date: d.getUTCDate(),
    /** absolute instant of that Saudi midnight */
    midnight: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - offsetMs() };
}
