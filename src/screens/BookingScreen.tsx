// Eye-test / hearing-test booking (design app 34 + 34b). Posts to the booking Apps Script (EXPO_PUBLIC_BOOKING_URL), which
// sends the WhatsApp confirmation. When the env is unset or the request fails, a prefilled WhatsApp message is used instead.
import React, { useEffect, useMemo, useState } from 'react';
import { Keyboard, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, gutter, radius } from '../theme';
import { useI18n } from '../i18n';
import { useDir } from '../discovery/dir';
import { Button, Chip, IconButton, T, TextLink } from '../ui';
import { BranchType, branchName, cityName, findBranch } from '../branches';
import { directions, whatsapp } from '../links';
import { useNearest } from '../useNearest';
import { useAuth } from '../auth';
import type { RootParams } from '../types';
import { ScreenHeader, useL } from '../account/kit';
import { scheduleBookingReminder } from '../account/reminders';
import { bookingEnabled, postBooking } from '../central/api';
import { fmt12, ksaDate, ksaNow, slotsFor } from '../central/hours';
import { displayMobile, validName } from '../central/phone';
import { HEARING, activeCountry } from '../config';
import { normalizeMobileFor } from '../country/phone';
import { DAYS, useC } from '../central/strings';
import { Ic, Ban, Bar, Chk, IconDisc, Inp, Lbl, NUM, NumHead, Opt, PhotoHero, SearchPill } from '../ui/new-b/kit';
import { MONTHS } from '../ui/new-b/dates';

