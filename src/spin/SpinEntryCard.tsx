// Compact Barakat Spin card for the Home and Rewards screens: "spin ready" or the countdown to the next spin.
// Renders nothing when the API is not configured, the member is signed out, the server has no spin routes,
// or Barakat has the game switched off.
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, StyleProp, View, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootParams } from '../types';
import { colors, font, radius, shadow } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import type { SpinStatus } from './api';
import { SPIN_API, useSpinApi } from './client';
import { GOLD, GOLD_LIGHT } from './palette';
import { fmt, spinStrings } from './strings';
import { formatCountdown, msUntil } from './wheel';

export function SpinEntryCard({ apiBase = SPIN_API, style }: { apiBase?: string; style?: StyleProp<ViewStyle> }) {
  const { lang, row, rtl } = useI18n();
  const t = spinStrings[lang];
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const api = useSpinApi(apiBase);
  const [st, setSt] = useState<SpinStatus | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(() => {
    if (!apiBase) return;
    api.status().then(setSt).catch(() => setSt(null));
  }, [api, apiBase]);
  useFocusEffect(refresh);

  const waiting = !!st && !st.can_spin && !!st.next_at;
  useEffect(() => {
    if (!waiting) return;
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [waiting]);
  const left = st ? msUntil(st.next_at, now) : 0;
  useEffect(() => { if (waiting && left === 0) refresh(); }, [waiting, left, refresh]);

  if (!apiBase || !st || !st.enabled || st.reason === 'spin_off' || st.reason === 'not_member' || st.segments.length < 2) return null;
  const ready = st.can_spin;
  const line = ready ? t.entryReady : st.reason === 'budget' ? t.budgetBody : left > 0 ? fmt(t.entryNext, { t: formatCountdown(left, lang, { seconds: false }) }) : t.entrySub;
  return (
    <Pressable onPress={() => nav.navigate('Spin')} accessibilityRole="button" accessibilityLabel={`${t.title}. ${line}`}
      style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }, style]}>
      <LinearGradient colors={[colors.maroon, colors.dark]} start={{ x: rtl ? 1 : 0, y: 0 }} end={{ x: rtl ? 0 : 1, y: 1 }} style={[s.card, shadow, { flexDirection: row }]}>
        <View style={s.disc}>
          <Ionicons name="sync" size={26} color={colors.card} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T style={s.title}>{t.title}</T>
          <T style={s.sub} numberOfLines={2}>{line}</T>
        </View>
        {ready ? <View style={s.dot} /> : null}
        <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={20} color={GOLD_LIGHT} />
      </LinearGradient>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: radius.md, padding: 14, alignItems: 'center', gap: 12, minHeight: 72, borderWidth: 1, borderColor: GOLD },
  disc: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.red, borderWidth: 3, borderColor: GOLD_LIGHT, alignItems: 'center', justifyContent: 'center' },
  title: { color: GOLD_LIGHT, fontFamily: font.black, fontSize: 17 },
  sub: { color: colors.card, fontSize: 13 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: GOLD_LIGHT },
});
