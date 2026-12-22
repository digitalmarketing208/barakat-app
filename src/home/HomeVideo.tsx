import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  SharedValue, measure, useAnimatedReaction, useAnimatedRef, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius } from '../theme';
import { netState, subscribeNet } from '../net/status';
import { useD } from '../discovery/strings';
import { alpha, white } from '../discovery/tint';

// expo-video is a native module. An OTA update can reach a build made before it was added, so load it
// defensively: without it the block shows its poster and still links to the campaign.
type VideoMod = typeof import('expo-video');
let V: VideoMod | null = null;
// eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module (absent in older builds)
try { V = require('expo-video') as VideoMod; } catch { V = null; }
export const videoAvailable = () => !!V;

/**
 * Where the visible part of the home scroll view sits on screen (window coordinates), plus its scroll
 * offset. HomeScreen provides it; the video uses it to play only while at least half of it is visible.
 */
export type Viewport = { y: SharedValue<number>; top: number; bottom: number };
export const ViewportContext = createContext<Viewport | null>(null);

/** One player on the home at most: the first mounted video block claims it. */
let owner: symbol | null = null;

function useAppActive() {
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  return active;
}

function useNet() {
  const [n, setN] = useState(netState());
  useEffect(() => subscribeNet(() => setN(netState())), []);
  return n;
}

/** Visibility of a view inside the home viewport, computed on the UI thread; JS hears only changes. */
function useInView(vp: Viewport | null) {
  const ref = useAnimatedRef<View>();
  const [state, setState] = useState({ near: false, half: false });
  const last = useSharedValue(0); // bit 1 = near, bit 2 = half visible
  const tick = useSharedValue(0);  // bumped on layout so a block visible at first paint is seen without a scroll
  const top = vp?.top ?? 0, bottom = vp?.bottom ?? 0;
  const ys = vp?.y;
  useAnimatedReaction(() => {
    if (!ys) return -1;
    // Reading both values subscribes the reaction to every scroll frame and to layout changes.
    if (ys.value + tick.value !== ys.value + tick.value) return -1;
    const m = measure(ref);
    if (!m || m.height <= 0) return -1;
    const h = bottom - top;
    const near = m.pageY < bottom + h && m.pageY + m.height > top - h;
    const shown = Math.min(m.pageY + m.height, bottom) - Math.max(m.pageY, top);
    return (near ? 1 : 0) | (shown >= m.height * 0.5 ? 2 : 0);
  }, (v) => {
    if (v < 0 || v === last.value) return;
    last.value = v;
    scheduleOnRN(setState, { near: (v & 1) === 1, half: (v & 2) === 2 });
  }, [top, bottom]);
  // Without a viewport (used outside the home), treat the block as on screen.
  const onLayout = () => tick.set(tick.value + 1);
  return { ref, onLayout, near: vp ? state.near : true, half: vp ? state.half : true };
}

type PlayerProps = { uri: string; play: boolean; fit: 'cover' | 'contain'; onPlaying: (p: boolean) => void; onError: () => void };

function Player({ uri, play, fit, onPlaying, onError }: PlayerProps) {
  const mod = V!;
  const source = useMemo(() => ({ uri, useCaching: true }), [uri]);
  const player = mod.useVideoPlayer(source, (p) => {
    p.muted = true;
    p.loop = true;
    p.volume = 0;
    p.audioMixingMode = 'mixWithOthers'; // a silent clip must never stop the user's music
    p.staysActiveInBackground = false;
    p.showNowPlayingNotification = false;
  });
  const cb = useRef({ onPlaying, onError });
  useEffect(() => { cb.current = { onPlaying, onError }; }, [onPlaying, onError]);
  useEffect(() => {
    const a = player.addListener('playingChange', (e) => cb.current.onPlaying(e.isPlaying));
    const b = player.addListener('statusChange', (e) => { if (e.status === 'error') cb.current.onError(); });
    return () => { a.remove(); b.remove(); };
  }, [player]);
  useEffect(() => {
    try { if (play) player.play(); else player.pause(); } catch { /* player already released */ }
  }, [play, player]);
  return (
    <mod.VideoView player={player} style={StyleSheet.absoluteFill} contentFit={fit} nativeControls={false}
      surfaceType="textureView" allowsPictureInPicture={false} useExoShutter={false}
      accessible={false} importantForAccessibility="no-hide-descendants" />
  );
}

