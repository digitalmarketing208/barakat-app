// "Me" route (design-c): account detail pages drawn to the app design.
//   orders (acct 03) · addresses (app 44) · prescriptions (app 41) · settings (acct 12) · reminders (app 43)
// Data and calls are the existing ones: useAuth (Shopify Customer Account API), auth/prescriptions (encrypted, on the
// phone), account/rxStore (prescription photos), account/reminders, store.addLines for reorder.
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, ScrollView, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font } from '../../theme';
import { useI18n } from '../../i18n';
import { useDir } from '../../discovery/dir';
import { useL } from '../../account/kit';
import { EyeHealthHub } from '../../account/EyeHealthHub';
import { listRx as listRxPhotos } from '../../account/rxStore';
import { hasBranches } from '../../branches';
import { whatsapp } from '../../links';
import { activeCountry, countryName, multiCountry } from '../../country';
import { askCountry } from '../../country/CountryPicker';
import { normalizeMobileFor } from '../../country/phone';
import { useCurrentLocation } from '../../address/useCurrentLocation';
import { CustomerUserError } from '../../auth/customerApi';
import type { Address, Order, Profile } from '../../auth/customerApi';
import { isAuthError } from '../../auth/errors';
import { ProfileSection } from '../../auth/AccountSections';
import { emptyEye, listRx, removeRx, rxSummary, saveRx } from '../../auth/prescriptions';
import type { EyeRx, SavedRx } from '../../auth/prescriptions';
import type { RootParams } from '../../types';
import { useAccount } from './preview';
import { Bar, Btn, Card, Chip, EmptyState, G, Label, Link, List, Note, Num, Row, Seg, Tag, Toggle, Tx } from './kit';
import { OrderLine, OrderPrice, Thumb, orderGroup, orderTag, useReorder } from './orders';

type Nav = NativeStackNavigationProp<RootParams>;
type Page = RootParams['Me']['page'];

export default function MeScreen() {
  const nav = useNavigation<Nav>();
  const page: Page = useRoute<RouteProp<RootParams, 'Me'>>().params?.page ?? 'orders';
  const L = useL();
  const a = useAccount();
  const title: Record<Page, string> = {
    orders: L('طلباتي', 'My orders'), addresses: L('عناويني', 'My addresses'), prescriptions: L('وصفاتي الطبية', 'My prescriptions'),
    settings: L('الإعدادات', 'Settings'), reminders: L('التذكيرات', 'Reminders'),
  };
  // Pages that need the customer account send guests to sign in (settings and reminders work without it).
  const needsAccount = page === 'orders' || page === 'addresses';
  useEffect(() => { if (needsAccount && a.status === 'signedOut') nav.replace('SignIn'); }, [needsAccount, a.status, nav]);
  const back = () => (nav.canGoBack() ? nav.goBack() : nav.navigate('Tabs', { screen: 'More' }));
  const p = a.profile;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Bar title={title[page]} onBack={back} />
      {page === 'orders' ? (p ? <Orders profile={p} /> : <Wait />) : null}
      {page === 'addresses' ? (p ? <Addresses profile={p} /> : <Wait />) : null}
      {page === 'prescriptions' ? <Prescriptions profile={p} /> : null}
      {page === 'settings' ? <Settings /> : null}
      {page === 'reminders' ? <Reminders /> : null}
    </View>
  );
}

const Wait = () => <View style={{ flex: 1 }} />;
function Scroll({ children, pad = true }: { children: React.ReactNode; pad?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: pad ? 16 : 0, paddingBottom: insets.bottom + 28, gap: pad ? 12 : 0 }}>
      {children}
    </ScrollView>
  );
}