const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const EXAM = require('../../assets/design-b/exam-room.jpg');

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
  const { t, rtl, lang } = useI18n();
  const { row, flip } = useDir();
  const L = useL();
  const c = useC();
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const kb = useKbHeight();
  const initial = findBranch(route.params?.branch);
  const [type, setType] = useState<BranchType>(HEARING ? initial?.type ?? 'optical' : 'optical');
  const { list, status } = useNearest(type);
  const [code, setCode] = useState<string | null>(initial && (HEARING || initial.type === 'optical') ? initial.code : null);
  const [q, setQ] = useState('');
  const [allOpen, setAllOpen] = useState(false);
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
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    const hit = k ? list.filter((b) => [b.name, b.nameAr, b.city, b.cityAr, b.addr, b.addrAr].join(' ').toLowerCase().includes(k)) : list;
    if (allOpen || k) return hit;
    const top = hit.slice(0, 2);
    return branch && !top.some((b) => b.code === branch.code) ? [branch, ...top.slice(0, 1)] : top;
  }, [list, q, allOpen, branch]);

  const [openedAt] = useState(() => Date.now()); // the day list is fixed when the screen opens
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ offset: i, ...ksaDate(openedAt, i) })), [openedAt]);
  const chosen = days[offset];
  const slots = useMemo(
    () => (branch ? slotsFor(branch, chosen.dow, { afterMin: offset === 0 ? ksaNow().minutes + 30 : undefined }) : []),
    [branch, chosen, offset],
  );
  const dayName = (d: (typeof days)[number]) => (d.offset === 0 ? t('today') : DAYS[lang][d.dow]);
  const month = (iso: string) => MONTHS[lang === 'ar' ? 'ar' : 'en'][Number(iso.slice(5, 7)) - 1];
  const longDate = `${DAYS[lang][chosen.dow]} ${chosen.date} ${month(chosen.iso)}`;

  const pickType = (k: BranchType) => { if (k === type) return; setType(k); setCode(null); setSlot(null); };
  const reset = () => { setSlot(null); setReminded(false); if (state.k !== 'form') setState({ k: 'form' }); };

  const waText = () => {
    if (!branch || !slot) return '';
    return c('bkWa', {
      k: type === 'hearing' ? c('bkWaHearing') : c('bkWaOptical'), n: name.trim(), m: displayMobile(mobile, activeCountry()),
      b: branchName(branch, rtl), c: branch.code, d: `${DAYS[lang][chosen.dow]} ${chosen.iso}`, t: fmt12(slot, rtl),
    });
  };

  const setReminder = (force?: boolean) => {
    if ((!remind && !force) || !branch || !slot) return;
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

  // 34b: booking confirmed.
  if (state.k === 'done' && branch && slot) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top }} testID="booking-done">
        <View style={{ height: 56, flexDirection: row, alignItems: 'center', paddingHorizontal: 6 }}>
          <IconButton name="x" onPress={() => nav.goBack()} label={L('إغلاق', 'Close')} />
          <View style={{ flex: 1 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 24, alignItems: 'stretch' }}>
          <View style={{ alignItems: 'center', marginTop: 64 }}>
            <View style={s.okDisc}><Ic name="check" size={34} color={colors.success} weight={2} /></View>
            <T accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 36, color: colors.ink, textAlign: 'center', marginTop: 24 }}>{L('تم حجز موعدك', 'Your slot is booked')}</T>
            <T style={{ fontSize: 15, color: colors.muted, textAlign: 'center' }}>{L('يصلك التأكيد والتذكير على واتساب', 'Confirmation and a reminder come on WhatsApp')}</T>
            {state.ref ? <T style={{ fontSize: 13, color: colors.muted, textAlign: 'center' }}>{c('bkRef', { r: state.ref })}</T> : null}
          </View>
          <View style={[s.card, { marginTop: 28 }]}>
            <View style={[s.sumRow, { flexDirection: row }]}>
              <IconDisc name="store" size={40} />
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: font.bold, fontSize: 16, color: colors.ink }}>{branchName(branch, rtl)}</T>
                <T style={{ fontSize: 14, color: colors.muted }}>{cityName(branch, rtl)}</T>
              </View>
            </View>
            <View style={s.hair} />
            <View style={[s.sumRow, { flexDirection: row }]}>
              <IconDisc name="cal" size={40} />
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: font.bold, fontSize: 16, color: colors.ink }}>{longDate}</T>
                <T style={{ fontSize: 14, color: colors.muted }}>{fmt12(slot, rtl)}</T>
              </View>
            </View>
          </View>
          <Button testID="booking-directions" title={L('الاتجاهات', 'Directions')} icon="location-outline" onPress={() => { directions(branch).catch(() => {}); }} style={{ marginTop: 20 }} />
          <Button title={reminded ? L('تم ضبط التذكير', 'Reminder set') : L('ذكّرني قبل الموعد', 'Remind me before')} icon={reminded ? 'checkmark' : 'calendar-outline'} variant="secondary"
            disabled={reminded} onPress={() => setReminder(true)} style={{ marginTop: 10 }} />
          <View style={{ alignItems: 'center', marginTop: 12 }}>
            <Pressable onPress={() => { whatsapp(L(`مرحباً، أرغب بتعديل أو إلغاء موعدي في ${branchName(branch, true)} ${longDate} ${fmt12(slot, true)}`, `Hello, I would like to change or cancel my slot at ${branchName(branch, false)} ${longDate} ${fmt12(slot, false)}`)).catch(() => {}); }}
              accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ fontFamily: font.bold, fontSize: 16, color: colors.red }}>{L('تعديل أو إلغاء الموعد', 'Change or cancel')}</Text>
            </Pressable>
            <Pressable onPress={reset} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ fontFamily: font.regular, fontSize: 14, color: colors.muted }}>{c('bkAnother')}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  const isSA = activeCountry() === 'SA';
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScreenHeader title={t('bookTitle')} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: kb > 0 ? kb + 24 : 24 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <PhotoHero source={EXAM} tag={L('مجاني', 'Free')} title={type === 'hearing' ? c('bkHearingFree') : L('فحص نظر في 15–20 دقيقة', 'Eye test in 15–20 minutes')} />
        {HEARING ? (
          <View style={{ flexDirection: row, gap: 8, marginTop: 16 }}>
            <Chip label={c('bkOptical')} icon="eye-outline" active={type === 'optical'} onPress={() => pickType('optical')} />
            <Chip label={c('bkHearing')} icon="ear-outline" active={type === 'hearing'} onPress={() => pickType('hearing')} />
          </View>
        ) : null}

        <NumHead n={1} title={L('اختر الفرع', 'Choose the branch')} style={{ marginTop: 20 }} />
        <View style={{ gap: 8, marginTop: 12 }}>
          <SearchPill value={q} onChangeText={setQ} icon="pin" placeholder={L('ابحث بالحي أو المدينة', 'Search by district or city')}
            action={L('موقعي', 'My location')} onAction={status === 'denied' ? () => { Linking.openSettings().catch(() => {}); } : () => setQ('')} />
          <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
            {shown.map((b) => (
              <Opt key={b.code} testID="booking-branch" on={branch?.code === b.code} onPress={() => { setCode(b.code); reset(); }} title={branchName(b, rtl)}
                desc={`${cityName(b, rtl)} · ${type === 'hearing' ? c('bkHearing') : L('فحص نظر مجاني', 'Free eye test')}${b.km != null ? ` · ${b.km < 10 ? b.km.toFixed(1) : Math.round(b.km)} ${c('km')}` : ''}`} />
            ))}
            {!shown.length ? <T style={{ color: colors.muted }}>{c('noBranches')}</T> : null}
          </View>
          {!allOpen && !q && list.length > 2 ? (
            <View style={{ flexDirection: row }}><TextLink testID="booking-all" title={L(`كل الفروع الـ ${list.length}`, `All ${list.length} branches`)} onPress={() => setAllOpen(true)} /></View>
          ) : null}
        </View>

        <NumHead n={2} title={L('اختر اليوم والوقت', 'Choose the day and time')} style={{ marginTop: 20 }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter, marginTop: 12, transform: flip ? [{ scaleX: -1 }] : undefined }}
          contentContainerStyle={{ paddingHorizontal: gutter, gap: 8 }}>
          {days.map((d) => {
            const on = offset === d.offset;
            return (
              <Pressable key={d.offset} testID="booking-day" onPress={() => { setOffset(d.offset); setSlot(null); }} accessibilityRole="button" accessibilityState={{ selected: on }}
                accessibilityLabel={`${dayName(d)} ${d.date}`} style={[s.day, on && s.dayOn, { transform: flip ? [{ scaleX: -1 }] : undefined }]}>
                <T style={{ fontSize: 14, color: on ? '#FFFFFF' : colors.text, textAlign: 'center' }}>{dayName(d)}</T>
                <Text style={[NUM, { fontFamily: font.bold, fontSize: 22, lineHeight: 28, color: on ? '#FFFFFF' : colors.ink }]}>{d.date}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {slots.length === 0 ? <T style={{ color: colors.muted, marginTop: 12 }}>{c('noSlots')}</T> : (
          <View style={[s.grid, { flexDirection: row }]}>
            {slots.map((sl) => {
              const on = slot === sl;
              return (
                <Pressable key={sl} testID="booking-slot" onPress={() => setSlot(sl)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={fmt12(sl, rtl)}
                  style={[s.slot, on && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
                  <Text style={[NUM, { fontSize: 15, color: on ? '#FFFFFF' : colors.ink }]}>{fmt12(sl, rtl).replace(/\s?(ص|م|AM|PM)$/i, '')}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <NumHead n={3} title={L('بياناتك', 'Your details')} style={{ marginTop: 20 }} />
        <View style={{ gap: 6, marginTop: 12 }}>
          <Lbl text={c('name')} />
          <Inp testID="booking-name" value={name} onChangeText={setName} placeholder={c('namePh')} autoComplete="name" textContentType="name" bad={!!errs.name} accessibilityLabel={c('name')} />
          {errs.name ? <T style={{ color: colors.red, fontSize: 13 }}>{errs.name}</T> : null}
        </View>
        <View style={{ gap: 6, marginTop: 14 }}>
          <Lbl text={c('mobile')} />
          <Inp testID="booking-mobile" value={mobile} onChangeText={setMobile} placeholder={isSA ? '5X XXX XXXX' : c('mobilePh')} prefix={isSA ? '+966' : undefined} ltr keyboardType="phone-pad"
            autoComplete="tel" textContentType="telephoneNumber" bad={!!errs.mobile} accessibilityLabel={c('mobile')} />
          {errs.mobile ? <T style={{ color: colors.red, fontSize: 13 }}>{errs.mobile}</T> : null}
        </View>
        <View style={{ marginTop: 8 }}>
          <Chk on={remind} onPress={() => setRemind((v) => !v)} label={L('ذكّرني قبل الموعد بساعتين', 'Remind me two hours before')} />
        </View>
        {state.k === 'failed' ? (
          <View style={{ gap: 10, marginTop: 12 }}>
            <Ban icon="wifi" tone="warn" text={c('failedWa')} />
            <Button title={c('sendWa')} icon="logo-whatsapp" variant="secondary" onPress={() => { whatsapp(waText()).catch(() => {}); setReminder(); }} />
          </View>
        ) : null}
        <T style={{ textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 12 }}>{bookingEnabled() ? (type === 'hearing' ? c('bkHearingFree') : c('bkFree')) : c('bkWaNote')}</T>
      </ScrollView>
      <Bar pad={kb > 0 ? 0 : insets.bottom}>
        {branch ? (
          <View style={{ flexDirection: row, justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <T numberOfLines={1} style={{ flexShrink: 1, fontFamily: font.bold, fontSize: 14, color: colors.ink }}>{branchName(branch, rtl)}</T>
            <T numberOfLines={1} style={{ fontSize: 14, color: colors.muted }}>{slot ? `${longDate} · ${fmt12(slot, rtl)}` : longDate}</T>
          </View>
        ) : null}
        <Button testID="booking-confirm" title={!slot ? c('bkPickTime') : bookingEnabled() ? c('bkConfirm') : t('bookSend')}
          icon={bookingEnabled() ? undefined : 'logo-whatsapp'} disabled={!slot || !branch} loading={state.k === 'sending'} onPress={send} />
      </Bar>
    </View>
  );
}

const s = StyleSheet.create({
  day: { width: 62, height: 68, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: colors.red, borderColor: colors.red },
  grid: { flexWrap: 'wrap', gap: 8, marginTop: 12 },
  slot: { width: '22.8%', height: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  sumRow: { alignItems: 'center', gap: 14, paddingVertical: 16 },
  hair: { height: 1, backgroundColor: colors.line },
  okDisc: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center' },
});
