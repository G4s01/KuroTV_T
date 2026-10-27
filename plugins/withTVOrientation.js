const { withAndroidManifest, withGradleProperties, withAppBuildGradle, withMainActivity, AndroidConfig } = require('expo/config-plugins');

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

  // 2. Optimize native architectures: target armeabi-v7a, arm64-v8a (real TV devices) and x86_64 (PC Emulators).
  config = withGradleProperties(config, (modConfig) => {
    const existingIndex = modConfig.modResults.findIndex(
      (item) => item.type === 'property' && item.key === 'reactNativeArchitectures'
    );
    const archProperty = {
      type: 'property',
      key: 'reactNativeArchitectures',
      value: 'armeabi-v7a,arm64-v8a,x86_64',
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

  // 4. Ensure hardware TV remote events are dispatched to React root view in MainActivity
  config = withMainActivity(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes('dispatchKeyEvent')) {
      const dispatchMethod = `  override fun dispatchKeyEvent(event: android.view.KeyEvent): Boolean {
    if (event.keyCode == android.view.KeyEvent.KEYCODE_BACK ||
        event.keyCode == android.view.KeyEvent.KEYCODE_VOLUME_UP ||
        event.keyCode == android.view.KeyEvent.KEYCODE_VOLUME_DOWN ||
        event.keyCode == android.view.KeyEvent.KEYCODE_VOLUME_MUTE) {
      return super.dispatchKeyEvent(event)
    }
    val target = reactDelegate?.reactRootView ?: findViewById<android.view.ViewGroup>(android.R.id.content)?.getChildAt(0)
    if (target != null) {
      target.dispatchKeyEvent(event)
      return true
    }
    return super.dispatchKeyEvent(event)
  }

  override fun onResume() {
    super.onResume()
    window.decorView.post {
      val target = reactDelegate?.reactRootView ?: findViewById<android.view.ViewGroup>(android.R.id.content)?.getChildAt(0)
      target?.let {
        it.isFocusable = true
        it.isFocusableInTouchMode = true
        it.requestFocus()
      }
    }
  }\n\n`;
      contents = contents.replace('class MainActivity : ReactActivity() {', `class MainActivity : ReactActivity() {\n${dispatchMethod}`);
      modConfig.modResults.contents = contents;
    }

    // Clean up deprecated DefaultReactActivityDelegate constructor with fabricEnabled flag
    if (modConfig.modResults.contents.includes('fabricEnabled')) {
      modConfig.modResults.contents = modConfig.modResults.contents
        .replace(/\s*import com\.facebook\.react\.defaults\.DefaultNewArchitectureEntryPoint\.fabricEnabled;?\n?/, '\n')
        .replace(/object\s*:\s*DefaultReactActivityDelegate\(\s*this,\s*mainComponentName,\s*fabricEnabled\s*\)/g, 'object : DefaultReactActivityDelegate(\n              this,\n              mainComponentName\n          )')
        .replace(/DefaultReactActivityDelegate\(\s*this,\s*mainComponentName,\s*fabricEnabled\s*\)/g, 'DefaultReactActivityDelegate(this, mainComponentName)');
    }
    return modConfig;
  });

  return config;
}

module.exports = withTVOrientation;

