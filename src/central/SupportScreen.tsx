// "خدمة العملاء / Customer care" hub: one place for every Barakat central service.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius, shadow } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { ASSISTANT, CONTACT, feature } from '../config';
import { hasBranches } from '../branches';
import { callHotline, emailUs } from '../links';
import type { RootParams } from '../types';
import { ScreenHeader, onBrand, onBrandSoft, tap } from '../account/kit';
import { openAssistant, openFaqs, openRateUs } from './actions';
import { ListRow } from './parts';
import { useC } from './strings';

/** Optional context (not yet in RootParams['Support']): prefill the WhatsApp assistant with an order or product. */
export type SupportParams = { order?: string; product?: string } | undefined;

export default function SupportScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const params = (useRoute().params ?? {}) as NonNullable<SupportParams>;
  const { row, lang } = useI18n();
  const c = useC();
  const insets = useSafeAreaInsets();
  const ctx = { order: params.order, product: params.product };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={c('supportTitle')} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 24 }}>
        <T style={{ color: colors.muted, marginBottom: 4 }}>{c('supportIntro')}</T>

        <View style={[s.hero, shadow]}>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
            <View style={s.heroIcon}><Ionicons name="call" size={24} color={colors.red} /></View>
            <View style={{ flex: 1 }}>
              <Text style={[s.heroLabel, { textAlign: lang === 'ar' ? 'right' : 'left' }]}>{c('hotline')}</Text>
              {/* LRM keeps the digits in order inside Arabic text */}
              {CONTACT.hotlineDisplay ? <Text style={[s.heroNo, { textAlign: lang === 'ar' ? 'right' : 'left' }]}>{'‎' + CONTACT.hotlineDisplay}</Text> : null}
            </View>
          </View>
          <View style={{ flexDirection: row, gap: 10 }}>
            {CONTACT.hotline ? <Pressable onPress={() => { tap(); callHotline().catch(() => {}); }} accessibilityRole="button"
              accessibilityLabel={`${c('call')} ${c('hotline')} ${CONTACT.hotlineDisplay}`} style={({ pressed }) => [s.heroBtn, { backgroundColor: onBrand, opacity: pressed ? 0.85 : 1, flexDirection: row }]}>
              <Ionicons name="call" size={18} color={colors.red} />
              <Text style={[s.heroBtnText, { color: colors.red }]}>{c('call')}</Text>
            </Pressable> : null /* no hotline configured for this country yet: WhatsApp only */}
            <Pressable onPress={() => { tap(); openAssistant(lang, ctx); }} accessibilityRole="button"
              accessibilityLabel={c('aiTitle')} style={({ pressed }) => [s.heroBtn, { backgroundColor: colors.success, opacity: pressed ? 0.85 : 1, flexDirection: row }]}>
              <Ionicons name="logo-whatsapp" size={18} color={onBrand} />
              <Text style={[s.heroBtnText, { color: onBrand }]}>{c('whatsapp')}</Text>
            </Pressable>
          </View>
        </View>

        {ASSISTANT ? (
          <Pressable testID="support-assistant" onPress={() => nav.navigate('Assistant')} accessibilityRole="button" style={[sx.bot, { flexDirection: row }]}>
            <Ionicons name="chatbubble-ellipses-outline" size={26} color={colors.onBrand} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.black, fontSize: 16, color: colors.onBrand }}>{lang === 'ar' ? 'مساعد البركات' : 'Barakat assistant'}</Text>
              <Text style={{ fontFamily: font.regular, fontSize: 13, color: 'rgba(255,255,255,0.86)' }}>{lang === 'ar' ? 'مساعد آلي في التطبيق، ويحوّلك لموظف على واتساب' : 'Automated help in the app, a person on WhatsApp when needed'}</Text>
            </View>
          </Pressable>
        ) : null}
        <ListRow icon="logo-whatsapp" tone={colors.success} title={c('aiTitle')} sub={c('aiSub')} onPress={() => openAssistant(lang, ctx)} />
        <ListRow icon="cube-outline" title={c('trackTitle')} sub={c('trackSub')} onPress={() => nav.navigate('OrderTrack', params.order ? { order: params.order } : undefined)} />
        {hasBranches() ? <ListRow icon="calendar-outline" title={c('bookTitle')} sub={c('bookSub')} onPress={() => nav.navigate('Booking')} /> : null}
        {feature('insurance') ? <ListRow icon="shield-checkmark-outline" title={c('insTitle')} sub={c('insSub')} onPress={() => nav.navigate('Insurance')} /> : null}
        {feature('qitaf') ? <ListRow icon="gift-outline" tone={colors.maroon} title={c('qitafTitle')} sub={c('qitafSub')} onPress={() => nav.navigate('Qitaf')} /> : null}
        {hasBranches() ? <ListRow icon="location-outline" title={c('branchesTitle')} sub={c('branchesSub')} onPress={() => nav.navigate('Tabs', { screen: 'Branches' })} /> : null}
        <ListRow icon="star-outline" tone={colors.goldInk} title={c('rateTitle')} sub={c('rateSub')} onPress={() => { openRateUs(lang); }} />
        <ListRow icon="help-circle-outline" title={c('faqTitle')} sub={c('faqSub')} onPress={() => { openFaqs(lang); }} />
        <ListRow icon="mail-outline" title={c('emailTitle')} sub={CONTACT.email} onPress={() => { emailUs(c('emailSubject')).catch(() => {}); }} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: colors.red, borderRadius: radius.lg, padding: 16, gap: 14, marginBottom: 6 },
  heroIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: onBrand, alignItems: 'center', justifyContent: 'center' },
  heroLabel: { color: onBrandSoft, fontFamily: font.bold, fontSize: 13 },
  heroNo: { color: onBrand, fontFamily: font.black, fontSize: 24 },
  heroBtn: { flex: 1, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 8 },
  heroBtnText: { fontFamily: font.bold, fontSize: 15 },
});

const sx = StyleSheet.create({ bot: { backgroundColor: '#3B0204', borderRadius: radius.md, padding: 16, gap: 12, alignItems: 'center', minHeight: 64 } });
