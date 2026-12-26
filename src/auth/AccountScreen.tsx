// Account home (design acct 02): greeting, the order on its way, four shortcuts, then the account lists.
// Sign-in state, refresh, biometric lock and sign-out are unchanged; the detail pages live in the "Me" route.
import { CONTACT, feature, showInsuranceGuide } from '../config';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { useI18n } from '../i18n';
import { useWishlist } from '../store';
import { useMyFit } from '../features/fit/store';
import { activeCountry, countryName } from '../country';
import { useDir } from '../discovery/dir';
import { useL } from '../account/kit';
import { FocusedStatusBar } from '../ui';
import { useAccount } from '../ui/new-c/preview';
import { Avatar, Bar, Btn, Card, G, IconBtn, List, Num, Prog, Row, Tag, Tx, EmptyState } from '../ui/new-c/kit';
import { OrderMeta, Thumb, orderGroup, orderProgress, orderTag, fmtDay } from '../ui/new-c/orders';
import { useAuthNav } from './kit';
import { useAuthStrings } from './strings';

const SIZE: Record<string, [string, string]> = { narrow: ['S', 'S'], medium: ['M', 'M'], wide: ['L', 'L'] };

export default function AccountScreen() {
  const nav = useAuthNav();
  const insets = useSafeAreaInsets();
  const { lang } = useI18n();
  const { row, end } = useDir();
  const L = useL();
  const s = useAuthStrings();
  const { status, profile, offline, locked, unlock, reload, signOut } = useAccount();
  const { wishlist } = useWishlist();
  const fit = useMyFit();
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const asked = useRef(false);

  useEffect(() => { if (status === 'signedOut') nav.replace('SignIn'); }, [status, nav]);
  useEffect(() => {
    if (status === 'signedIn' && locked && !asked.current) { asked.current = true; void unlock(); }
  }, [status, locked, unlock]);
  useEffect(() => { if (status === 'signedIn' && !profile && !locked) void reload(); }, [status, profile, locked, reload]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await reload(); } finally { setRefreshing(false); }
  }, [reload]);

  const confirmSignOut = () => Alert.alert(s('signOutQ'), undefined, [
    { text: s('cancel'), style: 'cancel' },
    { text: s('signOut'), style: 'destructive', onPress: () => { setSigningOut(true); void signOut().finally(() => setSigningOut(false)); } },
  ]);

  const center = (children: React.ReactNode) => (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Bar title={s('account')} onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Tabs', { screen: 'Home' }))} />
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 16 }}>{children}</View>
    </View>
  );

  if (status !== 'signedIn') return center(<ActivityIndicator color={colors.red} />);
  if (locked) {
    return center(
      <EmptyState icon="lock" title={s('locked')} sub={s('lockedSub')} action={{ label: s('unlock'), onPress: () => { void unlock(); } }}>
        <Btn title={s('signOut')} kind="line" onPress={confirmSignOut} loading={signingOut} style={{ alignSelf: 'stretch', marginTop: 12 }} />
      </EmptyState>,
    );
  }
  if (!profile) {
    return center(
      <EmptyState icon="wifi" title={L('لا يوجد اتصال بالإنترنت', 'No internet connection')} sub={s('errNetwork')} action={{ label: s('retry'), icon: 'refresh', onPress: () => { void onRefresh(); } }}>
        <Btn title={s('signOut')} kind="line" onPress={confirmSignOut} loading={signingOut} style={{ alignSelf: 'stretch', marginTop: 12 }} />
      </EmptyState>,
    );
  }

  const name = profile.firstName || profile.displayName;
  const live = profile.orders.find((o) => orderGroup(o) === 'open');
  const tag = live ? orderTag(live, L) : null;
  const tiles: { icon: 'box' | 'heart' | 'doc' | 'ruler'; label: string; badge?: number; go: () => void; id: string }[] = [
    { id: 'orders', icon: 'box', label: L('طلباتي', 'Orders'), go: () => nav.navigate('Me', { page: 'orders' }) },
    { id: 'wishlist', icon: 'heart', label: L('المفضلة', 'Wishlist'), badge: wishlist.length, go: () => nav.navigate('Wishlist') },
    { id: 'rx', icon: 'doc', label: L('وصفاتي', 'Prescriptions'), go: () => nav.navigate('Me', { page: 'prescriptions' }) },
    { id: 'size', icon: 'ruler', label: fit?.size ? L(`مقاسي ${SIZE[fit.size][0]}`, `My size ${SIZE[fit.size][1]}`) : L('مقاسي', 'My size'), go: () => nav.navigate('SizeFinder') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FocusedStatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.red} colors={[colors.red]} />}>
        <View style={{ paddingHorizontal: 16 }}>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
            {nav.canGoBack() ? <IconBtn name="back" label={s('back')} onPress={() => nav.goBack()} testID="header-back" /> : null}
            <Avatar name={name} />
            <View style={{ flex: 1 }}>
              <Tx v="h2" numberOfLines={1}>{L(`أهلاً ${name}`, `Hello ${name}`)}</Tx>
              <Tx v="sm" numberOfLines={1}><Num>{profile.phone || profile.email}</Num></Tx>
            </View>
            <IconBtn name="bell" line label={L('التذكيرات', 'Reminders')} onPress={() => nav.navigate('Me', { page: 'reminders' })} testID="account-bell" />
          </View>
          {offline ? <View style={{ marginTop: 12 }}><Tag label={s('offline')} tone="warn" /></View> : null}

          {live && tag ? (
            <Card lift testID="account-live-order" style={{ marginTop: 16, padding: 16 }} onPress={() => nav.navigate('OrderTrack', { order: live.name.replace('#', '') })}
              label={L('طلبك في الطريق', 'Your order is on the way')}>
              <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between' }}>
                <Tx v="b">{tag.tone === 'ok' ? L('طلبك في الطريق', 'Your order is on the way') : L('طلبك قيد التنفيذ', 'Your order is in progress')}</Tx>
                <Tag label={tag.label} tone={tag.tone} />
              </View>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 12, marginTop: 12 }}>
                <Thumb o={live} />
                <View style={{ flex: 1 }}>
                  <OrderMeta o={live} lang={lang} extra={fmtDay(live.processedAt, lang, false)} />
                  <Prog value={orderProgress(live)} style={{ marginTop: 8 }} />
                </View>
                <G name="chev" size={20} color={colors.muted} />
              </View>
            </Card>
          ) : null}

          <View style={{ flexDirection: row, gap: 8, marginTop: 12 }}>
            {tiles.map((t) => (
              <Card key={t.id} testID={`account-tile-${t.id}`} onPress={t.go} label={t.label} style={{ flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 4, gap: 6 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' }}><G name={t.icon} size={22} /></View>
                <Tx v="b" center numberOfLines={1} style={{ fontSize: 12.5, lineHeight: 18 }}>{t.label}</Tx>
                {t.badge ? (
                  <View style={{ position: 'absolute', top: 8, ...end(18), minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.red, borderWidth: 1.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                    <Tx v="mi" style={{ color: '#fff', fontSize: 10.5 }}>{t.badge}</Tx>
                  </View>
                ) : null}
              </Card>
            ))}
          </View>
        </View>

        <List style={{ marginTop: 16 }}>
          <Row icon="box" title={L('طلباتي', 'My orders')} sub={profile.orders.length ? L(`${profile.orders.length} طلبات`, `${profile.orders.length} orders`) : s('noOrders')} onPress={() => nav.navigate('Me', { page: 'orders' })} testID="account-orders" />
          <Row icon="cal" title={L('حجوزاتي', 'My bookings')} sub={L('فحص النظر المجاني في الفروع', 'Free eye test in our branches')} onPress={() => nav.navigate('Booking')} />
          <Row icon="pin" title={L('عناويني', 'Addresses')} sub={profile.addresses.length ? `${profile.addresses.length}` : undefined} onPress={() => nav.navigate('Me', { page: 'addresses' })} testID="account-addresses" />
        </List>

        <List style={{ marginTop: 12 }}>
          {feature('rewards') ? <Row icon="gift" title={L('مكافآت البركات', 'Barakat Rewards')} onPress={() => nav.navigate('Rewards')} testID="account-rewards" /> : null}
          {showInsuranceGuide && feature('insurance') ? <Row icon="shield" title={L('دليل التأمين', 'Insurance guide')} onPress={() => nav.navigate('InsuranceGuide')} /> : null}
          <Row icon="ion:logo-whatsapp" title={L('المساعدة وواتساب', 'Help and WhatsApp')} sub={<Tx v="sm"><Num>{CONTACT.hotlineDisplay || '800 124 8882'}</Num></Tx>} onPress={() => nav.navigate('Support')} />
          <Row icon="tune" title={L('الإعدادات', 'Settings')} sub={`${lang === 'ar' ? 'العربية' : 'English'} · ${countryName(activeCountry(), lang)}`} onPress={() => nav.navigate('Me', { page: 'settings' })} testID="account-settings" />
        </List>
      </ScrollView>
    </View>
  );
}
