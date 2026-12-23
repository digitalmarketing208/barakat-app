import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, FlatList, Keyboard, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { border, colors, font, hit, radius, shadow } from '../theme';
import { useI18n, useIsOffline } from '../i18n';
import { useStore } from '../store';
import { useAuth } from '../auth';
import { Button, Empty, FocusedStatusBar, T } from '../ui';
import { CART_GONE, NetworkError, Product, cartGet, fetchProducts, money, sized } from '../shopify';
import { CONTACT, PICKUP, UPSELL, feature, storeKey } from '../config';
import { PickupChoice } from '../cart/PickupChoice';
import { Fulfilment, StockMap, fulfilmentOf, pickupAttributes } from '../branchStock/data';
import { fetchCartStock } from '../branchStock/api';
import { CartLensUpgrade, lensByHandle } from '../upsell/Slots';
import { upsellTag } from '../upsell/logic';
import { LENSES, lensName, useLensAddons } from '../LensPicker';
import { visible } from '../catalog/visibility';
import { cartTotals, checkoutUrlLang, isYes } from '../cart/logic';
import { earnFor, useEarnRate } from '../rewards/earn';
import { PayLater } from '../kit/PayLater';
import { PaymentMarks } from '../kit/PaymentMarks';
import { TrustRow } from '../kit/TrustRow';
import { deliveryDate } from '../kit/policy';
import { CheckoutHelpCard, CheckoutReturnState, CheckoutThanks, returnState } from '../cart/CheckoutReturn';
import { RxReminderCard, useRxSent } from '../cart/RxReminderCard';
import { gapAmount, sortForGap } from '../cart/gap';
import { useCS } from '../cart/strings';
import { scheduleLensRefill } from '../features/retention/lensRefill';
import type { RootParams } from '../types';
import { Group, attr, groupLines, isLensLine, restoreLines } from '../product/cartGroups';
import { Upsell, fetchCards, fetchUpsells, quickVariant, saveOrderNote } from '../product/api';
import { CodeResult, discountTotal } from '../product/discount';
import { FreeDeliveryBar, MiniCard, SwipeRow } from '../product/CartParts';
import { AnimatedNumber, Snack, Snackbar } from '../product/motion';
import { SKey, useS } from '../product/strings';
import { checkoutNote, offersMeta, pricesAsOf, useOfferNow } from '../offers';

// Per store: a Saudi cart note must not show up on the UAE cart (Saudi keeps the historical key).
const noteKey = () => storeKey('cartNote');

/** Message under the code box for one apply result (null = nothing to say). */
const codeMsg = (r: CodeResult): { k: SKey; ok: boolean; n?: number } | null =>
  r.status === 'applied' ? null
    : r.status === 'saved' ? { k: 'promoSaved', ok: true }
    : r.status === 'offline' ? { k: 'promoOffline', ok: true }
    : r.status === 'min_order' ? { k: 'promoMin', ok: false, n: r.short }
    : r.status === 'inapplicable' ? { k: 'promoInvalid', ok: false } // Shopify cannot tell an unknown code from one that does not apply: neutral copy
    : { k: 'promoInvalid', ok: false };

