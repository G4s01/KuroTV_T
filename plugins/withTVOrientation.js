const { withAndroidManifest, withGradleProperties, withAppBuildGradle, AndroidConfig } = require('expo/config-plugins');

/**
 * Expo Config Plugin to lock Android TV orientation to landscape,
 * optimize native architectures, and configure permanent release signing.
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

  // 3. Configure permanent release signing in app/build.gradle
  config = withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes("file('release.keystore')") && contents.includes('signingConfigs {')) {
      const releaseSigning = `        release {
            if (file('release.keystore').exists()) {
                storeFile file('release.keystore')
                storePassword 'kurotv_release_2026_secret'
                keyAlias 'kurotv'
                keyPassword 'kurotv_release_2026_secret'
            } else {
                signingConfig signingConfigs.debug
            }
        }\n`;
      contents = contents.replace('signingConfigs {', `signingConfigs {\n${releaseSigning}`);
      contents = contents.replace('signingConfig signingConfigs.debug', 'signingConfig signingConfigs.release');
      modConfig.modResults.contents = contents;
    }
    return modConfig;
  });

  return config;
}

module.exports = withTVOrientation;

