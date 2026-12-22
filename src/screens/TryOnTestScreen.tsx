// Hidden try-on test mode (test build only: long-press "Try-on test build" in More, or the try-on debug overlay).
// Runs the real try-on maths on bundled still photos (or a gallery photo): MediaPipe iris landmarks -> face mm ->
// frame from the manifest / metafields -> drawn on the photo, and prints every measured value so it can be shared.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FaceMesh } from '../../modules/barakat-face-mesh/src';
import { TRYON_ASSETS_URL } from '../config';
import { fetchExtras } from '../product/api';
import { TryOnAsset, tryOnAsset } from '../tryon/assets';
import { FaceMetric, IRIS_MM, fitVerdict, measureFromEyes, solveLayers } from '../tryon/fit3d';
import { ResolvedFrame, resolveFrame } from '../tryon/frameMeta';
import { MeshResult, measureStill, toLandmarks } from '../tryon/iris';

/** The five products in the owner's phone checklist (docs: TRYON-PHONE-TEST.md). */
export const TEST_PRODUCTS = [
  'badaro-bd1427-50-eyeglasses',
  'blue-beat-bb1427-92-sunglasses',
  'monaco-lite-ml1427-99-sunglasses',
  'monaco-lite-ml1427-96-eyeglasses',
  'r-b-rb1427-98-eyeglasses',
];

type Prod = { handle: string; asset: TryOnAsset | null; frame: ResolvedFrame };
type Photo = { name: string; uri: string; res?: MeshResult | null; face?: FaceMetric | null; err?: string };
const W = 330;

function photoReport(p: Photo, prods: Prod[]): string {
  if (p.err) return `${p.name}: error ${p.err}`;
  if (!p.res?.found) return `${p.name}: no face found`;
  const f = p.face;
  if (!f) return `${p.name}: face found, iris unusable`;
  const lm = toLandmarks(p.res)!;
  const pd63 = measureFromEyes({ leftEye: lm[468], rightEye: lm[473], yawDeg: f.yawDeg }, { w: p.res.w, h: p.res.h });
  const lines = [`${p.name} (${p.res.w}x${p.res.h}${p.res.focalPx ? `, focal ${p.res.focalPx.toFixed(0)} px` : ''})`,
    `  iris ${(f.pxPerMm * IRIS_MM).toFixed(1)} px = ${IRIS_MM} mm -> ${f.pxPerMm.toFixed(2)} px/mm · PD ${f.pdMm.toFixed(1)} mm · face width ${(f.earHalfMm * 2).toFixed(0)} mm · ~${(f.distMm / 10).toFixed(0)} cm · yaw ${f.yawDeg.toFixed(0)}° pitch ${f.pitchDeg.toFixed(0)}°`];
  for (const pr of prods) {
    if (!pr.frame.spec) { lines.push(`  ${pr.handle}: no mm (missing ${pr.frame.meta.missing.join(',') || 'asset'})`); continue; }
    const L = solveLayers(f, pr.frame.spec);
    const L63 = pd63 ? solveLayers(pd63, pr.frame.spec) : null;
    const diff = L63 ? ((L63.affine.width / L.affine.width - 1) * 100).toFixed(1) : '?';
    lines.push(`  ${pr.handle}: front ${pr.frame.spec.widthMm.toFixed(1)} mm -> ${L.affine.width.toFixed(0)} px · ${fitVerdict(L.info.frameWidthMm, L.info.faceWidthMm)} · PD63 would draw ${diff}%`);
  }
  return lines.join('\n');
}

