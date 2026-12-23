// Search by photo (2.5.0, designs app 55–58b), behind the flag photoSearch (OFF). Camera permission note, camera,
// analysing, results / no clear match, privacy note. The engine (photosearch/engine.ts) is off, so after "analysing"
// the screen says plainly that search by photo is not ready and offers the assistant on WhatsApp and text search.
// No result is ever invented. The photo is never uploaded or saved by this screen.
import React, { useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius } from '../theme';
import { useDir } from '../discovery/dir';
import { Button, ProductCard, T } from '../ui';
import { Sheet } from '../product/motion';
import type { RootParams } from '../types';
import { Product } from '../shopify';
import { fetchCards } from '../product/api';
import { waUrl } from '../links';
import { WA_TEXT } from '../assistant/logic';
import { PhotoResult, matchPhoto } from '../photosearch/engine';

type Step = 'permission' | 'camera' | 'analysing' | 'result';

export default function PhotoSearchScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { row, lang, back } = useDir();
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const insets = useSafeAreaInsets();
  const [perm, requestPerm] = useCameraPermissions();
  const [step0, setStep] = useState<Step>('permission');
  const step: Step = step0 === 'permission' && perm?.granted ? 'camera' : step0;
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [uri, setUri] = useState<string | null>(null);
  const [res, setRes] = useState<PhotoResult | null>(null);
  const [cards, setCards] = useState<Product[]>([]);
  const [privacy, setPrivacy] = useState(false);
  const cam = useRef<CameraView>(null);

  const analyse = async (u: string) => {
    setUri(u); setStep('analysing');
    const r = await matchPhoto(u).catch(() => ({ status: 'unavailable' } as PhotoResult));
    if (r.status !== 'unavailable' && r.matches.length) setCards(await fetchCards(r.matches.map((m) => m.handle), ar ? 'AR' : 'EN').catch(() => []));
    setRes(r); setStep('result');
  };
  const shoot = async () => { try { const p = await cam.current?.takePictureAsync({ quality: 0.6, skipProcessing: true }); if (p?.uri) void analyse(p.uri); } catch { /* stay on camera */ } };
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 }).catch(() => null);
    if (r && !r.canceled && r.assets[0]?.uri) void analyse(r.assets[0].uri);
  };
  const toAssistant = () => { Linking.openURL(waUrl(WA_TEXT.photo[ar ? 'ar' : 'en'])).catch(() => {}); };
  const toText = () => nav.navigate('Tabs', { screen: 'Shop' });

  const header = (title: string, dark = false) => (
    <View style={[st.head, { paddingTop: insets.top + 8, flexDirection: row }, dark && { backgroundColor: 'transparent', position: 'absolute', left: 0, right: 0, zIndex: 2 }]}>
      <Pressable onPress={() => nav.goBack()} accessibilityRole="button" accessibilityLabel={L('رجوع', 'Back')} style={st.hb}>
        <Ionicons name={back === 'chevron-forward' ? 'arrow-forward' : 'arrow-back'} size={24} color={dark ? colors.onBrand : colors.text} />
      </Pressable>
      <T style={{ flex: 1, fontFamily: font.black, fontSize: 18, color: dark ? colors.onBrand : colors.text }}>{title}</T>
      <Pressable onPress={() => setPrivacy(true)} accessibilityRole="button" accessibilityLabel={L('كيف نستخدم صورتك', 'How we use your photo')} style={st.hb}>
        <Ionicons name="shield-checkmark-outline" size={22} color={dark ? colors.onBrand : colors.text} />
      </Pressable>
    </View>
  );
  const bullet = (icon: keyof typeof Ionicons.glyphMap, a: string, e: string) => (
    <View style={{ flexDirection: row, gap: 12, alignItems: 'center' }}><Ionicons name={icon} size={22} color={colors.red} /><T style={{ flex: 1, fontSize: 15 }}>{L(a, e)}</T></View>
  );

  let body: React.ReactNode = null;
  if (step === 'permission') {
    body = (
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18, paddingBottom: insets.bottom + 24 }}>
        <View style={st.bigIc}><Ionicons name="camera-outline" size={44} color={colors.red} /></View>
        <T style={{ fontFamily: font.black, fontSize: 22, textAlign: 'center' }}>{L('اسمح بالكاميرا للبحث بالصورة', 'Allow the camera to search by photo')}</T>
        {bullet('hand-left-outline', 'نستخدمها فقط عندما تضغط زر التصوير', 'Used only when you tap the shutter')}
        {bullet('trash-outline', 'لا نحفظ صورتك: تُحذف بعد ظهور النتائج', 'We do not keep your photo: it is deleted after the results')}
        {bullet('glasses-outline', 'نقرأ النظارة فقط، ولا نتعرّف على الوجوه', 'We read the frame only, never faces')}
        {bullet('settings-outline', 'تستطيع إيقاف الإذن في أي وقت من الإعدادات', 'You can turn the permission off any time in Settings')}
        <Button testID="vsearch-allow" title={L('متابعة', 'Continue')} onPress={async () => { const p = await requestPerm(); if (p.granted) setStep('camera'); }} />
        <Button title={L('اختر صورة من الجوال بدلاً منها', 'Choose a photo from the phone instead')} variant="ghost" onPress={pick} />
        <T style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>{L('بعد «متابعة» يظهر طلب الإذن من النظام', 'After "Continue" the system asks for permission')}</T>
      </ScrollView>
    );
  } else if (step === 'camera') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.dark }}>
        <CameraView ref={cam} style={StyleSheet.absoluteFill} facing={facing} />
        {header(L('ابحث بالصورة', 'Search by photo'), true)}
        <View style={st.frameBox} pointerEvents="none"><View style={st.frame} /><Text style={st.camHint}>{L('ضع النظارة داخل الإطار', 'Place the frame inside the box')}</Text>
          <Text style={st.camSub}>{L('تنفع صورة نظارة، أو شخص يلبسها، أو صورة من شاشة', 'A photo of a frame, someone wearing it, or a screenshot works')}</Text></View>
        <View style={[st.camBar, { paddingBottom: insets.bottom + 20, flexDirection: row }]}>
          <Pressable onPress={pick} accessibilityRole="button" style={st.camSide}><Ionicons name="images-outline" size={26} color={colors.onBrand} /><Text style={st.camSideTxt}>{L('من الصور', 'Photos')}</Text></Pressable>
          <Pressable testID="vsearch-shutter" onPress={shoot} accessibilityRole="button" accessibilityLabel={L('التقط صورة', 'Take photo')} style={st.shutter}><View style={st.shutterIn} /></Pressable>
          <Pressable onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} accessibilityRole="button" style={st.camSide}><Ionicons name="camera-reverse-outline" size={26} color={colors.onBrand} /><Text style={st.camSideTxt}>{L('قلب الكاميرا', 'Flip')}</Text></Pressable>
        </View>
        <View style={[st.lockPill, { top: insets.top + 64 }]}><Ionicons name="lock-closed" size={12} color={colors.onBrand} /><Text style={{ color: colors.onBrand, fontFamily: font.medium, fontSize: 12 }}> {L('الصورة لا تُحفظ', 'The photo is not saved')}</Text></View>
        <Sheet visible={privacy} onClose={() => setPrivacy(false)} title={L('كيف نستخدم صورتك', 'How we use your photo')}><Privacy ar={ar} onClose={() => setPrivacy(false)} onPolicy={() => { setPrivacy(false); nav.navigate('Legal', { doc: 'privacy' }); }} /></Sheet>
      </View>
    );
  } else if (step === 'analysing') {
    body = (
      <View style={{ flex: 1, padding: 24, gap: 16, alignItems: 'center', justifyContent: 'center' }}>
        {!!uri && <Image source={{ uri }} style={st.preview} contentFit="cover" />}
        <T style={{ fontFamily: font.black, fontSize: 20 }}>{L('نبحث عن نظارتك', 'Looking for your frame')}</T>
        <T style={{ color: colors.muted }}>{L('نقرأ النظارة فقط وليس الوجه', 'We read the frame only, not the face')}</T>
        <T style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>{L('لا نحفظ صورتك. تُستخدم للبحث فقط ثم تُحذف، ولا نستخدمها للتعرف على الوجوه', 'We do not keep your photo. It is used for the search only, then deleted, and never used to recognise faces')}</T>
      </View>
    );
  } else if (res?.status === 'ok' && cards.length) {
    body = (
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 24 }}>
        <T style={{ fontFamily: font.black, fontSize: 18 }}>{L(`نتائج البحث بالصورة · ${cards.length} نظارة مشابهة`, `Photo search results · ${cards.length} similar frames`)}</T>
        <T style={{ color: colors.muted, fontSize: 12 }}>{L('حُذفت الصورة من عندنا بعد البحث', 'The photo was deleted after the search')}</T>
        <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 12 }}>{cards.map((p) => <ProductCard key={p.id} p={p} width={160} onPress={() => nav.navigate('Product', { handle: p.handle })} />)}</View>
        <Help L={L} row={row} onAssistant={toAssistant} onBranches={() => nav.navigate('Tabs', { screen: 'Branches' })} />
      </ScrollView>
    );
  } else {
    const notReady = !res || res.status === 'unavailable';
    body = (
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 24 }}>
        <View testID={notReady ? 'vsearch-notready' : 'vsearch-nomatch'} style={st.card}>
          <View style={[st.lowPill, { alignSelf: row === 'row' ? 'flex-start' : 'flex-end' }]}><Text style={{ fontFamily: font.bold, fontSize: 12, color: colors.warn }}>{notReady ? L('قيد التجهيز', 'Coming soon') : L('تطابق ضعيف', 'Weak match')}</Text></View>
          <T style={{ fontFamily: font.black, fontSize: 18 }}>{notReady ? L('البحث بالصورة غير جاهز بعد في التطبيق', 'Search by photo is not ready in the app yet') : L('لم نجد نظارة واضحة في الصورة', 'We could not find a clear frame in the photo')}</T>
          <T style={{ color: colors.muted }}>{notReady ? L('لن نعرض نتائج لا نثق بها. أرسل الصورة لمساعد البركات على واتساب ويقترح لك الأقرب، أو ابحث بالكتابة', 'We will not show results we do not trust. Send the photo to the Barakat assistant on WhatsApp for suggestions, or search by text')
            : L('لن نعرض نتائج لا نثق بها. جرّب صورة أوضح: النظارة كاملة ومن الأمام، إضاءة جيدة، نظارة واحدة في الصورة', 'We will not show results we do not trust. Try a clearer photo: the whole frame from the front, good light, one frame in the photo')}</T>
          {!notReady && <Button title={L('جرّب صورة أخرى', 'Try another photo')} icon="camera-outline" onPress={() => setStep('camera')} />}
          <Button testID="vsearch-assistant" title={L('أرسل الصورة لمساعد البركات', 'Send the photo to the Barakat assistant')} icon="logo-whatsapp" variant="dark" onPress={toAssistant} />
          <Button title={L('ابحث بالكتابة', 'Search by text')} icon="search-outline" variant="ghost" onPress={toText} />
        </View>
        <T style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>{L('لا نحفظ صورتك. تُستخدم للبحث فقط ثم تُحذف، ولا نستخدمها للتعرف على الوجوه', 'We do not keep your photo. It is used for the search only, then deleted, and never used to recognise faces')}</T>
      </ScrollView>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {header(L('ابحث بالصورة', 'Search by photo'))}
      {body}
      <Sheet visible={privacy} onClose={() => setPrivacy(false)} title={L('كيف نستخدم صورتك', 'How we use your photo')}><Privacy ar={ar} onClose={() => setPrivacy(false)} onPolicy={() => { setPrivacy(false); nav.navigate('Legal', { doc: 'privacy' }); }} /></Sheet>
    </View>
  );
}

