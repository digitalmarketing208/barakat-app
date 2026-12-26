// First-launch onboarding: ONE white screen (red mark, welcome, language, country when two stores exist, one red button).
// The "seen" flag is stored in AsyncStorage. Mount <OnboardingGate> inside I18nProvider and SafeAreaProvider:
//
//   <I18nProvider><StoreProvider><OnboardingGate><Navigation /></OnboardingGate></StoreProvider></I18nProvider>
//
// or render <Onboarding onDone={...} /> yourself and use hasOnboarded() / resetOnboarding().
import { CountryCode, activeCountry, confirmCountry, countryFlag, countryName, multiCountry, switchCountry } from '../country';
import { enabledCountries } from '../config';
import { Icon, IconName } from '../kit/Icon';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, font, gutter, radius } from '../theme';
import { Lang, useI18n } from '../i18n';
import { Button, T } from '../ui';
import { tap, useL } from '../account/kit';
import { useDir } from '../discovery/dir';
import { ConsentScreen, isCurrent, readConsent } from '../legal';

export const ONBOARDING_KEY = 'onboarding.done.v1';

export async function hasOnboarded(): Promise<boolean> {
  try { return (await AsyncStorage.getItem(ONBOARDING_KEY)) === '1'; } catch { return true; } // never trap the user if storage fails
}
export async function resetOnboarding(): Promise<void> {
  try { await AsyncStorage.removeItem(ONBOARDING_KEY); } catch { /* ignore */ }
}
async function markDone() {
  try { await AsyncStorage.setItem(ONBOARDING_KEY, '1'); } catch { /* ignore */ }
}

/**
 * Design app 01 + 02. Step 1: red arc with the mark, welcome, «منذ 1980», language, country (only when two stores
 * are configured), continue. Step 2: the model photo, three reasons, "start shopping".
 * Notification permission is not asked here: it is asked in context (after a "notify me" tap, a checkout hand-off,
 * or from the eye-health reminders).
 */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { t, lang, setLang } = useI18n();
  const { row, rtl } = useDir();
  const L = useL();
  const { width } = useWindowDimensions();
  const [country, setCountry] = useState<CountryCode>(activeCountry());
  const [step, setStep] = useState<'region' | 'intro'>('region');
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    await markDone();
    if (multiCountry()) {
      // Another store than the one already loaded: save it and restart on it (the providers started on the suggestion).
      if (country !== activeCountry()) { if (await switchCountry(country)) return; } // no restart possible: applies next launch
      else await confirmCountry(country);
    }
    onDone();
  };

  if (step === 'region') {
    const arc = width * 0.86;
    return (
      <View style={[s.root, { paddingBottom: insets.bottom + 16 }]}>
        <StatusBar style="light" />
        {/* Red arc on the reading-end top corner with a thin red outline ring behind it (design app 01). */}
        <View pointerEvents="none" style={{ height: arc * 0.62 + insets.top }}>
          <View style={[s.ring, { width: arc * 1.1, height: arc * 1.1, borderRadius: arc, top: -arc * 0.5 + insets.top, [rtl ? 'right' : 'left']: -arc * 0.38 }]} />
          <View style={[s.arc, { width: arc, height: arc, borderRadius: arc / 2, top: -arc * 0.5 + insets.top, [rtl ? 'right' : 'left']: -arc * 0.3 }]} />
          <Image source={require('../../assets/brand/logo-mark-white.png')} style={{ position: 'absolute', top: insets.top + 54, [rtl ? 'right' : 'left']: 46, width: 86, height: 78 }} contentFit="contain" accessibilityLabel={t('a11yLogo')} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: gutter, paddingTop: 20, gap: 4 }}>
          <T style={s.disp} accessibilityRole="header">{L('أهلاً بك في\nنظارات البركات', 'Welcome to\nBarakat Optical')}</T>
          <T style={{ color: colors.red, fontFamily: font.bold, fontSize: 15 }}>{L('منذ 1980', 'Since 1980')}</T>
          <T style={s.lbl}>{L('اللغة', 'Language')}</T>
          <View accessibilityRole="radiogroup" style={[s.seg, { flexDirection: row }]}>
            {(['ar', 'en'] as Lang[]).map((code) => {
              const on = lang === code;
              return (
                <Pressable key={code} testID={`onb-lang-${code}`} onPress={() => { tap(); setLang(code); }} accessibilityRole="radio" accessibilityState={{ selected: on, checked: on }}
                  accessibilityLabel={code === 'ar' ? 'العربية' : 'English'} style={[s.segItem, on && s.segOn]}>
                  <T style={{ fontFamily: on ? font.bold : font.regular, fontSize: 16, color: on ? colors.ink : colors.muted, textAlign: 'center' }}>{code === 'ar' ? 'العربية' : 'English'}</T>
                </Pressable>
              );
            })}
          </View>
          {multiCountry() ? (<>
            <T style={s.lbl}>{L('أين تتسوّق؟', 'Where do you shop?')}</T>
            <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
              {enabledCountries().map((c) => {
                const on = c === country;
                return (
                  <Pressable key={c} testID={`onb-country-${c}`} onPress={() => { tap(); setCountry(c); }} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={countryName(c, lang)}
                    style={[s.country, { flexDirection: row }, on && { backgroundColor: colors.red, borderColor: colors.red }]}>
                    <T style={{ fontSize: 26 }}>{countryFlag(c)}</T>
                    <View style={{ flex: 1 }}>
                      <T style={{ fontFamily: font.bold, fontSize: 17, color: on ? '#fff' : colors.ink }}>{countryName(c, lang)}</T>
                      <T style={{ fontSize: 13, color: on ? 'rgba(255,255,255,0.88)' : colors.muted }}>{c === 'SA' ? L('الأسعار بالريال', 'Prices in SAR') : L('الأسعار بالدرهم', 'Prices in AED')}</T>
                    </View>
                    <View style={[s.radio, on && { borderColor: '#fff', backgroundColor: '#fff' }]}>{on ? <View style={s.radioDot} /> : null}</View>
                  </Pressable>
                );
              })}
            </View>
          </>) : null}
          <View style={{ flex: 1, minHeight: 20 }} />
          <Button testID="onb-next" title={L('متابعة', 'Continue')} onPress={() => setStep('intro')} />
          <T style={{ color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 8 }}>{L('يمكنك تغيير اللغة والدولة لاحقاً من الإعدادات', 'You can change the language and country later in Settings')}</T>
        </ScrollView>
      </View>
    );
  }

  const reasons: [IconName, string, string][] = [
    ['face', L('جرّبها بالحجم الحقيقي', 'Try it on at real size'), L('بالكاميرا، وبمقاس الإطار الفعلي', 'With the camera, at the frame\'s real size')],
    ['glasses', L('عدسات بأسعار حصرية أونلاين', 'Lenses at online-only prices'), L('أرسل وصفتك الآن أو لاحقاً', 'Send your prescription now or later')],
    ['eye', L('فحص نظر مجاني', 'Free eye test'), L('احجز في أي فرع من فروعنا', 'Book in any of our branches')],
  ];
  return (
    <View style={[s.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="dark" />
      <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter, minHeight: 44 }}>
        <View style={{ flexDirection: row, gap: 6 }}>
          <View style={[s.pg, { width: 26, backgroundColor: colors.red }]} />
          <View style={[s.pg, { width: 8, backgroundColor: colors.line }]} />
        </View>
        <Pressable testID="onb-skip" onPress={() => { void finish(); }} hitSlop={10} accessibilityRole="button" accessibilityLabel={L('تخطّ', 'Skip')}>
          <T style={{ color: colors.red, fontFamily: font.bold, fontSize: 15 }}>{L('تخطّ', 'Skip')}</T>
        </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: gutter, gap: 14, paddingTop: 8 }}>
        <View style={s.photo}>
          <Image source={require('../../assets/onboarding/selfie-smoke-tint.jpg')} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="Selfie Smoke Tint" />
          <View style={[s.photoTag, rtl ? { right: 12 } : { left: 12 }]}><T style={{ color: '#fff', fontFamily: font.bold, fontSize: 11 }}>Selfie Smoke Tint</T></View>
        </View>
        <T style={s.h1} accessibilityRole="header">{L('نظارتك المناسبة في دقائق', 'Your right frame in minutes')}</T>
        <View style={{ gap: 12 }}>
          {reasons.map(([icon, title, sub]) => (
            <View key={title} style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
              <View style={s.ic}><Icon name={icon} size={22} color={colors.ink} /></View>
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: font.bold, fontSize: 15, color: colors.ink }}>{title}</T>
                <T style={{ fontSize: 13, color: colors.muted }}>{sub}</T>
              </View>
            </View>
          ))}
        </View>
        <View style={{ flex: 1, minHeight: 12 }} />
        <Button testID="onb-start" title={t('startShopping')} onPress={() => { void finish(); }} loading={busy} />
      </ScrollView>
    </View>
  );
}