export default function CartScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const insets = useSafeAreaInsets();
  const { t, row, rtl, lang, align } = useI18n();
  const s = useS();
  const cs = useCS();
  const offline = useIsOffline();
  const earn = useEarnRate();
  const [rxSent, markRxSent] = useRxSent();
  const [retRaw, setRetRaw] = useState<{ id?: string; v: CheckoutReturnState }>({ v: 'none' });
  const [promoOpen, setPromoOpen] = useState(false);
  const launched = useRef(false);
  useOfferNow(); // re-render so the as-of note stays current
  const { cart, cartBusy, cartPending, setQty, removeLine, addLines, addToCart, wishlist, isWished, toggleWish, discountCodes, pendingCodes, applyDiscountCode, removeDiscountCode, setCartAttributes, swapLens } = useStore();
  const L = lang === 'ar' ? 'AR' : 'EN';
  const [err, setErr] = useState<boolean | string>(false); // true = generic error, string = Shopify's own reason
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [snack, setSnack] = useState<Snack | null>(null);
  const [upsells, setUpsells] = useState<Upsell[]>([]);
  const [saved, setSaved] = useState<Product[]>([]);
  const [adding, setAdding] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [promoMsg, setPromoMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [going, setGoing] = useState(false);
  const [kb, setKb] = useState(0);
  const [barH, setBarH] = useState(88);
  const scroll = useRef<ScrollView>(null);
  const syncedNote = useRef('');
  const snackId = useRef(0);

  const lines = useMemo(() => cart?.lines ?? [], [cart]);
  // ---- pickup from branch (2.5.0) ----
  // The shopper's choice for this cart; until they choose, it is read back from the cart attributes (website or app).
  const [chosen, setFul0] = useState<{ id?: string; f: Fulfilment } | null>(null);
  const ful: Fulfilment = chosen && chosen.id === cart?.id ? chosen.f : fulfilmentOf(cart?.attributes);
  const setFul = (f: Fulfilment) => setFul0({ id: cart?.id, f });
  const [pickErr, setPickErr] = useState<string | null>(null);
  const [cartStock, setCartStock] = useState<(StockMap | null)[]>([]);
  const stockKey = lines.map((l) => l.merchandise.id).join(',');
  useEffect(() => {
    if (!PICKUP || ful.method !== 'pickup' || !lines.length) return;
    let alive = true;
    fetchCartStock(lines.filter((l) => !l.attributes?.some((a) => a.key === 'For frame')).map((l) => ({ handle: l.merchandise.product.handle, variantId: l.merchandise.id })))
      .then((r) => { if (alive) setCartStock(r); }).catch(() => {});
    return () => { alive = false; };
  }, [ful.method, stockKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const changeFul = (f: Fulfilment) => {
    setFul(f); setPickErr(null);
    setCartAttributes(pickupAttributes(f)).catch(() => setPickErr(lang === 'ar' ? 'تعذّر حفظ طريقة الاستلام، نحاول مرة أخرى عند إتمام الطلب' : 'Could not save the pickup choice; we try again at checkout'));
  };
  // ---- cart lens upgrade (2.5.0) ----
  const lensAddons = useLensAddons(UPSELL);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const groups = useMemo(() => groupLines(lines).filter((g) => !hidden.has(g.key)), [lines, hidden]);
  const subtotal = cart ? Number(cart.cost.subtotalAmount.amount) : 0;
  const cartId = cart?.id;
  const inCart = useMemo(() => [...new Set(lines.filter((l) => !isLensLine(l)).map((l) => l.merchandise.product.handle))].sort(), [lines]);
  const inCartKey = inCart.join(',');

  // The help card belongs to the cart it was shown for; the thank-you state outlives that cart (it is gone by definition).
  const ret: CheckoutReturnState = retRaw.v === 'thanks' ? 'thanks' : retRaw.id === cartId ? retRaw.v : 'none';
  const setRet = useCallback((v: CheckoutReturnState) => setRetRaw({ id: cartId, v }), [cartId]);

  const say = useCallback((x: Omit<Snack, 'id'>) => setSnack({ ...x, id: ++snackId.current }), []);

  // The note is remembered for this cart only, so it can never leak into a later order. Codes live on the Shopify cart (store.tsx).
  useEffect(() => {
    if (!cartId) return;
    let alive = true;
    AsyncStorage.getItem(noteKey()).then((v) => {
      if (!alive || !v) return;
      try { const j = JSON.parse(v) as { cartId: string; value: string }; if (j.cartId === cartId && j.value) setNote(j.value); } catch { /* ignore a corrupt entry */ }
    }).catch(() => {});
    return () => { alive = false; };
  }, [cartId]);
  const remember = (key: string, value: string) => { if (cartId) AsyncStorage.setItem(key, JSON.stringify({ cartId, value })).catch(() => {}); };

  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', (e) => setKb(e.endCoordinates.height));
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { a.remove(); b.remove(); };
  }, []);

  // Smart add-ons: refreshed when the set of products in the bag changes.
  useEffect(() => {
    if (!inCartKey) return;
    let alive = true;
    fetchUpsells(inCart, inCart, L).then((u) => { if (alive) setUpsells(u); }).catch(() => {});
    return () => { alive = false; };
  }, [inCartKey, L]); // eslint-disable-line react-hooks/exhaustive-deps

  // Saved for later = wishlist items that are not in the bag.
  const savedHandles = useMemo(() => wishlist.filter((h) => !inCart.includes(h)).slice(0, 10), [wishlist, inCart]);
  const savedKey = savedHandles.join(',');
  useEffect(() => {
    if (!savedKey) return;
    let alive = true;
    fetchCards(savedHandles, L).then((r) => { if (alive) setSaved(r); }).catch(() => {});
    return () => { alive = false; };
  }, [savedKey, L]); // eslint-disable-line react-hooks/exhaustive-deps
  const upsellsShown = useMemo(() => (inCartKey ? upsells : []), [inCartKey, upsells]);
  const savedShown = useMemo(() => saved.filter((x) => savedHandles.includes(x.handle)), [saved, savedHandles]);

  const reason = (e: unknown): boolean | string =>
    (e instanceof Error && !(e instanceof NetworkError) && e.message && e.message !== CART_GONE && !/^Shopify \d/.test(e.message) ? e.message : true);
  const act = async (fn: () => Promise<void>) => { setErr(false); try { await fn(); } catch (e) { setErr(reason(e)); } };

  const undo = (g: Group) => act(() => addLines(restoreLines(g)));
  const removeGroup = async (g: Group, why: 'remove' | 'save') => {
    setErr(false);
    setHidden((h) => new Set(h).add(g.key)); // optimistic: the row leaves immediately
    const handle = g.main.merchandise.product.handle;
    if (why === 'save' && !isWished(handle)) toggleWish(handle);
    try {
      await removeLine(g.main.id); // the store removes the paired lens line with its frame
      say({ text: why === 'save' ? s('saved') : s('removed', { t: g.main.merchandise.product.title }), icon: why === 'save' ? 'heart' : 'trash-outline', action: s('undo'), onAction: () => undo(g) });
    } catch { setErr(true); }
    finally { setHidden((h) => { const n = new Set(h); n.delete(g.key); return n; }); }
  };
  const changeQty = (g: Group, q: number) => (q <= 0 ? removeGroup(g, 'remove') : act(() => setQty(g.main.id, q)));

  const quickAdd = async (product: Product, fromSaved: boolean) => {
    const v = quickVariant(product);
    if (!v) { nav.navigate('Product', { handle: product.handle }); return; }
    setAdding(product.handle); setErr(false);
    try {
      await addToCart(v.id);
      if (fromSaved && isWished(product.handle)) toggleWish(product.handle);
      say({ text: s('moved'), icon: 'bag-check-outline' });
    } catch { setErr(true); }
    finally { setAdding(null); }
  };

  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code || checking) return;
    Keyboard.dismiss();
    setChecking(true); setPromoMsg(null);
    const r = await applyDiscountCode(code);
    setChecking(false);
    const m = codeMsg(r);
    if (r.status !== 'invalid' && r.status !== 'inapplicable') setPromoInput('');
    if (r.status === 'applied') say({ text: s('promoValid', { c: r.code }), icon: 'pricetag' });
    setPromoMsg(m ? { text: s(m.k, { c: r.code, n: m.n ?? 0 }), ok: m.ok } : null);
  };
  const clearPromo = async (code: string) => {
    setPromoMsg(null);
    if (!(await removeDiscountCode(code))) setPromoMsg({ text: s('promoRemoveFail'), ok: false });
  };
  // Shopify's own figures, only while the cart is in sync (an offline edit makes them stale).
  const discount = cartPending === 0 ? discountTotal(cart) : 0;
  const totals = cartTotals(cart, discount);
  const total = totals.total;
  const codeChips = useMemo(() => [
    ...discountCodes.map((x) => ({ code: x.code, state: x.applicable ? 'on' as const : 'off' as const })),
    ...pendingCodes.filter((p) => !discountCodes.some((x) => x.code.toUpperCase() === p.toUpperCase())).map((code) => ({ code, state: 'wait' as const })),
  ], [discountCodes, pendingCodes]);

  const { syncCart } = useAuth();
  // The browser closed (or the app came back): ask Shopify whether the cart still exists. Read-only; no cart is created.
  const handleReturn = useCallback(async () => {
    if (!launched.current) return;
    launched.current = false;
    const id = cart?.id;
    if (!id) return;
    try { setRet(returnState(await cartGet(id), false)); } catch { setRet(returnState(null, true)); }
  }, [cart?.id, setRet]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') void handleReturn(); });
    return () => sub.remove();
  }, [handleReturn]);

  const openCheckout = async () => {
    if (!cart || !cart.checkoutUrl) { setErr(true); return; }
    const attached = await syncCart(cart.id).catch(() => false);
    // Shopify: re-read checkoutUrl after the customer is attached so checkout opens signed in.
    const fresh = attached ? await cartGet(cart.id).catch(() => null) : null;
    const url = checkoutUrlLang(fresh?.checkoutUrl || cart.checkoutUrl, lang); // the cart's discount codes travel with the hosted checkout
    launched.current = true;
    void scheduleLensRefill(cart.lines, lang);
    WebBrowser.openBrowserAsync(url, { toolbarColor: colors.card, controlsColor: colors.text })
      .then((r) => { if (r.type !== 'opened') void handleReturn(); })
      .catch(() => Linking.openURL(url).catch(() => { launched.current = false; setErr(true); }));
  };
  const checkout = async () => {
    if (!cart || going) return;
    setErr(false); Keyboard.dismiss();
    // Unsynced changes (or a cart Shopify has not confirmed yet) have no checkout link: never open a stale or empty one.
    if (!cart.checkoutUrl || cartPending > 0) { setErr(true); return; }
    if (PICKUP && ful.method === 'pickup' && !ful.branch) {
      setPickErr(lang === 'ar' ? 'اختر فرع الاستلام أولاً' : 'Choose the pickup branch first');
      return;
    }
    if (PICKUP && JSON.stringify(pickupAttributes(ful)) !== JSON.stringify(pickupAttributes(fulfilmentOf(cart.attributes)))) {
      setGoing(true);
      try { await setCartAttributes(pickupAttributes(ful)); } catch { setGoing(false); setPickErr(lang === 'ar' ? 'تعذّر حفظ طريقة الاستلام، حاول مرة أخرى' : 'Could not save the pickup choice, please try again'); return; }
      setGoing(false);
    }
    const text = note.trim();
    if (text !== syncedNote.current) {
      setGoing(true);
      try { await saveOrderNote(cart.id, text); syncedNote.current = text; }
      catch { setGoing(false); say({ text: s('noteFail'), icon: 'alert-circle-outline', action: s('goOn'), onAction: openCheckout }); return; }
      setGoing(false);
    }
    openCheckout();
  };

  const pad = kb > 0 ? kb + 24 : barH + 24;
  // Problems are shown in a banner at the top of the list (the fixed bar stays one row), so bring it into view.
  useEffect(() => { if (err) scroll.current?.scrollTo({ y: 0, animated: true }); }, [err]);
  const warnings = cartPending === 0 ? cart?.warnings ?? [] : [];
  const hasNotice = !!err || warnings.length > 0 || cartPending > 0 || offline;
  const freeShip = subtotal >= CONTACT.freeDeliveryOver;
  const gap = gapAmount(subtotal, CONTACT.freeDeliveryOver);
  const eta = useMemo(() => deliveryDate(lang), [lang]);
  const earnPts = earn && feature('rewards') ? earnFor(total, earn.rate) : 0;
  const blocked = cartPending > 0 || offline;
  const blockedWhy = offline ? cs('checkoutOffline') : cartPending > 0 ? cs('checkoutWaiting') : '';
  const focusScroll = () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 250);
  const promoShown = promoOpen || codeChips.length > 0;
  // Fallback when there are no smart add-ons (e.g. an accessory-only cart): best sellers of accessories / sunglasses within the gap.
  const [fallback, setFallback] = useState<Product[]>([]);
  const needFallback = gap > 0 && inCartKey !== '' && upsellsShown.length === 0;
  useEffect(() => {
    if (!needFallback) return;
    let alive = true;
    fetchProducts({ query: '(product_type:Accessories OR product_type:Sunglasses) AND available_for_sale:true', first: 24, sort: 'BEST_SELLING', lang: L })
      .then((r) => { if (alive) setFallback(r.products); }).catch(() => {});
    return () => { alive = false; };
  }, [needFallback, L]);
  const fallbackShown = useMemo(() => {
    if (!needFallback) return [] as Product[];
    const ok = visible(fallback).filter((p) => p.availableForSale && !inCart.includes(p.handle));
    const price = (p: Product) => Number(p.priceRange.minVariantPrice.amount);
    const within = ok.filter((p) => price(p) <= gap);
    return (within.length ? within : ok).slice(0, 8);
  }, [needFallback, fallback, inCart, gap]);
  const upsellList = useMemo(() => sortForGap(upsellsShown, (u) => Number(u.product.priceRange.minVariantPrice.amount), gap), [upsellsShown, gap]);
  const railProducts = useMemo(() => (upsellList.length ? upsellList.map((u) => u.product) : fallbackShown), [upsellList, fallbackShown]);

  const rail = (title: string, data: Product[], cta: string, icon: keyof typeof Ionicons.glyphMap, fromSaved: boolean, testID?: string) => (
    <Animated.View testID={testID} layout={LinearTransition} entering={FadeIn} style={{ marginTop: 12 }}>
      <T accessibilityRole="header" style={c.h}>{title}</T>
      <FlatList horizontal inverted={rtl} data={data} keyExtractor={(x) => x.id} showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingVertical: 8 }} keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <MiniCard product={item} cta={quickVariant(item) ? cta : s('choose')} icon={quickVariant(item) ? icon : 'options-outline'} busy={adding === item.handle}
            onCta={() => quickAdd(item, fromSaved)} onOpen={() => nav.navigate('Product', { handle: item.handle })} />
        )} />
    </Animated.View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FocusedStatusBar style="dark" />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 12, flexDirection: row, alignItems: 'center', gap: 12, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line }}>
        <Pressable onPress={() => nav.goBack()} style={c.back} accessibilityRole="button" accessibilityLabel={s('back')}>
          <Ionicons name={rtl ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </Pressable>
        <T accessibilityRole="header" style={{ fontFamily: font.black, fontSize: 20, flex: 1 }}>{t('cart')}</T>
        {!!cart && cart.totalQuantity > 0 && <T style={{ color: colors.muted, fontSize: 13 }}>{s('items', { n: cart.totalQuantity })}</T>}
      </View>

      {ret === 'thanks' ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingBottom: insets.bottom + 24 }}>
          <CheckoutThanks showPoints={feature('rewards') && !!earn} onTrack={() => nav.navigate('OrderTrack')} onDone={() => { setRet('none'); nav.navigate('Tabs', { screen: 'Shop' }); }} />
        </ScrollView>
      ) : groups.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingBottom: insets.bottom + 24 }}>
          <Empty icon="bag-outline" text={t('cartEmpty')} />
          <View style={{ alignItems: 'center', marginBottom: 12 }}>
            <Button title={t('startShopping')} onPress={() => nav.navigate('Tabs', { screen: 'Shop' })} />
          </View>
          {savedShown.length > 0 && rail(s('savedTitle'), savedShown, s('moveToCart'), 'bag-add-outline', true)}
        </ScrollView>
      ) : (<>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 14, paddingBottom: pad }}>
          {ret === 'help' && (
            <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
              <CheckoutHelpCard busy={going} onDismiss={() => setRet('none')} onRetry={() => { setRet('none'); void checkout(); }} />
            </View>
          )}
          {hasNotice && (
            <Animated.View layout={LinearTransition} entering={FadeIn} style={[c.notice, { marginHorizontal: 16, marginBottom: 12 }]} accessibilityLiveRegion="polite">
              {!!err && <Notice icon="alert-circle" color={colors.red} text={typeof err === 'string' ? err : t('loadError')} />}
              {warnings.map((w) => <Notice key={w.code + w.message} icon="warning-outline" color={colors.red} text={w.message} />)}
              {!offline && cartPending > 0 && <Notice icon="sync-outline" color={colors.muted} text={t('cartPending')} />}
              {offline && (<>
                <Notice icon="cloud-offline-outline" color={colors.red} text={t('cartOfflineCheckout')} />
                <Notice icon="time-outline" color={colors.muted} text={pricesAsOf(offersMeta().fetchedAt, lang)} />
                <Notice icon="information-circle-outline" color={colors.muted} text={checkoutNote(lang)} />
                {cartPending > 0 && <Notice icon="sync-outline" color={colors.muted} text={t('cartPending')} />}
              </>)}
            </Animated.View>
          )}
          <View style={{ paddingHorizontal: 16 }}><FreeDeliveryBar subtotal={subtotal} /></View>

          <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 12 }}>
            {groups.map((g) => (
              <Animated.View key={g.key} layout={LinearTransition.duration(220)} entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)}>
                <SwipeRow onRemove={() => removeGroup(g, 'remove')} disabled={cartBusy} label={s('remove')}>
                  <GroupCard g={g} busy={cartBusy} onQty={(q) => changeQty(g, q)} onRemove={() => removeGroup(g, 'remove')} onSave={() => removeGroup(g, 'save')}
                    onOpen={() => nav.navigate('Product', { handle: g.main.merchandise.product.handle })}
                    rxPending={!!g.lens && isYes(attr(g.main, 'Prescription')) && !rxSent.has(g.key)} onRxDone={() => markRxSent(g.key)} />
                </SwipeRow>
                {UPSELL && g.lens && (() => {
                  const lh = g.lens.merchandise.product.handle;
                  const to = lensByHandle(lh) ? lensAddons?.[({ 'lens-addon-uv': 'lens-addon-blue-cut', 'lens-addon-blue-cut': 'lens-addon-night-driving' } as Record<string, string>)[lh] ?? ''] : null;
                  const toLens = to ? lensByHandle(to.product.handle) : undefined;
                  if (!to || !toLens) return null;
                  return (
                    <CartLensUpgrade lensHandle={lh} fromPrice={Number(g.lens.merchandise.price.amount)} toPrice={to.price} busy={cartBusy || upgrading === g.key}
                      onUpgrade={async () => {
                        if (!g.lens) return;
                        setUpgrading(g.key);
                        await act(() => swapLens(g.main.id, g.lens!.id, to.variantId, lensName(toLens, lang), upsellTag('cart-lens', 'ladder').value));
                        setUpgrading(null);
                      }} />
                  );
                })()}
              </Animated.View>
            ))}
            <Animated.View layout={LinearTransition} style={{ flexDirection: row, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Ionicons name="swap-horizontal" size={14} color={colors.muted} />
              <T style={{ color: colors.muted, fontSize: 12 }}>{s('swipeHint')}</T>
            </Animated.View>
          </View>

          {railProducts.length > 0 && rail(gap > 0 ? cs('gapTitle', { n: gap }) : s('upsellTitle'), railProducts, s('add'), 'add', false, 'cart-gap-rail')}
          {savedShown.length > 0 && rail(s('savedTitle'), savedShown, s('moveToCart'), 'bag-add-outline', true)}

          <Animated.View layout={LinearTransition} style={{ paddingHorizontal: 16, gap: 12, marginTop: 14 }}>
            {PICKUP && <PickupChoice value={ful} onChange={changeFul} stock={cartStock} freeOver={CONTACT.freeDeliveryOver} error={pickErr} />}
            <View style={c.box}>
              <Pressable testID="cart-promo-toggle" onPress={() => setPromoOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: promoShown }} accessibilityLabel={cs('promoToggle')}
                style={{ flexDirection: row, alignItems: 'center', gap: 8, minHeight: hit.min }}>
                <Ionicons name="pricetag-outline" size={18} color={colors.text} />
                <T style={{ fontFamily: font.bold, flex: 1 }}>{promoShown ? s('promoTitle') : cs('promoToggle')}</T>
                <Ionicons name={promoShown ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </Pressable>
              {promoShown && (<>
                {codeChips.map((x) => (
                  <View key={x.code} style={[c.applied, { flexDirection: row }, x.state !== 'on' && { backgroundColor: colors.surfaceAlt }]}>
                    <Ionicons name={x.state === 'on' ? 'checkmark-circle' : x.state === 'wait' ? 'time-outline' : 'alert-circle-outline'} size={18} color={x.state === 'on' ? colors.success : colors.muted} />
                    <View style={{ flex: 1 }}>
                      <T style={{ fontSize: 13, fontFamily: font.bold }}>{x.code}</T>
                      <T style={{ fontSize: 12, color: colors.muted }}>{x.state === 'on' ? s('promoValid', { c: x.code }) : x.state === 'wait' ? s('promoWaiting') : s('promoNotNow')}</T>
                    </View>
                    <Pressable onPress={() => { void clearPromo(x.code); }} hitSlop={10} disabled={cartBusy} accessibilityRole="button" accessibilityLabel={`${s('promoRemove')} ${x.code}`} style={c.x}>
                      <Ionicons name="close-circle" size={22} color={colors.muted} />
                    </Pressable>
                  </View>
                ))}
                <View style={{ flexDirection: row, gap: 8 }}>
                  <TextInput testID="cart-promo-input" value={promoInput} onChangeText={(v) => { setPromoInput(v); if (promoMsg) setPromoMsg(null); }} onSubmitEditing={applyPromo} onFocus={focusScroll} placeholder={s('promoPh')} placeholderTextColor={colors.muted}
                    autoCapitalize="characters" autoCorrect={false} returnKeyType="done" maxLength={40} accessibilityLabel={s('promoTitle')}
                    style={[c.input, { flex: 1, textAlign: align, height: hit.min }]} />
                  <Pressable testID="cart-promo-apply" onPress={applyPromo} disabled={!promoInput.trim() || checking} accessibilityRole="button" accessibilityLabel={s('apply')} accessibilityState={{ disabled: !promoInput.trim() || checking, busy: checking }}
                    style={[c.apply, { opacity: promoInput.trim() && !checking ? 1 : 0.45 }]}>
                    <Text style={{ fontFamily: font.bold, color: colors.onBrand }}>{checking ? s('promoChecking') : s('apply')}</Text>
                  </Pressable>
                </View>
                {!!promoMsg && <T accessibilityLiveRegion="polite" style={{ color: promoMsg.ok ? colors.muted : colors.red, fontSize: 13 }}>{promoMsg.text}</T>}
                {feature('qitaf') ? <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
                  <Ionicons name="information-circle-outline" size={14} color={colors.muted} />
                  <T style={{ flex: 1, color: colors.muted, fontSize: 12 }}>{s('promoQitaf')}</T>
                </View> : null}
              </>)}
            </View>

            <View style={c.box}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
                <Ionicons name="create-outline" size={18} color={colors.text} />
                <T style={{ fontFamily: font.bold, flex: 1 }}>{s('noteTitle')}</T>
                {!!note.trim() && <T style={{ color: colors.muted, fontSize: 12 }}>{s('noteSaved')}</T>}
              </View>
              <TextInput value={note} onChangeText={(v) => { setNote(v); remember(noteKey(), v); }} onFocus={focusScroll} placeholder={s('notePh')} placeholderTextColor={colors.muted}
                multiline maxLength={300} textAlignVertical="top" accessibilityLabel={s('noteTitle')}
                style={[c.input, { minHeight: 76, paddingTop: 10, textAlign: align, writingDirection: rtl ? 'rtl' : 'ltr' }]} />
            </View>

            <View style={[c.box, { gap: 8 }]}>
              <View style={{ flexDirection: row, justifyContent: 'space-between', alignItems: 'center' }}>
                <T style={{ fontFamily: font.medium }}>{t('subtotal')}</T>
                <T style={{ fontFamily: font.bold, fontSize: 15 }}>{money({ amount: String(totals.gross) })} {t('sar')}</T>
              </View>
              {discount > 0 && (<>
                <View style={{ flexDirection: row, justifyContent: 'space-between', alignItems: 'center' }}>
                  <T style={{ color: colors.success, fontFamily: font.medium, fontSize: 13 }}>{s('discount')}</T>
                  <T style={{ color: colors.success, fontFamily: font.bold, fontSize: 14 }}>{'‎-'}{money({ amount: String(discount) })} {t('sar')}</T>
                </View>
                <View style={{ flexDirection: row, justifyContent: 'space-between', alignItems: 'center' }}>
                  <T style={{ color: colors.success, fontFamily: font.medium, fontSize: 13 }}>{s('afterDiscount')}</T>
                  <T style={{ color: colors.success, fontFamily: font.black, fontSize: 16 }}>{money({ amount: String(total) })} {t('sar')}</T>
                </View>
              </>)}
              <View style={{ flexDirection: row, alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Ionicons name={freeShip ? 'checkmark-circle' : 'cube-outline'} size={16} color={freeShip ? colors.success : colors.muted} />
                <T style={{ flex: 1, fontSize: 12, color: freeShip ? colors.success : colors.muted }}>{freeShip ? s('shipFree') : s('shipCalc')}</T>
                {discountCodes.filter((x) => x.applicable).slice(0, 2).map((x) => (
                  <View key={x.code} style={[c.code, { flexDirection: row }]}>
                    <Ionicons name="pricetag" size={12} color={colors.success} />
                    <Text style={{ fontFamily: font.bold, fontSize: 12, color: colors.success }}>{x.code}</Text>
                  </View>
                ))}
              </View>
              {eta === null && ful.method !== 'pickup' && (
                <View testID="cart-eta" style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
                  <Ionicons name="rocket-outline" size={16} color={colors.text} />
                  <T style={{ flex: 1, fontSize: 13, fontFamily: font.medium }}>{cs('eta')}</T>
                </View>
              )}
              {earnPts > 0 && (
                <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
                  <Ionicons name="gift-outline" size={16} color={colors.text} />
                  <T style={{ flex: 1, fontSize: 13 }}>{cs('points', { n: earnPts })}</T>
                </View>
              )}
            </View>

            <PayLater amount={total} />
            <TrustRow variant="cart" />
            <PaymentMarks />
          </Animated.View>
        </ScrollView>

        {kb === 0 && (
          // Total and checkout in one row; the reason checkout is paused (if any) sits on a caption line above it.
          <View onLayout={(e) => setBarH(e.nativeEvent.layout.height)} style={[c.bar, { paddingBottom: insets.bottom + 12 }, shadow]}>
            {!!blockedWhy && <T testID="cart-checkout-why" accessibilityLiveRegion="polite" style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>{blockedWhy}</T>}
            <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
              <View style={{ minWidth: 96, flexShrink: 1 }} accessible accessibilityLabel={`${discount > 0 ? s('afterDiscount') : cs('total')} ${money({ amount: String(total) })} ${t('sar')}`}>
                <T testID="cart-total-label" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ color: discount > 0 ? colors.success : colors.muted, fontSize: 12 }}>{discount > 0 ? s('afterDiscount') : cs('total')}</T>
                <View testID="cart-total" style={{ flexDirection: row, alignItems: 'baseline', gap: 4 }}>
                  <AnimatedNumber value={total} style={{ fontFamily: font.black, fontSize: 22, lineHeight: 32, color: colors.text }} />
                  <Text style={{ fontFamily: font.bold, fontSize: 13, color: colors.text }}>{t('sar')}</Text>
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Button testID="cart-checkout" title={t('checkout')} icon="lock-closed-outline" loading={cartBusy || going} disabled={blocked} onPress={checkout} />
              </View>
            </View>
          </View>
        )}
      </>)}

      <Snackbar snack={snack} onHide={() => setSnack(null)} bottom={groups.length === 0 ? insets.bottom + 16 : kb > 0 ? kb + 12 : barH + 12} />
    </View>
  );
}

