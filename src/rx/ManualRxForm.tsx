// Manual prescription entry (SPH, CYL, AXIS per eye, optional ADD, PD single or per eye) as dropdowns.
// Arabic RTL and English. Values and attribute format: ./manualRx.ts (matches the website lens flow).
import React, { memo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '../kit/Ion';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import {
  ADD_OPTIONS, AXIS_OPTIONS, CYL_OPTIONS, EyeEntry, ManualRx, PD_EYE_OPTIONS, PD_OPTIONS, SPH_OPTIONS, needsAxis,
} from './manualRx';

type DDProps = { label: string; value: string; options: string[]; onPick: (v: string) => void; testID?: string; optional?: boolean; initial?: string; disabled?: boolean };

/** One dropdown: a field that opens a list sheet. Numbers stay left-to-right in Arabic too. */
const Dropdown = memo(function Dropdown({ label, value, options, onPick, testID, optional, initial, disabled }: DDProps) {
  const { lang } = useI18n();
  const ar = lang === 'ar';
  const [open, setOpen] = useState(false);
  const list = optional ? ['', ...options] : options;
  const start = Math.max(0, list.indexOf(value || initial || ''));
  return (
    <View style={{ flex: 1, gap: 4, opacity: disabled ? 0.4 : 1 }}>
      <Text style={st.lbl} numberOfLines={1}>{label}</Text>
      <Pressable testID={testID} disabled={disabled} accessibilityRole="button" accessibilityLabel={`${label}: ${value || (ar ? 'غير محدد' : 'not set')}`}
        onPress={() => setOpen(true)} style={[st.field, !!value && { borderColor: colors.black }]}>
        <Text style={[st.val, !value && { color: colors.muted }]}>{value || '—'}</Text>
        <Ionicons name="chevron-down" size={14} color={colors.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={st.scrim} onPress={() => setOpen(false)} accessibilityLabel={ar ? 'إغلاق' : 'Close'} />
        <View style={st.sheet}>
          <T style={{ fontFamily: font.black, fontSize: 16, textAlign: 'center', marginBottom: 8 }}>{label}</T>
          <FlatList data={list} keyExtractor={(x) => x || 'none'} initialScrollIndex={start} getItemLayout={(_, i) => ({ length: 48, offset: 48 * i, index: i })}
            renderItem={({ item }) => {
              const on = item === value;
              return (
                <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { onPick(item); setOpen(false); }}
                  style={[st.opt, on && { backgroundColor: colors.surfaceAlt }]}>
                  <Text style={[st.optTxt, on && { fontFamily: font.black, color: colors.red }]}>{item || (ar ? 'بدون' : 'None')}</Text>
                </Pressable>
              );
            }} />
        </View>
      </Modal>
    </View>
  );
});

function ManualRxFormImpl({ value, onChange, issueField }: { value: ManualRx; onChange: (v: ManualRx) => void; issueField?: string | null }) {
  const { lang, row } = useI18n();
  const ar = lang === 'ar';
  const setEye = (side: 'right' | 'left', patch: Partial<EyeEntry>) => {
    const e = { ...value[side], ...patch };
    if (!needsAxis(e)) e.axis = '';
    onChange({ ...value, [side]: e });
  };
  const eye = (side: 'right' | 'left') => {
    const e = value[side];
    const bad = issueField?.startsWith(side);
    return (
      <View style={[st.eye, bad && { borderColor: colors.red }]} testID={`rx-eye-${side}`}>
        <T style={{ fontFamily: font.bold, fontSize: 14 }}>{side === 'right' ? (ar ? 'العين اليمنى (OD)' : 'Right eye (OD)') : (ar ? 'العين اليسرى (OS)' : 'Left eye (OS)')}</T>
        <View style={{ flexDirection: row, gap: 8 }}>
          <Dropdown testID={`rx-${side}-sph`} label="SPH" value={e.sph} options={SPH_OPTIONS} initial="0.00" onPick={(v) => setEye(side, { sph: v })} />
          <Dropdown testID={`rx-${side}-cyl`} label="CYL" value={e.cyl} options={CYL_OPTIONS} initial="0.00" optional onPick={(v) => setEye(side, { cyl: v })} />
          <Dropdown testID={`rx-${side}-axis`} label="AXIS" value={e.axis} options={AXIS_OPTIONS} initial="90" disabled={!needsAxis(e)} onPick={(v) => setEye(side, { axis: v })} />
        </View>
      </View>
    );
  };
  const dual = value.pdMode === 'dual';
  return (
    <View style={{ gap: 10 }} testID="rx-manual">
      {eye('right')}
      {eye('left')}
      <View style={[st.eye, issueField === 'pd' && { borderColor: colors.red }]}>
        <View style={{ flexDirection: row, gap: 8 }}>
          <Dropdown testID="rx-add" label={ar ? 'ADD (اختياري)' : 'ADD (optional)'} value={value.add} options={ADD_OPTIONS} optional initial="+1.50" onPick={(v) => onChange({ ...value, add: v })} />
          {dual ? (<>
            <Dropdown testID="rx-pd-r" label={ar ? 'PD يمين' : 'PD right'} value={value.pdR} options={PD_EYE_OPTIONS} initial="31" onPick={(v) => onChange({ ...value, pdR: v })} />
            <Dropdown testID="rx-pd-l" label={ar ? 'PD يسار' : 'PD left'} value={value.pdL} options={PD_EYE_OPTIONS} initial="31" onPick={(v) => onChange({ ...value, pdL: v })} />
          </>) : <Dropdown testID="rx-pd" label={ar ? 'PD (مم)' : 'PD (mm)'} value={value.pd} options={PD_OPTIONS} initial="62" onPick={(v) => onChange({ ...value, pd: v })} />}
        </View>
        <Pressable testID="rx-pd-mode" accessibilityRole="switch" accessibilityState={{ checked: dual }} onPress={() => onChange({ ...value, pdMode: dual ? 'single' : 'dual', pd: '', pdR: '', pdL: '' })}
          style={{ flexDirection: row, alignItems: 'center', gap: 8, minHeight: 44 }}>
          <Ionicons name={dual ? 'checkbox' : 'square-outline'} size={20} color={dual ? colors.red : colors.muted} />
          <T style={{ flex: 1, fontSize: 13 }}>{ar ? 'وصفتي فيها PD لكل عين (مثل 31 / 31)' : 'My prescription has a PD for each eye (e.g. 31 / 31)'}</T>
        </Pressable>
      </View>
      <T style={{ color: colors.muted, fontSize: 12 }}>{ar ? 'AXIS مطلوب فقط عندما يكون CYL غير صفر. سيراجع فريقنا القياسات قبل تجهيز العدسات' : 'AXIS is needed only when CYL is not 0. Our team checks the numbers before making your lenses'}</T>
    </View>
  );
}

const st = StyleSheet.create({
  eye: { gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, padding: 10 },
  lbl: { fontFamily: font.bold, fontSize: 12, color: colors.muted, textAlign: 'center' },
  field: { minHeight: 44, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 6, backgroundColor: colors.card },
  val: { fontFamily: font.bold, fontSize: 14, color: colors.text, writingDirection: 'ltr' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(17,17,17,0.45)' },
  sheet: { position: 'absolute', left: 24, right: 24, top: '15%', bottom: '15%', backgroundColor: colors.card, borderRadius: radius.md, padding: 12 },
  opt: { height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  optTxt: { fontFamily: font.medium, fontSize: 16, color: colors.text, writingDirection: 'ltr' },
});

export const ManualRxForm = memo(ManualRxFormImpl);
