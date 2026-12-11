const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const appConfigFactory = require('../../app.config.js');

const appConfig = JSON.parse(readFileSync('app.json', 'utf8')).expo;
const packageConfig = JSON.parse(readFileSync('package.json', 'utf8'));

test('Expo supports native apps and the responsive web admin', () => {
  assert.deepEqual(appConfig.platforms, ['android', 'ios', 'web']);
  assert.ok(appConfig.android.package);
  assert.ok(appConfig.ios.bundleIdentifier);
});

test('Expo Go start commands are available', () => {
  assert.equal(packageConfig.scripts.start, 'expo start --go --tunnel');
  assert.equal(packageConfig.scripts['start:expo-go'], 'expo start --go --tunnel');
  assert.equal(packageConfig.scripts['start:expo-go:lan'], 'expo start --go --lan');
  assert.equal(packageConfig.scripts['start:expo-go:android'], 'expo start --go --android --tunnel');
  assert.equal(packageConfig.scripts['start:expo-go:ios'], 'expo start --go --tunnel');
});

test('dynamic Expo config exposes the configured API origin', () => {
  const previousPublicUrl = process.env.EXPO_PUBLIC_API_URL;
  const previousLegacyUrl = process.env.API_URL_API;

  try {
    process.env.EXPO_PUBLIC_API_URL = '';
    process.env.API_URL_API = 'https://api.example.test';
    const legacyConfig = appConfigFactory({ config: appConfig });
    assert.equal(legacyConfig.extra.apiUrl, 'https://api.example.test');

    process.env.EXPO_PUBLIC_API_URL = 'https://public.example.test';
    const publicConfig = appConfigFactory({ config: appConfig });
    assert.equal(publicConfig.extra.apiUrl, 'https://public.example.test');
  } finally {
    if (previousPublicUrl === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = previousPublicUrl;
    if (previousLegacyUrl === undefined) delete process.env.API_URL_API;
    else process.env.API_URL_API = previousLegacyUrl;
  }
});

test('dynamic Expo config registers the Expo status bar plugin', () => {
  const resolvedConfig = appConfigFactory({ config: appConfig });
  assert.ok(resolvedConfig.plugins.includes('expo-status-bar'));
});

test('location uses Expo Go compatible native modules', () => {
  assert.ok(packageConfig.dependencies['expo-location']);
  assert.equal(packageConfig.dependencies['@react-native-community/geolocation'], undefined);
  assert.equal(
    appConfig.ios.infoPlist.NSLocationWhenInUseUsageDescription,
    'SFlash uses your location to show nearby addresses and help shippers navigate deliveries.'
  );
});

test('AsyncStorage matches the Expo Go native module version', () => {
  assert.equal(packageConfig.dependencies['@react-native-async-storage/async-storage'], '2.2.0');
});