// ---------- orders (acct 03) ----------
type Filter = 'all' | 'open' | 'done' | 'cancelled';
function Orders({ profile }: { profile: Profile }) {
  const nav = useNavigation<Nav>();
  const L = useL();
  const { lang } = useI18n();
  const { row } = useDir();
  const [f, setF] = useState<Filter>('all');
  const { reorder, busy, msg } = useReorder(() => nav.navigate('Cart'), L);
  const list = profile.orders.filter((o) => f === 'all' || orderGroup(o) === f);
  const filters: [Filter, string][] = [['all', L('الكل', 'All')], ['open', L('جارية', 'Current')], ['done', L('مكتملة', 'Completed')], ['cancelled', L('ملغاة', 'Cancelled')]];
  const help = (o: Order) => nav.navigate('Support', { order: o.name.replace('#', '') });
  if (!profile.orders.length) {
    return <EmptyState testID="orders-empty" icon="box" title={L('لا توجد طلبات بعد', 'No orders yet')} sub={L('طلباتك من التطبيق والموقع تظهر هنا', 'Your app and website orders show here')}
      action={{ label: L('تسوّق النظارات', 'Shop eyewear'), onPress: () => nav.navigate('Tabs', { screen: 'Shop' }) }} />;
  }
  return (
    <Scroll>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, flexDirection: row, paddingVertical: 2 }} style={{ flexGrow: 0 }}>
        {filters.map(([id, label]) => <Chip key={id} testID={`orders-filter-${id}`} label={label} dark={f === id} onPress={() => setF(id)} />)}
      </ScrollView>
      {!profile.fresh.orders ? <Note text={L('تعذّر تحديث الطلبات. نعرض آخر بيانات محفوظة', 'Could not refresh your orders. Showing the last saved data')} /> : null}
      {list.length === 0 ? <Tx v="sm" center style={{ marginTop: 24 }}>{L('لا توجد طلبات هنا', 'No orders here')}</Tx> : null}
      {list.map((o) => {
        const tag = orderTag(o, L);
        const done = orderGroup(o) !== 'open';
        return (
          <Card key={o.id} testID="order-card" style={{ padding: 16, gap: 12 }}>
            <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between' }}>
              <Tx v="b"><Num>{o.name}</Num></Tx>
              <Tag label={tag.label} tone={tag.tone} />
            </View>
            <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
              <Thumb o={o} />
              <View style={{ flex: 1 }}>
                <Tx v="b" numberOfLines={2}>{o.lines[0]?.title ?? o.name}</Tx>
                <OrderLine o={o} lang={lang} L={L} />
              </View>
              <OrderPrice o={o} L={L} />
            </View>
            {msg?.id === o.id ? <Note text={msg.text} tone={msg.tone === 'ok' ? 'ok' : 'bad'} /> : null}
            {done ? (
              <Btn testID="order-reorder" title={L('أعد الطلب', 'Order again')} icon="refresh" kind="line" small loading={busy === o.id} disabled={!!busy && busy !== o.id} onPress={() => { void reorder(o); }} />
            ) : (
              <View style={{ flexDirection: row, gap: 10 }}>
                {o.financialStatus === 'PENDING' ? (
                  <Btn title={L('أكمل الدفع', 'Complete payment')} small style={{ flex: 1 }} onPress={() => { Linking.openURL(o.statusPageUrl).catch(() => {}); }} />
                ) : (
                  <Btn testID="order-track" title={L('تتبّع الطلب', 'Track order')} small style={{ flex: 1 }} onPress={() => nav.navigate('OrderTrack', { order: o.name.replace('#', '') })} />
                )}
                <Btn title={L('مساعدة', 'Help')} icon="ion:logo-whatsapp" kind="line" small style={{ flex: 0.6 }} onPress={() => help(o)} />
              </View>
            )}
          </Card>
        );
      })}
    </Scroll>
  );
}

// ---------- addresses (app 44) ----------
type AForm = { id?: string; firstName: string; lastName: string; city: string; address1: string; address2: string; zip: string; phone: string; makeDefault: boolean };
const errText = (e: unknown, L: ReturnType<typeof useL>) => {
  if (e instanceof CustomerUserError && e.message) return e.message;
  if (isAuthError(e, 'network')) return L('لا يوجد اتصال. حاول مرة أخرى', 'No connection. Please try again');
  if (isAuthError(e, 'expired')) return L('انتهت الجلسة. سجّل دخولك مرة أخرى', 'Your session ended. Please sign in again');
  return L('تعذّر الحفظ. حاول مرة أخرى', 'Could not save. Please try again');
};

