// Barakat Merge – the screen: intro, play, result, ranking, my codes, missions, terms.
// Guests can play everything; signing in is pitched only once a score has earned something.
// When the server says prizes_on=false every prize and discount promise disappears and only scores remain.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Clipboard, Platform, Pressable, ScrollView, Share, StyleProp, StyleSheet, Switch, TextStyle, View, ViewStyle, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import Svg, { Line } from 'react-native-svg';
import type { RootParams } from '../types';
import { font } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { useDir } from '../discovery/dir';
import { Enter, PressableScale } from '../discovery/motion';
import { ProgressBar } from '../account/kit';
import { readToken } from '../rewards/session';
import { gameApi } from './api';
import * as storage from './storage';
import type { Action, BoardResponse, Coupon, FinishResponse, GameConfig, GameError, GameState, MeGameResponse, RewardTier, StartResponse } from './types';
import { FRAMES } from './frames';
import { ClothIcon, LineupContext, Piece, PreloadPieces, SELFIE, pal, pieceHeight, useLineup } from './art';
import { pickLineup, type Pick, type Prices } from './lineup';
import { bestSnapshot } from '../catalog-offline/local';
import { GameBoard, boardHeight, FRAME, type BoardHandle, type BoardHud } from './GameBoard';
import { buzz } from './fx';
import { fill, num, shortDate, useGameStrings, usePrice, type GameStrings } from './strings';

// ---------- services (the preview swaps them for mocks) ----------
export type BoosterKey = 'wipe' | 'shake';
export type MissionKey = 'tryon' | 'wishlist' | 'size';
export interface GameServices {
  api: {
    config: () => Promise<GameConfig>;
    start: () => Promise<StartResponse>;
    finish: (game_id: string, log: Action[]) => Promise<FinishResponse>;
    board: () => Promise<BoardResponse>;
    me: () => Promise<MeGameResponse>;
    setShowName: (v: boolean) => Promise<unknown>;
  };
  store: {
    getBest: () => Promise<number>;
    saveBest: (score: number) => Promise<unknown>;
    getBoosters: () => Promise<{ wipe: number; shake: number }>;
    spendBooster: (k: BoosterKey) => Promise<unknown>;
    missionState: () => Promise<Record<MissionKey, boolean>>;
  };
  /** True when a Barakat Rewards member is signed in on this phone. */
  isMember: () => Promise<boolean>;
  /** Today's price of every product in stock, or null when this phone does not know them. */
  prices: () => Promise<Prices | null>;
}
/** Prices older than this may have changed with a sale: the game then shows none. */
const PRICE_MAX_AGE = 2 * 86400_000;
async function shopPrices(): Promise<Prices | null> {
  const got = await bestSnapshot('AR').catch(() => null);
  if (!got || Date.now() - got.snap.at > PRICE_MAX_AGE) return null;
  return new Map(got.recs.filter((r) => r[9] === 1).map((r) => [r[1], r[6]]));
}
const REAL: GameServices = {
  api: gameApi,
  store: storage,
  isMember: async () => !!(await readToken().catch(() => null)),
  prices: shopPrices,
};
export type GameViewName = 'intro' | 'play' | 'result' | 'board' | 'coupons' | 'missions' | 'rules';
/** Preview only: opens the screen in a given state. */
export type GameDemo = { view?: GameViewName; result?: { score: number; level: number } };

const errCode = (e: unknown): GameError => {
  const c = (e as { code?: unknown } | null)?.code;
  return typeof c === 'string' ? (c as GameError) : 'network';
};
const localSeed = () => (Math.floor(Math.random() * 0x7fffffff) ^ Date.now()) | 0;

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
const C = {
  bg: pal.page, card: pal.white, white: pal.white, text: pal.ink, soft: pal.soft, hair: '#C9C9C6', faint: pal.line, mist: pal.mist,
  gold: pal.gold, red: pal.red, ink: pal.ink,
};
const LOCKUP_WHITE = require('../../assets/brand/logo-lockup-white.png');
const LOCKUP_COLOR = require('../../assets/brand/logo-lockup-color.png');
const LOCKUP_RATIO = 1200 / 159;

// ---------- small parts ----------
function Lockup({ height, tone = 'color' }: { height: number; tone?: 'white' | 'color' }) {
  const S = useGameStrings();
  return <Image source={tone === 'white' ? LOCKUP_WHITE : LOCKUP_COLOR} contentFit="contain" accessibilityLabel={S.brand} style={{ height, width: height * LOCKUP_RATIO }} />;
}

function Cta({ title, onPress, icon, kind = 'red', busy, style }: { title: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap; kind?: 'red' | 'line' | 'ink'; busy?: boolean; style?: StyleProp<ViewStyle> }) {
  const { row } = useDir();
  const fg = kind === 'line' ? C.ink : C.white;
  return (
    <PressableScale onPress={() => { buzz.tap(); onPress(); }} disabled={busy} to={0.97} accessibilityRole="button" accessibilityLabel={title}
      style={[s.cta, { flexDirection: row }, kind === 'red' && { backgroundColor: C.red }, kind === 'ink' && { backgroundColor: C.ink }, kind === 'line' && { borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.white }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : (<>
        {icon && <Ionicons name={icon} size={19} color={fg} />}
        <T numberOfLines={1} style={{ color: fg, fontFamily: font.bold, fontSize: 16, textAlign: 'center' }}>{title}</T>
      </>)}
    </PressableScale>
  );
}

function RoundBtn({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={() => { buzz.tap(); onPress(); }} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} style={s.roundBtn}>
      <Ionicons name={icon} size={21} color={C.ink} />
    </Pressable>
  );
}

function Header({ title, onBack, right }: { title?: string; onBack: () => void; right?: React.ReactNode }) {
  const S = useGameStrings();
  const { row, back } = useDir();
  return (
    <View style={[s.header, { flexDirection: row }]}>
      <RoundBtn icon={title ? back : 'close'} label={title ? S.back : S.close} onPress={onBack} />
      {title
        ? <T numberOfLines={1} style={{ flex: 1, color: C.text, fontFamily: font.black, fontSize: 20 }}>{title}</T>
        : <View style={{ flex: 1, alignItems: 'center' }}><Lockup height={20} /></View>}
      {right ?? <View style={{ width: 44 }} />}
    </View>
  );
}

const Label = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => (
  <T style={[{ color: C.red, fontFamily: font.bold, fontSize: 13 }, style]}>{children}</T>
);
const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;

/** The top of the ladder, lying on a lit shelf. */
function Showcase({ width }: { width: number }) {
  const top = useLineup()[SELFIE], cost = usePrice()(top.price);
  return (
    <View style={{ alignItems: 'center', direction: 'ltr', marginTop: 8 }} accessible={false}>
      <View style={s.heroTag}><T style={{ color: C.ink, fontFamily: font.black, fontSize: 13, textAlign: 'center' }}>{top.brand}{cost ? ` · ${cost}` : ''}</T></View>
      <Piece level={SELFIE} width={width} shadow />
      <View style={[s.shelfLine, { width: width + 44 }]} />
    </View>
  );
}