function Help({ L, row, onAssistant, onBranches }: { L: (a: string, e: string) => string; row: 'row' | 'row-reverse'; onAssistant: () => void; onBranches: () => void }) {
  return (
    <View style={st.card}>
      <T style={{ fontFamily: font.bold }}>{L('ليست هي ما تبحث عنه؟', 'Not what you are looking for?')}</T>
      <T style={{ color: colors.muted }}>{L('أرسل الصورة لمساعد البركات أو اعرضها على أقرب فرع', 'Send the photo to the Barakat assistant or show it at the nearest branch')}</T>
      <View style={{ flexDirection: row, gap: 10 }}>
        <View style={{ flex: 1 }}><Button title={L('أرسلها للمساعد', 'Send to assistant')} variant="dark" onPress={onAssistant} /></View>
        <View style={{ flex: 1 }}><Button title={L('أقرب فرع', 'Nearest branch')} variant="ghost" onPress={onBranches} /></View>
      </View>
    </View>
  );
}

function Privacy({ ar, onClose, onPolicy }: { ar: boolean; onClose: () => void; onPolicy: () => void }) {
  const { row } = useDir();
  const L = (a: string, e: string) => (ar ? a : e);
  const item = (icon: keyof typeof Ionicons.glyphMap, t: string, s: string) => (
    <View style={{ flexDirection: row, gap: 12 }}><Ionicons name={icon} size={22} color={colors.red} /><View style={{ flex: 1 }}><T style={{ fontFamily: font.bold }}>{t}</T><T style={{ color: colors.muted, fontSize: 13 }}>{s}</T></View></View>
  );
  return (
    <>
      {item('trash-outline', L('لا نحفظ الصورة', 'We do not keep the photo'), L('تُحوَّل إلى أرقام تصف شكل النظارة، ثم تُحذف فور ظهور النتائج', 'It is turned into numbers that describe the frame, then deleted as soon as the results show'))}
      {item('glasses-outline', L('نقرأ النظارة فقط', 'We read the frame only'), L('لا نتعرّف على الوجوه ولا نحفظ أي ملامح', 'No face recognition, no facial features kept'))}
      {item('megaphone-outline', L('لا تُشارك ولا تُستخدم للإعلانات', 'Never shared or used for ads'), L('ولا نستخدمها لتدريب أي نموذج', 'And never used to train any model'))}
      {item('person-outline', L('بدون حساب', 'No account needed'), L('البحث بالصورة يعمل للزائر، ولا يُربط برقم جوالك', 'Works for guests and is not linked to your mobile number'))}
      <Pressable onPress={onPolicy} accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ fontFamily: font.bold, color: colors.red }}>{L('التفاصيل الكاملة في سياسة الخصوصية', 'Full details in the privacy policy')}</Text></Pressable>
      <Button title={L('فهمت', 'Got it')} onPress={onClose} />
    </>
  );
}