function Inp({ label, value, onChange, ph, ltr, kb, testID, half }: { label: string; value: string; onChange: (v: string) => void; ph?: string; ltr?: boolean; kb?: 'default' | 'number-pad' | 'phone-pad'; testID?: string; half?: boolean }) {
  const { rtl } = useDir();
  return (
    <View style={{ gap: 6, flex: half ? 1 : undefined }}>
      <Tx v="b" style={{ fontSize: half ? 13 : 14 }}>{label}</Tx>
      <TextInput testID={testID} value={value} onChangeText={onChange} placeholder={ph} placeholderTextColor={colors.muted} keyboardType={kb} accessibilityLabel={label}
        style={{ height: 52, borderWidth: 1, borderColor: colors.line2, borderRadius: 10, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: font.regular, fontSize: 16, color: colors.ink, textAlign: ltr && half ? 'center' : rtl && !ltr ? 'right' : 'left', writingDirection: ltr ? 'ltr' : rtl ? 'rtl' : 'ltr' }} />
    </View>
  );
}

function Addresses({ profile }: { profile: Profile }) {
  const L = useL();
  const { lang } = useI18n();
  const { row } = useDir();
  const { saveAddress, deleteAddress, setDefaultAddress } = useAccount();
  const loc = useCurrentLocation();
  const blank = (): AForm => ({ firstName: profile.firstName, lastName: profile.lastName, city: '', address1: '', address2: '', zip: '', phone: profile.phone, makeDefault: profile.addresses.length === 0 });
  const [form, setForm] = useState<AForm>(blank);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const set = (k: keyof AForm) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const edit = (x: Address) => { setErr(''); setForm({ id: x.id, firstName: x.firstName, lastName: x.lastName, city: x.city, address1: x.address1, address2: x.address2, zip: x.zip, phone: x.phoneNumber, makeDefault: x.id === profile.defaultAddressId }); };
  const fillFromLocation = async () => {
    const r = await loc.locate();
    if (r) setForm((f) => ({ ...f, city: r.city || f.city, address1: [r.district, r.street].filter(Boolean).join('، ') || f.address1, zip: r.postalCode || f.zip }));
  };
  const submit = async () => {
    if (!form.firstName.trim() || !form.address1.trim() || !form.city.trim()) { setErr(L('أدخل الاسم والمدينة والحي والشارع', 'Enter the name, city, district and street')); return; }
    let phoneNumber: string | undefined;
    if (form.phone.trim()) {
      const sa = normalizeMobileFor(activeCountry(), form.phone);
      const intl = form.phone.replace(/[\s-]/g, '');
      if (sa) phoneNumber = '+' + sa;
      else if (/^\+[1-9]\d{6,14}$/.test(intl)) phoneNumber = intl;
      else { setErr(L('رقم الجوال غير صحيح', 'The mobile number is not valid')); return; }
    }
    setBusy('form'); setErr('');
    try {
      await saveAddress({ firstName: form.firstName.trim(), lastName: form.lastName.trim(), address1: form.address1.trim(), address2: form.address2.trim(),
        city: form.city.trim(), zip: form.zip.trim(), countryCode: activeCountry(), phoneNumber }, { id: form.id, makeDefault: form.makeDefault && form.id !== profile.defaultAddressId });
      setForm(blank());
    } catch (e) { setErr(errText(e, L)); } finally { setBusy(null); }
  };
  const act = async (id: string, fn: () => Promise<void>) => { setBusy(id); setErr(''); try { await fn(); } catch (e) { setErr(errText(e, L)); } finally { setBusy(null); } };
  const remove = (x: Address) => {
    if (x.id === profile.defaultAddressId && profile.addresses.length > 1) { setErr(L('اختر عنواناً افتراضياً آخر قبل حذف هذا العنوان', 'Choose another default address before deleting this one')); return; }
    Alert.alert(L('حذف هذا العنوان؟', 'Delete this address?'), undefined, [{ text: L('إلغاء', 'Cancel'), style: 'cancel' }, { text: L('حذف', 'Delete'), style: 'destructive', onPress: () => { void act(x.id, () => deleteAddress(x.id)); } }]);
  };
  const line = (x: Address) => [x.city, x.address1, x.address2].filter(Boolean).join(lang === 'ar' ? ' · ' : ' · ');
  const sorted = [...profile.addresses].sort((x, y) => (x.id === profile.defaultAddressId ? -1 : y.id === profile.defaultAddressId ? 1 : 0));
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 12 }}>
        {!profile.fresh.addresses ? <Note text={L('تعذّر تحديث العناوين. نعرض آخر بيانات محفوظة', 'Could not refresh your addresses. Showing the last saved data')} /> : null}
        {sorted.map((x) => {
          const def = x.id === profile.defaultAddressId;
          const fg = def ? '#fff' : colors.ink;
          return (
            <View key={x.id} testID={def ? 'address-default' : 'address-card'} style={{ borderRadius: 14, padding: 16, gap: 6, backgroundColor: def ? colors.red : colors.card, borderWidth: def ? 0 : 1, borderColor: colors.line, opacity: busy === x.id ? 0.5 : 1 }}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
                <G name="pin" size={18} color={fg} />
                <Tx v="b" style={{ flex: 1, color: fg }} numberOfLines={1}>{[x.firstName, x.lastName].filter(Boolean).join(' ') || x.city}</Tx>
                {def ? <Tag label={L('الافتراضي', 'Default')} tone="line" /> : null}
              </View>
              <Tx v="sm" style={{ color: def ? 'rgba(255,255,255,0.88)' : colors.muted }}>{line(x)}</Tx>
              <View style={{ flexDirection: row, gap: 18 }}>
                <Link title={L('تعديل', 'Edit')} icon="edit" color={fg} onPress={() => edit(x)} />
                {!def ? <Link title={L('اجعله الافتراضي', 'Make default')} icon="star" color={fg} onPress={() => { void act(x.id, () => setDefaultAddress(x.id)); }} /> : null}
                <Link title={L('حذف', 'Delete')} icon="trash" color={def ? 'rgba(255,255,255,0.88)' : colors.muted} onPress={() => remove(x)} />
              </View>
            </View>
          );
        })}

        <Tx v="h3" style={{ marginTop: 8 }}>{form.id ? L('تعديل العنوان', 'Edit address') : L('عنوان جديد', 'New address')}</Tx>
        <Link testID="address-locate" title={loc.busy ? L('نحدد موقعك…', 'Finding you…') : L('استخدم موقعي الحالي', 'Use my current location')} icon="pin" onPress={() => { void fillFromLocation(); }} />
        <View style={{ flexDirection: row, gap: 10 }}>
          <Inp half label={L('الاسم الأول', 'First name')} value={form.firstName} onChange={set('firstName')} />
          <Inp half label={L('اسم العائلة', 'Last name')} value={form.lastName} onChange={set('lastName')} />
        </View>
        <Inp testID="address-city" label={L('المدينة', 'City')} value={form.city} onChange={set('city')} ph={L('الرياض', 'Riyadh')} />
        <Inp label={L('الحي والشارع', 'District and street')} value={form.address1} onChange={set('address1')} ph={L('اكتب الحي والشارع', 'Type the district and street')} />
        <Tx v="b" style={{ fontSize: 14 }}>{L('العنوان الوطني', 'National address')}</Tx>
        <View style={{ flexDirection: row, gap: 10 }}>
          <Inp half ltr label={L('رقم المبنى والإضافي', 'Building / extra no.')} value={form.address2} onChange={set('address2')} ph="0000" />
          <Inp half ltr kb="number-pad" label={L('الرمز البريدي', 'Postal code')} value={form.zip} onChange={set('zip')} ph="00000" />
        </View>
        <Tx v="sm">{L('تجد العنوان الوطني في تطبيق أبشر أو سبل', 'Find your national address in the Absher or SPL app')}</Tx>
        <Inp ltr kb="phone-pad" label={L('الجوال', 'Mobile')} value={form.phone} onChange={set('phone')} ph="05XXXXXXXX" />
        <View style={{ flexDirection: row, alignItems: 'center', gap: 12, minHeight: 44 }}>
          <Tx v="body" style={{ flex: 1 }}>{L('اجعله العنوان الافتراضي', 'Make it my default address')}</Tx>
          <Toggle value={form.makeDefault} label={L('العنوان الافتراضي', 'Default address')} disabled={!!form.id && form.id === profile.defaultAddressId} onChange={(v) => setForm((f) => ({ ...f, makeDefault: v }))} />
        </View>
        {err ? <Note tone="bad" text={err} /> : null}
        {form.id ? <Link center title={L('إلغاء التعديل', 'Cancel editing')} color={colors.muted} onPress={() => { setForm(blank()); setErr(''); }} /> : null}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 10, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line }}>
        <Btn testID="address-save" title={L('حفظ العنوان', 'Save address')} onPress={() => { void submit(); }} loading={busy === 'form'} />
      </View>
    </KeyboardAvoidingView>
  );
}

