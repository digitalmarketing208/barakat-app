// «وش عدسته؟» / Lens Rush – standalone playable web preview.
//
//   bash scripts/lens-preview/export.sh            -> static site in /tmp/barakat-lens-preview/dist
//   npx serve /tmp/barakat-lens-preview/dist       (any static server works)
//
// It mounts the real LensGameView (src/lensgame) with the mock services of ./mockApi.ts, so nothing reaches a server.
// The ranking, prize and codes are SAMPLE DATA; a strip at the top of the page says so and switches Arabic / English.
// URL switches (all optional):
//   ?lang=ar|en        language (default ar)        ?member=0     play as a guest (default: member)
//   ?prizes=0          server says prizes_on=false  ?prize=0      prizes on but no weekly prize
//   ?offline=1         every request fails          ?disabled=1   server says enabled=false
//   ?failsubmit=1      first score upload fails     ?empty=1      empty ranking
//   ?best=1240         stored best score            ?licence=0    no licence number line
//   ?unlocked=6        lens cards already unlocked  ?dailydone=1  today's challenge already played
//   ?view=play|album|board|rules   ?daily=1  ?seed=7   ?open=<lens id> (album card detail)
//   ?score=3150        open on a sample result of that score
//   ?promo=1           the Home/More promo card     ?lenses=1     every lens blank at 72 px and 124 px
//   ?gallery=0..       every scene + problem used by content.ts: before, wrong lens, right lens, cleared (6 rows a page)
//   ?scene=<customer id>&pose=before|wrong|right|clear   one scene at full size (?scene=<bg>:<fx> for any pairing)
//   ?bare=1            hide the sample-data strip (for screenshots)
// This file and mockApi.ts are not part of the app bundle: nothing in src/ imports them.
import React, { useEffect, useMemo, useState } from 'react';
import { I18nManager, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { registerRootComponent } from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts, Almarai_400Regular, Almarai_700Bold, Almarai_800ExtraBold } from '@expo-google-fonts/almarai';
import { I18nProvider } from '../../src/i18n';
import { colors } from '../../src/theme';
import { LensGameView, type LensDemo, type LensViewName } from '../../src/lensgame/LensGameScreen';
import { LensGameCard } from '../../src/lensgame/LensGameCard';
import { LensDisc, LensStage } from '../../src/lensgame/LensTray';
import { CUSTOMERS, LENSES } from '../../src/lensgame/content';
import type { Customer, SceneBg, SceneFx } from '../../src/lensgame/types';
import { createLensMock } from './mockApi';

const q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const on = (k: string, dflt: boolean) => (q.has(k) ? q.get(k) !== '0' : dflt);
let lang: 'ar' | 'en' = q.get('lang') === 'en' ? 'en' : 'ar'; // the strip at the top switches it
const Stack = createNativeStackNavigator();
// react-native-web has no I18nManager.isRTL; the app's useDir() compares against it, so give it the native default.
(I18nManager as { isRTL?: boolean }).isRTL = false;
const BOLD = 'Almarai_700Bold';

