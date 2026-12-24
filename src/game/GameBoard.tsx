// Barakat Merge – the display case. Runs the deterministic engine on a fixed 1/60 s step and draws it.
// Pieces are a fixed pool of views; their positions travel to the UI thread in one shared array per frame,
// so React renders only when a pool slot changes its piece (a drop or a merge), never per frame.
// The case never mirrors: x always grows to the right, in Arabic too.
import React, { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { AppState, GestureResponderEvent, Platform, StyleSheet, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { act, createGame, settle, step } from './engine';
import { MAX_LEVEL, RADII, TICK_HZ, WORLD, type GameEvent, type GameState } from './types';
import { Piece, pal } from './art';
import { DangerLine, FxLayer, buzz, type FxHandle } from './fx';

const POOL = 96;
const STRIDE = 4; // x, y, angle, scale (0 = hidden)
const DT = 1000 / TICK_HZ;
const MAX_CATCH_UP = 5;
const POP_TICKS = 9;

export type BoardHud = { score: number; cur: number; next: number; best: number; used: { wipe: boolean; shake: boolean } };
export type BoardCopy = { combo: (n: number) => string | null; goldenMade: string; goldenBurst: string; wiped: (n: number) => string };
export type BoardHandle = {
  /** Uses a booster now. False when the engine refuses it (already used, nothing to wipe…). */
  booster: (k: 'wipe' | 'shake') => boolean;
  /** Lets the pile come to rest the way the server replay does, then returns the final state. */
  finish: () => GameState;
  state: () => GameState;
};
type Props = {
  seed: number;
  /** Width in px. The height follows from the world's aspect ratio. */
  width: number;
  paused: boolean;
  reduce: boolean;
  copy: BoardCopy;
  onHud: (h: BoardHud) => void;
  onOver: (s: GameState) => void;
  /** The app went to the background: the host should show its pause sheet. */
  onInterrupt?: () => void;
  /** First drop of the game (hides the hint). */
  onFirstDrop?: () => void;
};

type SlotApi = (level: number) => void;

const Slot = memo(function Slot({ index, frame, scale, register }: { index: number; frame: SharedValue<number[]>; scale: number; register: (i: number, f: SlotApi | null) => void }) {
  const [level, setLevel] = useState(-1);
  useEffect(() => { register(index, setLevel); return () => register(index, null); }, [index, register]);
  const st = useAnimatedStyle(() => {
    const f = frame.value, i = index * STRIDE, k = f[i + 3] || 0;
    return { opacity: k > 0 ? 1 : 0, transform: [{ translateX: f[i] || 0 }, { translateY: f[i + 1] || 0 }, { rotate: `${f[i + 2] || 0}rad` }, { scale: k || 0.001 }] };
  });
  if (level < 0) return null;
  const d = RADII[level] * 2 * scale;
  return (
    <Animated.View renderToHardwareTextureAndroid style={[s.slot, { width: d, height: d, marginLeft: -d / 2, marginTop: -d / 2 }, st]}>
      <Piece level={level} size={d} />
    </Animated.View>
  );
});

const easeOutBack = (t: number) => { const c = 1.9, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

export const GameBoard = memo(forwardRef<BoardHandle, Props>(function GameBoard({ seed, width, paused, reduce, copy, onHud, onOver, onInterrupt, onFirstDrop }, ref) {
  const scale = width / WORLD.w;
  const height = WORLD.h * scale;
  const lineY = WORLD.line * scale;

  const [game] = useState(() => createGame(seed));
  const [hand, setHand] = useState({ cur: game.cur, ready: true });
  const fx = useRef<FxHandle>(null);

  const frame = useSharedValue<number[]>([]);
  const aimX = useSharedValue(width / 2);
  const aiming = useSharedValue(0);
  const danger = useSharedValue(0);
  const jolt = useSharedValue(0);

  // pool bookkeeping (plain refs: none of this is render state)
  const setters = useRef<(SlotApi | null)[]>([]);
  const slotLevel = useRef<number[]>(new Array(POOL).fill(-1));
  const slotOf = useRef(new Map<number, number>());
  const free = useRef<number[]>(Array.from({ length: POOL }, (_, i) => POOL - 1 - i));
  const born = useRef<number[]>(new Array(POOL).fill(0));
  const prev = useRef<Float32Array>(new Float32Array(POOL * 3));
  const seen = useRef<Uint8Array>(new Uint8Array(POOL));
  const register = useCallback((i: number, f: SlotApi | null) => {
    setters.current[i] = f;
    // a slot that mounts after its piece was assigned still gets it
    if (f && slotLevel.current[i] >= 0) f(slotLevel.current[i]);
  }, []);

  const live = useRef({ paused, copy, onHud, onOver, onInterrupt, onFirstDrop, reduce, hud: '', dropped: false, lastDanger: 0, warned: false });
  useEffect(() => { Object.assign(live.current, { paused, copy, onHud, onOver, onInterrupt, onFirstDrop, reduce }); });

  const pushHud = useCallback(() => {
    const L = live.current;
    const key = `${game.score}|${game.cur}|${game.next}|${game.best}|${game.used.wipe}|${game.used.shake}`;
    if (key !== L.hud) {
      L.hud = key;
      L.onHud({ score: game.score, cur: game.cur, next: game.next, best: game.best, used: { ...game.used } });
    }
    const ready = game.cooldown === 0 && !game.over;
    setHand((h) => (h.cur === game.cur && h.ready === ready ? h : { cur: game.cur, ready }));
  }, [game]);

  const handle = useCallback((events: GameEvent[]) => {
    const L = live.current;
    for (const e of events) {
      if (e.k === 'merge') {
        fx.current?.merge(e.x * scale, e.y * scale, RADII[e.level] * scale, `+${e.points}`);
        buzz.merge(e.level);
        if (e.level === MAX_LEVEL) { fx.current?.golden(L.copy.goldenMade, `+${e.points}`); buzz.golden(); }
        else if (e.combo >= 2) { const t = L.copy.combo(e.combo); if (t) fx.current?.callout(t); }
      } else if (e.k === 'golden') {
        fx.current?.merge(e.x * scale, e.y * scale, RADII[MAX_LEVEL] * scale, `+${e.points}`);
        fx.current?.golden(L.copy.goldenBurst, `+${e.points}`);
        buzz.golden();
      } else if (e.k === 'wipe') {
        fx.current?.sweep();
        fx.current?.callout(L.copy.wiped(e.count));
        buzz.merge(5);
      } else if (e.k === 'shake') {
        if (!L.reduce) jolt.value = withSequence(withTiming(-7, { duration: 45 }), withTiming(7, { duration: 70 }), withTiming(-4, { duration: 60 }), withTiming(3, { duration: 50 }), withTiming(0, { duration: 45 }));
        buzz.merge(8);
      } else if (e.k === 'over') {
        buzz.over();
        L.onOver(game);
      }
    }
  }, [game, jolt, scale]);

  /** Copies the engine state into the pool and sends one frame to the UI thread. `mix` blends the last two ticks. */
  const draw = useCallback((mix: number) => {
    const out = new Array<number>(POOL * STRIDE).fill(0);
    const used = seen.current;
    used.fill(0);
    const pv = prev.current;
    for (const b of game.bodies) {
      let i = slotOf.current.get(b.id);
      const fresh = i === undefined;
      if (i === undefined) {
        const taken = free.current.pop();
        if (taken === undefined) continue; // pool exhausted: cannot happen with these radii, but never crash
        i = taken;
        slotOf.current.set(b.id, i);
        // a piece that appears low in the case came from a merge: it pops in
        born.current[i] = b.y > WORLD.spawnY + 8 && !live.current.reduce ? game.tick : -1000;
        if (slotLevel.current[i] !== b.level) { slotLevel.current[i] = b.level; setters.current[i]?.(b.level); }
        pv[i * 3] = b.x; pv[i * 3 + 1] = b.y; pv[i * 3 + 2] = b.angle;
      }
      used[i] = 1;
      const o = i * STRIDE, q = i * 3;
      const m = fresh ? 1 : mix;
      out[o] = (pv[q] + (b.x - pv[q]) * m) * scale;
      out[o + 1] = (pv[q + 1] + (b.y - pv[q + 1]) * m) * scale;
      out[o + 2] = pv[q + 2] + (b.angle - pv[q + 2]) * m;
      const age = game.tick - born.current[i];
      out[o + 3] = age < POP_TICKS ? 0.55 + 0.45 * easeOutBack(Math.max(0, age + mix) / POP_TICKS) : 1;
    }
    if (slotOf.current.size > game.bodies.length) {
      for (const [id, i] of slotOf.current) if (!used[i]) { slotOf.current.delete(id); free.current.push(i); }
    }
    frame.value = out;
  }, [frame, game, scale]);

  const remember = useCallback(() => {
    const pv = prev.current;
    for (const b of game.bodies) {
      const i = slotOf.current.get(b.id);
      if (i !== undefined) { pv[i * 3] = b.x; pv[i * 3 + 1] = b.y; pv[i * 3 + 2] = b.angle; }
    }
  }, [game]);

  // ---- the loop ----
  useEffect(() => {
    let raf = 0, last = 0, acc = 0, alive = true;
    const tick = (now: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      const L = live.current;
      if (L.paused || game.over) { last = 0; return; }
      if (!last) { last = now; draw(1); return; }
      acc += Math.min(now - last, 250);
      last = now;
      let n = 0;
      while (acc >= DT && n < MAX_CATCH_UP) {
        remember();
        const events = step(game);
        acc -= DT;
        n++;
        if (events.length) handle(events);
        if (game.over) break;
      }
      if (acc >= DT) acc = 0; // too far behind (slow frame): drop the debt instead of spiralling
      if (n > 0) {
        pushHud();
        if (game.danger !== L.lastDanger) {
          if (game.danger > 0 && L.lastDanger === 0 && !L.warned) { L.warned = true; buzz.warn(); }
          if (game.danger === 0) L.warned = false;
          L.lastDanger = game.danger;
          danger.value = game.danger;
        }
      }
      draw(game.over ? 1 : acc / DT);
    };
    raf = requestAnimationFrame(tick);
    const sub = AppState.addEventListener('change', (st) => { if (st !== 'active') live.current.onInterrupt?.(); });
    const hidden = () => { if (document.hidden) live.current.onInterrupt?.(); };
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', hidden);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      sub.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', hidden);
    };
  }, [danger, draw, game, handle, pushHud, remember]);

  useImperativeHandle(ref, () => ({
    booster: (k) => {
      if (game.over) return false;
      const ok = act(game, { t: game.tick, k });
      if (ok) pushHud();
      return ok;
    },
    finish: () => { settle(game); draw(1); pushHud(); return game; },
    state: () => game,
  }), [draw, game, pushHud]);

  // ---- aiming ----
  const clampPx = useCallback((px: number) => {
    const r = RADII[game.cur] * scale;
    return Math.max(r, Math.min(width - r, px));
  }, [game, scale, width]);
  const onGrant = useCallback((e: GestureResponderEvent) => {
    if (live.current.paused || game.over) return;
    aimX.value = clampPx(e.nativeEvent.locationX);
    aiming.value = withTiming(1, { duration: 90 });
  }, [aimX, aiming, clampPx, game]);
  const onMove = useCallback((e: GestureResponderEvent) => {
    if (live.current.paused || game.over) return;
    aimX.value = clampPx(e.nativeEvent.locationX);
  }, [aimX, clampPx, game]);
  const onRelease = useCallback((e: GestureResponderEvent) => {
    aiming.value = withTiming(0, { duration: 160 });
    const L = live.current;
    if (L.paused || game.over) return;
    const px = clampPx(e.nativeEvent.locationX);
    aimX.value = px;
    if (act(game, { t: game.tick, k: 'drop', x: Math.round(px / scale) })) {
      buzz.drop();
      if (!L.dropped) { L.dropped = true; L.onFirstDrop?.(); }
      pushHud();
      // the next piece may be wider than the one just dropped
      aimX.value = clampPx(px);
    }
  }, [aimX, aiming, clampPx, game, pushHud, scale]);
  const onCancel = useCallback(() => { aiming.value = withTiming(0, { duration: 160 }); }, [aiming]);

  const handD = RADII[hand.cur] * 2 * scale;
  const ghost = useAnimatedStyle(() => ({ transform: [{ translateX: aimX.value }] }));
  const guide = useAnimatedStyle(() => ({ opacity: 0.25 + aiming.value * 0.6, transform: [{ translateX: aimX.value }] }));
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: jolt.value }] }));
  const slots = useMemo(() => Array.from({ length: POOL }, (_, i) => i), []);

  return (
    <Animated.View style={[{ width: width + FRAME * 2 }, shake]}>
      <View style={s.cabinet}>
        <View
          style={[s.case, { width, height }]}
          onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
          onResponderGrant={onGrant} onResponderMove={onMove} onResponderRelease={onRelease} onResponderTerminate={onCancel}
          accessibilityRole="adjustable">
          <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
            <LinearGradient colors={[pal.velvetHi, pal.velvet, pal.ink]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
            {/* the house mark, pressed into the velvet lining */}
            <Image source={require('../../assets/brand/logo-mark-white.png')} contentFit="contain" style={{ position: 'absolute', width: width * 0.5, height: width * 0.45, left: width * 0.25, top: height * 0.4, opacity: 0.04 }} />
            <Animated.View style={[s.guide, { top: WORLD.spawnY * scale, height: height - WORLD.spawnY * scale }, guide]}>
              <Svg width={4} height={height}>
                <Line x1={2} y1={0} x2={2} y2={height} stroke={pal.gold} strokeWidth={2} strokeDasharray="3 9" strokeLinecap="round" />
              </Svg>
            </Animated.View>
            <DangerLine danger={danger} y={lineY} width={width} reduce={reduce} />
            {slots.map((i) => <Slot key={i} index={i} frame={frame} scale={scale} register={register} />)}
            <Animated.View style={[s.slot, { top: WORLD.spawnY * scale, width: handD, height: handD, marginLeft: -handD / 2, marginTop: -handD / 2, opacity: hand.ready ? 1 : 0.22 }, ghost]}>
              <Piece level={hand.cur} size={handD} />
            </Animated.View>
            {/* glass: two faint reflections across the pane */}
            <View style={[s.glare, { left: width * 0.1, width: width * 0.16, height: height * 1.5 }]} />
            <View style={[s.glare, { left: width * 0.34, width: width * 0.05, height: height * 1.5 }]} />
            <FxLayer ref={fx} width={width} height={height} reduce={reduce} />
          </View>
        </View>
      </View>
      {/* the shelf the case stands on */}
      <View style={s.shelf}><View style={s.shelfEdge} /></View>
    </Animated.View>
  );
}));

/** Thickness of the cabinet frame around the playfield, in px (the host adds it twice to the width). */
export const FRAME = 5;
/** Height the board needs for a given playfield width, cabinet and shelf included. */
export const boardHeight = (width: number) => (WORLD.h * width) / WORLD.w + FRAME * 2 + 12;

const s = StyleSheet.create({
  cabinet: { padding: FRAME - 1, borderWidth: 1, borderColor: pal.gold, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: pal.ink, direction: 'ltr' },
  case: { overflow: 'hidden', borderTopLeftRadius: 17, borderTopRightRadius: 17, backgroundColor: pal.velvet, direction: 'ltr' },
  slot: { position: 'absolute', left: 0, top: 0 },
  guide: { position: 'absolute', left: -2, width: 4 },
  glare: { position: 'absolute', top: '-25%', backgroundColor: pal.white, opacity: 0.035, transform: [{ rotate: '18deg' }] },
  shelf: { height: 12, backgroundColor: pal.beige, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, marginHorizontal: -6 },
  shelfEdge: { height: 2, backgroundColor: pal.gold },
});
