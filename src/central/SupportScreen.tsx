// "كيف نساعدك؟ / How can we help?" (design acct 11): WhatsApp and the hotline 800 124 8882 side by side, the in-app
// assistant, the common requests, then frequently asked questions. Same actions as before (central/actions, links).
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font } from '../theme';
import { useI18n } from '../i18n';
import { ASSISTANT, CONTACT, feature } from '../config';
import { hasBranches } from '../branches';
import { callHotline, emailUs, whatsapp } from '../links';
import { policy } from '../kit/policy';
import type { RootParams } from '../types';
import { tap, useL } from '../account/kit';
import { useDir } from '../discovery/dir';
import { Bar, Card, G, List, Num, Row, Tx } from '../ui/new-c/kit';
import { openAssistant, openFaqs, openRateUs } from './actions';
import { useC } from './strings';
import { hoursText } from '../assistant/logic';

/** Optional context: prefill the WhatsApp assistant with an order or product. */
export type SupportParams = { order?: string; product?: string } | undefined;

export default function SupportScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const params = (useRoute().params ?? {}) as NonNullable<SupportParams>;
  const { lang } = useI18n();
  const { row } = useDir();
  const L = useL();
  const c = useC();
  const insets = useSafeAreaInsets();
  const ctx = { order: params.order, product: params.product };
  const hotline = CONTACT.hotlineDisplay || '800 124 8882';
  const [open, setOpen] = useState<number | null>(null);
  const faqs: [string, string][] = [
    [L('كيف أعرف مقاس نظارتي؟', 'How do I find my frame size?'), L('تجد الأرقام على ذراع نظارتك الحالية، أو استخدم «اعرف مقاسك» في التطبيق', 'The numbers are on the arm of your current frame, or use "Find your size" in the app')],
    [L('كم يستغرق التوصيل؟', 'How long is delivery?'), L(`من ${policy.deliveryDaysMin} إلى ${policy.deliveryDaysMax} أيام عمل`, `${policy.deliveryDaysMin}–${policy.deliveryDaysMax} working days`)],
    [L('هل أستطيع الإرجاع؟', 'Can I return an order?'), L(`نعم، خلال ${policy.returnDays} أيام من الاستلام`, `Yes, within ${policy.returnDays} days of delivery`)],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Bar onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: insets.bottom + 24 }}>
        <Tx v="h1" style={{ marginBottom: 4 }}>{L('كيف نساعدك؟', 'How can we help?')}</Tx>

        <View style={{ flexDirection: row, gap: 10 }}>
          <Card testID="support-wa" onPress={() => { tap(); openAssistant(lang, ctx); }} label={c('aiTitle')} style={{ flex: 1, padding: 16, gap: 6, backgroundColor: colors.successBg, borderColor: colors.successBg, alignItems: 'center' }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' }}><G name="ion:logo-whatsapp" size={22} color="#fff" /></View>
            <Tx v="b" center style={{ color: colors.success, marginTop: 6 }}>{c('whatsapp')}</Tx>
            <Tx v="sm" center>{L('المساعد الآلي أولاً، ثم الفريق', 'The assistant first, then the team')}</Tx>
          </Card>
          {CONTACT.hotline ? (
            <Card testID="support-call" onPress={() => { tap(); callHotline().catch(() => {}); }} label={`${c('call')} ${c('hotline')} ${hotline}`} style={{ flex: 1, padding: 16, gap: 6, alignItems: 'center' }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' }}><G name="phone" size={22} /></View>
              <Tx v="b" center style={{ marginTop: 6 }}>{c('hotline')}</Tx>
              <Tx v="sm" center><Num>{hotline}</Num></Tx>
            </Card>
          ) : null}
        </View>

        {ASSISTANT ? (
          <Pressable testID="support-assistant" onPress={() => nav.navigate('Assistant')} accessibilityRole="button" accessibilityLabel={L('مساعد البركات', 'Barakat assistant')}
            style={({ pressed }) => [{ backgroundColor: colors.red, borderRadius: 14, padding: 16, flexDirection: row, alignItems: 'center', gap: 12, opacity: pressed ? 0.9 : 1 }]}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><G name="bot" size={24} color={colors.red} /></View>
            <View style={{ flex: 1 }}>
              <Tx v="b" style={{ color: '#fff' }}>{L('مساعد البركات', 'Barakat assistant')}</Tx>
              <Tx v="sm" style={{ color: 'rgba(255,255,255,0.88)' }}>{L('مساعد آلي داخل التطبيق: حجز، فروع، طلبات', 'Automated help in the app: booking, branches, orders')}</Tx>
            </View>
            <G name="chev" size={20} color="#fff" />
          </Pressable>
        ) : null}

        <List style={{ marginHorizontal: 0 }}>
          <Row icon="box" title={L('أين طلبي؟', 'Where is my order?')} sub={L('برقم الجوال أو رقم الطلب', 'By mobile or order number')} onPress={() => nav.navigate('OrderTrack', params.order ? { order: params.order } : undefined)} testID="support-track" />
          <Row icon="doc" title={L('إرسال الوصفة الطبية', 'Send my prescription')} onPress={() => nav.navigate('Prescription')} />
          <Row icon="refresh" title={L('استبدال أو استرجاع', 'Exchange or return')} sub={L(`خلال ${policy.returnDays} أيام`, `Within ${policy.returnDays} days`)} onPress={() => { void whatsapp(L('أرغب باستبدال أو استرجاع طلب', 'I would like to exchange or return an order')); }} />
          <Row icon="glasses" title={L('صيانة النظارة', 'Frame repair')} sub={hasBranches() ? L('في أي فرع', 'In any branch') : undefined} onPress={() => (hasBranches() ? nav.navigate('Branches') : void whatsapp(L('أرغب بصيانة نظارتي', 'I would like my glasses repaired')))} />
          {hasBranches() ? <Row icon="eye" title={L('حجز فحص النظر', 'Book an eye test')} onPress={() => nav.navigate('Booking')} /> : null}
          {feature('insurance') ? <Row icon="shield" title={c('insTitle')} onPress={() => nav.navigate('Insurance')} /> : null}
          {hasBranches() ? <Row icon="pin" title={c('branchesTitle')} onPress={() => nav.navigate('Branches')} /> : null}
          <Row icon="star" title={c('rateTitle')} onPress={() => { openRateUs(lang); }} />
          <Row icon="chat" title={c('emailTitle')} sub={CONTACT.email} onPress={() => { emailUs(c('emailSubject')).catch(() => {}); }} />
        </List>

        <Tx v="h3" style={{ marginTop: 12 }}>{L('أسئلة شائعة', 'Frequently asked questions')}</Tx>
        <List style={{ marginHorizontal: 0 }}>
          {faqs.map(([q, a], i) => (
            <Pressable key={q} onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button" accessibilityState={{ expanded: open === i }} accessibilityLabel={q}
              style={{ paddingHorizontal: 16, paddingVertical: 14, gap: 6 }}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
                <Tx v="b" style={{ flex: 1 }}>{q}</Tx>
                <View style={{ transform: [{ rotate: open === i ? '180deg' : '0deg' }] }}><G name="down" size={18} color={colors.muted} /></View>
              </View>
              {open === i ? <Tx v="sm">{a}</Tx> : null}
            </Pressable>
          ))}
          <Row icon="info" title={c('faqTitle')} sub={L('كل الأسئلة على موقعنا', 'All questions on our website')} onPress={() => { openFaqs(lang); }} />
        </List>
        <Tx v="sm" center style={{ fontFamily: font.regular }}>{L('ساعات خدمة العملاء: ', 'Customer care hours: ')}{hoursText(lang)}</Tx>
      </ScrollView>
    </View>
  );
}
