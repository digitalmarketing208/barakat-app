import React from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius, shadow } from '../theme';
import { useI18n } from '../i18n';
import { Button, T } from '../ui';
import { CONTACT } from '../config';
import type { RootParams } from '../types';
import { FadeIn, ScreenHeader, tintRed } from '../account/kit';
import { ADMAN_DISCLAIMER, ADMAN_LINE, ADMAN_OFFER, ADMAN_POINTS, ADMAN_TITLE } from '../adman/content';

export default function AdmanScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { row, lang } = useI18n();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={ADMAN_TITLE[lang]} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
        <View style={s.hero}>
          <T style={{ color: '#fff', fontFamily: font.black, fontSize: 22 }}>{ADMAN_LINE[lang]}</T>
          <T style={{ color: colors.gold, fontFamily: font.bold, fontSize: 18 }}>{ADMAN_OFFER[lang]}</T>
        </View>
        {ADMAN_POINTS.map((x, i) => (
          <FadeIn key={x.en[0]} index={i}>
            <View style={[s.card, shadow]}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
                <View style={s.ic}><Ionicons name={x.icon} size={22} color={colors.red} /></View>
                <T style={{ fontFamily: font.black, fontSize: 16, flex: 1 }}>{x[lang][0]}</T>
              </View>
              <T style={{ color: colors.muted, lineHeight: 22 }}>{x[lang][1]}</T>
            </View>
          </FadeIn>
        ))}
        <T style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>{ADMAN_DISCLAIMER[lang]}</T>
        <Button title={lang === 'ar' ? 'احجز فحص نظر مجاني' : 'Book a free eye test'} icon="calendar-outline" onPress={() => nav.navigate('Booking')} />
        <Button title={lang === 'ar' ? 'الخط الساخن 800 124 8882' : 'Hotline 800 124 8882'} icon="call-outline" variant="ghost" onPress={() => Linking.openURL(`tel:${CONTACT.tollFree}`)} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: colors.red, borderRadius: radius.lg, padding: 20, gap: 8 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 10 },
  ic: { width: 42, height: 42, borderRadius: 21, backgroundColor: tintRed, alignItems: 'center', justifyContent: 'center' },
});