/**
 * Muted, looping campaign clip inside the feed. Poster first; the player is created only once the block
 * comes near the viewport and plays only while half of it is visible, Home is focused, the app is in the
 * foreground and the device is online. Reduce-motion shows the poster with a play button instead.
 */
export function HomeVideo({ video, videoLow, poster, ratio, label, onPress, width, round = radius.lg, posterFit = 'contain' }: {
  video: string; videoLow?: string; poster: string; ratio: number; label: string; onPress: () => void;
  /** 'contain' (default) never crops the burnt-in headline: the box follows the artwork ratio and any spare edge is the card's own white. 'cover' only for a poster made for the exact ratio. */
  posterFit?: 'cover' | 'contain';
  /** Rendered width (defaults to the window width minus the page gutters). */
  width?: number; round?: number;
}) {
  const d = useD();
  const win = useWindowDimensions();
  const vp = useContext(ViewportContext);
  const focused = useIsFocused();
  const active = useAppActive();
  const net = useNet();
  const reduce = useReducedMotion();
  const { ref, onLayout, near, half } = useInView(vp);
  const [created, setCreated] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [userPlay, setUserPlay] = useState(false);
  const [mine, setMine] = useState(false);
  const [id] = useState(() => Symbol('video'));

  const w = width ?? win.width - 32;
  const h = Math.round(w / (ratio > 0 ? ratio : 1.25));
  // Smaller rendition on narrow phones and on mobile data; fixed at creation so it never swaps mid-play.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- width/network read once per clip so it never swaps mid-play
  const uri = useMemo(() => ((win.width < 360 || netState().kind === 'cellular') && videoLow ? videoLow : video), [video, videoLow]);

  useEffect(() => {
    if (owner === null) owner = id;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time claim of the single home player
    setMine(owner === id);
    return () => { if (owner === id) owner = null; };
  }, [id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- latch: create the player once the block first comes near
  useEffect(() => { if (near && mine && !created) setCreated(true); }, [near, mine, created]);

  const canVideo = !!V && mine && !failed && Platform.OS !== 'web';
  const online = !net.offline;
  const play = canVideo && created && half && focused && active && online && (!reduce || userPlay);

  const posterOpacity = useSharedValue(1);
  useEffect(() => { posterOpacity.set(withTiming(playing && play ? 0 : 1, { duration: reduce ? 0 : 260 })); }, [playing, play, reduce, posterOpacity]);
  const posterStyle = useAnimatedStyle(() => ({ opacity: posterOpacity.value }));
  const showPlay = canVideo && reduce && !userPlay && online;

  return (
    <Animated.View ref={ref} testID="home-sale-video" onLayout={onLayout} style={{ width: w, height: h, borderRadius: round, overflow: 'hidden', backgroundColor: colors.card }}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${d('videoLabel')}: ${label}`} style={StyleSheet.absoluteFill}>
        {/* Release the native player whenever Home is out of view or backgrounded (low-RAM phones); the poster covers the gap. */}
        {canVideo && created && near && focused && active ? (
          <Player uri={uri} play={play} fit={posterFit} onPlaying={setPlaying} onError={() => setFailed(true)} />
        ) : null}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, posterStyle]}>
          <Image source={poster} style={StyleSheet.absoluteFill} contentFit={posterFit} cachePolicy="memory-disk" transition={200}
            placeholder={{ blurhash: 'L6PZfSi_.AyE_3t7t7R**0o#DgR4' }} accessibilityIgnoresInvertColors />
        </Animated.View>
      </Pressable>
      {showPlay && (
        <Pressable onPress={() => setUserPlay(true)} accessibilityRole="button" accessibilityLabel={d('playVideo')} hitSlop={8} style={s.play}>
          <Ionicons name="play" size={24} color={white} />
        </Pressable>
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  play: {
    position: 'absolute', left: '50%', top: '50%', marginLeft: -28, marginTop: -28, width: 56, height: 56, borderRadius: 28,
    backgroundColor: alpha(colors.dark, 0.6), borderWidth: 1, borderColor: alpha(colors.card, 0.6), alignItems: 'center', justifyContent: 'center',
  },
});
