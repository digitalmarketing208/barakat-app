// «وش عدسته؟» / Lens Rush – the screen: intro with a playable demo, the round, the result, the lens album,
// the ranking and the terms. Bright optical-shop look: white, red and black; the scenes bring the colour and
// gold is kept for combos and unlocked cards. Guests can play everything; signing in is pitched only once a
// score has earned something. When the server says prizes_on=false every prize and discount promise disappears.
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Clipboard, LayoutChangeEvent, Platform, Pressable, ScrollView, Share, StyleProp, StyleSheet, Switch, View, ViewStyle, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import Svg, { Circle } from 'react-native-svg';
import type { RootParams } from '../types';
import { colors, font, shadow } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { useDir } from '../discovery/dir';
import { Enter, PressableScale } from '../discovery/motion';
import { ProgressBar } from '../account/kit';
import { readToken } from '../rewards/session';
import { gameApi } from '../game/api';
import type { BoardResponse, Coupon, FinishResponse, GameConfig, GameError, MeGameResponse, RewardTier, StartResponse } from '../game/types';
import { CUSTOMERS, LENSES } from './content';
import { createLensGame, pick, stepLens, todaySeed } from './engine';
import { UNLOCK_AT, completeDaily, getDaily, getLensData, recordRound, riyadhDay, type LensData, type LensMiss } from './storage';
import { ROUND_TICKS, TICK_HZ, type Customer, type Lens, type LensAction, type LensEvent, type LensState } from './types';
import { LensDisc, LensStage, buzz, type StageHandle, type Verdict } from './LensTray';
import { SceneArt } from './scenes';
import { fill, num, shortDate, useLensStrings, type LensStrings } from './strings';

// ---------- services (the preview swaps them for mocks) ----------
export interface LensServices {
  api: {
    config: () => Promise<GameConfig>;
    start: () => Promise<StartResponse>;
    finish: (game_id: string, log: LensAction[]) => Promise<FinishResponse>;
    board: () => Promise<BoardResponse>;
    me: () => Promise<MeGameResponse>;
    setShowName: (v: boolean) => Promise<unknown>;
  };
  store: {
    getData: () => Promise<LensData>;
    getDaily: () => Promise<{ done: boolean; streak: number; score: number }>;
    recordRound: (round: { score: number; right: string[]; misses: LensMiss[] }) => Promise<{ unlocked: string[]; newBest: boolean }>;
    completeDaily: (score: number) => Promise<void>;
  };
  /** True when a Barakat Rewards member is signed in on this phone. */
  isMember: () => Promise<boolean>;
}
const REAL: LensServices = {
  api: {
    config: gameApi.config, start: () => gameApi.start('lens'), finish: (id, log) => gameApi.finish(id, log),
    board: () => gameApi.board('lens'), me: gameApi.me, setShowName: gameApi.setShowName,
  },
  store: { getData: getLensData, getDaily, recordRound, completeDaily },
  isMember: async () => !!(await readToken().catch(() => null)),
};
export type LensViewName = 'intro' | 'play' | 'result' | 'album' | 'board' | 'rules';
/** Preview only: opens the screen in a given state. */
export type LensDemo = {
  view?: LensViewName; daily?: boolean; seed?: number; card?: string;
  result?: { score: number; right: string[]; misses: LensMiss[]; combo: number };
};

const errCode = (e: unknown): GameError => {
  const c = (e as { code?: unknown } | null)?.code;
  return typeof c === 'string' ? (c as GameError) : 'network';
};
const localSeed = () => (Math.floor(Math.random() * 0x7fffffff) ^ Date.now()) | 0;
const EMPTY: LensData = { best: 0, mastery: {}, dailyDay: '', dailyScore: 0, streak: 0, misses: [] };

const C = {
  bg: colors.card, soft: colors.bg, ink: colors.text, muted: colors.muted, line: colors.line, red: colors.red, gold: colors.gold, white: colors.card,
  ok: colors.success, scrim: 'rgba(30,20,21,0.55)', lid: '#1A0C0C',
};
const LOCKUP = require('../../assets/brand/logo-lockup-color.png');
const LOCKUP_RATIO = 1200 / 159;
const lensById = (id: string): Lens | undefined => LENSES.find((l) => l.id === id);
const customerById = (id: string): Customer | undefined => CUSTOMERS.find((c) => c.id === id);

// ---------- small parts ----------
function Lockup({ height }: { height: number }) {
  const S = useLensStrings();
  return <Image source={LOCKUP} contentFit="contain" accessibilityLabel={S.brand} style={{ height, width: height * LOCKUP_RATIO }} />;
}

function Cta({ title, onPress, icon, kind = 'red', busy, style }: { title: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap; kind?: 'red' | 'line' | 'soft'; busy?: boolean; style?: StyleProp<ViewStyle> }) {
  const { row } = useDir();
  const fg = kind === 'red' ? C.white : C.ink;
  return (
    <PressableScale onPress={() => { buzz.tap(); onPress(); }} disabled={busy} to={0.97} accessibilityRole="button" accessibilityLabel={title}
      style={[s.cta, { flexDirection: row }, kind === 'red' && { backgroundColor: C.red }, kind === 'soft' && { backgroundColor: C.soft }, kind === 'line' && { borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.white }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : (<>
        {icon && <Ionicons name={icon} size={19} color={fg} />}
        <T numberOfLines={1} style={{ color: fg, fontFamily: font.bold, fontSize: 16, textAlign: 'center', flexShrink: 1 }}>{title}</T>
      </>)}
    </PressableScale>
  );
}

function RoundBtn({ icon, label, onPress, onScene }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; onScene?: boolean }) {
  return (
    <Pressable onPress={() => { buzz.tap(); onPress(); }} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} style={[s.roundBtn, onScene && s.onScene]}>
      <Ionicons name={icon} size={21} color={C.ink} />
    </Pressable>
  );
}

function Header({ title, onBack, right }: { title?: string; onBack: () => void; right?: React.ReactNode }) {
  const S = useLensStrings();
  const { row, back } = useDir();
  return (
    <View style={[s.header, { flexDirection: row }]}>
      <RoundBtn icon={title ? back : 'close'} label={title ? S.back : S.close} onPress={onBack} />
      {title
        ? <T numberOfLines={1} accessibilityRole="header" style={{ flex: 1, fontFamily: font.black, fontSize: 20 }}>{title}</T>
        : <View style={{ flex: 1, alignItems: 'center' }}><Lockup height={20} /></View>}
      {right ?? <View style={{ width: 44 }} />}
    </View>
  );
}

const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
const Label = ({ children }: { children: React.ReactNode }) => <T style={{ color: C.red, fontFamily: font.bold, fontSize: 13 }}>{children}</T>;

function Notice({ icon, title, sub, children }: { icon: keyof typeof Ionicons.glyphMap; title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 }}>
      <View style={s.noticeIcon}><Ionicons name={icon} size={30} color={C.red} /></View>
      <T style={{ fontFamily: font.black, fontSize: 21, textAlign: 'center' }}>{title}</T>
      {!!sub && <T style={{ color: C.muted, fontSize: 14.5, textAlign: 'center' }}>{sub}</T>}
      {children}
    </View>
  );
}

function countdown(S: LensStrings, iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const h = Math.floor(ms / 3600000);
  if (h < 1) return S.endsSoon;
  return h >= 24 ? fill(S.endsIn, { d: Math.floor(h / 24), h: h % 24 }) : fill(S.endsInHours, { h });
}

