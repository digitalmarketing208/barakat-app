// Branch locator: optical branches + Al Barakat Hearing Care Centers. Filter chips, live open-now badge
// (Saudi time, split shifts, Friday hours), nearest-first sort, call / directions / WhatsApp / book.
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, FlatList, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '../kit/Ion';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius, shadow } from '../theme';
import { useI18n } from '../i18n';
import { ScreenHeader } from '../account/kit';
import { Chip, Empty, T } from '../ui';
import { branchAddr, branchName, cityName } from '../branches';
import { callBranch, directions, whatsapp } from '../links';
import { Located, useNearest } from '../useNearest';
import { HEARING } from '../config';
import type { RootParams } from '../types';
import { alpha, onBrand } from '../account/kit';
import { fmt12, hoursLabel, openState } from '../central/hours';
import { useReduceMotion } from '../central/parts';
import { DAYS, useC } from '../central/strings';

type Filter = 'all' | 'optical' | 'hearing';

/** Green dot that breathes while the branch is open (static when reduce motion is on). */
function LiveDot({ color, live }: { color: string; live: boolean }) {
  const reduce = useReduceMotion();
  const [v] = useState(() => new Animated.Value(0));
  const animate = live && !reduce;
  useEffect(() => {
    if (!animate) { v.setValue(0); return; }
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v, animate]);
  return (
    <View style={{ width: 14, height: 14, alignItems: 'center', justifyContent: 'center' }}>
      {animate ? <Animated.View style={{ position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: color, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.5] }) }] }} /> : null}
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
    </View>
  );
}

function Action({ icon, label, onPress, bg, fg = onBrand, border }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; bg: string; fg?: string; border?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [s.act, { backgroundColor: bg, opacity: pressed ? 0.8 : 1 }, border ? { borderWidth: 1.5, borderColor: border } : null]}>
      <Ionicons name={icon} size={18} color={fg} />
      <Text style={{ color: fg, fontFamily: font.bold, fontSize: 12 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{label}</Text>
    </Pressable>
  );
}

const BranchCard = React.memo(function BranchCard({ b, nearest, now }: { b: Located; nearest: boolean; now: number }) {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { row, rtl, lang } = useI18n();
  const c = useC();
  const st = openState(b, new Date(now));
  const tone = st.open ? (st.closingSoon ? colors.amber : colors.success) : colors.muted;
  const at = (x: string | null) => (x ? fmt12(x, rtl) : '');
  const line = st.open
    ? (st.closingSoon ? c('closingSoon', { t: at(st.closesAt) }) : c('closesAt', { t: at(st.closesAt) }))
    : st.opensAt == null ? c('closedNow')
      : st.onBreak ? c('onBreak', { t: at(st.opensAt) })
        : st.opensInDays === 0 ? c('opensToday', { t: at(st.opensAt) })
          : st.opensInDays === 1 ? c('opensTomorrow', { t: at(st.opensAt) })
            : c('opensOn', { d: DAYS[lang][(new Date(now + 3 * 3600 * 1000).getUTCDay() + (st.opensInDays ?? 0)) % 7], t: at(st.opensAt) });
  const km = b.km == null ? null : b.km < 10 ? b.km.toFixed(1) : String(Math.round(b.km));
  const nm = branchName(b, rtl);
  const hearing = b.type === 'hearing';
  return (
    <View style={[s.card, shadow, nearest && { borderColor: colors.red }]}>
      <View style={{ flexDirection: row, gap: 6, flexWrap: 'wrap' }}>
        {nearest ? (
          <View style={[s.tag, { flexDirection: row, backgroundColor: colors.red }]}>
            <Ionicons name="navigate" size={11} color={onBrand} />
            <Text style={{ color: onBrand, fontFamily: font.bold, fontSize: 11 }}>{c('nearest')}</Text>
          </View>
        ) : null}
        {hearing ? (
          <View style={[s.tag, { flexDirection: row, backgroundColor: alpha(colors.maroon, 0.1) }]}>
            <Ionicons name="ear-outline" size={11} color={colors.maroon} />
            <Text style={{ color: colors.maroon, fontFamily: font.bold, fontSize: 11 }}>{c('hearingTag')}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: row, alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: font.black, fontSize: 16 }} accessibilityRole="header">{nm}</T>
          <T style={{ color: colors.muted, fontSize: 13 }}>{[cityName(b, rtl), branchAddr(b, rtl)].filter(Boolean).join(' · ')}</T>
        </View>
        {km != null ? (
          <View style={[s.km, nearest && { backgroundColor: colors.red }]}>
            <Text style={{ fontFamily: font.bold, fontSize: 12, color: nearest ? onBrand : colors.maroon }}>{km} {c('km')}</Text>
          </View>
        ) : null}
      </View>

      <View style={[s.status, { flexDirection: row, backgroundColor: alpha(tone, 0.12) }]} accessible accessibilityLabel={line}>
        <LiveDot color={tone} live={st.open} />
        <T style={{ flex: 1, fontFamily: font.bold, fontSize: 13, color: st.open && !st.closingSoon ? colors.success : st.open ? colors.maroon : colors.text }}>{line}</T>
      </View>
      <View style={{ flexDirection: row, alignItems: 'flex-start', gap: 6 }}>
        <Ionicons name="time-outline" size={14} color={colors.muted} style={{ marginTop: 3 }} />
        <T style={{ flex: 1, fontSize: 12, color: colors.muted }}>
          {`${c('satThu')} ${hoursLabel(b.hours, rtl, c('closedDay'))}\n${c('friday')} ${hoursLabel(b.fri, rtl, c('closedDay'))}`}
        </T>
      </View>

      <View style={{ flexDirection: row, gap: 8, marginTop: 4 }}>
        {/* Directions leads (filled); the other three are outlined so the main action is obvious. */}
        <Action icon="navigate" label={c('directions')} bg={colors.red} onPress={() => { directions(b).catch(() => {}); }} />
        <Action icon="call" label={c('call')} bg={colors.card} fg={colors.red} border={colors.red} onPress={() => { callBranch(b).catch(() => {}); }} />
        <Action icon="logo-whatsapp" label={c('whatsapp')} bg={colors.card} fg={colors.success} border={colors.success} onPress={() => { whatsapp(c('waBranch', { b: `${nm} (${b.code})` })).catch(() => {}); }} />
        <Action icon="calendar" label={c('book')} bg={colors.card} fg={colors.red} border={colors.red} onPress={() => nav.navigate('Booking', { branch: b.code })} />
      </View>
    </View>
  );
});