// ---------- saved prescriptions (app 41) ----------
type RxForm = { id?: string; label: string; date: string; right: EyeRx; left: EyeRx; pd: string; notes: string };
const today = () => new Date().toISOString().slice(0, 10);

function RxTable({ rx }: { rx: SavedRx }) {
  const L = useL();
  const cell = (t: string, head?: boolean) => <Num style={{ flex: 1, textAlign: 'center', color: head ? 'rgba(255,255,255,0.85)' : '#fff', fontFamily: head ? font.medium : font.regular, fontSize: head ? 13 : 15 }}>{t || '-'}</Num>;
  // Optical values always read left to right in both languages (eye label first).
  const line = (label: string, e: EyeRx | null) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 30 }}>
      <Num style={{ width: 64, color: '#fff', fontFamily: font.bold, fontSize: 13 }}>{label}</Num>
      {e ? <>{cell(e.sph)}{cell(e.cyl)}{cell(e.axis)}</> : <>{cell('SPH', true)}{cell('CYL', true)}{cell('AXIS', true)}</>}
    </View>
  );
  return (
    <View style={{ marginTop: 10 }}>
      {line('', null)}
      {line(L('اليمنى', 'Right'), rx.right)}
      {line(L('اليسرى', 'Left'), rx.left)}
      {rx.pd ? <Tx v="sm" style={{ color: 'rgba(255,255,255,0.85)', marginTop: 4 }}>PD <Num>{rx.pd}</Num></Tx> : null}
    </View>
  );
}

