// Barakat Merge – standalone playable web preview.
//
//   bash scripts/game-preview/export.sh            -> static site in /tmp/barakat-game-preview/dist
//   npx serve /tmp/barakat-game-preview/dist       (any static server works)
//
// It mounts the real GameScreen (src/game) with the mock services of ./mockApi.ts, so nothing reaches a server.
// The ranking, prize and codes are SAMPLE DATA; a strip at the top of the page says so.
// URL switches (all optional):
//   ?lang=ar|en        language (default ar)        ?member=0     play as a guest (default: member)
//   ?prizes=0          server says prizes_on=false  ?prize=0      prizes on but no weekly prize
//   ?offline=1         every request fails          ?disabled=1   server says enabled=false
//   ?failsubmit=1      first score upload fails     ?empty=1      empty ranking
//   ?best=1240         stored best score            ?licence=0    no licence number line
//   ?view=play|board|coupons|missions|rules         ?score=1620&level=6   open on the result of that score
//   ?card=1            the Home/More promo card     ?art=1        the ten frames at their in-game size
//   ?prices=0          prices unknown on this phone
//   ?bare=1            hide the sample-data strip (for screenshots)
// This file and mockApi.ts are not part of the app bundle: nothing in src/ imports them.
import React, { useEffect, useMemo, useState } from 'react';
import { I18nManager, ScrollView, Text, View } from 'react-native';
import { registerRootComponent } from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import { fontFiles } from '../../src/fonts';
import { font } from '../../src/theme';
import { I18nProvider } from '../../src/i18n';
import { GameView, type GameDemo, type GameViewName } from '../../src/game/GameScreen';
import { GameCard } from '../../src/game/GameCard';
import { FRAMES } from '../../src/game/frames';
import { Piece, lineupOfDay, pal } from '../../src/game/art';
import { createMock, setPending } from './mockApi';

const q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const on = (k: string, dflt: boolean) => (q.has(k) ? q.get(k) !== '0' : dflt);
let lang: 'ar' | 'en' = q.get('lang') === 'en' ? 'en' : 'ar'; // the strip at the top switches it
const Stack = createNativeStackNavigator();
// react-native-web has no I18nManager.isRTL; the app's useDir() compares against it, so give it the native default.
(I18nManager as { isRTL?: boolean }).isRTL = false;

function Elsewhere({ route }: { route: { name: string } }) {
  const nav = useNavigation();
  return (
    <View style={{ flex: 1, backgroundColor: pal.white, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
      <Text style={{ color: pal.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 26, textAlign: 'center' }}>
        {lang === 'ar' ? `هنا يفتح التطبيق شاشة «${route.name}». المعاينة للعبة فقط` : `The app opens “${route.name}” here. This preview covers the game only`}
      </Text>
      <Text onPress={() => nav.goBack()} style={{ color: pal.red, fontFamily: font.bold, fontSize: 16, lineHeight: 44 }}>{lang === 'ar' ? 'رجوع للعبة' : 'Back to the game'}</Text>
    </View>
  );
}

function Game() {
  const services = useMemo(() => createMock({
    member: on('member', true), prizes: on('prizes', true), weeklyPrize: on('prize', true), offline: on('offline', false),
    disabled: on('disabled', false), failSubmit: on('failsubmit', false), emptyBoard: on('empty', false), best: Number(q.get('best')) || 0, licence: on('licence', true), noPrices: !on('prices', true),
  }), []);
  const demo = useMemo<GameDemo | undefined>(() => {
    const score = Number(q.get('score'));
    if (score > 0) { setPending(score); return { result: { score, level: Math.min(9, Number(q.get('level')) || 6) } }; }
    const view = q.get('view');
    return view ? { view: view as GameViewName } : undefined;
  }, []);
  return <GameView services={services} demo={demo} />;
}

function Art() {
  return (
    <ScrollView style={{ backgroundColor: pal.white }} contentContainerStyle={{ padding: 16, gap: 18 }}>
      {FRAMES.map((f, i) => (
        <View key={i} style={{ gap: 4 }}>
          <Text style={{ color: pal.ink, fontFamily: font.bold, fontSize: 13, lineHeight: 20 }}>{i} · {lineupOfDay()[i].brand} · {lineupOfDay()[i].handle}</Text>
          <Piece level={i} width={f.w * (328 / 360)} shadow />
        </View>
      ))}
    </ScrollView>
  );
}

function Cards() {
  return (
    <View style={{ flex: 1, backgroundColor: '#FAF8F4', justifyContent: 'center', gap: 20, paddingHorizontal: 20 }}>
      <GameCard onPress={() => {}} />
      <GameCard onPress={() => {}} prizes />
    </View>
  );
}

function Preview() {
  const [fonts] = useFonts(fontFiles);
  const [ready, setReady] = useState(false);
  const [round, setRound] = useState(0);
  useEffect(() => { AsyncStorage.setItem('lang', lang).catch(() => {}).finally(() => setReady(true)); }, [round]);
  const swap = () => { lang = lang === 'ar' ? 'en' : 'ar'; setReady(false); setRound((n) => n + 1); };
  if (!fonts || !ready) return <View style={{ flex: 1, backgroundColor: pal.page }} />;
  const body = q.has('art') ? <Art /> : q.has('card') ? <Cards /> : (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Game" component={Game} />
        <Stack.Screen name="Tabs" component={Elsewhere} />
        <Stack.Screen name="SizeFinder" component={Elsewhere} />
        <Stack.Screen name="Rewards" component={Elsewhere} />
        <Stack.Screen name="Product" component={Elsewhere} />
      </Stack.Navigator>
    </NavigationContainer>
  );
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#DADAD8' }}>
      <SafeAreaProvider>
        <I18nProvider>
          <View style={{ flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
            {!q.has('bare') && (
              <View style={{ backgroundColor: pal.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 11, lineHeight: 18, textAlign: 'center', color: pal.white }}>بيانات تجريبية للعرض فقط · Sample data, preview only</Text>
                <Text accessibilityRole="button" onPress={swap} style={{ fontFamily: font.bold, fontSize: 14, lineHeight: 36, minWidth: 64, textAlign: 'center', color: pal.white, textDecorationLine: 'underline' }}>{lang === 'ar' ? 'English' : 'العربية'}</Text>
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
