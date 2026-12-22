import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { ErrorState, ProductCard, ProductCardSkeleton, T } from '../ui';
import { useProducts } from '../useProducts';
import { useOfferNow } from '../offers';
import { storeTimeZone } from '../config';
import { PressableScale, haptic } from '../discovery/motion';
import { useDir } from '../discovery/dir';
import { useD } from '../discovery/strings';
import { alpha, white } from '../discovery/tint';
import { HomeVideo } from './HomeVideo';
import type { L10n, Link, VideoSection } from './types';

const GUTTER = 16;
const GAP = 12;
const FIRST = 6; // cards drawn at first; "show more" reveals the rest up to `count` (cheap on 2 GB phones)

/** Days / hours / minutes left until `end` on the trusted clock; null when there is no end or it has passed. */
export function timeLeft(end: string | undefined, now: number) {
  const t = end ? Date.parse(end) : NaN;
  if (!Number.isFinite(t) || t <= now) return null;
  const m = Math.floor((t - now) / 60000);
  return { days: Math.floor(m / 1440), hours: Math.floor((m % 1440) / 60), mins: m % 60, at: t };
}

function Countdown({ endsAt }: { endsAt?: string }) {
  const d = useD();
  const { lang } = useI18n();
  const { row } = useDir();
  const left = timeLeft(endsAt, useOfferNow()); // re-renders every 30 s on the shared offers ticker
  if (!left) return null;
  const date = new Date(left.at).toLocaleDateString(lang === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', { day: 'numeric', month: 'long', timeZone: storeTimeZone() });
  const units: [number, string][] = left.days > 0
    ? [[left.days, d('unitDays')], [left.hours, d('unitHours')], [left.mins, d('unitMins')]]
    : [[left.hours, d('unitHours')], [left.mins, d('unitMins')]];
  const label = `${d('saleEndsIn')} ${units.map(([n, u]) => `${n} ${u}`).join(' ')}`;
  return (
    <View accessible accessibilityLabel={`${label}. ${d('saleEndsOn', { d: date })}`} style={{ marginTop: 14, gap: 8 }}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
        <Ionicons name="time-outline" size={15} color={colors.amber} />
        <T style={{ color: colors.amber, fontFamily: font.bold, fontSize: 13 }}>{left.days === 0 ? d('saleLastDay') : d('saleEndsIn')}</T>
      </View>
      <View style={{ flexDirection: row, gap: 8 }}>
        {units.map(([n, u]) => (
          <View key={u} style={s.unit}>
            <Text style={s.unitNum}>{String(n).padStart(2, '0')}</Text>
            <Text style={s.unitLabel}>{u}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Tabs({ tabs, active, onPick }: { tabs: { label: L10n }[]; active: number; onPick: (i: number) => void }) {
  const { lang, flip } = useDir();
  const d = useD();
  // Inverted in Arabic so the first chip sits at the right edge and the row scrolls leftwards (same as the rails).
  return (
    <FlatList horizontal inverted={flip} data={tabs} keyExtractor={(t, i) => `${i}-${t.label.en}`} showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist" accessibilityLabel={d('saleTabs')}
      contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8, paddingVertical: 4 }}
      renderItem={({ item: t, index: i }) => {
        const on = i === active;
        return (
          <PressableScale testID="home-sale-tab" to={0.95} onPress={() => { if (!on) { haptic.tap(); onPick(i); } }}
            accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label[lang]}
            style={[s.tab, on ? s.tabOn : null]}>
            <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 14, color: on ? white : colors.text }}>{t.label[lang]}</Text>
          </PressableScale>
        );
      }} />
  );
}

function Grid({ collection, count, tick, onOpen, onEmpty, width }: { collection: string; count: number; tick: number; onOpen: (h: string) => void; onEmpty: (collection: string) => void; width: number }) {
  const { t } = useI18n();
  const d = useD();
  const { row } = useDir();
  const [shown, setShown] = useState(Math.min(FIRST, count));
  // Strict: a missing or empty sale collection never falls back to store-wide products; the tab is removed instead.
  const { items, loading, error, reload, empty } = useProducts('available_for_sale:true', 'BEST_SELLING', false, count, collection, { strict: true });
  useEffect(() => { if (empty) onEmpty(collection); }, [empty, collection, onEmpty]);
  // Pull-to-refresh on the home bumps `tick`: reload the grid in place.
  const seen = useRef(tick);
  useEffect(() => { if (tick !== seen.current) { seen.current = tick; reload(); } }, [tick, reload]);
  const cw = Math.floor((width - GUTTER * 2 - GAP) / 2);
  if (error) return <ErrorState message={t('loadError')} config={error === 'config'} where="home" onRetry={reload} />;
  if (empty) return null;
  const list = items.slice(0, shown);
  return (
    <View testID="home-sale-grid">
      <View style={{ flexDirection: row, flexWrap: 'wrap', paddingHorizontal: GUTTER, gap: GAP }}>
        {loading && !items.length
          ? [0, 1, 2, 3].map((i) => <ProductCardSkeleton key={i} width={cw} />)
          : list.map((p) => <ProductCard key={p.id} p={p} width={cw} onOpen={onOpen} />)}
      </View>
      {!loading && items.length > shown && (
        <PressableScale haptics onPress={() => setShown(Math.min(count, items.length))} accessibilityRole="button" accessibilityLabel={d('showMore')}
          style={[s.more, { flexDirection: row }]}>
          <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.text }}>{d('showMore')}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.text} />
        </PressableScale>
      )}
    </View>
  );
}

