import React, { useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { useDir } from '../discovery/dir';
import { activeStore } from '../config';
import { currencyLabel } from '../country/money';
import { policy, deliveryDate } from './policy';
import { useK } from './strings';

type Cell = { icon: keyof typeof Ionicons.glyphMap; text: string };

/**
 * Trust cells. product: delivery date, free delivery, returns, warranty. cart: returns, warranty, secure payment.
 * Four cells in a row; two per row under 360dp. The row is information only, not a button.
 */
export function TrustRow({ variant }: { variant: 'product' | 'cart' }) {
  const { lang } = useI18n();
  const { row } = useDir();
  const k = useK();
  const narrow = useWindowDimensions().width < 360;
  const store = activeStore();
  const by = useMemo(() => deliveryDate(lang), [lang]);
  const cur = currencyLabel(store.currency, lang);
  const returns: Cell = { icon: 'refresh-outline', text: k('returns', { n: policy.returnDays }) };
  const warranty: Cell = { icon: 'shield-checkmark-outline', text: k('warranty', { n: policy.warrantyMonths }) };
  const cells: Cell[] = variant === 'product'
    ? [
      { icon: 'rocket-outline', text: by ? k('delivery', { d: by }) : k('deliveryNoDate') },
      // Unknown threshold (0 or missing) is omitted rather than shown wrong.
      ...(store.freeDeliveryOver > 0 ? [{ icon: 'bag-check-outline' as const, text: k('freeOver', { n: store.freeDeliveryOver, cur }) }] : []),
      returns, warranty,
    ]
    : [returns, warranty, { icon: 'lock-closed-outline', text: k('secure') }];
  return (
    <View testID="trust-row" style={{ flexDirection: row, flexWrap: 'wrap', rowGap: 12 }}>
      {cells.map((c) => (
        <View key={c.icon} accessible accessibilityLabel={c.text} style={{ width: narrow ? '50%' : `${100 / cells.length}%`, alignItems: 'center', gap: 4, paddingHorizontal: 4 }}>
          <Ionicons name={c.icon} size={18} color={colors.black} />
          <T style={{ fontSize: 12, textAlign: 'center' }}>{c.text}</T>
        </View>
      ))}
    </View>
  );
}