function Elsewhere({ route }: { route: { name: string } }) {
  const nav = useNavigation();
  return (
    <View style={{ flex: 1, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
      <Text style={{ color: colors.text, fontFamily: BOLD, fontSize: 16, lineHeight: 26, textAlign: 'center' }}>
        {lang === 'ar' ? `هنا يفتح التطبيق شاشة «${route.name}». المعاينة للعبة فقط` : `The app opens “${route.name}” here. This preview covers the game only`}
      </Text>
      <Text onPress={() => nav.goBack()} style={{ color: colors.red, fontFamily: BOLD, fontSize: 16, lineHeight: 44 }}>{lang === 'ar' ? 'رجوع للعبة' : 'Back to the game'}</Text>
    </View>
  );
}

function Game() {
  const services = useMemo(() => createLensMock({
    member: on('member', true), prizes: on('prizes', true), weeklyPrize: on('prize', true), offline: on('offline', false),
    disabled: on('disabled', false), failSubmit: on('failsubmit', false), emptyBoard: on('empty', false), best: Number(q.get('best')) || 0, licence: on('licence', true),
    unlocked: Number(q.get('unlocked')) || 0, dailyDone: on('dailydone', false),
  }), []);
  const demo = useMemo<LensDemo | undefined>(() => {
    const score = Number(q.get('score'));
    if (score > 0) {
      return { daily: on('daily', false), result: {
        score, combo: 4, right: ['signia-drive', 'signia-drive', 'lifelong', 'bluewall', 'thin', 'signia-drive', 'prisma'],
        misses: [{ customer: 'accordion', answer: 'office', picked: 'comfort' }, { customer: 'one-pair', answer: 'transitions', picked: null }],
      } };
    }
    const view = q.get('view');
    return view ? { view: view as LensViewName, daily: on('daily', false), seed: q.has('seed') ? Number(q.get('seed')) : undefined, card: q.get('open') ?? undefined } : undefined;
  }, []);
  return <LensGameView services={services} demo={demo} />;
}

/** One customer per scene + problem pairing, in content order. */
const PAIRS: Customer[] = CUSTOMERS.filter((c, i) => CUSTOMERS.findIndex((x) => x.bg === c.bg && x.fx === c.fx) === i);
const trayFor = (c: Customer) => {
  const right = LENSES.find((l) => l.id === c.answer) ?? LENSES[0];
  const wrong = LENSES.filter((l) => l.id !== right.id && !c.close.includes(l.id)).slice(0, 2);
  return { lenses: [wrong[0], right, wrong[1]].filter(Boolean), answer: 1 };
};
type Pose = 'before' | 'wrong' | 'right' | 'clear';
function Posed({ c, pose, width, height }: { c: Customer; pose: Pose; width: number; height: number }) {
  const t = trayFor(c);
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <LensStage width={width} sceneHeight={height} bg={c.bg} fx={c.fx} lenses={t.lenses} answer={t.answer} onPick={() => 'ignored'} disabled reduce={q.has('still')}
        pose={pose === 'before' ? undefined : { lens: pose === 'wrong' ? 0 : 1, cleared: pose === 'clear' }} />
    </View>
  );
}
function Gallery({ page }: { page: number }) {
  const rows = PAIRS.slice(page * 6, page * 6 + 6);
  return (
    <ScrollView style={{ backgroundColor: colors.card }} contentContainerStyle={{ padding: 8, gap: 8 }}>
      {rows.map((c) => (
        <View key={c.id} style={{ gap: 2 }}>
          <Text style={{ fontFamily: BOLD, fontSize: 12, lineHeight: 18, color: colors.text }}>{c.bg} + {c.fx}  ·  {c.answer}  ·  {c.says.en}</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(['before', 'wrong', 'right', 'clear'] as const).map((p) => <Posed key={p} c={c} pose={p} width={196} height={262} />)}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
function OneScene() {
  const win = useWindowDimensions();
  // ?scene=bg:fx shows a pairing that no customer uses yet
  const [pb, pf] = (q.get('scene') ?? '').split(':');
  const c = CUSTOMERS.find((x) => x.id === q.get('scene')) ?? (pf ? { ...CUSTOMERS[0], id: 'adhoc', bg: pb as SceneBg, fx: pf as SceneFx } : CUSTOMERS[0]);
  const w = Math.min(win.width, 480);
  return <View style={{ flex: 1, backgroundColor: colors.card }}><Posed c={c} pose={(q.get('pose') as Pose) || 'before'} width={w} height={Math.round(win.height * 0.66)} /></View>;
}

function Lenses() {
  return (
    <ScrollView style={{ backgroundColor: colors.card }} contentContainerStyle={{ padding: 16, gap: 10 }}>
      {LENSES.map((l) => (
        <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <LensDisc lens={l} size={72} />
          <LensDisc lens={l} size={124} />
          <LensDisc lens={l} size={40} locked />
          <Text style={{ flex: 1, color: colors.text, fontFamily: BOLD, fontSize: 13, lineHeight: 21 }}>{l.en}{'\n'}{l.ar}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

function Preview() {
  const [fonts] = useFonts({ Almarai_400Regular, Almarai_700Bold, Almarai_800ExtraBold });
  const [ready, setReady] = useState(false);
  const [round, setRound] = useState(0);
  useEffect(() => { AsyncStorage.setItem('lang', lang).catch(() => {}).finally(() => setReady(true)); }, [round]);
  const swap = () => { lang = lang === 'ar' ? 'en' : 'ar'; setReady(false); setRound((n) => n + 1); };
  if (!fonts || !ready) return <View style={{ flex: 1, backgroundColor: colors.card }} />;
  const wide = q.has('gallery');
  const body = wide ? <Gallery page={Number(q.get('gallery')) || 0} /> : q.has('scene') ? <OneScene /> : q.has('lenses') ? <Lenses /> : q.has('promo') ? (
    <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', gap: 20, paddingHorizontal: 20 }}><LensGameCard onPress={() => {}} /></View>
  ) : (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="LensGame" component={Game} />
        <Stack.Screen name="Tabs" component={Elsewhere} />
        <Stack.Screen name="Booking" component={Elsewhere} />
        <Stack.Screen name="LensGuide" component={Elsewhere} />
        <Stack.Screen name="Rewards" component={Elsewhere} />
      </Stack.Navigator>
    </NavigationContainer>
  );
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000' }}>
      <SafeAreaProvider>
        <I18nProvider key={round}>
          <View style={{ flex: 1, width: '100%', maxWidth: wide ? 840 : 480, alignSelf: 'center' }}>
            {!q.has('bare') && (
              <View style={{ backgroundColor: colors.beige, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 }}>
                <Text style={{ fontFamily: BOLD, fontSize: 11, lineHeight: 18, textAlign: 'center', color: colors.text }}>بيانات تجريبية للعرض فقط · Sample data, preview only</Text>
                <Text accessibilityRole="button" onPress={swap} style={{ fontFamily: BOLD, fontSize: 14, lineHeight: 36, minWidth: 64, textAlign: 'center', color: colors.text, textDecorationLine: 'underline' }}>{lang === 'ar' ? 'English' : 'العربية'}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>{body}</View>
          </View>
        </I18nProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

registerRootComponent(Preview);