/** One line in the notices banner at the top of the cart. */
function Notice({ icon, color, text }: { icon: keyof typeof Ionicons.glyphMap; color: string; text: string }) {
  const { row } = useI18n();
  return (
    <View style={{ flexDirection: row, alignItems: 'flex-start', gap: 8 }}>
      <Ionicons name={icon} size={16} color={color} style={{ marginTop: 2 }} />
      <T style={{ flex: 1, color, fontSize: 13 }}>{text}</T>
    </View>
  );
}

/** One cart row: a product, and the lens add-on paired with it shown as part of the same card. */
const GroupCard = memo(function GroupCard({ g, busy, onQty, onRemove, onSave, onOpen, rxPending, onRxDone }: {
  g: Group; busy: boolean; onQty: (q: number) => void; onRemove: () => void; onSave: () => void; onOpen: () => void; rxPending: boolean; onRxDone: () => void;
}) {
  const { t, row, rtl } = useI18n();
  const s = useS();
  const l = g.main;
  const orphanLens = isLensLine(l);
  // The Lens attribute is saved in the language used at add time: show the known packages in the current language.
  const lensRaw = attr(l, 'Lens');
  const known = lensRaw ? LENSES.find((x) => x.ar === lensRaw || x.en === lensRaw) : undefined;
  const lensName = (known ? (rtl ? known.ar : known.en) : lensRaw) ?? g.lens?.merchandise.product.title;
  const rx = attr(l, 'Prescription');
  const price = (m: { amount: string }) => `${money(m)} ${t('sar')}`;
  const extra = (l.attributes ?? []).filter((a) => !a.key.startsWith('_') && a.value && !['Lens', 'Prescription', 'For frame'].includes(a.key));
  return (
    <View testID="cart-line" style={c.card}>
      {!!g.lens && (
        <View style={[c.pairTag, { flexDirection: row, alignSelf: rtl ? 'flex-end' : 'flex-start' }]}>
          <Ionicons name="glasses" size={14} color={colors.text} />
          <Text style={{ fontFamily: font.bold, fontSize: 12, color: colors.text }}>{s('pair')}</Text>
        </View>
      )}
      <View style={{ flexDirection: row, gap: 12 }}>
        <Pressable onPress={onOpen} disabled={orphanLens} accessibilityRole="button" accessibilityLabel={l.merchandise.product.title}>
          <Image source={sized(l.merchandise.image?.url, 220)} cachePolicy="memory-disk" style={c.img} contentFit="contain" transition={120} />
        </Pressable>
        <View style={{ flex: 1, gap: 3 }}>
          <T numberOfLines={2} style={{ fontFamily: font.medium, fontSize: 14 }}>{l.merchandise.product.title}</T>
          {l.merchandise.title !== 'Default Title' && <T style={{ color: colors.muted, fontSize: 12 }}>{l.merchandise.title}</T>}
          {orphanLens && <T style={{ color: colors.muted, fontSize: 12 }}>{s('forFrame')}: {attr(l, 'For frame')}</T>}
          {extra.map((a) => <T key={a.key} style={{ color: colors.muted, fontSize: 12 }}>{a.key}: {a.value}</T>)}
          <T style={{ fontFamily: font.bold, fontSize: 14, color: colors.price }}>{price(l.merchandise.price)}</T>
        </View>
      </View>

      {!!g.lens && (
        <View style={[c.lens, { flexDirection: row }]}>
          <View style={c.lensIcon}><Ionicons name="add" size={16} color={colors.red} /></View>
          <View style={{ flex: 1 }}>
            <T numberOfLines={2} style={{ fontFamily: font.bold, fontSize: 13 }}>{s('lens')}: {lensName}</T>
            {!!rx && <T style={{ color: colors.muted, fontSize: 12 }}>{s('rx')}: {isYes(rx) ? s('rxYes') : s('rxNo')}</T>}
          </View>
          <T style={{ fontFamily: font.bold, fontSize: 14 }}>{price(g.lens.merchandise.price)}</T>
        </View>
      )}
      {!g.lens && !orphanLens && !!lensName && (
        <View style={[c.lens, { flexDirection: row }]}>
          <View style={c.lensIcon}><Ionicons name="checkmark" size={16} color={colors.success} /></View>
          <View style={{ flex: 1 }}>
            <T numberOfLines={2} style={{ fontFamily: font.bold, fontSize: 13 }}>{s('lens')}: {lensName}</T>
            {!!rx && <T style={{ color: colors.muted, fontSize: 12 }}>{s('rx')}: {rx === 'Yes' ? s('rxYes') : s('rxNo')}</T>}
          </View>
          <T style={{ fontFamily: font.bold, fontSize: 13, color: colors.success }}>{s('included')}</T>
        </View>
      )}
      {rxPending && <RxReminderCard onDone={onRxDone} />}

      <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between' }}>
        {orphanLens ? <Text style={{ fontFamily: font.bold, color: colors.muted }}>×{l.quantity}</Text> : (
          <View style={[c.stepper, { flexDirection: row }]}>
            <Pressable testID={l.quantity === 1 ? 'cart-remove' : 'cart-qty-minus'} style={c.qty} disabled={busy} onPress={() => onQty(l.quantity - 1)} accessibilityRole="button" accessibilityLabel={l.quantity === 1 ? s('remove') : t('a11yDecrease')}>
              <Ionicons name={l.quantity === 1 ? 'trash-outline' : 'remove'} size={16} color={colors.text} />
            </Pressable>
            <Text style={{ fontFamily: font.bold, minWidth: 22, textAlign: 'center', color: colors.text }} accessibilityLabel={`${l.quantity}`}>{l.quantity}</Text>
            <Pressable testID="cart-qty-plus" style={c.qty} disabled={busy} onPress={() => onQty(l.quantity + 1)} accessibilityRole="button" accessibilityLabel={t('a11yIncrease')}>
              <Ionicons name="add" size={16} color={colors.text} />
            </Pressable>
          </View>
        )}
        <View style={{ alignItems: rtl ? 'flex-start' : 'flex-end' }}>
          {!!g.lens && <T style={{ color: colors.muted, fontSize: 12 }}>{s('pairTotal')}</T>}
          <Text style={{ fontFamily: font.black, fontSize: 17, color: colors.price }}>{price({ amount: String(g.total) })}</Text>
        </View>
      </View>

      <View style={[c.actions, { flexDirection: row }]}>
        {!orphanLens && (
          <Pressable accessibilityLabel={s('saveLater')} onPress={onSave} disabled={busy} accessibilityRole="button" style={{ flexDirection: row, alignItems: 'center', gap: 5, minHeight: 44 }}>
            <Ionicons name="heart-outline" size={16} color={colors.text} />
            <Text style={{ fontFamily: font.medium, fontSize: 13, color: colors.text }}>{s('saveLater')}</Text>
          </Pressable>
        )}
        <View style={{ flex: 1 }} />
        <Pressable testID="cart-remove" accessibilityLabel={s('remove')} onPress={onRemove} disabled={busy} accessibilityRole="button" style={{ flexDirection: row, alignItems: 'center', gap: 5, minHeight: 44 }}>
          <Ionicons name="trash-outline" size={16} color={colors.muted} />
          <Text style={{ fontFamily: font.medium, fontSize: 13, color: colors.muted }}>{s('remove')}</Text>
        </Pressable>
      </View>
    </View>
  );
});

const c = StyleSheet.create({
  back: { width: hit.min, height: hit.min, borderRadius: hit.min / 2, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  h: { fontFamily: font.black, fontSize: 18, paddingHorizontal: 16 },
  card: { ...border, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, gap: 10 },
  pairTag: { alignItems: 'center', gap: 5, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  img: { width: 84, height: 84, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
  lens: { alignItems: 'center', gap: 10, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: 10 },
  lensIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  stepper: { alignItems: 'center', gap: 4, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, padding: 2 },
  qty: { width: hit.min, height: hit.min, borderRadius: hit.min / 2, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  actions: { alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 2 },
  box: { ...border, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, gap: 10 },
  input: { backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, paddingHorizontal: 12, fontFamily: font.regular, fontSize: 14, color: colors.text, borderWidth: 1, borderColor: colors.line },
  apply: { height: hit.min, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  applied: { alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: 10 },
  x: { minWidth: hit.min, minHeight: hit.min, alignItems: 'center', justifyContent: 'center' },
  code: { alignItems: 'center', gap: 4, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.card, paddingTop: 12, paddingHorizontal: 16, gap: 8, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  notice: { backgroundColor: colors.redSoft, borderRadius: radius.md, padding: 12, gap: 8 },
});
