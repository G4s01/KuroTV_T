const { withAndroidManifest, withGradleProperties, AndroidConfig } = require('expo/config-plugins');

/**
 * Expo Config Plugin to lock Android TV orientation to landscape
 * and optimize native architectures for real Android TV hardware.
 */
function withTVOrientation(config) {
  // 1. Lock screen orientation to landscape on Android TV
  config = withAndroidManifest(config, (modConfig) => {
    const mainActivity = AndroidConfig.Manifest.getMainActivity(modConfig.modResults);

    if (mainActivity?.$) {
      mainActivity.$['android:screenOrientation'] = 'sensorLandscape';
    }

    return modConfig;
  });

  // 2. Optimize native architectures: target armeabi-v7a (32-bit) and arm64-v8a (64-bit).
  // Excludes x86 and x86_64 emulator architectures to reduce APK size by ~40-50%
  // while maintaining 100% compatibility across all physical Android TV devices (Fire TV, Chromecast, Shield).
  config = withGradleProperties(config, (modConfig) => {
    const existingIndex = modConfig.modResults.findIndex(
      (item) => item.type === 'property' && item.key === 'reactNativeArchitectures'
    );
    const archProperty = {
      type: 'property',
      key: 'reactNativeArchitectures',
      value: 'armeabi-v7a,arm64-v8a',
    };

    if (existingIndex >= 0) {
      modConfig.modResults[existingIndex] = archProperty;
    } else {
      modConfig.modResults.push(archProperty);
    }

    return modConfig;
  });

  return config;
}

module.exports = withTVOrientation;