/** The ten products of the coming round, lowest price to highest: what merges into what. */
function Ladder({ width, onMix }: { width: number; onMix: () => void }) {
  const picks = useLineup(), price = usePrice();
  const S = useGameStrings();
  const { row } = useDir();
  // every frame keeps its true relative size; Selfie fills the photo column
  const col = Math.min(170, width * 0.48);
  const unit = col / FRAMES[SELFIE].w;
  return (
    <View style={s.card}>
      <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Label>{S.chain}</Label>
        <Pressable onPress={() => { buzz.tap(); onMix(); }} hitSlop={6} accessibilityRole="button" accessibilityLabel={S.mix} style={[s.mix, { flexDirection: row }]}>
          <Ionicons name="shuffle" size={16} color={C.ink} />
          <T style={{ color: C.ink, fontFamily: font.bold, fontSize: 13 }}>{S.mix}</T>
        </Pressable>
      </View>
      <T style={{ color: C.soft, fontSize: 13, marginBottom: 6 }}>{S.chainSub}</T>
      {FRAMES.map((f, i) => {
        const p = picks[i], cost = price(p.price), top = i === SELFIE, w = Math.max(40, f.w * unit);
        return (
          <View key={i} style={[s.rung, { flexDirection: row, minHeight: Math.max(40, pieceHeight(i, w) + 14) }, i > 0 && { borderTopWidth: 1, borderTopColor: C.faint }]}
            accessible accessibilityLabel={`${i + 1}. ${p.brand}, ${p.type === 'S' ? S.kindS : S.kindE}${cost ? `, ${cost}` : ''}`}>
            <View style={[s.rungNo, top && { backgroundColor: C.gold }]}><T style={{ color: top ? C.ink : C.white, fontFamily: font.black, fontSize: 12, textAlign: 'center' }}>{i + 1}</T></View>
            <View style={{ flex: 1 }}>
              <T style={{ color: C.ink, fontFamily: font.black, fontSize: 15, writingDirection: 'ltr' }}>{p.brand}</T>
              <T style={{ color: cost ? C.ink : C.soft, fontFamily: cost ? font.bold : font.regular, fontSize: 13 }}>{cost || (p.type === 'S' ? S.kindS : S.kindE)}</T>
            </View>
            <View style={{ width: col, alignItems: 'center' }}><Piece level={i} width={w} shadow /></View>
          </View>
        );
      })}
    </View>
  );
}

