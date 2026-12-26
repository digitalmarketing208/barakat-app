import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { BrandSwitch } from '../ui';
import { Bar, Btn, Card, G, Link, Tx } from '../ui/new-c/kit';
import { whatsapp } from '../links';
import type { RootParams } from '../types';
import { FadeIn, alpha, onBrand, tap, useL } from '../account/kit';
import { SavedRx, listRx, mimeOf, removeRx, rxErrorMessage, saveRx, setRxOrder } from '../account/rxStore';
import { applyReminders, loadReminders, ymNow } from '../account/reminders';

function Step({ n, done, title, sub, children }: { n: number; done: boolean; title: string; sub: string; children: React.ReactNode }) {
  const { row } = useI18n();
  return (
    <View style={s.step}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
        <View style={[s.stepNo, done && { backgroundColor: colors.success }]}>
          {done ? <G name="check" size={16} color={onBrand} /> : <Text style={{ color: onBrand, fontFamily: font.bold, fontSize: 13, textAlign: 'center' }}>{n}</Text>}
        </View>
        <View style={{ flex: 1 }}>
          <Tx v="b">{title}</Tx>
          <Tx v="sm">{sub}</Tx>
        </View>
      </View>
      {children}
    </View>
  );
}

export default function PrescriptionScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { t, row, rtl, lang, align } = useI18n();
  const L = useL();
  const insets = useSafeAreaInsets();
  const [saved, setSaved] = useState<SavedRx[]>([]);
  const [current, setCurrent] = useState<SavedRx | null>(null);
  const [orderNo, setOrderNo] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentMsg, setSentMsg] = useState(false);
  const [sentPhoto, setSentPhoto] = useState(false);
  const [remind, setRemind] = useState(false);

  useEffect(() => {
    let alive = true;
    listRx().then((l) => { if (alive) { setSaved(l); setCurrent((c) => c ?? l[0] ?? null); setOrderNo((o) => o || l[0]?.orderNo || ''); } });
    loadReminders().then((r) => { if (alive) setRemind(r.rx); });
    return () => { alive = false; };
  }, []);

  const select = (r: SavedRx) => { tap(); setCurrent(r); setOrderNo(r.orderNo ?? ''); setSentMsg(false); setSentPhoto(false); };

  const store = async (uri: string) => {
    setBusy(true);
    try {
      const item = await saveRx(uri);
      setSaved(await listRx());
      setCurrent(item); setSentMsg(false); setSentPhoto(false);
    } catch (e) {
      // Encryption unavailable → the photo is never stored unencrypted; explain why instead of a generic retry.
      Alert.alert(L('تعذر حفظ الصورة', 'Could not save the photo'), rxErrorMessage(e, lang) || L('حاول مرة أخرى', 'Please try again'));
    } finally { setBusy(false); }
  };

  const fromLibrary = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!r.canceled && r.assets[0]) await store(r.assets[0].uri);
    } catch { Alert.alert(t('loadError')); }
  };
  const fromCamera = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(L('نحتاج إذن الكاميرا', 'Camera access is needed'), L('اسمح بالكاميرا من الإعدادات لتصوير وصفتك', 'Allow the camera in Settings to photograph your prescription'), [
          { text: L('إلغاء', 'Cancel'), style: 'cancel' },
          { text: L('الإعدادات', 'Settings'), onPress: () => { Linking.openSettings().catch(() => {}); } },
        ]);
        return;
      }
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!r.canceled && r.assets[0]) await store(r.assets[0].uri);
    } catch { Alert.alert(t('loadError')); }
  };

  const remove = (r: SavedRx) => {
    Alert.alert(L('حذف الوصفة؟', 'Delete this prescription?'), L('ستُحذف الصورة من هذا الجهاز فقط', 'The photo is removed from this phone only'), [
      { text: L('إلغاء', 'Cancel'), style: 'cancel' },
      { text: L('حذف', 'Delete'), style: 'destructive', onPress: async () => {
        const next = await removeRx(r.id);
        setSaved(next);
        if (current?.id === r.id) { setCurrent(next[0] ?? null); setOrderNo(next[0]?.orderNo ?? ''); setSentMsg(false); setSentPhoto(false); }
      } },
    ]);
  };

  const cleanOrder = orderNo.trim().replace(/^#+/, '');
  // Step 1: open the Barakat chat with the order number (WhatsApp links cannot carry a file).
  const sendMessage = async () => {
    const order = cleanOrder ? L(`\nرقم الطلب: #${cleanOrder}`, `\nOrder number: #${cleanOrder}`) : '';
    if (current) void setRxOrder(current.id, cleanOrder);
    try { await whatsapp(t('rxMsg') + order); setSentMsg(true); }
    catch { Alert.alert(L('تعذر فتح واتساب', 'Could not open WhatsApp'), L('تأكد من تثبيت واتساب ثم حاول مرة أخرى', 'Check that WhatsApp is installed and try again')); }
  };
  // Step 2: share the photo; the Barakat chat opened in step 1 is now at the top of WhatsApp's list.
  const sendPhoto = async () => {
    if (!current) return;
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('unavailable');
      await Sharing.shareAsync(current.uri, { dialogTitle: t('rxSend'), mimeType: mimeOf(current.uri) });
      setSentPhoto(true);
    } catch { Alert.alert(L('تعذرت مشاركة الصورة', 'Could not share the photo'), L('أرفق الصورة من داخل محادثة واتساب', 'Attach the photo from inside the WhatsApp chat instead')); }
  };

  const toggleRemind = async (on: boolean) => {
    tap();
    setRemind(on);
    const st = await loadReminders();
    const applied = await applyReminders({ ...st, rx: on, rxDate: on ? ymNow() : st.rxDate }, lang);
    setRemind(applied.rx);
    if (on && !applied.rx) Alert.alert(L('الإشعارات متوقفة', 'Notifications are off'), L('فعّل الإشعارات من الإعدادات لتصلك التذكيرات', 'Turn notifications on in Settings to get reminders'));
  };

  const when = (r: SavedRx) => new Date(r.addedAt).toLocaleDateString(rtl ? 'ar-SA-u-ca-gregory' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }} testID="rx-screen">
      <Bar title={t('rxTitle')} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, gap: 12, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {/* Design app-41: photo how-to hero, then "take a photo" (red) and the second way beside it. */}
        <View style={s.hero}>
          {current ? (
            <FadeIn k={current.id} style={{ width: '100%', height: '100%' }}>
              <Image source={current.uri} style={{ width: '100%', height: '100%' }} contentFit="contain" accessibilityLabel={t('rxTitle')} />
            </FadeIn>
          ) : (<>
            <Image source={HOWTO} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
            <View style={s.heroShade} />
            <View style={s.heroCam}><G name="cam" size={26} /></View>
            <Tx v="b" center style={{ paddingHorizontal: 24 }}>{L('صوّر الوصفة كاملة ومسطّحة في ضوء جيد', 'Photograph the whole prescription, flat, in good light')}</Tx>
          </>)}
        </View>
        <View style={{ flexDirection: row, gap: 10 }}>
          <Btn testID="rx-camera" title={L('صوّر الوصفة', 'Take a photo')} icon="cam" onPress={fromCamera} loading={busy} style={{ flex: 1 }} />
          <Btn testID="rx-library" title={L('من الصور', 'From photos')} icon="img" kind="line" onPress={fromLibrary} loading={busy} style={{ flex: 1 }} />
        </View>
        <Link testID="rx-manual" title={L('أدخلها يدوياً', 'Enter it by hand')} icon="edit" color={colors.ink} center onPress={() => nav.navigate('Me', { page: 'prescriptions' })} />

        {saved.length > 0 && (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Tx v="h3">{L('صور وصفاتي', 'My prescription photos')}</Tx>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 4 }}>
                <G name="lock" size={14} color={colors.muted} />
                <Tx v="sm">{L('على هذا الجهاز فقط', 'On this phone only')}</Tx>
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, flexDirection: row, flexGrow: 1, justifyContent: 'flex-start' }}>
              {saved.map((r) => {
                const on = current?.id === r.id;
                return (
                  <Pressable key={r.id} onPress={() => select(r)} onLongPress={() => remove(r)} accessibilityRole="button" accessibilityState={{ selected: on }}
                    accessibilityLabel={`${t('rxTitle')} ${when(r)}`} style={{ gap: 4, alignItems: 'center' }}>
                    <View style={[s.thumb, on && { borderColor: colors.red }]}>
                      <Image accessibilityLabel={L('صورة الوصفة', 'Prescription photo')} source={r.uri} style={StyleSheet.absoluteFill} contentFit="cover" />
                      <Pressable onPress={() => remove(r)} hitSlop={4} style={[s.del, rtl ? { left: 0 } : { right: 0 }]} accessibilityRole="button" accessibilityLabel={L('حذف', 'Delete')}>
                        <View style={s.delDot}><G name="x" size={14} color={onBrand} /></View>
                      </Pressable>
                    </View>
                    <Tx v="mi" center>{when(r)}</Tx>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {current && (<>
          <Card style={{ padding: 16, gap: 10 }}>
            <Tx v="h3">{L('أرسلها لنا على واتساب', 'Send it to us on WhatsApp')}</Tx>
            <Tx v="smb">{L('رقم الطلب (اختياري)', 'Order number (optional)')}</Tx>
            <TextInput value={orderNo} onChangeText={(v) => { setOrderNo(v); setSentMsg(false); }} placeholder="#1234" placeholderTextColor={colors.muted}
              keyboardType="number-pad" maxLength={12} accessibilityLabel={L('رقم الطلب', 'Order number')}
              style={[s.input, { textAlign: align, writingDirection: 'ltr' }]} />
            <Tx v="sm">{L('تجده في رسالة تأكيد الطلب. يساعدنا على ربط وصفتك بطلبك مباشرة', 'You will find it in your order confirmation. It lets us match the prescription to your order right away')}</Tx>
            <Step n={1} done={sentMsg} title={L('افتح محادثة البركات', 'Open the Barakat chat')} sub={L('نرسل رسالة جاهزة برقم طلبك', 'A ready message with your order number')}>
              <Btn testID="rx-send" title={t('rxSend')} icon="ion:logo-whatsapp" small kind={sentMsg ? 'line' : 'p'} onPress={sendMessage} />
            </Step>
            <Step n={2} done={sentPhoto} title={L('أرفق صورة الوصفة', 'Attach the prescription photo')} sub={L('اختر واتساب ثم محادثة البركات', 'Choose WhatsApp, then the Barakat chat')}>
              <Btn testID="rx-share" title={L('مشاركة الصورة', 'Share the photo')} icon="share" small kind={sentMsg && !sentPhoto ? 'p' : 'line'} onPress={sendPhoto} />
            </Step>
          </Card>

          <Card style={{ padding: 16, flexDirection: row, alignItems: 'center', gap: 12 }}>
            <View style={s.ic}><G name="bell" size={20} color={colors.red} /></View>
            <View style={{ flex: 1 }}>
              <Tx v="b">{L('ذكّرني قبل انتهاء الوصفة', 'Remind me before it expires')}</Tx>
              <Tx v="sm">{L('تنبيه واحد بعد نحو سنة من اليوم', 'One reminder about a year from today')}</Tx>
            </View>
            <BrandSwitch value={remind} onValueChange={toggleRemind} accessibilityLabel={L('ذكّرني قبل انتهاء الوصفة', 'Remind me before it expires')} />
          </Card>
        </>)}

        <Pressable onPress={() => nav.navigate('Booking')} accessibilityRole="button" style={s.tip}>
          <G name="eye" size={20} />
          <Tx v="body" style={{ flex: 1 }}>{L('مضى على آخر فحص أكثر من سنة؟ فحص النظر مجاني في أي فرع', 'Last eye test over a year ago? Eye tests are free in every branch')}</Tx>
        </Pressable>
        <Tx v="sm" center>{t('rxNote')}</Tx>
      </ScrollView>
    </View>
  );
}

const HOWTO = require('../../assets/new-c/rx-howto.jpg');

const s = StyleSheet.create({
  hero: { height: 150, borderRadius: radius.lg, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', gap: 8 },
  heroShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: alpha(colors.card, 0.55) },
  heroCam: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  step: { borderTopWidth: 1, borderColor: colors.line, paddingTop: 12, gap: 10 },
  stepNo: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 72, height: 92, borderRadius: 12, overflow: 'hidden', borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card },
  // 44dp tap box in the corner; the visible dot stays small so the thumbnail is not covered.
  del: { position: 'absolute', top: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  delDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: alpha(colors.dark, 0.7), alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 50, borderWidth: 1.5, borderColor: colors.line2, borderRadius: 12, paddingHorizontal: 14, fontSize: 16, fontFamily: font.regular, color: colors.text, backgroundColor: colors.card },
  ic: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' },
  tip: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: colors.stage, borderRadius: radius.lg, padding: 16 },
});
