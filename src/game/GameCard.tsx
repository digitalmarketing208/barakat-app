// Barakat Merge – promo card for the Home and More screens. Dark, like the display case it opens.
// It never promises a prize on its own: pass `prizes` only when the server config says prizes are on.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { font } from '../theme';
import { T } from '../ui';
import { useDir } from '../discovery/dir';
import { PressableScale, haptic } from '../discovery/motion';
import { getBest } from './storage';
import { Piece, pal } from './art';
import { num, useGameStrings } from './strings';

export function GameCard({ onPress, prizes = false }: { onPress: () => void; prizes?: boolean }) {
  const S = useGameStrings();
  const { row, flip, fwd } = useDir();
  const [best, setBest] = useState(0);
  useEffect(() => { let on = true; getBest().then((b) => { if (on) setBest(b); }).catch(() => {}); return () => { on = false; }; }, []);
  // the art hangs off the reading-end edge of the card
  const side = (n: number) => (flip ? { left: n } : { right: n });
  return (
    <PressableScale onPress={() => { haptic.tap(); onPress(); }} to={0.98} accessibilityRole="button" accessibilityLabel={`${S.cardTitle}. ${S.cardCta}`} style={s.card}>
      <View style={[s.art, side(0)]}>
        <View style={[s.ring, side(-88)]} />
        <View style={[{ position: 'absolute', top: 12 }, side(-48)]}><Piece level={9} size={126} /></View>
        <View style={[{ position: 'absolute', top: 6 }, side(66)]}><Piece level={6} size={42} /></View>
        <View style={[{ position: 'absolute', top: 62 }, side(86)]}><Piece level={3} size={28} /></View>
        <View style={[{ position: 'absolute', top: 104 }, side(70)]}><Piece level={0} size={18} /></View>
      </View>
      <View style={{ paddingEnd: 0, gap: 4, maxWidth: '60%', alignSelf: flip ? 'flex-end' : 'flex-start' }}>
        <T style={{ color: pal.white, fontFamily: font.black, fontSize: 22 }}>{S.cardTitle}</T>
        <T style={{ color: pal.beige, fontSize: 13.5 }}>{prizes ? S.cardSubPrize : S.cardSub}</T>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 12, marginTop: 8 }}>
          <View style={[s.cta, { flexDirection: row }]}>
            <T style={{ color: pal.white, fontFamily: font.bold, fontSize: 14 }}>{S.cardCta}</T>
            <Ionicons name={fwd} size={15} color={pal.white} />
          </View>
          {best > 0 && <T style={{ color: pal.gold, fontFamily: font.bold, fontSize: 13 }}>{S.cardBest} {num(best)}</T>}
        </View>
      </View>
    </PressableScale>
  );
}

export default GameCard;

const s = StyleSheet.create({
  card: { borderRadius: 24, backgroundColor: pal.ink, borderWidth: 1, borderColor: pal.gold, padding: 18, minHeight: 150, overflow: 'hidden', justifyContent: 'center' },
  art: { position: 'absolute', top: 0, bottom: 0, width: 170, direction: 'ltr' },
  ring: { position: 'absolute', top: -26, width: 200, height: 200, borderRadius: 100, borderWidth: 1, borderColor: pal.gold, opacity: 0.4 },
  cta: { minHeight: 44, borderRadius: 999, backgroundColor: pal.red, alignItems: 'center', gap: 4, paddingHorizontal: 16 },
});
