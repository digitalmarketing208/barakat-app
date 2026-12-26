// First screen of the try-on: camera notice, hint about worn glasses and the optional PD. Texts: pdText.ts.
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Sheet } from '../discovery/Sheet';
import { useI18n } from '../i18n';
import { colors, font, radius } from '../theme';
import { Button, T } from '../ui';
import { Icon } from '../kit/Icon';
import { readPd } from './pd';
import { PD_TEXT } from './pdText';

export function PdSheet({ visible, first, pd, offered, onDone, onClose }: {
  visible: boolean; /** Before the camera opens (else: changing the PD later). */ first: boolean;
  pd: number | null; /** PD typed in the prescription step: offered, used only after a tap. */ offered: number | null;
  onDone: (pd: number | null) => void; onClose: () => void;
}) {
  const { lang, rtl, row } = useI18n();
  const x = PD_TEXT[lang === 'ar' ? 'ar' : 'en'];
  const [text, setText] = useState('');
  const [bad, setBad] = useState(false);
  const [help, setHelp] = useState(false);
  const [kb, setKb] = useState(0);
  const [was, setWas] = useState(false);
  if (was !== visible) { setWas(visible); if (visible) { setText(pd ? String(pd) : ''); setBad(false); } }
  // The iPhone keyboard covers the sheet: make room for it (Android resizes by itself).
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const a = Keyboard.addListener('keyboardWillShow', (e) => setKb(e.endCoordinates.height)), b = Keyboard.addListener('keyboardWillHide', () => setKb(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  const submit = () => {
    const v = readPd(text);
    if (Number.isNaN(v)) { setBad(true); return; }
    Keyboard.dismiss(); onDone(v);
  };
  const al = { textAlign: rtl ? 'right' as const : 'left' as const };
  return (
    <Sheet visible={visible} onClose={onClose} title={first ? x.title : x.pd}
      footer={<><Button testID="tryon-pd-go" title={first ? (text.trim() ? x.go : x.skip) : x.done} onPress={submit} /><View style={{ height: kb }} /></>}>
      <View testID="tryon-pd" style={{ gap: 6 }}>
        {first ? <><T style={s.p}>{x.notice}</T><T style={s.p}>{x.off}</T></> : null}
        <View style={{ flexDirection: row, alignItems: 'baseline', gap: 8, marginTop: first ? 10 : 0 }}>
          {first ? <T style={{ fontFamily: font.bold, fontSize: 15 }}>{x.pd}</T> : null}
          <T style={s.small}>{x.opt}</T>
        </View>
        <T style={s.small}>{`${x.why} ${x.kept}`}</T>
        {offered && offered !== pd ? (
          <Pressable testID="tryon-pd-rx" onPress={() => { Keyboard.dismiss(); onDone(offered); }} accessibilityRole="button" style={[s.use, { flexDirection: row }]}>
            <Icon name="doc" size={20} color={colors.ink} />
            <T style={{ flex: 1, fontFamily: font.bold, fontSize: 14 }}>{x.use(offered)}</T>
            <Icon name="chev" size={18} color={colors.ink} flip={rtl} />
          </Pressable>
        ) : null}
        <View style={{ flexDirection: row, alignItems: 'center', gap: 10, marginTop: 4 }}>
          <TextInput testID="tryon-pd-input" value={text} onChangeText={(v) => { setText(v); setBad(false); }} onSubmitEditing={submit} maxLength={11}
            keyboardType="numbers-and-punctuation" inputMode={Platform.OS === 'web' ? 'decimal' : undefined} autoComplete="off" autoCorrect={false} returnKeyType="done"
            placeholder={x.eg} placeholderTextColor={colors.muted} accessibilityLabel={x.pd} style={[s.input, bad && { borderColor: colors.red }]} />
          <T style={{ fontSize: 15 }}>{x.mm}</T>
        </View>
        {bad ? <Text testID="tryon-pd-bad" accessibilityLiveRegion="polite" style={[s.small, al, { color: colors.red, fontFamily: font.bold }]}>{x.bad}</Text> : null}
        <Pressable testID="tryon-pd-how" onPress={() => setHelp((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: help }} style={{ minHeight: 44, justifyContent: 'center' }}>
          <T style={{ fontFamily: font.bold, fontSize: 14, textDecorationLine: 'underline' }}>{x.how}</T>
        </Pressable>
        {help ? <T style={{ fontSize: 14, lineHeight: 24 }}>{x.help}</T> : null}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  p: { fontSize: 15, lineHeight: 24, color: colors.ink },
  small: { fontSize: 13, lineHeight: 20, color: colors.muted },
  use: { alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, marginTop: 6 },
  input: { width: 120, height: 48, borderWidth: 1.5, borderColor: colors.line2, borderRadius: radius.md, backgroundColor: colors.card, color: colors.ink, fontFamily: font.bold, fontSize: 18, textAlign: 'center', padding: 0 },
});
