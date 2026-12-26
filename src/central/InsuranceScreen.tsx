// Insurance coverage check, native (AR/EN), design app 36 (form) + 37 (result). Same fields and the SAME Apps Script endpoint
// as the website form (barakatoptical.com.sa/pages/insurance-check), so each request still reaches the chosen branch by email.
// Logic and payload: ./insuranceCheck.ts (unit-tested). The website page stays one tap away.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, gutter, radius } from '../theme';
import { useI18n } from '../i18n';
import { useDir } from '../discovery/dir';
import { Button, T } from '../ui';
import type { IconName } from '../kit/Icon';
import { ScreenHeader } from '../account/kit';
import { branchByCode, branchName, cityName, distanceKm, useBranches } from '../branches';
import { CONTACT } from '../config';
import { directions, whatsapp } from '../links';
import { openInsurance } from './actions';
import type { RootParams } from '../types';
import {
  EMPTY_INS_FORM, INS_CITIES, buildInsPayload, digits, insErrorKey, insView, insWhatsappText, insuranceEndpoint, postIns, statusIns, validateInsForm,
  type InsField, type InsForm, type InsResult,
} from './insuranceCheck';
import { Ban, Bar, ChipPill, Chk, Ic, IconDisc, Inp, Lbl, NUM, OutBtn, PhotoHero, QBtn } from '../ui/new-b/kit';

/** `branch` (shop code) is optional. */
export type InsuranceParams = { branch?: string } | undefined;
const KEY = 'insReq';
const EP = insuranceEndpoint(process.env.EXPO_PUBLIC_INSURANCE_CHECK_URL);
const HERO = require('../../assets/design-b/insurance-hero.jpg');
/** The field shows +966 (design): "5X XXX XXXX" or "05..." or "9665..." all become the website's 05XXXXXXXX. */
const localMobile = (s: string) => { const d = digits(s).replace(/^00/, '').replace(/^966/, ''); return d.length === 9 && d[0] === '5' ? `0${d}` : d; };

