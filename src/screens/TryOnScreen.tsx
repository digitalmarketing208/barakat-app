import { completeMission } from '../game/storage';
import { showGame } from '../config';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, LayoutChangeEvent, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { cutout } from '../tryon/cutout';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { captureRef } from 'react-native-view-shot';
import Ionicons from '../kit/Ion';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, withTiming } from 'react-native-reanimated';
import { useRoute, RouteProp, useNavigation, useIsFocused } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, e1, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { BetaTag, Button, FocusedStatusBar, T } from '../ui';
import { Icon } from '../kit/Icon';
import { tryOnHandles, tryOnKnown, useTryOnIndex } from '../tryon/index';
import { fetchCards } from '../product/api';
import { productKind } from '../catalog';
import { displayPrice, useOfferNow } from '../offers';
import { money } from '../shopify';
import { useWishlist } from '../store';
import { hasBranches } from '../branches';
import { Product, fetchProduct, sized } from '../shopify';
import { useStore } from '../store';
import { fetchExtras, quickVariant } from '../product/api';
import { FaceSample, computeFit, sizeBoost, speedBoost, stepAngle, stepToward, DEAD_PX } from '../tryon/fit';
import type { TempleLayer } from '../tryon/fit3d';
import { Live, LiveFit, farPdMm } from '../tryon/live';
import { ARM_FADE, ArmCover, TURN_MAX, TURN_MIN, armUp, sameHead } from '../tryon/cover';
import { HeadLine } from '../tryon/probe';
import { takeLook } from '../tryon/snapshot';
import { NearArm } from '../tryon/NearArm';
import { ArmShape, Wall, armShape, edgeDeg, hingePx, joinWalls, slant } from '../tryon/arm';
import { useFrameLook } from '../tryon/look';
import { PdSheet } from '../tryon/PdSheet';
import { PD_TEXT } from '../tryon/pdText';
import { loadPd, offeredPd, savePd } from '../tryon/pd';
import { useLight } from '../tryon/useLight';
import { TryOnAsset, approvedAsset } from '../tryon/assets';
import { useFrameImages } from '../tryon/frames';
import { ResolvedFrame, resolveFrame } from '../tryon/frameMeta';
import { IrisCalibrator, ScaleMode, measureStill, modeLabel, pdFor, toLandmarks } from '../tryon/iris';
import type { RawMeta } from '../product/fit';
import { TRYON_TEST, TRYON_V2 } from '../config';
import type { RootParams } from '../types';

// Real-time tracking is a native module: it is absent in Expo Go and on web, so load it defensively.
type AutoMod = typeof import('../tryon/AutoCamera');
type Shoot = import('../tryon/AutoCamera').ShootFn;
type Tools = import('../tryon/AutoCamera').CameraTools;
let Auto: AutoMod | null = null;
if (Platform.OS !== 'web') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy/optional module, keeps web and cold start light
  try { Auto = require('../tryon/AutoCamera') as AutoMod; } catch { Auto = null; }
}

// MediaPipe Face Landmarker (iris) for the true face scale: optional native module, absent on web / Expo Go / old builds.
type MeshMod = typeof import('../../modules/barakat-face-mesh/src');
let Mesh: MeshMod['FaceMesh'] = null;
if (Platform.OS !== 'web' && TRYON_V2) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module
  try { Mesh = (require('../../modules/barakat-face-mesh/src') as MeshMod).FaceMesh; } catch { Mesh = null; }
}

const TINTS = [
  { id: 'clear', key: 'tintClear' as const, color: 'transparent', opacity: 0 },
  { id: 'blue', key: 'tintBlue' as const, color: '#6FA8FF', opacity: 0.22 },
  { id: 'sun', key: 'tintSun' as const, color: '#3A2A1A', opacity: 0.45 },
  { id: 'gamer', key: 'tintGamer' as const, color: '#FF8A1F', opacity: 0.4 },
];

const box = (w: Wall) => ({ left: `${w.left * 100}%`, top: `${w.top * 100}%`, width: `${w.width * 100}%`, height: `${w.height * 100}%` }) as const;

type Perm = { granted: boolean; loading: boolean; request: () => void };
type Frozen = { uri: string; mirror: boolean; composite: boolean };
const LOST_MS = 400;
/** Bottom padding of the tray and result bar: clears the raised centre tab button, not the system bar (the tab bar does that). */
const TRAY_PAD = 12;
/** Frames shown in the tray: the first prepared assets of the manifest (the rest open from their product pages). */
const TRAY_MAX = 30;
/** Dark room: the colour of the screen around the smaller camera picture. Warm white, like a lamp. */
const LAMP = '#FFF6E6';
/** Preview snapshots that failed in a row before the hair test gives up (this phone cannot read its preview). */
const SNAP_FAILS = 5;

