// Insurance coverage check, native (AR/EN). Same fields and the SAME Apps Script endpoint as the website form
// (barakatoptical.com.sa/pages/insurance-check), so each request still reaches the chosen branch by email exactly as today.
// Logic and payload: ./insuranceCheck.ts (unit-tested). The website page stays one tap away.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { Button, T } from '../ui';
import { Card, Field, LinkButton, Notice, ScreenHeader } from '../auth/kit';
import { branchByCode, branchName, distanceKm, useBranches } from '../branches';
import { CONTACT } from '../config';
import { whatsapp } from '../links';
import { openInsurance } from './actions';
import type { RootParams } from '../types';
import {
  EMPTY_INS_FORM, INS_CITIES, buildInsPayload, insErrorKey, insView, insWhatsappText, insuranceEndpoint, postIns, statusIns, validateInsForm,
  type InsField, type InsForm, type InsResult,
} from './insuranceCheck';

/** `branch` (shop code) is optional. */
export type InsuranceParams = { branch?: string } | undefined;
const KEY = 'insReq';
const EP = insuranceEndpoint(process.env.EXPO_PUBLIC_INSURANCE_CHECK_URL);

export default function InsuranceScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const pre = ((useRoute().params ?? {}) as NonNullable<InsuranceParams>).branch;
  const { lang, row } = useI18n();
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const branches = useBranches('optical');
  const [f, setF] = useState<InsForm>({ ...EMPTY_INS_FORM, branch: pre ?? '' });
  const [bad, setBad] = useState<InsField[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [photo, setPhoto] = useState<string>('');
  const [req, setReq] = useState<{ ref: string; id: string } | null>(null);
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
    const b = validateInsForm(f);
    setBad(b);
    if (b.length) { setErr(L('يرجى التحقق من الحقول المحددة', 'Please check the highlighted fields')); return; }
    setErr(''); setBusy(true);
    try {
      const o = await postIns(EP, buildInsPayload(f, { branchName: brName(f.branch), lang: ar ? 'ar' : 'en', photo, lat: me?.lat, lng: me?.lng }));
      if (o.ok && o.ref) {
        const r = { ref: o.ref, id: f.id };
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
  const viaWhatsapp = () => { whatsapp(insWhatsappText(f, ar, f.branch ? (branchByCode(f.branch) ? branchName(branchByCode(f.branch)!, ar) : '') : '')).catch(() => {}); };
  const reset = () => { if (timer.current) clearTimeout(timer.current); setReq(null); setRes(null); setF({ ...EMPTY_INS_FORM }); setPhoto(''); AsyncStorage.removeItem(KEY).catch(() => {}); };
  const isBad = (k: InsField) => bad.includes(k);

  if (req) {
    const v = insView(res);
    const amt = res?.amount ? ` ${L('بحد أقصى', 'up to')} ${res.amount} ${L('ريال', 'SAR')}` : '';
    const title = v === 'pending' ? L('تم استلام طلبك ✓', 'Request received ✓')
      : v === 'covered' ? L('تأمينك يغطي النظارات', 'Your insurance covers eyewear') + amt
      : v === 'copay' ? `${L('تأمينك يغطي مع نسبة تحمّل', 'Covered with a copay of')} ${res?.copay ?? ''}${res?.copay ? '%' : ''}${amt}`
      : v === 'not' ? L('للأسف تأمينك لا يغطي النظارات حالياً', "Unfortunately your insurance doesn't cover eyewear right now")
      : L('نحتاج معلومات إضافية', 'We need more information');
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <ScreenHeader title={L('التحقق من التأمين', 'Insurance check')} />
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
          <Card>
            <View style={{ alignItems: 'center', gap: 10 }} accessibilityLiveRegion="polite">
              {v === 'pending' ? <ActivityIndicator color={colors.red} /> : <Ionicons name={v === 'covered' || v === 'copay' ? 'checkmark-circle' : v === 'not' ? 'close-circle' : 'alert-circle'} size={44} color={v === 'not' ? colors.red : v === 'info' ? colors.warn : colors.success} />}
              <T style={{ fontFamily: font.black, fontSize: 18, textAlign: 'center' }}>{title}</T>
              <T style={{ color: colors.muted }}>{L('رقم الطلب', 'Request number')}: {req.ref}</T>
              {v === 'pending' && <T style={{ textAlign: 'center' }}>{L('جاري التحقق من تغطيتك. سيظهر الرد هنا تلقائياً ونرسله لك على واتساب أو الإيميل ويمكنك إغلاق الصفحة والعودة لاحقاً', 'Checking your coverage. The answer will appear here automatically and we will send it to you on WhatsApp or email. You can close this page and come back later')}</T>}
              {(v === 'covered' || v === 'copay') && <T style={{ textAlign: 'center' }}>{L('تفضل بزيارة أقرب فرع لك. أحضر بطاقة الهوية أو الإقامة معك', 'Please visit your nearest branch. Bring your National ID or Iqama with you')}</T>}
              {v === 'info' && <T style={{ textAlign: 'center' }}>{res?.note || L('تواصل معنا عبر واتساب لإكمال التحقق', 'Message us on WhatsApp to complete the check')}</T>}
              {v !== 'info' && !!res?.note && <T style={{ textAlign: 'center' }}>{res.note}</T>}
            </View>
          </Card>
          {(v === 'covered' || v === 'copay') && <Button title={L('كل الفروع', 'All branches')} icon="location-outline" variant="secondary" onPress={() => nav.navigate('Tabs', { screen: 'Branches' })} />}
          {v === 'not' && <Button title={L('تسوق عروضنا', 'Shop our offers')} icon="bag-handle-outline" variant="secondary" onPress={() => nav.navigate('Tabs', { screen: 'Shop' } as never)} />}
          <Button title={L('واتساب', 'WhatsApp')} icon="logo-whatsapp" variant="ghost" onPress={() => { whatsapp(`${L('رقم الطلب', 'Request number')} ${req.ref}`).catch(() => {}); }} />
          <LinkButton title={L('طلب جديد', 'New request')} icon="refresh-outline" onPress={reset} />
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title={L('التحقق من التأمين', 'Insurance check')} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <T style={{ fontFamily: font.black, fontSize: 20 }}>{L('تحقق من تغطية تأمينك للنظارات', 'Check your eyewear insurance cover')}</T>
        <T style={{ color: colors.muted }}>{L('أدخل بياناتك وسيتحقق فريقنا من تغطيتك ويظهر لك الرد هنا مع أقرب فرع لك', 'Enter your details and our team will check your coverage. The answer appears here with your nearest branch')}</T>
        <Card>
          <View style={{ gap: 12 }}>
            <Field label={L('الاسم الكامل', 'Full name')} value={f.name} onChangeText={set('name')} maxLength={80} autoComplete="name" style={isBad('name') ? st.bad : undefined} />
            <Field label={L('رقم الجوال', 'Mobile number')} value={f.mobile} onChangeText={set('mobile')} maxLength={10} keyboardType="number-pad" placeholder="05XXXXXXXX" ltr style={isBad('mobile') ? st.bad : undefined} />
            <Field label={L('رقم الهوية أو الإقامة', 'National ID or Iqama number')} value={f.id} onChangeText={set('id')} maxLength={10} keyboardType="number-pad" placeholder="1XXXXXXXXX / 2XXXXXXXXX" ltr style={isBad('id') ? st.bad : undefined} />
            <T style={{ fontFamily: font.bold, fontSize: 13 }}>{L('تاريخ الميلاد (ميلادي)', 'Date of birth (Gregorian)')}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field label={L('يوم', 'DD')} value={f.dd} onChangeText={set('dd')} maxLength={2} keyboardType="number-pad" ltr style={isBad('dd') ? st.bad : undefined} />
              <Field label={L('شهر', 'MM')} value={f.mm} onChangeText={set('mm')} maxLength={2} keyboardType="number-pad" ltr style={isBad('mm') ? st.bad : undefined} />
              <Field label={L('سنة', 'YYYY')} value={f.yy} onChangeText={set('yy')} maxLength={4} keyboardType="number-pad" ltr style={isBad('yy') ? st.bad : undefined} />
            </View>
            <Field label={L('شركة التأمين', 'Insurance company')} value={f.insurer} onChangeText={set('insurer')} maxLength={60} style={isBad('insurer') ? st.bad : undefined} />
          </View>
        </Card>
        <Card title={L('المدينة والفرع', 'City and branch')} icon="location-outline">
          <View style={{ gap: 10 }}>
            <View style={[st.wrap, { flexDirection: row }, isBad('city') && st.badBox]}>
              {INS_CITIES.map((c) => (
                <Pressable key={c.key} onPress={() => { set('city')(c.key); setMe(null); }} accessibilityRole="radio" accessibilityState={{ checked: f.city === c.key }}
                  style={[st.chip, f.city === c.key && st.chipOn]}>
                  <Text style={[st.chipTxt, f.city === c.key && { color: colors.card }]}>{ar ? c.ar : c.en}</Text>
                </Pressable>
              ))}
            </View>
            <LinkButton title={L('حدد أقرب فرع من موقعي', 'Find the nearest branch from my location')} icon="navigate-outline" onPress={() => { void locate(); }} />
            <T style={{ fontSize: 12, color: colors.muted }}>{L('الفرع الأقرب لك (يصله طلبك مباشرة)', 'Your nearest branch (your request goes to this branch)')}</T>
            <View style={[st.wrap, { flexDirection: row }, isBad('branch') && st.badBox]}>
              {(origin ? sorted.slice(0, 8) : sorted.filter((b) => b.code === f.branch)).map((b) => (
                <Pressable key={b.code} onPress={() => set('branch')(b.code)} accessibilityRole="radio" accessibilityState={{ checked: f.branch === b.code }}
                  style={[st.chip, f.branch === b.code && st.chipOn]}>
                  <Text style={[st.chipTxt, f.branch === b.code && { color: colors.card }]}>
                    {branchName(b, ar)}{origin ? ` · ${distanceKm(origin.lat, origin.lng, b.lat, b.lng).toFixed(1)} ${L('كم', 'km')}` : ''}
                  </Text>
                </Pressable>
              ))}
              {!origin && !f.branch ? <T style={{ color: colors.muted, fontSize: 13 }}>{L('اختر المدينة أولاً أو استخدم موقعك', 'Choose your city first or use your location')}</T> : null}
            </View>
          </View>
        </Card>
        <Card>
          <View style={{ gap: 12 }}>
            <Field label={L('البريد الإلكتروني (اختياري لإرسال النتيجة)', 'Email (optional, to receive the result)')} value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" ltr style={isBad('email') ? st.bad : undefined} />
            <Check on={f.wa} onPress={() => set('wa')(!f.wa)} label={L('أرسل لي النتيجة على واتساب', 'Send me the result on WhatsApp')} />
            <Pressable onPress={() => { void pickPhoto(); }} accessibilityRole="button" style={[st.photo, { flexDirection: row }]}>
              <Ionicons name={photo ? 'checkmark-circle' : 'camera-outline'} size={22} color={photo ? colors.success : colors.text} />
              <T style={{ flex: 1 }}>{photo ? L('تم إرفاق صورة بطاقة التأمين (اضغط للتغيير)', 'Insurance card photo attached (tap to change)') : L('صورة بطاقة التأمين (اختياري)', 'Insurance card photo (optional)')}</T>
            </Pressable>
            <Check on={f.consent} bad={isBad('consent')} onPress={() => set('consent')(!f.consent)} label={L('أوافق على استخدام بياناتي للتحقق من تغطية التأمين فقط حسب سياسة الخصوصية', 'I agree my data is used only to check my insurance coverage, per the privacy policy')} />
          </View>
        </Card>
        {!!err && <Notice text={err} />}
        <Button testID="ins-submit" title={L('تحقق من التغطية', 'Check my coverage')} icon="shield-checkmark-outline" loading={busy} disabled={busy} onPress={() => { void submit(); }} />
        <Button title={L('إرسال عبر واتساب', 'Send via WhatsApp')} icon="logo-whatsapp" variant="secondary" onPress={viaWhatsapp} />
        <T style={{ textAlign: 'center', color: colors.muted, fontSize: 12 }}>{L('واتساب', 'WhatsApp')} {`\u2068${CONTACT.hotlineDisplay}\u2069`}</T>
        <LinkButton title={L('لديك طلب سابق؟ افتح الصفحة على الموقع', 'Already sent a request? Open the website page')} icon="globe-outline" onPress={() => { openInsurance(lang, f.branch || pre); }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Check({ on, onPress, label, bad }: { on: boolean; onPress: () => void; label: string; bad?: boolean }) {
  const { row } = useI18n();
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label}
      style={[{ flexDirection: row, alignItems: 'center', gap: 10, minHeight: 44 }, bad && st.badBox]}>
      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.red : colors.muted} />
      <T style={{ flex: 1, fontSize: 13 }}>{label}</T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  bad: { borderColor: colors.red, borderWidth: 1.5 },
  badBox: { borderColor: colors.red, borderWidth: 1.5, borderRadius: radius.sm, padding: 4 },
  wrap: { flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.black, borderColor: colors.black },
  chipTxt: { fontFamily: font.bold, fontSize: 13, color: colors.text },
  photo: { alignItems: 'center', gap: 10, minHeight: 48, padding: 12, borderRadius: radius.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line },
});
