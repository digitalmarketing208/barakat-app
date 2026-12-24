import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius, shadow } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import type { RootParams } from '../types';
import { ScreenHeader, useL } from '../account/kit';
import frames from '../size/frames.json';
import { SizedFrame, fitOfFrame, matchFrames, parseMm } from '../size/match';
import { completeMission } from '../game/storage';
import { showGame } from '../config';

const DATA = frames as SizedFrame[];
const FIT_LABEL = { narrow: ['ضيق', 'Narrow'], medium: ['متوسط', 'Medium'], wide: ['عريض', 'Wide'] } as const;

export default function SizeFinderScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { row, rtl, lang } = useI18n();
  const L = useL();
  const [lens, setLens] = useState(''); const [temple, setTemple] = useState(''); const [bridge, setBridge] = useState('');
  const res = useMemo(() => matchFrames(DATA, { lens: parseMm(lens), temple: parseMm(temple), bridge: parseMm(bridge) }), [lens, temple, bridge]);
  const searched = !!(lens && (temple || bridge)) && res.length > 0;
  useEffect(() => { if (showGame && searched) completeMission('size'); }, [searched]);
  const input = (label: string, v: string, set: (s: string) => void) => (
    <View style={{ flex: 1, gap: 4 }}>
      <T style={{ fontSize: 12, color: colors.muted }}>{label}</T>
      <TextInput value={v} onChangeText={set} keyboardType="number-pad" maxLength={3} accessibilityLabel={label}
        style={[s.input, { textAlign: rtl ? 'right' : 'left' }]} placeholder="mm" placeholderTextColor={colors.muted} />
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={L('مقاس الإطار', 'Frame size finder')} onBack={() => nav.goBack()} />
      <FlatList data={res} keyExtractor={(f) => f.h} contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}
        initialNumToRender={8} windowSize={7}
        ListHeaderComponent={(
          <View style={{ gap: 12, marginBottom: 6 }}>
            <T style={{ color: colors.muted, lineHeight: 22 }}>{L('اكتب الأرقام المطبوعة داخل ذراع نظارتك (مثال 52-18-140) لنعرض لك الإطارات المطابقة', 'Enter the numbers printed inside your current frame arm (e.g. 52-18-140) to see matching frames')}</T>
            <View style={{ flexDirection: row, gap: 10 }}>
              {input(L('العدسة', 'Lens'), lens, setLens)}
              {input(L('الجسر', 'Bridge'), bridge, setBridge)}
              {input(L('الذراع', 'Temple'), temple, setTemple)}
            </View>
          </View>
        )}
        ListEmptyComponent={<T style={{ color: colors.muted, textAlign: 'center', marginTop: 20 }}>{lens || temple || bridge ? L('لا توجد إطارات مطابقة، جرّب أرقاما قريبة', 'No matching frames, try nearby numbers') : ''}</T>}
        renderItem={({ item }) => {
          const fit = fitOfFrame(item);
          return (
            <Pressable onPress={() => nav.navigate('Product', { handle: item.h })} accessibilityRole="button" accessibilityLabel={lang === 'ar' ? item.t : item.te}
              style={[s.card, shadow, { flexDirection: row }]}>
              <Image source={item.i} style={s.img} contentFit="contain" cachePolicy="memory-disk" recyclingKey={item.h} />
              <View style={{ flex: 1, gap: 4 }}>
                <T numberOfLines={2} style={{ fontFamily: font.bold }}>{lang === 'ar' ? item.t : item.te}</T>
                <T style={{ color: colors.muted, fontSize: 12 }}>{`${item.l}-${item.b}-${item.tw}`}{fit ? `  ·  ${FIT_LABEL[fit][lang === 'ar' ? 0 : 1]}` : ''}</T>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  input: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 12, fontFamily: font.regular, fontSize: 16, color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 10, gap: 12, alignItems: 'center' },
  img: { width: 84, height: 56 },
});