function CouponTicket({ c, onUse }: { c: Coupon; onUse: () => void }) {
  const S = useLensStrings();
  const { row } = useDir();
  const [copied, setCopied] = useState(false);
  const copy = () => {
    try { Clipboard.setString(c.code); } catch { /* no clipboard on this device: the code stays selectable */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <View style={[s.ticket, { flexDirection: row }]}>
      <View style={s.ticketStub}>
        <T style={{ color: C.red, fontFamily: font.black, fontSize: 30, lineHeight: 42, textAlign: 'center' }}>{c.percent}%</T>
        <T style={{ fontFamily: font.bold, fontSize: 13, textAlign: 'center' }}>{S.couponOff}</T>
      </View>
      <View style={{ flex: 1, padding: 12, gap: 6 }}>
        <T selectable style={{ fontFamily: font.black, fontSize: 19, letterSpacing: 1.2, writingDirection: 'ltr' }}>{c.code}</T>
        <T style={{ color: C.muted, fontSize: 12 }}>
          {c.min_order_sar > 0 ? fill(S.couponMin, { n: c.min_order_sar }) : S.couponNoMin}{shortDate(c.expires_at) ? ` · ${fill(S.couponUntil, { d: shortDate(c.expires_at) })}` : ''}
        </T>
        <View style={{ flexDirection: row, gap: 8, marginTop: 2 }}>
          <Pressable onPress={() => { buzz.tap(); copy(); }} accessibilityRole="button" accessibilityLabel={S.copy} style={[s.ticketBtn, { flexDirection: row, borderWidth: 1.5, borderColor: C.ink }]}>
            <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color={C.ink} />
            <T style={{ fontFamily: font.bold, fontSize: 14 }}>{copied ? S.copied : S.copy}</T>
          </Pressable>
          <Pressable onPress={() => { buzz.tap(); copy(); onUse(); }} accessibilityRole="button" accessibilityLabel={S.use} style={[s.ticketBtn, { backgroundColor: C.red, flex: 1 }]}>
            <T style={{ color: C.white, fontFamily: font.bold, fontSize: 14, textAlign: 'center' }}>{S.use}</T>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function PrizeCard({ cfg, tiers }: { cfg: GameConfig; tiers: RewardTier[] }) {
  const S = useLensStrings();
  const { lang } = useI18n();
  const { row } = useDir();
  const left = countdown(S, cfg.week_ends_at);
  const prize = cfg.weekly_prize && cfg.weekly_prize.game === 'lens' ? cfg.weekly_prize : null;
  if (!prize && tiers.length === 0) return null;
  return (
    <Card style={{ gap: 12 }}>
      {prize && (
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Label>{S.prizeTitle}</Label>
            {!!left && <T style={{ color: C.muted, fontSize: 12 }}>{left}</T>}
          </View>
          <T style={{ fontFamily: font.black, fontSize: 19 }}>{lang === 'ar' ? prize.ar : prize.en}</T>
          <T style={{ color: C.muted, fontSize: 13 }}>{S.prizeRule}{prize.winners > 1 ? ` · ${fill(S.prizeWinners, { n: prize.winners })}` : ''}</T>
        </View>
      )}
      {prize && tiers.length > 0 && <View style={{ height: 1, backgroundColor: C.line }} />}
      {tiers.length > 0 && (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Label>{S.tiersTitle}</Label>
            {!prize && !!left && <T style={{ color: C.muted, fontSize: 12 }}>{left}</T>}
          </View>
          <View style={{ flexDirection: row, gap: 8 }}>
            {tiers.map((t) => (
              <View key={t.id} style={s.tier}>
                <T style={{ color: C.red, fontFamily: font.black, fontSize: 18, textAlign: 'center' }}>{fill(S.tierOff, { p: t.percent })}</T>
                <T style={{ fontSize: 11.5, textAlign: 'center' }}>{fill(S.tierLine, { score: t.score })}</T>
              </View>
            ))}
          </View>
          <T style={{ color: C.muted, fontSize: 12 }}>{S.tiersNote}</T>
        </View>
      )}
    </Card>
  );
}

function CountUp({ to, reduce }: { to: number; reduce: boolean }) {
  const [n, setN] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce || to <= 0) { const id = setTimeout(() => setN(to), 0); return () => clearTimeout(id); }
    const t0 = Date.now();
    const id = setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / 900);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p >= 1) clearInterval(id);
    }, 33);
    return () => clearInterval(id);
  }, [reduce, to]);
  return <T accessibilityLabel={String(to)} style={{ color: C.red, fontFamily: font.black, fontSize: 56, lineHeight: 76, textAlign: 'center' }}>{num(n)}</T>;
}

const Dots = ({ n, of = UNLOCK_AT }: { n: number; of?: number }) => (
  <View style={{ flexDirection: 'row', gap: 4, direction: 'ltr' }}>
    {Array.from({ length: of }, (_, i) => <View key={i} style={[s.dot, i < n && { backgroundColor: n >= of ? C.gold : C.ink, borderColor: n >= of ? C.gold : C.ink }]} />)}
  </View>
);

function RankRow({ rank, name, score, me }: { rank: number; name: string; score: number; me: boolean }) {
  const { row } = useDir();
  return (
    <View style={[s.rank, { flexDirection: row }, me && { borderColor: C.red, borderWidth: 2 }]}>
      <View style={[s.rankNo, rank <= 3 && { backgroundColor: C.ink }]}><T style={{ color: rank <= 3 ? C.white : C.ink, fontFamily: font.black, fontSize: 14, textAlign: 'center' }}>{rank}</T></View>
      <T numberOfLines={1} style={{ flex: 1, fontFamily: me ? font.black : font.bold, fontSize: 15 }}>{name}</T>
      <T style={{ fontFamily: font.black, fontSize: 16, color: me ? C.red : C.ink }}>{num(score)}</T>
    </View>
  );
}

// ---------- the round ----------
type RoundEnd = { score: number; right: number; wrong: number; combo: number; rightIds: string[]; misses: LensMiss[]; log: LensAction[] };
type Shown = { key: number; customer: Customer; lenses: Lens[]; answer: number; no: number };
type Feedback =
  | { id: number; k: 'right'; points: number; combo: number; bonus: number; lens: Lens; word: string }
  | { id: number; k: 'wrong' | 'timeout'; lens: Lens }
  | { id: number; k: 'end'; text: string };

const present = (g: LensState, key: number): Shown | null => {
  const t = g.turn;
  if (!t) return null;
  const customer = CUSTOMERS[t.customer];
  const answerLens = LENSES.findIndex((l) => l.id === customer.answer);
  return { key, customer, lenses: t.tray.map((i) => LENSES[i]), answer: Math.max(0, t.tray.indexOf(answerLens)), no: g.turnNo };
};

const TimerRing = memo(function TimerRing({ left, frac, label }: { left: number; frac: number; label: string }) {
  const r = 20, len = 2 * Math.PI * r;
  const low = left <= 10;
  return (
    <View style={[s.ring, s.onScene]} accessibilityRole="timer" accessibilityLabel={label}>
      <Svg width={50} height={50} viewBox="0 0 50 50" style={StyleSheet.absoluteFill}>
        <Circle cx={25} cy={25} r={r} stroke={C.line} strokeWidth={4} fill="none" />
        <Circle cx={25} cy={25} r={r} stroke={C.red} strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - Math.max(0, Math.min(1, frac)))} transform="rotate(-90 25 25)" />
      </Svg>
      <T style={{ fontFamily: font.black, fontSize: 16, lineHeight: 22, textAlign: 'center', color: low ? C.red : C.ink }}>{left}</T>
    </View>
  );
});

