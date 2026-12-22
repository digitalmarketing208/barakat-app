import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../theme';
import { T } from '../ui';
import { useDir } from '../discovery/dir';
import { useI18n } from '../i18n';
import { LEGAL_DOCS, LEGAL_HOTLINE, LEGAL_HOTLINE_LINK, LEGAL_VERSION, LegalDocId } from './docs';

export const legalTitle = (doc: LegalDocId, lang: 'ar' | 'en') => LEGAL_DOCS[doc][lang].title;

/** Scrollable legal text in the active language, with the hotline contact at the end. */
export function LegalContent({ doc, bottomPad = 32 }: { doc: LegalDocId; bottomPad?: number }) {
  const { lang } = useI18n();
  const { row } = useDir();
  const d = LEGAL_DOCS[doc][lang];
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: bottomPad, gap: 6 }} showsVerticalScrollIndicator={false}>
      <T style={{ fontFamily: font.black, fontSize: 24 }} accessibilityRole="header">{d.title}</T>
      <T style={{ color: colors.muted, fontSize: 12.5 }}>{d.updated} · v{LEGAL_VERSION}</T>
      <T style={{ fontSize: 14.5, marginTop: 10 }}>{d.intro}</T>
      {d.sections.map((sec, i) => (
        <View key={i} style={{ marginTop: 18, gap: 6 }}>
          <T style={{ fontFamily: font.bold, fontSize: 17 }} accessibilityRole="header">{`${i + 1}. ${sec.h}`}</T>
          {sec.p.map((p, k) => (
            <View key={k} style={{ flexDirection: row, gap: 8 }}>
              <T style={{ color: colors.red, fontSize: 14.5 }}>•</T>
              <T style={{ flex: 1, fontSize: 14.5 }}>{p}</T>
            </View>
          ))}
        </View>
      ))}
      <Pressable onPress={() => Linking.openURL(LEGAL_HOTLINE_LINK).catch(() => {})} accessibilityRole="link"
        accessibilityLabel={`${lang === 'ar' ? 'الخط الساخن' : 'Hotline'} ${LEGAL_HOTLINE}`}
        style={[s.contact, { flexDirection: row }]}>
        <Ionicons name="logo-whatsapp" size={20} color={colors.card} />
        <T style={{ color: colors.card, fontFamily: font.bold, fontSize: 15 }}>{lang === 'ar' ? 'الخط الساخن' : 'Hotline'}: {'‎'}{LEGAL_HOTLINE}</T>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contact: { marginTop: 26, minHeight: 48, borderRadius: radius.pill, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
});
