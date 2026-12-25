// Barakat Merge – the display case. Runs the deterministic engine on a fixed 1/60 s step and draws it.
// Pieces are a fixed pool of views; their poses travel to the UI thread in one shared array per frame,
// so React renders only when a pool slot changes its frame (a drop or a merge), never per frame.
// The case never mirrors: x always grows to the right, in Arabic too.
import React, { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { AppState, GestureResponderEvent, Platform, StyleSheet, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { act, createGame, settle, step } from './engine';
import { FRAMES } from './frames';
import { MAX_LEVEL, TICK_HZ, WORLD, type GameEvent, type GameState } from './types';
import { Piece, pal } from './art';
import { DangerLine, FxLayer, buzz, type FxHandle, type Gone } from './fx';

const POOL = 96;
const STRIDE = 4; // x, y, angle, scale (0 = hidden)
const DT = 1000 / TICK_HZ;
const MAX_CATCH_UP = 5;
/** A merged frame stays hidden while the two old ones slide together, then pops in. */
const POP_WAIT = 9, POP_TICKS = 9;

export type BoardHud = {
  score: number; cur: number; next: number; best: number; used: { wipe: boolean; shake: boolean };
  /** levels the player built by merging in this round, ascending */
  built: number[];
};
export type BoardCopy = { combo: (n: number) => string | null; selfieMade: string; selfieBurst: string; wiped: (n: number) => string };
export type BoardHandle = {
  /** Uses a booster now. False when the engine refuses it (already used, nothing to clear…). */
  booster: (k: 'wipe' | 'shake') => boolean;
  /** Lets the pile come to rest the way the server replay does, then returns the final state. */
  finish: () => GameState;
  state: () => GameState;
};
type Props = {
  seed: number;
  /** Width of the playfield in px. The height follows from the world's aspect ratio. */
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
  const w = FRAMES[level].w * scale, h = FRAMES[level].h * scale;
  return (
    <Animated.View renderToHardwareTextureAndroid style={[s.slot, { width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2 }, st]}>
      <Piece level={level} width={w} shadow />
    </Animated.View>
  );
});

const easeOutBack = (t: number) => { const c = 1.7, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
/** The capsule's axis has no direction, so `raw` and `raw + PI` are the same body: take the one nearest `near`. */
const nearestTurn = (raw: number, near: number) => raw + Math.round((near - raw) / Math.PI) * Math.PI;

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
  const born = useRef<number[]>(new Array(POOL).fill(-1000));
  const pose = useRef<Float32Array>(new Float32Array(POOL * 3)); // x, y, angle after the last tick
  const prev = useRef<Float32Array>(new Float32Array(POOL * 3)); // the tick before
  const seen = useRef<Uint8Array>(new Uint8Array(POOL));
  const gone = useRef<(Gone & { level: number })[]>([]);
  const built = useRef<Set<number>>(new Set());
  const register = useCallback((i: number, f: SlotApi | null) => {
    setters.current[i] = f;
    // a slot that mounts after its frame was assigned still gets it
    if (f && slotLevel.current[i] >= 0) f(slotLevel.current[i]);
  }, []);

  const live = useRef({ paused, copy, onHud, onOver, onInterrupt, onFirstDrop, reduce, hud: '', dropped: false, lastDanger: 0, warned: false });
  useEffect(() => { Object.assign(live.current, { paused, copy, onHud, onOver, onInterrupt, onFirstDrop, reduce }); });

  const pushHud = useCallback(() => {
    const L = live.current;
    const key = `${game.score}|${game.cur}|${game.next}|${game.best}|${game.used.wipe}|${game.used.shake}|${built.current.size}`;
    if (key !== L.hud) {
      L.hud = key;
      L.onHud({ score: game.score, cur: game.cur, next: game.next, best: game.best, used: { ...game.used }, built: [...built.current].sort((a, b) => a - b) });
    }
    const ready = game.cooldown === 0 && !game.over;
    setHand((h) => (h.cur === game.cur && h.ready === ready ? h : { cur: game.cur, ready }));
  }, [game]);

  /** Engine state -> pool: gives new bodies a slot, frees the slots of bodies that left, stores every pose. */
  const sync = useCallback(() => {
    const used = seen.current, ps = pose.current, pv = prev.current;
    used.fill(0);
    for (const b of game.bodies) {
      let i = slotOf.current.get(b.id);
      const raw = Math.atan2(b.uy, b.ux);
      if (i === undefined) {
        const taken = free.current.pop();
        if (taken === undefined) continue; // pool exhausted: cannot happen with these sizes, but never crash
        i = taken;
        slotOf.current.set(b.id, i);
        // a frame that appears low in the case came from a merge: it waits for the slide, then pops in
        born.current[i] = b.y > WORLD.spawnY + 8 && !live.current.reduce ? game.tick : -1000;
        if (slotLevel.current[i] !== b.level) { slotLevel.current[i] = b.level; setters.current[i]?.(b.level); }
        const a = nearestTurn(raw, 0);
        ps[i * 3] = pv[i * 3] = b.x; ps[i * 3 + 1] = pv[i * 3 + 1] = b.y; ps[i * 3 + 2] = pv[i * 3 + 2] = a;
      } else {
        ps[i * 3] = b.x; ps[i * 3 + 1] = b.y; ps[i * 3 + 2] = nearestTurn(raw, ps[i * 3 + 2]);
      }
      used[i] = 1;
    }
    if (slotOf.current.size > game.bodies.length) {
      for (const [id, i] of slotOf.current) {
        if (used[i]) continue;
        slotOf.current.delete(id);
        free.current.push(i);
        gone.current.push({ level: slotLevel.current[i], x: ps[i * 3] * scale, y: ps[i * 3 + 1] * scale, a: ps[i * 3 + 2] });
      }
    }
  }, [game, scale]);

  /** Sends one frame to the UI thread. `mix` blends the last two ticks (0..1). */
  const draw = useCallback((mix: number) => {
    const out = new Array<number>(POOL * STRIDE).fill(0);
    const ps = pose.current, pv = prev.current;
    for (const i of slotOf.current.values()) {
      const o = i * STRIDE, q = i * 3;
      out[o] = (pv[q] + (ps[q] - pv[q]) * mix) * scale;
      out[o + 1] = (pv[q + 1] + (ps[q + 1] - pv[q + 1]) * mix) * scale;
      out[o + 2] = pv[q + 2] + (ps[q + 2] - pv[q + 2]) * mix;
      const age = game.tick - born.current[i] - POP_WAIT;
      out[o + 3] = age < 0 ? (age < -POP_WAIT ? 1 : 0) : age < POP_TICKS ? 0.5 + 0.5 * easeOutBack(Math.min(1, (age + mix) / POP_TICKS)) : 1;
    }
    frame.value = out;
  }, [frame, game, scale]);

  const handle = useCallback((events: GameEvent[]) => {
    const L = live.current;
    for (const e of events) {
      if (e.k === 'merge') {
        built.current.add(e.level);
        // the two frames that just left the case, nearest to where the new one appeared
        const x = e.x * scale, y = e.y * scale;
        const near = gone.current.filter((g) => g.level === e.level - 1).sort((p, q) => (p.x - x) ** 2 + (p.y - y) ** 2 - (q.x - x) ** 2 - (q.y - y) ** 2);
        const from: [Gone, Gone] | undefined = near.length >= 2 ? [near[0], near[1]] : undefined;
        if (from) gone.current = gone.current.filter((g) => g !== near[0] && g !== near[1]);
        fx.current?.merge({ x, y, level: e.level, unit: scale, text: `+${e.points}`, from });
        buzz.merge(e.level);
        if (e.level === MAX_LEVEL) { fx.current?.selfie(L.copy.selfieMade, `+${e.points}`); buzz.golden(); }
        else if (e.combo >= 2) { const t = L.copy.combo(e.combo); if (t) fx.current?.callout(t); }
      } else if (e.k === 'golden') {
        fx.current?.selfie(L.copy.selfieBurst, `+${e.points}`);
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
    gone.current.length = 0;
  }, [game, jolt, scale]);

  // ---- the loop ----
  useEffect(() => {
    let raf = 0, last = 0, acc = 0, alive = true;
    const tick = (now: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      const L = live.current;
      if (L.paused || game.over) { last = 0; return; }
      if (!last) { last = now; sync(); draw(1); return; }
      acc += Math.min(now - last, 250);
      last = now;
      let n = 0;
      while (acc >= DT && n < MAX_CATCH_UP) {
        prev.current.set(pose.current);
        const events = step(game);
        sync();
        acc -= DT;
        n++;
        handle(events);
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
  }, [danger, draw, game, handle, pushHud, sync]);

  useImperativeHandle(ref, () => ({
    booster: (k) => {
      if (game.over) return false;
      const ok = act(game, { t: game.tick, k });
      if (ok) pushHud();
      return ok;
    },
    finish: () => { settle(game); sync(); gone.current.length = 0; prev.current.set(pose.current); draw(1); pushHud(); return game; },
    state: () => game,
  }), [draw, game, pushHud, sync]);

  // ---- aiming ----
  const clampPx = useCallback((px: number) => {
    const half = (FRAMES[game.cur].w / 2) * scale;
    return Math.max(half, Math.min(width - half, px));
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
      // the next frame may be wider than the one just dropped
      aimX.value = clampPx(px);
    }
  }, [aimX, aiming, clampPx, game, pushHud, scale]);
  const onCancel = useCallback(() => { aiming.value = withTiming(0, { duration: 160 }); }, [aiming]);

  const handW = FRAMES[hand.cur].w * scale, handH = FRAMES[hand.cur].h * scale;
  const ghost = useAnimatedStyle(() => ({ transform: [{ translateX: aimX.value }] }));
  const guide = useAnimatedStyle(() => ({ opacity: 0.45 + aiming.value * 0.55, transform: [{ translateX: aimX.value }] }));
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: jolt.value }] }));
  const alarm = useAnimatedStyle(() => ({ opacity: danger.value > 0 ? 1 : 0 }));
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
            {/* backlit white panel, a touch of shade towards the floor so the frames sit on something */}
            <LinearGradient colors={[pal.white, pal.white, '#F1F1EF']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
            <Animated.View style={[s.guide, { top: WORLD.spawnY * scale, height: height - WORLD.spawnY * scale }, guide]}>
              <Svg width={4} height={height}>
                <Line x1={2} y1={0} x2={2} y2={height} stroke={pal.soft} strokeWidth={1.6} strokeDasharray="3 9" strokeLinecap="round" />
              </Svg>
            </Animated.View>
            <DangerLine danger={danger} y={lineY} width={width} reduce={reduce} />
            {slots.map((i) => <Slot key={i} index={i} frame={frame} scale={scale} register={register} />)}
            <Animated.View style={[s.slot, { top: WORLD.spawnY * scale, width: handW, height: handH, marginLeft: -handW / 2, marginTop: -handH / 2, opacity: hand.ready ? 1 : 0.25 }, ghost]}>
              <Piece level={hand.cur} width={handW} shadow={hand.ready} />
            </Animated.View>
            {/* glass: the thickness of the pane at both sides and the floor */}
            <LinearGradient colors={['rgba(20,20,20,0.07)', 'rgba(20,20,20,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[s.pane, { left: 0 }]} />
            <LinearGradient colors={['rgba(20,20,20,0)', 'rgba(20,20,20,0.07)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[s.pane, { right: 0 }]} />
            <FxLayer ref={fx} width={width} height={height} reduce={reduce} />
          </View>
        </View>
        <Animated.View style={[StyleSheet.absoluteFill, s.alarm, alarm]} />
      </View>
      {/* the plinth the case stands on, signed by the house */}
      <View style={s.plinth}>
        <Image source={require('../../assets/brand/logo-lockup-color.png')} contentFit="contain" style={{ height: 12, width: 12 * (1200 / 159) }} />
      </View>
    </Animated.View>
  );
}));

/** Thickness of the cabinet frame around the playfield, in px (the host adds it twice to the width). */
export const FRAME = 4;
const PLINTH = 30;
/** Height the board needs for a given playfield width, cabinet and plinth included. */
export const boardHeight = (width: number) => (WORLD.h * width) / WORLD.w + FRAME * 2 + PLINTH;

const s = StyleSheet.create({
  cabinet: {
    padding: FRAME - 1, borderWidth: 1, borderColor: '#CFCFCC', borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: pal.white, direction: 'ltr',
    shadowColor: '#000000', shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 4,
  },
  case: { overflow: 'hidden', borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: pal.white, direction: 'ltr' },
  alarm: { borderWidth: 3, borderColor: pal.red, borderTopLeftRadius: 20, borderTopRightRadius: 20, pointerEvents: 'none' },
  slot: { position: 'absolute', left: 0, top: 0 },
  guide: { position: 'absolute', left: -2, width: 4 },
  pane: { position: 'absolute', top: 0, bottom: 0, width: 10 },
  plinth: { height: PLINTH, backgroundColor: pal.white, borderWidth: 1, borderTopWidth: 0, borderColor: '#CFCFCC', borderBottomLeftRadius: 8, borderBottomRightRadius: 8, marginHorizontal: -6, alignItems: 'center', justifyContent: 'center', direction: 'ltr' },
});
