// Country picker (Saudi Arabia / UAE): a confirm dialog from More, and radio choices in onboarding.
// Shown only when the UAE store is configured (multiCountry()). Switching restarts the app on the other store.
import React from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font } from '../theme';
import { T } from '../ui';
import { enabledCountries } from '../config';
import { CountryCode, activeCountry, countryFlag, countryName, switchCountry } from './index';

type Lang = 'ar' | 'en';
const L = (lang: Lang, ar: string, en: string) => (lang === 'ar' ? ar : en);

async function go(c: CountryCode, lang: Lang) {
  const ok = await switchCountry(c);
  if (!ok) Alert.alert(L(lang, 'تم الحفظ', 'Saved'), L(lang, 'أغلق التطبيق وافتحه من جديد للتسوق من المتجر الجديد', 'Close and reopen the app to shop in the new store'));
}

/** More > Country: lists the configured countries; picking another one confirms, then restarts the app. */
export function askCountry(lang: Lang) {
  const others = enabledCountries().filter((c) => c !== activeCountry());
  if (!others.length) return;
  Alert.alert(L(lang, 'اختر الدولة', 'Choose your country'),
    L(lang, 'لكل دولة متجرها وأسعارها وسلتها وحسابها. سيُعاد تشغيل التطبيق', 'Each country has its own store, prices, cart and account. The app will restart'),
    [
      ...others.map((c) => ({ text: `${countryFlag(c)} ${countryName(c, lang)}`, onPress: () => { void go(c, lang); } })),
      { text: L(lang, 'إلغاء', 'Cancel'), style: 'cancel' as const },
    ]);
}

/** Onboarding: radio list of the configured countries (value is applied when onboarding finishes). */
export function CountryChoices({ value, onChange, lang, row }: { value: CountryCode; onChange: (c: CountryCode) => void; lang: Lang; row: 'row' | 'row-reverse' }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={L(lang, 'الدولة', 'Country')} style={{ gap: 10 }}>
      {enabledCountries().map((c) => {
        const on = c === value;
        return (
          <Pressable key={c} onPress={() => onChange(c)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={countryName(c, lang)}
            style={[s.item, { flexDirection: row }, on && s.on]}>
            <T style={{ fontSize: 20 }}>{countryFlag(c)}</T>
            <T style={{ flex: 1, fontFamily: font.black, fontSize: 16, color: on ? colors.maroon : '#fff' }}>{countryName(c, lang)}</T>
            <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.red : 'rgba(255,255,255,0.7)'} />
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  item: { alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  on: { backgroundColor: colors.card, borderColor: colors.card },
});
