// Branch locator (design app 29): search with "my location", city chips with counts, a drawn map with numbered pins,
// then the city's branches. Tapping a branch (or its pin) opens its detail in place: open-now line (Saudi time,
// split shifts, Friday hours), address, hours and Directions / Call / Book. Hearing centres stay behind EXPO_PUBLIC_HEARING.
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, gutter, radius } from '../theme';
import { useI18n } from '../i18n';
import { useDir } from '../discovery/dir';
import { ScreenHeader } from '../account/kit';
import { Chip, Empty, T } from '../ui';
import { branchAddr, branchName, cityName } from '../branches';
import { callBranch, directions, whatsapp } from '../links';
import { Located, useNearest } from '../useNearest';
import { HEARING } from '../config';
import type { RootParams } from '../types';
import { fmt12, hoursLabel, openState } from '../central/hours';
import { DAYS, useC } from '../central/strings';
import { ChipPill, Ic, NUM, OutBtn, SearchPill } from '../ui/new-b/kit';

type Filter = 'all' | 'optical' | 'hearing';
const MAP_H = 230;

/** Drawn street map (no map SDK): branches placed by their coordinates inside the city's bounds. */
function CityMap({ items, me, sel, onPick, width }: { items: Located[]; me: { lat: number; lng: number } | null; sel: string | null; onPick: (code: string) => void; width: number }) {
  const pts = items.filter((b) => Number.isFinite(b.lat) && Number.isFinite(b.lng) && (b.lat || b.lng)).slice(0, 8);
  if (!pts.length || !width) return <View style={{ height: MAP_H, backgroundColor: '#ECE9DF' }} />;
  const lats = pts.map((b) => b.lat), lngs = pts.map((b) => b.lng);
  let [a0, a1, o0, o1] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const padA = Math.max(0.01, (a1 - a0) * 0.12), padO = Math.max(0.01, (o1 - o0) * 0.1);
  a0 -= padA; a1 += padA; o0 -= padO; o1 += padO;
  const x = (lng: number) => 30 + ((lng - o0) / (o1 - o0)) * (width - 60);
  const y = (lat: number) => 52 + ((a1 - lat) / (a1 - a0)) * (MAP_H - 70);
  // Pins that would overlap are pushed apart (a drawn map, so legibility wins over exact position).
  const pos = pts.map((b) => ({ x: x(b.lng), y: y(b.lat) }));
  for (let it = 0; it < 40; it++) {
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
      const dx = pos[j].x - pos[i].x, dy = pos[j].y - pos[i].y, d = Math.hypot(dx, dy) || 0.01;
      if (d < 44) { const k = (44 - d) / 2 / d; pos[i].x -= dx * k; pos[i].y -= dy * k; pos[j].x += dx * k; pos[j].y += dy * k; }
    }
    for (const q of pos) { q.x = Math.max(22, Math.min(width - 22, q.x)); q.y = Math.max(44, Math.min(MAP_H - 8, q.y)); }
  }
  const meIn = me && me.lat > a0 && me.lat < a1 && me.lng > o0 && me.lng < o1;
  return (
    <View style={{ height: MAP_H, backgroundColor: '#ECE9DF', overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={MAP_H} style={StyleSheet.absoluteFill}>
        <Circle cx={width * 0.1} cy={MAP_H * 0.78} r={52} fill="#D7E5CF" />
        <Circle cx={width * 0.9} cy={MAP_H * 0.12} r={44} fill="#D7E5CF" />
        <Rect x={0} y={0} width={width} height={6} fill="#FFFFFF" />
        <Path d={`M0 ${MAP_H * 0.38} H${width}`} stroke="#FFFFFF" strokeWidth={6} />
        <Path d={`M0 ${MAP_H * 0.88} H${width}`} stroke="#FFFFFF" strokeWidth={6} />
        <Path d={`M${width * 0.23} 0 V${MAP_H}`} stroke="#FFFFFF" strokeWidth={6} />
        <Path d={`M${width * 0.73} 0 V${MAP_H}`} stroke="#FFFFFF" strokeWidth={6} />
        <Path d={`M0 ${MAP_H * 0.05} L${width} ${MAP_H * 0.95}`} stroke="#FFFFFF" strokeWidth={12} />
        <Path d={`M${width * 0.66} 0 L${width * 0.33} ${MAP_H}`} stroke="#FFFFFF" strokeWidth={8} />
      </Svg>
      {meIn ? <View style={[st.me, { left: x(me!.lng) - 16, top: y(me!.lat) - 16 }]}><View style={st.meDot} /></View> : null}
      {pts.map((b, i) => {
        const on = sel === b.code;
        return (
          <Pressable key={b.code} testID="branch-pin" onPress={() => onPick(b.code)} hitSlop={6} accessibilityRole="button" accessibilityLabel={branchName(b, true)}
            style={[st.pin, { left: pos[i].x - 17, top: pos[i].y - 40 }, on && { backgroundColor: colors.red, zIndex: 3 }]}>
            <View style={{ transform: [{ rotate: '-45deg' }] }}><Text style={[NUM, { fontFamily: font.bold, fontSize: 14, color: on ? '#FFFFFF' : colors.red }]}>{i + 1}</Text></View>
          </Pressable>
        );
      })}
    </View>
  );
}

const BranchCard = React.memo(function BranchCard({ b, n, open, onToggle, now }: { b: Located; n: number; open: boolean; onToggle: () => void; now: number }) {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { lang } = useI18n();
  const { row, rtl } = useDir();
  const c = useC();
  const st0 = openState(b, new Date(now));
  const at = (x: string | null) => (x ? fmt12(x, rtl) : '');
  const line = st0.open
    ? (st0.closingSoon ? c('closingSoon', { t: at(st0.closesAt) }) : c('closesAt', { t: at(st0.closesAt) }))
    : st0.opensAt == null ? c('closedNow')
      : st0.onBreak ? c('onBreak', { t: at(st0.opensAt) })
        : st0.opensInDays === 0 ? c('opensToday', { t: at(st0.opensAt) })
          : st0.opensInDays === 1 ? c('opensTomorrow', { t: at(st0.opensAt) })
            : c('opensOn', { d: DAYS[lang][(new Date(now + 3 * 3600 * 1000).getUTCDay() + (st0.opensInDays ?? 0)) % 7], t: at(st0.opensAt) });
  const km = b.km == null ? null : b.km < 10 ? b.km.toFixed(1) : String(Math.round(b.km));
  const nm = branchName(b, rtl);
  const hearing = b.type === 'hearing';
  const sub = `${cityName(b, rtl)} · ${hearing ? c('hearingTag') : lang === 'ar' ? 'فحص نظر مجاني' : 'Free eye test'}${km ? ` · ${km} ${c('km')}` : ''}`;
  const dot = st0.open ? (st0.closingSoon ? colors.warn : colors.success) : colors.muted;
  return (
    <View style={st.card} testID="branch-card">
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${nm}. ${sub}`} style={[st.head, { flexDirection: row }]}>
        <View style={[st.num, open && { backgroundColor: colors.red }]}><Text style={[NUM, { fontFamily: font.bold, fontSize: 16, color: open ? '#FFFFFF' : colors.red }]}>{n}</Text></View>
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: font.bold, fontSize: 17, color: colors.ink }}>{nm}</T>
          <T style={{ fontSize: 14, color: colors.muted }}>{sub}</T>
        </View>
        <Ic name="chev" size={20} color={colors.muted} flip={rtl} />
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 12, paddingBottom: 12, gap: 10 }} testID="branch-detail">
          <View style={{ flexDirection: row, gap: 8 }}>
            <OutBtn small title={c('directions')} icon="pin" onPress={() => { directions(b).catch(() => {}); }} style={st.act} />
            <OutBtn small title={c('call')} icon="phone" onPress={() => { callBranch(b).catch(() => {}); }} style={st.act} />
            <OutBtn small testID="branch-book" red title={lang === 'ar' ? 'احجز فحصاً' : 'Book a test'} onPress={() => nav.navigate('Booking', { branch: b.code })} style={st.act} />
          </View>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }} accessible accessibilityLabel={line}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} />
            <T style={{ flex: 1, fontFamily: font.bold, fontSize: 13, color: st0.open && !st0.closingSoon ? colors.success : colors.text }}>{line}</T>
            <Pressable onPress={() => { whatsapp(c('waBranch', { b: `${nm} (${b.code})` })).catch(() => {}); }} accessibilityRole="button" accessibilityLabel={c('whatsapp')} hitSlop={8} style={{ minHeight: 36, justifyContent: 'center' }}>
              <Ic name="chat" size={20} color={colors.ink} />
            </Pressable>
          </View>
          <T style={{ fontSize: 12, lineHeight: 19, color: colors.muted }}>{[branchAddr(b, rtl), `${c('satThu')} ${hoursLabel(b.hours, rtl, c('closedDay'))}`, `${c('friday')} ${hoursLabel(b.fri, rtl, c('closedDay'))}`].filter(Boolean).join('\n')}</T>
        </View>
      ) : null}
    </View>
  );
});

export default function BranchesScreen() {
  const { lang } = useI18n();
  const { row, flip } = useDir();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const c = useC();
  const { list, status } = useNearest(HEARING ? 'all' : 'optical');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [city, setCity] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [w, setW] = useState(0);
  // re-evaluate open / closed every 30 seconds while the screen is mounted
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const byType = useMemo(() => (filter === 'all' ? list : list.filter((b) => b.type === filter)), [list, filter]);
  const cities = useMemo(() => {
    const m = new Map<string, { key: string; ar: string; en: string; n: number }>();
    for (const b of byType) { const k = b.city; const e = m.get(k) ?? { key: k, ar: b.cityAr || b.city, en: b.city, n: 0 }; e.n += 1; m.set(k, e); }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [byType]);
  // Default city: the nearest branch's city when location is on, else the city with most branches.
  const curCity = city ?? (status === 'ok' ? byType[0]?.city : cities[0]?.key) ?? null;
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    if (k) return byType.filter((b) => [b.name, b.nameAr, b.city, b.cityAr, b.addr, b.addrAr, b.code].join(' ').toLowerCase().includes(k));
    return byType.filter((b) => !curCity || b.city === curCity);
  }, [byType, q, curCity]);
  const open = sel ?? shown[0]?.code ?? null;
  const cityLabel = cities.find((x) => x.key === curCity);
  const title = q.trim() ? (lang === 'ar' ? 'نتائج البحث' : 'Search results') : cityLabel ? (lang === 'ar' ? `فروع ${cityLabel.ar}` : `${cityLabel.en} branches`) : (lang === 'ar' ? 'فروعنا' : 'Our branches');

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <ScreenHeader title={lang === 'ar' ? 'فروعنا' : 'Our branches'} onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Tabs', { screen: 'Home' }))} />
      <FlatList
        data={shown} keyExtractor={(b) => b.code} extraData={`${now}|${open}`}
        renderItem={({ item, index }) => (
          <View style={{ paddingHorizontal: gutter }}>
            <BranchCard b={item} n={index + 1} now={now} open={item.code === open} onToggle={() => setSel(item.code === open ? '__none' : item.code)} />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListHeaderComponent={(
          <View>
            <View style={{ paddingHorizontal: gutter, gap: 12 }}>
              <SearchPill testID="branches-search" value={q} onChangeText={setQ} placeholder={c('search')} action={lang === 'ar' ? 'موقعي' : 'My location'}
                onAction={() => { if (status === 'denied') Linking.openSettings().catch(() => {}); else { setQ(''); setCity(null); setSel(null); } }} />
              {HEARING ? (
                <View style={{ flexDirection: row, gap: 8, flexWrap: 'wrap' }}>
                  <Chip label={c('fAll')} active={filter === 'all'} onPress={() => setFilter('all')} />
                  <Chip label={c('fOptical')} icon="glasses-outline" active={filter === 'optical'} onPress={() => setFilter('optical')} />
                  <Chip label={c('fHearing')} icon="ear-outline" active={filter === 'hearing'} onPress={() => setFilter('hearing')} />
                </View>
              ) : null}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12, transform: flip ? [{ scaleX: -1 }] : undefined }} contentContainerStyle={{ paddingHorizontal: gutter, gap: 8 }}>
              {cities.map((x) => (
                <View key={x.key} style={{ transform: flip ? [{ scaleX: -1 }] : undefined }}>
                  <ChipPill testID="branches-city" label={lang === 'ar' ? x.ar : x.en} count={x.n} on={!q.trim() && curCity === x.key} onPress={() => { setQ(''); setCity(x.key); setSel(null); }} />
                </View>
              ))}
            </ScrollView>
            <View style={{ marginTop: 12 }}>
              <CityMap items={shown} me={null} sel={open} width={w} onPick={(k) => setSel(k)} />
            </View>
            <View style={{ flexDirection: row, alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: gutter, marginTop: 16, marginBottom: 12 }}>
              <T accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 20, lineHeight: 30, color: colors.ink }}>{title}</T>
              <T style={{ fontSize: 14, color: colors.muted }}>{lang === 'ar' ? `${byType.length} فرعاً في المملكة` : `${byType.length} branches in Saudi Arabia`}</T>
            </View>
            {status === 'denied' ? <T style={{ fontSize: 12, color: colors.muted, paddingHorizontal: gutter, marginBottom: 8 }}>{c('locOff')}</T> : null}
          </View>
        )}
        ListEmptyComponent={<Empty icon="location-outline" text={c('noBranches')} />}
        contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled" initialNumToRender={8} windowSize={7}
      />
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  head: { alignItems: 'center', gap: 14, paddingHorizontal: 12, paddingVertical: 14, minHeight: 68 },
  num: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  act: { flex: 1, height: 44, paddingHorizontal: 6 },
  pin: { position: 'absolute', width: 34, height: 34, borderRadius: 17, borderBottomRightRadius: 2, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: colors.red, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }],
    shadowColor: '#111111', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  me: { position: 'absolute', width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(37,99,235,0.18)', alignItems: 'center', justifyContent: 'center' },
  meDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#2563EB', borderWidth: 2, borderColor: '#FFFFFF' },
});