function Shell({ perm, auto }: { perm: Perm; auto: boolean }) {
  const insets = useSafeAreaInsets();
  const { addToCart } = useStore();
  const [addBusy, setAddBusy] = useState(false);
  const [added, setAdded] = useState(false);
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const route = useRoute<RouteProp<RootParams, 'TryOn'>>();
  const focused = useIsFocused();
  const { t, row, lang, rtl } = useI18n();
  const L = useCallback((ar: string, en: string) => (lang === 'ar' ? ar : en), [lang]);
  const mounted = useRef(true);
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [tint, setTint] = useState('clear');
  const [picked, setPicked] = useState<Product | null>(null);
  const [colour, setColour] = useState<string | null>(null); // chosen colour (variant id); null = the first one in the approved list
  const [custom, setCustom] = useState<string | null>(null); // frame image chosen from the gallery
  const [tracking, setTracking] = useState(false);
  const [aspect, setAspect] = useState(2);
  const [cutImg, setCut] = useState<{ uri: string; aspect: number } | null>(null);
  const [cutBusy, setCutBusy] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [camErr, setCamErr] = useState(false);
  const [frozen, setFrozen] = useState<Frozen | null>(null);
  const [outUri, setOutUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bottomH, setBottomH] = useState(300);
  const onCamError = useCallback(() => { if (mounted.current) setCamErr(true); }, []);
  const [toast, setToast] = useState<string | null>(null);
  const view = useRef({ w: 390, h: 800 });
  const liveRef = useRef<View>(null);
  const frozenRef = useRef<View>(null);
  const camRef = useRef<CameraView>(null);
  const shootRef = useRef<Shoot | null>(null);
  const toolsRef = useRef<Tools | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lostTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackingRef = useRef(false);
  const lastSeenJs = useRef(0);
  // Tray = frames in the approved list with a prepared try-on asset, read live from the Storefront.
  // A product that is not published to the app's sales channel simply does not come back and is skipped.
  const frames = useTryOnIndex();
  const none = tryOnKnown() && !frames; // no approved list: nothing can be tried on
  const [items, setItems] = useState<Product[]>([]);
  const [trayReady, setTrayReady] = useState(false);
  if (none && !trayReady) setTrayReady(true);
  useEffect(() => {
    if (!frames) return;
    let live = true;
    fetchCards(tryOnHandles().slice(0, TRAY_MAX), lang === 'ar' ? 'AR' : 'EN')
      .then((r) => { if (live) { setItems(r.filter((x) => x.availableForSale)); setTrayReady(true); } })
      .catch(() => { if (live) setTrayReady(true); });
    return () => { live = false; };
  }, [frames, lang]);
  const { isWished, toggleWish } = useWishlist();
  const offerNow = useOfferNow();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (lostTimer.current) clearTimeout(lostTimer.current);
    };
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (mounted.current) setAppActive(st === 'active'); });
    return () => sub.remove();
  }, []);

  const say = useCallback((m: string) => {
    if (!mounted.current) return;
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => { if (mounted.current) setToast(null); }, 3500);
  }, []);

  useEffect(() => {
    const h = route.params?.handle, v = route.params?.variant;
    if (!h) return;
    let live = true;
    fetchProduct(h, lang === 'ar' ? 'AR' : 'EN').then((p) => {
      if (live && p) { setPicked(p); setColour(v ?? null); setCustom(null); nav.setParams({ handle: undefined, variant: undefined } as never); }
    }).catch(() => {});
    return () => { live = false; };
  }, [route.params?.handle, route.params?.variant, lang, nav]);
  if (!picked && items.length && !route.params?.handle) setPicked(items[0]); // default to the first frame of the tray

  // Prepared asset (the product's own photo, cut out and calibrated in mm offline). undefined = still looking, null = none.
  const [asset, setAsset] = useState<TryOnAsset | null | undefined>(undefined);
  const assetRef = useRef<TryOnAsset | null>(null);
  const [assetFor, setAssetFor] = useState<string | undefined>(undefined);
  const wantAsset = custom ? undefined : picked?.handle;
  const wantKey = wantAsset && `${wantAsset}|${colour ?? ''}|${frames}`;
  if (assetFor !== wantKey) { setAssetFor(wantKey); setAsset(wantAsset ? undefined : null); }
  useEffect(() => {
    assetRef.current = null;
    if (!wantAsset) return;
    let live = true;
    approvedAsset(wantAsset, colour).then((a) => { if (live) { assetRef.current = a; setAsset(a); if (a) setAspect(a.spec.w / a.spec.h); } }).catch(() => { if (live) setAsset(null); });
    return () => { live = false; };
  }, [wantAsset, colour, frames]);
  const plain = !custom && asset ? asset : null;
  // The frame's images from the disk cache (downloaded and verified on first use).
  const imgs = useFrameImages(plain);
  const look = useFrameLook(plain, imgs);
  const exact = look?.asset ?? null;
  const walls = useMemo(() => (exact ? joinWalls(exact.spec) : null), [exact]);

  // Cut-out source: gallery upload, else (no prepared asset) the product photo at 640 px.
  const pickedImg = picked?.featuredImage?.url;
  const source = custom ?? null; // only a gallery upload is cut out on the phone; products use prepared assets
  const noAsset = !custom && !!picked && asset === null;
  const kids = !!picked && /kids|أطفال/i.test(`${picked.tags.join(' ')} ${picked.productType}`);
  const kidsRef = useRef(false);
  useEffect(() => { kidsRef.current = kids; }, [kids]);
  const [cutFor, setCutFor] = useState<string | null | undefined>(undefined);
  if (cutFor !== source) { setCutFor(source); setCut(null); setCutBusy(!!source); } // new source: drop the old cut-out
  useEffect(() => {
    if (!source) return;
    let live = true;
    cutout(source)
      .then((c) => { if (live) { setCut(c); setAspect(c.aspect); setCutBusy(false); } })
      .catch(() => { if (live) { setCut(null); setCutBusy(false); } }); // fall back to the plain image
    return () => { live = false; };
  }, [source]);

  // The frame's real mm from the product's metafields (custom.lens_width / bridge_width / temple_width).
  const [meta, setMeta] = useState<{ handle: string; metafields: RawMeta[] | null } | null>(null);
  useEffect(() => {
    const h = TRYON_V2 && !custom ? picked?.handle : undefined;
    if (!h) return;
    let live = true;
    fetchExtras(h).then((x) => { if (live) setMeta({ handle: h, metafields: x?.metafields ?? null }); }).catch(() => { if (live) setMeta({ handle: h, metafields: null }); });
    return () => { live = false; };
  }, [picked?.handle, custom]);
  const metaNow = meta && meta.handle === picked?.handle && !custom ? meta.metafields : null;
  const resolved: ResolvedFrame = useMemo(() => (TRYON_V2
    ? resolveFrame({ asset: exact, metafields: metaNow, cutAspect: exact ? null : cutImg?.aspect ?? null })
    : { spec: exact?.spec ?? null, source: exact ? 'asset' : 'relative', meta: { source: 'none', missing: [] }, driftMm: null }), [exact, metaNow, cutImg?.aspect]);
  const resolvedRef = useRef(resolved);
  useEffect(() => { resolvedRef.current = resolved; }, [resolved]);

  // Iris calibration: a few silent stills while the face is near-frontal -> this person's PD (MediaPipe), then the
  // live ML Kit eye points are scaled with it. No model -> assumed PD 63 (and the overlay says so).
  const calib = useRef(new IrisCalibrator());
  const [meshFailed, setMeshFailed] = useState(false);
  const [scale, setScale] = useState<ScaleMode>(() => new IrisCalibrator().mode(!!Mesh, false));
  const scaleRef = useRef(scale);
  useEffect(() => { scaleRef.current = scale; }, [scale]);
  // Size: the customer's own PD (kept on this phone), else the iris on Android, else an average PD.
  const [fitter] = useState(() => new LiveFit());
  const [pd, setPd] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'wait' | 'first' | 'edit' | null>('wait');
  useEffect(() => {
    let live = true;
    loadPd().then((v) => { if (live) { setPd(v?.pd ?? null); setSheet(v ? null : 'first'); } });
    return () => { live = false; };
  }, []);
  useEffect(() => { fitter.setPd(pd); }, [fitter, pd]);
  useEffect(() => { fitter.setIris(pdFor(scale)); }, [fitter, scale]);
  const [info, setInfo] = useState<Pick<Live, 'frameMm' | 'approx' | 'verdict'> | null>(null);
  const infoRef = useRef('');
  const nowRef = useRef<{ live: Live; eyes: [{ x: number; y: number }, { x: number; y: number }] } | null>(null);
  const [cover] = useState(() => new ArmCover());
  const [headLine] = useState(() => new HeadLine());
  useEffect(() => { headLine.setPd(pd ?? pdFor(scale)); }, [headLine, pd, scale]);
  // The arm is drawn only after a clear decision that it is not under cloth or hair (cover.ts): never where nobody can look (iPhone, no face mesh).
  // armCut = where it ends, armOn = drawn at all. (Browser test page: __BARAKAT_ARM__ sets it, as __BARAKAT_SIM__ sets the face.)
  const testArm = Platform.OS === 'web' ? (globalThis as unknown as { __BARAKAT_ARM__?: number }).__BARAKAT_ARM__ ?? 0 : 0;
  const [armCut, setArmCut] = useState(testArm || 1);
  const armOn = useSharedValue(testArm ? 1 : 0);
  const setArm = useCallback((c: number | null) => { if (c) setArmCut(Math.round(c * 20) / 20); armOn.set(withTiming(c ? 1 : 0, { duration: ARM_FADE })); }, [armOn]);
  const up = useRef({ l: false, r: false }), headAt = useRef<{ x: number; y: number; t: number } | null>(null);
  const [shape, setShape] = useState<ArmShape>({ hr: 0.85, persp: 1.2, share: 1 });
  const shapeRef = useRef('');
  const waiting = sheet === 'wait' || (sheet === 'first' && !none);
  const light = useLight({ ready: auto && facing === 'front' && focused && appActive && !frozen && !waiting && !none, keep: facing === 'front' && focused && appActive, tools: toolsRef });
  const lit = light.on && facing === 'front';
  const autoLit = light.on && !light.manual;
  useEffect(() => {
    if (!autoLit) return;
    const id = setTimeout(() => say(L('المكان مظلم، فأضأنا الشاشة', 'It’s dark here, so we lit up the screen')), 0);
    return () => clearTimeout(id);
  }, [autoLit, say, L]);
  const yawRef = useRef(99);
  const calBusy = useRef(false);
  useEffect(() => {
    if (!Mesh) return;
    let live = true;
    Mesh.load().then((r) => { if (live && !r.ok) { setMeshFailed(true); setScale(calib.current.mode(true, true)); } }).catch(() => { if (live) { setMeshFailed(true); setScale(calib.current.mode(true, true)); } });
    return () => { live = false; };
  }, []);
  useEffect(() => { calib.current.reset(); fitter.reset(); cover.reset(); headLine.reset(); setScale(calib.current.mode(!!Mesh, meshFailed)); }, [facing, meshFailed, fitter, cover, headLine]);
  const [debug, setDebug] = useState('');
  const debugAt = useRef(0);

  // ---- Pose: JS thread writes targets, UI thread smooths them every frame ----
  const tx = useSharedValue(195), ty = useSharedValue(300), tw = useSharedValue(240), tr = useSharedValue(0), ts = useSharedValue(1);
  const cx = useSharedValue(195), cy = useSharedValue(300), fw = useSharedValue(240), rot = useSharedValue(0), sx = useSharedValue(1);
  // the turn of the head (degrees) and the distance it is seen from (px): a real perspective turn, the near half is bigger
  const tturn = useSharedValue(0), turn = useSharedValue(0), focal = useSharedValue(800);
  const seen = useSharedValue(0);          // last time a usable face arrived (ms)
  const snap = useSharedValue(true);       // jump straight to target (first detection / reset)
  const hold = useSharedValue(false);      // freeze pose while a photo is shown
  const manual = useSharedValue(!auto);    // no tracking: frame always visible
  const vis = useSharedValue(auto ? 0 : 1);
  const asp = useSharedValue(2);
  const dx = useSharedValue(0), dy = useSharedValue(0), sc = useSharedValue(1), rAdj = useSharedValue(0);
  const sdx = useSharedValue(0), sdy = useSharedValue(0), ssc = useSharedValue(1), sr = useSharedValue(0);
  // Arms (true-scale fit only), in units of the frame width: hinge from the middle of the frame, length, thickness; angle against the frame, opacity.
  const lX = useSharedValue(0), lY = useSharedValue(0), lLen = useSharedValue(0), lH = useSharedValue(0), lAng = useSharedValue(180), lEdge = useSharedValue(90), lOp = useSharedValue(0);
  const rX = useSharedValue(0), rY = useSharedValue(0), rLen = useSharedValue(0), rH = useSharedValue(0), rAng = useSharedValue(0), rEdge = useSharedValue(90), rOp = useSharedValue(0);
  useEffect(() => { asp.set(aspect); }, [aspect, asp]);
  useEffect(() => { manual.set(!auto); }, [auto, manual]);

  useFrameCallback((fi) => {
    'worklet';
    if (hold.get()) return;
    const dt = fi.timeSincePreviousFrame ?? 16;
    if (snap.get()) {
      cx.set(tx.get()); cy.set(ty.get()); fw.set(tw.get()); rot.set(tr.get()); sx.set(ts.get()); turn.set(tturn.get());
      snap.set(false);
    } else {
      const dist = Math.hypot(tx.get() - cx.get(), ty.get() - cy.get());
      const b = speedBoost(dist, fw.get());
      cx.set(stepToward(cx.get(), tx.get(), dt, b, DEAD_PX));
      cy.set(stepToward(cy.get(), ty.get(), dt, b, DEAD_PX));
      fw.set(stepToward(fw.get(), tw.get(), dt, sizeBoost(fw.get(), tw.get()), DEAD_PX));
      rot.set(stepAngle(rot.get(), tr.get(), dt, b, 0.05));
      sx.set(stepToward(sx.get(), ts.get(), dt, b, 0.002));
      turn.set(stepAngle(turn.get(), tturn.get(), dt, b, 0.05));
    }
    const want = manual.get() || Date.now() - seen.get() < LOST_MS ? 1 : 0;
    vis.set(vis.get() + ((want - vis.get()) * (1 - Math.exp(-dt / (want ? 60 : 110)))));
  });

  const placeDefault = useCallback(() => {
    const { w, h } = view.current;
    tx.set(w / 2); ty.set(h * 0.4); tw.set(w * 0.62); tr.set(0); ts.set(1); tturn.set(0);
    snap.set(true);
  }, [tx, ty, tw, tr, ts, tturn, snap]);
  useEffect(() => { if (!auto) placeDefault(); }, [auto, placeDefault]);

  const markTracking = useCallback((on: boolean) => {
    if (trackingRef.current === on || !mounted.current) return;
    trackingRef.current = on;
    setTracking(on);
  }, []);

  const onFace = useCallback((smp: FaceSample | null) => {
    if (!mounted.current || !smp) return; // a lost face keeps the last pose; the frame callback fades it out
    let fit = computeFit(smp, view.current);
    if (!fit) return;
    yawRef.current = Math.abs(smp.yawDeg ?? 99);
    const spec = resolvedRef.current.spec;
    let turnTo = 0;
    const v = spec && fit.fromLandmarks ? fitter.next(smp, view.current, spec, kidsRef.current) : null;
    if (spec && v) {
      // True scale: the frame's real millimetres against the face's millimetres (live.ts).
      const p = v.place, L = v.layers;
      const t = Date.now(), h = headAt.current;
      if (h && cover.decided && !sameHead(h, v.face.mid, t - h.t, v.face.pxPerMm)) { cover.reset(); setArm(null); }
      headAt.current = { ...v.face.mid, t };
      nowRef.current = { live: v, eyes: smp.leftEye!.x < smp.rightEye!.x ? [smp.leftEye!, smp.rightEye!] : [smp.rightEye!, smp.leftEye!] };
      const key = `${v.frameMm}|${v.approx}|${v.verdict}`;
      if (key !== infoRef.current) { infoRef.current = key; setInfo({ frameMm: v.frameMm, approx: v.approx, verdict: v.verdict }); }
      if (TRYON_TEST && Date.now() - debugAt.current > 500) {
        debugAt.current = Date.now();
        const r = resolvedRef.current, mm = r.meta, m = v.face;
        setDebug([modeLabel(scaleRef.current),
          `Frame: ${r.source}${mm.lensMm ? ` · L${mm.lensMm}-B${mm.bridgeMm ?? '?'}-T${mm.templeMm ?? '?'}` : ''} · front ${spec.widthMm.toFixed(1)} mm${r.driftMm != null ? ` · asset vs metafields ${r.driftMm.toFixed(1)} mm` : ''}${mm.missing.length ? ` · missing ${mm.missing.join(',')}` : ''}`,
          `Face: PD ${m.pdMm.toFixed(1)}${v.approx ? '' : ' (own)'} · width ${L.info.faceWidthMm.toFixed(0)} mm${fitter.widthKnown ? '' : ' (guess)'} · ${m.pxPerMm.toFixed(2)} px/mm · ~${(m.distMm / 10).toFixed(0)} cm · yaw ${m.yawDeg.toFixed(0)}° · light ${toolsRef.current?.lux()?.toFixed(0) ?? '-'}`].join('\n'));
      }
      fit = { ...fit, cx: p.cx, cy: p.cy, width: p.width, rotDeg: p.rotDeg, scaleX: p.squash };
      turnTo = p.turnDeg; focal.set(p.focalPx);
      const mix = (sv: typeof lLen, to: number) => sv.set(sv.get() + (to - sv.get()) * 0.4);
      const c = Math.cos((p.rotDeg * Math.PI) / 180), sn = Math.sin((p.rotDeg * Math.PI) / 180);
      const arm = (a: TempleLayer | undefined, X: typeof lLen, Y: typeof lLen, len: typeof lLen, h: typeof lLen, ang: typeof lLen, edge: typeof lLen, op: typeof lLen, base: number) => {
        if (!a) { op.set(0); up.current[base ? 'l' : 'r'] = false; return; }
        const ux = (a.from.x - p.cx) / p.width, uy = (a.from.y - p.cy) / p.width;
        mix(X, ux * c + uy * sn); mix(Y, uy * c - ux * sn); mix(len, a.lengthPx / p.width); mix(h, hingePx(a) / p.width);
        mix(ang, ((((a.angleDeg - p.rotDeg - base + 180) % 360) + 360) % 360) - 180 + base); mix(edge, edgeDeg(a) - p.rotDeg);
        const side = base ? 'l' : 'r', on = armUp(a.opacity, up.current[side]);
        if (on !== up.current[side]) { up.current[side] = on; op.set(withTiming(on ? 1 : 0, { duration: ARM_FADE })); }
      };
      arm(L.left, lX, lY, lLen, lH, lAng, lEdge, lOp, 180); arm(L.right, rX, rY, rLen, rH, rAng, rEdge, rOp, 0);
      const nearArm = L.left?.near ? L.left : L.right;
      if (nearArm && nearArm.opacity > 0) { const f = armShape(nearArm), k = `${f.hr}|${f.persp}|${f.share}`; if (k !== shapeRef.current) { shapeRef.current = k; setShape(f); } }
    } else {
      lOp.set(0); rOp.set(0); up.current = { l: false, r: false }; nowRef.current = null;
      if (TRYON_TEST && Date.now() - debugAt.current > 500) {
        debugAt.current = Date.now();
        const mm = resolvedRef.current.meta;
        setDebug(`${modeLabel(scaleRef.current)}\nFrame: relative 2.2 x eyes (no mm)${mm.missing.length ? ` · missing ${mm.missing.join(',')}` : ''}`);
      }
    }
    const now = Date.now();
    if (now - lastSeenJs.current > LOST_MS) snap.set(true);
    lastSeenJs.current = now;
    tx.set(fit.cx); ty.set(fit.cy); tw.set(fit.width); tr.set(fit.rotDeg); ts.set(fit.scaleX); tturn.set(turnTo);
    seen.set(now);
    markTracking(true);
    if (lostTimer.current) clearTimeout(lostTimer.current);
    lostTimer.current = setTimeout(() => markTracking(false), LOST_MS + 50);
  }, [tx, ty, tw, tr, ts, tturn, focal, seen, snap, markTracking, fitter, cover, setArm, lX, lY, lLen, lH, lAng, lEdge, lOp, rX, rY, rLen, rH, rAng, rEdge, rOp]);

  // Test hook: a browser test page can define window.__BARAKAT_SIM__ () => FaceSample | null to simulate a tracked face.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const g = globalThis as unknown as { __BARAKAT_SIM__?: () => FaceSample | null };
    if (!g.__BARAKAT_SIM__) return;
    const id = setInterval(() => onFace(g.__BARAKAT_SIM__!()), 50);
    return () => clearInterval(id);
  }, [onFace]);

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .onStart(() => { sdx.set(dx.get()); sdy.set(dy.get()); })
      .onUpdate((e) => { dx.set(sdx.get() + e.translationX); dy.set(sdy.get() + e.translationY); });
    const pinch = Gesture.Pinch()
      .onStart(() => { ssc.set(sc.get()); })
      .onUpdate((e) => { sc.set(Math.min(2.5, Math.max(0.5, ssc.get() * e.scale))); });
    const rotate = Gesture.Rotation()
      .onStart(() => { sr.set(rAdj.get()); })
      .onUpdate((e) => { rAdj.set(sr.get() + (e.rotation * 180) / Math.PI); });
    return Gesture.Simultaneous(pan, pinch, rotate);
  }, [sdx, sdy, dx, dy, ssc, sc, sr, rAdj]);

  const style = useAnimatedStyle(() => {
    const w = fw.get() * sc.get();
    const h = w / asp.get();
    return {
      width: w, height: h, opacity: vis.get(),
      transform: [
        { translateX: cx.get() + dx.get() - w / 2 }, { translateY: cy.get() + dy.get() - h / 2 },
        { rotateZ: `${rot.get() + rAdj.get()}deg` },
      ],
    };
  });

  // The turn has a view of its own: one rotation per view is drawn the same way by every Android version.
  const turned = useAnimatedStyle(() => ({ transform: [{ perspective: Math.max(200, focal.get()) }, { rotateY: `${turn.get()}deg` }, { scaleX: sx.get() }] }));
  const attach = asset?.spec.temple?.attachFrac ?? 0.5;
  // An arm = a point at its hinge, turned and stretched (slant in arm.ts), with the arm itself inside, turned by -45 degrees.
  const lPin = useAnimatedStyle(() => {
    const w = fw.get() * sc.get(), k = slant(lAng.get(), lEdge.get());
    return { left: w / 2 + lX.get() * w, top: w / asp.get() / 2 + lY.get() * w, opacity: lOp.get() * armOn.get(), transform: [{ rotateZ: `${k.turn}deg` }, { scaleX: k.sx }, { scaleY: k.sy }] };
  });
  const rPin = useAnimatedStyle(() => {
    const w = fw.get() * sc.get(), k = slant(rAng.get(), rEdge.get());
    return { left: w / 2 + rX.get() * w, top: w / asp.get() / 2 + rY.get() * w, opacity: rOp.get() * armOn.get(), transform: [{ rotateZ: `${k.turn}deg` }, { scaleX: k.sx }, { scaleY: k.sy }] };
  });
  const lArm = useAnimatedStyle(() => { const w = fw.get() * sc.get(), h = Math.max(1, lH.get() * w); return { top: -attach * h, width: Math.max(1, lLen.get() * w), height: h }; });
  const rArm = useAnimatedStyle(() => { const w = fw.get() * sc.get(), h = Math.max(1, rH.get() * w); return { top: -attach * h, width: Math.max(1, rLen.get() * w), height: h }; });
  const lWall = useAnimatedStyle(() => ({ opacity: lOp.get() * armOn.get() })), rWall = useAnimatedStyle(() => ({ opacity: rOp.get() * armOn.get() }));

  // Is the arm under a hijab, a shemagh or hair? Looked at while the head is turned (cover.ts). Nothing is drawn before the first answer.
  const room = light.room;
  useEffect(() => {
    if (!Mesh || meshFailed || !auto || !tracking || frozen || !focused || !asset?.spec.temple) return;
    let live = true, timer: ReturnType<typeof setTimeout>, fails = 0;
    const next = (ms: number) => { if (live) timer = setTimeout(go, ms); };
    const go = async () => {
      const a = nowRef.current, now = room(), turn = a ? Math.abs(a.live.face.yawDeg) : 0;
      if (!a || turn < TURN_MIN - 3 || turn > TURN_MAX + 3) { next(100); return; }
      if (!headLine.known) { next(100); return; }
      try {
        const o = await takeLook(toolsRef.current, Mesh!, headLine, view.current, a.live.place.focalPx, now.dark);
        if (!live) return;
        if (o === 'no-picture') { if (++fails >= SNAP_FAILS) return; }
        else if (o) { fails = 0; cover.look(o.cells, o.probe.left, o.probe.turnDeg, Date.now(), now); if (cover.decided) setArm(cover.cut); }
      } catch { if (++fails >= SNAP_FAILS) return; }
      next(cover.pause(now));
    };
    next(100);
    return () => { live = false; clearTimeout(timer); };
  }, [auto, tracking, frozen, focused, asset, cover, headLine, meshFailed, room, setArm]);

  const resetAdjust = () => { dx.set(0); dy.set(0); sc.set(1); rAdj.set(0); if (!auto) placeDefault(); };
  const onLayout = (e: LayoutChangeEvent) => { view.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; snap.set(true); if (!auto) placeDefault(); };

  // Iris calibration loop (new try-on only): one silent still about every second while the face is near-frontal.
  useEffect(() => {
    if (!Mesh || meshFailed || !auto || !tracking || frozen || busy || !focused || scale.mode === 'iris') return;
    const id = setInterval(async () => {
      if (calBusy.current || yawRef.current > 8 || !shootRef.current) return;
      calBusy.current = true;
      try {
        const shot = await shootRef.current({ silent: true });
        if (!shot || !mounted.current || !Mesh) return;
        const r = await Mesh.detect(shot.uri), f = measureStill(r), far = f ? farPdMm(f.pdMm, f.distMm) : 0; // the eyes look at the phone: PD for looking far
        const used = calib.current.add(f && { ...f, pdMm: far });
        if (used && f) { fitter.addStill(f, far); headLine.addStill({ lm: toLandmarks(r)!, w: r.w, h: r.h, focalPx: r.focalPx ?? undefined }); }
        if (used && mounted.current) setScale(calib.current.mode(true, false));
      } catch { /* one bad still: try the next */ } finally { calBusy.current = false; }
    }, 900);
    return () => clearInterval(id);
  }, [auto, tracking, frozen, busy, focused, scale.mode, meshFailed, fitter, headLine]);

  // ---- Capture ----
  // Non-native camera (Expo Go / web sim): take the still through expo-camera.
  useEffect(() => {
    if (auto && Auto) return;
    shootRef.current = async () => {
      try {
        const pic = await camRef.current?.takePictureAsync({ quality: 0.85, skipProcessing: false });
        return pic?.uri ? { uri: pic.uri, mirror: facing === 'front' } : null;
      } catch { return null; }
    };
    return () => { shootRef.current = null; };
  }, [auto, facing]);

  const finalize = useCallback(async () => {
    try {
      const uri = await captureRef(frozenRef, { format: 'jpg', quality: 0.92, result: 'tmpfile' });
      if (!mounted.current) return;
      setOutUri(uri);
      if (showGame) completeMission('tryon');
    } catch {
      if (!mounted.current) return;
      hold.set(false); snap.set(true); setFrozen(null);
      say(L('تعذر حفظ الصورة', 'Could not save the photo'));
    } finally { if (mounted.current) setBusy(false); }
  }, [hold, snap, say, L]);

  // Composite path: wait for the camera still to load under the frame, then flatten it. A timer covers a missed onLoad.
  const composedRef = useRef(false);
  useEffect(() => {
    if (!frozen?.composite) return;
    composedRef.current = false;
    const id = setTimeout(() => { if (!composedRef.current) { composedRef.current = true; finalize(); } }, 2500);
    return () => clearTimeout(id);
  }, [frozen, finalize]);
  const onFrozenError = useCallback(() => {
    if (!frozen?.composite || composedRef.current) return;
    composedRef.current = true;
    hold.set(false); snap.set(true); setFrozen(null); setBusy(false);
    say(L('تعذر تحميل الصورة', 'Could not load the photo'));
  }, [frozen, hold, snap, say, L]);
  const onFrozenLoad = useCallback(() => {
    if (!frozen?.composite || composedRef.current) return;
    composedRef.current = true;
    setTimeout(() => { if (mounted.current) finalize(); }, 60); // one frame so the overlay is laid out
  }, [frozen, finalize]);

  const takePicture = async () => {
    if (busy || frozen) return;
    setBusy(true);
    try {
      const shot = shootRef.current ? await shootRef.current() : null;
      if (!mounted.current) return;
      if (shot) {
        if (auto && vis.get() < 0.05) say(L('لم يتم رصد الوجه، قد تظهر الصورة بدون النظارة', 'No face tracked: the photo may have no glasses'));
        hold.set(true);
        setFrozen({ ...shot, composite: true });
        return; // finalize() clears busy
      }
      // Fallback: grab the screen view (camera preview + frame) exactly as shown.
      const uri = await captureRef(liveRef, { format: 'jpg', quality: 0.92, result: 'tmpfile' });
      if (!mounted.current) return;
      hold.set(true);
      setFrozen({ uri, mirror: false, composite: false });
      setOutUri(uri);
      if (showGame) completeMission('tryon');
      setBusy(false);
    } catch {
      if (mounted.current) { setBusy(false); say(L('تعذر التقاط الصورة', 'Could not take the photo')); }
    }
  };

  const retake = () => {
    hold.set(false); snap.set(true);
    lastSeenJs.current = 0;
    setFrozen(null); setOutUri(null); setBusy(false);
  };

  const share = async () => {
    if (!outUri) return;
    try {
      if (!(await Sharing.isAvailableAsync())) { say(L('المشاركة غير متاحة على هذا الجهاز', 'Sharing is not available on this device')); return; }
      await Sharing.shareAsync(outUri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: L('مشاركة الصورة', 'Share photo') });
    } catch { say(L('تعذرت المشاركة', 'Could not share')); }
  };

  const uploadFrame = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!mounted.current || r.canceled || !r.assets?.[0]?.uri) return;
      let uri = r.assets[0].uri;
      try {
        const m = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 640 } }], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG });
        if (m?.uri) uri = m.uri;
      } catch { /* keep the original image */ }
      if (!mounted.current) return;
      setCustom(uri);
    } catch { say(L('تعذر فتح المعرض', 'Could not open the gallery')); }
  };

  if (perm.loading) return <View style={{ flex: 1, backgroundColor: '#000' }}><FocusedStatusBar style="light" /></View>;
  if (!perm.granted) {
    return (
      <View testID="tryon-permission" style={[s.center, { paddingTop: insets.top }]}>
        <FocusedStatusBar style="dark" />
        <Pressable testID="tryon-close" onPress={() => nav.goBack()} accessibilityRole="button" accessibilityLabel={L('إغلاق', 'Close')} style={[s.disc, e1, { position: 'absolute', top: insets.top + 8 }, rtl ? { right: 16 } : { left: 16 }]}>
          <Icon name="x" size={24} color={colors.ink} />
        </Pressable>
        <View style={s.permIcon}><Icon name="face" size={40} color={colors.ink} /></View>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
          <T style={{ textAlign: 'center', fontFamily: font.bold, fontSize: 24, lineHeight: 34, color: colors.ink }}>{L('جرّبها على وجهك', 'Try it on your face')}</T>
          <BetaTag />
        </View>
        <T style={{ textAlign: 'center', fontSize: 15, color: colors.muted }}>{L('نحتاج الكاميرا لنضع النظارة على وجهك. الصورة تبقى على جوالك ولا نحفظها.', 'We need the camera to place the frame on your face. The image stays on your phone and is not stored.')}</T>
        <Button title={t('grant')} onPress={perm.request} style={{ alignSelf: 'stretch' }} />
        <Button variant="secondary" title={L('فتح الإعدادات', 'Open settings')} onPress={() => { Linking.openSettings().catch(() => {}); }} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }

  const addPicked = async () => {
    if (!picked || addBusy) return;
    const v = quickVariant(picked);
    if (!v) { nav.navigate('Product', { handle: picked.handle }); return; } // options to choose: the product page does it
    setAddBusy(true);
    try { await addToCart(v.id); setAdded(true); setTimeout(() => { if (mounted.current) setAdded(false); }, 2500); } catch { say(L('تعذّرت الإضافة، حاول مرة أخرى', 'Could not add, please try again')); } finally { if (mounted.current) setAddBusy(false); }
  };
  const tn = TINTS.find((x) => x.id === tint)!;
  const hint = camErr ? L('تعذر تشغيل الكاميرا', 'Camera unavailable') : auto ? (tracking ? t('tryOnAuto') : t('tryOnNoFace')) : t('tryOnHint');
  const plainImg = custom ?? pickedImg;
  const needsLens = !!picked && productKind(picked) === 'eyeglasses';
  const cta = needsLens ? L('اختر العدسات', 'Choose lenses') : L('أضف للسلة', 'Add to cart');
  const shown = picked ? displayPrice(picked, offerNow) : null;
  const x = PD_TEXT[lang === 'ar' ? 'ar' : 'en'];
  const statusText = camErr ? L('تعذر تشغيل الكاميرا', 'Camera unavailable')
    : exact && tracking && info ? (info.approx ? `${x.approx} · ${x.frame}\u00A0${info.frameMm}\u00A0${x.mm}` : `${x.frame}\u00A0${info.frameMm}\u00A0${x.mm}${info.verdict ? ` · ${x[info.verdict]}` : ''}`)
    : hint;
  const onScreen = lit ? colors.ink : colors.onBrand, onScreenSoft = lit ? colors.muted : colors.onBrandSoft;
  // Dark room: a smaller camera picture in the middle of a warm-white screen.
  const stage = lit ? { position: 'absolute' as const, left: 34, right: 34, top: insets.top + 118, bottom: Math.max(180, bottomH - 34) } : StyleSheet.absoluteFill;
  const overlayBody = (
    <>
      {exact ? (imgs.front ? (
        <>
          {exact.spec.temple && look?.ready && (imgs.temple || exact.armRgb) ? (
            <>
              <Animated.View style={[s.pin, lPin]}><Animated.View style={[s.arm, { transformOrigin: `0% ${attach * 100}%` }, lArm]}><NearArm source={look.arm} rgb={exact.armRgb} cut={armCut} shape={shape} attach={attach} /></Animated.View></Animated.View>
              <Animated.View style={[s.pin, rPin]}><Animated.View style={[s.arm, { transformOrigin: `0% ${attach * 100}%` }, rArm]}><NearArm source={look.arm} rgb={exact.armRgb} cut={armCut} shape={shape} attach={attach} /></Animated.View></Animated.View>
            </>
          ) : null}
          <Animated.View style={[StyleSheet.absoluteFill, turned]}>
            {/* the side wall of each end piece, between the front and the arm: without it skin shows through */}
            {walls && look?.l && armCut >= 0.13 ? <Animated.View style={[s.wall, box(walls.l), { backgroundColor: `rgb(${look.l.join(',')})` }, lWall]} /> : null}
            {walls && look?.r && armCut >= 0.13 ? <Animated.View style={[s.wall, box(walls.r), { backgroundColor: `rgb(${look.r.join(',')})` }, rWall]} /> : null}
            {/* soft contact shadow of the frame on the skin */}
            <Image source={imgs.front} tintColor="#000" blurRadius={5} style={[StyleSheet.absoluteFill, { opacity: 0.16, transform: [{ translateY: 3 }] }]} contentFit="fill" />
            <Image source={imgs.front} style={StyleSheet.absoluteFill} contentFit="fill" onError={imgs.broken} />
          </Animated.View>
        </>
      ) : null) : cutImg ? (
        <Animated.View style={[StyleSheet.absoluteFill, turned]}><Image source={cutImg.uri} style={StyleSheet.absoluteFill} contentFit="fill" /></Animated.View>
      ) : custom && !cutBusy ? (
        // fallback if the cut-out fails: multiply hides the white background on native
        <View style={[StyleSheet.absoluteFill, { mixBlendMode: 'multiply' }]}>
          <Image source={custom} style={StyleSheet.absoluteFill} contentFit="contain"
            onLoad={(e) => { const { width, height } = e.source; if (width && height) setAspect(width / height); }} />
        </View>
      ) : null}
      {/* generic tint only for the plain cut-out: a prepared asset already carries the product's real lens tint */}
      {cutImg && !exact && tn.opacity > 0 && <View pointerEvents="none" style={[s.lensTint, { backgroundColor: tn.color, opacity: tn.opacity }]} />}
    </>
  );

  return (
    <View testID={lit ? 'tryon-lit' : 'tryon'} style={{ flex: 1, backgroundColor: lit ? LAMP : '#000' }}>
      <FocusedStatusBar style={lit ? 'dark' : 'light'} />
      <View ref={liveRef} collapsable={false} onLayout={onLayout} style={[stage, { overflow: 'hidden', backgroundColor: '#000' }, lit && s.lamp]}>
        {auto && Auto
          ? <Auto.AutoCamera facing={facing} active={focused && appActive && !frozen && !waiting && !none} outline={!Mesh} onFace={onFace} onError={onCamError} shootRef={shootRef} toolsRef={toolsRef} />
          : waiting || none ? null : <CameraView ref={camRef} style={StyleSheet.absoluteFill} facing={facing} onMountError={() => { if (mounted.current) setCamErr(true); }} />}
        {plainImg && !noAsset && !frozen && (
          <GestureDetector gesture={gesture}>
            <Animated.View style={[s.frame, style]}>{overlayBody}</Animated.View>
          </GestureDetector>
        )}
      </View>
      {(!auto || !tracking) && !frozen && !none ? <View pointerEvents="none" style={[s.guide, stage]}><View style={s.oval} /></View> : null}

      {frozen && (
        <View ref={frozenRef} collapsable={false} style={[stage, { overflow: 'hidden', backgroundColor: '#000' }, lit && s.lamp]}>
          <Image source={frozen.uri} style={[StyleSheet.absoluteFill, frozen.mirror && { transform: [{ scaleX: -1 }] }]}
            contentFit="cover" onLoad={onFrozenLoad} onError={onFrozenError} />
          {frozen.composite && plainImg && !noAsset && <Animated.View pointerEvents="none" style={[s.frame, style]}>{overlayBody}</Animated.View>}
        </View>
      )}

      {cutBusy && !frozen && (
        <View pointerEvents="none" style={s.spinner}><ActivityIndicator color={colors.onBrand} size="large" /></View>
      )}
      {imgs.state === 'loading' && !frozen ? (
        <View testID="tryon-loading" pointerEvents="none" style={s.spinner} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.onBrand} size="large" />
          <Text style={{ color: colors.onBrand, fontFamily: font.medium, fontSize: 13, marginTop: 8, textAlign: 'center' }}>{L('جارٍ تحميل النظارة…', 'Loading the frame…')}</Text>
        </View>
      ) : null}
      {(busy && !!frozen) && (
        <View pointerEvents="none" style={s.spinner}><ActivityIndicator color={colors.onBrand} size="large" /></View>
      )}

      {/* Top bar (design 10-tryon): close on the reading-start side, status pill in the middle, reset / flip on the other. */}
      <View style={[s.top, { paddingTop: insets.top + 8, flexDirection: row }]}>
        <Pressable testID="tryon-close" style={[s.disc, e1]} onPress={() => (frozen ? retake() : nav.goBack())} accessibilityRole="button" accessibilityLabel={L('إغلاق', 'Close')}>
          <Icon name="x" size={24} color={colors.ink} />
        </Pressable>
        {!frozen ? (
          <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            {none ? null : <View testID="tryon-status" style={[s.hintPill, { flexDirection: row }]}>
              {exact && tracking ? <Icon name="check" size={14} color={colors.onBrand} /> : auto ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tracking ? colors.success : colors.gold }} /> : null}
              <Text numberOfLines={2} style={{ flexShrink: 1, color: colors.onBrand, fontFamily: font.bold, fontSize: 13, lineHeight: 18, textAlign: 'center' }}>{statusText}</Text>
            </View>}
            {exact ? (
              <Pressable testID="tryon-pd-open" onPress={() => setSheet('edit')} hitSlop={6} accessibilityRole="button" style={[s.pdPill, lit && { borderColor: colors.ink, backgroundColor: colors.card }]}>
                <Text style={{ color: onScreen, fontFamily: font.bold, fontSize: 12, lineHeight: 18 }}>{pd ? `${rtl ? '\u200F' : ''}PD ${pd} ${x.mm} · ${x.edit}` : x.add}</Text>
              </Pressable>
            ) : null}
            <View><BetaTag onDark={!lit} /></View>
          </View>
        ) : <View style={{ flex: 1 }} />}
        {!frozen ? (
          <View style={{ gap: 8 }}>
            <Pressable style={[s.disc, e1]} onPress={resetAdjust} accessibilityRole="button" accessibilityLabel={t('reset')}>
              <Icon name="refresh" size={24} color={colors.ink} />
            </Pressable>
            <Pressable style={[s.disc, e1]} onPress={() => { setFacing((f) => (f === 'front' ? 'back' : 'front')); setCamErr(false); setArm(null); lastSeenJs.current = 0; snap.set(true); }} accessibilityRole="button" accessibilityLabel={t('flip')}>
              <Ionicons name="camera-reverse-outline" size={22} color={colors.ink} />
            </Pressable>
            {facing === 'front' && !none ? (
              <Pressable testID="tryon-light" style={[s.disc, e1, lit && { backgroundColor: colors.gold }]} onPress={light.toggle} accessibilityRole="switch" accessibilityState={{ checked: lit }} accessibilityLabel={L('إضاءة الشاشة', 'Screen light')}>
                <Icon name="sun" size={24} color={colors.ink} />
              </Pressable>
            ) : null}
          </View>
        ) : <View style={{ width: 52 }} />}
      </View>

      {TRYON_TEST && debug && !frozen ? (
        <Pressable testID="tryon-debug" onLongPress={() => nav.navigate('TryOnTest')} style={[s.debug, { top: insets.top + 120 }]}>
          <Text style={s.debugTxt}>{debug}</Text>
        </Pressable>
      ) : null}
      {toast ? (
        <View pointerEvents="none" style={[s.toast, { top: insets.top + (lit ? 200 : 110) }]}>
          <Text style={{ color: colors.onBrand, fontFamily: font.medium, fontSize: 13, textAlign: 'center' }}>{toast}</Text>
        </View>
      ) : null}

      {imgs.state === 'error' && !frozen ? (
        <View testID="tryon-loaderror" style={s.noAsset}>
          <View style={s.noAssetCard}>
            <Text style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 26, color: colors.ink, textAlign: 'center' }}>{L('تعذّر تحميل النظارة', 'Could not load the frame')}</Text>
            <Text style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: 'center' }}>{L('تحقق من الاتصال ثم أعد المحاولة.', 'Check your connection, then try again.')}</Text>
            <Button small title={L('إعادة المحاولة', 'Try again')} onPress={imgs.retry} style={{ alignSelf: 'stretch' }} testID="tryon-retry" />
          </View>
        </View>
      ) : null}

      {/* Not in the approved list (or no list at all): say so and offer the branch, never a fake fit. */}
      {(noAsset || (none && !picked)) && !frozen ? (
        <View testID="tryon-noasset" style={s.noAsset}>
          <View style={s.noAssetCard}>
            <Icon name="store" size={28} color={colors.ink} />
            <Text style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 26, color: colors.ink, textAlign: 'center' }}>{none ? L('التجربة بالكاميرا غير متاحة حالياً', 'Camera try-on is not available right now') : L('التجربة الافتراضية غير متاحة لهذه النظارة بعد', 'Virtual try-on is not ready for this frame yet')}</Text>
            <Text style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: 'center' }}>{none ? L('تقدر تجرّب النظارات في أقرب فرع.', 'You can try frames on at your nearest branch.') : L('اختر نظارة من الشريط بالأسفل أو جرّبها في أقرب فرع.', 'Pick a frame from the strip below, or try this one at your nearest branch.')}</Text>
            {hasBranches() && picked ? <Button small title={L('احجزها وجرّبها في الفرع', 'Reserve and try in a branch')} onPress={() => nav.navigate('TryInBranch', { handle: picked.handle })} style={{ alignSelf: 'stretch' }} testID="tryon-branch" /> : null}
          </View>
        </View>
      ) : null}

      {/* Bottom sheet over the camera: product, colours of the tray, actions. */}
      <View onLayout={(e) => setBottomH(Math.round(e.nativeEvent.layout.height))} style={[s.bottom, { paddingBottom: insets.bottom + TRAY_PAD }]}>
        {lit ? null : <LinearGradient pointerEvents="none" colors={['rgba(17,17,17,0)', 'rgba(17,17,17,0.78)', 'rgba(17,17,17,0.94)']} locations={[0, 0.34, 1]} style={StyleSheet.absoluteFill} />}
        {picked && !custom ? (
          <Pressable testID="tryon-product" onPress={() => nav.navigate('Product', { handle: picked.handle })} accessibilityRole="button" accessibilityLabel={`${L('عرض المنتج', 'View product')}: ${picked.title}`} style={{ paddingHorizontal: 16, gap: 2 }}>
            {!!picked.vendor && <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 11, lineHeight: 14, letterSpacing: 0.9, color: onScreenSoft, textTransform: 'uppercase', textAlign: rtl ? 'right' : 'left' }}>{picked.vendor}</Text>}
            <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 26, color: onScreen, textAlign: rtl ? 'right' : 'left' }}>{picked.title}</Text>
            <View style={{ flexDirection: row, alignItems: 'baseline', gap: 8 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 22, color: onScreen }}>{money(shown!.price)}<Text style={{ fontFamily: font.regular, fontSize: 12 }}> {t('sar')}</Text></Text>
              {shown!.compareAt ? <Text style={{ fontFamily: font.regular, fontSize: 13, color: onScreenSoft, textDecorationLine: 'line-through' }}>{money(shown!.compareAt)}</Text> : null}
            </View>
          </Pressable>
        ) : null}
        {!frozen ? (
          <FlatList testID="tryon-tray" horizontal data={items} keyExtractor={(p) => p.id} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
            inverted={rtl} style={{ flexGrow: 0, marginTop: 12 }}
            ListEmptyComponent={trayReady ? null : <ActivityIndicator color={colors.onBrand} style={{ height: 68, width: 96 }} />}
            ListHeaderComponent={(
              <Pressable onPress={uploadFrame} accessibilityRole="button" accessibilityLabel={L('رفع صورة إطار', 'Upload a frame photo')}
                style={[s.thumb, { marginEnd: 10 }, custom ? s.thumbOn : null]}>
                <Icon name="img" size={24} color={colors.ink} />
              </Pressable>
            )}
            renderItem={({ item }) => (
              <Pressable testID="tryon-thumb" onPress={() => { setCustom(null); setPicked(item); setColour(null); }} accessibilityRole="button" accessibilityLabel={item.title} accessibilityState={{ selected: !custom && picked?.id === item.id }}
                style={[s.thumb, !custom && picked?.id === item.id && s.thumbOn]}>
                <View style={{ width: 76, height: 50, mixBlendMode: 'multiply' }}><Image source={sized(item.featuredImage?.url, 200)} style={{ width: 76, height: 50 }} contentFit="contain" /></View>
              </Pressable>
            )} />
        ) : null}
        <View style={{ flexDirection: row, alignItems: 'center', gap: 10, paddingHorizontal: 16, marginTop: 12 }}>
          {frozen ? (
            <>
              <Pressable testID="tryon-retake" style={[s.disc, e1]} onPress={retake} accessibilityRole="button" accessibilityLabel={L('إعادة التقاط', 'Retake')}><Icon name="refresh" size={24} color={colors.ink} /></Pressable>
              <Pressable testID="tryon-share" style={[s.disc, e1, !outUri && { opacity: 0.5 }]} disabled={!outUri} onPress={share} accessibilityRole="button" accessibilityLabel={L('مشاركة', 'Share')}><Icon name="share" size={24} color={colors.ink} /></Pressable>
            </>
          ) : (
            <>
              <Pressable testID="tryon-snap" style={[s.disc, e1, (busy || camErr) && { opacity: 0.5 }]} onPress={takePicture} disabled={busy || camErr} accessibilityRole="button" accessibilityLabel={t('snap')}><Icon name="cam" size={24} color={colors.ink} /></Pressable>
              {picked && !custom ? (
                <Pressable testID="tryon-wish" style={[s.disc, e1]} onPress={() => toggleWish(picked.handle)} accessibilityRole="button" accessibilityLabel={t('wishlist')} accessibilityState={{ selected: isWished(picked.handle) }}>
                  <Icon name="heart" size={24} color={isWished(picked.handle) ? colors.red : colors.ink} filled={isWished(picked.handle)} />
                </Pressable>
              ) : null}
            </>
          )}
          {picked && !custom ? (
            <Pressable testID="tryon-add" accessibilityRole="button" accessibilityLabel={cta} disabled={addBusy} onPress={needsLens ? () => nav.navigate('Product', { handle: picked.handle }) : addPicked} style={[s.cta, { flexDirection: row }]}>
              {addBusy ? <ActivityIndicator color={colors.onBrand} /> : <Text numberOfLines={1} style={{ color: colors.onBrand, fontFamily: font.bold, fontSize: 16, lineHeight: 24 }}>{added ? L('تمت الإضافة', 'Added') : cta}</Text>}
            </Pressable>
          ) : <View style={{ flex: 1 }} />}
        </View>
      </View>
      <PdSheet visible={(sheet === 'first' && !none) || sheet === 'edit'} first={sheet !== 'edit'} pd={pd} offered={offeredPd()}
        onDone={(v) => { setPd(v); void savePd(v); setSheet(null); }} onClose={() => { if (sheet === 'first') nav.goBack(); else setSheet(null); }} />
    </View>
  );
}