export default function InsuranceScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const pre = ((useRoute().params ?? {}) as NonNullable<InsuranceParams>).branch;
  const { lang } = useI18n();
  const { row } = useDir();
  const insets = useSafeAreaInsets();
  const [pickOpen, setPickOpen] = useState(false);
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const branches = useBranches('optical');
  const [f, setF] = useState<InsForm>({ ...EMPTY_INS_FORM, branch: pre ?? '' });
  const [bad, setBad] = useState<InsField[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [photo, setPhoto] = useState<string>('');
  const [req, setReq] = useState<{ ref: string; id: string; branch?: string } | null>(null);
  const [res, setRes] = useState<InsResult | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const set = (k: keyof InsForm) => (v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  const origin = useMemo(() => me ?? (() => { const c = INS_CITIES.find((c) => c.key === f.city); return c && c.lat ? { lat: c.lat, lng: c.lng } : null; })(), [me, f.city]);
  const sorted = useMemo(() => {
    const list = branches.filter((b) => !!b.code);
    return origin ? [...list].sort((a, b) => distanceKm(origin.lat, origin.lng, a.lat, a.lng) - distanceKm(origin.lat, origin.lng, b.lat, b.lng)) : list;
  }, [branches, origin]);

  // Re-polls itself through a ref (a useCallback cannot reference itself before it is declared).
  const pollRef = useRef<(r: { ref: string; id: string }) => Promise<void>>(async () => {});
  const poll = useCallback(async (r: { ref: string; id: string }) => {
    if (timer.current) clearTimeout(timer.current);
    try {
      const o = await statusIns(EP, r.ref, r.id);
      if (o.ok) { setRes(o); if (insView(o) === 'pending') timer.current = setTimeout(() => { void pollRef.current(r); }, 20000); }
      else if (o.error === 'notfound') { setReq(null); setRes(null); AsyncStorage.removeItem(KEY).catch(() => {}); }
      else timer.current = setTimeout(() => { void pollRef.current(r); }, 30000);
    } catch { timer.current = setTimeout(() => { void pollRef.current(r); }, 30000); }
  }, []);
  useEffect(() => { pollRef.current = poll; }, [poll]);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => { const r = v ? JSON.parse(v) : null; if (r?.ref) { setReq(r); void poll(r); } }).catch(() => {});
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [poll]);

  const locate = async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      const p = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      if (p) setMe({ lat: p.coords.latitude, lng: p.coords.longitude });
    } catch { /* keep the city choice */ }
  };
  const pickPhoto = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
      if (r.canceled || !r.assets[0]) return;
      const a = r.assets[0];
      const k = Math.min(1, 1400 / Math.max(a.width || 1400, a.height || 1400));
      const m = await ImageManipulator.manipulateAsync(a.uri, k < 1 ? [{ resize: { width: Math.round((a.width || 1400) * k) } }] : [], { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      if (m.base64) setPhoto(`data:image/jpeg;base64,${m.base64}`);
    } catch { /* optional field */ }
  };
  const brName = (code: string) => { const b = branchByCode(code); return b ? b.name : ''; };

  const submit = async () => {
    const f0 = { ...f, mobile: localMobile(f.mobile) };
    const b = validateInsForm(f0);
    setBad(b);
    if (b.length) { setErr(L('يرجى التحقق من الحقول المحددة', 'Please check the highlighted fields')); return; }
    setErr(''); setBusy(true);
    try {
      const o = await postIns(EP, buildInsPayload(f0, { branchName: brName(f.branch), lang: ar ? 'ar' : 'en', photo, lat: me?.lat, lng: me?.lng }));
      if (o.ok && o.ref) {
        const r = { ref: o.ref, id: f0.id, branch: f0.branch };
        setReq(r); setRes(null);
        AsyncStorage.setItem(KEY, JSON.stringify(r)).catch(() => {});
        timer.current = setTimeout(() => { void poll(r); }, 20000);
      } else {
        const k = insErrorKey(o);
        setErr(k === 'wait' ? L('تم إرسال طلب بهذا الرقم قبل قليل انتظر دقيقة', 'A request with this ID was just sent, please wait a minute') : k === 'err' ? L('يرجى التحقق من الحقول المحددة', 'Please check the highlighted fields') : L('تعذر الإرسال حاول مرة أخرى', "Couldn't send, please try again"));
      }
    } catch { setErr(L('تعذر الإرسال حاول مرة أخرى', "Couldn't send, please try again")); }
    setBusy(false);
  };
  const viaWhatsapp = () => { whatsapp(insWhatsappText({ ...f, mobile: localMobile(f.mobile) }, ar, f.branch ? (branchByCode(f.branch) ? branchName(branchByCode(f.branch)!, ar) : '') : '')).catch(() => {}); };
  const reset = () => { if (timer.current) clearTimeout(timer.current); setReq(null); setRes(null); setF({ ...EMPTY_INS_FORM }); setPhoto(''); AsyncStorage.removeItem(KEY).catch(() => {}); };
  const isBad = (k: InsField) => bad.includes(k);

  if (req) {
    const v = insView(res);
    const amt = res?.amount ? ` ${L('بحد أقصى', 'up to')} ${res.amount} ${L('ريال', 'SAR')}` : '';
    const title = v === 'pending' ? L('تم استلام طلبك', 'Request received')
      : v === 'covered' ? L('تأمينك يغطي النظارات', 'Your insurance covers eyewear') + amt
      : v === 'copay' ? `${L('مغطّى مع نسبة تحمّل', 'Covered with a copay')} ${res?.copay ?? ''}${res?.copay ? '%' : ''}${amt}`
      : v === 'not' ? L('تأمينك لا يغطي النظارات حالياً', "Your insurance doesn't cover eyewear right now")
      : L('نحتاج معلومة إضافية', 'We need one more detail');
    const sub = v === 'pending' ? L('نتحقق من تغطيتك الآن. تصلك النتيجة هنا وعلى واتساب، ويمكنك إغلاق الصفحة والعودة لاحقاً', 'We are checking your cover now. The answer appears here and on WhatsApp. You can close this page and come back later')
      : v === 'covered' ? L('توجّه إلى الفرع الذي اخترته ومعك الهوية وبطاقة التأمين', 'Go to the branch you chose with your ID and insurance card')
      : v === 'copay' ? L('نوضّح لك المبلغ الذي تدفعه في الفرع قبل أن تختار', 'We show you what you pay at the branch before you choose')
      : v === 'not' ? L('تستطيع الشراء بأسعار الموقع والتقسيط على 4 دفعات', 'You can still buy at website prices and split it into 4 payments')
      : res?.note || L('سيتواصل معك فريقنا على واتساب لاستكمال الطلب', 'Our team will message you on WhatsApp to complete the check');
    const ic: { name: IconName; bg: string; fg: string } = v === 'pending' ? { name: 'clock', bg: colors.warnBg, fg: colors.warn }
      : v === 'covered' ? { name: 'check', bg: colors.successBg, fg: colors.success } : v === 'copay' ? { name: 'card', bg: colors.successBg, fg: colors.success }
        : v === 'not' ? { name: 'x', bg: colors.red, fg: '#FFFFFF' } : { name: 'info', bg: colors.stage, fg: colors.ink };
    const b = branchByCode(f.branch || req.branch || pre || '');
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas }} testID="ins-result">
        <ScreenHeader title={L('التحقق من التأمين', 'Insurance check')} onBack={() => nav.goBack()} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, gap: 12, paddingBottom: insets.bottom + 24 }}>
          <T style={{ fontSize: 14, color: colors.muted }}>{L('رقم الطلب', 'Request number')} <Text style={[NUM, { fontFamily: font.bold, color: colors.ink }]}>{req.ref}</Text></T>
          <View style={st.res} accessibilityLiveRegion="polite">
            {v === 'pending' ? <View style={[st.disc, { backgroundColor: ic.bg }]}><ActivityIndicator color={colors.warn} /></View>
              : <View style={[st.disc, { backgroundColor: ic.bg }]}><Ic name={ic.name} size={32} color={ic.fg} weight={2} /></View>}
            <T accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 34, color: colors.ink, textAlign: 'center' }}>{title}</T>
            <T style={{ fontSize: 15, lineHeight: 24, color: colors.muted, textAlign: 'center' }}>{sub}</T>
            {v !== 'info' && !!res?.note && <T style={{ fontSize: 14, textAlign: 'center' }}>{res.note}</T>}
          </View>
          {b ? (
            <View style={st.branch}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 14 }}>
                <IconDisc name="store" size={48} bg="#FFFFFF" />
                <View style={{ flex: 1 }}>
                  <T style={{ fontFamily: font.bold, fontSize: 17, color: colors.ink }}>{branchName(b, ar)}</T>
                  <T style={{ fontSize: 14, color: colors.muted }}>{cityName(b, ar)} · {L('فحص نظر مجاني', 'Free eye test')}</T>
                </View>
              </View>
              <View style={{ flexDirection: row, gap: 10 }}>
                <OutBtn red title={L('الاتجاهات', 'Directions')} icon="pin" onPress={() => { directions(b).catch(() => {}); }} style={{ flex: 1, height: 44 }} />
                <OutBtn title={L('كل الفروع', 'All branches')} onPress={() => nav.navigate('Branches')} style={{ flex: 1, height: 44 }} />
              </View>
            </View>
          ) : (v === 'covered' || v === 'copay') ? <OutBtn title={L('كل الفروع', 'All branches')} icon="pin" onPress={() => nav.navigate('Branches')} /> : null}
          {v === 'not' && <Button title={L('تسوق عروضنا', 'Shop our offers')} variant="primary" onPress={() => nav.navigate('Tabs', { screen: 'Shop' } as never)} />}
          <OutBtn title={`${L('واتساب', 'WhatsApp')} ${CONTACT.hotlineDisplay}`} icon="chat" onPress={() => { whatsapp(`${L('رقم الطلب', 'Request number')} ${req.ref}`).catch(() => {}); }} style={{ marginTop: 8 }} />
          <QBtn testID="ins-new" title={L('طلب جديد', 'New request')} icon="refresh" onPress={reset} />
        </ScrollView>
      </View>
    );
  }

  const city = INS_CITIES.find((c) => c.key === f.city);
  const chosen = f.branch ? branchByCode(f.branch) : undefined;
  const placeLabel = chosen ? `${city ? (ar ? city.ar : city.en) + ' · ' : ''}${branchName(chosen, ar)}` : city ? (ar ? city.ar : city.en) : '';
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title={L('التحقق من التأمين', 'Insurance check')} onBack={() => nav.goBack()} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 24 }}>
        <PhotoHero source={HERO} title={L('تحقق من تغطية تأمينك للنظارات', 'Check your eyewear insurance cover')} height={150} />
        <View style={st.f}><Lbl text={L('الاسم الكامل', 'Full name')} />
          <Inp testID="ins-name" value={f.name} onChangeText={set('name')} maxLength={80} autoComplete="name" placeholder={L('كما في بطاقة التأمين', 'As on your insurance card')} bad={isBad('name')} accessibilityLabel={L('الاسم الكامل', 'Full name')} /></View>
        <View style={st.f}><Lbl text={L('رقم الجوال', 'Mobile number')} />
          <Inp testID="ins-mobile" value={f.mobile} onChangeText={set('mobile')} maxLength={12} keyboardType="number-pad" placeholder="5X XXX XXXX" prefix="+966" ltr bad={isBad('mobile')} accessibilityLabel={L('رقم الجوال', 'Mobile number')} /></View>
        <View style={st.f}><Lbl text={L('رقم الهوية أو الإقامة', 'National ID or Iqama number')} />
          <Inp testID="ins-id" value={f.id} onChangeText={set('id')} maxLength={10} keyboardType="number-pad" placeholder="XXXXXXXXXX" ltr bad={isBad('id')} accessibilityLabel={L('رقم الهوية أو الإقامة', 'National ID or Iqama number')} /></View>
        <View style={st.f}><Lbl text={L('تاريخ الميلاد (ميلادي)', 'Date of birth (Gregorian)')} />
          <View style={{ flexDirection: row, gap: 10 }}>
            <Inp testID="ins-dd" value={f.dd} onChangeText={set('dd')} maxLength={2} keyboardType="number-pad" placeholder="DD" ltr bad={isBad('dd')} style={{ flex: 1 }} textAlign="center" accessibilityLabel={L('يوم', 'Day')} />
            <Inp testID="ins-mm" value={f.mm} onChangeText={set('mm')} maxLength={2} keyboardType="number-pad" placeholder="MM" ltr bad={isBad('mm')} style={{ flex: 1 }} textAlign="center" accessibilityLabel={L('شهر', 'Month')} />
            <Inp testID="ins-yy" value={f.yy} onChangeText={set('yy')} maxLength={4} keyboardType="number-pad" placeholder="YYYY" ltr bad={isBad('yy')} style={{ flex: 1 }} textAlign="center" accessibilityLabel={L('سنة', 'Year')} />
          </View></View>
        <View style={st.f}><Lbl text={L('شركة التأمين', 'Insurance company')} />
          <Inp testID="ins-insurer" value={f.insurer} onChangeText={set('insurer')} maxLength={60} placeholder={L('اكتب الاسم كما في بطاقتك', 'Type the name as on your card')} bad={isBad('insurer')} accessibilityLabel={L('شركة التأمين', 'Insurance company')} /></View>
        <View style={st.f}><Lbl text={L('المدينة والفرع الأقرب', 'City and nearest branch')} />
          <Pressable testID="ins-place" onPress={() => setPickOpen((x) => !x)} accessibilityRole="button" accessibilityState={{ expanded: pickOpen }} accessibilityLabel={placeLabel || L('اختر المدينة أو استخدم موقعك', 'Choose your city or use your location')}
            style={[st.place, { flexDirection: row }, (isBad('city') || isBad('branch')) && { borderColor: colors.red, borderWidth: 2 }]}>
            <Ic name="pin" size={22} color={colors.muted} />
            <T style={{ flex: 1, fontSize: 16, color: placeLabel ? colors.ink : colors.muted }}>{placeLabel || L('اختر المدينة أو استخدم موقعك', 'Choose your city or use your location')}</T>
            <Ic name="down" size={18} color={colors.muted} />
          </Pressable>
          {pickOpen ? (
            <View style={st.panel}>
              <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
                {INS_CITIES.map((c) => <ChipPill key={c.key} label={ar ? c.ar : c.en} on={f.city === c.key} onPress={() => { set('city')(c.key); setMe(null); }} />)}
              </View>
              <QBtn title={L('حدد أقرب فرع من موقعي', 'Find the nearest branch from my location')} icon="pin" onPress={() => { void locate(); }} />
              {(origin ? sorted.slice(0, 6) : []).map((b) => {
                const on = f.branch === b.code;
                return (
                  <Pressable key={b.code} testID="ins-branch" onPress={() => { set('branch')(b.code); setPickOpen(false); }} accessibilityRole="radio" accessibilityState={{ checked: on }}
                    style={[st.bRow, { flexDirection: row }, on && { borderColor: colors.red, borderWidth: 2 }]}>
                    <T style={{ flex: 1, fontFamily: font.bold, fontSize: 15 }}>{branchName(b, ar)}</T>
                    <Text style={[NUM, { fontSize: 13, color: colors.muted }]}>{distanceKm(origin!.lat, origin!.lng, b.lat, b.lng).toFixed(1)} {L('كم', 'km')}</Text>
                  </Pressable>
                );
              })}
              {!origin ? <T style={{ color: colors.muted, fontSize: 13 }}>{L('اختر المدينة أولاً أو استخدم موقعك', 'Choose your city first or use your location')}</T> : null}
            </View>
          ) : null}
        </View>
        <View style={st.f}><Lbl text={L('البريد الإلكتروني', 'Email')} em={L('(اختياري لإرسال النتيجة)', '(optional, for the result)')} />
          <Inp value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" ltr placeholder="name@email.com" bad={isBad('email')} accessibilityLabel={L('البريد الإلكتروني', 'Email')} /></View>
        <Pressable onPress={() => { void pickPhoto(); }} accessibilityRole="button" style={[st.photo, { flexDirection: row }]}
          accessibilityLabel={photo ? L('تم إرفاق صورة بطاقة التأمين', 'Insurance card photo attached') : L('صورة بطاقة التأمين (اختياري)', 'Insurance card photo (optional)')}>
          <Ic name={photo ? 'check' : 'cam'} size={24} color={photo ? colors.success : colors.ink} />
          <T style={{ flex: 1, fontFamily: font.bold, fontSize: 16, color: colors.ink }}>{photo ? L('تم إرفاق صورة البطاقة', 'Card photo attached') : L('صورة بطاقة التأمين', 'Insurance card photo')}{photo ? null : <Text style={{ fontFamily: font.regular, fontSize: 14, color: colors.muted }}> {L('(اختياري)', '(optional)')}</Text>}</T>
          <Ic name={photo ? 'edit' : 'plus'} size={22} color={colors.ink} />
        </Pressable>
        <View style={{ marginTop: 12 }}>
          <Chk on={f.wa} onPress={() => set('wa')(!f.wa)} label={L('أرسل لي النتيجة على واتساب', 'Send me the result on WhatsApp')} />
          <Chk testID="ins-consent" on={f.consent} bad={isBad('consent')} onPress={() => set('consent')(!f.consent)} label={L('أوافق على استخدام بياناتي للتحقق من تغطية التأمين فقط', 'I agree my data is used only to check my insurance cover')} />
        </View>
        {!!err && <View style={{ marginTop: 8 }}><Ban icon="alert" tone="warn" text={err} /></View>}
        <Pressable onPress={() => { openInsurance(lang, f.branch || pre); }} accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center', marginTop: 8 }}>
          <T style={{ fontSize: 13, color: colors.muted, textDecorationLine: 'underline', textAlign: 'center' }}>{L('لديك طلب سابق؟ افتح الصفحة على الموقع', 'Already sent a request? Open the website page')}</T>
        </Pressable>
      </ScrollView>
      <Bar pad={insets.bottom}>
        <Button testID="ins-submit" title={L('تحقق من التغطية', 'Check my coverage')} icon="shield-checkmark-outline" loading={busy} disabled={busy} onPress={() => { void submit(); }} />
        <QBtn title={L('إرسال عبر واتساب', 'Send via WhatsApp')} icon="chat" onPress={viaWhatsapp} />
      </Bar>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  f: { gap: 4, marginTop: 12 },
  place: { minHeight: 52, borderWidth: 1, borderColor: colors.line2, borderRadius: radius.sm, backgroundColor: '#FFFFFF', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  panel: { backgroundColor: '#FFFFFF', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 8 },
  bRow: { minHeight: 48, alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line },
  photo: { alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line2, marginTop: 16 },
  res: { backgroundColor: '#FFFFFF', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 20, alignItems: 'center', gap: 6 },
  disc: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  branch: { backgroundColor: colors.stage, borderRadius: radius.md, padding: 16, gap: 14 },
});
