// Shown instead of a Saudi-only screen (Rewards, Qitaf, receipt scan, insurance, booking without branches) in another
// country, so every old entry point or deep link lands somewhere sensible.
import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font } from '../theme';
import { useI18n } from '../i18n';
import { Button, T } from '../ui';
import { whatsapp } from '../links';
import { activeCountry, countryName } from './index';

export function UnavailableScreen() {
  const nav = useNavigation();
  const { lang } = useI18n();
  const insets = useSafeAreaInsets();
  const ar = lang === 'ar';
  const where = countryName(activeCountry(), lang);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: 24, paddingTop: insets.top + 40, alignItems: 'center', gap: 14 }}>
      <Ionicons name="globe-outline" size={48} color={colors.red} />
      <T style={{ fontFamily: font.black, fontSize: 18, textAlign: 'center' }}>{ar ? `هذه الخدمة غير متاحة حالياً في ${where}` : `This service is not available in ${where} yet`}</T>
      <T style={{ color: colors.muted, textAlign: 'center' }}>{ar ? 'تواصل معنا على واتساب وسنساعدك' : 'Message us on WhatsApp and we will help'}</T>
      <Button title={ar ? 'واتساب' : 'WhatsApp'} icon="logo-whatsapp" onPress={() => { whatsapp(ar ? 'مرحباً' : 'Hello').catch(() => {}); }} />
      <Button title={ar ? 'رجوع' : 'Back'} variant="ghost" onPress={() => (nav.canGoBack() ? nav.goBack() : undefined)} />
    </View>
  );
}
