// Drop-in replacement for @expo/vector-icons/Ionicons (v2.6.0 design): the same `name / size / color` API, but
// every name that has an equivalent in the Barakat icon set is drawn with the design's stroke icon. Names with no
// equivalent (brand logos, rare glyphs) still come from Ionicons, so no screen loses an icon.
import React from 'react';
import { StyleProp, TextStyle, View } from 'react-native';
import Base from '@expo/vector-icons/Ionicons';
import { Icon, IconName } from './Icon';

type Glyph = keyof typeof Base.glyphMap;
/** [design icon, filled?] */
const MAP: Partial<Record<Glyph, [IconName, boolean?]>> = {
  search: ['search'], 'search-outline': ['search'],
  'bag-outline': ['bag'], 'bag-handle-outline': ['bag'], 'bag-add-outline': ['bag'], 'bag-check-outline': ['bag'], 'cart-outline': ['bag'],
  'heart-outline': ['heart'], heart: ['heart', true],
  'person-outline': ['user'], person: ['user'], 'person-circle-outline': ['user'],
  'home-outline': ['home'], home: ['home'],
  'grid-outline': ['grid'],
  'eye-outline': ['eye'], eye: ['eye'],
  'glasses-outline': ['glasses'], glasses: ['glasses'],
  'scan-outline': ['face'],
  'chevron-forward': ['chev'], 'chevron-back': ['chev'], 'chevron-down': ['down'],
  'arrow-back': ['back'], 'arrow-forward': ['back'],
  close: ['x'],
  'options-outline': ['filter'], 'swap-vertical': ['sort'], 'git-compare-outline': ['compare'],
  checkmark: ['check'], add: ['plus'], remove: ['minus'],
  'storefront-outline': ['store'],
  'location-outline': ['pin'], location: ['pin'],
  'call-outline': ['phone'], call: ['phone'],
  'chatbubble-ellipses-outline': ['bot'], 'chatbubbles-outline': ['chat'],
  'calendar-outline': ['cal'], calendar: ['cal'],
  'time-outline': ['clock'],
  'shield-checkmark-outline': ['shield'], 'shield-checkmark': ['shield'],
  'resize-outline': ['ruler'],
  'star-outline': ['star'], star: ['star', true],
  'notifications-outline': ['bell'], notifications: ['bell'],
  'gift-outline': ['gift'], gift: ['gift'],
  'card-outline': ['card'],
  'cloud-upload-outline': ['upload'],
  'create-outline': ['edit'],
  'globe-outline': ['globe'], 'language-outline': ['globe'],
  'trash-outline': ['trash'], trash: ['trash'],
  'information-circle-outline': ['info'], 'information-circle': ['info'],
  refresh: ['refresh'], 'refresh-outline': ['refresh'],
  'cloud-offline-outline': ['wifi'],
  'warning-outline': ['alert'],
  'lock-closed-outline': ['lock'], 'lock-closed': ['lock'],
  'cube-outline': ['box'],
  'ear-outline': ['ear'],
  'share-outline': ['share'], 'share-social-outline': ['share'],
  'camera-outline': ['cam'], camera: ['cam'],
  'document-text-outline': ['doc'], 'document-outline': ['doc'], 'receipt-outline': ['doc'],
  'sunny-outline': ['sun'],
  'wallet-outline': ['wallet'],
  'log-out-outline': ['out'], 'exit-outline': ['out'],
  'happy-outline': ['kid'],
  'sparkles-outline': ['spark'], sparkles: ['spark'],
  send: ['send'],
  'image-outline': ['img'], 'images-outline': ['img'],
};

type Props = { name: Glyph; size?: number; color?: string; style?: StyleProp<TextStyle>; testID?: string };

function Ion({ name, size = 24, color = '#111111', style, testID }: Props) {
  const m = MAP[name];
  if (!m) return <Base name={name} size={size} color={color} style={style} testID={testID} />;
  // Direction icons: the design draws them pointing "forward" in LTR; mirror for back, and for RTL-forward.
  const mirror = name === 'chevron-back' || name === 'arrow-forward';
  const node = <Icon name={m[0]} size={size} color={color} filled={!!m[1]} />;
  if (!mirror && !style) return node;
  return <View testID={testID} style={[style as object, mirror ? { transform: [{ scaleX: -1 }] } : null]}>{node}</View>;
}
Ion.glyphMap = Base.glyphMap;
export default Ion;
export { Ion as Ionicons };
