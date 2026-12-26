// Small shared building blocks for the sign-in and account screens.
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import Ionicons from '../kit/Ion';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { border, colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { FocusedStatusBar, T } from '../ui';
import type { RootParams } from '../types';
import { useAuthStrings } from './strings';

/** Works before and after `SignIn` / `Account` are added to RootParams in src/types.ts. */
export type AuthStackParams = RootParams & { SignIn: undefined; Account: undefined };
export type AuthNav = NativeStackNavigationProp<AuthStackParams>;
export const useAuthNav = () => useNavigation<AuthNav>();

export type Icon = keyof typeof Ionicons.glyphMap;

export function ScreenHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  const nav = useAuthNav();
  const insets = useSafeAreaInsets();
  const { row, rtl } = useI18n();
  const s = useAuthStrings();
  return (
    <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 6, paddingBottom: 6, flexDirection: row, alignItems: 'center', gap: 4, backgroundColor: colors.bg }}>
      {/* White header: dark status-bar icons while this screen is focused. */}
      <FocusedStatusBar style="dark" />
      <Pressable testID="header-back" onPress={() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Tabs', { screen: 'Home' }))} style={st.back} hitSlop={8}
        accessibilityRole="button" accessibilityLabel={s('back')}>
        <Ionicons name={rtl ? 'arrow-forward' : 'arrow-back'} size={24} color={colors.ink} />
      </Pressable>
      <T testID="header-title" accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 26, flex: 1, textAlign: 'center', color: colors.ink }} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85}>{title}</T>
      {right ?? <View style={{ width: 44 }} />}
    </View>
  );
}

export function Card({ title, icon, action, children }: { title?: string; icon?: Icon; action?: React.ReactNode; children: React.ReactNode }) {
  const { row } = useI18n();
  return (
    <View style={[st.card, border]}>
      {title ? (
        <View style={{ flexDirection: row, alignItems: 'center', gap: 10, marginBottom: 12 }}>
          {icon ? <View style={st.ic}><Ionicons name={icon} size={20} color={colors.ink} /></View> : null}
          <T style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 26, flex: 1, color: colors.ink }}>{title}</T>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function LinkButton({ title, onPress, icon, color = colors.red, disabled }: { title: string; onPress: () => void; icon?: Icon; color?: string; disabled?: boolean }) {
  const { row } = useI18n();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={8} accessibilityRole="button" accessibilityLabel={title}
      style={({ pressed }) => ({ flexDirection: row, alignItems: 'center', gap: 4, minHeight: 44, opacity: disabled ? 0.4 : pressed ? 0.6 : 1 })}>
      {icon ? <Ionicons name={icon} size={16} color={color} /> : null}
      <Text style={{ fontFamily: font.bold, fontSize: 14, color }}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, style, ltr, ...p }: TextInputProps & { label: string; ltr?: boolean }) {
  const { align, rtl } = useI18n();
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <T style={{ fontSize: 13, fontFamily: font.bold, color: colors.ink }}>{label}</T>
      <TextInput
        placeholderTextColor={colors.muted} accessibilityLabel={label} {...p}
        style={[st.input, { textAlign: ltr ? 'left' : align, writingDirection: ltr ? 'ltr' : rtl ? 'rtl' : 'ltr' }, style]} />
    </View>
  );
}

export function Pill({ text, tone = 'neutral' }: { text: string; tone?: 'neutral' | 'good' | 'warn' | 'bad' }) {
  const map = { neutral: [colors.surfaceAlt, colors.muted], good: ['#E4F5EB', colors.success], warn: [colors.goldSoft, colors.warn], bad: ['#FDECEC', colors.red] } as const;
  return (
    <View style={{ backgroundColor: map[tone][0], borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 11, lineHeight: 16, color: map[tone][1] }}>{text}</Text>
    </View>
  );
}

export function Notice({ text, tone = 'bad' }: { text: string; tone?: 'bad' | 'good' | 'info' }) {
  const { row } = useI18n();
  const c = tone === 'bad' ? colors.red : tone === 'good' ? colors.success : colors.muted;
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: row, gap: 8, alignItems: 'center', backgroundColor: tone === 'bad' ? '#FDECEC' : tone === 'good' ? '#E6F3EC' : colors.stage, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12 }}>
      <Ionicons name={tone === 'bad' ? 'alert-circle-outline' : tone === 'good' ? 'checkmark-circle-outline' : 'information-circle-outline'} size={18} color={c} />
      <T style={{ flex: 1, fontSize: 14, color: c }}>{text}</T>
    </View>
  );
}

export const Divider = () => <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 12 }} />;

const st = StyleSheet.create({
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 16 },
  ic: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 52, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: font.regular, fontSize: 16, color: colors.ink },
});
