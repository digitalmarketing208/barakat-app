import { I18nManager } from 'react-native';
import { registerRootComponent } from 'expo';

import App from './App';

// The app owns layout direction itself (Arabic rows are reversed in JS via useI18n().row / useDir()).
// Native RTL mirroring is switched off so a device set to Arabic does not flip the layout a second time.
// app.json sets expo-localization supportsRTL/forcesRTL false for the same reason (native side, from first launch).
try {
  I18nManager.allowRTL(false);
  I18nManager.forceRTL(false);
} catch { /* not available on some platforms (web) */ }

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
