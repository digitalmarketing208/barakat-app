// "Search by photo" entry card in the search overlay (design app 54). Shown only with the photoSearch flag.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../theme';
import { useDir } from '../discovery/dir';
import { T } from '../ui';

export function PhotoSearchEntry({ onPhoto }: { onPhoto: () => void }) {
  const { row, lang } = useDir();
  const ar = lang === 'ar';
  return (
    <View testID="vsearch-entry" style={st.card}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
        <Ionicons name="camera-outline" size={22} color={colors.red} />
        <T style={{ flex: 1, fontFamily: font.black, fontSize: 17 }}>{ar ? 'ابحث بالصورة' : 'Search by photo'}</T>
        <View style={st.new}><Text style={st.newTxt}>{ar ? 'جديد' : 'New'}</Text></View>
      </View>
      <T style={{ color: colors.muted, fontSize: 14, lineHeight: 22 }}>{ar ? 'صوّر نظارة أعجبتك، أو ارفع صورة لها أو لشخص يلبسها، ونعرض لك الأقرب لها من نظاراتنا' : 'Take a photo of a frame you like, or upload one of it or of someone wearing it, and we show the closest frames we have'}</T>
      <View style={{ flexDirection: row, gap: 10 }}>
        <Pressable onPress={onPhoto} accessibilityRole="button" style={[st.btn, st.btnRed, { flexDirection: row }]}><Ionicons name="camera" size={18} color={colors.onBrand} /><Text style={[st.btnTxt, { color: colors.onBrand }]}>{ar ? 'التقط صورة' : 'Take a photo'}</Text></Pressable>
        <Pressable onPress={onPhoto} accessibilityRole="button" style={[st.btn, { flexDirection: row }]}><Ionicons name="images-outline" size={18} color={colors.text} /><Text style={st.btnTxt}>{ar ? 'اختر صورة' : 'Choose a photo'}</Text></Pressable>
      </View>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
        <Ionicons name="lock-closed-outline" size={14} color={colors.muted} />
        <T style={{ flex: 1, color: colors.muted, fontSize: 12 }}>{ar ? 'لا نحفظ صورتك ولا نستخدمها للتعرف على الوجوه' : 'We do not keep your photo or use it to recognise faces'}</T>
      </View>
    </View>
  );
}
const st = StyleSheet.create({
  card: { margin: 16, padding: 14, gap: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  new: { backgroundColor: colors.redSoft, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  newTxt: { fontFamily: font.bold, fontSize: 11, color: colors.red },
  btn: { flex: 1, minHeight: 48, borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.text, alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnRed: { backgroundColor: colors.red, borderColor: colors.red },
  btnTxt: { fontFamily: font.bold, fontSize: 14, color: colors.text },
});
