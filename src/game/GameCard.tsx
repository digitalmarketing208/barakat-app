// Barakat Merge – promo card for the Home and More screens: a lit white shelf with real home-brand frames.
// It never promises a prize on its own: pass `prizes` only when the server config says prizes are on.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { font } from '../theme';
import { T } from '../ui';
import { useDir } from '../discovery/dir';
import { PressableScale, haptic } from '../discovery/motion';
import { getBest } from './storage';
import { Piece, SELFIE, pal } from './art';
import { num, useGameStrings } from './strings';

export function GameCard({ onPress, prizes = false }: { onPress: () => void; prizes?: boolean }) {
  const S = useGameStrings();
  const { row, flip, fwd } = useDir();
  const [best, setBest] = useState(0);
  useEffect(() => { let on = true; getBest().then((b) => { if (on) setBest(b); }).catch(() => {}); return () => { on = false; }; }, []);
  // the shelf of frames sits on the reading-end side of the card
  const side = (n: number) => (flip ? { left: n } : { right: n });
  return (
    <PressableScale onPress={() => { haptic.tap(); onPress(); }} to={0.98} accessibilityRole="button" accessibilityLabel={`${S.cardTitle}. ${S.cardCta}`} style={s.card}>
      <View style={[s.art, side(0)]}>
        <View style={[{ position: 'absolute', top: 16, transform: [{ rotate: '-7deg' }] }, side(30)]}><Piece level={1} width={46} shadow /></View>
        <View style={[{ position: 'absolute', top: 40, transform: [{ rotate: '5deg' }] }, side(8)]}><Piece level={5} width={78} shadow /></View>
        <View style={[{ position: 'absolute', top: 84 }, side(-42)]}><Piece level={SELFIE} width={132} shadow /></View>
        <View style={[s.shelf, side(-10)]} />
      </View>
      <View style={{ gap: 4, maxWidth: '62%', alignSelf: flip ? 'flex-end' : 'flex-start' }}>
        <T style={{ color: pal.ink, fontFamily: font.black, fontSize: 19 }}>{S.cardTitle}</T>
        <T style={{ color: pal.soft, fontSize: 13.5 }}>{prizes ? S.cardSubPrize : S.cardSub}</T>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 12, marginTop: 8, flexWrap: 'wrap' }}>
          <View style={[s.cta, { flexDirection: row }]}>
            <T style={{ color: pal.white, fontFamily: font.bold, fontSize: 14 }}>{S.cardCta}</T>
            <Ionicons name={fwd} size={15} color={pal.white} />
          </View>
          {best > 0 && <T style={{ color: pal.ink, fontFamily: font.bold, fontSize: 13 }}>{S.cardBest} {num(best)}</T>}
        </View>
      </View>
    </PressableScale>
  );
}

export default GameCard;

const s = StyleSheet.create({
  card: {
    marginHorizontal: 20, borderRadius: 24, backgroundColor: pal.white, borderWidth: 1, borderColor: pal.line, padding: 18, minHeight: 158, overflow: 'hidden', justifyContent: 'center',
    shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3,
  },
  art: { position: 'absolute', top: 0, bottom: 0, width: 150, direction: 'ltr' },
  shelf: { position: 'absolute', top: 132, width: 112, height: 3, borderRadius: 2, backgroundColor: pal.ink },
  cta: { minHeight: 44, borderRadius: 999, backgroundColor: pal.red, alignItems: 'center', gap: 4, paddingHorizontal: 16 },
});
