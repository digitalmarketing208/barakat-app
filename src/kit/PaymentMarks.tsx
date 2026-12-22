import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Rect, Text as SText } from 'react-native-svg';
import { colors } from '../theme';
import { useDir } from '../discovery/dir';
import { activeCountry } from '../config';
import { PAYMENTS, PayMethod, PaymentsConfig } from './payments';
import { useK } from './strings';

const LABEL: Record<PayMethod, string> = {
  mada: 'mada', visa: 'VISA', mastercard: '', applepay: 'Pay', tabby: 'tabby', tamara: 'tamara', stcpay: 'stc pay', cod: 'COD',
};

function Mark({ m }: { m: PayMethod }) {
  const W = 44, H = 28, ink = colors.muted;
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Rect x={0.5} y={0.5} width={W - 1} height={H - 1} rx={5} fill="none" stroke={colors.line} />
      {m === 'mastercard' ? (<>
        <Circle cx={17} cy={14} r={7} fill="none" stroke={ink} strokeWidth={1.5} />
        <Circle cx={27} cy={14} r={7} fill="none" stroke={ink} strokeWidth={1.5} />
      </>) : (
        <SText x={W / 2} y={18} fontSize={m === 'stcpay' ? 8 : 10} fontWeight="700" fill={ink} textAnchor="middle">{LABEL[m]}</SText>
      )}
    </Svg>
  );
}

/** Small monochrome marks for the configured methods. Renders nothing (no space) when none are configured. */
export function PaymentMarks({ config }: { config?: PaymentsConfig }) {
  const { row } = useDir();
  const k = useK();
  const methods = (config ?? PAYMENTS[activeCountry()]).methods;
  if (!methods.length) return null;
  return (
    <View testID="payment-marks" accessible accessibilityLabel={`${k('payMarks')}: ${methods.map((m) => LABEL[m] || 'Mastercard').join(', ')}`}
      style={{ flexDirection: row, flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {methods.map((m) => <Mark key={m} m={m} />)}
    </View>
  );
}