function Prescriptions({ profile }: { profile: Profile | null }) {
  const nav = useNavigation<Nav>();
  const L = useL();
  const { row } = useDir();
  const [list, setList] = useState<SavedRx[]>([]);
  const [photos, setPhotos] = useState(0);
  const [form, setForm] = useState<RxForm | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const id = profile?.id;
  useEffect(() => { let on = true; if (id) listRx(id).then((l) => { if (on) setList(l); }); listRxPhotos().then((l) => { if (on) setPhotos(l.length); }).catch(() => {}); return () => { on = false; }; }, [id]);
  const labels = useMemo(() => ({ right: L('اليمنى', 'Right'), left: L('اليسرى', 'Left'), pd: 'PD' }), [L]);
  const submit = async () => {
    if (!form || !id) return;
    if (!form.label.trim()) { setErr(L('أضف اسماً للوصفة', 'Give the prescription a name')); return; }
    setBusy(true); setErr('');
    const next = await saveRx(id, { ...form, label: form.label.trim(), notes: form.notes.trim() });
    setBusy(false);
    if (!next) { setErr(L('تعذّر حفظ الوصفة على هذا الجوال', 'Could not save the prescription on this phone')); return; }
    setList(next); setForm(null);
  };
  const manual = () => {
    if (!id) { nav.navigate('SignIn'); return; }
    setErr(''); setForm({ label: '', date: today(), right: emptyEye(), left: emptyEye(), pd: '', notes: '' });
  };
  const eye = (side: 'right' | 'left') => {
    const e = form![side];
    const set = (k: keyof EyeRx) => (v: string) => setForm((f) => (f ? { ...f, [side]: { ...f[side], [k]: v } } : f));
    return (
      <View style={{ gap: 6 }}>
        <Tx v="b">{side === 'right' ? L('العين اليمنى', 'Right eye') : L('العين اليسرى', 'Left eye')}</Tx>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Inp half ltr label="SPH" value={e.sph} onChange={set('sph')} ph="-1.25" />
          <Inp half ltr label="CYL" value={e.cyl} onChange={set('cyl')} ph="-0.50" />
          <Inp half ltr kb="number-pad" label="AXIS" value={e.axis} onChange={set('axis')} ph="90" />
          <Inp half ltr label="ADD" value={e.add} onChange={set('add')} ph="+1.00" />
        </View>
      </View>
    );
  };
  return (
    <Scroll>
      <Card style={{ height: 140, backgroundColor: colors.stage, borderWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 }}>
        <G name="cam" size={30} />
        <Tx v="b" center>{L('صوّر الوصفة كاملة ومسطّحة في ضوء جيد', 'Photograph the whole prescription, flat, in good light')}</Tx>
      </Card>
      <View style={{ flexDirection: row, gap: 10 }}>
        <Btn testID="rx-photo" title={L('صوّر الوصفة', 'Take a photo')} icon="cam" small style={{ flex: 1 }} onPress={() => nav.navigate('Prescription')} />
        <Btn testID="rx-manual" title={L('أدخلها يدوياً', 'Enter it by hand')} icon="edit" kind="line" small style={{ flex: 1 }} onPress={manual} />
      </View>

      {form ? (
        <Card style={{ padding: 16, gap: 12 }}>
          <Tx v="h3">{form.id ? L('تعديل الوصفة', 'Edit prescription') : L('وصفة جديدة', 'New prescription')}</Tx>
          <Inp label={L('اسم الوصفة (مثال: نظارة القراءة)', 'Name (e.g. reading glasses)')} value={form.label} onChange={(v) => setForm((f) => (f ? { ...f, label: v } : f))} />
          {eye('right')}
          {eye('left')}
          <View style={{ flexDirection: row, gap: 10 }}>
            <Inp half ltr label="PD" value={form.pd} onChange={(v) => setForm((f) => (f ? { ...f, pd: v } : f))} ph="63" />
            <Inp half ltr label={L('تاريخ الفحص', 'Exam date')} value={form.date} onChange={(v) => setForm((f) => (f ? { ...f, date: v } : f))} ph="2026-01-31" />
          </View>
          {err ? <Note tone="bad" text={err} /> : null}
          <View style={{ flexDirection: row, gap: 10 }}>
            <Btn title={L('حفظ', 'Save')} small style={{ flex: 1 }} loading={busy} onPress={() => { void submit(); }} />
            <Btn title={L('إلغاء', 'Cancel')} small kind="line" style={{ flex: 1 }} disabled={busy} onPress={() => setForm(null)} />
          </View>
        </Card>
      ) : null}

      <View style={{ flexDirection: row, alignItems: 'center', gap: 8, marginTop: 6 }}>
        <Tx v="h3" style={{ flex: 1 }}>{L('وصفاتي المحفوظة', 'My saved prescriptions')}</Tx>
        <Tag label={L('على جوالك فقط', 'On this phone only')} tone="quiet" />
      </View>
      {list.length === 0 && photos === 0 ? <Tx v="sm">{L('احفظ قياساتك لتجدها عند كل طلب', 'Save your measurements so they are ready for every order')}</Tx> : null}
      {list.map((rx, i) => (
        <View key={rx.id} testID="rx-card" style={{ borderRadius: 14, padding: 16, backgroundColor: i === 0 ? colors.red : colors.ink }}>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Tx v="h3" style={{ color: '#fff' }} numberOfLines={1}>{rx.label}</Tx>
              {rx.date ? <Tx v="sm" style={{ color: 'rgba(255,255,255,0.85)' }}>{L('تاريخ الفحص', 'Exam date')} <Num>{rx.date}</Num></Tx> : null}
            </View>
            {i === 0 ? <Tag label={L('المستخدمة', 'In use')} tone="line" /> : null}
          </View>
          <RxTable rx={rx} />
          <View style={{ flexDirection: row, gap: 16, marginTop: 6, flexWrap: 'wrap' }}>
            <Link title={L('تعديل', 'Edit')} icon="edit" color="#fff" onPress={() => { setErr(''); setForm({ id: rx.id, label: rx.label, date: rx.date, right: { ...rx.right }, left: { ...rx.left }, pd: rx.pd, notes: rx.notes }); }} />
            <Link title={L('أرسلها للفرع', 'Send to a branch')} icon="ion:logo-whatsapp" color="#fff" onPress={() => { whatsapp(`${L('وصفتي الطبية', 'My prescription')}\n${rx.label}\n${rxSummary(rx, labels)}`).catch(() => {}); }} />
            <Link title={L('حذف', 'Delete')} icon="trash" color="rgba(255,255,255,0.85)" onPress={() => Alert.alert(L('حذف هذه الوصفة؟', 'Delete this prescription?'), undefined, [{ text: L('إلغاء', 'Cancel'), style: 'cancel' }, { text: L('حذف', 'Delete'), style: 'destructive', onPress: () => { if (id) void removeRx(id, rx.id).then(setList); } }])} />
          </View>
        </View>
      ))}
      {photos > 0 ? (
        <List style={{ marginHorizontal: 0 }}>
          <Row icon="img" title={L('صور الوصفات', 'Prescription photos')} sub={L(`${photos} محفوظة على جوالك`, `${photos} saved on this phone`)} onPress={() => nav.navigate('Prescription')} />
        </List>
      ) : null}
      <View style={{ flexDirection: row, gap: 10, alignItems: 'flex-start', backgroundColor: colors.stage, borderRadius: 14, padding: 14 }}>
        <G name="eye" size={20} color={colors.muted} />
        <Tx v="sm" style={{ flex: 1 }}>{hasBranches() ? L('مضى على آخر فحص أكثر من سنة؟ فحص النظر مجاني في أي فرع', 'More than a year since your last test? The eye test is free in any branch') : L('ننصح بفحص النظر مرة كل سنة', 'We advise an eye test once a year')}</Tx>
      </View>
    </Scroll>
  );
}