const st = StyleSheet.create({
  head: { alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingBottom: 8, backgroundColor: colors.bg },
  hb: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  bigIc: { alignSelf: 'center', width: 96, height: 96, borderRadius: 48, backgroundColor: colors.redSoft, alignItems: 'center', justifyContent: 'center' },
  frameBox: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 10 },
  frame: { width: '80%', aspectRatio: 2.2, borderRadius: radius.lg, borderWidth: 3, borderColor: colors.onBrand },
  camHint: { fontFamily: font.bold, fontSize: 17, color: colors.onBrand },
  camSub: { fontFamily: font.regular, fontSize: 13, color: colors.onBrandSoft, textAlign: 'center', paddingHorizontal: 32 },
  camBar: { position: 'absolute', left: 0, right: 0, bottom: 0, justifyContent: 'space-around', alignItems: 'center', paddingTop: 16, backgroundColor: 'rgba(0,0,0,0.35)' },
  camSide: { minWidth: 72, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4 },
  camSideTxt: { fontFamily: font.medium, fontSize: 12, color: colors.onBrand },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: colors.onBrand, alignItems: 'center', justifyContent: 'center' },
  shutterIn: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.onBrand },
  lockPill: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
  preview: { width: 220, height: 150, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 16, gap: 12, backgroundColor: colors.card },
  lowPill: { backgroundColor: colors.goldSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
});