export default function TryOnTestScreen() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation();
  const [load, setLoad] = useState<string>('loading model…');
  const [prods, setProds] = useState<Prod[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(true);

  const run = useCallback(async (p: Photo): Promise<Photo> => {
    try {
      const res = await FaceMesh!.detect(p.uri);
      return { ...p, res, face: measureStill(res) };
    } catch (e) { return { ...p, err: String((e as Error)?.message ?? e) }; }
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const ps = await Promise.all(TEST_PRODUCTS.map(async (handle) => {
        const [asset, x] = await Promise.all([tryOnAsset(handle).catch(() => null), fetchExtras(handle).catch(() => null)]);
        return { handle, asset, frame: resolveFrame({ asset, metafields: x?.metafields ?? null }) };
      }));
      if (live) setProds(ps);
      if (!FaceMesh) { if (live) { setLoad('MediaPipe module NOT in this build: scale would be PD 63 (ML Kit)'); setBusy(false); } return; }
      const l = await FaceMesh.load().catch((e) => ({ ok: false, error: String(e) }));
      if (!live) return;
      setLoad(l.ok ? 'MediaPipe Face Landmarker loaded: IRIS scale' : `Model failed (${l.error}): PD 63 fallback`);
      if (!l.ok) { setBusy(false); return; }
      const list = await FaceMesh.testPhotos();
      const out: Photo[] = [];
      for (const p of list) { out.push(await run(p)); if (live) setPhotos([...out]); }
      if (live) setBusy(false);
    })().catch((e) => { if (live) { setLoad(`error ${String(e)}`); setBusy(false); } });
    return () => { live = false; };
  }, [run]);

  const addPhoto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (r.canceled || !r.assets?.[0]?.uri || !FaceMesh) return;
    setBusy(true);
    const p = await run({ name: `gallery-${photos.length + 1}`, uri: r.assets[0].uri });
    setPhotos((x) => [...x, p]); setBusy(false);
  };

  const report = useMemo(() => [
    `Barakat try-on test · app ${Constants.expoConfig?.version ?? ''} · ${Platform.OS} ${String(Platform.Version)}`,
    load, `Assets: ${TRYON_ASSETS_URL ? 'Shopify manifest' : 'NOT SET'}`,
    ...prods.map((p) => `${p.handle}: ${p.frame.source} · front ${p.frame.spec?.widthMm.toFixed(1) ?? '-'} mm · metafields L${p.frame.meta.lensMm ?? '?'}-B${p.frame.meta.bridgeMm ?? '?'}-T${p.frame.meta.templeMm ?? '?'}${p.frame.driftMm != null ? ` · asset drift ${p.frame.driftMm.toFixed(1)} mm` : ''}`),
    '', ...photos.map((p) => photoReport(p, prods)),
  ].join('\n'), [load, prods, photos]);

  const prod = prods[sel];
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: insets.top }}>
      <View style={st.bar}>
        <Pressable onPress={() => nav.goBack()} hitSlop={12}><Ionicons name="close" size={24} /></Pressable>
        <Text style={st.title}>Try-on test mode (stills)</Text>
        <Pressable onPress={() => Share.share({ message: report })} hitSlop={12} testID="tryon-test-share"><Ionicons name="share-outline" size={22} /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 40 }}>
        <Text style={st.mono}>{load}</Text>
        <View style={st.chips}>
          {prods.map((p, i) => (
            <Pressable key={p.handle} onPress={() => setSel(i)} style={[st.chip, i === sel && st.chipOn]}>
              <Text style={[st.chipTxt, i === sel && { color: '#fff' }]}>{p.handle.replace(/-(eyeglasses|sunglasses)$/, '')}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={addPhoto} style={st.add}><Ionicons name="images-outline" size={18} color="#5B080B" /><Text style={{ color: '#5B080B', fontWeight: '700' }}>Add a photo from the gallery</Text></Pressable>
        {busy ? <ActivityIndicator style={{ margin: 12 }} /> : null}
        {photos.map((p) => {
          const k = p.res ? W / p.res.w : 1, H = p.res ? p.res.h * k : W;
          const L = p.face && prod?.frame.spec ? solveLayers(p.face, prod.frame.spec) : null;
          const img = prod?.asset?.front;
          return (
            <View key={p.name + p.uri} style={{ marginTop: 14 }}>
              <View style={{ width: W, height: H, alignSelf: 'center', overflow: 'hidden', borderRadius: 8, backgroundColor: '#eee' }}>
                <Image source={p.uri} style={StyleSheet.absoluteFill} contentFit="fill" />
                {L && img ? (
                  <Image source={img} contentFit="fill" style={{ position: 'absolute', left: (L.affine.cx - L.affine.width / 2) * k, top: (L.affine.cy - L.affine.height / 2) * k,
                    width: L.affine.width * k, height: L.affine.height * k, transform: [{ rotate: `${L.affine.rotDeg}deg` }, { scaleX: L.affine.scaleX }] }} />
                ) : null}
              </View>
              <Text style={st.mono}>{photoReport(p, prods)}</Text>
            </View>
          );
        })}
        <Text style={[st.mono, { marginTop: 16, color: '#666' }]}>Tap the share icon to send all values (WhatsApp / email).</Text>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ccc' },
  title: { fontWeight: '700', fontSize: 16 },
  mono: { fontFamily: Platform.OS === 'android' ? 'monospace' : 'Menlo', fontSize: 11, color: '#111', marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: '#5B080B' },
  chipOn: { backgroundColor: '#5B080B' },
  chipTxt: { fontSize: 11, color: '#5B080B' },
  add: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 12, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#5B080B', alignSelf: 'flex-start' },
});
