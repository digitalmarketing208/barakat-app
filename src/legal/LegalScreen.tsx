import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors } from '../theme';
import { useI18n } from '../i18n';
import { ScreenHeader } from '../account/kit';
import type { RootParams } from '../types';
import { LegalContent, legalTitle } from './LegalContent';
import { LEGAL_DOCS, type LegalDocId } from './docs';

/** Route 'Legal' with param { doc: 'privacy' | 'terms' | 'spin-terms' | 'rewards-terms' } (defaults to privacy). */
export default function LegalScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const route = useRoute<RouteProp<RootParams, 'Legal'>>();
  const { lang } = useI18n();
  const insets = useSafeAreaInsets();
  // Deep links (barakat://legal/:doc) can carry anything: unknown documents fall back to the privacy policy.
  const raw = route.params?.doc as string | undefined;
  const doc: LegalDocId = raw && Object.prototype.hasOwnProperty.call(LEGAL_DOCS, raw) ? (raw as LegalDocId) : 'privacy';
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={legalTitle(doc, lang)} onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Tabs' as never))} />
      <LegalContent doc={doc} bottomPad={insets.bottom + 24} />
    </View>
  );
}
