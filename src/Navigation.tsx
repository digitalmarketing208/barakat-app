import React from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, IconName } from './kit/Icon';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { notifTarget } from './account/notifRoute';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors, font } from './theme';
import { useI18n } from './i18n';
import type { RootParams, TabParams } from './types';
import HomeScreen from './screens/HomeScreen';
import ShopScreen from './screens/ShopScreen';
import TryOnScreen from './screens/TryOnScreen';
import BranchesScreen from './screens/BranchesScreen';
import MoreScreen from './screens/MoreScreen';
import ProductScreen from './screens/ProductScreen';
import CartScreen from './screens/CartScreen';
import WishlistScreen from './screens/WishlistScreen';
import FinderScreen from './screens/FinderScreen';
import PrescriptionScreen from './screens/PrescriptionScreen';
import BookingScreen from './screens/BookingScreen';
import InsuranceGuideScreen from './screens/InsuranceGuideScreen';
import LensGuideScreen from './screens/LensGuideScreen';
import { SignInScreen, AccountScreen } from './auth';
import SizeFinderScreen from './screens/SizeFinderScreen';
import AdmanScreen from './screens/AdmanScreen';
import PlansScreen from './screens/PlansScreen';
import RewardsRoute from './screens/RewardsRoute';
import GameScreen from './game/GameScreen';
import LensGameScreen from './lensgame/LensGameScreen';
import ReceiptScanScreen from './receipts/ReceiptScanScreen';
import { SpinScreen } from './spin';
import type { SpinResult } from './spin/api';
import { copyText } from './spin/client';
import { fmt, spinStrings } from './spin/strings';
import type { CodeResult } from './product/discount';
import { SupportScreen, OrderTrackScreen, InsuranceScreen, RateUsScreen } from './central';
import { LegalScreen } from './legal';
import TryOnTestScreen from './screens/TryOnTestScreen';
import LensTryOnScreen from './screens/LensTryOnScreen';
import DeleteAccountScreen from './account/DeleteAccountScreen';
import MeScreen from './ui/new-c/MeScreen';
import { linking } from './linking';
import { useStore } from './store';
import { registerPush, retryPendingUnregister, useNotificationTaps } from './push';
import { readToken } from './rewards/session';
import { ASSISTANT, LENS_TRYON, PHOTO_SEARCH, TRYON_TEST, feature, showGame, showInsuranceCheck, showSpin } from './config';
import TryInBranchScreen from './screens/TryInBranchScreen';
import AssistantScreen from './screens/AssistantScreen';
import PhotoSearchScreen from './screens/PhotoSearchScreen';
import { hasBranches } from './branches';
import { UnavailableScreen } from './country/Unavailable';

const Tab = createBottomTabNavigator<TabParams>();
const Stack = createNativeStackNavigator<RootParams>();

/**
 * Tab bar as designed (v2.6.0): Home · Shop · Eye test (raised red lens) · Cart (count badge) · Account.
 * Home, Shop and Account are tabs; Eye test and Cart open their own screens on top (they have their own flows).
 * Arabic reverses the order so Home sits on the right.
 */
function BarakatTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { t, rtl, lang } = useI18n();
  const { cart } = useStore();
  const root = useNavigation<NativeStackNavigationProp<RootParams>>();
  const count = cart?.totalQuantity ?? 0;
  const current = state.routes[state.index]?.name;
  const tab = (name: keyof TabParams) => () => {
    const r = state.routes.find((x) => x.name === name);
    if (!r) return;
    const e = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
    if (current !== name && !e.defaultPrevented) navigation.navigate(name);
  };
  const items: { id: string; label: string; icon: IconName; on?: boolean; press: () => void; mid?: boolean; badge?: number }[] = [
    { id: 'tab-home', label: t('tabHome'), icon: 'home', on: current === 'Home', press: tab('Home') },
    { id: 'tab-shop', label: t('tabShop'), icon: 'grid', on: current === 'Shop', press: tab('Shop') },
    ...(hasBranches() ? [{ id: 'tab-eyetest', label: lang === 'ar' ? 'فحص النظر' : 'Eye test', icon: 'eye' as IconName, mid: true, press: () => root.navigate('Booking') }] : []),
    { id: 'tab-cart', label: t('cart'), icon: 'bag', press: () => root.navigate('Cart'), badge: count },
    { id: 'tab-account', label: t('tabAccount'), icon: 'user', on: current === 'More', press: tab('More') },
  ];
  const list = rtl ? [...items].reverse() : items;
  return (
    <View style={[s.bar, { paddingBottom: insets.bottom, height: 64 + insets.bottom }]}>
      {list.map((it) => {
        const c = it.mid ? colors.ink : it.on ? colors.red : colors.muted;
        return (
          <Pressable key={it.id} testID={it.id} onPress={it.press} accessibilityRole="tab" accessibilityLabel={it.label} accessibilityState={{ selected: !!it.on }}
            style={[s.item, it.mid && { justifyContent: 'flex-end', paddingBottom: 9 }]}>
            {it.mid ? (
              <View style={s.fab}><Icon name="eye" size={28} color={colors.onBrand} /></View>
            ) : (
              <View>
                <Icon name={it.icon} size={24} color={c} />
                {it.badge ? <View testID="tab-cart-badge" style={s.badge}><Text style={s.badgeTxt}>{it.badge > 99 ? '99+' : it.badge}</Text></View> : null}
              </View>
            )}
            <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 11, lineHeight: 14, color: c }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Tabs() {
  const { t } = useI18n();
  return (
    // No `key` here: remounting on a language switch reset every tab (Shop filters, scroll position).
    <Tab.Navigator initialRouteName="Home" backBehavior="history" tabBar={(p) => <BarakatTabBar {...p} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: t('tabHome') }} />
      <Tab.Screen name="Shop" component={ShopScreen} options={{ title: t('tabShop') }} />
      <Tab.Screen name="More" component={MoreScreen} options={{ title: t('tabAccount') }} />
    </Tab.Navigator>
  );
}

const navRef = createNavigationContainerRef<RootParams>();
function openFromNotification(data: unknown) {
  const t = notifTarget(data);
  if (!t || !navRef.isReady()) return;
  if (t.name === 'Booking') navRef.navigate('Booking'); else navRef.navigate('Product', t.params);
}

/** Tells the user what happened to the code (Alert; window.alert on web, where RN Alert is a no-op). */
function notify(title: string, body: string, ok: string, then: () => void) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.alert === 'function') window.alert(`${title}\n${body}`);
    then();
    return;
  }
  Alert.alert(title, body, [{ text: ok, onPress: then }], { cancelable: true, onDismiss: then });
}

/**
 * Spin with "use in cart": the code goes onto the Shopify cart (with the prize's minimum order), then the cart opens.
 * A code is never lost silently: saved / min-order / offline codes stay pending in the store and the user is told;
 * a code Shopify rejects is copied so it can still be pasted at checkout.
 */
function SpinRoute() {
  const { applyDiscountCode } = useStore();
  const { lang } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const onApplyCode = React.useCallback(async (code: string, prize: SpinResult | null) => {
    const t = spinStrings[lang];
    const min = prize?.prize.min_order_sar;
    const open = () => nav.navigate('Cart');
    let res: CodeResult;
    try { res = await applyDiscountCode(code, min ? { minOrderSar: min } : undefined); } catch { res = { status: 'offline', code }; }
    const c = res.code || code;
    if (res.status === 'applied') { open(); return; }
    if (res.status === 'min_order') return notify(t.codeSavedTitle, fmt(t.codeMinOrderBody, { c, m: min ?? '' }), t.ok, open);
    if (res.status === 'saved') return notify(t.codeSavedTitle, fmt(t.codeSavedBody, { c }), t.ok, open);
    if (res.status === 'offline') return notify(t.codeSavedTitle, fmt(t.codeOfflineBody, { c }), t.ok, open);
    await copyText(c);
    return notify(t.yourCode, fmt(t.codeFailedBody, { c }), t.ok, open);
  }, [applyDiscountCode, lang, nav]);
  return <SpinScreen onApplyCode={(code, prize) => { void onApplyCode(code, prize); }} />;
}

