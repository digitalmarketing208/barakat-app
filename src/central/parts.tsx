// Small shared UI for central screens. Colours and type from src/theme.ts; text via src/ui.tsx T.
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Linking, Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import { colors, font, radius, shadow } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { alpha, tap } from '../account/kit';

/** Opens a web page in the in-app secure browser (SFSafariViewController / Custom Tabs), else the system browser. */
export const openWeb = (url: string) =>
  WebBrowser.openBrowserAsync(url, { controlsColor: colors.red, toolbarColor: colors.card, dismissButtonStyle: 'close' })
    .then(() => undefined)
    .catch(() => Linking.openURL(url).catch(() => undefined));

export function useReduceMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (live) setR(v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setR);
    return () => { live = false; sub.remove(); };
  }, []);
  return r;
}

export function Field({ label, error, hint, ...p }: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const { align, rtl } = useI18n();
  return (
    <View style={{ gap: 6 }}>
      <T style={{ fontFamily: font.bold, fontSize: 14 }}>{label}</T>
      <TextInput
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        accessibilityHint={error || hint}
        {...p}
        style={[s.input, { textAlign: align, writingDirection: rtl ? 'rtl' : 'ltr' }, error ? { borderColor: colors.red } : null]}
      />
      {error ? <T style={{ color: colors.red, fontSize: 12 }} accessibilityLiveRegion="polite">{error}</T> : hint ? <T style={{ color: colors.muted, fontSize: 12 }}>{hint}</T> : null}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[s.card, shadow, style]}>{children}</View>;
}

export function ListRow({ icon, title, sub, onPress, tone = colors.red }: {
  icon: keyof typeof Ionicons.glyphMap; title: string; sub?: string; onPress: () => void; tone?: string;
}) {
  const { row, rtl } = useI18n();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={sub ? `${title}, ${sub}` : title}
      style={({ pressed }) => [s.row, { flexDirection: row, opacity: pressed ? 0.85 : 1 }]}>
      <View style={[s.icon, { backgroundColor: alpha(tone, 0.1) }]}><Ionicons name={icon} size={22} color={tone} /></View>
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: font.bold, fontSize: 15 }}>{title}</T>
        {sub ? <T style={{ color: colors.muted, fontSize: 13 }}>{sub}</T> : null}
      </View>
      <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.muted} />
    </Pressable>
  );
}

/** Note with an icon, e.g. the Qitaf rule or a WhatsApp hint. */
export function Note({ icon = 'information-circle', text, tone = colors.maroon }: { icon?: keyof typeof Ionicons.glyphMap; text: string; tone?: string }) {
  const { row } = useI18n();
  return (
    <View style={[s.note, { flexDirection: row, backgroundColor: alpha(tone, 0.08) }]} accessible accessibilityLabel={text}>
      <Ionicons name={icon} size={18} color={tone} />
      <T style={{ flex: 1, fontSize: 13, color: colors.text }}>{text}</T>
    </View>
  );
}

export function Success({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
      <View style={[s.ok, { backgroundColor: alpha(colors.success, 0.12) }]}><Ionicons name="checkmark-circle" size={46} color={colors.success} /></View>
      <T style={{ fontFamily: font.black, fontSize: 19, textAlign: 'center' }} accessibilityRole="header">{title}</T>
      {sub ? <T style={{ color: colors.muted, textAlign: 'center' }}>{sub}</T> : null}
      {children}
    </Card>
  );
}

const s = StyleSheet.create({
  input: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, minHeight: 50, paddingHorizontal: 14, fontFamily: font.regular, fontSize: 15, color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 10 },
  row: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, alignItems: 'center', gap: 12, minHeight: 64 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  note: { borderRadius: radius.md, padding: 12, gap: 10, alignItems: 'flex-start' },
  ok: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
});