function PlayRound({ seed, daily, verified, reduce, onEnd, onQuit, onRestart }: {
  seed: number; daily: boolean; verified: boolean; reduce: boolean;
  onEnd: (r: RoundEnd) => void; onQuit: () => void; onRestart: () => void;
}) {
  const S = useLensStrings();
  const { lang } = useI18n();
  const { row } = useDir();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const [box, setBox] = useState({ w: Math.min(win.width, 480), h: win.height });
  // the engine's round object is mutated in place by pick() and stepLens(); it is created once per round
  const [game] = useState(() => createLensGame(seed));
  const [shown, setShown] = useState<Shown | null>(() => present(game, 1));
  const [hud, setHud] = useState({ score: 0, hearts: 3, combo: 0, left: Math.ceil(ROUND_TICKS / TICK_HZ), frac: 1 });
  const [fb, setFb] = useState<Feedback | null>(null);
  const [paused, setPaused] = useState(false);
  const [touched, setTouched] = useState(false);
  const stage = useRef<StageHandle>(null);
  const hold = useRef(false), pausedRef = useRef(false), ended = useRef(false), alive = useRef(true);
  const tally = useRef<{ rightIds: string[]; misses: LensMiss[] }>({ rightIds: [], misses: [] });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const fbId = useRef(0);
  const limit = useSharedValue(1);
  const blink = useSharedValue(0);
  const later = useCallback((fn: () => void, ms: number) => { timers.current.push(setTimeout(() => { if (alive.current) fn(); }, ms)); }, []);
  useEffect(() => { alive.current = true; const list = timers.current; return () => { alive.current = false; list.forEach(clearTimeout); }; }, []);
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  // a call, a notification or the app switcher: stop the clock
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st !== 'active' && !ended.current) setPaused(true); });
    return () => sub.remove();
  }, []);

  const syncHud = useCallback(() => {
    const g = game;
    const left = Math.max(0, Math.ceil((g.endsAt - g.tick) / TICK_HZ));
    setHud((h) => (h.score === g.score && h.hearts === g.hearts && h.combo === g.combo && h.left === left ? h
      : { score: g.score, hearts: g.hearts, combo: g.combo, left, frac: (g.endsAt - g.tick) / ROUND_TICKS }));
  }, [game]);

  const finish = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    const g = game;
    onEnd({ score: g.score, right: g.right, wrong: g.wrong, combo: g.bestCombo, rightIds: tally.current.rightIds, misses: tally.current.misses, log: g.log.slice() });
  }, [game, onEnd]);

  /** After a reveal: skip what is left of the engine's own pause and show the next customer. */
  const advance = useCallback(() => {
    const g = game;
    let guard = 0;
    while (!g.over && !g.turn && guard++ < 400) stepLens(g);
    if (g.over) { finish(); return; }
    const swap = () => {
      setShown((cur) => present(g, (cur?.key ?? 0) + 1));
      setFb(null);
      limit.set(1);
      hold.current = false;
      syncHud();
    };
    if (reduce) { swap(); return; }
    blink.set(withSequence(withTiming(1, { duration: 110, easing: Easing.in(Easing.quad) }), withTiming(1, { duration: 70 }), withTiming(0, { duration: 200, easing: Easing.out(Easing.quad) })));
    later(swap, 130);
  }, [game, blink, finish, later, limit, reduce, syncHud]);

  const onEvents = useCallback((events: LensEvent[]) => {
    const g = game;
    const timedOut = events.some((ev) => ev.k === 'timeout');
    for (const ev of events) {
      if (ev.k === 'timeout') {
        hold.current = true;
        if (shown) tally.current.misses.push({ customer: shown.customer.id, answer: shown.customer.answer, picked: null });
        buzz.warn();
        stage.current?.showAnswer();
        const id = ++fbId.current;
        setFb({ id, k: 'timeout', lens: LENSES[ev.answer] });
        later(() => { if (hold.current && fbId.current === id && !g.over) advance(); else if (fbId.current === id) finish(); }, 5600);
      } else if (ev.k === 'over' && !timedOut) {
        hold.current = true;
        buzz.warn();
        setFb({ id: ++fbId.current, k: 'end', text: S.timeUp });
        later(finish, 900);
      }
    }
    syncHud();
  }, [game, S.timeUp, advance, finish, later, shown, syncHud]);

  // the clock: fixed 60 Hz steps, stopped while paused or while a reveal is on screen
  useEffect(() => {
    let raf = 0, last = Date.now(), acc = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const now = Date.now();
      const dt = Math.min(120, now - last);
      last = now;
      const g = game;
      if (pausedRef.current || hold.current || g.over) return;
      acc += dt;
      const step = 1000 / TICK_HZ;
      let events: LensEvent[] = [];
      while (acc >= step && !hold.current && !g.over) {
        acc -= step;
        const ev = stepLens(g);
        if (ev.length) { events = events.concat(ev); break; }
      }
      if (events.length) onEvents(events);
      else if (g.turn) { limit.set(Math.max(0, 1 - (g.tick - g.turn.shownAt) / g.turn.limit)); syncHud(); }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [game, limit, onEvents, syncHud]);

  const onPick = useCallback((i: number): Verdict => {
    const g = game;
    if (pausedRef.current || hold.current || !shown) return 'ignored';
    const events = pick(g, i);
    if (!events.length) return 'ignored';
    hold.current = true;
    const first = events[0];
    if (first.k === 'right') {
      tally.current.rightIds.push(LENSES[first.lens].id);
      const words = [S.right1, S.right2, S.right3, S.right4];
      setFb({ id: ++fbId.current, k: 'right', points: first.points, combo: first.combo, bonus: Math.round(first.bonusTicks / TICK_HZ), lens: LENSES[first.lens], word: words[(g.right - 1) % words.length] });
      if (first.combo >= 3) later(() => buzz.combo(), 160);
      syncHud();
      return 'right';
    }
    if (first.k === 'wrong') {
      tally.current.misses.push({ customer: shown.customer.id, answer: shown.customer.answer, picked: LENSES[first.lens].id });
      const id = ++fbId.current;
      setFb({ id, k: 'wrong', lens: LENSES[first.answer] });
      later(() => { if (hold.current && fbId.current === id) advance(); }, 6000);
      syncHud();
      return 'wrong';
    }
    hold.current = false;
    return 'ignored';
  }, [game, S.right1, S.right2, S.right3, S.right4, advance, later, shown, syncHud]);

  const onCleared = useCallback(() => {
    // a right answer moves on by itself; after a miss the player reads the reason and taps Next
    setFb((cur) => { if (cur?.k === 'right') later(advance, reduce ? 500 : 620); return cur; });
  }, [advance, later, reduce]);

  const W = box.w;
  const padB = Math.max(insets.bottom, 10);
  const BUBBLE = 92, OVER = 24, TRAY = 124, HINT = 22;
  const fixed = BUBBLE - OVER + TRAY + HINT + padB;
  // the view takes the top two thirds; on tall phones it grows a little rather than leave a gap under the tray
  const sceneH = Math.round(Math.max(240, Math.min(box.h - fixed, Math.min(box.h * 0.69, Math.max(box.h * 0.665, box.h - fixed - 36)))));
  const spare = Math.max(0, box.h - sceneH - fixed);
  const limitStyle = useAnimatedStyle(() => ({ width: `${limit.value * 100}%` }));
  const lidTop = useAnimatedStyle(() => ({ transform: [{ translateY: (-1 + blink.value) * (sceneH / 2 + 2) }] }));
  const lidBottom = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - blink.value) * (sceneH / 2 + 2) }] }));
  const onBox = (e: LayoutChangeEvent) => { const { width, height } = e.nativeEvent.layout; if (Math.abs(width - box.w) > 1 || Math.abs(height - box.h) > 1) setBox({ w: width, h: height }); };
  const comboWord = (n: number) => (n >= 5 ? S.combo5 : n === 4 ? S.combo4 : n === 3 ? S.combo3 : n === 2 ? S.combo2 : '');
  if (!shown) return <View style={s.root} onLayout={onBox} />;
  const says = lang === 'ar' ? shown.customer.says.ar : shown.customer.says.en;
  const miss = fb && (fb.k === 'wrong' || fb.k === 'timeout') ? fb : null;
  const hit = fb && fb.k === 'right' ? fb : null;
  const nameOf = (l: Lens) => (lang === 'ar' ? l.ar : l.en);

  return (
    <View style={s.root} onLayout={onBox}>
      <LensStage key={shown.key} ref={stage} width={W} sceneHeight={sceneH} bg={shown.customer.bg} fx={shown.customer.fx} lenses={shown.lenses} answer={shown.answer}
        onPick={(i) => { setTouched(true); return onPick(i); }} onCleared={onCleared} disabled={paused} reduce={reduce} live={!paused}
        hud={(
          <View style={[s.hud, { top: insets.top + 8, flexDirection: row }]}>
            <RoundBtn icon="pause" label={S.pause} onPress={() => setPaused(true)} onScene />
            <View style={[s.pill, s.onScene, { flexDirection: 'row', gap: 3 }]} accessibilityLabel={fill(S.heartsLeft, { n: hud.hearts })}>
              {[0, 1, 2].map((i) => <Ionicons key={i} name={i < hud.hearts ? 'heart' : 'heart-outline'} size={18} color={i < hud.hearts ? C.red : C.muted} />)}
            </View>
            <View style={{ flex: 1 }} />
            {hud.combo >= 2 && (
              <Animated.View key={hud.combo} entering={reduce ? undefined : ZoomIn.duration(220)} style={[s.pill, { backgroundColor: C.gold }]}>
                <T style={{ fontFamily: font.black, fontSize: 15, writingDirection: 'ltr' }}>x{Math.min(5, hud.combo)}</T>
              </Animated.View>
            )}
            <View style={[s.pill, s.onScene, { minWidth: 64 }]} accessibilityLabel={`${S.score} ${hud.score}`}>
              <T style={{ fontFamily: font.black, fontSize: 18, textAlign: 'center' }}>{num(hud.score)}</T>
            </View>
            <TimerRing left={hud.left} frac={hud.frac} label={fill(S.secondsLeft, { n: hud.left })} />
          </View>
        )}>
        <View style={[s.bubble, { marginTop: -OVER, minHeight: BUBBLE, marginBottom: Math.round(spare * 0.4) }]}>
          <View style={s.limitTrack}><Animated.View style={[s.limitFill, limitStyle]} /></View>
          {miss ? (
            <Animated.View key={`m${miss.id}`} entering={reduce ? undefined : FadeIn.duration(200)} style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T numberOfLines={1} style={{ fontFamily: font.black, fontSize: 15 }}>
                  <T style={{ color: C.red, fontFamily: font.black, fontSize: 15 }}>{miss.k === 'wrong' ? S.wrongTitle : S.timeoutTitle}</T>{' · '}{fill(S.answerWas, { lens: nameOf(miss.lens) })}
                </T>
                <T numberOfLines={2} style={{ fontSize: 13.5 }}>{lang === 'ar' ? miss.lens.tip.ar : miss.lens.tip.en}</T>
              </View>
              <Pressable onPress={() => { buzz.tap(); advance(); }} accessibilityRole="button" accessibilityLabel={S.next} style={s.nextBtn}>
                <T style={{ color: C.white, fontFamily: font.bold, fontSize: 14, textAlign: 'center' }}>{S.next}</T>
              </Pressable>
            </Animated.View>
          ) : hit ? (
            <Animated.View key={`h${hit.id}`} entering={reduce ? undefined : FadeIn.duration(160)} style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
              <View style={[s.avatar, { backgroundColor: C.ok }]}><Ionicons name="checkmark" size={22} color={C.white} /></View>
              <View style={{ flex: 1 }}>
                <T numberOfLines={1} style={{ fontFamily: font.black, fontSize: 15 }}>{nameOf(hit.lens)}</T>
                <T numberOfLines={2} style={{ fontSize: 13.5 }}>{lang === 'ar' ? hit.lens.tip.ar : hit.lens.tip.en}</T>
              </View>
            </Animated.View>
          ) : (
            <Animated.View key={`q${shown.key}`} entering={reduce ? undefined : FadeIn.duration(220)} style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
              <View style={s.avatar}><Ionicons name="eye" size={20} color={C.white} /></View>
              <View style={{ flex: 1 }} accessibilityLabel={`${S.customerSays}: ${says}`}>
                <T numberOfLines={3} style={{ fontFamily: font.bold, fontSize: 15.5 }}>{says}</T>
              </View>
            </Animated.View>
          )}
        </View>
      </LensStage>
      <T numberOfLines={1} style={{ color: C.muted, fontSize: 12, textAlign: 'center', height: HINT, paddingHorizontal: 12 }}>
        {!touched ? S.dragHint : daily ? S.daily : !verified ? S.practice : ''}
      </T>

      {/* a blink between two customers */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: sceneH, overflow: 'hidden' }}>
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: sceneH / 2 + 2, backgroundColor: C.lid }, lidTop]} />
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, height: sceneH / 2 + 2, backgroundColor: C.lid }, lidBottom]} />
      </View>

      {hit && (
        <Animated.View key={`p${hit.id}`} pointerEvents="none" entering={reduce ? FadeIn : ZoomIn.springify().damping(11)} exiting={FadeOut.duration(160)}
          style={{ position: 'absolute', left: 0, width: W, top: sceneH * 0.3, alignItems: 'center', gap: 8 }}>
          <View style={[s.pop, { flexDirection: row }]}>
            <T style={{ fontFamily: font.black, fontSize: 24, lineHeight: 34 }}>{hit.word}</T>
            <T style={{ color: C.red, fontFamily: font.black, fontSize: 24, lineHeight: 34, writingDirection: 'ltr' }}>+{num(hit.points)}</T>
          </View>
          <View style={{ flexDirection: row, gap: 6 }}>
            {hit.combo >= 2 && <View style={[s.pill, { backgroundColor: C.gold }]}><T style={{ fontFamily: font.black, fontSize: 14 }}>{comboWord(hit.combo)} <T style={{ fontFamily: font.black, fontSize: 14, writingDirection: 'ltr' }}>x{Math.min(5, hit.combo)}</T></T></View>}
            {hit.bonus > 0 && <View style={[s.pill, s.onScene]}><T style={{ fontFamily: font.bold, fontSize: 14 }}>{fill(S.plusTime, { n: hit.bonus })}</T></View>}
          </View>
        </Animated.View>
      )}
      {fb?.k === 'end' && (
        <Animated.View pointerEvents="none" entering={reduce ? FadeIn : ZoomIn.duration(220)} style={{ position: 'absolute', left: 0, width: W, top: sceneH * 0.36, alignItems: 'center' }}>
          <View style={s.pop}><T style={{ fontFamily: font.black, fontSize: 24, lineHeight: 34 }}>{fb.text}</T></View>
        </Animated.View>
      )}

      {paused && (
        <View style={[StyleSheet.absoluteFill, s.veil]} accessibilityViewIsModal>
          <View style={s.sheet}>
            <T style={{ fontFamily: font.black, fontSize: 24, textAlign: 'center' }}>{S.paused}</T>
            <Cta title={S.resume} icon="play" onPress={() => setPaused(false)} />
            <Cta title={S.endRound} kind="line" onPress={finish} />
            <Cta title={S.restart} kind="line" onPress={onRestart} />
            <Pressable onPress={onQuit} accessibilityRole="button" style={s.link}>
              <T style={{ color: C.muted, fontFamily: font.bold, fontSize: 14, textAlign: 'center' }}>{S.quit}</T>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

// ---------- the demo on the first screen ----------
function Demo({ width, height, reduce, onSolved }: { width: number; height: number; reduce: boolean; onSolved: () => void }) {
  const S = useLensStrings();
  const { lang } = useI18n();
  const { row } = useDir();
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  const setup = useMemo(() => {
    const customer = customerById('dammam') ?? CUSTOMERS[0];
    const right = lensById(customer.answer) ?? LENSES[0];
    const others = LENSES.filter((l) => l.id !== right.id && !customer.close.includes(l.id) && (l.id === 'lifelong' || l.id === 'plus-mobile'));
    const wrong = others.length >= 2 ? others.slice(0, 2) : LENSES.filter((l) => l.id !== right.id && !customer.close.includes(l.id)).slice(0, 2);
    return { customer, right, lenses: [wrong[0], right, wrong[1]].filter(Boolean) as Lens[] };
  }, []);
  const answer = setup.lenses.indexOf(setup.right);
  return (
    <View style={s.demo}>
      <LensStage key={round} width={width} sceneHeight={height} bg={setup.customer.bg} fx={setup.customer.fx} lenses={setup.lenses} answer={answer} rounded={18}
        onPick={(i) => (i === answer ? 'right' : 'wrong')} onCleared={() => { setDone(true); onSolved(); }} reduce={reduce} hint>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 10, paddingTop: 10, paddingHorizontal: 4, minHeight: 62 }}>
          <View style={[s.avatar, done && { backgroundColor: C.ok }]}><Ionicons name={done ? 'checkmark' : 'eye'} size={20} color={C.white} /></View>
          <View style={{ flex: 1 }}>
            <T numberOfLines={2} style={{ fontFamily: font.bold, fontSize: 14.5 }}>
              {done ? (lang === 'ar' ? setup.right.tip.ar : setup.right.tip.en) : (lang === 'ar' ? setup.customer.says.ar : setup.customer.says.en)}
            </T>
          </View>
          {done && (
            <Pressable onPress={() => { buzz.tap(); setDone(false); setRound((n) => n + 1); }} accessibilityRole="button" accessibilityLabel={S.demoAgain} hitSlop={8} style={s.again}>
              <Ionicons name="refresh" size={18} color={C.ink} />
            </Pressable>
          )}
        </View>
      </LensStage>
      <T style={{ color: done ? C.ink : C.muted, fontFamily: done ? font.bold : font.regular, fontSize: 13, textAlign: 'center', marginTop: 2 }}>{done ? S.demoDone : `${S.demoHint}. ${S.demoTap}`}</T>
    </View>
  );
}