/** The products built in the round. A tap opens the product; nothing in the game depends on it. */
function BuiltStrip({ levels, onOpen }: { levels: number[]; onOpen: (handle: string) => void }) {
  const S = useGameStrings();
  const { row } = useDir();
  const picks = useLineup(), price = usePrice();
  if (levels.length === 0) return null;
  return (
    <View style={{ gap: 4 }}>
      <Label>{S.builtTitle}</Label>
      <T style={{ color: C.soft, fontSize: 12.5 }}>{S.builtSub}</T>
      <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8, paddingVertical: 6 }}>
        {[...levels].reverse().map((l) => (
          <PressableScale key={l} onPress={() => { buzz.tap(); onOpen(picks[l].handle); }} accessibilityRole="button" accessibilityLabel={`${picks[l].brand}. ${S.view}`} style={s.built}>
            <View style={{ height: 40, justifyContent: 'center' }}><Piece level={l} width={86} shadow /></View>
            <T numberOfLines={1} style={{ color: C.ink, fontFamily: font.black, fontSize: 14, textAlign: 'center', writingDirection: 'ltr' }}>{picks[l].brand}</T>
            {picks[l].price !== null && <T style={{ color: C.ink, fontSize: 12.5, textAlign: 'center' }}>{price(picks[l].price)}</T>}
            <T style={{ color: C.red, fontFamily: font.bold, fontSize: 12.5, textAlign: 'center' }}>{S.view}</T>
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

function Dash({ width, vertical, color = pal.soft }: { width: number; vertical?: boolean; color?: string }) {
  return (
    <Svg width={vertical ? 3 : width} height={vertical ? width : 3}>
      <Line x1={vertical ? 1.5 : 0} y1={vertical ? 0 : 1.5} x2={vertical ? 1.5 : width} y2={vertical ? width : 1.5} stroke={color} strokeWidth={1.6} strokeDasharray="3 6" strokeLinecap="round" />
    </Svg>
  );
}

function StepTile({ n, text, children }: { n: number; text: string; children: React.ReactNode }) {
  return (
    <View style={s.step}>
      <View style={s.stepArt}>{children}</View>
      <View style={s.stepNo}><T style={{ color: C.white, fontFamily: font.black, fontSize: 12, textAlign: 'center' }}>{n}</T></View>
      <T style={{ color: C.text, fontSize: 12.5, textAlign: 'center', fontFamily: font.bold }}>{text}</T>
    </View>
  );
}

function HowTo() {
  const S = useGameStrings();
  const { row } = useDir();
  return (
    <View style={{ flexDirection: row, gap: 8 }}>
      <StepTile n={1} text={S.step1}>
        <View style={{ alignItems: 'center', gap: 3, direction: 'ltr' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="caret-back" size={11} color={C.ink} />
            <Piece level={0} width={56} />
            <Ionicons name="caret-forward" size={11} color={C.ink} />
          </View>
          <Dash width={30} vertical />
        </View>
      </StepTile>
      <StepTile n={2} text={S.step2}>
        <View style={{ alignItems: 'center', gap: 2, direction: 'ltr' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <Piece level={2} width={38} />
            <Ionicons name="add" size={11} color={C.ink} />
            <Piece level={2} width={38} />
          </View>
          <Ionicons name="arrow-down" size={12} color={C.red} />
          <Piece level={3} width={60} />
        </View>
      </StepTile>
      <StepTile n={3} text={S.step3}>
        <View style={{ alignItems: 'center', gap: 5, direction: 'ltr' }}>
          <Dash width={80} color={C.red} />
          <Piece level={4} width={52} />
          <Piece level={5} width={78} />
        </View>
      </StepTile>
    </View>
  );
}

function countdown(S: GameStrings, iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const h = Math.floor(ms / 3600000);
  if (h < 1) return S.endsSoon;
  return h >= 24 ? fill(S.endsIn, { d: Math.floor(h / 24), h: h % 24 }) : fill(S.endsInHours, { h });
}

function PrizeCard({ cfg }: { cfg: GameConfig }) {
  const S = useGameStrings();
  const { lang } = useI18n();
  const { row } = useDir();
  const left = countdown(S, cfg.week_ends_at);
  const prize = cfg.weekly_prize;
  const tiers = [...cfg.tiers].sort((a, b) => a.score - b.score);
  if (!prize && tiers.length === 0) return null;
  return (
    <Card style={{ gap: 12 }}>
      {prize && (
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Label>{S.prizeTitle}</Label>
            {!!left && <T style={{ color: C.soft, fontSize: 12 }}>{left}</T>}
          </View>
          <T style={{ color: C.text, fontFamily: font.black, fontSize: 19 }}>{lang === 'ar' ? prize.ar : prize.en}</T>
          <T style={{ color: C.soft, fontSize: 13 }}>{S.prizeRule}{prize.winners > 1 ? ` · ${fill(S.prizeWinners, { n: prize.winners })}` : ''}</T>
        </View>
      )}
      {prize && tiers.length > 0 && <View style={{ height: 1, backgroundColor: C.faint }} />}
      {tiers.length > 0 && (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Label>{S.tiersTitle}</Label>
            {!prize && !!left && <T style={{ color: C.soft, fontSize: 12 }}>{left}</T>}
          </View>
          <View style={{ flexDirection: row, gap: 8 }}>
            {tiers.map((t) => (
              <View key={t.id} style={s.tier}>
                <T style={{ color: C.ink, fontFamily: font.black, fontSize: 18, textAlign: 'center' }}>{fill(S.tierOff, { p: t.percent })}</T>
                <T style={{ color: C.ink, fontSize: 11.5, textAlign: 'center' }}>{fill(S.tierLine, { score: t.score })}</T>
              </View>
            ))}
          </View>
          <T style={{ color: C.soft, fontSize: 12 }}>{S.tiersNote}</T>
        </View>
      )}
    </Card>
  );
}

function CouponTicket({ c, onUse }: { c: Coupon; onUse: (code: string) => void }) {
  const S = useGameStrings();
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
        <T style={{ color: C.red, fontFamily: font.black, fontSize: 30, lineHeight: 40, textAlign: 'center' }}>{c.percent}%</T>
        <T style={{ color: C.ink, fontFamily: font.bold, fontSize: 13, textAlign: 'center' }}>{S.couponOff}</T>
      </View>
      <View style={{ justifyContent: 'center' }}><Dash width={96} vertical color={C.ink} /></View>
      <View style={{ flex: 1, padding: 12, gap: 6 }}>
        <T selectable style={{ color: C.ink, fontFamily: font.black, fontSize: 19, letterSpacing: 1.2, writingDirection: 'ltr' }}>{c.code}</T>
        <T style={{ color: C.ink, fontSize: 12 }}>
          {c.min_order_sar > 0 ? fill(S.couponMin, { n: c.min_order_sar }) : S.couponNoMin}{shortDate(c.expires_at) ? ` · ${fill(S.couponUntil, { d: shortDate(c.expires_at) })}` : ''}
        </T>
        <View style={{ flexDirection: row, gap: 8, marginTop: 2 }}>
          <Pressable onPress={() => { buzz.tap(); copy(); }} accessibilityRole="button" accessibilityLabel={S.copy} style={[s.ticketBtn, { flexDirection: row, borderWidth: 1.5, borderColor: C.ink }]}>
            <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color={C.ink} />
            <T style={{ color: C.ink, fontFamily: font.bold, fontSize: 14 }}>{copied ? S.copied : S.copy}</T>
          </Pressable>
          <Pressable onPress={() => { buzz.tap(); copy(); onUse(c.code); }} accessibilityRole="button" accessibilityLabel={S.use} style={[s.ticketBtn, { backgroundColor: C.red, flex: 1 }]}>
            <T style={{ color: C.white, fontFamily: font.bold, fontSize: 14, textAlign: 'center' }}>{S.use}</T>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Notice({ icon, title, sub, children }: { icon: keyof typeof Ionicons.glyphMap; title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 }}>
      <View style={s.noticeIcon}><Ionicons name={icon} size={30} color={C.red} /></View>
      <T style={{ color: C.text, fontFamily: font.black, fontSize: 21, textAlign: 'center' }}>{title}</T>
      {!!sub && <T style={{ color: C.soft, fontSize: 14.5, textAlign: 'center' }}>{sub}</T>}
      {children}
    </View>
  );
}

// ---------- the screen ----------
type Result = {
  score: number; level: number; newBest: boolean; over: boolean;
  gameId: string | null; log: Action[];
  /** levels built by merging in the round */
  built: number[];
  submit: 'none' | 'sending' | 'ok' | 'fail' | 'rejected';
  resp: FinishResponse | null;
};
type Round = { key: number; seed: number; gameId: string | null };

function GameBody({ services = REAL, demo, onMix }: { services?: GameServices; demo?: GameDemo; onMix: () => void }) {
  const picks = useLineup(), price = usePrice();
  const S = useGameStrings();
  const { lang } = useI18n();
  const { row } = useDir();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const reduce = useReducedMotion();
  const { api, store } = services;

  const [boot, setBoot] = useState<'loading' | 'ready' | 'offline' | 'local' | 'disabled'>('loading');
  const [cfg, setCfg] = useState<GameConfig | null>(null);
  const [member, setMember] = useState(false);
  const [best, setBest] = useState(0);
  const [boosters, setBoosters] = useState({ wipe: 0, shake: 0 });
  const [missions, setMissions] = useState<Record<MissionKey, boolean>>({ tryon: false, wishlist: false, size: false });
  const [view, setView] = useState<GameViewName>('intro');
  const [from, setFrom] = useState<GameViewName>('intro');
  const [round, setRound] = useState<Round | null>(null);
  const [starting, setStarting] = useState(false);
  /** the mix on show has been played: the next round gets a new one */
  const played = useRef(false);
  const [hud, setHud] = useState<BoardHud>({ score: 0, cur: 0, next: 0, best: 0, used: { wipe: false, shake: false }, built: [] });
  const [paused, setPaused] = useState(false);
  const [hint, setHint] = useState(true);
  const [note, setNote] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [ranking, setRanking] = useState<{ state: 'idle' | 'loading' | 'ok' | 'fail'; data: BoardResponse | null }>({ state: 'idle', data: null });
  const [mine, setMine] = useState<MeGameResponse | null>(null);
  const boardRef = useRef<BoardHandle>(null);
  const builtRef = useRef<number[]>([]);
  const onHud = useCallback((h: BoardHud) => { builtRef.current = h.built; setHud(h); }, []);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; if (noteTimer.current) clearTimeout(noteTimer.current); }; }, []);

  const prizes = !!cfg?.prizes_on;
  const tiers = useMemo<RewardTier[]>(() => (prizes && cfg ? [...cfg.tiers].sort((a, b) => a.score - b.score) : []), [cfg, prizes]);

  // ---- data ----
  const loadLocal = useCallback(async () => {
    const [b, bs, ms, mem] = await Promise.all([
      store.getBest().catch(() => 0), store.getBoosters().catch(() => ({ wipe: 0, shake: 0 })),
      store.missionState().catch(() => ({ tryon: false, wishlist: false, size: false })), services.isMember().catch(() => false),
    ]);
    if (!alive.current) return mem;
    setBest(b); setBoosters(bs); setMissions(ms); setMember(mem);
    return mem;
  }, [services, store]);

  const loadRanking = useCallback(async () => {
    setRanking((r) => ({ state: r.data ? 'ok' : 'loading', data: r.data }));
    try {
      const data = await api.board();
      if (alive.current) setRanking({ state: 'ok', data });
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
  // back from a mission or from signing in: boosters, missions and membership may have changed
  useEffect(() => nav.addListener('focus', () => { void loadLocal().then((mem) => { if (mem && boot === 'ready') void loadMine(); }); }), [boot, loadLocal, loadMine, nav]);

  const say = useCallback((text: string) => {
    setNote(text);
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(''), 2600);
  }, []);

  // ---- a round ----
  const submit = useCallback(async (r: Result) => {
    if (!r.gameId) return;
    setResult((cur) => (cur ? { ...cur, submit: 'sending' } : cur));
    try {
      const resp = await api.finish(r.gameId, r.log);
      if (!alive.current) return;
      setResult((cur) => (cur ? { ...cur, submit: 'ok', resp, score: resp.score, newBest: cur.newBest || resp.new_best } : cur));
      if (resp.score > 0) void store.saveBest(resp.score).catch(() => {});
      setBest((b) => Math.max(b, resp.score));
      void loadRanking();
      void loadMine();
    } catch (e) {
      if (!alive.current) return;
      const code = errCode(e);
      setResult((cur) => (cur ? { ...cur, submit: code === 'network' || code === 'server' || code === 'rate_limited' ? 'fail' : 'rejected' } : cur));
    }
  }, [api, loadMine, loadRanking, store]);

  const conclude = useCallback((g: { score: number; best: number; over: boolean; log: Action[] }, gameId: string | null, built: number[]) => {
    const r: Result = { score: g.score, level: g.best, newBest: g.score > best && g.score > 0, over: g.over, gameId, log: g.log.slice(), built, submit: gameId ? 'sending' : 'none', resp: null };
    if (r.newBest) { setBest(g.score); void store.saveBest(g.score).catch(() => {}); }
    setResult(r);
    setPaused(false);
    setView('result');
    if (gameId) void submit(r);
  }, [best, store, submit]);

  const begin = useCallback(async () => {
    if (starting) return;
    setStarting(true);
    let seed = localSeed(), gameId: string | null = null;
    if (member && boot === 'ready') {
      try { const st = await api.start(); seed = st.seed; gameId = st.game_id; } catch { /* no verified round right now: play a free one */ }
    }
    if (!alive.current) return;
    setStarting(false);
    setHud({ score: 0, cur: 0, next: 0, best: 0, used: { wipe: false, shake: false }, built: [] });
    if (played.current) onMix();
    played.current = true;
    setRound((r) => ({ key: (r?.key ?? 0) + 1, seed, gameId }));
    builtRef.current = [];
    setResult(null); setPaused(false); setHint(true); setNote('');
    setView('play');
  }, [api, boot, member, onMix, starting]);
  const toIntro = useCallback(() => { if (played.current) { played.current = false; onMix(); } setView('intro'); }, [onMix]);

  const onOver = useCallback((g: GameState) => {
    // let the full case sit for a beat before the result slides in
    setTimeout(() => { if (alive.current) conclude(g, round?.gameId ?? null, builtRef.current); }, 900);
  }, [conclude, round]);

  const endRound = useCallback(() => {
    const g = boardRef.current?.finish();
    if (g) conclude(g, round?.gameId ?? null, builtRef.current);
  }, [conclude, round]);

  const fireBooster = useCallback((k: BoosterKey) => {
    if (hud.used[k]) { say(S.boosterUsed); return; }
    if (boosters[k] <= 0) { say(S.boosterEmpty); return; }
    if (!boardRef.current?.booster(k)) { say(k === 'wipe' ? S.boosterNothing : S.boosterUsed); return; }
    setBoosters((b) => ({ ...b, [k]: Math.max(0, b[k] - 1) }));
    void store.spendBooster(k).catch(() => {});
  }, [S, boosters, hud.used, say, store]);

  const open = useCallback((v: GameViewName) => {
    setFrom(view === 'result' ? 'result' : 'intro');
    setView(v);
    if (v === 'board') void loadRanking();
    if (v === 'coupons' && member) void loadMine();
    if (v === 'missions') void loadLocal();
  }, [loadLocal, loadMine, loadRanking, member, view]);

  const leave = useCallback(() => { if (nav.canGoBack()) nav.goBack(); else nav.navigate('Tabs', { screen: 'Home' }); }, [nav]);
  const goShop = useCallback(() => nav.navigate('Tabs', { screen: 'Shop' }), [nav]);
  const goMission = useCallback((k: MissionKey) => {
    if (k === 'tryon') nav.navigate('TryOn', undefined);
    else if (k === 'wishlist') nav.navigate('Tabs', { screen: 'Shop' });
    else nav.navigate('SizeFinder');
  }, [nav]);

  // preview: jump straight to a state
  const demoDone = useRef(false);
  useEffect(() => {
    if (!demo || demoDone.current || boot === 'loading') return;
    demoDone.current = true;
    setTimeout(() => {
      if (demo.result) conclude({ score: demo.result.score, best: demo.result.level, over: true, log: [] }, member ? 'demo' : null, Array.from({ length: demo.result.level }, (_, i) => i + 1));
      else if (demo.view === 'play') void begin();
      else if (demo.view) open(demo.view);
    }, 0);
  }, [begin, boot, conclude, demo, member, open]);

  const boardCopy = useMemo(() => ({
    combo: (n: number) => (n >= 5 ? S.combo5 : n === 4 ? S.combo4 : n === 3 ? S.combo3 : n === 2 ? S.combo2 : null),
    selfieMade: S.selfieMade, selfieBurst: S.selfieBurst, wiped: (n: number) => fill(S.wiped, { n }),
  }), [S]);
  const interrupt = useCallback(() => setPaused(true), []);
  const firstDrop = useCallback(() => setHint(false), []);

  const myRank = ranking.data?.me?.rank ?? null;
  const pad = { paddingTop: insets.top + 6, paddingBottom: Math.max(insets.bottom, 12) };

  // ================= states =================
  if (boot === 'loading') {
    return (
      <View style={[s.root, pad]}>
        <Header onBack={leave} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          <Piece level={SELFIE} width={200} shadow />
          <ActivityIndicator color={C.red} />
          <T style={{ color: C.soft, fontSize: 15, textAlign: 'center' }}>{S.loading}</T>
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
    const hudH = 92, footH = 96;
    const room = win.height - pad.paddingTop - pad.paddingBottom - hudH - footH;
    const bw = Math.floor(Math.max(200, Math.min(win.width - 24 - FRAME * 2, 520, ((room - FRAME * 2 - 12) * 360) / 520)));
    const nextD = Math.min(58, 34 + hud.next * 5);
    return (
      <View style={[s.root, pad]}>
        <View style={[s.hud, { flexDirection: row, height: hudH }]}>
          <View style={{ width: 72, alignItems: 'center' }}>
            <RoundBtn icon="pause" label={S.pause} onPress={() => setPaused(true)} />
          </View>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <T accessibilityLabel={`${S.score} ${hud.score}`} style={s.score}>{num(hud.score)}</T>
            <View style={{ flexDirection: row, gap: 12, alignItems: 'center' }}>
              <T style={s.hudStat}>{S.bestShort} <T style={s.hudNum}>{num(Math.max(best, hud.score))}</T></T>
              {member && round.gameId && <T style={s.hudStat}>{S.rank} <T style={s.hudNum}>{myRank ? `\u200E#${myRank}` : '–'}</T></T>}
            </View>
          </View>
          <View style={{ width: 72, alignItems: 'center', gap: 1 }} accessibilityLabel={`${S.next}: ${lang === 'ar' ? picks[hud.next].ar : picks[hud.next].brand}`}>
            <View style={s.nextWell}><Piece level={hud.next} width={nextD} /></View>
            <T style={{ color: C.soft, fontSize: 11, textAlign: 'center' }}>{S.next}</T>
          </View>
        </View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: boardHeight(bw) }}>
          <GameBoard key={round.key} ref={boardRef} seed={round.seed} width={bw} paused={paused} reduce={reduce} copy={boardCopy}
            onHud={onHud} onOver={onOver} onInterrupt={interrupt} onFirstDrop={firstDrop} />
        </View>

        <View style={{ height: footH, paddingHorizontal: 16, paddingTop: 12, gap: 4 }}>
          <View style={{ flexDirection: row, gap: 10 }}>
            {(['wipe', 'shake'] as const).map((k) => {
              const left = hud.used[k] ? 0 : Math.min(1, boosters[k]);
              return (
                <PressableScale key={k} onPress={() => { buzz.tap(); fireBooster(k); }} to={0.96}
                  accessibilityRole="button" accessibilityLabel={k === 'wipe' ? `${S.cloth}. ${S.clothHint}` : `${S.shake}. ${S.shakeHint}`} accessibilityState={{ disabled: left === 0 }}
                  style={[s.booster, { flexDirection: row, opacity: left ? 1 : 0.45 }]}>
                  {k === 'wipe' ? <ClothIcon size={30} /> : <View style={s.shakeIcon}><Ionicons name="swap-horizontal" size={18} color={C.white} /></View>}
                  <T numberOfLines={1} style={{ flex: 1, color: C.text, fontFamily: font.bold, fontSize: 15 }}>{k === 'wipe' ? S.cloth : S.shake}</T>
                  <View style={[s.count, left > 0 && { backgroundColor: C.ink }]}><T style={{ color: left ? C.white : C.soft, fontFamily: font.black, fontSize: 13, textAlign: 'center' }}>{left}</T></View>
                </PressableScale>
              );
            })}
          </View>
          <T numberOfLines={1} style={{ color: note ? C.red : C.soft, fontSize: 12, textAlign: 'center' }}>
            {note || (hint ? S.dragHint : !round.gameId ? S.practice : '')}
          </T>
        </View>

        {paused && (
          <View style={[StyleSheet.absoluteFill, s.veil]} accessibilityViewIsModal>
            <View style={s.sheet}>
              <T style={{ color: C.text, fontFamily: font.black, fontSize: 24, textAlign: 'center' }}>{S.paused}</T>
              <View style={{ gap: 6 }}>
                <BoosterHelp k="wipe" />
                <BoosterHelp k="shake" />
              </View>
              <Cta title={S.resume} icon="play" onPress={() => setPaused(false)} />
              <Cta title={S.endRound} kind="line" onPress={endRound} />
              <Cta title={S.restart} kind="line" onPress={() => { void begin(); }} busy={starting} />
              <Pressable onPress={() => { setPaused(false); toIntro(); }} accessibilityRole="button" style={s.link}>
                <T style={{ color: C.soft, fontFamily: font.bold, fontSize: 14, textAlign: 'center' }}>{S.quit}</T>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    );
  }

  // ---------- result ----------
  if (view === 'result' && result) {
    const coupons = prizes ? result.resp?.coupons ?? [] : [];
    const nextTier = tiers.find((t) => t.score > result.score) ?? null;
    const prevScore = nextTier ? [...tiers].reverse().find((t) => t.score <= result.score)?.score ?? 0 : 0;
    const reachedTier = [...tiers].reverse().find((t) => t.score <= result.score) ?? null;
    const rows = ranking.data?.rows ?? [];
    const wouldRank = result.score > 0 && ranking.state === 'ok' && (rows.length < 10 || result.score > rows[Math.min(rows.length, 10) - 1].score);
    const pitch = !member && boot === 'ready' ? (reachedTier ? fill(S.pitchTier, { p: reachedTier.percent }) : wouldRank ? S.pitchBoard : '') : '';
    return (
      <View style={[s.root, pad]}>
        <Header onBack={toIntro} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14 }} showsVerticalScrollIndicator={false}>
          <View style={s.plaque}>
            <T style={{ color: C.soft, fontFamily: font.bold, fontSize: 14, textAlign: 'center' }}>{result.over ? S.overTitle : S.endedTitle}</T>
            <CountUp to={result.score} reduce={reduce} />
            {result.newBest && <View style={s.bestTag}><T style={{ color: C.white, fontFamily: font.black, fontSize: 13, textAlign: 'center' }}>{S.newBest}</T></View>}
            <View style={{ flexDirection: row, alignItems: 'center', gap: 12, marginTop: 6 }}>
              <Piece level={result.level} width={Math.min(150, 70 + result.level * 9)} shadow />
              <View style={{ flexShrink: 1 }}>
                <T style={{ color: C.soft, fontSize: 12 }}>{S.reached}</T>
                <T style={{ color: C.text, fontFamily: font.black, fontSize: 18 }}>{lang === 'ar' ? picks[result.level].ar : picks[result.level].brand}</T>
                {picks[result.level].price !== null && <T style={{ color: C.text, fontFamily: font.bold, fontSize: 14 }}>{price(picks[result.level].price)}</T>}
              </View>
            </View>
            <View style={s.plaqueFoot}>
              <T style={{ color: C.red, fontFamily: font.black, fontSize: 14 }}>{S.name}</T>
              <Lockup height={15} />
            </View>
          </View>

          {result.submit === 'sending' && (
            <View style={[s.status, { flexDirection: row }]}><ActivityIndicator color={C.red} size="small" /><T style={{ color: C.soft, fontSize: 13.5 }}>{S.checking}</T></View>
          )}
          {result.submit === 'ok' && (
            <View style={[s.status, { flexDirection: row }]}>
              <Ionicons name="shield-checkmark" size={17} color={C.red} />
              <T style={{ color: C.soft, fontSize: 13.5, flexShrink: 1 }}>
                {S.verified}{result.resp?.rank ? ` · ${S.rankWeek} \u200E#${result.resp.rank}` : ''}
              </T>
            </View>
          )}
          {result.submit === 'fail' && (
            <Card style={{ gap: 10 }}>
              <T style={{ color: C.text, fontFamily: font.bold, fontSize: 15 }}>{S.submitFail}</T>
              <T style={{ color: C.soft, fontSize: 13 }}>{S.submitFailSub}</T>
              <Cta title={S.retry} icon="refresh" kind="ink" onPress={() => { void submit(result); }} />
            </Card>
          )}
          {result.submit === 'rejected' && <Card><T style={{ color: C.soft, fontSize: 14 }}>{S.submitRejected}</T></Card>}
          {result.submit === 'none' && !pitch && <T style={{ color: C.soft, fontSize: 12.5, textAlign: 'center' }}>{S.practice}</T>}

          {coupons.length > 0 && (
            <View style={{ gap: 10 }}>
              <Label>{S.couponReady}</Label>
              {coupons.map((c) => <CouponTicket key={c.code} c={c} onUse={goShop} />)}
            </View>
          )}

          <BuiltStrip levels={result.built} onOpen={(handle) => nav.navigate('Product', { handle })} />

          {tiers.length > 0 && member && (
            <Card style={{ gap: 10 }}>
              <T style={{ color: C.text, fontFamily: font.bold, fontSize: 15 }}>
                {nextTier ? fill(S.nextReward, { n: nextTier.score - result.score, p: nextTier.percent }) : S.allRewards}
              </T>
              <ProgressBar value={nextTier ? (result.score - prevScore) / Math.max(1, nextTier.score - prevScore) : 1} color={C.red} track={C.mist} height={8} />
            </Card>
          )}

          {!!pitch && (
            <View style={s.pitch}>
              <T style={{ color: C.ink, fontFamily: font.black, fontSize: 18 }}>{S.pitchTitle}</T>
              <T style={{ color: C.ink, fontSize: 14 }}>{pitch}</T>
              <Cta title={S.pitchCta} onPress={() => nav.navigate('Rewards')} />
            </View>
          )}

          <Cta title={S.playAgain} icon="reload" onPress={() => { void begin(); }} busy={starting} />
          <View style={{ flexDirection: row, gap: 10 }}>
            <Cta title={S.share} icon="share-social-outline" kind="line" style={{ flex: 1 }}
              onPress={() => { Share.share({ message: fill(S.shareText, { score: result.score }) }).catch(() => {}); }} />
            {boot === 'ready' && <Cta title={S.menuBoard} icon="podium-outline" kind="line" style={{ flex: 1 }} onPress={() => open('board')} />}
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------- ranking ----------
  if (view === 'board') {
    const data = ranking.data;
    const meInRows = !!data?.rows.some((r) => r.me);
    return (
      <View style={[s.root, pad]}>
        <Header title={S.boardTitle} onBack={() => setView(from)} />
        {ranking.state === 'loading' && <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={C.red} /></View>}
        {ranking.state === 'fail' && <Notice icon="cloud-offline-outline" title={S.boardFail}><Cta title={S.tryAgain} kind="line" onPress={() => { void loadRanking(); }} style={{ alignSelf: 'stretch' }} /></Notice>}
        {ranking.state === 'ok' && data && data.rows.length === 0 && <Notice icon="podium-outline" title={S.boardEmpty} />}
        {ranking.state === 'ok' && data && data.rows.length > 0 && (
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 8 }} showsVerticalScrollIndicator={false}>
            {!!countdown(S, data.week_ends_at) && <T style={{ color: C.soft, fontSize: 12.5 }}>{countdown(S, data.week_ends_at)}</T>}
            {data.rows.map((r) => <RankRow key={r.rank} rank={r.rank} name={r.me ? `\u2068${r.name}\u2069 (${S.you})` : `\u2068${r.name}\u2069`} score={r.score} level={r.best} me={!!r.me} />)}
            {data.me && !meInRows && (<>
              <View style={{ alignItems: 'center', paddingVertical: 2 }}><Ionicons name="ellipsis-vertical" size={16} color={C.soft} /></View>
              <RankRow rank={data.me.rank} name={S.you} score={data.me.score} level={-1} me />
            </>)}
            {member && mine && (
              <View style={[s.toggle, { flexDirection: row }]}>
                <View style={{ flex: 1 }}>
                  <T style={{ color: C.text, fontFamily: font.bold, fontSize: 14.5 }}>{S.showName}</T>
                  <T style={{ color: C.soft, fontSize: 12 }}>{S.showNameSub}</T>
                </View>
                <Switch value={mine.show_name} accessibilityLabel={S.showName}
                  trackColor={{ true: C.red, false: '#BDBDBA' }} thumbColor={C.white}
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

  // ---------- my codes ----------
  if (view === 'coupons') {
    const list = prizes && member ? mine?.coupons ?? [] : [];
    return (
      <View style={[s.root, pad]}>
        <Header title={S.couponsTitle} onBack={() => setView(from)} />
        {list.length === 0
          ? <Notice icon="ticket-outline" title={S.couponsEmpty} sub={member ? S.couponsEmptySub : S.couponsGuest} />
          : (
            <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10 }} showsVerticalScrollIndicator={false}>
              {list.map((c) => <CouponTicket key={c.code} c={c} onUse={goShop} />)}
            </ScrollView>
          )}
      </View>
    );
  }

  // ---------- missions ----------
  if (view === 'missions') {
    const items: { k: MissionKey; icon: keyof typeof Ionicons.glyphMap; title: string; gives: BoosterKey }[] = [
      { k: 'tryon', icon: 'camera-outline', title: S.mTryon, gives: 'wipe' },
      { k: 'wishlist', icon: 'heart-outline', title: S.mWishlist, gives: 'shake' },
      { k: 'size', icon: 'resize-outline', title: S.mSize, gives: 'wipe' },
    ];
    return (
      <View style={[s.root, pad]}>
        <Header title={S.missionsTitle} onBack={() => setView(from)} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10 }} showsVerticalScrollIndicator={false}>
          <T style={{ color: C.soft, fontSize: 14 }}>{S.missionsSub}</T>
          <View style={{ flexDirection: row, gap: 10 }}>
            {(['wipe', 'shake'] as const).map((k) => (
              <Card key={k} style={{ flex: 1, padding: 12, gap: 6 }}>
                <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
                  {k === 'wipe' ? <ClothIcon size={30} /> : <View style={s.shakeIcon}><Ionicons name="swap-horizontal" size={18} color={C.white} /></View>}
                  <T style={{ flex: 1, color: C.text, fontFamily: font.bold, fontSize: 15 }}>{k === 'wipe' ? S.cloth : S.shake}</T>
                  <T style={{ color: C.ink, fontFamily: font.black, fontSize: 18 }}>{boosters[k]}</T>
                </View>
                <T style={{ color: C.soft, fontSize: 12 }}>{k === 'wipe' ? S.clothHint : S.shakeHint}</T>
              </Card>
            ))}
          </View>
          {items.map((m) => {
            const done = missions[m.k];
            return (
              <Card key={m.k} style={{ flexDirection: row, alignItems: 'center', gap: 12, padding: 12 }}>
                <View style={s.missionIcon}><Ionicons name={m.icon} size={22} color={C.red} /></View>
                <View style={{ flex: 1 }}>
                  <T style={{ color: C.text, fontFamily: font.bold, fontSize: 15 }}>{m.title}</T>
                  <T style={{ color: C.soft, fontSize: 12.5 }}>{fill(S.mGives, { b: m.gives === 'wipe' ? S.cloth : S.shake })}</T>
                </View>
                {done
                  ? <View style={[s.done, { flexDirection: row }]}><Ionicons name="checkmark" size={16} color={C.ink} /><T style={{ color: C.ink, fontFamily: font.bold, fontSize: 13 }}>{S.mDone}</T></View>
                  : (
                    <Pressable onPress={() => { buzz.tap(); goMission(m.k); }} accessibilityRole="button" accessibilityLabel={`${S.mGo}: ${m.title}`} style={s.go}>
                      <T style={{ color: C.white, fontFamily: font.bold, fontSize: 14, textAlign: 'center' }}>{S.mGo}</T>
                    </Pressable>
                  )}
              </Card>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  // ---------- terms ----------
  if (view === 'rules') {
    const lines = prizes
      ? [S.rFree, S.rSkill, S.rWeek, S.rCodes, S.rStaff, S.rVerify, S.rMember, S.rMissions]
      : [S.rFree, S.rFun, S.rVerify, S.rMember, S.rMissions];
    return (
      <View style={[s.root, pad]}>
        <Header title={S.rulesTitle} onBack={() => setView(from)} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12 }} showsVerticalScrollIndicator={false}>
          {lines.map((l, i) => (
            <View key={i} style={{ flexDirection: row, gap: 12, alignItems: 'flex-start' }}>
              <View style={s.ruleNo}><T style={{ color: C.white, fontFamily: font.black, fontSize: 12, textAlign: 'center' }}>{i + 1}</T></View>
              <T style={{ flex: 1, color: C.text, fontSize: 14.5 }}>{l}</T>
            </View>
          ))}
          {prizes && !!cfg?.licence_no && <T style={{ color: C.ink, fontFamily: font.bold, fontSize: 13.5, marginTop: 6 }}>{fill(S.licence, { n: cfg.licence_no })}</T>}
          <View style={{ alignItems: 'center', marginTop: 16 }}><Lockup height={18} /></View>
        </ScrollView>
      </View>
    );
  }

  // ---------- intro (also the offline entrance) ----------
  const offline = boot === 'offline';
  const online = boot === 'ready';
  const showW = Math.min(win.width - 96, 300);
  return (
    <View style={[s.root, { paddingTop: pad.paddingTop }]}>
      <Header onBack={leave} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20, gap: 16 }} showsVerticalScrollIndicator={false}>
        <Enter style={{ alignItems: 'center', gap: 2 }}>
          <Showcase width={showW} />
          <T accessibilityRole="header" style={{ color: C.text, fontFamily: font.black, fontSize: 32, lineHeight: 48, textAlign: 'center', marginTop: 10 }}>{S.name}</T>
          <T style={{ color: C.soft, fontSize: 14.5, textAlign: 'center', paddingHorizontal: 8 }}>{S.tagline}</T>
        </Enter>

        {offline && (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
              <Ionicons name="cloud-offline-outline" size={20} color={C.red} />
              <T style={{ flex: 1, color: C.text, fontFamily: font.black, fontSize: 16 }}>{S.offlineTitle}</T>
            </View>
            <T style={{ color: C.soft, fontSize: 13.5 }}>{S.offlineSub}</T>
            <Cta title={S.tryAgain} icon="refresh" kind="line" onPress={() => { void loadConfig(); }} />
          </Card>
        )}

        <HowTo />

        <Ladder width={Math.min(win.width, 480) - 66} onMix={onMix} />

        {online && cfg && (prizes ? <PrizeCard cfg={cfg} /> : (
          <View style={[s.status, { flexDirection: row }]}><Ionicons name="podium-outline" size={17} color={C.red} /><T style={{ color: C.soft, fontSize: 13.5, flexShrink: 1 }}>{S.funOnly}</T></View>
        ))}

        {boot !== 'ready' && (
          <View style={{ flexDirection: row, gap: 8 }}>
            <MenuTile icon="flash-outline" label={S.menuMissions} onPress={() => open('missions')} dot={!missions.tryon || !missions.wishlist || !missions.size} />
          </View>
        )}
        {online && (
          <View style={{ flexDirection: row, gap: 8 }}>
            <MenuTile icon="podium-outline" label={S.menuBoard} onPress={() => open('board')} />
            <MenuTile icon="flash-outline" label={S.menuMissions} onPress={() => open('missions')} dot={!missions.tryon || !missions.wishlist || !missions.size} />
            {prizes && <MenuTile icon="ticket-outline" label={S.menuCoupons} onPress={() => open('coupons')} />}
            <MenuTile icon="document-text-outline" label={S.menuRules} onPress={() => open('rules')} />
          </View>
        )}
      </ScrollView>

      <View style={[s.dock, { paddingBottom: pad.paddingBottom, flexDirection: row }]}>
        {best > 0 && (
          <View style={{ minWidth: 76 }}>
            <T style={{ color: C.soft, fontSize: 11.5 }}>{S.best}</T>
            <T style={{ color: C.text, fontFamily: font.black, fontSize: 22, lineHeight: 30 }}>{num(best)}</T>
          </View>
        )}
        <Cta title={offline ? S.playOffline : S.play} icon="play" onPress={() => { void begin(); }} busy={starting} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

function BoosterHelp({ k }: { k: BoosterKey }) {
  const S = useGameStrings();
  const { row } = useDir();
  return (
    <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
      {k === 'wipe' ? <ClothIcon size={26} /> : <View style={[s.shakeIcon, { width: 26, height: 26 }]}><Ionicons name="swap-horizontal" size={15} color={C.white} /></View>}
      <T style={{ flex: 1, color: C.soft, fontSize: 12.5 }}>{k === 'wipe' ? S.clothHint : S.shakeHint}</T>
    </View>
  );
}

function MenuTile({ icon, label, onPress, dot }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; dot?: boolean }) {
  return (
    <PressableScale onPress={() => { buzz.tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label} style={s.menu}>
      <View>
        <Ionicons name={icon} size={22} color={C.red} />
        {dot && <View style={s.dot} />}
      </View>
      <T numberOfLines={1} style={{ color: C.text, fontFamily: font.bold, fontSize: 12.5, textAlign: 'center' }}>{label}</T>
    </PressableScale>
  );
}

function RankRow({ rank, name, score, level, me }: { rank: number; name: string; score: number; level: number; me: boolean }) {
  const S = useGameStrings();
  const { row } = useDir();
  const top = rank <= 3;
  return (
    <View style={[s.rank, { flexDirection: row }, me && { backgroundColor: C.ink, borderColor: C.ink }]}>
      <View style={[s.rankNo, top && { backgroundColor: C.ink }, me && { backgroundColor: C.white }]}>
        <T style={{ color: top && !me ? C.white : C.ink, fontFamily: font.black, fontSize: rank > 99 ? 11 : 14, textAlign: 'center' }}>{rank}</T>
      </View>
      <View style={s.rankPic}>{level >= 0 && <Piece level={level} width={44} />}</View>
      <T numberOfLines={1} style={{ flex: 1, color: me ? C.white : C.text, fontFamily: font.bold, fontSize: 15 }}>{name}</T>
      <T style={{ color: me ? C.white : C.text, fontFamily: font.black, fontSize: 17 }}>{num(score)}</T>
      <T style={{ color: me ? C.white : C.soft, fontSize: 11 }}>{S.pts}</T>
    </View>
  );
}

function CountUp({ to, reduce }: { to: number; reduce: boolean }) {
  const [n, setN] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce || to <= 0) return;
    const t0 = Date.now(), dur = Math.min(1400, 500 + to * 2);
    const id = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / dur);
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k >= 1) clearInterval(id);
    }, 32);
    return () => clearInterval(id);
  }, [reduce, to]);
  return <T accessibilityLabel={String(to)} style={{ color: C.text, fontFamily: font.black, fontSize: 64, lineHeight: 80, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{num(reduce || to <= 0 ? to : n)}</T>;
}

/** The whole game. `services` and `demo` exist for the standalone preview; the app uses the defaults. */
export function GameView(props: { services?: GameServices; demo?: GameDemo }) {
  const services = props.services ?? REAL;
  const [mix, setMix] = useState<{ seed: number; prices: Prices | null; picks: Pick[] } | null>(null);
  const recent = useRef<string[]>([]);
  const onMix = useCallback(() => {
    setMix((m) => {
      const prices = m?.prices ?? null, seed = localSeed();
      return { seed, prices, picks: pickLineup(seed, prices, new Set(recent.current)) };
    });
  }, []);
  // the last four mixes are avoided, so frames keep changing
  useEffect(() => { if (mix) recent.current = [...mix.picks.map((p) => p.handle), ...recent.current.filter((h) => !mix.picks.some((p) => p.handle === h))].slice(0, 40); }, [mix]);
  useEffect(() => {
    let on = true;
    // wait for the prices a moment only: without them the game plays the same and shows no numbers
    Promise.race([services.prices().catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 2500))]).then((prices) => {
      const seed = localSeed();
      if (on) setMix({ seed, prices, picks: pickLineup(seed, prices) });
    });
    return () => { on = false; };
  }, [services]);
  return (
    <>
      <StatusBar style="dark" />
      {mix
        ? <LineupContext.Provider value={mix.picks}><PreloadPieces /><GameBody {...props} services={services} onMix={onMix} /></LineupContext.Provider>
        : <View style={[s.root, { alignItems: 'center', justifyContent: 'center' }]}><ActivityIndicator color={C.red} /></View>}
    </>
  );
}

export default function GameScreen() {
  return <GameView />;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { height: 52, paddingHorizontal: 12, alignItems: 'center', gap: 10 },
  mix: { minHeight: 40, alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1.5, borderColor: C.ink, paddingHorizontal: 14 },
  roundBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white, borderWidth: 1, borderColor: C.faint },
  cta: { minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 8 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: C.faint },
  step: { flex: 1, backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 6, paddingBottom: 12, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.faint },
  stepArt: { height: 78, alignItems: 'center', justifyContent: 'center' },
  stepNo: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, justifyContent: 'center' },
  tier: { flex: 1, backgroundColor: C.mist, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 4 },
  ticket: { backgroundColor: C.white, borderRadius: 16, overflow: 'hidden', borderWidth: 1.5, borderColor: C.ink },
  ticketStub: { width: 88, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  ticketBtn: { minHeight: 44, borderRadius: 999, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', gap: 6 },
  noticeIcon: { width: 68, height: 68, borderRadius: 34, borderWidth: 1, borderColor: C.hair, alignItems: 'center', justifyContent: 'center' },
  hud: { alignItems: 'center', paddingHorizontal: 6 },
  score: { color: C.text, fontFamily: font.black, fontSize: 40, lineHeight: 52, textAlign: 'center', fontVariant: ['tabular-nums'] },
  hudStat: { color: C.soft, fontSize: 12.5 },
  hudNum: { color: C.text, fontFamily: font.bold, fontSize: 12.5 },
  nextWell: { width: 66, height: 40, borderRadius: 12, borderWidth: 1, borderColor: C.hair, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  booster: { flex: 1, minHeight: 52, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.hair, alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  shakeIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  count: { minWidth: 26, height: 26, borderRadius: 13, backgroundColor: C.mist, justifyContent: 'center', paddingHorizontal: 6 },
  veil: { backgroundColor: rgba(pal.ink, 0.55), justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: C.card, borderRadius: 24, padding: 20, gap: 12, borderWidth: 1, borderColor: C.hair, maxWidth: 440, width: '100%', alignSelf: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
  plaque: { backgroundColor: C.card, borderWidth: 1, borderColor: C.hair, borderTopLeftRadius: 120, borderTopRightRadius: 120, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, paddingTop: 34, paddingHorizontal: 20, alignItems: 'center' },
  bestTag: { backgroundColor: C.red, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 3 },
  plaqueFoot: { alignSelf: 'stretch', marginTop: 18, marginHorizontal: -20, paddingHorizontal: 18, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.hair, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', direction: 'ltr' },
  status: { alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 28 },
  pitch: { backgroundColor: C.white, borderRadius: 18, padding: 16, gap: 8, borderWidth: 1.5, borderColor: C.ink },
  rank: { minHeight: 54, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.faint, alignItems: 'center', gap: 10, paddingHorizontal: 10 },
  rankNo: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.mist, justifyContent: 'center' },
  rankPic: { width: 52, height: 30, borderRadius: 8, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  toggle: { alignItems: 'center', gap: 12, marginTop: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: C.faint, backgroundColor: C.white },
  missionIcon: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.hair, alignItems: 'center', justifyContent: 'center' },
  done: { alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 6 },
  go: { minWidth: 64, minHeight: 44, borderRadius: 999, backgroundColor: C.red, justifyContent: 'center', paddingHorizontal: 16 },
  ruleNo: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.ink, justifyContent: 'center', marginTop: 1 },
  dock: { paddingHorizontal: 16, paddingTop: 12, gap: 14, alignItems: 'center', borderTopWidth: 1, borderTopColor: C.faint, backgroundColor: C.bg },
  menu: { flex: 1, minHeight: 68, borderRadius: 16, borderWidth: 1, borderColor: C.faint, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  heroTag: { backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 14, height: 26, justifyContent: 'center', marginBottom: 10 },
  shelfLine: { height: 3, borderRadius: 2, backgroundColor: C.ink, marginTop: 8 },
  rung: { alignItems: 'center', gap: 10, paddingVertical: 4 },
  rungNo: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.ink, justifyContent: 'center' },
  built: { flexBasis: '31%', flexGrow: 1, maxWidth: '32.5%', backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.faint, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center', gap: 1, minHeight: 100 },
  dot: { position: 'absolute', top: -2, right: -4, width: 8, height: 8, borderRadius: 4, backgroundColor: C.red },
});
