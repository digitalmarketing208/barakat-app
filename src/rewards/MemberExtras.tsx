// Member tools under the card: points summary (usable / pending / reserved, value in SAR, expiry warning),
// family account, invite a friend, marketing consent and leaving the program. Module-level components
// (never declared inside a render) so inputs keep focus.
import React, { memo, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { T, BrandSwitch } from '../ui';
import { alpha } from '../account/kit';
import type { ErrorCode, MeResponse, Member, PublicConfig, RewardsClient } from './rewardsApi';
import { RewardsError, normaliseMobile } from './rewardsApi';
import { Btn, Card, ErrLine, Field, H2, Small } from './parts';
import { Strings, fmt, fmtDate, nf, pick } from './strings';
import { unregisterPush } from '../push';

const DAY = 864e5;
/** Days until an ISO date (YYYY-MM-DD or full), rounded up; null when unreadable. */
export const daysUntil = (d: string, now = Date.now()): number | null => {
  const t = Date.parse(d.length === 10 ? d + 'T23:59:59+03:00' : d);
  return Number.isFinite(t) ? Math.ceil((t - now) / DAY) : null;
};
const localMobile = (m: string) => (m.startsWith('966') ? '0' + m.slice(3) : m);

type Common = { member: Member; t: Strings };

/** Usable / pending / reserved, the SAR value and a warning when points expire within 60 days. */
export const PointsSummary = memo(function PointsSummary({ member, t, cfg }: Common & { cfg: PublicConfig }) {
  const { row, lang } = useI18n();
  const p = member.points;
  const held = p.held ?? 0;
  const exp = member.next_expiry;
  const days = exp ? daysUntil(exp.date) : null;
  const soon = !!exp && exp.points > 0 && days != null && days >= 0 && days <= 60;
  const cell = (label: string, v: number, color: string) => (
    <View style={s.cell} accessible accessibilityLabel={`${label} ${nf(v)} ${t.points}`}>
      <Text style={[s.num, { color }]}>{nf(v)}</Text>
      <Text style={s.lab}>{label}</Text>
    </View>
  );
  return (
    <Card>
      <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between' }}>
        <H2>{t.summaryTitle}</H2>
        <T style={{ fontFamily: font.black, color: colors.success }}>{fmt(t.worth, { v: nf(p.value_sar) })}</T>
      </View>
      <View style={{ flexDirection: row, gap: 8 }}>
        {cell(t.usableShort, p.available ?? p.usable, colors.maroon)}
        {cell(t.pendingShort, p.pending, colors.muted)}
        {held > 0 ? cell(t.heldShort, held, colors.amber) : null}
      </View>
      <Small>{fmt(t.pendingNote, { d: cfg.pending_days, m: cfg.expiry_months })}</Small>
      {soon && exp ? (
        <View style={[s.warn, { flexDirection: row }]} accessibilityLiveRegion="polite">
          <Ionicons name="alarm-outline" size={18} color={colors.maroon} />
          <T style={{ flex: 1, fontSize: 13, fontFamily: font.bold, color: colors.maroon }}>{fmt(t.expiryWarn, { n: nf(exp.points), d: fmtDate(exp.date, lang) })}</T>
        </View>
      ) : null}
    </Card>
  );
});

const errOf = (e: unknown): ErrorCode => (e instanceof RewardsError ? e.code : 'server');

/** Family account: list, invite (owner), remove by number (owner) or leave (member), and accept a pending invite. */
export function FamilyCard({ member, t, me, api, onChanged }: Common & { me: MeResponse; api: RewardsClient; onChanged: () => void }) {
  const { row } = useI18n();
  const [inv, setInv] = useState('');
  const [rem, setRem] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const owner = member.household.is_owner;
  const act = async (fn: () => Promise<unknown>, done: string) => {
    if (busy) return;
    setBusy(true); setErr(''); setOk('');
    try { await fn(); setOk(done); onChanged(); }
    catch (e) { setErr(pick(t, 'e_' + errOf(e), t.e_server)); }
    finally { setBusy(false); }
  };
  const invite = () => {
    const m = normaliseMobile(inv);
    if (!m) { setErr(t.v_mobile); return; }
    void act(async () => { await api.familyInvite(m); setInv(''); }, t.familyInvited);
  };
  const remove = () => {
    const m = normaliseMobile(rem);
    if (!m) { setErr(t.v_mobile); return; }
    void act(async () => { await api.familyRemove(m); setRem(''); }, t.familyRemoved);
  };
  return (
    <Card>
      <H2>{t.familyTitle}</H2>
      <Small>{t.familySub}</Small>
      {me.invite ? (
        <View style={[s.warn, { gap: 10 }]}>
          <T style={{ fontFamily: font.bold, color: colors.maroon }}>{fmt(t.inviteFrom, { m: me.invite.from_mobile_masked })}</T>
          <Btn kind="maroon" icon="people-outline" label={t.inviteAccept} busy={busy} onPress={() => { void act(() => api.familyAccept(), t.inviteAccepted); }} />
        </View>
      ) : null}
      {me.family.map((f, i) => (
        <View key={`${f.mobile_masked}-${i}`} style={[s.famRow, { flexDirection: row }, i > 0 && s.line]}>
          <View style={s.av}><Ionicons name={f.is_owner ? 'star' : 'person'} size={16} color={colors.maroon} /></View>
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: font.bold }}>{f.name || f.mobile_masked}</T>
            <Small>{[f.mobile_masked, f.is_owner ? t.familyOwner : ''].filter(Boolean).join(' · ')}</Small>
          </View>
        </View>
      ))}
      {owner ? (
        <>
          {member.household.size < 5 ? (
            <>
              <Field label={t.familyInviteLabel} value={inv} onChange={setInv} placeholder="05XXXXXXXX" numeric maxLength={16} ltr />
              <Btn kind="line" icon="person-add-outline" label={t.familyInvite} busy={busy} onPress={invite} />
            </>
          ) : <Small>{t.e_family_full}</Small>}
          {member.household.size > 1 ? (
            <>
              <Field label={t.familyRemoveLabel} value={rem} onChange={setRem} placeholder="05XXXXXXXX" numeric maxLength={16} ltr />
              <Btn kind="link" label={t.familyRemove} disabled={busy || !rem.trim()} onPress={remove} />
            </>
          ) : null}
        </>
      ) : member.household.size > 1 ? (
        <Btn kind="link" label={t.familyLeave} disabled={busy} onPress={() => {
          Alert.alert(t.familyLeave, '', [{ text: t.cancel, style: 'cancel' }, { text: t.familyLeave, style: 'destructive', onPress: () => { void act(() => api.familyRemove(member.mobile), t.familyLeft); } }]);
        }} />
      ) : null}
      <ErrLine msg={err} />
      {ok ? <T style={{ color: colors.success, fontFamily: font.bold }} accessibilityLiveRegion="polite">{ok}</T> : null}
    </Card>
  );
}