// ---------- the screen ----------
type Result = RoundEnd & {
  newBest: boolean; unlocked: string[]; daily: boolean; gameId: string | null;
  submit: 'none' | 'sending' | 'ok' | 'fail' | 'rejected'; resp: FinishResponse | null;
};
type Round = { key: number; seed: number; gameId: string | null; daily: boolean };

export function LensGameView({ services = REAL, demo }: { services?: LensServices; demo?: LensDemo }) {
  const S = useLensStrings();
  const { lang } = useI18n();
  const { row, arrow, flip } = useDir();
  const sep = flip ? { borderRightWidth: 1, borderColor: C.line } : { borderLeftWidth: 1, borderColor: C.line };
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const reduce = useReducedMotion();
  const { api, store } = services;

  const [boot, setBoot] = useState<'loading' | 'ready' | 'offline' | 'local' | 'disabled'>('loading');
  const [cfg, setCfg] = useState<GameConfig | null>(null);
  const [member, setMember] = useState(false);
  const [data, setData] = useState<LensData>(EMPTY);
  const [dailyState, setDailyState] = useState({ done: false, streak: 0, score: 0 });
  const [view, setView] = useState<LensViewName>('intro');
  const [from, setFrom] = useState<LensViewName>('intro');
  const [round, setRound] = useState<Round | null>(null);
  const [starting, setStarting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [ranking, setRanking] = useState<{ state: 'idle' | 'loading' | 'ok' | 'fail'; data: BoardResponse | null }>({ state: 'idle', data: null });
  const [mine, setMine] = useState<MeGameResponse | null>(null);
  const [card, setCard] = useState<string | null>(null);
  const [width, setWidth] = useState(Math.min(win.width, 480));
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const prizes = !!cfg?.prizes_on;
  const tiers = useMemo<RewardTier[]>(() => (prizes && cfg ? [...(cfg.lens_tiers ?? [])].sort((a, b) => a.score - b.score) : []), [cfg, prizes]);

  // ---- data ----
  const loadLocal = useCallback(async () => {
    const [d, dy, mem] = await Promise.all([
      store.getData().catch(() => EMPTY), store.getDaily().catch(() => ({ done: false, streak: 0, score: 0 })), services.isMember().catch(() => false),
    ]);
    if (!alive.current) return mem;
    setData(d); setDailyState(dy); setMember(mem);
    return mem;
  }, [services, store]);

  const loadRanking = useCallback(async () => {
    setRanking((r) => ({ state: r.data ? 'ok' : 'loading', data: r.data }));
    try {
      const d = await api.board();
      if (alive.current) setRanking({ state: 'ok', data: d });
    } catch {
      if (alive.current) setRanking((r) => ({ state: r.data ? 'ok' : 'fail', data: r.data }));
    }
  }, [api]);

  const loadMine = useCallback(async () => {
    try { const m = await api.me(); if (alive.current) setMine(m); } catch { /* guests and offline: nothing to show */ }
  }, [api]);

  const loadConfig = useCallback(async () => {
    setBoot('loading');
    const mem = await loadLocal();
    try {
      const c = await api.config();
      if (!alive.current) return;
      setCfg(c);
      setBoot(c.enabled ? 'ready' : 'disabled');
      if (c.enabled) { void loadRanking(); if (mem) void loadMine(); }
    } catch (e) {
      if (!alive.current) return;
      setCfg(null);
      // no game server configured in this build: the game still plays, with scores kept on the phone
      setBoot(errCode(e) === 'disabled' ? 'local' : 'offline');
    }
  }, [api, loadLocal, loadMine, loadRanking]);

  useEffect(() => { const id = setTimeout(() => { void loadConfig(); }, 0); return () => clearTimeout(id); }, [loadConfig]);
  // back from signing in or from booking: membership may have changed
  useEffect(() => nav.addListener('focus', () => { void loadLocal().then((mem) => { if (mem && boot === 'ready') void loadMine(); }); }), [boot, loadLocal, loadMine, nav]);

  // ---- a round ----
  const submit = useCallback(async (r: Result) => {
    if (!r.gameId) return;
    setResult((cur) => (cur ? { ...cur, submit: 'sending' } : cur));
    try {
      const resp = await api.finish(r.gameId, r.log);
      if (!alive.current) return;
      setResult((cur) => (cur ? { ...cur, submit: 'ok', resp, score: resp.score, newBest: cur.newBest || resp.new_best } : cur));
      void loadRanking();
      void loadMine();
    } catch (e) {
      if (!alive.current) return;
      const code = errCode(e);
      setResult((cur) => (cur ? { ...cur, submit: code === 'network' || code === 'server' || code === 'rate_limited' ? 'fail' : 'rejected' } : cur));
    }
  }, [api, loadMine, loadRanking]);

  const conclude = useCallback((g: RoundEnd, r: { gameId: string | null; daily: boolean }, keep = true) => {
    const res: Result = { ...g, newBest: g.score > data.best && g.score > 0, unlocked: [], daily: r.daily, gameId: r.gameId, submit: r.gameId ? 'sending' : 'none', resp: null };
    setResult(res);
    setView('result');
    if (keep) {
      void (async () => {
        const saved = await store.recordRound({ score: g.score, right: g.rightIds, misses: g.misses }).catch(() => ({ unlocked: [] as string[], newBest: false }));
        if (r.daily) await store.completeDaily(g.score).catch(() => {});
        if (!alive.current) return;
        setResult((cur) => (cur ? { ...cur, unlocked: saved.unlocked, newBest: cur.newBest || saved.newBest } : cur));
        if (saved.unlocked.length) buzz.combo();
        void loadLocal();
      })();
    }
    if (r.gameId) void submit(res);
  }, [data.best, loadLocal, store, submit]);

  const begin = useCallback(async (daily = false, fixedSeed?: number) => {
    if (starting) return;
    setStarting(true);
    let seed = fixedSeed ?? (daily ? todaySeed(riyadhDay(Date.now())) : localSeed()), gameId: string | null = null;
    if (!daily && fixedSeed === undefined && member && boot === 'ready') {
      try { const st = await api.start(); seed = st.seed; gameId = st.game_id; } catch { /* no verified round right now: play a free one */ }
    }
    if (!alive.current) return;
    setStarting(false);
    setRound((r) => ({ key: (r?.key ?? 0) + 1, seed, gameId, daily }));
    setResult(null);
    setView('play');
  }, [api, boot, member, starting]);

  const open = useCallback((v: LensViewName) => {
    setFrom(view === 'result' ? 'result' : 'intro');
    setView(v);
    if (v === 'board') void loadRanking();
    if (v === 'album') void loadLocal();
  }, [loadLocal, loadRanking, view]);

  const leave = useCallback(() => { if (nav.canGoBack()) nav.goBack(); else nav.navigate('Tabs', { screen: 'Home' }); }, [nav]);
  const goShop = useCallback(() => nav.navigate('Tabs', { screen: 'Shop' }), [nav]);

  // preview: jump straight to a state
  const demoDone = useRef(false);
  useEffect(() => {
    if (!demo || demoDone.current || boot === 'loading') return;
    demoDone.current = true;
    setTimeout(() => {
      if (demo.result) {
        const d = demo.result;
        conclude({ score: d.score, right: d.right.length, wrong: d.misses.length, combo: d.combo, rightIds: d.right, misses: d.misses, log: [] }, { gameId: member ? 'demo' : null, daily: !!demo.daily });
      } else if (demo.view === 'play') void begin(!!demo.daily, demo.seed);
      else if (demo.view) { open(demo.view); if (demo.card) setCard(demo.card); }
    }, 0);
  }, [begin, boot, conclude, demo, member, open]);

  const pad = { paddingTop: insets.top + 6, paddingBottom: Math.max(insets.bottom, 12) };
  const unlockedCount = LENSES.filter((l) => (data.mastery[l.id] ?? 0) >= UNLOCK_AT).length;
  const name = (l: Lens) => (lang === 'ar' ? l.ar : l.en);
  const onWidth = (e: LayoutChangeEvent) => { const w = e.nativeEvent.layout.width; if (Math.abs(w - width) > 1) setWidth(w); };

  // ================= states =================
  if (boot === 'loading') {
    return (
      <View style={[s.root, pad]}>
        <Header onBack={leave} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          <LensDisc lens={LENSES[0]} size={96} />
          <ActivityIndicator color={C.red} />
          <T style={{ color: C.muted, fontSize: 15, textAlign: 'center' }}>{S.loading}</T>
        </View>
      </View>
    );
  }
  if (boot === 'disabled') {
    return (
      <View style={[s.root, pad]}>
        <Header onBack={leave} />
        <Notice icon="time-outline" title={S.disabledTitle} sub={S.disabledSub} />
      </View>
    );
  }

  // ---------- playing ----------
  if (view === 'play' && round) {
    return (
      <PlayRound key={round.key} seed={round.seed} daily={round.daily} verified={!!round.gameId} reduce={reduce}
        onEnd={(g) => conclude(g, round)} onQuit={() => setView('intro')} onRestart={() => { void begin(round.daily); }} />
    );
  }

  // ---------- result ----------
  if (view === 'result' && result) {
    const coupons = prizes ? result.resp?.coupons ?? [] : [];
    const nextTier = tiers.find((t) => t.score > result.score) ?? null;
    const reachedTier = [...tiers].reverse().find((t) => t.score <= result.score) ?? null;
    const prevScore = nextTier ? reachedTier?.score ?? 0 : 0;
    const rows = ranking.data?.rows ?? [];
    const wouldRank = result.score > 0 && ranking.state === 'ok' && (rows.length < 10 || result.score > rows[Math.min(rows.length, 10) - 1].score);
    const pitch = !member && boot === 'ready' ? (reachedTier ? fill(S.pitchTier, { p: reachedTier.percent }) : wouldRank ? S.pitchBoard : '') : '';
    const counts = new Map<string, number>();
    result.rightIds.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
    const mastered = [...counts.entries()].map(([id, n]) => ({ lens: lensById(id), n })).filter((x): x is { lens: Lens; n: number } => !!x.lens);
    const misses = result.misses.map((m) => ({ m, customer: customerById(m.customer), lens: lensById(m.answer), picked: m.picked ? lensById(m.picked) : undefined }));
    return (
      <View style={[s.root, pad]}>
        <Header onBack={() => setView('intro')} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14 }} showsVerticalScrollIndicator={false}>
          <View style={s.plaque}>
            <T style={{ color: C.muted, fontFamily: font.bold, fontSize: 14, textAlign: 'center' }}>{result.daily ? S.daily : S.overTitle}</T>
            <CountUp to={result.score} reduce={reduce} />
            {result.newBest && <View style={s.bestTag}><T style={{ color: C.white, fontFamily: font.black, fontSize: 13, textAlign: 'center' }}>{S.newBest}</T></View>}
            <View style={{ flexDirection: row, alignSelf: 'stretch', marginTop: 10 }}>
              {([[S.statRight, result.right, C.ok], [S.statWrong, result.wrong, C.red], [S.statCombo, result.combo, C.ink]] as const).map(([label, n, color], i) => (
                <View key={i} style={[s.stat, i > 0 && sep]}>
                  <T style={{ color, fontFamily: font.black, fontSize: 22, textAlign: 'center' }}>{i === 2 ? `x${Math.max(1, Math.min(5, n))}` : n}</T>
                  <T style={{ color: C.muted, fontSize: 12, textAlign: 'center' }}>{label}</T>
                </View>
              ))}
            </View>
          </View>

          {result.submit === 'sending' && (
            <View style={[s.status, { flexDirection: row }]}><ActivityIndicator color={C.red} size="small" /><T style={{ color: C.muted, fontSize: 13.5 }}>{S.checking}</T></View>
          )}
          {result.submit === 'ok' && (
            <View style={[s.status, { flexDirection: row }]}>
              <Ionicons name="shield-checkmark" size={17} color={C.ok} />
              <T style={{ fontSize: 13.5, flexShrink: 1 }}>{S.verified}{result.resp?.rank ? ` · ${S.rankWeek} \u200E#${result.resp.rank}` : ''}</T>
            </View>
          )}
          {result.submit === 'fail' && (
            <Card style={{ gap: 10 }}>
              <T style={{ fontFamily: font.bold, fontSize: 15 }}>{S.submitFail}</T>
              <T style={{ color: C.muted, fontSize: 13 }}>{S.submitFailSub}</T>
              <Cta title={S.retry} icon="refresh" kind="line" onPress={() => { void submit(result); }} />
            </Card>
          )}
          {result.submit === 'rejected' && <Card><T style={{ color: C.muted, fontSize: 14 }}>{S.submitRejected}</T></Card>}
          {result.submit === 'none' && !pitch && !result.daily && <T style={{ color: C.muted, fontSize: 12.5, textAlign: 'center' }}>{S.practice}</T>}

          {coupons.length > 0 && (
            <View style={{ gap: 10 }}>
              <Label>{S.couponReady}</Label>
              {coupons.map((c) => <CouponTicket key={c.code} c={c} onUse={goShop} />)}
            </View>
          )}
          {tiers.length > 0 && member && (
            <Card style={{ gap: 10 }}>
              <T style={{ fontFamily: font.bold, fontSize: 15 }}>{nextTier ? fill(S.nextReward, { n: nextTier.score - result.score, p: nextTier.percent }) : S.allRewards}</T>
              <ProgressBar value={nextTier ? (result.score - prevScore) / Math.max(1, nextTier.score - prevScore) : 1} color={C.red} track={C.line} height={8} />
            </Card>
          )}
          {!!pitch && (
            <Card style={{ gap: 8, borderColor: C.ink, borderWidth: 1.5 }}>
              <T style={{ fontFamily: font.black, fontSize: 18 }}>{S.pitchTitle}</T>
              <T style={{ fontSize: 14 }}>{pitch}</T>
              <Cta title={S.pitchCta} onPress={() => nav.navigate('Rewards')} />
            </Card>
          )}

          {result.unlocked.length > 0 && (
            <Animated.View entering={reduce ? undefined : ZoomIn.duration(320)} style={[s.unlock, { flexDirection: row }]}>
              <View style={{ flexDirection: 'row', direction: 'ltr' }}>
                {result.unlocked.slice(0, 3).map((id, i) => { const l = lensById(id); return l ? <View key={id} style={{ marginLeft: i ? -18 : 0 }}><LensDisc lens={l} size={52} /></View> : null; })}
              </View>
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: font.black, fontSize: 16 }}>{S.unlocked}</T>
                <T numberOfLines={2} style={{ fontSize: 13 }}>{result.unlocked.map((id) => { const l = lensById(id); return l ? name(l) : ''; }).filter(Boolean).join(lang === 'ar' ? '، ' : ', ')}</T>
              </View>
              <Pressable onPress={() => { buzz.tap(); open('album'); }} accessibilityRole="button" accessibilityLabel={S.menuAlbum} style={s.again}><Ionicons name={arrow} size={18} color={C.ink} /></Pressable>
            </Animated.View>
          )}

          <View style={{ gap: 8 }}>
            <Label>{S.mastered}</Label>
            {mastered.length === 0 ? <T style={{ color: C.muted, fontSize: 14 }}>{S.masteredNone}</T> : (
              <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
                {mastered.map(({ lens, n }) => (
                  <View key={lens.id} style={[s.chip, { flexDirection: row }]}>
                    <LensDisc lens={lens} size={34} />
                    <View style={{ flexShrink: 1, gap: 2 }}>
                      <T numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 13 }}>{name(lens)}{n > 1 ? <T style={{ fontFamily: font.bold, fontSize: 13, color: C.muted }}>{`  ×${n}`}</T> : null}</T>
                      <Dots n={Math.min(UNLOCK_AT, data.mastery[lens.id] ?? n)} />
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          {misses.length > 0 && (
            <View style={{ gap: 8 }}>
              <Label>{S.missed}</Label>
              {misses.map(({ m, customer, lens, picked }, i) => (lens ? (
                <View key={i} style={[s.miss, { flexDirection: row }]}>
                  <View style={s.thumb}>{customer ? <SceneArt bg={customer.bg} /> : null}</View>
                  <View style={{ flex: 1, gap: 2 }}>
                    {customer && <T numberOfLines={2} style={{ color: C.muted, fontSize: 12.5 }}>{lang === 'ar' ? customer.says.ar : customer.says.en}</T>}
                    <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
                      <LensDisc lens={lens} size={24} />
                      <T numberOfLines={1} style={{ flex: 1, fontFamily: font.black, fontSize: 14 }}>{fill(S.missedRight, { lens: name(lens) })}</T>
                    </View>
                    <T style={{ fontSize: 13 }}>{lang === 'ar' ? lens.tip.ar : lens.tip.en}</T>
                    <T style={{ color: C.muted, fontSize: 12 }}>{picked ? fill(S.missedPicked, { lens: name(picked) }) : m.picked === null ? S.missedTimeout : ''}</T>
                  </View>
                </View>
              ) : null))}
            </View>
          )}

          <Card style={{ gap: 10, backgroundColor: C.soft, borderColor: C.soft }}>
            <T style={{ fontFamily: font.black, fontSize: 17 }}>{S.stepTitle}</T>
            <T style={{ fontSize: 13.5 }}>{S.stepSub}</T>
            <Cta title={S.stepBook} icon="calendar-outline" kind="line" onPress={() => nav.navigate('Booking')} />
            <Pressable onPress={() => { buzz.tap(); nav.navigate('LensGuide'); }} accessibilityRole="button" style={[s.link, { flexDirection: row, gap: 6 }]}>
              <T style={{ fontFamily: font.bold, fontSize: 14.5, textDecorationLine: 'underline' }}>{S.stepGuide}</T>
              <Ionicons name={arrow} size={16} color={C.ink} />
            </Pressable>
          </Card>
        </ScrollView>
        <View style={[s.footer, { flexDirection: row }]}>
          <Cta title={S.share} icon="share-social-outline" kind="line" style={{ flex: 1 }}
            onPress={() => { Share.share({ message: fill(S.shareText, { score: result.score }) }).catch(() => {}); }} />
          <Cta title={S.playAgain} icon="reload" style={{ flex: 1.5 }} onPress={() => { void begin(false); }} busy={starting} />
        </View>
      </View>
    );
  }

  // ---------- album ----------
  if (view === 'album') {
    const open1 = card ? lensById(card) : undefined;
    const got = open1 ? (data.mastery[open1.id] ?? 0) : 0;
    const groupName: Record<Lens['group'], string> = { single: S.gSingle, progressive: S.gProgressive, task: S.gTask, coating: S.gCoating, material: S.gMaterial, kids: S.gKids, sun: S.gSun };
    const colW = (width - 32 - 12) / 2;
    return (
      <View style={[s.root, pad]} onLayout={onWidth}>
        <Header title={S.albumTitle} onBack={() => setView(from)}
          right={<View style={[s.pill, { backgroundColor: C.soft }]}><T style={{ fontFamily: font.black, fontSize: 14 }}>{fill(S.albumCount, { a: unlockedCount, b: LENSES.length })}</T></View>} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12 }} showsVerticalScrollIndicator={false}>
          <T style={{ color: C.muted, fontSize: 14 }}>{fill(S.albumSub, { n: UNLOCK_AT })}</T>
          <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 12 }}>
            {LENSES.map((l) => {
              const n = data.mastery[l.id] ?? 0, has = n >= UNLOCK_AT;
              return (
                <PressableScale key={l.id} onPress={() => { buzz.tap(); setCard(l.id); }} to={0.97} accessibilityRole="button" accessibilityLabel={`${name(l)}. ${has ? '' : S.locked}`}
                  style={[s.album, { width: colW }, has && { borderColor: C.gold, borderWidth: 2 }]}>
                  <LensDisc lens={l} size={72} locked={!has} />
                  <T numberOfLines={2} style={{ fontFamily: font.bold, fontSize: 13.5, textAlign: 'center', color: has ? C.ink : C.muted, minHeight: 40 }}>{name(l)}</T>
                  <Dots n={Math.min(UNLOCK_AT, n)} />
                </PressableScale>
              );
            })}
          </View>
        </ScrollView>
        {open1 && (
          <Pressable style={[StyleSheet.absoluteFill, s.veil, { justifyContent: 'flex-end', padding: 0 }]} onPress={() => setCard(null)} accessibilityLabel={S.close}>
            <Pressable style={[s.detail, { paddingBottom: pad.paddingBottom + 8 }]} onPress={() => {}} accessibilityViewIsModal>
              <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.line }} />
              <View style={{ alignItems: 'center', gap: 6 }}>
                <View style={[s.halo, got >= UNLOCK_AT && { borderColor: C.gold }]}><LensDisc lens={open1} size={124} locked={got < UNLOCK_AT} /></View>
                <T style={{ fontFamily: font.black, fontSize: 22, textAlign: 'center' }}>{name(open1)}</T>
                <View style={[s.pill, { backgroundColor: C.soft }]}><T style={{ fontFamily: font.bold, fontSize: 12.5 }}>{groupName[open1.group]}</T></View>
              </View>
              {got >= UNLOCK_AT ? (
                <View style={{ gap: 10 }}>
                  <View style={{ gap: 2 }}><Label>{S.cardDoes}</Label><T style={{ fontSize: 15.5 }}>{lang === 'ar' ? open1.does.ar : open1.does.en}</T></View>
                  <View style={{ gap: 2 }}><Label>{S.cardWhen}</Label><T style={{ fontSize: 15.5 }}>{lang === 'ar' ? open1.tip.ar : open1.tip.en}</T></View>
                  <T style={{ color: C.muted, fontSize: 12.5 }}>{S.cardNote}</T>
                </View>
              ) : (
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <Dots n={got} />
                  <T style={{ color: C.muted, fontSize: 14.5, textAlign: 'center' }}>{fill(S.lockedHint, { n: UNLOCK_AT - got })}</T>
                </View>
              )}
              <Cta title={got >= UNLOCK_AT ? S.close : S.play} kind={got >= UNLOCK_AT ? 'line' : 'red'} onPress={() => { setCard(null); if (got < UNLOCK_AT) void begin(false); }} />
            </Pressable>
          </Pressable>
        )}
      </View>
    );
  }

  // ---------- ranking ----------
  if (view === 'board') {
    const d = ranking.data;
    const meInRows = !!d?.rows.some((r) => r.me);
    return (
      <View style={[s.root, pad]}>
        <Header title={S.boardTitle} onBack={() => setView(from)} />
        {ranking.state === 'loading' && <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={C.red} /></View>}
        {(ranking.state === 'fail' || ranking.state === 'idle') && <Notice icon="cloud-offline-outline" title={S.boardFail}><Cta title={S.tryAgain} kind="line" onPress={() => { void loadRanking(); }} style={{ alignSelf: 'stretch' }} /></Notice>}
        {ranking.state === 'ok' && d && d.rows.length === 0 && <Notice icon="podium-outline" title={S.boardEmpty}><Cta title={S.play} onPress={() => { void begin(false); }} style={{ alignSelf: 'stretch' }} /></Notice>}
        {ranking.state === 'ok' && d && d.rows.length > 0 && (
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 8 }} showsVerticalScrollIndicator={false}>
            {!!countdown(S, d.week_ends_at) && <T style={{ color: C.muted, fontSize: 12.5 }}>{countdown(S, d.week_ends_at)}</T>}
            {d.rows.map((r) => <RankRow key={r.rank} rank={r.rank} name={r.me ? `\u2068${r.name}\u2069 (${S.you})` : `\u2068${r.name}\u2069`} score={r.score} me={!!r.me} />)}
            {d.me && !meInRows && (<>
              <View style={{ alignItems: 'center', paddingVertical: 2 }}><Ionicons name="ellipsis-vertical" size={16} color={C.muted} /></View>
              <RankRow rank={d.me.rank} name={S.you} score={d.me.score} me />
            </>)}
            {member && mine && (
              <View style={[s.toggle, { flexDirection: row }]}>
                <View style={{ flex: 1 }}>
                  <T style={{ fontFamily: font.bold, fontSize: 14.5 }}>{S.showName}</T>
                  <T style={{ color: C.muted, fontSize: 12 }}>{S.showNameSub}</T>
                </View>
                <Switch value={mine.show_name} accessibilityLabel={S.showName}
                  trackColor={{ true: C.red, false: C.line }} thumbColor={C.white}
                  {...(Platform.OS === 'web' ? { activeThumbColor: C.white } : null)}
                  onValueChange={(v) => {
                    setMine((m) => (m ? { ...m, show_name: v } : m));
                    api.setShowName(v).then(() => loadRanking()).catch(() => { if (alive.current) setMine((m) => (m ? { ...m, show_name: !v } : m)); });
                  }} />
              </View>
            )}
          </ScrollView>
        )}
      </View>
    );
  }

  // ---------- terms ----------
  if (view === 'rules') {
    const lines = prizes
      ? [S.rFree, S.rSkill, S.rWeek, S.rCodes, S.rStaff, S.rVerify, S.rMember, S.rDaily, S.rLearn]
      : [S.rFree, S.rFun, S.rVerify, S.rMember, S.rDaily, S.rLearn];
    return (
      <View style={[s.root, pad]}>
        <Header title={S.rulesTitle} onBack={() => setView(from)} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12 }} showsVerticalScrollIndicator={false}>
          {lines.map((l, i) => (
            <View key={i} style={{ flexDirection: row, gap: 12, alignItems: 'flex-start' }}>
              <View style={s.ruleNo}><T style={{ color: C.white, fontFamily: font.black, fontSize: 12, textAlign: 'center' }}>{i + 1}</T></View>
              <T style={{ flex: 1, fontSize: 14.5 }}>{l}</T>
            </View>
          ))}
          {prizes && !!cfg?.licence_no && <T style={{ fontFamily: font.bold, fontSize: 13.5, marginTop: 6 }}>{fill(S.licence, { n: cfg.licence_no })}</T>}
          <View style={{ alignItems: 'center', marginTop: 16 }}><Lockup height={18} /></View>
        </ScrollView>
      </View>
    );
  }

  // ---------- intro (also the offline and guest entrance) ----------
  const offline = boot === 'offline';
  const online = boot === 'ready';
  const demoW = width - 32;
  const demoH = Math.round(Math.max(190, Math.min(280, win.height * 0.32)));
  const menu: { v: LensViewName; icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
    { v: 'album', icon: 'albums-outline', label: S.menuAlbum },
    ...(online ? [{ v: 'board' as const, icon: 'podium-outline' as const, label: S.menuBoard }] : []),
    { v: 'rules', icon: 'document-text-outline', label: S.menuRules },
  ];
  return (
    <View style={[s.root, { paddingTop: pad.paddingTop }]} onLayout={onWidth}>
      <Header onBack={leave} right={<RoundBtn icon="albums-outline" label={S.menuAlbum} onPress={() => open('album')} />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20, gap: 14 }} showsVerticalScrollIndicator={false}>
        <Enter style={{ gap: 2 }}>
          <T accessibilityRole="header" style={{ fontFamily: font.black, fontSize: 32, lineHeight: 48, textAlign: 'center' }}>{S.name}</T>
          <T style={{ color: C.muted, fontSize: 14.5, textAlign: 'center', paddingHorizontal: 8 }}>{S.tagline}</T>
        </Enter>

        <Demo width={demoW} height={demoH} reduce={reduce} onSolved={() => {}} />

        <View style={[s.stats, { flexDirection: row }]}>
          {([[S.best, num(data.best)], [S.streak, String(dailyState.streak)], [S.cards, `${unlockedCount}/${LENSES.length}`]] as const).map(([label, v], i) => (
            <View key={i} style={[s.stat, i > 0 && sep]}>
              <T style={{ fontFamily: font.black, fontSize: 20, textAlign: 'center', writingDirection: 'ltr' }}>{v}</T>
              <T style={{ color: C.muted, fontSize: 12, textAlign: 'center' }}>{label}</T>
            </View>
          ))}
        </View>

        {offline && (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
              <Ionicons name="cloud-offline-outline" size={20} color={C.red} />
              <T style={{ flex: 1, fontFamily: font.black, fontSize: 16 }}>{S.offlineTitle}</T>
            </View>
            <T style={{ color: C.muted, fontSize: 13.5 }}>{S.offlineSub}</T>
            <Cta title={S.tryAgain} icon="refresh" kind="line" onPress={() => { void loadConfig(); }} />
          </Card>
        )}

        {online && cfg && (prizes ? <PrizeCard cfg={cfg} tiers={tiers} /> : (
          <View style={[s.status, { flexDirection: row }]}><Ionicons name="podium-outline" size={17} color={C.ink} /><T style={{ color: C.muted, fontSize: 13.5, flexShrink: 1 }}>{S.funOnly}</T></View>
        ))}
        {online && !member && (
          <View style={[s.status, { flexDirection: row }]}><Ionicons name="person-outline" size={17} color={C.ink} /><T style={{ color: C.muted, fontSize: 13.5, flexShrink: 1 }}>{S.guestNote}</T></View>
        )}

        <View style={{ flexDirection: row, gap: 8 }}>
          {menu.map((m) => (
            <PressableScale key={m.v} onPress={() => { buzz.tap(); open(m.v); }} to={0.96} accessibilityRole="button" accessibilityLabel={m.label} style={s.menu}>
              <Ionicons name={m.icon} size={22} color={C.ink} />
              <T numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 13, textAlign: 'center' }}>{m.label}</T>
            </PressableScale>
          ))}
        </View>
      </ScrollView>
      <View style={[s.footer, { paddingBottom: pad.paddingBottom }]}>
        <View style={{ flexDirection: row, gap: 10 }}>
          <PressableScale onPress={() => { buzz.tap(); void begin(true); }} to={0.97} accessibilityRole="button" accessibilityLabel={`${S.daily}. ${dailyState.done ? fill(S.dailyDone, { n: dailyState.score }) : S.dailySub}`}
            style={[s.daily, { flexDirection: row }]}>
            <Ionicons name={dailyState.done ? 'checkmark-circle' : 'calendar-outline'} size={22} color={dailyState.done ? C.ok : C.ink} />
            <View style={{ flexShrink: 1 }}>
              <T numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 14.5 }}>{S.daily}</T>
              <T numberOfLines={1} style={{ color: C.muted, fontSize: 11.5 }}>{dailyState.done ? fill(S.dailyDone, { n: dailyState.score }) : S.dailySub}</T>
            </View>
          </PressableScale>
          <Cta title={S.play} icon="play" style={{ flex: 1 }} onPress={() => { void begin(false); }} busy={starting} />
        </View>
      </View>
    </View>
  );
}