export default function Navigation() {
  const { rtl, lang } = useI18n();
  // Dec-sprint pushes carry data.screen (+ handle); v2.2 pushes carry data.url (barakat://). Both are handled.
  React.useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => openFromNotification(r.notification.request.content.data));
    Notifications.getLastNotificationResponseAsync().then((r) => { if (r) setTimeout(() => openFromNotification(r.notification.request.content.data), 600); }).catch(() => {});
    return () => sub.remove();
  }, []);
  // Push: register only when the member already has a Rewards session (asked after first value, not at launch).
  // The queued sign-out unregister (if any) runs first, so it can never delete the registration made right after it.
  React.useEffect(() => {
    if (!feature('rewards')) return; // push registration rides on the Saudi Rewards session
    retryPendingUnregister().then(readToken).then((t) => { if (t) void registerPush(lang === 'ar' ? 'ar' : 'en'); }).catch(() => {});
  }, [lang]);
  useNotificationTaps((url) => { Linking.openURL(url).catch(() => {}); });
  return (
    <NavigationContainer ref={navRef} linking={linking} theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.bg, primary: colors.red } }}>
      {/* iOS swipe-back always comes from the left edge, which is wrong in RTL: disable it in Arabic (header back buttons stay). */}
      <Stack.Navigator screenOptions={{ headerShown: false, animation: rtl ? 'slide_from_left' : 'slide_from_right', gestureEnabled: !(rtl && Platform.OS === 'ios') }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Product" component={ProductScreen} />
        <Stack.Screen name="TryOn" component={TryOnScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Branches" component={hasBranches() ? BranchesScreen : UnavailableScreen} />
        <Stack.Screen name="Cart" component={CartScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Wishlist" component={WishlistScreen} />
        <Stack.Screen name="Finder" component={FinderScreen} />
        <Stack.Screen name="Prescription" component={PrescriptionScreen} />
        <Stack.Screen name="Booking" component={hasBranches() ? BookingScreen : UnavailableScreen} />
        <Stack.Screen name="LensGuide" component={LensGuideScreen} />
        <Stack.Screen name="InsuranceGuide" component={InsuranceGuideScreen} />
        <Stack.Screen name="SizeFinder" component={SizeFinderScreen} />
        <Stack.Screen name="Adman" component={AdmanScreen} />
        <Stack.Screen name="Rewards" component={feature('rewards') ? RewardsRoute : UnavailableScreen} />
        <Stack.Screen name="Plans" component={feature('rewards') ? PlansScreen : UnavailableScreen} />
        <Stack.Screen name="ReceiptScan" component={feature('receiptScan') ? ReceiptScanScreen : UnavailableScreen} />
        <Stack.Screen name="SignIn" component={SignInScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Account" component={AccountScreen} />
        <Stack.Screen name="Me" component={MeScreen} />
        <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
        <Stack.Screen name="Spin" component={showSpin && feature('rewards') ? SpinRoute : UnavailableScreen} />
        <Stack.Screen name="Game" component={showGame && feature('rewards') ? GameScreen : UnavailableScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="LensGame" component={showGame && feature('rewards') ? LensGameScreen : UnavailableScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="Support" component={SupportScreen} />
        <Stack.Screen name="OrderTrack" component={OrderTrackScreen} />
        <Stack.Screen name="Insurance" component={feature('insurance') && showInsuranceCheck ? InsuranceScreen : UnavailableScreen} />
        <Stack.Screen name="RateUs" component={RateUsScreen} />
        <Stack.Screen name="Legal" component={LegalScreen} />
        <Stack.Screen name="TryInBranch" component={hasBranches() ? TryInBranchScreen : UnavailableScreen} />
        <Stack.Screen name="Assistant" component={ASSISTANT ? AssistantScreen : UnavailableScreen} />
        <Stack.Screen name="PhotoSearch" component={PHOTO_SEARCH ? PhotoSearchScreen : UnavailableScreen} />
        {TRYON_TEST ? <Stack.Screen name="TryOnTest" component={TryOnTestScreen} /> : null}
        <Stack.Screen name="LensTryOn" component={LENS_TRYON ? LensTryOnScreen : UnavailableScreen} options={{ animation: 'slide_from_bottom' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'stretch', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 6, overflow: 'visible' },
  item: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 3 },
  // Raised red lens: 54dp with a 5dp white ring, 18dp above the bar (spec .nav a.mid .lens).
  fab: { position: 'absolute', top: -18, width: 54, height: 54, borderRadius: 27, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', borderWidth: 0,
    shadowColor: colors.red, shadowOpacity: 0.28, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6, outlineWidth: 5, outlineColor: colors.card, outlineStyle: 'solid' },
  badge: { position: 'absolute', top: -5, right: -9, minWidth: 16, height: 16, borderRadius: 9, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: colors.card, boxSizing: 'content-box' },
  badgeTxt: { color: colors.onBrand, fontFamily: font.bold, fontSize: 10.5, lineHeight: 14 },
});
