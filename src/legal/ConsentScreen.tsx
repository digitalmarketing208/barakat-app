// First-run consent step. Required: accept terms + privacy. Optional, separate: marketing messages.
// Used inside OnboardingGate (outside the navigator), so legal texts open in a modal instead of a route.
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, gutter, radius } from '../theme';
import { useI18n } from '../i18n';
import { Button, T, BrandSwitch } from '../ui';
import { ScreenHeader, tap, useL } from '../account/kit';
import { useDir } from '../discovery/dir';
import { LegalContent, legalTitle } from './LegalContent';
import type { LegalDocId } from './docs';
import { saveConsent } from './consent';

function Check({ on, onPress, label, children }: { on: boolean; onPress: () => void; label: string; children: React.ReactNode }) {
  const { row } = useDir();
  return (
    <View style={[s.check, { flexDirection: row }]}>
      <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} hitSlop={6}
        style={s.box}>
        <Ionicons name={on ? 'checkbox' : 'square-outline'} size={28} color={on ? colors.black : colors.muted} />
      </Pressable>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

export function ConsentScreen({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { lang, setLang } = useI18n();
  const { row } = useDir();
  const L = useL();
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [doc, setDoc] = useState<LegalDocId | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!terms || busy) return;
    setBusy(true);
    await saveConsent(marketing);
    onDone();
  };
  // Separate 44pt link buttons (inline text links are too small to tap reliably).
  const link = (id: LegalDocId, text: string) => (
    <Pressable onPress={() => setDoc(id)} accessibilityRole="link" accessibilityLabel={text} hitSlop={4} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}>
      <T style={{ color: colors.black, fontFamily: font.bold, textDecorationLine: 'underline', fontSize: 14 }}>{text}</T>
    </Pressable>
  );

  return (
    <View style={[s.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="dark" />
      <View style={{ flexDirection: row, justifyContent: 'flex-end' }}>
        <Pressable onPress={() => { tap(); setLang(lang === 'ar' ? 'en' : 'ar'); }} accessibilityRole="button" accessibilityLabel={L('Switch to English', 'التبديل إلى العربية')} hitSlop={8} style={s.langBtn}>
          <T style={{ color: colors.text, fontFamily: font.bold, fontSize: 14 }}>{lang === 'ar' ? 'English' : 'العربية'}</T>
        </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 16, paddingVertical: 12 }}>
        <View style={s.bigIc}><Ionicons name="shield-checkmark" size={44} color={colors.black} /></View>
        <T style={s.title} accessibilityRole="header">{L('خصوصيتك تهمنا', 'Your privacy matters')}</T>
        <T style={s.sub}>{L(
          'نحن البركات للنظارات. نعالج بياناتك وفق نظام حماية البيانات الشخصية، ولك حق الاطلاع والتصحيح والحذف وسحب الموافقة في أي وقت.',
          'We are Barakat Optical. We process your data under the Personal Data Protection Law, and you can access, correct, delete or withdraw consent at any time.',
        )}</T>

        <Check on={terms} onPress={() => setTerms((v) => !v)} label={L('أوافق على الشروط وسياسة الخصوصية (مطلوب)', 'I accept the terms and privacy policy (required)')}>
          <T style={{ fontSize: 14 }}>{L('أوافق على الشروط والأحكام وسياسة الخصوصية (مطلوب)', 'I accept the terms & conditions and the privacy policy (required)')}</T>
        </Check>
        <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8, marginTop: -6 }}>
          {link('terms', L('الشروط والأحكام', 'Terms & conditions'))}
          {link('privacy', L('سياسة الخصوصية', 'Privacy policy'))}
        </View>

        <View style={[s.check, { flexDirection: row }]}>
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: font.bold, fontSize: 14 }}>{L('رسائل العروض (اختياري)', 'Offers and news (optional)')}</T>
            <T style={{ color: colors.muted, fontSize: 12 }}>{L('عروض وتنبيهات تسويقية من البركات. يمكنك إيقافها في أي وقت.', 'Marketing offers from Barakat. You can turn this off at any time.')}</T>
          </View>
          <BrandSwitch value={marketing} onValueChange={(v) => { tap(); setMarketing(v); }}
            accessibilityLabel={L('رسائل العروض (اختياري)', 'Offers and news (optional)')} />
        </View>
      </ScrollView>

      <Button testID="consent-continue" title={L('متابعة', 'Continue')} onPress={() => { void submit(); }} disabled={!terms} loading={busy} />

      <Modal visible={!!doc} animationType="slide" onRequestClose={() => setDoc(null)}>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          {doc ? (
            <>
              <ScreenHeader title={legalTitle(doc, lang)} onBack={() => setDoc(null)} />
              <LegalContent doc={doc} bottomPad={insets.bottom + 32} />
            </>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

export default ConsentScreen;

const s = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: gutter, backgroundColor: colors.bg },
  langBtn: { paddingHorizontal: 14, minHeight: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  bigIc: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  title: { fontFamily: font.black, fontSize: 22, textAlign: 'center' },
  sub: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  box: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  check: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 14, alignItems: 'center', gap: 12, minHeight: 56 },
});