// ---------- reminders (app 43) ----------
function Reminders() {
  const nav = useNavigation<Nav>();
  const L = useL();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32, gap: 12 }}>
      <EyeHealthHub onBook={() => (hasBranches() ? nav.navigate('Booking') : whatsapp(L('أرغب بحجز فحص نظر', 'I would like to book an eye test')))} />
    </ScrollView>
  );
}

// ---------- settings (acct 12) ----------
function Settings() {
  const nav = useNavigation<Nav>();
  const L = useL();
  const { lang, setLang } = useI18n();
  const a = useAccount();
  const signedIn = a.status === 'signedIn' && !!a.profile;
  const [busy, setBusy] = useState(false);
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const [note, setNote] = useState('');
  const emailOn = optimistic ?? a.profile?.emailMarketing === 'SUBSCRIBED';
  const toggleEmail = async (v: boolean) => {
    setBusy(true); setNote(''); setOptimistic(v);
    try { await a.setEmailMarketing(v); } catch (e) { setNote(errText(e, L)); } finally { setOptimistic(null); setBusy(false); }
  };
  const toggleBio = async (v: boolean) => {
    setNote('');
    const ok = await a.setBiometric(v);
    if (v && !ok && !a.biometric.available) setNote(L('البصمة أو الوجه غير متاحة على هذا الجوال', 'Fingerprint or face unlock is not available on this phone'));
  };
  const signOut = () => Alert.alert(L('تسجيل الخروج من حسابك؟', 'Sign out of your account?'), undefined, [
    { text: L('إلغاء', 'Cancel'), style: 'cancel' },
    { text: L('تسجيل الخروج', 'Sign out'), style: 'destructive', onPress: () => { void a.signOut(); } },
  ]);
  const country = activeCountry();
  return (
    <Scroll pad={false}>
      <Label style={{ marginTop: 4 }}>{L('عام', 'General')}</Label>
      <List>
        <Row icon="globe" title={L('اللغة', 'Language')} right={<View style={{ width: 150 }}><Seg testID="settings-lang" value={lang} onChange={(v) => setLang(v)} items={[{ id: 'ar', label: 'العربية' }, { id: 'en', label: 'English' }]} /></View>} />
        <Row icon="pin" title={L('الدولة', 'Country')} right={<View style={{ width: 150 }}><Seg testID="settings-country" value={country} onChange={() => { if (multiCountry()) askCountry(lang); }}
          items={[{ id: 'SA', label: lang === 'ar' ? countryName('SA', lang) : 'Saudi' }, { id: 'AE', label: lang === 'ar' ? countryName('AE', lang) : 'UAE', disabled: !multiCountry() }]} /></View>} />
      </List>

      <Label>{L('الإشعارات', 'Notifications')}</Label>
      <List>
        <Row icon="bell" title={L('تذكيرات صحة العين', 'Eye-health reminders')} sub={L('فحص النظر، الوصفة، واستراحة 20-20-20', 'Eye test, prescription and the 20-20-20 break')} onPress={() => nav.navigate('Me', { page: 'reminders' })} testID="settings-reminders" />
        {signedIn ? (
          <Row icon="gift" title={L('العروض بالبريد', 'Offers by email')} sub={a.profile?.email ? L('عروض وتخفيضات، بدون إزعاج', 'Offers and sales, no spam') : L('أضف بريدك للاشتراك', 'Add your email to subscribe')}
            right={<Toggle testID="settings-email" value={emailOn} onChange={(v) => { void toggleEmail(v); }} label={L('العروض بالبريد', 'Offers by email')} disabled={busy || !a.profile?.email} />} />
        ) : null}
      </List>

      <Label>{L('الخصوصية', 'Privacy')}</Label>
      <List>
        <Row icon="cam" title={L('إذن الكاميرا', 'Camera permission')} sub={L('للتجربة الافتراضية فقط. لا تُحفظ الصور', 'For the virtual try-on only. Photos are not saved')} onPress={() => { Linking.openSettings().catch(() => {}); }} />
        {signedIn ? (
          <Row icon="lock" title={L('الدخول بالبصمة', 'Unlock with fingerprint or face')}
            right={<Toggle testID="settings-bio" value={a.biometric.enabled} onChange={(v) => { void toggleBio(v); }} label={L('الدخول بالبصمة', 'Biometric unlock')} disabled={!a.biometric.available} />} />
        ) : null}
        <Row icon="doc" title={L('الشروط وسياسة الخصوصية', 'Terms and privacy policy')} onPress={() => nav.navigate('Legal', { doc: 'privacy' })} />
      </List>
      {note ? <View style={{ marginHorizontal: 16, marginTop: 10 }}><Note text={note} /></View> : null}

      {signedIn && a.profile ? (<>
        <Label>{L('بياناتي', 'My details')}</Label>
        <View style={{ marginHorizontal: 16 }}><ProfileSection profile={a.profile} /></View>
        <List style={{ marginTop: 16 }}>
          <Row testID="settings-signout" icon="out" title={L('تسجيل الخروج', 'Sign out')} onPress={signOut} chevron={false} />
        </List>
      </>) : (
        <List style={{ marginTop: 16 }}>
          <Row icon="user" title={L('سجّل دخولك', 'Sign in')} onPress={() => nav.navigate('SignIn')} />
        </List>
      )}
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <Link testID="settings-delete" title={L('حذف الحساب', 'Delete account')} color={colors.muted} onPress={() => nav.navigate('DeleteAccount')} />
        <Tx v="sm" center>{L('الإصدار', 'Version')} <Num>{Constants.expoConfig?.version ?? ''}</Num></Tx>
      </View>
    </Scroll>
  );
}
