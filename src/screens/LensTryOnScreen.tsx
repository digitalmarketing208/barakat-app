// Coloured contact lens try-on (eye colour), photo mode. The shopper takes or picks a selfie; the product's own lens
// pattern is drawn on the irises by src/lenstryon/engine.ts (the same engine as the website). Nothing is uploaded.
// Eyes: MediaPipe iris landmarks from the native barakat-face-mesh module when it is in the build; otherwise the
// shopper taps each eye once and the iris is found in the pixels.
// ON from 2.6.0 for Lensme coloured lenses, marked Beta (EXPO_PUBLIC_LENS_TRYON=0 switches it off; textures on Shopify Files).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, GestureResponderEvent, LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as jpeg from 'jpeg-js';
import UPNG from 'upng-js';
import { FaceMesh } from '../../modules/barakat-face-mesh/src';
import { lensManifestUrl, lensTextureUrl } from '../config';
import { colors, e1, font, radius } from '../theme';
import { Icon } from '../kit/Icon';
import { BetaTag } from '../ui';
import { useI18n } from '../i18n';
import { toBase64 } from '../tryon/cutout';
import type { Eye, Frame, Look, Pt, Texture } from '../lenstryon/engine';
import { LensManifest, eyesForPhoto, fromBase64, lensKey, orderKeys, pointsToLandmarks, renderPatches } from '../lenstryon/photo';
import type { RootParams } from '../types';

const S = {
  ar: { title: 'جرّب لون العدسة', take: 'التقط صورة سيلفي', pick: 'اختر صورة', intro: 'التقط صورة واضحة لوجهك في إضاءة جيدة وعيناك مفتوحتان', working: 'جاري التحضير…', tap: 'اضغط على كل عين مرة واحدة', noeyes: 'لم نجد العينين. جرّب صورة أوضح أو اضغط على كل عين', natural: 'طبيعي', bold: 'واضح', before: 'قبل', view: 'عرض هذا اللون', retake: 'صورة أخرى',
    note: 'المعاينة تقريبية: اللون الحقيقي يختلف حسب لون عينك والإضاءة. العدسات الملونة منتج طبي، افحص نظرك أولاً. الصورة لا تغادر جهازك.', fail: 'تعذر تحميل ألوان العدسات' },
  en: { title: 'Try this lens colour', take: 'Take a selfie', pick: 'Choose a photo', intro: 'Take a clear photo of your face in good light with your eyes open', working: 'Preparing…', tap: 'Tap each eye once', noeyes: 'We could not find your eyes. Try a clearer photo or tap each eye', natural: 'Natural', bold: 'Bold', before: 'Before', view: 'View this colour', retake: 'Another photo',
    note: 'Preview only: the real colour depends on your own eye colour and the light. Coloured lenses are medical devices, so have an eye test first. Your photo never leaves your device.', fail: 'Could not load the lens colours' },
};
type Photo = { uri: string; frame: Frame };
type Shown = { x: number; y: number; w: number; h: number; uri: string };
const texCache = new Map<string, Texture>();

async function loadTexture(key: string): Promise<Texture> {
  const hit = texCache.get(key); if (hit) return hit;
  const res = await fetch(lensTextureUrl(key)); if (!res.ok) throw new Error('texture ' + res.status);
  const img = UPNG.decode(await res.arrayBuffer());
  if (img.width !== img.height) throw new Error('texture must be square');
  const t: Texture = { data: new Uint8Array(UPNG.toRGBA8(img)[0]), size: img.width };
  texCache.set(key, t); return t;
}

