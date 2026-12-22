// First-launch onboarding: ONE white screen (red mark, welcome, language, country when two stores exist, one red button).
// The "seen" flag is stored in AsyncStorage. Mount <OnboardingGate> inside I18nProvider and SafeAreaProvider:
//
//   <I18nProvider><StoreProvider><OnboardingGate><Navigation /></OnboardingGate></StoreProvider></I18nProvider>
//
// or render <Onboarding onDone={...} /> yourself and use hasOnboarded() / resetOnboarding().
import { CountryCode, activeCountry, confirmCountry, multiCountry, switchCountry } from '../country';
import { CountryChoices } from '../country/CountryPicker';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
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

function LangChoice({ code, label, sub, testID }: { code: Lang; label: string; sub: string; testID: string }) {
  const { lang, setLang } = useI18n();
  const { row } = useDir();
  const on = lang === code;
  return (
    <Pressable testID={testID} onPress={() => { tap(); setLang(code); }} accessibilityRole="radio" accessibilityState={{ selected: on, checked: on }} accessibilityLabel={label}
      style={[s.lang, { flexDirection: row }, on && { borderColor: colors.black, borderWidth: 2 }]}>
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: font.bold, fontSize: 16, color: colors.text }}>{label}</T>
        <T style={{ fontSize: 12, color: colors.muted }}>{sub}</T>
      </View>
      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.black : colors.muted} />
    </Pressable>
  );
}

/**
 * One screen: red mark, welcome, language, country (only when two stores are configured) and one red button.
 * Notification permission is not asked here: it is asked in context (after a "notify me" tap, a checkout hand-off,
 * or from the eye-health hub). With a single step there is no progress indicator.
 */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const { row } = useDir();
  const L = useL();
  // Country (= which Shopify store) is offered only when the UAE store is configured; suggested from the phone region.
  const [country, setCountry] = useState<CountryCode>(activeCountry());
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

  return (
    <View style={[s.root, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="dark" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 16, paddingVertical: 12 }}>
        <Image source={require('../../assets/brand/logo-mark-red.png')} style={s.mark} contentFit="contain" accessibilityLabel={t('a11yLogo')} />
        <T style={s.title} accessibilityRole="header">{L('حيّاك في البركات للنظارات', 'Welcome to Barakat Optical')}</T>
        <T style={s.sub}>{L('اختر لغتك ونبدأ', 'Choose your language to begin')}</T>
        <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
          <LangChoice testID="onb-lang-ar" code="ar" label="العربية" sub="التطبيق باللغة العربية" />
          <LangChoice testID="onb-lang-en" code="en" label="English" sub="Use the app in English" />
        </View>
        {multiCountry() ? (<>
          <T style={s.sub}>{L('اختر دولتك', 'Choose your country')}</T>
          <CountryChoices value={country} onChange={(c) => { tap(); setCountry(c); }} lang={lang} row={row} />
        </>) : null}
      </ScrollView>
      <Button testID="onb-start" title={t('startShopping')} onPress={() => { void finish(); }} loading={busy} />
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
  root: { flex: 1, paddingHorizontal: gutter, backgroundColor: colors.bg },
  mark: { width: 120, height: 108, alignSelf: 'center' },
  title: { fontFamily: font.black, fontSize: 22, textAlign: 'center' },
  sub: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  lang: { minHeight: 56, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', gap: 12 },
});