function AutoScreen() {
  const p = Auto!.useAutoPermission();
  return <Shell perm={p} auto />;
}
function ManualScreen() {
  const [perm, ask] = useCameraPermissions();
  const sim = Platform.OS === 'web' && !!(globalThis as unknown as { __BARAKAT_SIM__?: unknown }).__BARAKAT_SIM__;
  return <Shell perm={{ granted: !!perm?.granted, loading: !perm, request: () => { ask(); } }} auto={sim} />;
}

/** Web has no face tracking and no native camera gate worth showing: say so briefly and link back to the shop. */
function WebFallback() {
  const { lang, rtl } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const ar = lang === 'ar';
  return (
    <View testID="tryon-web" style={s.center}>
      <Ionicons name="phone-portrait-outline" size={40} color={colors.muted} />
      <T style={{ fontFamily: font.bold, fontSize: 16, textAlign: 'center' }}>{ar ? 'التجربة الافتراضية تشتغل في التطبيق على جوالك' : 'Try-on works in the app on your phone'}</T>
      <Button title={ar ? 'تصفّح المنتجات' : 'Browse products'} icon={rtl ? 'chevron-forward' : 'chevron-back'} onPress={() => nav.navigate('Tabs', { screen: 'Shop' })} />
    </View>
  );
}