/** Invite a friend: native share sheet with the member's number (the referrer field at sign-up) and the store link. */
export const ReferralCard = memo(function ReferralCard({ member, t, cfg, storeUrl }: Common & { cfg: PublicConfig; storeUrl: string }) {
  const { row } = useI18n();
  const share = () => {
    const message = fmt(t.referMsg, { m: localMobile(member.mobile), u: storeUrl });
    Share.share({ message }).catch(() => {});
  };
  return (
    <Card>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
        <View style={[s.av, { backgroundColor: alpha(colors.red, 0.12) }]}><Ionicons name="gift" size={18} color={colors.red} /></View>
        <View style={{ flex: 1 }}>
          <H2>{t.referTitle}</H2>
          <Small>{fmt(t.referSub, { n: nf(cfg.bonuses.referral) })}</Small>
        </View>
      </View>
      <Btn icon="share-social-outline" label={t.referShare} onPress={share} />
    </Card>
  );
});

/** Marketing consent switch and leaving the program (deletes membership and data, API /me/leave). */
export function SettingsCard({ member, t, api, onLeft }: Common & { api: RewardsClient; onLeft: (msg: string) => void }) {
  const { row } = useI18n();
  const [consent, setConsent] = useState(!!member.consent_marketing);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const toggle = async (v: boolean) => {
    if (busy) return;
    const was = consent;
    setConsent(v); setBusy(true); setMsg(null);
    try { await api.setConsent(v); setMsg({ text: t.consentSaved, ok: true }); }
    catch (e) { setConsent(was); setMsg({ text: pick(t, 'e_' + errOf(e), t.e_server), ok: false }); }
    finally { setBusy(false); }
  };
  const leave = () => Alert.alert(t.leaveTitle, t.leaveBody, [
    { text: t.cancel, style: 'cancel' },
    { text: t.leaveConfirm, style: 'destructive', onPress: async () => {
      setBusy(true); setMsg(null);
      // Remove this device's push token while the session is still valid; leaving deletes the member.
      try { await unregisterPush(); await api.leave(); onLeft(t.leaveDone); }
      catch (e) { setMsg({ text: errOf(e) === 'not_allowed' ? t.leaveFamilyFirst : pick(t, 'e_' + errOf(e), t.e_server), ok: false }); }
      finally { setBusy(false); }
    } },
  ]);
  return (
    <Card>
      <H2>{t.settingsTitle}</H2>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 10, minHeight: 44 }}>
        <T style={{ flex: 1 }}>{t.consentMarketing}</T>
        <BrandSwitch value={consent} onValueChange={(v) => { void toggle(v); }} disabled={busy} accessibilityLabel={t.consentMarketing} />
      </View>
      {msg ? <T style={{ color: msg.ok ? colors.success : colors.red, fontSize: 13 }} accessibilityLiveRegion="polite">{msg.text}</T> : null}
      <Pressable onPress={leave} disabled={busy} accessibilityRole="button" accessibilityLabel={t.leaveTitle} style={[s.leave, { flexDirection: row }]}>
        <Ionicons name="exit-outline" size={18} color={colors.red} />
        <Text style={{ fontFamily: font.bold, color: colors.red }}>{t.leaveTitle}</Text>
      </Pressable>
    </Card>
  );
}

const s = StyleSheet.create({
  cell: { flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: 10, alignItems: 'center', gap: 2 },
  num: { fontFamily: font.black, fontSize: 20 },
  lab: { fontFamily: font.medium, fontSize: 12, color: colors.muted },
  warn: { backgroundColor: alpha(colors.amber, 0.22), borderRadius: radius.md, padding: 12, gap: 8, alignItems: 'center' },
  famRow: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  av: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.beige, alignItems: 'center', justifyContent: 'center' },
  leave: { minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