/**
 * Shows the onboarding once, then the consent step (terms + privacy required, marketing optional) once, then the app.
 * Users who already finished onboarding before consent existed only see the consent step.
 * While the flags are being read it shows a blank white screen.
 */
export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<'checking' | 'onboarding' | 'consent' | 'done'>('checking');
  useEffect(() => {
    let alive = true;
    Promise.all([hasOnboarded(), readConsent()]).then(([seen, consent]) => {
      if (alive) setState(!seen ? 'onboarding' : isCurrent(consent) ? 'done' : 'consent');
    });
    return () => { alive = false; };
  }, []);
  if (state === 'checking') return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (state === 'onboarding') return <Onboarding onDone={() => setState('consent')} />;
  if (state === 'consent') return <ConsentScreen onDone={() => setState('done')} />;
  return <>{children}</>;
}

export default OnboardingGate;

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  arc: { position: 'absolute', backgroundColor: colors.red },
  ring: { position: 'absolute', borderWidth: 1.5, borderColor: colors.red },
  disp: { fontFamily: font.black, fontSize: 30, lineHeight: 42, color: colors.ink },
  h1: { fontFamily: font.bold, fontSize: 24, lineHeight: 34, color: colors.ink },
  lbl: { fontFamily: font.bold, fontSize: 13, color: colors.ink, marginTop: 22, marginBottom: 8 },
  seg: { height: 52, borderRadius: 14, backgroundColor: colors.stage, padding: 4, gap: 4 },
  segItem: { flex: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.card, shadowColor: '#111', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  country: { minHeight: 72, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 16, alignItems: 'center', gap: 12 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.red },
  pg: { height: 8, borderRadius: 4 },
  photo: { height: 360, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.stage },
  photoTag: { position: 'absolute', bottom: 12, backgroundColor: 'rgba(17,17,17,0.7)', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  ic: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' },
});
