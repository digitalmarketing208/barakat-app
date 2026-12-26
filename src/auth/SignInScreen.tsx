import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '../kit/Ion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { FocusedStatusBar, T } from '../ui';
import { AUTH } from './config';
import { useAuth } from './AuthProvider';
import { Icon, Notice, useAuthNav } from './kit';
import { Icon as Icon2 } from '../kit/Icon';
import { AuthKey, useAuthStrings } from './strings';
import type { AuthErrorCode } from './errors';

const ERR: Record<AuthErrorCode, AuthKey | null> = {
  cancelled: null, // closing the page is a choice, not an error
  network: 'errNetwork', config: 'errConfig', unavailable: 'errUnavailable', expired: 'errExpired', locked: 'errServer', server: 'errServer',
};

type Method = 'email' | 'shop' | 'google';

const DIM_BG = colors.line;
const DIM_FG = colors.mutedOnBeige;

function MethodButton({ title, icon, bg: bg0, fg: fg0, border: border0, onPress, loading, dimmed, disabled }: {
  title: string; icon: Icon; bg: string; fg: string; border?: string; onPress: () => void; loading: boolean; dimmed: boolean; disabled: boolean;
}) {
  const { row } = useI18n();
  // Dimmed = a solid grey with dark text (6:1 contrast) instead of a faded colour, so the label stays readable.
  const bg = dimmed ? DIM_BG : bg0, fg = dimmed ? DIM_FG : fg0, border = dimmed ? undefined : border0;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled, busy: loading }}
      style={({ pressed }) => [st.btn, { backgroundColor: bg, flexDirection: row, borderWidth: border ? 1.5 : 0, borderColor: border, opacity: !dimmed && pressed ? 0.85 : 1 }]}>
      {loading ? <ActivityIndicator color={fg} /> : (<>
        <Ionicons name={icon} size={20} color={fg} />
        <Text style={{ fontFamily: font.bold, fontSize: 16, color: fg }}>{title}</Text>
      </>)}
    </Pressable>
  );
}

export default function SignInScreen() {
  const nav = useAuthNav();
  const insets = useSafeAreaInsets();
  const { row, rtl, t } = useI18n();
  const s = useAuthStrings();
  const { status, configured, signIn, busy } = useAuth();
  const [error, setError] = useState<AuthKey | null>(null);
  const [active, setActive] = useState<Method | null>(null);

  // Already signed in (or just finished): this screen has nothing left to do.
  useEffect(() => { if (status === 'signedIn') nav.replace('Account'); }, [status, nav]);

  const leave = () => (nav.canGoBack() ? nav.goBack() : nav.navigate('Tabs', { screen: 'Home' }));

  // Shopify's hosted page shows every method the store has switched on; the buttons only set expectations.
  const go = async (m: Method) => {
    if (busy) return;
    setError(null); setActive(m);
    const r = await signIn();
    setActive(null);
    if (!r.ok) setError(ERR[r.reason]);
  };

  const btn = (m: Method) => ({ onPress: () => { void go(m); }, loading: active === m, dimmed: !configured || (busy && active !== m), disabled: busy || !configured });
  const benefits: [Icon, AuthKey][] = [['cube-outline', 'benefit1'], ['location-outline', 'benefit2'], ['lock-closed-outline', 'benefit3']];

  const L = (ar: string, en: string) => (rtl ? ar : en);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FocusedStatusBar style="dark" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 4, paddingBottom: insets.bottom + 20, paddingHorizontal: 16 }} keyboardShouldPersistTaps="handled" bounces={false}>
        {/* Design acct 01: "shop as guest" on the reading-start side, close on the end side. */}
        <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <Pressable testID="signin-guest" onPress={leave} hitSlop={8} accessibilityRole="button" accessibilityLabel={s('guest')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.bold, fontSize: 15, color: colors.red }}>{L('تسوّق كزائر', 'Shop as guest')}</Text>
          </Pressable>
          <Pressable onPress={leave} style={st.close} hitSlop={8} accessibilityRole="button" accessibilityLabel={s('back')}>
            <Icon2 name="x" size={24} color={colors.ink} />
          </Pressable>
        </View>
        <Image source={require('../../assets/brand/logo-mark-red.png')} style={{ width: 60, height: 54, alignSelf: rtl ? 'flex-end' : 'flex-start', marginTop: 12 }} contentFit="contain" accessibilityLabel={t('a11yLogo')} />
        <T style={{ color: colors.ink, fontFamily: font.bold, fontSize: 24, lineHeight: 34, marginTop: 20 }} accessibilityRole="header">{L('سجّل دخولك بالبريد الإلكتروني', 'Sign in with your email')}</T>
        <T style={{ color: colors.muted, fontSize: 15, marginTop: 4 }}>{s('emailNote')}</T>

        <View style={{ gap: 12, marginTop: 28 }}>
          {!configured ? <Notice tone="info" text={s('errConfig')} /> : null}
          {error ? <Notice text={s(error)} /> : null}
          <MethodButton {...btn('email')} title={s('withEmail')} icon="mail-outline" bg={colors.red} fg={colors.card} />
          {AUTH.shopLogin ? <MethodButton {...btn('shop')} title={s('withShop')} icon="bag-handle-outline" bg="#5433EB" fg={colors.card} /> : null}
          {AUTH.googleLogin ? <MethodButton {...btn('google')} title={s('withGoogle')} icon="logo-google" bg={colors.card} fg={colors.ink} border={colors.line2} /> : null}
          {benefits.map(([icon, key]) => (
            <View key={key} style={{ flexDirection: row, alignItems: 'center', gap: 10, marginTop: key === 'benefit1' ? 10 : 0 }}>
              <View style={st.tick}><Ionicons name={icon} size={18} color={colors.ink} /></View>
              <T style={{ flex: 1, fontSize: 14 }}>{s(key)}</T>
            </View>
          ))}
        </View>

        <View style={{ flex: 1, minHeight: 24 }} />
        <View style={{ flexDirection: row, alignItems: 'flex-start', gap: 8 }}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.muted} style={{ marginTop: 2 }} />
          <T style={{ flex: 1, fontSize: 12, color: colors.muted }}>{s('secureNote')}</T>
        </View>
        <Pressable onPress={() => nav.navigate('Legal', { doc: 'terms' })} hitSlop={8} accessibilityRole="link" accessibilityLabel={s('privacyLink')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ fontFamily: font.regular, fontSize: 13, color: colors.muted, textAlign: 'center' }}>
            {L('بالمتابعة توافق على ', 'By continuing you agree to the ')}
            <Text style={{ textDecorationLine: 'underline', color: colors.ink }}>{L('الشروط وسياسة الخصوصية', 'terms and privacy policy')}</Text>
          </Text>
        </Pressable>
        {/* App Store 5.1.1(v): account deletion reachable without signing in to the store (Rewards-only or no account). */}
        <Pressable onPress={() => nav.navigate('DeleteAccount')} hitSlop={8} accessibilityRole="button" accessibilityLabel={s('deleteAccount')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ fontFamily: font.medium, fontSize: 12, color: colors.muted, textAlign: 'center' }}>{s('deleteAccount')}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  close: { width: 44, height: 44, borderRadius: 22, marginHorizontal: -10, alignItems: 'center', justifyContent: 'center' },
  sheet: { marginHorizontal: 16, marginTop: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.line },
  tick: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' },
  btn: { height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 22 },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
});
