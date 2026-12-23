// Eye-test / hearing-test booking. Posts to the booking Apps Script (EXPO_PUBLIC_BOOKING_URL), which sends the
// WhatsApp confirmation. When the env is unset or the request fails, a prefilled WhatsApp message is used instead.
import React, { useEffect, useMemo, useState } from 'react';
import { Keyboard, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { Button, Chip, T, BrandSwitch } from '../ui';
import { BranchType, branchName, findBranch } from '../branches';
import { whatsapp } from '../links';
import { useNearest } from '../useNearest';
import { useAuth } from '../auth';
import type { RootParams } from '../types';
import { ScreenHeader, tap, useL } from '../account/kit';
import { scheduleBookingReminder } from '../account/reminders';
import { bookingEnabled, postBooking } from '../central/api';
import { BranchPicker } from '../central/BranchPicker';
import { fmt12, ksaDate, ksaNow, slotsFor } from '../central/hours';
import { Card, Field, Note, Success } from '../central/parts';
import { displayMobile, validName } from '../central/phone';
import { HEARING, activeCountry } from '../config';
import { normalizeMobileFor } from '../country/phone';
import { DAYS, useC } from '../central/strings';

const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

// Android: keep the focused field above the keyboard (same approach as Cart). iOS uses automaticallyAdjustKeyboardInsets.
function useKbHeight() {
  const [kb, setKb] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const a = Keyboard.addListener('keyboardDidShow', (e) => setKb(e.endCoordinates.height));
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  return kb;
}

export default function BookingScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const route = useRoute<RouteProp<RootParams, 'Booking'>>();
  const { t, row, rtl, lang } = useI18n();
  const L = useL();
  const c = useC();
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const kb = useKbHeight();
  const bottomPad = kb > 0 ? kb + 24 : insets.bottom + 24;
  const initial = findBranch(route.params?.branch);
  const [type, setType] = useState<BranchType>(HEARING ? initial?.type ?? 'optical' : 'optical');
  const { list } = useNearest(type);
  const [code, setCode] = useState<string | null>(initial && (HEARING || initial.type === 'optical') ? initial.code : null);
  const [offset, setOffset] = useState(0);
  const [slot, setSlot] = useState<string | null>(null);
  const p = auth.profile;
  const [name, setName] = useState(p ? [p.firstName, p.lastName].filter(Boolean).join(' ') : '');
  const [mobile, setMobile] = useState(p?.phone ? displayMobile(p.phone, activeCountry()) : '');
  const [errs, setErrs] = useState<{ name?: string; mobile?: string }>({});
  const [remind, setRemind] = useState(true);
  const [reminded, setReminded] = useState(false);
  const [state, setState] = useState<{ k: 'form' } | { k: 'sending' } | { k: 'done'; ref?: string } | { k: 'failed' }>({ k: 'form' });

  const branch = list.find((b) => b.code === code) ?? list[0];

  const [openedAt] = useState(() => Date.now()); // the day list is fixed when the screen opens
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ offset: i, ...ksaDate(openedAt, i) })), [openedAt]);
  const chosen = days[offset];
  const slots = useMemo(
    () => (branch ? slotsFor(branch, chosen.dow, { afterMin: offset === 0 ? ksaNow().minutes + 30 : undefined }) : []),
    [branch, chosen, offset],
  );
  const dayLabel = (d: (typeof days)[number]) => (d.offset === 0 ? t('today') : d.offset === 1 ? t('tomorrow') : DAYS[lang][d.dow]);

  const pickType = (k: BranchType) => { if (k === type) return; setType(k); setCode(null); setSlot(null); };
  const reset = () => { setSlot(null); setReminded(false); if (state.k !== 'form') setState({ k: 'form' }); };

  const waText = () => {
    if (!branch || !slot) return '';
    return c('bkWa', {
      k: type === 'hearing' ? c('bkWaHearing') : c('bkWaOptical'), n: name.trim(), m: displayMobile(mobile, activeCountry()),
      b: branchName(branch, rtl), c: branch.code, d: `${DAYS[lang][chosen.dow]} ${chosen.iso}`, t: fmt12(slot, rtl),
    });
  };

  const setReminder = () => {
    if (!remind || !branch || !slot) return;
    const at = new Date(chosen.midnight + toMin(slot) * 60000);
    scheduleBookingReminder(at, branchName(branch, rtl), fmt12(slot, rtl), lang).then(setReminded).catch(() => {});
  };

  const send = async () => {
    if (!branch || !slot) return;
    const m = normalizeMobileFor(activeCountry(), mobile);
    const e: typeof errs = {};
    if (!validName(name)) e.name = c('nameErr');
    if (!m) e.mobile = c('mobileErr');
    setErrs(e);
    if (e.name || e.mobile) return;
    if (!bookingEnabled()) { whatsapp(waText()).catch(() => {}); setReminder(); return; }
    setState({ k: 'sending' });
    const r = await postBooking({
      name: name.trim(), mobile: m!, branch: branch.code, branchName: branch.name, date: chosen.iso, time: slot,
      type, lang, source: 'app',
    });
    if (r.ok) { setState({ k: 'done', ref: r.ref }); setReminder(); } else setState({ k: 'failed' });
  };

  if (state.k === 'done' && branch && slot) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <ScreenHeader title={t('bookTitle')} onBack={() => nav.goBack()} />
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 24 }}>
          <Success title={c('bkDone')} sub={c('bkDoneSub')}>
            <T style={{ fontFamily: font.bold, textAlign: 'center' }}>{c('bkSummary', { b: branchName(branch, rtl), d: `${dayLabel(chosen)} ${chosen.date}`, t: fmt12(slot, rtl) })}</T>
            {state.ref ? <T style={{ color: colors.muted, textAlign: 'center' }}>{c('bkRef', { r: state.ref })}</T> : null}
            {reminded ? <T style={{ color: colors.success, fontSize: 12, textAlign: 'center' }}>{L('تم ضبط التذكير على هذا الجهاز', 'Reminder set on this phone')}</T> : null}
            <Button title={c('bkDoneBtn')} onPress={() => nav.goBack()} style={{ alignSelf: 'stretch' }} />
            <Button title={c('bkAnother')} variant="ghost" onPress={reset} style={{ alignSelf: 'stretch' }} />
          </Success>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={t('bookTitle')} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: bottomPad }} keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets>
        <T style={{ fontFamily: font.bold }} accessibilityRole="header">{c('bkType')}</T>
        <View style={{ flexDirection: row, gap: 8 }}>
          <Chip label={c('bkOptical')} icon="eye-outline" active={type === 'optical'} onPress={() => pickType('optical')} />
          {HEARING && <Chip label={c('bkHearing')} icon="ear-outline" active={type === 'hearing'} onPress={() => pickType('hearing')} />}
        </View>

        <T style={{ fontFamily: font.bold }} accessibilityRole="header">{t('bookBranch')}</T>
        <BranchPicker list={list} value={branch?.code ?? null} onChange={(k) => { setCode(k); reset(); }} placeholder={t('bookBranch')} />

        <T style={{ fontFamily: font.bold, marginTop: 6 }} accessibilityRole="header">{t('bookDay')}</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, flexDirection: row }}>
          {days.map((d) => <Chip key={d.offset} label={`${dayLabel(d)} ${d.date}`} active={offset === d.offset} onPress={() => { setOffset(d.offset); reset(); }} />)}
        </ScrollView>

        <T style={{ fontFamily: font.bold, marginTop: 6 }} accessibilityRole="header">{t('bookTime')}</T>
        {slots.length === 0 ? <T style={{ color: colors.muted }}>{c('noSlots')}</T> : (
          <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
            {slots.map((sl) => <Chip key={sl} label={fmt12(sl, rtl)} active={slot === sl} onPress={() => setSlot(sl)} />)}
          </View>
        )}

        <Card style={{ marginTop: 6 }}>
          <Field label={c('name')} value={name} onChangeText={setName} placeholder={c('namePh')} autoComplete="name" textContentType="name" error={errs.name} />
          <Field label={c('mobile')} value={mobile} onChangeText={setMobile} placeholder={c('mobilePh')} keyboardType="phone-pad"
            autoComplete="tel" textContentType="telephoneNumber" error={errs.mobile} />
        </Card>

        <View style={{ backgroundColor: colors.card, borderRadius: radius.md, padding: 14, flexDirection: row, alignItems: 'center', gap: 12 }}>
          <Ionicons name={reminded ? 'notifications' : 'notifications-outline'} size={20} color={reminded ? colors.success : colors.red} />
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: font.bold }}>{L('ذكّرني قبل الموعد', 'Remind me before the appointment')}</T>
            <T style={{ color: colors.muted, fontSize: 12 }}>{reminded ? L('تم ضبط التذكير على هذا الجهاز', 'Reminder set on this phone') : L('إشعار قبل موعدك بساعتين', 'A notification two hours before your slot')}</T>
          </View>
          <BrandSwitch value={remind} onValueChange={(v) => { tap(); setRemind(v); }}
            accessibilityLabel={L('ذكّرني قبل الموعد', 'Remind me before the appointment')} />
        </View>

        {state.k === 'failed' ? (
          <>
            <Note icon="cloud-offline-outline" tone={colors.red} text={c('failedWa')} />
            <Button title={c('sendWa')} icon="logo-whatsapp" onPress={() => { whatsapp(waText()).catch(() => {}); setReminder(); }} />
          </>
        ) : (
          <Button style={{ marginTop: 4 }} title={!slot ? c('bkPickTime') : bookingEnabled() ? c('bkConfirm') : t('bookSend')}
            icon={bookingEnabled() ? 'calendar' : 'logo-whatsapp'} disabled={!slot || !branch} loading={state.k === 'sending'} onPress={send} />
        )}
        <T style={{ textAlign: 'center', color: colors.muted, fontSize: 12 }}>{type === 'hearing' ? c('bkHearingFree') : c('bkFree')}</T>
        <T style={{ textAlign: 'center', color: colors.muted, fontSize: 12 }}>{bookingEnabled() ? c('bkDoneSub') : c('bkWaNote')}</T>
      </ScrollView>
    </View>
  );
}
