import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '../kit/Ion';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { border, colors, font, radius, shadow } from '../theme';
import { AccountRow, useAuth } from '../auth';
import { loadLastOrder } from '../central/lastOrder';
import { OfflineCatalogCard } from '../catalog-offline/OfflineCatalogCard';
import { useI18n } from '../i18n';
import { AppBar, FocusedStatusBar, IconButton, T } from '../ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { whatsapp } from '../links';
import { ASSISTANT, HEARING, PHOTO_SEARCH, CONTACT, SITE, TRYON_TEST, feature, multiCountry, showAdman, showGame, showInsuranceCheck, showInsuranceGuide, showPaidPlans } from '../config';
import { hasBranches } from '../branches';
import { activeCountry, countryFlag, countryName } from '../country';
import { askCountry } from '../country/CountryPicker';
import type { RootParams } from '../types';
import { EyeHealthHub } from '../account/EyeHealthHub';
import { onBrand, onBrandSoft, useL } from '../account/kit';

type Icon = keyof typeof Ionicons.glyphMap;

function Row({ icon, title, sub, onPress, right, alone, testID }: { icon: Icon; title: string; sub?: string; onPress?: () => void; right?: React.ReactNode; alone?: boolean; testID?: string }) {
  const { row, rtl } = useI18n();
  return (
    <Pressable testID={testID} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={sub ? `${title}, ${sub}` : title}
      style={({ pressed }) => [s.row, alone && [s.alone, border], { flexDirection: row }, pressed && { backgroundColor: colors.surfaceAlt }]}>
      <View style={s.ic}><Ionicons name={icon} size={20} color={colors.text} /></View>
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: font.bold }}>{title}</T>
        {sub ? <T style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{sub}</T> : null}
      </View>
      {right ?? (onPress ? <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.muted} /> : null)}
    </Pressable>
  );
}

function Group({ title }: { title: string }) {
  return <T style={{ fontFamily: font.black, fontSize: 16, color: colors.text, marginTop: 10, marginHorizontal: 4 }} accessibilityRole="header">{title}</T>;
}

/** One card per section: rows share a card and are split by hairlines (rows hidden by a feature flag leave no gap). */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const items = React.Children.toArray(children).filter(Boolean);
  if (!items.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Group title={title} />
      <View style={[s.card, border]}>
        {items.map((c, i) => (
          <React.Fragment key={i}>
            {i > 0 ? <View style={s.sep} /> : null}
            {c}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

/** Latest order shortcut: a signed-in customer's newest order, else the last order tracked on this device. */
function LatestOrder({ onOpen }: { onOpen: (order: string) => void }) {
  const { row, rtl } = useI18n();
  const L = useL();
  const auth = useAuth();
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => { let alive = true; void loadLastOrder().then((x) => { if (alive && x) setLast(x.order); }); return () => { alive = false; }; }, []);
  const own = auth.status === 'signedIn' ? auth.profile?.orders[0]?.name : undefined;
  const name = own ?? (last ? `#${last.replace('#', '')}` : null);
  if (!name) return null;
  return (
    <Pressable testID="latest-order" onPress={() => onOpen(name.replace('#', ''))} accessibilityRole="button" accessibilityLabel={`${L('آخر طلب', 'Latest order')} ${name}`}
      style={[s.latest, border, { flexDirection: row }]}>
      <View style={s.ic}><Ionicons name="cube-outline" size={20} color={colors.text} /></View>
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: font.bold }}>{L('آخر طلب', 'Latest order')} {'\u200E' + name}</T>
        <T style={{ color: colors.muted, fontSize: 12 }}>{L('تتبّع حالة طلبك', 'Track your order status')}</T>
      </View>
      <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.muted} />
    </Pressable>
  );
}

