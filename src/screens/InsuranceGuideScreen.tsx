import React from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius, shadow } from '../theme';
import { useI18n } from '../i18n';
import { Button, T } from '../ui';
import { CONTACT } from '../config';
import { whatsapp } from '../links';
import type { RootParams } from '../types';
import { FadeIn, ScreenHeader, tintRed, useL } from '../account/kit';

type Icon = keyof typeof Ionicons.glyphMap;
// Native Arabic copy (not a translation of the English). Review with the owner before launch: insurer-specific rules vary.
const STEPS: { icon: Icon; ar: [string, string]; en: [string, string] }[] = [
  { icon: 'card-outline',
    ar: ['جهّز بطاقة التأمين وهويتك', 'أحضر بطاقة التأمين سارية المفعول مع الهوية الوطنية أو الإقامة. تأكد أن الوثيقة تشمل البصريات.'],
    en: ['Have your insurance card and ID ready', 'Bring a valid insurance card with your national ID or iqama, and check that your policy covers optical.'] },
  { icon: 'eye-outline',
    ar: ['افحص نظرك أو أحضر وصفتك', 'احجز فحص نظر في أقرب فرع، أو أحضر وصفة طبية حديثة من طبيبك.'],
    en: ['Get an eye test or bring your prescription', 'Book an eye test at your nearest branch, or bring a recent prescription from your doctor.'] },
  { icon: 'glasses-outline',
    ar: ['اختر الإطار والعدسات', 'العدسات الأساسية مشمولة في سعر الإطار. يمكنك الترقية لعدسات مميزة بإضافة على السعر.'],
    en: ['Choose your frame and lenses', 'Basic lenses are included in the frame price. You can upgrade to premium lenses for an extra cost.'] },
  { icon: 'shield-checkmark-outline',
    ar: ['نتحقق من موافقة التأمين', 'يرفع الفرع طلب الموافقة لشركة التأمين، ثم نخبرك بما يغطيه التأمين وما تدفعه أنت.'],
    en: ['We check your insurance approval', 'The branch requests approval from your insurer, then tells you what is covered and what you pay.'] },
  { icon: 'wallet-outline',
    ar: ['ادفع الفرق فقط واستلم نظارتك', 'تدفع نسبة التحمل أو الفرق إن وُجد، وتستلم نظارتك من الفرع عند جاهزيتها.'],
    en: ['Pay only the difference and collect', 'You pay any co-payment or difference, then collect your glasses from the branch when ready.'] },
];
const TIPS: { ar: string; en: string }[] = [
  { ar: 'لكل وثيقة حدّ سنوي وفترة بين الاستخدامين، اسأل الفرع عن حالتك.', en: 'Each policy has an annual limit and a waiting period between uses. Ask the branch about yours.' },
  { ar: 'إن لم يغطِّ تأمينك البصريات أو انتهى حدّه، يمكنك الدفع كاش والاستفادة من عروضنا.', en: 'If your policy does not cover optical or the limit is used up, you can pay cash and still use our offers.' },
  { ar: 'الموافقة المسبقة تُسرّع الخدمة. ابدأ من الموقع أو اتصل بنا قبل الزيارة.', en: 'Pre-approval speeds things up. Start on the website or call us before you visit.' },
];

export default function InsuranceGuideScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { row, lang } = useI18n();
  const L = useL();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={L('دليل استخدام التأمين', 'Using your insurance')} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
        <T style={{ color: colors.muted, lineHeight: 22 }}>{L('خمس خطوات بسيطة لتستفيد من تأمينك عند نظارات البركات', 'Five simple steps to use your insurance at Barakat Optical')}</T>
        {STEPS.map((x, i) => (
          <FadeIn key={x.en[0]} index={i}>
            <View style={[s.card, shadow]}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
                <View style={s.ic}><Ionicons name={x.icon} size={22} color={colors.red} /></View>
                <T style={{ fontFamily: font.black, fontSize: 16, flex: 1 }}>{i + 1}. {x[lang][0]}</T>
              </View>
              <T style={{ color: colors.muted, lineHeight: 22 }}>{x[lang][1]}</T>
            </View>
          </FadeIn>
        ))}
        <View style={[s.tips, { borderColor: colors.gold }]}>
          <T style={{ fontFamily: font.black, color: colors.maroon }}>{L('نصائح مهمة', 'Good to know')}</T>
          {TIPS.map((x) => (
            <View key={x.en} style={{ flexDirection: row, gap: 8 }}>
              <Ionicons name="checkmark-circle" size={16} color={colors.success} style={{ marginTop: 3 }} />
              <T style={{ flex: 1, fontSize: 13 }}>{x[lang]}</T>
            </View>
          ))}
        </View>
        <Button title={L('احجز فحص نظر مجاني', 'Book a free eye test')} icon="calendar-outline" onPress={() => nav.navigate('Booking')} />
        <Button title={L('اسأل عن تأمينك عبر واتساب', 'Ask about your insurance on WhatsApp')} icon="logo-whatsapp" variant="ghost"
          onPress={() => whatsapp(L('مرحباً، أرغب بالاستفسار عن استخدام التأمين لشراء نظارة', 'Hello, I would like to ask about using my insurance for glasses'))} />
        <Button title={L('الخط الساخن 800 124 8882', 'Hotline 800 124 8882')} icon="call-outline" variant="ghost" onPress={() => Linking.openURL(`tel:${CONTACT.tollFree}`)} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 10 },
  ic: { width: 42, height: 42, borderRadius: 21, backgroundColor: tintRed, alignItems: 'center', justifyContent: 'center' },
  tips: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1.5, padding: 16, gap: 8 },
});
