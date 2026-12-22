// "Delete my account" (App Store 5.1.1(v), Google Play): deletion starts and finishes inside the app.
// Rewards token on this phone -> the Rewards membership is deleted; signed in to the online store -> the Worker also
// asks Shopify to erase the customer. Then this phone is wiped (vault, prescriptions, caches, cart, wishlist).
// Nobody signed in -> nothing to delete here: the web page (also the Google Play deletion URL) and WhatsApp help.
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Updates from 'expo-updates';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font } from '../theme';
import { useI18n } from '../i18n';
import { Button, T } from '../ui';
import { whatsapp } from '../links';
import { feature } from '../config';
import { useWishlist } from '../store';
import { useAuth } from '../auth/AuthProvider';
import { Card, Notice, ScreenHeader, useAuthNav } from '../auth/kit';
import { REWARDS_API, readToken } from '../rewards/session';
import { DeleteAccountError, deletePageUrl, deletionPlan, requestDeletion, type DeleteErrorCode, type DeletePlan, type DeleteResult } from './deleteApi';
import { wipeLocalData } from './deleteAccount';

const ar = {
  title: 'حذف حسابي',
  intro: 'يمكنك حذف حسابك وبياناتك من هنا مباشرة',
  willDelete: 'ما الذي سيُحذف',
  rewardsItem: 'عضوية مكافآت البركات: الاسم ورقم الجوال وشهر الميلاد والموافقات وروابط الحساب العائلي. النقاط غير المستخدمة تُلغى، وإن كنت مالك حساب عائلي تنتقل الملكية والنقاط المشتركة لأقدم عضو في العائلة',
  shopifyItem: 'حساب المتجر الإلكتروني: نطلب من Shopify حذف بياناتك (الاسم والبريد والجوال والعناوين وسجل الطلبات المرتبط بك)',
  phoneItem: 'كل ما حُفظ على هذا الجوال: الوصفات والملف المحفوظ وسلة التسوق والمفضلة والعناوين',
  kept: 'نحتفظ فقط بسجلات الفواتير والنقاط التي يتطلبها النظام محاسبياً، بدون اسمك أو رقمك',
  permanent: 'الحذف نهائي ولا يمكن التراجع عنه',
  deleteBtn: 'حذف حسابي نهائياً',
  confirmQ: 'حذف حسابك نهائياً؟',
  confirmBody: 'ستُحذف بياناتك ولا يمكن استرجاعها',
  confirmOk: 'حذف', cancel: 'إلغاء',
  noneTitle: 'لا يوجد حساب على هذا الجوال',
  noneBody: 'لست مسجّلاً في المتجر الإلكتروني أو في مكافآت البركات على هذا الجوال، لذلك لا توجد بيانات حساب لحذفها هنا. لحذف حساب برقم جوالك استخدم صفحة الحذف على الويب، أو سجّل الدخول أولاً',
  webPage: 'صفحة حذف الحساب على الويب',
  signInShop: 'تسجيل الدخول للمتجر', signInRewards: 'تسجيل الدخول للمكافآت',
  help: 'تحتاج مساعدة؟ راسلنا على واتساب', helpMsg: 'مرحباً، أحتاج مساعدة في حذف حسابي لدى البركات للنظارات',
  doneTitle: 'تم حذف حسابك',
  doneRewards: 'حُذفت عضوية مكافآت البركات',
  doneNoRewards: 'لا توجد عضوية مكافآت لهذا الرقم',
  doneShopRequested: 'أرسلنا طلب حذف حساب المتجر الإلكتروني إلى Shopify',
  doneShopQueued: 'سيُكمل فريقنا حذف حساب المتجر الإلكتروني خلال 30 يوماً',
  doneShopNotFound: 'لا يوجد حساب متجر مرتبط',
  donePhone: 'ومُسحت بياناتك من هذا الجوال وسُجّل خروجك',
  close: 'إغلاق',
  e_network: 'لا يوجد اتصال، حاول مرة أخرى. لم يُحذف شيء',
  e_unauthorized: 'انتهت جلسة تسجيل الدخول. سجّل الدخول مجدداً ثم أعد المحاولة، أو استخدم صفحة الحذف على الويب',
  e_limit: 'محاولات كثيرة، حاول بعد ساعة',
  e_not_configured: 'لحذف حساب المتجر سجّل الدخول للمكافآت برقم جوالك، أو استخدم صفحة الحذف على الويب',
  e_server: 'تعذّر الحذف الآن، حاول لاحقاً أو استخدم صفحة الحذف على الويب',
  unlock: 'افتح قفل حسابك أولاً',
};
const en: Record<keyof typeof ar, string> = {
  title: 'Delete my account',
  intro: 'You can delete your account and data right here.',
  willDelete: 'What will be deleted',
  rewardsItem: 'Your Barakat Rewards membership: name, mobile, birth month, consents and family account links. Unused points are cancelled; if you own a family account, it and its shared points pass to the longest-standing family member.',
  shopifyItem: 'Your online store account: we ask Shopify to erase your data (name, email, mobile, addresses and the order history linked to you).',
  phoneItem: 'Everything saved on this phone: prescriptions, saved profile, cart, wishlist and addresses.',
  kept: 'We keep only the invoice and points records the law requires for accounting, without your name or number.',
  permanent: 'Deletion is permanent and cannot be undone.',
  deleteBtn: 'Delete my account permanently',
  confirmQ: 'Delete your account permanently?',
  confirmBody: 'Your data will be deleted and cannot be recovered.',
  confirmOk: 'Delete', cancel: 'Cancel',
  noneTitle: 'No account on this phone',
  noneBody: 'You are not signed in to the online store or Barakat Rewards on this phone, so there is no account data to delete here. To delete an account by your mobile number, use the web deletion page, or sign in first.',
  webPage: 'Account deletion web page',
  signInShop: 'Sign in to the store', signInRewards: 'Sign in to Rewards',
  help: 'Need help? Message us on WhatsApp', helpMsg: 'Hello, I need help deleting my Barakat Optical account',
  doneTitle: 'Your account was deleted',
  doneRewards: 'Your Barakat Rewards membership was deleted.',
  doneNoRewards: 'There was no Rewards membership for this number.',
  doneShopRequested: 'We sent the online store account erasure request to Shopify.',
  doneShopQueued: 'Our team will finish deleting your online store account within 30 days.',
  doneShopNotFound: 'No online store account was linked.',
  donePhone: 'Your data was wiped from this phone and you are signed out.',
  close: 'Close',
  e_network: 'No connection, try again. Nothing was deleted.',
  e_unauthorized: 'Your sign-in has expired. Sign in again and retry, or use the web deletion page.',
  e_limit: 'Too many attempts, try again in an hour.',
  e_not_configured: 'To delete your store account, sign in to Rewards with your mobile, or use the web deletion page.',
  e_server: 'Could not delete right now. Try later or use the web deletion page.',
  unlock: 'Unlock your account first',
};

