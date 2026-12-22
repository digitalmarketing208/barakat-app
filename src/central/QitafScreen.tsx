// Assisted stc Qitaf redemption request -> Rewards Worker /qitaf/request -> Zapier. Fallback: prefilled WhatsApp.
// Rule: Qitaf points and Barakat Rewards points are never combined on one invoice.
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { colors, font } from '../theme';
import { useI18n } from '../i18n';
import { Button, Chip, T } from '../ui';
import { useAuth } from '../auth';
import { whatsapp } from '../links';
import { branchName, findBranch } from '../branches';
import { useNearest } from '../useNearest';
import { ScreenHeader } from '../account/kit';
import { postQitaf, qitafEnabled } from './api';
import { BranchPicker } from './BranchPicker';
import { Card, Field, Note, Success } from './parts';
import { displayMobile, normalizeOrderNo, normalizeSaMobile, toLatinDigits, validName } from './phone';
import { useC } from './strings';

const MAX_POINTS = 1_000_000;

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

export default function QitafScreen() {
  const nav = useNavigation();
  const { lang, row, rtl } = useI18n();
  const c = useC();
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const kb = useKbHeight();
  const { list } = useNearest('optical');
  const p = auth.profile;
  const [name, setName] = useState(p ? [p.firstName, p.lastName].filter(Boolean).join(' ') : '');
  const [mobile, setMobile] = useState(p?.phone ? displayMobile(p.phone) : '');
  const [where, setWhere] = useState<'online' | 'branch'>('online');
  const [order, setOrder] = useState('');
  const [branch, setBranch] = useState<string | null>(null);
  const [points, setPoints] = useState('');
  const [errs, setErrs] = useState<Partial<Record<'name' | 'mobile' | 'order' | 'branch' | 'points', string>>>({});
  const [state, setState] = useState<'form' | 'sending' | 'sent' | 'failed'>('form');

  const pts = Number(toLatinDigits(points).replace(/[^\d]/g, '') || 'NaN');

  const waText = () => {
    const b = findBranch(branch);
    return c('qWa', {
      n: name.trim(), m: displayMobile(mobile), p: Number.isFinite(pts) ? pts : '-',
      w: where === 'online' ? c('qWaOrder', { o: normalizeOrderNo(order) || '-' }) : c('qWaBranch', { b: b ? `${branchName(b, rtl)} (${b.code})` : '-' }),
    });
  };

  const submit = async () => {
    const m = normalizeSaMobile(mobile);
    const e: typeof errs = {};
    if (!validName(name)) e.name = c('nameErr');
    if (!m) e.mobile = c('mobileErr');
    if (where === 'online' && !normalizeOrderNo(order)) e.order = c('orderErr');
    if (where === 'branch' && !branch) e.branch = c('qBranchErr');
    if (!Number.isInteger(pts) || pts <= 0 || pts > MAX_POINTS) e.points = c('qPointsErr');
    setErrs(e);
    if (Object.keys(e).length) return;
    if (!qitafEnabled()) { whatsapp(waText()).catch(() => {}); return; }
    setState('sending');
    const r = await postQitaf({
      name: name.trim(), mobile: m!, order: where === 'online' ? normalizeOrderNo(order) : '', branch: where === 'branch' ? branch! : '',
      points: pts, lang, source: 'app',
    });
    if (!r.ok && r.reason === 'off') { setState('form'); whatsapp(waText()).catch(() => {}); return; } // not a Rewards member
    setState(r.ok ? 'sent' : 'failed');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={c('qTitle')} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: kb > 0 ? kb + 24 : insets.bottom + 24 }} keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets>
        <T style={{ color: colors.muted }}>{c('qIntro')}</T>
        <Note icon="alert-circle" tone={colors.red} text={c('qNever')} />
        {state === 'sent' ? (
          <Success title={c('qSent')} sub={c('qSentSub')}>
            <Button title={c('bkDoneBtn')} onPress={() => nav.goBack()} style={{ alignSelf: 'stretch' }} />
          </Success>
        ) : (
          <Card>
            <Field label={c('name')} value={name} onChangeText={setName} placeholder={c('namePh')} autoComplete="name" textContentType="name" error={errs.name} />
            <Field label={c('qMobile')} value={mobile} onChangeText={setMobile} placeholder={c('mobilePh')} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" error={errs.mobile} />
            <T style={{ fontFamily: font.bold }} accessibilityRole="header">{c('qWhere')}</T>
            <View style={{ flexDirection: row, gap: 8, flexWrap: 'wrap' }}>
              <Chip label={c('qOnline')} icon="globe-outline" active={where === 'online'} onPress={() => setWhere('online')} />
              <Chip label={c('qBranch')} icon="storefront-outline" active={where === 'branch'} onPress={() => setWhere('branch')} />
            </View>
            {where === 'online' ? (
              <Field label={c('orderNo')} value={order} onChangeText={setOrder} placeholder={c('orderNoPh')} autoCapitalize="characters" error={errs.order} />
            ) : (
              <View style={{ gap: 6 }}>
                <BranchPicker list={list} value={branch} onChange={setBranch} placeholder={c('qPickBranch')} />
                {errs.branch ? <T style={{ color: colors.red, fontSize: 12 }}>{errs.branch}</T> : null}
              </View>
            )}
            <Field label={c('qPoints')} value={points} onChangeText={setPoints} placeholder={c('qPointsPh')} keyboardType="number-pad" error={errs.points} />
            <Note icon="lock-closed-outline" text={c('qSafety')} />
            {state === 'failed' ? <Note icon="cloud-offline-outline" tone={colors.red} text={c('failedWa')} /> : null}
            {state === 'failed' ? (
              <Button title={c('sendWa')} icon="logo-whatsapp" onPress={() => { whatsapp(waText()).catch(() => {}); }} />
            ) : (
              <Button title={qitafEnabled() ? c('qSend') : c('sendWa')} icon={qitafEnabled() ? 'send' : 'logo-whatsapp'} loading={state === 'sending'} onPress={submit} />
            )}
          </Card>
        )}
      </ScrollView>
    </View>
  );
}
