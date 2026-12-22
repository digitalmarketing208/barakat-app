// Intro card + "open" button for a website page (insurance check, rate us) shown in the in-app secure browser.
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { Button, T } from '../ui';
import { ScreenHeader, alpha } from '../account/kit';
import { Card } from './parts';

export function WebIntro({ title, icon, heading, intro, points, cta, note, onOpen, onBack, children }: {
  title: string; icon: keyof typeof Ionicons.glyphMap; heading: string; intro: string; points: string[]; cta: string; note: string;
  onOpen: () => void; onBack: () => void; children?: React.ReactNode;
}) {
  const { row } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={title} onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 24 }}>
        <Card style={{ gap: 14 }}>
          <View style={s.badge}><Ionicons name={icon} size={34} color={colors.red} /></View>
          <T style={{ fontFamily: font.black, fontSize: 20 }} accessibilityRole="header">{heading}</T>
          <T style={{ color: colors.muted }}>{intro}</T>
          {points.map((p) => (
            <View key={p} style={{ flexDirection: row, gap: 10, alignItems: 'center' }}>
              <Ionicons name="checkmark-circle" size={20} color={colors.success} />
              <T style={{ flex: 1 }}>{p}</T>
            </View>
          ))}
          <Button title={cta} icon="open-outline" onPress={onOpen} style={{ marginTop: 6 }} />
          <T style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>{note}</T>
        </Card>
        {children}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  badge: { width: 64, height: 64, borderRadius: radius.lg, backgroundColor: alpha(colors.red, 0.08), alignItems: 'center', justifyContent: 'center' },
});
