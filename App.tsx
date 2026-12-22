import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Almarai_300Light, Almarai_400Regular, Almarai_700Bold, Almarai_800ExtraBold } from '@expo-google-fonts/almarai';
import { I18nProvider } from './src/i18n';
import { AuthProvider } from './src/auth';
import { StoreProvider } from './src/store';
import Navigation from './src/Navigation';
import { ErrorBoundary } from './src/boot/ErrorBoundary';
import { Boot } from './src/boot/Boot';
import { OnboardingGate } from './src/onboarding/Onboarding';
import { NetFrame } from './src/net/OfflineBanner';
import { colors } from './src/theme';
import { initCountry } from './src/country';
import { startAttribution } from './src/lib/attribution/boot';

export default function App() {
  const [loaded, fontError] = useFonts({ Almarai_300Light, Almarai_400Regular, Almarai_700Bold, Almarai_800ExtraBold });
  // The country (= which Shopify store) must be known before the cart, sign-in and catalog providers start.
  const [countryReady, setCountryReady] = React.useState(false);
  React.useEffect(() => { initCountry().catch(() => {}).finally(() => setCountryReady(true)); }, []);
  // Own attribution SDK (Adjust replacement): stays off until its endpoint + SDK token are set (src/lib/attribution/boot.ts).
  React.useEffect(() => { void startAttribution(); }, []);
  // A font that fails to load must not leave the app on a spinner forever: continue with system fonts.
  if ((!loaded && !fontError) || !countryReady) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}><StatusBar style="dark" /><ActivityIndicator color={colors.red} /></View>;
  }
  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <I18nProvider>
            <AuthProvider>
            <StoreProvider>
              {/* App default: dark icons, since most screens are light (bg, white headers, scrolled content).
                  Dark photo or black headers switch to light icons while focused. */}
              <StatusBar style="dark" />
              <Boot />
              <NetFrame>
                {/* Inner boundary: a screen crash keeps the connectivity strip and providers alive. */}
                <ErrorBoundary>
                  <OnboardingGate><Navigation /></OnboardingGate>
                </ErrorBoundary>
              </NetFrame>
            </StoreProvider>
            </AuthProvider>
          </I18nProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
