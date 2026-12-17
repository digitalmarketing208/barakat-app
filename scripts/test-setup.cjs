// Test preload: stubs native-only modules so pure app logic can run in plain Node (tsx).
const Module = require('module');
const orig = Module._load;
const stub = new Proxy(function () {}, { get: (_t, k) => (k === 'Platform' ? { OS: global.__OS__ || 'android' } : k === '__esModule' ? false : stub), apply: () => stub });
const mocks = ['react-native', '@react-native-async-storage/async-storage', 'expo-file-system', 'expo-file-system/legacy', 'expo-haptics', 'expo-secure-store', 'expo-network', 'expo-localization'];
Module._load = function (req, ...rest) {
  if (mocks.includes(req)) return stub;
  return orig.call(this, req, ...rest);
};
