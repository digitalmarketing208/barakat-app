import React from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { notifTarget } from './account/notifRoute';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors, font, shadow } from './theme';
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
import ReceiptScanScreen from './receipts/ReceiptScanScreen';
import { SpinScreen } from './spin';
import type { SpinResult } from './spin/api';
import { copyText } from './spin/client';
import { fmt, spinStrings } from './spin/strings';
import type { CodeResult } from './product/discount';
import { SupportScreen, OrderTrackScreen, InsuranceScreen, RateUsScreen, QitafScreen } from './central';
import { LegalScreen } from './legal';
import TryOnTestScreen from './screens/TryOnTestScreen';
import LensTryOnScreen from './screens/LensTryOnScreen';
import DeleteAccountScreen from './account/DeleteAccountScreen';
import { linking } from './linking';
import { useStore } from './store';
import { registerPush, retryPendingUnregister, useNotificationTaps } from './push';
import { readToken } from './rewards/session';
import { ASSISTANT, LENS_TRYON, PHOTO_SEARCH, TRYON_TEST, feature, showInsuranceCheck, showSpin } from './config';
import TryInBranchScreen from './screens/TryInBranchScreen';
import AssistantScreen from './screens/AssistantScreen';
import PhotoSearchScreen from './screens/PhotoSearchScreen';
import { hasBranches } from './branches';
import { UnavailableScreen } from './country/Unavailable';

const Tab = createBottomTabNavigator<TabParams>();
const TAB_IDS: Record<keyof TabParams, string> = { Home: 'tab-home', Shop: 'tab-shop', TryOn: 'tab-tryon', Branches: 'tab-branches', More: 'tab-account' };
const Stack = createNativeStackNavigator<RootParams>();

function Tabs() {
  const insets = useSafeAreaInsets();
  const { t, rtl } = useI18n();
  // No Branches tab in a country without a branch list (UAE until EXPO_PUBLIC_AE_BRANCHES_URL is set).
  const order: (keyof TabParams)[] = hasBranches() ? ['Home', 'Shop', 'TryOn', 'Branches', 'More'] : ['Home', 'Shop', 'TryOn', 'More'];
  const icons: Record<keyof TabParams, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
    Home: ['home', 'home-outline'], Shop: ['glasses', 'glasses-outline'], TryOn: ['camera', 'camera-outline'],
    Branches: ['location', 'location-outline'], More: ['person', 'person-outline'],
  };
  const labels: Record<keyof TabParams, string> = {
    Home: t('tabHome'), Shop: t('tabShop'), TryOn: t('tabTryOn'), Branches: t('tabBranches'), More: t('tabAccount'),
  };
  const screens: Record<keyof TabParams, React.ComponentType> = { Home: HomeScreen, Shop: ShopScreen, TryOn: TryOnScreen, Branches: BranchesScreen, More: MoreScreen };
  // Tab order is reversed for Arabic so Home sits on the right.
  const list = rtl ? [...order].reverse() : order;
  return (
    // No `key` here: remounting on a language switch reset every tab (Shop filters, scroll position).
    // Changing the order of the screens is enough; the tab router keeps each route's key and state.
    <Tab.Navigator
      initialRouteName="Home"
      // Back goes to the tab you came from (More -> Our branches -> back lands on More), not always Home.
      backBehavior="history"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.red,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: font.regular, fontSize: 12, lineHeight: 20, marginTop: 4, marginBottom: 0 },
        // Android draws edge-to-edge: add the system navigation bar (3-button or gesture) inset so it never covers the tabs.
        // White bar with a hairline on top; the bottom padding is always at least the safe-area inset.
        tabBarStyle: { height: 72 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 6, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line, elevation: 0, shadowOpacity: 0 },
        tabBarButtonTestID: TAB_IDS[route.name],
        // Every tab item is at least 44dp tall (the bar's content area is 48dp or more).
        tabBarItemStyle: { minHeight: 44 },
        tabBarIcon: ({ focused, color }) => {
          if (route.name === 'TryOn') {
            return (
              // Raised 4dp more than before so the circle ends where the icon slot ends and the label under it stays clear.
              <View style={s.slot}><View style={s.fab}><Ionicons name={focused ? 'camera' : 'camera-outline'} size={26} color={colors.onBrand} /></View></View>
            );
          }
          return <View style={s.slot}><Ionicons name={icons[route.name][focused ? 0 : 1]} size={22} color={color} /></View>;
        },
        // The try-on button is a raised circle; its label sits under it like the other tabs.
        tabBarLabel: labels[route.name],
        tabBarAccessibilityLabel: labels[route.name],
      })}>
      {list.map((n) => <Tab.Screen key={n} name={n} component={screens[n]} options={{ title: labels[n] }} />)}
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
        <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
        <Stack.Screen name="Spin" component={showSpin && feature('rewards') ? SpinRoute : UnavailableScreen} />
        <Stack.Screen name="Support" component={SupportScreen} />
        <Stack.Screen name="OrderTrack" component={OrderTrackScreen} />
        <Stack.Screen name="Insurance" component={feature('insurance') && showInsuranceCheck ? InsuranceScreen : UnavailableScreen} />
        <Stack.Screen name="RateUs" component={RateUsScreen} />
        <Stack.Screen name="Qitaf" component={feature('qitaf') ? QitafScreen : UnavailableScreen} />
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
  // 30dp icon slot: the try-on circle is absolutely placed so it rises above the slot and ends exactly at its bottom edge (never over the label).
  slot: { width: 54, height: 30, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  fab: { position: 'absolute', top: -30, width: 54, height: 54, borderRadius: 27, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', ...shadow },
});
