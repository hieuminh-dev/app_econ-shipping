const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');

const appConfig = JSON.parse(readFileSync('app.json', 'utf8')).expo;
const packageConfig = JSON.parse(readFileSync('package.json', 'utf8'));

test('Expo Go is configured for Android and iOS', () => {
  assert.deepEqual(appConfig.platforms, ['android', 'ios']);
  assert.ok(appConfig.android.package);
  assert.ok(appConfig.ios.bundleIdentifier);
});

test('Expo Go start commands are available', () => {
  assert.equal(packageConfig.scripts['start:expo-go'], 'expo start');
  assert.equal(packageConfig.scripts['start:expo-go:android'], 'expo start --android');
  assert.equal(packageConfig.scripts['start:expo-go:ios'], 'expo start');
});

test('location uses Expo Go compatible native modules', () => {
  assert.ok(packageConfig.dependencies['expo-location']);
  assert.equal(packageConfig.dependencies['@react-native-community/geolocation'], undefined);
  assert.equal(
    appConfig.ios.infoPlist.NSLocationWhenInUseUsageDescription,
    'SFlash uses your location to show nearby addresses and help shippers navigate deliveries.'
  );
});