/**
 * End-of-year style sale block from a manifest `video` section: heading, countdown, muted campaign clip,
 * category chips and a product grid for the selected chip, then a button to the whole sale.
 */
export function SaleBlock({ section, tick = 0, onLink, onOpen }: {
  section: VideoSection; tick?: number; onLink: (l: Link, label?: string) => void; onOpen: (handle: string) => void;
}) {
  const { lang, row, alignStart, arrow } = useDir();
  const d = useD();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState(0);
  // Tabs whose own load reported "empty" (missing, unpublished or no products) are removed; the others are probed when first opened.
  const [dead, setDead] = useState<string[]>([]);
  const allTabs = useMemo(() => (section.tabs ?? []).filter((x) => !!x.collection), [section.tabs]);
  const tabs = useMemo(() => allTabs.filter((x) => !dead.includes(x.collection)), [allTabs, dead]);
  const onEmpty = useCallback((c: string) => { setDead((p) => (p.includes(c) ? p : [...p, c])); setTab(0); }, []);
  const count = Math.max(2, Math.min(section.count ?? 6, 24));
  const heading = section.heading[lang];
  const ctaLabel = section.cta?.label[lang] || d('saleShop');
  const goSale = useCallback(() => {
    if (section.cta) onLink(section.cta.link, heading);
    else if (allTabs[0]) onLink({ collection: allTabs[0].collection }, heading);
  }, [section.cta, allTabs, onLink, heading]);
  const active = tabs[Math.min(tab, tabs.length - 1)];
  const vw = width - GUTTER * 2 - 24;

  return (
    <View testID="home-sale" style={{ marginTop: 24 }}>
      <View style={[s.card, { marginHorizontal: GUTTER }]}>
        <LinearGradient colors={[colors.dark, colors.maroon]} style={StyleSheet.absoluteFill} />
        <View style={{ padding: 12, paddingBottom: 16 }}>
          <HomeVideo video={section.video[lang]} videoLow={section.videoLow?.[lang]} poster={section.poster[lang]} ratio={section.ratio}
            label={heading} onPress={goSale} width={vw} round={radius.md} posterFit={section.posterFit} />
          <View style={{ paddingHorizontal: 6, marginTop: 14, alignItems: alignStart }}>
            <View style={[s.eyebrow, { flexDirection: row }]}>
              <Ionicons name="flash" size={12} color={white} />
              <Text style={{ fontFamily: font.bold, fontSize: 12, color: white }}>{d('saleEyebrow')}</Text>
            </View>
            <T accessibilityRole="header" style={{ color: white, fontFamily: font.black, fontSize: 22, lineHeight: 32, marginTop: 8, alignSelf: 'stretch' }}>{heading}</T>
            {!!section.sub?.[lang] && <T style={{ color: alpha(colors.card, 0.86), fontSize: 14, marginTop: 4, alignSelf: 'stretch' }} numberOfLines={3}>{section.sub[lang]}</T>}
            <Countdown endsAt={section.endsAt} />
            <PressableScale haptics onPress={goSale} accessibilityRole="button" accessibilityLabel={ctaLabel} style={[s.cta, { flexDirection: row }]}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: white }}>{ctaLabel}</Text>
              <Ionicons name={arrow} size={16} color={white} />
            </PressableScale>
          </View>
        </View>
      </View>

      {tabs.length > 0 && active && (
        <View style={{ marginTop: 16 }}>
          {tabs.length > 1 && <Tabs tabs={tabs} active={tabs.indexOf(active)} onPick={setTab} />}
          <View style={{ marginTop: 12 }}>
            <Grid key={active.collection} collection={active.collection} count={count} tick={tick} onOpen={onOpen} onEmpty={onEmpty} width={width} />
          </View>
          <PressableScale haptics onPress={() => onLink({ collection: active.collection, title: active.label }, active.label[lang])}
            accessibilityRole="button" accessibilityLabel={`${ctaLabel}: ${active.label[lang]}`} style={[s.all, { flexDirection: row }]}>
            <Text style={{ fontFamily: font.bold, fontSize: 15, color: colors.red }}>{ctaLabel} · {active.label[lang]}</Text>
            <Ionicons name={arrow} size={16} color={colors.red} />
          </PressableScale>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.dark },
  eyebrow: { alignItems: 'center', gap: 5, height: 26, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.red },
  unit: { minWidth: 58, height: 52, borderRadius: radius.sm, backgroundColor: alpha(colors.card, 0.12), borderWidth: 1, borderColor: alpha(colors.card, 0.18), alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  unitNum: { fontFamily: font.black, fontSize: 20, lineHeight: 26, color: white, fontVariant: ['tabular-nums'] },
  unitLabel: { fontFamily: font.medium, fontSize: 12, lineHeight: 16, color: alpha(colors.card, 0.8) },
  cta: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: radius.pill, backgroundColor: colors.red, marginTop: 16 },
  tab: { height: 44, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.dark, borderColor: colors.dark },
  more: { alignSelf: 'center', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 20, marginTop: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  all: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, paddingHorizontal: 16, marginTop: 6 },
});