export default function TryOnScreen() {
  const simulated = Platform.OS === 'web' && !!(globalThis as unknown as { __BARAKAT_SIM__?: unknown }).__BARAKAT_SIM__;
  if (Platform.OS === 'web' && !simulated) return <WebFallback />;
  return Auto ? <AutoScreen /> : <ManualScreen />;
}

const s = StyleSheet.create({
  debug: { position: 'absolute', left: 8, right: 8, padding: 6, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.6)' },
  debugTxt: { color: '#9EF59E', fontSize: 10, fontFamily: Platform.OS === 'android' ? 'monospace' : 'Menlo' },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 32 },
  guide: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  oval: { width: 240, height: 320, borderRadius: 160, borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)', borderStyle: 'dashed' },
  frame: { position: 'absolute', left: 0, top: 0 },
  pin: { position: 'absolute', width: 1, height: 1, transformOrigin: '0% 0%' },
  arm: { position: 'absolute', left: 0, transform: [{ rotateZ: '-45deg' }] },
  wall: { position: 'absolute' },
  lamp: { borderRadius: 28 },
  pdPill: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)', backgroundColor: 'rgba(17,17,17,0.45)' },
  lensTint: { position: 'absolute', left: '14%', right: '14%', top: '26%', height: '46%', borderRadius: 40 },
  top: { position: 'absolute', top: 0, left: 16, right: 16, alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  disc: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  hintPill: { backgroundColor: 'rgba(17,17,17,0.55)', borderRadius: radius.pill, paddingHorizontal: 14, minHeight: 36, paddingVertical: 6, alignItems: 'center', gap: 6, maxWidth: '100%', marginTop: 8 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 48 },
  spinner: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  toast: { position: 'absolute', left: 24, right: 24, alignSelf: 'center', backgroundColor: colors.ink, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 12 },
  cta: { flex: 1, height: 52, borderRadius: radius.md, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  thumb: { width: 96, height: 68, borderRadius: radius.md, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.card },
  thumbOn: { borderColor: colors.red },
  noAsset: { position: 'absolute', left: 24, right: 24, top: '26%', alignItems: 'center' },
  noAssetCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 10, alignItems: 'center', alignSelf: 'stretch' },
  permIcon: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' },
});