type Phase = { kind: 'loading' } | { kind: 'ready'; plan: DeletePlan } | { kind: 'busy'; plan: DeletePlan }
  | { kind: 'done'; result: DeleteResult; plan: DeletePlan } | { kind: 'error'; plan: DeletePlan; code: DeleteErrorCode };

export default function DeleteAccountScreen() {
  const nav = useAuthNav();
  const insets = useSafeAreaInsets();
  const { lang, row } = useI18n();
  const t = lang === 'en' ? en : ar;
  const auth = useAuth();
  const { wishlist, toggleWish } = useWishlist();
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [rewardsToken, setRewardsToken] = useState<string | null>(null);
  const shopSignedIn = auth.status === 'signedIn';
  const webUrl = deletePageUrl(REWARDS_API);

  useEffect(() => {
    let on = true;
    void readToken().then((tok) => {
      if (!on) return;
      setRewardsToken(tok);
      setPhase((p) => (p.kind === 'loading' || p.kind === 'ready' ? { kind: 'ready', plan: deletionPlan({ rewards: !!tok, shopify: shopSignedIn }) } : p));
    });
    return () => { on = false; };
  }, [shopSignedIn]);

  const run = useCallback(async (plan: DeletePlan) => {
    setPhase({ kind: 'busy', plan });
    let shopifyToken: string | null = null;
    if (plan === 'shopify' || plan === 'both') {
      if (auth.locked && !(await auth.unlock())) { Alert.alert(t.unlock); setPhase({ kind: 'ready', plan }); return; }
      shopifyToken = await auth.getAccessToken();
      if (!shopifyToken && plan === 'shopify') { setPhase({ kind: 'error', plan, code: 'unauthorized' }); return; }
    }
    try {
      const result = await requestDeletion({ apiBase: REWARDS_API, rewardsToken, shopifyToken, email: auth.profile?.email ?? null });
      // Server side is done: wipe this phone. Shopify sign-out (tokens, cart buyer identity, saved prescriptions).
      const customerId = auth.profile?.id ?? null;
      if (shopSignedIn) await auth.signOut({ wipeLocal: true }).catch(() => {});
      await wipeLocalData({ customerId });
      for (const h of wishlist) toggleWish(h);
      setRewardsToken(null);
      setPhase({ kind: 'done', result, plan });
    } catch (e) {
      setPhase({ kind: 'error', plan, code: e instanceof DeleteAccountError ? e.code : 'server' });
    }
  }, [auth, rewardsToken, shopSignedIn, t, wishlist, toggleWish]);

  const confirmDelete = (plan: DeletePlan) => Alert.alert(t.confirmQ, t.confirmBody, [
    { text: t.cancel, style: 'cancel' },
    { text: t.confirmOk, style: 'destructive', onPress: () => { void run(plan); } },
  ]);

  // In-memory cart and screens still hold the old session: restart the JS app (falls back to Home in dev clients).
  const close = () => { Updates.reloadAsync().catch(() => nav.reset({ index: 0, routes: [{ name: 'Tabs' }] })); };

  const bullet = (text: string, icon: keyof typeof Ionicons.glyphMap) => (
    <View key={text} style={{ flexDirection: row, gap: 10, alignItems: 'flex-start' }}>
      <Ionicons name={icon} size={18} color={colors.red} style={{ marginTop: 2 }} />
      <T style={{ flex: 1, color: colors.text, fontSize: 14 }}>{text}</T>
    </View>
  );
  const help = (
    <Pressable onPress={() => { whatsapp(t.helpMsg).catch(() => {}); }} accessibilityRole="link" accessibilityLabel={t.help}
      style={{ flexDirection: row, gap: 8, alignItems: 'center', justifyContent: 'center', minHeight: 44 }}>
      <Ionicons name="logo-whatsapp" size={18} color={colors.success} />
      <T style={{ color: colors.muted, fontSize: 13 }}>{t.help}</T>
    </Pressable>
  );
  const webLink = <Button title={t.webPage} icon="open-outline" variant="ghost" onPress={() => { Linking.openURL(webUrl).catch(() => {}); }} />;

  let body: React.ReactNode;
  if (phase.kind === 'loading') body = <ActivityIndicator color={colors.red} style={{ marginTop: 40 }} />;
  else if (phase.kind === 'done') {
    const r = phase.result;
    const lines = [r.rewards === 'deleted' ? t.doneRewards : phase.plan === 'rewards' || phase.plan === 'both' ? t.doneNoRewards : null,
      r.shopify === 'requested' ? t.doneShopRequested : r.shopify === 'queued' ? t.doneShopQueued : r.shopify === 'not_found' ? t.doneShopNotFound : null,
      t.donePhone].filter((x): x is string => !!x);
    body = (
      <Card title={t.doneTitle} icon="checkmark-circle-outline">
        <View style={{ gap: 10 }}>
          {lines.map((l) => <Notice key={l} tone="good" text={l} />)}
          <Button title={t.close} onPress={close} />
        </View>
      </Card>
    );
  } else if (phase.plan === 'none') {
    body = (
      <Card title={t.noneTitle} icon="person-outline">
        <View style={{ gap: 12 }}>
          <T style={{ color: colors.muted }}>{t.noneBody}</T>
          {webLink}
          <Button title={t.signInShop} icon="log-in-outline" variant="ghost" onPress={() => nav.navigate('SignIn')} />
          {feature('rewards') ? <Button title={t.signInRewards} icon="gift-outline" variant="ghost" onPress={() => nav.navigate('Rewards')} /> : null}
        </View>
      </Card>
    );
  } else {
    const plan = phase.plan, busy = phase.kind === 'busy';
    body = (
      <Card title={t.willDelete} icon="trash-outline">
        <View style={{ gap: 12 }}>
          <T style={{ color: colors.muted }}>{t.intro}</T>
          {plan === 'rewards' || plan === 'both' ? bullet(t.rewardsItem, 'gift-outline') : null}
          {plan === 'shopify' || plan === 'both' ? bullet(t.shopifyItem, 'bag-outline') : null}
          {bullet(t.phoneItem, 'phone-portrait-outline')}
          <T style={{ color: colors.muted, fontSize: 12 }}>{t.kept}</T>
          <Notice tone="bad" text={t.permanent} />
          {phase.kind === 'error' ? <Notice tone="bad" text={t[`e_${phase.code}`]} /> : null}
          <Button title={t.deleteBtn} icon="trash-outline" onPress={() => confirmDelete(plan)} loading={busy} disabled={busy} />
          {phase.kind === 'error' ? webLink : null}
        </View>
      </Card>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={t.title} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 32 }}>
        {body}
        {phase.kind !== 'done' ? help : null}
        <T style={{ color: colors.muted, fontSize: 11, textAlign: 'center', fontFamily: font.regular }} selectable>{webUrl}</T>
      </ScrollView>
    </View>
  );
}