export default function LensTryOnScreen() {
  const { lang, rtl } = useI18n(); const L = S[lang === 'ar' ? 'ar' : 'en'];
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const route = useRoute<RouteProp<RootParams, 'LensTryOn'>>();
  const startKey = lensKey(route.params.handle);
  const [man, setMan] = useState<LensManifest | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [eyes, setEyes] = useState<Eye[]>([]);
  const [tapMode, setTapMode] = useState(false);
  const [key, setKey] = useState(startKey);
  const [look, setLook] = useState<Look>('natural');
  const [before, setBefore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<Shown[]>([]);
  const [boxW, setBoxW] = useState(0);
  const job = useRef(0);

  useEffect(() => {
    let alive = true;
    fetch(lensManifestUrl()).then((r) => r.json()).then((m: LensManifest) => { if (alive) setMan(m); }).catch(() => { if (alive) setErr(L.fail); });
    return () => { alive = false; };
  }, [L.fail]);
  const keys = useMemo(() => (man ? orderKeys(man, startKey) : []), [man, startKey]);

  const loadPhoto = useCallback(async (uri: string, width?: number) => {
    setBusy(true); setEyes([]); setShown([]); setTapMode(false);
    try {
      const m = await ImageManipulator.manipulateAsync(uri, width && width <= 960 ? [] : [{ resize: { width: 960 } }], { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      if (!m.base64) throw new Error('no image data');
      const d = jpeg.decode(fromBase64(m.base64), { useTArray: true, formatAsRGBA: true });
      const frame: Frame = { data: d.data as Uint8Array, width: d.width, height: d.height };
      let lm: Pt[] | null = null;
      if (FaceMesh) {
        try {
          const ok = await FaceMesh.load();
          const r = ok.ok ? await FaceMesh.detect(m.uri) : null;
          lm = r?.found ? pointsToLandmarks(r.points) : null;
          if (lm && r && r.w && r.w !== d.width) { const k = d.width / r.w; lm = lm.map((p) => ({ x: p.x * k, y: p.y * k })); }
        } catch { lm = null; }
      }
      const found = eyesForPhoto(frame, lm);
      setPhoto({ uri: m.uri, frame }); setEyes(found); setTapMode(found.length === 0);
    } catch { setErr(L.noeyes); } finally { setBusy(false); }
  }, [L.noeyes]);

  const take = useCallback(async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync(); if (!perm.granted) return;
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9, cameraType: ImagePicker.CameraType.front });
    if (!r.canceled && r.assets[0]) loadPhoto(r.assets[0].uri, r.assets[0].width);
  }, [loadPhoto]);
  const pick = useCallback(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!r.canceled && r.assets[0]) loadPhoto(r.assets[0].uri, r.assets[0].width);
  }, [loadPhoto]);

  // draw: only the two eye patches are rendered and encoded, so switching colour is quick
  useEffect(() => {
    if (!photo || !eyes.length || !man?.lenses[key]) return;
    const id = ++job.current;
    loadTexture(key).then((tex) => {
      if (id !== job.current) return;
      const ps = renderPatches(photo.frame, eyes, tex, look, man.lenses[key].s ?? 1.04);
      setShown(ps.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, uri: 'data:image/png;base64,' + toBase64(new Uint8Array(UPNG.encode([p.rgba.buffer], p.w, p.h, 0))) })));
    }).catch(() => { if (id === job.current) setErr(L.fail); });
  }, [photo, eyes, key, look, man, L.fail]);

  const scale = photo && boxW ? boxW / photo.frame.width : 0;
  const onTap = (e: GestureResponderEvent) => {
    if (!photo || !tapMode || !scale) return;
    const t = { x: e.nativeEvent.locationX / scale, y: e.nativeEvent.locationY / scale };
    const found = eyesForPhoto(photo.frame, null, [t]);
    if (found.length) setEyes((prev) => (prev.length >= 2 ? [found[0]] : [...prev, found[0]]));
  };
  const cur = man?.lenses[key];
  const pill = (label: string, on: boolean, onPress: () => void, extra?: object) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[st.pill, on && st.pillOn]} {...extra}>
      <Text style={[st.pillT, on && st.pillTOn]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={[st.root, { paddingTop: insets.top }]}>
      <View style={[st.top, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Pressable onPress={() => nav.goBack()} accessibilityRole="button" accessibilityLabel={lang === 'ar' ? 'إغلاق' : 'Close'} style={[st.disc, e1]} testID="lens-tryon-close"><Icon name="x" size={24} color={colors.ink} /></Pressable>
        <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          <View style={st.status}><Text style={st.statusT}>{lang === 'ar' ? 'معاينة توضيحية' : 'Illustrative preview'}</Text></View>
          <BetaTag onDark />
        </View>
        <View style={{ width: 44 }} />
      </View>
      <Text style={[st.title, { textAlign: 'center', paddingBottom: 8 }]}>{cur ? `${cur.b} ${lang === 'ar' ? cur.a : cur.n}` : L.title}</Text>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}>
        <View style={st.stage} onLayout={(e: LayoutChangeEvent) => setBoxW(e.nativeEvent.layout.width)}>
          {photo ? (
            <Pressable onPress={onTap} disabled={!tapMode} style={{ width: boxW, height: boxW * (photo.frame.height / photo.frame.width) }} testID="lens-tryon-photo">
              <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="fill" />
              {!before && eyes.length > 0 && shown.map((p, i) => (
                <Image key={i} source={{ uri: p.uri }} pointerEvents="none" contentFit="fill" style={{ position: 'absolute', left: p.x * scale, top: p.y * scale, width: p.w * scale, height: p.h * scale }} />
              ))}
              {tapMode ? <View style={st.chip} pointerEvents="none"><Text style={st.chipT}>{eyes.length ? L.tap : L.noeyes}</Text></View> : null}
            </Pressable>
          ) : (
            <View style={st.empty}>
              <View style={st.emptyIc}><Icon name="eye" size={40} color={colors.onBrand} /></View>
              <Text style={st.intro}>{err ?? L.intro}</Text>
            </View>
          )}
          {busy ? <View style={st.busy}><ActivityIndicator color="#fff" /><Text style={st.chipT}>{L.working}</Text></View> : null}
        </View>
        {photo && man ? (
          <FlatList horizontal inverted={rtl} data={keys} keyExtractor={(k) => k} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10 }}
            renderItem={({ item }) => {
              const m = man.lenses[item];
              return (
                <Pressable onPress={() => setKey(item)} style={st.sw} accessibilityRole="button" accessibilityLabel={`${m.b} ${m.n}`} accessibilityState={{ selected: item === key }}>
                  <Image source={{ uri: lensTextureUrl(item) }} style={[st.dot, { backgroundColor: `rgb(${m.c.join(',')})` }, item === key && st.dotOn]} />
                  <Text numberOfLines={1} style={st.swT}>{lang === 'ar' ? m.a : m.n}</Text>
                </Pressable>
              );
            }} />
        ) : null}
        <View style={st.bar}>
          {photo ? (
            <>
              {pill(L.natural, look === 'natural', () => setLook('natural'))}
              {pill(L.bold, look === 'bold', () => setLook('bold'))}
              {pill(L.before, before, () => {}, { onPressIn: () => setBefore(true), onPressOut: () => setBefore(false) })}
              {pill(L.retake, false, () => { setPhoto(null); setEyes([]); setShown([]); setErr(null); })}
              {cur && cur.h && cur.h !== route.params.handle ? (
                <Pressable onPress={() => nav.push('Product', { handle: cur.h })} style={[st.pill, st.go]} accessibilityRole="button"><Text style={[st.pillT, { color: '#fff' }]}>{L.view}</Text></Pressable>
              ) : null}
            </>
          ) : (
            <>
              <Pressable onPress={take} style={[st.pill, st.go]} accessibilityRole="button" testID="lens-tryon-take"><Text style={[st.pillT, { color: '#fff' }]}>{L.take}</Text></Pressable>
              {pill(L.pick, false, pick, { testID: 'lens-tryon-pick' })}
            </>
          )}
        </View>
        <Text style={st.note}>{L.note}</Text>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111' },
  top: { alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  disc: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  status: { backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: radius.pill, paddingHorizontal: 14, height: 32, justifyContent: 'center' },
  statusT: { color: '#fff', fontFamily: font.bold, fontSize: 12, lineHeight: 16 },
  emptyIc: { width: 88, height: 88, borderRadius: 44, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontFamily: font.bold, fontSize: 17 },
  stage: { width: '100%', minHeight: 320, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', padding: 32, gap: 14 },
  intro: { color: '#fff', fontFamily: font.regular, fontSize: 15, textAlign: 'center', lineHeight: 24 },
  chip: { position: 'absolute', top: 10, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  chipT: { color: '#fff', fontFamily: font.regular, fontSize: 13 },
  busy: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sw: { width: 64, alignItems: 'center', marginHorizontal: 3 },
  dot: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' },
  dotOn: { borderColor: colors.red, borderWidth: 3 },
  swT: { color: '#fff', fontFamily: font.regular, fontSize: 11, marginTop: 4, maxWidth: 62 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6 },
  pill: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  pillOn: { backgroundColor: '#fff', borderColor: '#fff' },
  pillT: { color: '#fff', fontFamily: font.bold, fontSize: 13 },
  pillTOn: { color: colors.black },
  go: { backgroundColor: colors.red, borderColor: colors.red, borderRadius: radius.md, paddingHorizontal: 22, minHeight: 52 },
  note: { color: 'rgba(255,255,255,0.75)', fontFamily: font.regular, fontSize: 11.5, lineHeight: 19, textAlign: 'center', paddingHorizontal: 18, paddingTop: 8 },
});
