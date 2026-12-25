// «وش عدسته؟» / Lens Rush – promo card for Home, More and the lens guide. White, with a lens held over a night
// road: outside the lens the headlights flare, inside it the road is clear. No outer margins; no prize talk.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font } from '../theme';
import { T } from '../ui';
import { useDir } from '../discovery/dir';
import { PressableScale, haptic } from '../discovery/motion';
import { getLensData } from './storage';
import { ClearScene, ProblemScene } from './scenes';
import { num, useLensStrings } from './strings';

const ART_W = 132, ART_H = 176, LENS = 92, LX = 22, LY = 54;

export function LensGameCard({ onPress }: { onPress: () => void }) {
  const S = useLensStrings();
  const { row, flip, fwd } = useDir();
  const [best, setBest] = useState(0);
  useEffect(() => { let on = true; getLensData().then((d) => { if (on) setBest(d.best); }).catch(() => {}); return () => { on = false; }; }, []);
  return (
    <PressableScale onPress={() => { haptic.tap(); onPress(); }} to={0.98} accessibilityRole="button" accessibilityLabel={`${S.cardTitle}. ${S.cardSub}. ${S.cardCta}`} style={[s.card, { flexDirection: row }]}>
      <View style={{ flex: 1, padding: 16, gap: 4, justifyContent: 'center' }}>
        <T style={{ fontFamily: font.black, fontSize: 22 }}>{S.cardTitle}</T>
        <T style={{ color: colors.muted, fontSize: 13.5 }}>{S.cardSub}</T>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 12, marginTop: 8, flexWrap: 'wrap' }}>
          <View style={[s.cta, { flexDirection: row }]}>
            <T style={{ color: colors.card, fontFamily: font.bold, fontSize: 14 }}>{S.cardCta}</T>
            <Ionicons name={fwd} size={15} color={colors.card} />
          </View>
          {best > 0 && <T style={{ fontFamily: font.bold, fontSize: 13 }}>{S.cardBest} {num(best)}</T>}
        </View>
      </View>
      <View style={[s.art, flip ? { borderTopLeftRadius: 23, borderBottomLeftRadius: 23 } : { borderTopRightRadius: 23, borderBottomRightRadius: 23 }]} accessible={false}>
        <ProblemScene bg="night_road" fx="night_glare" w={ART_W} h={ART_H} live={false} />
        <View style={s.lens}>
          <View style={{ position: 'absolute', left: -LX - 3, top: -LY - 3 }}><ClearScene bg="night_road" fx="night_glare" w={ART_W} h={ART_H} /></View>
        </View>
        <View style={s.glint} />
      </View>
    </PressableScale>
  );
}

export default LensGameCard;

const s = StyleSheet.create({
  card: { borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, minHeight: ART_H, overflow: 'hidden', alignItems: 'stretch' },
  cta: { minHeight: 44, borderRadius: 999, backgroundColor: colors.red, alignItems: 'center', gap: 4, paddingHorizontal: 16 },
  art: { width: ART_W, height: ART_H, overflow: 'hidden', direction: 'ltr', alignSelf: 'center' },
  lens: { position: 'absolute', left: LX, top: LY, width: LENS, height: LENS, borderRadius: LENS / 2, overflow: 'hidden', borderWidth: 3, borderColor: colors.card },
  glint: { position: 'absolute', left: LX + 14, top: LY + 12, width: 22, height: 8, borderRadius: 4, backgroundColor: colors.card, opacity: 0.85, transform: [{ rotate: '-38deg' }] },
});
