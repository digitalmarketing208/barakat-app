// Account tab "المزيد / More" (design app 35): header with the bell, the customer card, then Tools, My orders and
// Barakat Optical lists. Every row the old More screen had is kept (behind the same flags).
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font } from '../theme';
import { loadLastOrder } from '../central/lastOrder';
import { OfflineCatalogCard } from '../catalog-offline/OfflineCatalogCard';
import { useI18n } from '../i18n';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { whatsapp } from '../links';
import { ASSISTANT, CONTACT, HEARING, PHOTO_SEARCH, SITE, TRYON_TEST, feature, showAdman, showGame, showInsuranceCheck, showInsuranceGuide, showPaidPlans } from '../config';
import { branchesOf, hasBranches } from '../branches';
import { policy } from '../kit/policy';
import { useMyFit } from '../features/fit/store';
import type { RootParams } from '../types';
import { useL } from '../account/kit';
import { useDir } from '../discovery/dir';
import { FocusedStatusBar } from '../ui';
import { useAccount } from '../ui/new-c/preview';
import { Avatar, Card, G, IconBtn, Label, List, Num, Row, Tx } from '../ui/new-c/kit';

const SIZE: Record<string, string> = { narrow: 'S', medium: 'M', wide: 'L' };

export default function MoreScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { t, lang } = useI18n();
  const { row } = useDir();
  const insets = useSafeAreaInsets();
  const L = useL();
  const auth = useAccount();
  const fit = useMyFit();
  const signedIn = auth.status === 'signedIn';
  const name = auth.profile ? auth.profile.firstName || auth.profile.displayName : '';
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => { let alive = true; void loadLastOrder().then((x) => { if (alive && x) setLast(x.order); }); return () => { alive = false; }; }, []);
  const latest = (signedIn ? auth.profile?.orders[0]?.name : undefined) ?? (last ? `#${last.replace('#', '')}` : null);
  const branchCount = hasBranches() ? branchesOf('optical').length : 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top }}>
        <FocusedStatusBar style="dark" />
        <View style={{ height: 56, flexDirection: row, alignItems: 'center', paddingHorizontal: 6 }}>
          <View style={{ width: 44 }} />
          <Tx v="h3" center style={{ flex: 1 }}>{L('المزيد', 'More')}</Tx>
          <IconBtn testID="more-bell" name="bell" label={L('التذكيرات', 'Reminders')} onPress={() => nav.navigate('Me', { page: 'reminders' })} />
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          <Card testID="account-row" onPress={() => nav.navigate(signedIn ? 'Account' : 'SignIn')} label={signedIn ? name : L('سجّل دخولك', 'Sign in')}
            style={{ padding: 16, flexDirection: row, alignItems: 'center', gap: 12 }}>
            {signedIn ? <Avatar name={name} size={48} /> : (
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' }}><G name="user" size={24} /></View>
            )}
            <View style={{ flex: 1 }}>
              <Tx v="b" numberOfLines={1}>{signedIn ? name || L('حسابي', 'My account') : L('سجّل دخولك أو أنشئ حساباً', 'Sign in or create an account')}</Tx>
              <Tx v="sm" numberOfLines={1}>{L('طلباتي، وصفاتي وعناويني', 'Orders, prescriptions and addresses')}</Tx>
            </View>
            <G name="chev" size={20} color={colors.line2} />
          </Card>
        </View>

        <Label>{L('أدوات', 'Tools')}</Label>
        <List>
          {ASSISTANT ? <Row testID="more-assistant" icon="bot" title={L('مساعد البركات', 'Barakat assistant')} sub={L('مساعد آلي للحجز، الفروع، الطلبات والعدسات', 'Automated help for booking, branches, orders and lenses')} onPress={() => nav.navigate('Assistant')} /> : null}
          {PHOTO_SEARCH ? <Row icon="cam" title={L('ابحث بالصورة', 'Search by photo')} sub={L('صوّر نظارة أعجبتك ونعرض لك الأقرب لها', 'Photograph a frame you like, we show the closest')} onPress={() => nav.navigate('PhotoSearch')} /> : null}
          <Row icon="upload" title={L('ارفع وصفتك', 'Upload your prescription')} onPress={() => nav.navigate('Prescription')} />
          <Row icon="doc" title={L('وصفاتي الطبية', 'My prescriptions')} onPress={() => nav.navigate('Me', { page: 'prescriptions' })} testID="more-rx" />
          <Row icon="ruler" title={L('اعرف مقاسك', 'Find your size')} sub={fit?.size ? L(`مقاسك المحفوظ: ${SIZE[fit.size]}`, `Your saved size: ${SIZE[fit.size]}`) : L('ابحث بأرقام نظارتك الحالية', 'Search by your current frame numbers')} onPress={() => nav.navigate('SizeFinder')} />
          <Row icon="tune" title={L('ساعدني أختار نظارة', 'Help me choose a frame')} onPress={() => nav.navigate('Finder')} />
          <Row icon="glasses" title={L('دليل العدسات', 'Lens guide')} onPress={() => nav.navigate('LensGuide')} />
          {feature('insurance') && showInsuranceCheck ? <Row icon="shield" title={L('التحقق من التأمين', 'Insurance check')} onPress={() => nav.navigate('Insurance')} /> : null}
          {showInsuranceGuide && feature('insurance') ? <Row icon="shield" title={L('دليل استخدام التأمين', 'Using your insurance')} onPress={() => nav.navigate('InsuranceGuide')} /> : null}
        </List>

        <Label>{L('طلباتي', 'My orders')}</Label>
        <List>
          <Row testID="more-orders" icon="box" title={L('تتبّع الطلب', 'Track an order')} sub={latest ? <Tx v="sm">{L('آخر طلب', 'Latest order')} <Num>{latest}</Num></Tx> : undefined}
            onPress={() => nav.navigate('OrderTrack', latest ? { order: latest.replace('#', '') } : undefined)} />
          {signedIn ? <Row icon="box" title={L('كل طلباتي', 'All my orders')} onPress={() => nav.navigate('Me', { page: 'orders' })} /> : null}
          <Row icon="heart" title={t('wishlist')} onPress={() => nav.navigate('Wishlist')} />
          <Row icon="refresh" title={L('الإرجاع والاسترداد', 'Returns and refunds')} sub={L(`خلال ${policy.returnDays} أيام من الاستلام`, `Within ${policy.returnDays} days of delivery`)} onPress={() => nav.navigate('Legal', { doc: 'terms' })} />
          <Row testID="more-reminders" icon="bell" title={L('تذكيرات صحة العين', 'Eye-health reminders')} onPress={() => nav.navigate('Me', { page: 'reminders' })} />
        </List>

        {feature('rewards') || (showGame && feature('rewards')) || showAdman ? (<>
          <Label>{L('المكافآت والعروض', 'Rewards and offers')}</Label>
          <List>
            {feature('rewards') ? <Row testID="more-rewards" icon="gift" title={L('مكافآت البركات', 'Barakat Rewards')} sub={showPaidPlans ? L('نقاطك، بطاقة العضوية وباقات بلس وماكس', 'Points, member card and Plus / Max plans') : L('نقاطك وبطاقة العضوية', 'Your points and member card')} onPress={() => nav.navigate('Rewards')} /> : null}
            {feature('rewards') && showPaidPlans ? <Row icon="star" title={L('باقات بركات بلس وماكس', 'Barakat Plus / Max')} onPress={() => nav.navigate('Plans')} /> : null}
            {showGame && feature('rewards') ? <Row testID="more-game-merge" icon="spark" title={L('ادمج البركات', 'Barakat Merge')} sub={L('ادمج نظارات علاماتنا لين توصل سيلفي', 'Merge our frames all the way to Selfie')} onPress={() => nav.navigate('Game')} /> : null}
            {showGame && feature('rewards') ? <Row testID="more-game-lens" icon="glasses" title={L('وش عدسته؟', 'Lens Rush')} sub={L('شوف بعيون الزبون واختر له العدسة الصح', 'See through their eyes, pick the right lens')} onPress={() => nav.navigate('LensGame')} /> : null}
            {showAdman ? <Row icon="shield" title={L('البركات أضمن', 'Barakat Adman')} onPress={() => nav.navigate('Adman')} /> : null}
          </List>
        </>) : null}

        <Label>{L('نظارات البركات', 'Barakat Optical')}</Label>
        <List>
          {hasBranches() ? <Row icon="pin" title={L('الفروع', 'Branches')} sub={branchCount ? L(`${branchCount} فرعاً`, `${branchCount} branches`) : undefined} onPress={() => nav.navigate('Branches')} /> : null}
          {hasBranches() ? <Row icon="cal" title={t('bookExam')} onPress={() => nav.navigate('Booking')} /> : null}
          {hasBranches() ? <Row testID="more-try-in-branch" icon="store" title={L('جرّبها في الفرع', 'Try it in branch')} onPress={() => nav.navigate('TryInBranch')} /> : null}
          <Row icon="doc" title={L('المدونة', 'Blog')} onPress={() => { Linking.openURL(`${SITE.base}/blogs/news`).catch(() => {}); }} />
          <Row icon="ion:logo-whatsapp" title={L('الدعم وواتساب', 'Support and WhatsApp')} sub={<Tx v="sm"><Num>{CONTACT.hotlineDisplay || '800 124 8882'}</Num></Tx>} onPress={() => nav.navigate('Support')} testID="more-support" />
          <Row icon="star" title={L('قيّم التطبيق', 'Rate the app')} onPress={() => nav.navigate('RateUs')} />
          <Row icon="lock" title={L('الشروط والخصوصية', 'Terms and privacy')} onPress={() => nav.navigate('Legal', { doc: 'privacy' })} />
          {HEARING ? <Row icon="ear" title={t('hearing')} onPress={() => Linking.openURL('https://linktr.ee/barakatha')} /> : null}
          <Row testID="account-language" icon="globe" title={L('اللغة والدولة', 'Language and country')} value={lang === 'ar' ? 'English' : 'العربية'} onPress={() => nav.navigate('Me', { page: 'settings' })} />
          {!signedIn ? <Row icon="trash" title={L('حذف حسابي وبياناتي', 'Delete my account and data')} onPress={() => Alert.alert(L('حذف الحساب', 'Delete account'), L('سنفتح محادثة مع خدمة العملاء لتأكيد الحذف', 'We will open a chat with customer care to confirm deletion'), [
            { text: L('إلغاء', 'Cancel'), style: 'cancel' },
            { text: L('متابعة', 'Continue'), style: 'destructive', onPress: () => { void whatsapp(L('أرغب بحذف حسابي وبياناتي من تطبيق نظارات البركات', 'I would like to delete my Barakat Optical app account and data')); } },
          ])} /> : null}
        </List>
        {feature('offlineCatalog') ? <View style={{ paddingHorizontal: 16, marginTop: 16 }}><OfflineCatalogCard /></View> : null}
        <Tx v="sm" center style={{ marginTop: 16, fontSize: 12 }}>{t('about')} · {t('version')} {Constants.expoConfig?.version ?? ''}{Updates.updateId ? ' · ' + Updates.updateId.slice(0, 8) : ''}</Tx>
        {TRYON_TEST ? (
          <Pressable testID="tryon-test-label" onLongPress={() => nav.navigate('TryOnTest')} delayLongPress={800} accessibilityRole="text">
            <Tx v="sm" center style={{ color: colors.red, fontFamily: font.bold, marginTop: 4 }}>Try-on test build</Tx>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}