export default function LensGameScreen() {
  return <LensGameView />;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingBottom: 8 },
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  onScene: { backgroundColor: C.white, ...shadow, shadowOpacity: 0.18 },
  cta: { minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  card: { borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, padding: 14 },
  noticeIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  ticket: { borderRadius: 16, borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.white, overflow: 'hidden' },
  ticketStub: { width: 96, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft },
  ticketBtn: { minHeight: 44, borderRadius: 999, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', gap: 6 },
  tier: { flex: 1, borderRadius: 12, backgroundColor: C.soft, paddingVertical: 8, paddingHorizontal: 4 },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: '#B9B3A4', backgroundColor: 'transparent' },
  rank: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  rankNo: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  toggle: { alignItems: 'center', gap: 12, borderRadius: 14, backgroundColor: C.soft, padding: 12, marginTop: 8 },
  ruleNo: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', marginTop: 1 },

  hud: { position: 'absolute', left: 10, right: 10, alignItems: 'center', gap: 6 },
  pill: { minHeight: 36, borderRadius: 18, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  bubble: { marginHorizontal: 12, borderRadius: 18, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 10, justifyContent: 'center', overflow: 'hidden', ...shadow, zIndex: 2 },
  limitTrack: { position: 'absolute', left: 0, right: 0, top: 0, height: 5, backgroundColor: C.line, direction: 'ltr' },
  limitFill: { height: 5, backgroundColor: C.red },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  nextBtn: { minHeight: 44, minWidth: 76, borderRadius: 22, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  pop: { borderRadius: 999, backgroundColor: C.white, paddingHorizontal: 20, paddingVertical: 6, gap: 10, alignItems: 'center', ...shadow, shadowOpacity: 0.25 },
  veil: { backgroundColor: C.scrim, justifyContent: 'center', padding: 24, zIndex: 50 },
  sheet: { borderRadius: 24, backgroundColor: C.white, padding: 20, gap: 12 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },

  demo: { borderRadius: 22, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, paddingBottom: 10, overflow: 'visible' },
  again: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  stats: { borderRadius: 16, backgroundColor: C.soft, paddingVertical: 10 },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  status: { alignItems: 'center', gap: 8, borderRadius: 12, backgroundColor: C.soft, paddingHorizontal: 12, paddingVertical: 10 },
  menu: { flex: 1, minHeight: 64, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 4 },
  footer: { paddingHorizontal: 16, paddingTop: 10, gap: 10, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line },
  daily: { flex: 1, minHeight: 52, borderRadius: 999, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', gap: 8, paddingHorizontal: 14 },

  plaque: { borderRadius: 22, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, paddingVertical: 16, paddingHorizontal: 12, alignItems: 'center' },
  bestTag: { borderRadius: 999, backgroundColor: C.red, paddingHorizontal: 14, paddingVertical: 3 },
  unlock: { borderRadius: 18, backgroundColor: C.gold, padding: 12, alignItems: 'center', gap: 12 },
  chip: { alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, paddingVertical: 8, paddingHorizontal: 10, maxWidth: '100%' },
  miss: { gap: 12, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, padding: 10, alignItems: 'flex-start' },
  thumb: { width: 60, height: 76, borderRadius: 10, overflow: 'hidden', backgroundColor: C.soft },
  album: { borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 8 },
  detail: { borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: C.white, padding: 20, paddingTop: 10, gap: 16 },
  halo: { borderRadius: 80, borderWidth: 3, borderColor: C.line, padding: 8 },
});
