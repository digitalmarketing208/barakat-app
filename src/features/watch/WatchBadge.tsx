import React from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { currencyLabel } from '../../country/money';
import { activeStore } from '../../config';
import { useDir } from '../../discovery/dir';
import type { Status } from './watch';
import { useW } from './strings';

/** Price-drop and back-in-stock badge for one saved item. Renders nothing when there is nothing to say. */
export function WatchBadge({ status }: { status: Status }) {
  const w = useW();
  const { lang } = useI18n();
  const { row } = useDir();
  if (!status.drop && !status.back) return null;
  const cur = currencyLabel(activeStore().currency, lang);
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
  return (
    <View style={{ gap: 4 }}>
      {status.drop > 0 && (
        <View testID="price-drop-badge" accessible accessibilityLabel={w('drop', { n: fmt(status.drop), c: cur })}
          style={{ flexDirection: row, alignItems: 'center', gap: 5, alignSelf: 'flex-start', maxWidth: '100%', flexShrink: 0, backgroundColor: colors.redSoft, borderRadius: radius.pill, paddingHorizontal: 8, minHeight: 24 }}>
          <Ionicons name="trending-down" size={13} color={colors.red} />
          <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 11.5, color: colors.red }}>{w('drop', { n: fmt(status.drop), c: cur })}</Text>
        </View>
      )}
      {status.back && (
        <View testID="back-in-stock-badge" accessible accessibilityLabel={w('back')}
          style={{ flexDirection: row, alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 8, minHeight: 24 }}>
          <Ionicons name="checkmark-circle" size={13} color={colors.success} />
          <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 11.5, color: colors.success }}>{w('back')}</Text>
        </View>
      )}
    </View>
  );
}
