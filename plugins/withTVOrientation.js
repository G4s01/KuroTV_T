const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

/**
 * Expo Config Plugin to lock Android TV orientation to landscape
 * and ensure Android TV manifest properties are properly configured.
 */
function withTVOrientation(config) {
  return withAndroidManifest(config, (modConfig) => {
    const mainActivity = AndroidConfig.Manifest.getMainActivity(modConfig.modResults);

    if (mainActivity?.$) {
      // Android TV apps must lock screen orientation to landscape
      mainActivity.$['android:screenOrientation'] = 'sensorLandscape';
    }

    return modConfig;
  });
}

module.exports = withTVOrientation;