export default function MoreScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { t, row, rtl, lang, setLang } = useI18n();
  const insets = useSafeAreaInsets();
  const L = useL();
  const { status } = useAuth();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Pinned above the scroll so content never runs under the status bar with light icons. */}
      <View style={{ paddingTop: insets.top }}><FocusedStatusBar style="dark" /><AppBar title={L('المزيد', 'More')} right={<IconButton name="heart" label={L('المفضلة', 'Wishlist')} onPress={() => nav.navigate('Wishlist')} />} /></View>
      {/* Tab screen: the tab bar already clears the system navigation bar, so no bottom inset here. */}
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={{ padding: 16, gap: 12 }}>
          <AccountRow />
          {feature('offlineCatalog') ? <OfflineCatalogCard /> : null}
          <LatestOrder onOpen={(order) => nav.navigate('OrderTrack', { order })} />

          {ASSISTANT ? <Row testID="more-assistant" icon="chatbubble-ellipses-outline" title={L('مساعد البركات', 'Barakat assistant')} sub={L('مساعد آلي يجيبك في أي وقت، ويحوّلك لموظف عند الحاجة', 'Automated help any time, a person when you need one')} onPress={() => nav.navigate('Assistant')} alone /> : null}
          {PHOTO_SEARCH ? <Row icon="camera-outline" title={L('ابحث بالصورة', 'Search by photo')} sub={L('صوّر نظارة أعجبتك ونعرض الأقرب لها', 'Photograph a frame you like, we show the closest')} onPress={() => nav.navigate('PhotoSearch')} alone /> : null}

          <Section title={L('طلباتي', 'My orders')}>
          <Row testID="more-orders" icon="cube-outline" title={t('orderTrack')} sub={t('orderTrackSub')} onPress={() => nav.navigate('OrderTrack')} />
          <Row icon="heart-outline" title={t('wishlist')} onPress={() => nav.navigate('Wishlist')} />
          </Section>

          <Section title={L('عدساتي ووصفاتي', 'My lenses and prescriptions')}>
          <Row icon="document-text-outline" title={t('uploadRx')} sub={t('uploadRxSub')} onPress={() => nav.navigate('Prescription')} />
          <Row icon="sparkles-outline" title={t('smartFinder')} sub={t('smartFinderSub')} onPress={() => nav.navigate('Finder')} />
          <Row icon="book-outline" title={t('lensGuide')} sub={t('lensGuideSub')} onPress={() => nav.navigate('LensGuide')} />
          </Section>

          {feature('rewards') ? <>
          <Group title={L('المكافآت', 'Rewards')} />
          <Pressable testID="more-rewards" onPress={() => nav.navigate('Rewards')} accessibilityRole="button" accessibilityLabel={L('مكافآت البركات', 'Barakat Rewards')}
            style={[{ borderRadius: radius.lg, overflow: 'hidden' }, shadow]}>
            <LinearGradient colors={[colors.black, colors.text]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.hero, { flexDirection: row }]}>
              <View style={s.heroIc}><Ionicons name="gift" size={26} color={colors.black} /></View>
              <View style={{ flex: 1 }}>
                <T style={{ color: onBrand, fontFamily: font.black, fontSize: 18 }}>{L('مكافآت البركات', 'Barakat Rewards')}</T>
                <T style={{ color: onBrandSoft, fontSize: 12, marginTop: 2 }}>{showPaidPlans ? L('نقاطك، بطاقة العضوية وباقات بلس وماكس', 'Your points, member card and Plus / Max plans') : L('نقاطك وبطاقة العضوية', 'Your points and member card')}</T>
              </View>
              <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.gold} />
            </LinearGradient>
            <View style={{ height: 3, backgroundColor: colors.gold }} />
          </Pressable>
          {showPaidPlans ? <Row icon="diamond-outline" title={L('باقات بركات بلس وماكس', 'Barakat Plus / Max')} sub={L('اشتراكات سنوية بمزايا حصرية', 'Annual plans with exclusive perks')} onPress={() => nav.navigate('Plans')} alone /> : null}</> : null}

          {showGame && feature('rewards') ? (
            <Section title={L('الألعاب', 'Games')}>
              <Row testID="more-game-merge" icon="game-controller-outline" title={L('ادمج البركات', 'Barakat Merge')} sub={L('ادمج نظارات علاماتنا لين توصل سيلفي', 'Merge our frames all the way to Selfie')} onPress={() => nav.navigate('Game')} />
              <Row testID="more-game-lens" icon="glasses-outline" title={L('وش عدسته؟', 'Lens Rush')} sub={L('شوف بعيون الزبون واختر له العدسة الصح', 'See through their eyes, pick the right lens')} onPress={() => nav.navigate('LensGame')} />
            </Section>
          ) : null}

          <Section title={L('الفروع والحجز', 'Branches and booking')}>
          {hasBranches() ? <Row icon="calendar-outline" title={t('bookExam')} sub={t('bookExamSub')} onPress={() => nav.navigate('Booking')} /> : null}
          {hasBranches() ? <Row icon="location-outline" title={L('فروعنا', 'Our branches')} onPress={() => nav.navigate('Branches')} /> : null}
          {hasBranches() ? <Row testID="more-try-in-branch" icon="storefront-outline" title={L('جرّبها في الفرع', 'Try it in branch')} sub={L('موديلات الفروع الأكثر مبيعاً، احجزها وجرّبها', 'Branch best sellers: reserve and try')} onPress={() => nav.navigate('TryInBranch')} /> : null}
          {feature('insurance') && showInsuranceCheck ? <Row icon="shield-checkmark-outline" title={L('التحقق من التأمين', 'Insurance check')} sub={L('اعرف تغطية تأمينك للنظارات', 'Check your eyewear insurance cover')} onPress={() => nav.navigate('Insurance')} /> : null}
          {showInsuranceGuide && feature('insurance') ? <Row icon="book-outline" title={L('دليل استخدام التأمين', 'Using your insurance')} sub={L('خطوات الاستفادة من تأمينك', 'Steps to use your insurance')} onPress={() => nav.navigate('InsuranceGuide')} /> : null}
          <Row icon="resize-outline" title={L('مقاس الإطار', 'Frame size finder')} sub={L('ابحث بأرقام نظارتك الحالية', 'Search by your current frame numbers')} onPress={() => nav.navigate('SizeFinder')} />
          {showAdman && <Row icon="ribbon-outline" title={L('البركات أضمن', 'Barakat Adman')} sub={L('خصومات تصل إلى 75%', 'Discounts up to 75%')} onPress={() => nav.navigate('Adman')} />}
          </Section>

          <Group title={L('صحة العين', 'Eye health')} />
          <EyeHealthHub onBook={() => (hasBranches() ? nav.navigate('Booking') : whatsapp(L('أرغب بحجز فحص نظر', 'I would like to book an eye test')))} />

          <Section title={L('المساعدة', 'Help')}>
          <Row icon="headset-outline" title={L('خدمة العملاء', 'Customer care')} sub={L('الخط الساخن والمساعد الذكي على واتساب', 'Hotline and WhatsApp AI assistant')} onPress={() => nav.navigate('Support')} />
          {CONTACT.hotline ? <Row icon="call-outline" title={L('الخط الساخن', 'Hotline')} sub={`\u2068${CONTACT.hotlineDisplay}\u2069`} onPress={() => Linking.openURL(`tel:${CONTACT.tollFree}`)} /> : null}
          <Row icon="logo-whatsapp" title={t('whatsapp')} sub={L('المساعد الذكي على الخط الساخن', 'AI assistant on the hotline')} onPress={() => whatsapp(L('مرحباً', 'Hello'))} />
          </Section>

          <Section title={L('الإعدادات', 'Settings')}>
          <Row testID="account-language" icon="language-outline" title={t('language')} onPress={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            right={<T style={{ fontFamily: font.bold, color: colors.text }}>{lang === 'ar' ? 'English' : 'العربية'}</T>} />
          {multiCountry() ? <Row icon="flag-outline" title={L('الدولة', 'Country')} onPress={() => askCountry(lang)}
            right={<T style={{ fontFamily: font.bold, color: colors.text }}>{`${countryFlag(activeCountry())} ${countryName(activeCountry(), lang)}`}</T>} /> : null}
          {HEARING && <Row icon="ear-outline" title={t('hearing')} sub={t('hearingSub')} onPress={() => Linking.openURL('https://linktr.ee/barakatha')} />}
          <Row icon="globe-outline" title={SITE.base.replace(/^https?:\/\//, '')} onPress={() => Linking.openURL(SITE.base)} />
          <Row icon="lock-closed-outline" title={L('سياسة الخصوصية', 'Privacy policy')} onPress={() => nav.navigate('Legal', { doc: 'privacy' })} />
          <Row icon="document-outline" title={L('الشروط والأحكام', 'Terms and conditions')} onPress={() => nav.navigate('Legal', { doc: 'terms' })} />
          <Row icon="trash-outline" title={L('حذف حسابي وبياناتي', 'Delete my account and data')} sub={L('نحذف بياناتك خلال 30 يوما', 'We delete your data within 30 days')}
            onPress={() => Alert.alert(L('حذف الحساب', 'Delete account'), L('سنفتح محادثة مع خدمة العملاء لتأكيد الحذف. للخروج من مكافآت البركات افتح صفحة المكافآت ثم مغادرة البرنامج', 'We will open a chat with customer care to confirm deletion. To leave Barakat Rewards, open Rewards and choose Leave program'), [
              { text: L('إلغاء', 'Cancel'), style: 'cancel' },
              { text: L('متابعة', 'Continue'), style: 'destructive', onPress: () => whatsapp(L('أرغب بحذف حسابي وبياناتي من تطبيق نظارات البركات', 'I would like to delete my Barakat Optical app account and data')) },
            ])} />
          </Section>
          <T style={{ textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 8 }}>{t('about')} · {t('version')} {Constants.expoConfig?.version ?? ''}{Updates.updateId ? ' · ' + Updates.updateId.slice(0, 8) : ''}</T>
          {TRYON_TEST ? (
            // test build only: long-press opens the hidden still-photo try-on test mode
            <Pressable testID="tryon-test-label" onLongPress={() => nav.navigate('TryOnTest')} delayLongPress={800} accessibilityRole="text">
              <T style={{ textAlign: 'center', color: colors.red, fontSize: 12, marginTop: 4, fontFamily: font.bold }}>Try-on test build</T>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden' },
  row: { backgroundColor: colors.card, minHeight: 60, paddingHorizontal: 14, paddingVertical: 12, alignItems: 'center', gap: 12 },
  alone: { borderRadius: radius.md },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginHorizontal: 14 },
  ic: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  latest: { backgroundColor: colors.card, minHeight: 60, borderRadius: radius.md, padding: 14, alignItems: 'center', gap: 12 },
  hero: { padding: 18, alignItems: 'center', gap: 14 },
  heroIc: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
});