export default function BranchesScreen() {
  const { row, align, rtl, lang } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const c = useC();
  const { list, status } = useNearest(HEARING ? 'all' : 'optical');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [openOnly, setOpenOnly] = useState(false);
  // re-evaluate open / closed every 30 seconds while the screen is mounted
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const byType = useMemo(() => (filter === 'all' ? list : list.filter((b) => b.type === filter)), [list, filter]);
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    const at = new Date(now);
    return byType.filter((b) => (!k || [b.name, b.nameAr, b.city, b.cityAr, b.addr, b.addrAr, b.code].join(' ').toLowerCase().includes(k)) && (!openOnly || openState(b, at).open));
  }, [byType, q, openOnly, now]);
  const openCount = useMemo(() => { const at = new Date(now); return byType.filter((b) => openState(b, at).open).length; }, [byType, now]);
  const counts = useMemo(() => ({ all: list.length, optical: list.filter((b) => b.type === 'optical').length, hearing: list.filter((b) => b.type === 'hearing').length }), [list]);
  const nearestCode = status === 'ok' ? byType[0]?.code : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={lang === 'ar' ? 'فروعنا' : 'Our branches'} onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Tabs', { screen: 'Home' }))} />
      <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
        <View style={[s.search, { flexDirection: row }]}>
          <Ionicons name="search" size={20} color={colors.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder={c('search')} placeholderTextColor={alpha(colors.text, 0.65)} returnKeyType="search"
            accessibilityLabel={c('search')} style={[{ flex: 1, height: 48, paddingVertical: 0, fontFamily: font.regular, fontSize: 15, textAlign: align, textAlignVertical: 'center', color: colors.text, writingDirection: rtl ? 'rtl' : 'ltr' }, noOutline]} />
          {q ? <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel={c('clear')} style={s.clear}><Ionicons name="close-circle" size={20} color={colors.muted} /></Pressable> : null}
        </View>
        {status === 'loading' ? <Text style={[s.hint, { textAlign: align }]}>{c('locating')}</Text> : null}
        {status === 'ok' ? <Text style={[s.hint, { textAlign: align }]}>{c('sortedNearest')}</Text> : null}
        {status === 'denied' ? (
          <Pressable accessibilityLabel={c('locOff')} onPress={() => { Linking.openSettings().catch(() => {}); }} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={[s.hint, { textAlign: align, textDecorationLine: 'underline', marginTop: 0 }]}>{c('locOff')}</Text>
          </Pressable>
        ) : null}
      </View>
      <FlatList
        data={shown} keyExtractor={(b) => b.code} extraData={now}
        renderItem={({ item }) => <BranchCard b={item} now={now} nearest={item.code === nearestCode} />}
        ListHeaderComponent={(
          <View style={{ gap: 8 }}>
            {HEARING && <View style={{ flexDirection: row, gap: 8, flexWrap: 'wrap' }}>
              <Chip label={`${c('fAll')} (${counts.all})`} active={filter === 'all'} onPress={() => setFilter('all')} />
              <Chip label={`${c('fOptical')} (${counts.optical})`} icon="glasses-outline" active={filter === 'optical'} onPress={() => setFilter('optical')} />
              {HEARING && <Chip label={`${c('fHearing')} (${counts.hearing})`} icon="ear-outline" active={filter === 'hearing'} onPress={() => setFilter('hearing')} />}
            </View>}
            <View style={{ flexDirection: row }}>
              <Chip label={c('openCount', { n: openCount })} icon="time-outline" active={openOnly} onPress={() => setOpenOnly((x) => !x)} />
            </View>
          </View>
        )}
        ListEmptyComponent={<Empty icon="location-outline" text={c('noBranches')} />}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }} keyboardShouldPersistTaps="handled" initialNumToRender={6} windowSize={7}
      />
    </View>
  );
}

// Web: no browser focus ring inside the pill.
const noOutline = (Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } : {}) as object;

const s = StyleSheet.create({
  search: { marginTop: 14, backgroundColor: colors.card, borderRadius: radius.pill, height: 48, alignItems: 'center', paddingHorizontal: 18, gap: 10 },
  clear: { width: 44, height: 44, marginHorizontal: -12, alignItems: 'center', justifyContent: 'center' },
  hint: { color: colors.card, fontFamily: font.regular, fontSize: 12, marginTop: 8 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 8, borderWidth: 1.5, borderColor: colors.card },
  tag: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignItems: 'center', gap: 4 },
  km: { backgroundColor: colors.beige, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  status: { alignItems: 'center', gap: 8, borderRadius: radius.sm, paddingVertical: 7, paddingHorizontal: 10 },
  act: { flex: 1, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 4 },
});
