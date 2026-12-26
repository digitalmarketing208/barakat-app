// Lens guide (design app 42): the online-exclusive lens packages as photo cards with their live Shopify prices,
// a note that progressive lenses are ordered in branches, and one red button to pick a frame.
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, gutter, radius } from '../theme';
import { useI18n } from '../i18n';
import { useDir } from '../discovery/dir';
import { Button, T, TextLink } from '../ui';
import type { RootParams } from '../types';
import { FadeIn, ScreenHeader } from '../account/kit';
import { hasBranches } from '../branches';
import { activeStore, feature, showGame } from '../config';
import { currencyLabel } from '../country/money';
import { LensGameCard } from '../lensgame/LensGameCard';
import { LENSES, lensUi, useLensAddons } from '../LensPicker';
import { Ban, Bar, Pr, WebTag } from '../ui/new-b/kit';

// Photos from the design (no Gamer imagery: owner rule). Prices always come from the Shopify lens products.
const CARDS = [
  { handle: 'lens-addon-uv', img: require('../../assets/design-b/lens-uv.jpg') },
  { handle: 'lens-addon-blue-cut', img: require('../../assets/design-b/lens-bluecut.jpg') },
  { handle: 'lens-addon-night-driving', img: require('../../assets/design-b/lens-nightdrive.jpg') },
];

export default function LensGuideScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { t, lang } = useI18n();
  const { row, alignStart } = useDir();
  const insets = useSafeAreaInsets();
  const addons = useLensAddons();
  const ar = lang === 'ar';
  const cur = currencyLabel(activeStore().currency, ar ? 'ar' : 'en');
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScreenHeader title={t('lensGuide')} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, gap: 12, paddingBottom: 24 }}>
        <View style={{ gap: 6, alignItems: alignStart }}>
          <T style={{ fontSize: 15, lineHeight: 24, color: colors.muted }}>{ar ? 'ثلاثة أسئلة تكفي لاختيار عدستك. الأسعار للزوج وحصرية أونلاين' : 'Three questions are enough to choose your lens. Prices are per pair and online exclusive'}</T>
          <WebTag text={ar ? 'حصري أونلاين' : 'Online exclusive'} />
        </View>
        {CARDS.map((c, i) => {
          const l = LENSES.find((x) => x.handle === c.handle);
          if (!l) return null;
          const u = lensUi(l, lang);
          const a = addons?.[c.handle];
          return (
            <FadeIn key={c.handle} index={i}>
              <View style={s.card} testID="lens-guide-card" accessible accessibilityLabel={`${u.code}. ${u.desc}${a ? `. ${a.price} ${cur}` : ''}`}>
                <View style={s.photo}>
                  <Image source={c.img} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <View style={s.code}>
                    <Text style={{ fontFamily: font.bold, fontSize: 18, lineHeight: 24, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 8 }}>{u.code}</Text>
                  </View>
                </View>
                <View style={[s.body, { flexDirection: row }]}>
                  <T style={{ flex: 1, fontSize: 15, lineHeight: 24, color: colors.ink }}>{u.desc}</T>
                  {a ? <Pr amount={String(a.price)} cur={cur} size={18} /> : null}
                </View>
              </View>
            </FadeIn>
          );
        })}
        <Ban icon="info" text={ar ? 'متعددة البؤر (بروجرسيف) تُطلب وتُقاس في الفرع' : 'Progressive lenses are ordered and measured in a branch'} />
        {showGame && feature('rewards') ? <LensGameCard onPress={() => nav.navigate('LensGame')} /> : null}
        <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 4 }}>
          {hasBranches() ? <TextLink tone="black" title={t('bookExam')} onPress={() => nav.navigate('Booking')} /> : null}
          <TextLink tone="black" title={t('uploadRx')} onPress={() => nav.navigate('Prescription')} />
        </View>
      </ScrollView>
      <Bar pad={insets.bottom}>
        <Button testID="lens-guide-shop" title={ar ? 'اختر إطاراً وأضف عدساتك' : 'Pick a frame and add your lenses'}
          onPress={() => nav.navigate('Tabs', { screen: 'Shop', params: { collection: 'eyeglasses-all-brands', title: ar ? 'نظارات طبية' : 'Eyeglasses' } })} />
      </Bar>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  photo: { height: 130, backgroundColor: colors.stage },
  code: { position: 'absolute', bottom: 10, left: 16 },
  body: { alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 14 },
});
