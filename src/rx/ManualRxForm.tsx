// Manual prescription entry (SPH, CYL, AXIS per eye, optional ADD, PD single or per eye) as dropdowns.
// Arabic RTL and English. Values and attribute format: ./manualRx.ts (matches the website lens flow).
import React, { memo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ic } from '../ui/new-b/kit';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import {
  ADD_OPTIONS, AXIS_OPTIONS, CYL_OPTIONS, EyeEntry, ManualRx, PD_EYE_OPTIONS, PD_OPTIONS, SPH_OPTIONS, manualRxIssue, needsAxis,
} from './manualRx';

type DDProps = { label: string; value: string; options: string[]; onPick: (v: string) => void; testID?: string; optional?: boolean; initial?: string; disabled?: boolean; bad?: boolean; hideLabel?: boolean };

/** One dropdown: a field that opens a list sheet. Numbers stay left-to-right in Arabic too. */
const Dropdown = memo(function Dropdown({ label, value, options, onPick, testID, optional, initial, disabled, bad }: DDProps) {
  const { lang } = useI18n();
  const ar = lang === 'ar';
  const [open, setOpen] = useState(false);
  const list = optional ? ['', ...options] : options;
  const start = Math.max(0, list.indexOf(value || initial || ''));
  return (
    <View style={{ flex: 1, gap: 4, opacity: disabled ? 0.4 : 1 }}>
      <Pressable testID={testID} disabled={disabled} accessibilityRole="button" accessibilityLabel={`${label}: ${value || (ar ? 'غير محدد' : 'not set')}`}
        onPress={() => setOpen(true)} style={[st.field, bad && { borderColor: colors.red, borderWidth: 2 }]}>
        <Text style={[st.val, !value && { color: colors.muted }]}>{value || '—'}</Text>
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

/** PD stepper (design 09b): minus, value, plus. Steps through the same option list as the dropdown. */
function PdStepper({ label, value, options, initial, onPick, testID, bad }: { label: string; value: string; options: string[]; initial: string; onPick: (v: string) => void; testID?: string; bad?: boolean }) {
  const i = options.indexOf(value);
  const at = (d: number) => {
    const base = i >= 0 ? i : options.indexOf(initial);
    onPick(options[Math.max(0, Math.min(options.length - 1, i >= 0 ? base + d : base))]);
  };
  return (
    <View testID={testID} style={[st.step, bad && { borderColor: colors.red, borderWidth: 2 }]} accessibilityRole="adjustable" accessibilityLabel={`${label}: ${value || '—'}`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => at(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <Pressable testID={testID ? `${testID}-minus` : undefined} onPress={() => at(-1)} hitSlop={6} accessibilityRole="button" accessibilityLabel="-" style={st.stepBtn}><Ic name="minus" size={22} color={colors.ink} /></Pressable>
      <Text style={[st.stepVal, !value && { color: colors.muted }]}>{value || initial}</Text>
      <Pressable testID={testID ? `${testID}-plus` : undefined} onPress={() => at(1)} hitSlop={6} accessibilityRole="button" accessibilityLabel="+" style={st.stepBtn}><Ic name="plus" size={22} color={colors.ink} /></Pressable>
    </View>
  );
}

function ManualRxFormImpl({ value, onChange, issueField }: { value: ManualRx; onChange: (v: ManualRx) => void; issueField?: string | null }) {
  const { lang, row } = useI18n();
  const ar = lang === 'ar';
  const setEye = (side: 'right' | 'left', patch: Partial<EyeEntry>) => {
    const e = { ...value[side], ...patch };
    if (!needsAxis(e)) e.axis = '';
    onChange({ ...value, [side]: e });
  };
  // Grid as on a prescription: the eye label on the reading start, then SPH, CYL, AXIS always left to right.
  const eye = (side: 'right' | 'left') => {
    const e = value[side];
    const bad = (f: string) => issueField === `${side}.${f}`;
    return (
      <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }} testID={`rx-eye-${side}`}>
        <View style={{ width: 56 }}>
          <T style={{ fontFamily: font.bold, fontSize: 16, color: colors.ink }}>{side === 'right' ? (ar ? 'اليمين' : 'Right') : (ar ? 'اليسار' : 'Left')}</T>
          <T style={{ fontSize: 13, color: colors.muted }}>{side === 'right' ? 'OD' : 'OS'}</T>
        </View>
        <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
          <Dropdown testID={`rx-${side}-sph`} label="SPH" value={e.sph} options={SPH_OPTIONS} initial="0.00" bad={bad('sph')} onPick={(v) => setEye(side, { sph: v })} />
          <Dropdown testID={`rx-${side}-cyl`} label="CYL" value={e.cyl} options={CYL_OPTIONS} initial="0.00" optional onPick={(v) => setEye(side, { cyl: v })} />
          <Dropdown testID={`rx-${side}-axis`} label="AXIS" value={e.axis} options={AXIS_OPTIONS} initial="90" bad={bad('axis')} disabled={!needsAxis(e)} onPick={(v) => setEye(side, { axis: v })} />
        </View>
      </View>
    );
  };
  const dual = value.pdMode === 'dual';
  const issue = issueField ? manualRxIssue(value) : null;
  return (
    <View style={{ gap: 12 }} testID="rx-manual">
      <View style={{ flexDirection: row, gap: 10 }}>
        <View style={{ width: 56 }} />
        <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
          {['SPH', 'CYL', 'AXIS'].map((h) => <Text key={h} style={[st.lbl, { flex: 1 }]}>{h}</Text>)}
        </View>
      </View>
      {eye('right')}
      {eye('left')}
      {issue ? (
        <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Ic name="alert" size={20} color={colors.red} />
          <T style={{ flex: 1, fontSize: 14, color: colors.red }}>{ar ? issue.ar : issue.en}</T>
        </View>
      ) : null}
      <View style={{ flexDirection: row, alignItems: 'center', gap: 10, marginTop: 4 }}>
        <View style={{ width: 56 }}><T style={{ fontFamily: font.bold, fontSize: 14, color: colors.ink }}>ADD</T><T style={{ fontSize: 12, color: colors.muted }}>{ar ? 'اختياري' : 'Optional'}</T></View>
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <Dropdown testID="rx-add" label="ADD" value={value.add} options={ADD_OPTIONS} optional initial="+1.50" hideLabel onPick={(v) => onChange({ ...value, add: v })} />
        </View>
      </View>
      <T style={{ fontFamily: font.bold, fontSize: 15, color: colors.ink, marginTop: 8 }}>{ar ? 'المسافة بين الحدقتين PD' : 'Pupil distance (PD)'}</T>
      <View style={{ flexDirection: row, gap: 12 }}>
        {dual ? (<>
          <View style={{ flex: 1, gap: 4 }}><T style={{ fontSize: 12, color: colors.muted }}>{ar ? 'يمين' : 'Right'}</T>
            <PdStepper testID="rx-pd-r" label={ar ? 'PD يمين' : 'PD right'} value={value.pdR} options={PD_EYE_OPTIONS} initial="31" bad={issueField === 'pd'} onPick={(v) => onChange({ ...value, pdR: v })} /></View>
          <View style={{ flex: 1, gap: 4 }}><T style={{ fontSize: 12, color: colors.muted }}>{ar ? 'يسار' : 'Left'}</T>
            <PdStepper testID="rx-pd-l" label={ar ? 'PD يسار' : 'PD left'} value={value.pdL} options={PD_EYE_OPTIONS} initial="31" bad={issueField === 'pd'} onPick={(v) => onChange({ ...value, pdL: v })} /></View>
        </>) : (<>
          <View style={{ flex: 1 }}><PdStepper testID="rx-pd" label="PD" value={value.pd} options={PD_OPTIONS} initial="62" bad={issueField === 'pd'} onPick={(v) => onChange({ ...value, pd: v })} /></View>
          <View style={{ flex: 1 }}>
            <Pressable testID="rx-pd-mode" accessibilityRole="switch" accessibilityState={{ checked: dual }} onPress={() => onChange({ ...value, pdMode: 'dual', pd: '', pdR: '', pdL: '' })} style={st.pdMode}>
              <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.ink, textAlign: 'center' }}>{ar ? 'PD لكل عين' : 'PD per eye'}</Text>
            </Pressable>
          </View>
        </>)}
      </View>
      {dual ? (
        <Pressable testID="rx-pd-mode" accessibilityRole="switch" accessibilityState={{ checked: dual }} onPress={() => onChange({ ...value, pdMode: 'single', pd: '', pdR: '', pdL: '' })}
          style={{ flexDirection: row, alignItems: 'center', gap: 12, minHeight: 44 }}>
          <View style={[st.chk, { backgroundColor: colors.red, borderColor: colors.red }]}><Ic name="check" size={16} color="#FFFFFF" weight={2.4} /></View>
          <T style={{ flex: 1, fontSize: 15 }}>{ar ? 'وصفتي فيها PD لكل عين (مثل 31 / 31)' : 'My prescription has a PD for each eye (e.g. 31 / 31)'}</T>
        </Pressable>
      ) : null}
      <View style={[st.note, { flexDirection: row }]}>
        <Ic name="info" size={22} color={colors.text} />
        <T style={{ flex: 1, fontSize: 14, lineHeight: 22 }}>{ar ? 'نراجع كل وصفة قبل التصنيع ونتواصل معك إذا احتجنا توضيحاً. AXIS مطلوب فقط عندما يكون CYL غير صفر' : 'We check every prescription before making your lenses and contact you if anything is unclear. AXIS is needed only when CYL is not 0'}</T>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  lbl: { fontFamily: font.bold, fontSize: 13, color: colors.muted, textAlign: 'center' },
  field: { height: 48, borderWidth: 1, borderColor: colors.line2, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, backgroundColor: colors.card },
  val: { fontFamily: font.regular, fontSize: 16, color: colors.ink, writingDirection: 'ltr' },
  step: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: colors.line2, borderRadius: radius.md, backgroundColor: colors.card, paddingHorizontal: 6 },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepVal: { fontFamily: font.bold, fontSize: 18, color: colors.ink, writingDirection: 'ltr' },
  pdMode: { height: 52, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  chk: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' },
  note: { gap: 10, alignItems: 'flex-start', padding: 14, borderRadius: 12, backgroundColor: colors.stage, marginTop: 4 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(17,17,17,0.45)' },
  sheet: { position: 'absolute', left: 24, right: 24, top: '15%', bottom: '15%', backgroundColor: colors.card, borderRadius: radius.md, padding: 12 },
  opt: { height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  optTxt: { fontFamily: font.medium, fontSize: 16, color: colors.text, writingDirection: 'ltr' },
});

export const ManualRxForm = memo(ManualRxFormImpl);
