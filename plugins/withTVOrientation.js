const { withAndroidManifest, withDangerousMod, withGradleProperties, withAppBuildGradle, withMainActivity, withMainApplication, AndroidConfig } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Expo Config Plugin to lock Android TV orientation to landscape,
 * optimize native architectures, and configure permanent release signing.
 */
function withTVOrientation(config) {
  // 1. Lock screen orientation to landscape on Android TV & harden manifest
  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    const mainActivity = AndroidConfig.Manifest.getMainActivity(modConfig.modResults);

    if (mainActivity?.$) {
      mainActivity.$['android:screenOrientation'] = 'sensorLandscape';
    }

    const mainApplication = AndroidConfig.Manifest.getMainApplication(modConfig.modResults);
    if (mainApplication?.$) {
      mainApplication.$['android:allowBackup'] = 'false';
      mainApplication.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    }

    // Ensure microphone hardware is optional for Android TV / Leanback devices
    if (!Array.isArray(manifest['uses-feature'])) {
      manifest['uses-feature'] = [];
    }
    const micFeature = manifest['uses-feature'].find(
      (f) => f?.$?.['android:name'] === 'android.hardware.microphone'
    );
    if (micFeature?.$) {
      micFeature.$['android:required'] = 'false';
    } else {
      manifest['uses-feature'].push({
        $: {
          'android:name': 'android.hardware.microphone',
          'android:required': 'false',
        },
      });
    }

    // Ensure Android 11+ <queries> visibility for voice recognition intent and service
    if (!Array.isArray(manifest.queries) || manifest.queries.length === 0) {
      manifest.queries = [{ intent: [] }];
    }
    const queriesBlock = manifest.queries[0];
    if (!Array.isArray(queriesBlock.intent)) {
      queriesBlock.intent = [];
    }
    for (const actionName of [
      'android.speech.action.RECOGNIZE_SPEECH',
      'android.speech.RecognitionService',
    ]) {
      const exists = queriesBlock.intent.some(
        (item) =>
          Array.isArray(item?.action) &&
          item.action.some((a) => a?.$?.['android:name'] === actionName)
      );
      if (!exists) {
        queriesBlock.intent.push({
          action: [{ $: { 'android:name': actionName } }],
        });
      }
    }

    // Register Android TV / Google Assistant SEARCH intent filters & searchable metadata
    if (mainActivity) {
      if (!Array.isArray(mainActivity['intent-filter'])) {
        mainActivity['intent-filter'] = [];
      }
      for (const searchAction of [
        'android.intent.action.SEARCH',
        'com.google.android.gms.actions.SEARCH_ACTION',
      ]) {
        const hasFilter = mainActivity['intent-filter'].some(
          (f) =>
            Array.isArray(f?.action) &&
            f.action.some((a) => a?.$?.['android:name'] === searchAction)
        );
        if (!hasFilter) {
          mainActivity['intent-filter'].push({
            action: [{ $: { 'android:name': searchAction } }],
            category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
          });
        }
      }

      if (!Array.isArray(mainActivity['meta-data'])) {
        mainActivity['meta-data'] = [];
      }
      const hasSearchableMeta = mainActivity['meta-data'].some(
        (m) => m?.$?.['android:name'] === 'android.app.searchable'
      );
      if (!hasSearchableMeta) {
        mainActivity['meta-data'].push({
          $: {
            'android:name': 'android.app.searchable',
            'android:resource': '@xml/searchable',
          },
        });
      }
    }

    return modConfig;
  });

  // 1b. Write Android network_security_config.xml & searchable.xml
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const xmlDir = path.join(modConfig.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      const configPath = path.join(xmlDir, 'network_security_config.xml');
      const xmlContent = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="true">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
</network-security-config>
`;
      fs.writeFileSync(configPath, xmlContent, 'utf8');

      const searchablePath = path.join(xmlDir, 'searchable.xml');
      const searchableXml = `<?xml version="1.0" encoding="utf-8"?>
<searchable xmlns:android="http://schemas.android.com/apk/res/android"
    android:label="@string/app_name"
    android:hint="Cerca anime..."
    android:voiceSearchMode="showVoiceSearchButton|launchRecognizer" />
`;
      fs.writeFileSync(searchablePath, searchableXml, 'utf8');

      // Sync permanent release keystore when available so prebuild --clean never drops release signing
      const projectRoot = modConfig.modRequest.projectRoot;
      const sourceKeystore = path.join(projectRoot, 'credentials', 'kurotv-release.keystore');
      const targetKeystore = path.join(modConfig.modRequest.platformProjectRoot, 'app', 'release.keystore');
      if (fs.existsSync(sourceKeystore)) {
        fs.mkdirSync(path.dirname(targetKeystore), { recursive: true });
        fs.copyFileSync(sourceKeystore, targetKeystore);
      }

      return modConfig;
    },
  ]);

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
                storePassword (System.getenv("RELEASE_STORE_PASSWORD") ?: System.getenv("KEYSTORE_PASSWORD") ?: 'kurotv_release_2026_secret')
                keyAlias (System.getenv("RELEASE_KEY_ALIAS") ?: 'kurotv')
                keyPassword (System.getenv("RELEASE_KEY_PASSWORD") ?: System.getenv("KEYSTORE_PASSWORD") ?: 'kurotv_release_2026_secret')
            } else {
                initWith signingConfigs.debug
            }
        }\n`;
      contents = contents.replace('signingConfigs {', `signingConfigs {\n${releaseSigning}`);
      contents = contents.replace(
        /(buildTypes\s*\{[\s\S]*?\brelease\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
        '$1signingConfig = signingConfigs.release'
      );
      modConfig.modResults.contents = contents;
    }
    if (!contents.includes('splits {') && contents.includes('android {')) {
      const splitsBlock = `    splits {
        abi {
            reset()
            enable = true
            universalApk = false
            include "armeabi-v7a", "arm64-v8a", "x86_64"
        }
    }\n`;
      contents = contents.replace('android {', `android {\n${splitsBlock}`);
      modConfig.modResults.contents = contents;
    } else if (contents.includes('universalApk = true')) {
      contents = contents.replace(/universalApk\s*=\s*true/g, 'universalApk = false');
      modConfig.modResults.contents = contents;
    }
    if (!contents.includes('androidx.media:media')) {
      if (contents.includes('implementation("com.facebook.react:react-android")')) {
        contents = contents.replace(
          'implementation("com.facebook.react:react-android")',
          'implementation("com.facebook.react:react-android")\n    implementation("androidx.media:media:1.7.0")'
        );
      } else if (contents.includes('dependencies {')) {
        contents = contents.replace(
          'dependencies {',
          'dependencies {\n    implementation("androidx.media:media:1.7.0")'
        );
      }
      modConfig.modResults.contents = contents;
    }
    return modConfig;
  });

  // 4. Ensure hardware TV remote events (including Mic/Assist/Search) & ACTION_SEARCH intents are dispatched to React in MainActivity
  config = withMainActivity(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes('import android.app.SearchManager')) {
      contents = contents.replace(
        'import android.os.Build',
        'import android.app.SearchManager\nimport android.content.Intent\nimport android.os.Build'
      );
    } else if (!contents.includes('import android.content.Intent')) {
      contents = contents.replace(
        'import android.os.Build',
        'import android.content.Intent\nimport android.os.Build'
      );
    }
    if (!contents.includes('import android.content.Context')) {
      contents = contents.replace(
        'import android.app.SearchManager',
        'import android.app.SearchManager\nimport android.content.Context'
      );
    }
    if (!contents.includes('import android.view.KeyEvent')) {
      contents = contents.replace(
        'import android.os.Bundle',
        'import android.os.Bundle\nimport android.view.KeyCharacterMap\nimport android.view.KeyEvent\nimport android.view.MotionEvent\nimport android.view.inputmethod.InputMethodManager\nimport android.widget.EditText'
      );
    } else if (!contents.includes('import android.view.KeyCharacterMap')) {
      contents = contents.replace(
        'import android.view.KeyEvent',
        'import android.view.KeyCharacterMap\nimport android.view.KeyEvent\nimport android.view.MotionEvent\nimport android.view.inputmethod.InputMethodManager\nimport android.widget.EditText'
      );
    } else if (!contents.includes('import android.view.MotionEvent')) {
      contents = contents.replace(
        'import android.view.KeyEvent',
        'import android.view.KeyEvent\nimport android.view.MotionEvent'
      );
    }
    if (!contents.includes('import com.facebook.react.bridge.Arguments')) {
      contents = contents.replace(
        'import com.facebook.react.ReactActivityDelegate',
        'import com.facebook.react.ReactActivityDelegate\nimport com.facebook.react.bridge.Arguments\nimport com.facebook.react.bridge.ReactContext'
      );
    }
    if (!contents.includes('DeviceEventManagerModule')) {
      contents = contents.replace(
        'import com.facebook.react.defaults.DefaultReactActivityDelegate',
        'import com.facebook.react.defaults.DefaultReactActivityDelegate\nimport com.facebook.react.modules.core.DeviceEventManagerModule'
      );
    }

    const customMethodsBlock = `  private var escapeDownOnActivity: Boolean = false

  private fun resolveCurrentReactContext(): ReactContext? {
    return try {
      reactDelegate?.currentReactContext ?: reactHost?.currentReactContext
    } catch (_: Exception) {
      null
    }
  }

  private fun emitVoiceSearchKeyEvent(action: Int): Boolean {
    val reactContext = resolveCurrentReactContext() ?: return false
    val payload = Arguments.createMap().apply {
      putString("eventType", "voiceSearch")
      putInt("eventKeyAction", action)
    }
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("onHWKeyEvent", payload)
    return true
  }

  private fun handleSearchIntent(intent: Intent?) {
    if (intent == null) return
    val action = intent.action
    if (action != Intent.ACTION_SEARCH &&
        action != "com.google.android.gms.actions.SEARCH_ACTION") {
      return
    }
    val rawQuery = intent.getStringExtra(SearchManager.QUERY)
      ?: intent.getStringExtra(Intent.EXTRA_TEXT)
      ?: return
    val trimmed = rawQuery.trim()
    if (trimmed.isEmpty()) return

    KuroDeviceModule.pendingSearchQuery = trimmed
    val reactContext = resolveCurrentReactContext() ?: return
    val payload = Arguments.createMap().apply {
      putString("query", trimmed)
    }
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("onSearchQueryIntent", payload)
  }

  override fun onSearchRequested(): Boolean {
    if (emitVoiceSearchKeyEvent(KeyEvent.ACTION_UP)) {
      return true
    }
    return super.onSearchRequested()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    handleSearchIntent(intent)
  }

  private fun isHorizontalDpadKey(keyCode: Int): Boolean {
    return keyCode == KeyEvent.KEYCODE_DPAD_LEFT ||
      keyCode == KeyEvent.KEYCODE_DPAD_RIGHT
  }

  private fun emitRawDpadHorizontalEvent(event: KeyEvent) {
    val action = event.action
    if (action != KeyEvent.ACTION_DOWN && action != KeyEvent.ACTION_UP) return
    if (action == KeyEvent.ACTION_DOWN && event.repeatCount > 1) return
    val reactContext = resolveCurrentReactContext() ?: return
    if (!reactContext.hasActiveReactInstance()) return
    val eventType = if (event.keyCode == KeyEvent.KEYCODE_DPAD_LEFT) {
      "rawDpadLeft"
    } else {
      "rawDpadRight"
    }
    val payload = Arguments.createMap().apply {
      putString("eventType", eventType)
      putInt("eventKeyAction", action)
      putBoolean("isRepeat", event.repeatCount > 0)
    }
    try {
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("onHWKeyEvent", payload)
    } catch (_: Exception) {
      // Ignore bridge emit errors safely
    }
  }

  private fun isMediaTransportKey(keyCode: Int): Boolean {
    return keyCode == KeyEvent.KEYCODE_MEDIA_PLAY ||
      keyCode == KeyEvent.KEYCODE_MEDIA_PAUSE ||
      keyCode == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE ||
      keyCode == KeyEvent.KEYCODE_MEDIA_STOP ||
      keyCode == KeyEvent.KEYCODE_MEDIA_NEXT ||
      keyCode == KeyEvent.KEYCODE_MEDIA_PREVIOUS ||
      keyCode == KeyEvent.KEYCODE_MEDIA_REWIND ||
      keyCode == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD
  }

  private fun dismissEditTextFocus(editText: EditText) {
    editText.clearFocus()
    val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
    imm?.hideSoftInputFromWindow(editText.windowToken, 0)
    restoreRootViewFocus()
  }

  private fun isModifierOnlyKey(keyCode: Int): Boolean {
    return keyCode == KeyEvent.KEYCODE_SHIFT_LEFT ||
      keyCode == KeyEvent.KEYCODE_SHIFT_RIGHT ||
      keyCode == KeyEvent.KEYCODE_CTRL_LEFT ||
      keyCode == KeyEvent.KEYCODE_CTRL_RIGHT ||
      keyCode == KeyEvent.KEYCODE_ALT_LEFT ||
      keyCode == KeyEvent.KEYCODE_ALT_RIGHT ||
      keyCode == KeyEvent.KEYCODE_META_LEFT ||
      keyCode == KeyEvent.KEYCODE_META_RIGHT ||
      keyCode == KeyEvent.KEYCODE_CAPS_LOCK ||
      keyCode == KeyEvent.KEYCODE_NUM_LOCK ||
      keyCode == KeyEvent.KEYCODE_SCROLL_LOCK
  }

  private fun isLegacyHwKey(keyCode: Int): Boolean {
    return keyCode == KeyEvent.KEYCODE_DPAD_UP ||
      keyCode == KeyEvent.KEYCODE_DPAD_DOWN ||
      keyCode == KeyEvent.KEYCODE_DPAD_LEFT ||
      keyCode == KeyEvent.KEYCODE_DPAD_RIGHT ||
      keyCode == KeyEvent.KEYCODE_DPAD_CENTER ||
      keyCode == KeyEvent.KEYCODE_ENTER ||
      keyCode == KeyEvent.KEYCODE_NUMPAD_ENTER ||
      keyCode == KeyEvent.KEYCODE_BUTTON_SELECT ||
      keyCode == KeyEvent.KEYCODE_MENU ||
      keyCode == KeyEvent.KEYCODE_INFO ||
      keyCode == KeyEvent.KEYCODE_CAPTIONS ||
      keyCode == KeyEvent.KEYCODE_CHANNEL_UP ||
      keyCode == KeyEvent.KEYCODE_CHANNEL_DOWN ||
      keyCode == KeyEvent.KEYCODE_GUIDE ||
      keyCode == KeyEvent.KEYCODE_DVR ||
      keyCode == KeyEvent.KEYCODE_BOOKMARK ||
      keyCode == KeyEvent.KEYCODE_PROG_RED ||
      keyCode == KeyEvent.KEYCODE_PROG_GREEN ||
      keyCode == KeyEvent.KEYCODE_PROG_BLUE ||
      keyCode == KeyEvent.KEYCODE_PROG_YELLOW ||
      isMediaTransportKey(keyCode)
  }

  private fun resolvePrintableChar(event: KeyEvent): String? {
    if (event.isCtrlPressed || event.isMetaPressed) return null
    val unicode = event.getUnicodeChar(event.metaState)
    if (unicode == 0 || (unicode and KeyCharacterMap.COMBINING_ACCENT) != 0) return null
    if (unicode <= 0x1F || unicode == 0x7F) return null
    return String(Character.toChars(unicode))
  }

  private fun resolveKeyName(event: KeyEvent, printableChar: String?): String {
    return when (event.keyCode) {
      KeyEvent.KEYCODE_ESCAPE -> "Escape"
      KeyEvent.KEYCODE_TAB -> "Tab"
      KeyEvent.KEYCODE_DEL -> "Backspace"
      KeyEvent.KEYCODE_FORWARD_DEL -> "Delete"
      KeyEvent.KEYCODE_SPACE -> " "
      KeyEvent.KEYCODE_PAGE_UP -> "PageUp"
      KeyEvent.KEYCODE_PAGE_DOWN -> "PageDown"
      else -> {
        if (printableChar != null) {
          printableChar
        } else {
          val baseUnicode = event.getUnicodeChar(0)
          if (baseUnicode > 0x1F && baseUnicode != 0x7F && (baseUnicode and KeyCharacterMap.COMBINING_ACCENT) == 0) {
            String(Character.toChars(baseUnicode))
          } else {
            KeyEvent.keyCodeToString(event.keyCode)
          }
        }
      }
    }
  }

  private fun emitHardwareKeyboardEvent(
    event: KeyEvent,
    keyName: String,
    printableChar: String?,
    isEditingText: Boolean,
  ): Boolean {
    val action = event.action
    if (action != KeyEvent.ACTION_DOWN && action != KeyEvent.ACTION_UP) return false
    val reactContext = resolveCurrentReactContext() ?: return false
    if (!reactContext.hasActiveReactInstance()) return false
    val payload = Arguments.createMap().apply {
      putInt("keyCode", event.keyCode)
      putInt("eventKeyAction", action)
      putString("key", keyName)
      if (printableChar != null) {
        putString("char", printableChar)
      } else {
        putNull("char")
      }
      if (event.keyCode == KeyEvent.KEYCODE_SPACE) {
        putString("code", "Space")
      }
      putBoolean("isRepeat", event.repeatCount > 0)
      putBoolean("shiftKey", event.isShiftPressed)
      putBoolean("ctrlKey", event.isCtrlPressed)
      putBoolean("altKey", event.isAltPressed)
      putBoolean("metaKey", event.isMetaPressed)
      putBoolean("isEditingText", isEditingText)
    }
    return try {
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("onHardwareKeyboardEvent", payload)
      true
    } catch (_: Exception) {
      false
    }
  }

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.keyCode == KeyEvent.KEYCODE_BACK ||
        event.keyCode == KeyEvent.KEYCODE_VOLUME_UP ||
        event.keyCode == KeyEvent.KEYCODE_VOLUME_DOWN ||
        event.keyCode == KeyEvent.KEYCODE_VOLUME_MUTE) {
      return super.dispatchKeyEvent(event)
    }
    if (event.keyCode == KeyEvent.KEYCODE_VOICE_ASSIST ||
        event.keyCode == KeyEvent.KEYCODE_ASSIST ||
        event.keyCode == KeyEvent.KEYCODE_SEARCH) {
      if (event.repeatCount == 0 && event.action == KeyEvent.ACTION_DOWN) {
        emitVoiceSearchKeyEvent(event.action)
      }
      return true
    }
    if (KuroMediaSessionManager.isSessionActive() && isMediaTransportKey(event.keyCode)) {
      if (KuroMediaSessionManager.handleActivityMediaKeyEvent(event)) {
        return true
      }
    }

    val focusedEditText = currentFocus as? EditText
    if (focusedEditText != null) {
      if (event.keyCode == KeyEvent.KEYCODE_ESCAPE) {
        if (event.action == KeyEvent.ACTION_DOWN) {
          return true
        }
        if (event.action == KeyEvent.ACTION_UP && event.repeatCount == 0) {
          dismissEditTextFocus(focusedEditText)
        }
        return true
      }
      if (event.keyCode == KeyEvent.KEYCODE_TAB) {
        if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
          dismissEditTextFocus(focusedEditText)
        }
        return true
      }
      if (event.keyCode == KeyEvent.KEYCODE_DPAD_UP || event.keyCode == KeyEvent.KEYCODE_DPAD_DOWN) {
        if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
          dismissEditTextFocus(focusedEditText)
        }
        val target = reactDelegate?.reactRootView ?: findViewById<android.view.ViewGroup>(android.R.id.content)?.getChildAt(0)
        if (target != null) {
          target.dispatchKeyEvent(event)
          return true
        }
        return super.dispatchKeyEvent(event)
      }
      focusedEditText.dispatchKeyEvent(event)
      return true
    }

    if (event.keyCode == KeyEvent.KEYCODE_ESCAPE) {
      if (event.action == KeyEvent.ACTION_DOWN) {
        if (event.repeatCount == 0) {
          escapeDownOnActivity = true
        }
        return true
      }
      if (event.action == KeyEvent.ACTION_UP) {
        val wasDown = escapeDownOnActivity
        escapeDownOnActivity = false
        if (wasDown && event.repeatCount == 0) {
          emitHardwareKeyboardEvent(event, "Escape", null, false)
        }
        return true
      }
    }

    if (!isModifierOnlyKey(event.keyCode) && !isLegacyHwKey(event.keyCode)) {
      val printableChar = resolvePrintableChar(event)
      val isSpecialNavOrTypingKey = event.keyCode == KeyEvent.KEYCODE_TAB ||
        event.keyCode == KeyEvent.KEYCODE_SPACE ||
        event.keyCode == KeyEvent.KEYCODE_DEL ||
        event.keyCode == KeyEvent.KEYCODE_FORWARD_DEL ||
        event.keyCode == KeyEvent.KEYCODE_PAGE_UP ||
        event.keyCode == KeyEvent.KEYCODE_PAGE_DOWN
      val isCtrlOrMetaShortcut = (event.isCtrlPressed || event.isMetaPressed) && !event.isAltPressed
      if (isSpecialNavOrTypingKey || printableChar != null || isCtrlOrMetaShortcut) {
        val keyName = resolveKeyName(event, printableChar)
        emitHardwareKeyboardEvent(event, keyName, printableChar, false)
        return true
      }
    }

    if (isHorizontalDpadKey(event.keyCode)) {
      emitRawDpadHorizontalEvent(event)
    }
    val target = reactDelegate?.reactRootView ?: findViewById<android.view.ViewGroup>(android.R.id.content)?.getChildAt(0)
    if (target != null) {
      target.dispatchKeyEvent(event)
      return true
    }
    return super.dispatchKeyEvent(event)
  }

  private fun emitMouseScrollEvent(event: MotionEvent, vScroll: Float, hScroll: Float) {
    val reactContext = resolveCurrentReactContext() ?: return
    if (!reactContext.hasActiveReactInstance()) return
    val shiftPressed = (event.metaState and KeyEvent.META_SHIFT_ON) != 0
    val ctrlPressed = (event.metaState and KeyEvent.META_CTRL_ON) != 0
    val payload = Arguments.createMap().apply {
      putDouble("vScroll", vScroll.toDouble())
      putDouble("hScroll", hScroll.toDouble())
      putBoolean("shiftKey", shiftPressed)
      putBoolean("ctrlKey", ctrlPressed)
    }
    try {
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("onMouseScrollEvent", payload)
    } catch (_: Exception) {
      // Ignore bridge emit errors safely
    }
  }

  private fun emitMouseButtonEvent(button: String, action: String) {
    val reactContext = resolveCurrentReactContext() ?: return
    if (!reactContext.hasActiveReactInstance()) return
    val payload = Arguments.createMap().apply {
      putString("button", button)
      putString("action", action)
    }
    try {
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("onMouseButtonEvent", payload)
    } catch (_: Exception) {
      // Ignore bridge emit errors safely
    }
  }

  override fun dispatchGenericMotionEvent(event: MotionEvent): Boolean {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
        event.actionMasked == MotionEvent.ACTION_BUTTON_RELEASE &&
        event.actionButton == MotionEvent.BUTTON_BACK) {
      emitMouseButtonEvent("back", "up")
      return true
    }
    if (event.actionMasked == MotionEvent.ACTION_SCROLL) {
      if (super.dispatchGenericMotionEvent(event)) {
        return true
      }
      val vScroll = event.getAxisValue(MotionEvent.AXIS_VSCROLL)
      val hScroll = event.getAxisValue(MotionEvent.AXIS_HSCROLL)
      if (vScroll != 0f || hScroll != 0f) {
        emitMouseScrollEvent(event, vScroll, hScroll)
        return true
      }
    }
    return super.dispatchGenericMotionEvent(event)
  }

  private fun restoreRootViewFocus() {
    window.decorView.post {
      val current = currentFocus
      if (current is android.widget.EditText) {
        return@post
      }
      val target = reactDelegate?.reactRootView ?: findViewById<android.view.ViewGroup>(android.R.id.content)?.getChildAt(0)
      target?.let {
        it.isFocusable = true
        it.isFocusableInTouchMode = true
        if (!it.hasFocus()) {
          it.requestFocus()
        }
      }
    }
  }

  override fun onResume() {
    super.onResume()
    restoreRootViewFocus()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      restoreRootViewFocus()
    } else {
      escapeDownOnActivity = false
    }
  }\n\n`;

    if (!contents.includes('dispatchKeyEvent')) {
      contents = contents.replace('class MainActivity : ReactActivity() {', `class MainActivity : ReactActivity() {\n${customMethodsBlock}`);
    } else if (
      !contents.includes('KEYCODE_ASSIST') ||
      !contents.includes('handleSearchIntent') ||
      !contents.includes('isMediaTransportKey') ||
      !contents.includes('isHorizontalDpadKey') ||
      !contents.includes('emitRawDpadHorizontalEvent') ||
      !contents.includes('emitHardwareKeyboardEvent') ||
      !contents.includes('emitMouseScrollEvent') ||
      !contents.includes('onWindowFocusChanged')
    ) {
      contents = contents.replace(
        /class MainActivity : ReactActivity\(\)\s*\{[\s\S]*?(?=override fun onCreate\()/,
        `class MainActivity : ReactActivity() {\n${customMethodsBlock}  `
      );
    }

    if (!contents.includes('super.onCreate(null)\n    handleSearchIntent(intent)')) {
      contents = contents.replace(
        'super.onCreate(null)',
        'super.onCreate(null)\n    handleSearchIntent(intent)'
      );
    }

    modConfig.modResults.contents = contents;

    // Clean up deprecated DefaultReactActivityDelegate constructor with fabricEnabled flag
    if (modConfig.modResults.contents.includes('fabricEnabled')) {
      modConfig.modResults.contents = modConfig.modResults.contents
        .replace(/\s*import com\.facebook\.react\.defaults\.DefaultNewArchitectureEntryPoint\.fabricEnabled;?\n?/, '\n')
        .replace(/object\s*:\s*DefaultReactActivityDelegate\(\s*this,\s*mainComponentName,\s*fabricEnabled\s*\)/g, 'object : DefaultReactActivityDelegate(\n              this,\n              mainComponentName\n          )')
        .replace(/DefaultReactActivityDelegate\(\s*this,\s*mainComponentName,\s*fabricEnabled\s*\)/g, 'DefaultReactActivityDelegate(this, mainComponentName)');
    }
    return modConfig;
  });

  // 5. Register KuroDevicePackage & enable W3C pointer events in MainApplication
  config = withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes('com.facebook.react.config.ReactFeatureFlags')) {
      contents = contents.replace(
        'import com.facebook.react.common.ReleaseLevel',
        'import com.facebook.react.common.ReleaseLevel\nimport com.facebook.react.config.ReactFeatureFlags'
      );
    }
    if (!contents.includes('ReactFeatureFlags.dispatchPointerEvents = true') && contents.includes('loadReactNative(this)')) {
      contents = contents.replace(
        'loadReactNative(this)',
        '@Suppress("DEPRECATION")\n    run { ReactFeatureFlags.dispatchPointerEvents = true }\n    loadReactNative(this)'
      );
    }
    if (!contents.includes('KuroDevicePackage()') && contents.includes('PackageList(this).packages.apply {')) {
      contents = contents.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n          add(KuroDevicePackage())'
      );
    }
    modConfig.modResults.contents = contents;

    try {
      const packageDir = path.dirname(modConfig.modResults.path);
      const mediaSessionFile = path.join(packageDir, 'KuroMediaSessionManager.kt');
      const moduleFile = path.join(packageDir, 'KuroDeviceModule.kt');
      const packageFile = path.join(packageDir, 'KuroDevicePackage.kt');

      const mediaSessionCode = `package com.kurotv.app

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import android.view.KeyEvent
import androidx.core.content.ContextCompat
import androidx.media.AudioAttributesCompat
import androidx.media.AudioFocusRequestCompat
import androidx.media.AudioManagerCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

data class KuroMediaMetadataPayload(
  val title: String,
  val episodeTitle: String,
  val animeTitle: String,
  val episodeNumber: Int,
  val totalEpisodes: Int,
  val durationMs: Long,
  val artworkUrl: String,
  val canSkipNext: Boolean,
  val canSkipPrevious: Boolean,
)

data class KuroMediaPlaybackStatePayload(
  val state: String,
  val positionMs: Long,
  val bufferedPositionMs: Long,
  val playbackSpeed: Float,
  val canSkipNext: Boolean,
  val canSkipPrevious: Boolean,
)

class KuroMediaSessionManager(private val reactContext: ReactApplicationContext) {
  companion object {
    private const val MEDIA_SESSION_TAG = "KuroTVMediaSession"
    private const val EVENT_MEDIA_SESSION_ACTION = "onMediaSessionAction"
    private const val EVENT_MEDIA_SESSION_DUCK = "onMediaSessionAudioDuck"
    private const val DEFAULT_SEEK_STEP_SECONDS = 10
    private const val MAX_ARTWORK_DIMENSION_PX = 512
    private const val MAX_ARTWORK_BYTES = 2 * 1024 * 1024

    @Volatile
    private var activeSessionInstance: KuroMediaSessionManager? = null

    @JvmStatic
    fun isSessionActive(): Boolean {
      return activeSessionInstance?.sessionActive == true
    }

    @JvmStatic
    fun handleActivityMediaKeyEvent(event: KeyEvent): Boolean {
      val instance = activeSessionInstance ?: return false
      if (!instance.sessionActive) return false
      return instance.dispatchMediaKeyFromActivity(event)
    }
  }

  private val appContext: Context = reactContext.applicationContext
  private val mainHandler = Handler(Looper.getMainLooper())
  private val audioManager: AudioManager? =
    appContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
  private val artworkExecutor = Executors.newSingleThreadExecutor()

  @Volatile
  private var sessionActive: Boolean = false
  private var mediaSession: MediaSessionCompat? = null
  private var noisyReceiverRegistered: Boolean = false
  private var hasAudioFocus: Boolean = false
  private var resumeOnAudioFocusGain: Boolean = false
  private var isAudioDucked: Boolean = false
  private var audioFocusRequest: AudioFocusRequestCompat? = null

  private var currentPlaybackStateInt: Int = PlaybackStateCompat.STATE_NONE
  private var currentPositionMs: Long = 0L
  private var currentBufferedPositionMs: Long = 0L
  private var currentPlaybackSpeed: Float = 1.0f
  private var currentCanSkipNext: Boolean = false
  private var currentCanSkipPrevious: Boolean = false

  private var currentMetadata: KuroMediaMetadataPayload? = null
  private var cachedArtworkUrl: String? = null
  private var cachedArtworkBitmap: Bitmap? = null
  private var artworkRequestGeneration: Long = 0L

  private val activeDownMediaKeyCodes = HashSet<Int>()
  private var lastHandledKeyCode: Int = KeyEvent.KEYCODE_UNKNOWN
  private var lastHandledDownTime: Long = -1L

  private val becomingNoisyReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      if (intent?.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY) {
        resumeOnAudioFocusGain = false
        emitMediaSessionAction("pause")
      }
    }
  }

  private val audioFocusChangeListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
    when (focusChange) {
      AudioManager.AUDIOFOCUS_LOSS -> {
        hasAudioFocus = false
        resumeOnAudioFocusGain = false
        if (isAudioDucked) {
          isAudioDucked = false
          emitAudioDuckEvent(false)
        }
        abandonAudioFocusInternal()
        emitMediaSessionAction("pause")
      }
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
        val wasPlayingOrBuffering =
          currentPlaybackStateInt == PlaybackStateCompat.STATE_PLAYING ||
            currentPlaybackStateInt == PlaybackStateCompat.STATE_BUFFERING
        resumeOnAudioFocusGain = wasPlayingOrBuffering
        hasAudioFocus = false
        emitMediaSessionAction("pause")
      }
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
        if (!isAudioDucked) {
          isAudioDucked = true
          emitAudioDuckEvent(true)
        }
      }
      AudioManager.AUDIOFOCUS_GAIN -> {
        hasAudioFocus = true
        if (isAudioDucked) {
          isAudioDucked = false
          emitAudioDuckEvent(false)
        }
        if (resumeOnAudioFocusGain) {
          resumeOnAudioFocusGain = false
          emitMediaSessionAction("play")
        }
      }
    }
  }

  private val sessionCallback = object : MediaSessionCompat.Callback() {
    override fun onPlay() {
      resumeOnAudioFocusGain = false
      requestAudioFocusInternal()
      emitMediaSessionAction("play")
    }

    override fun onPause() {
      resumeOnAudioFocusGain = false
      emitMediaSessionAction("pause")
    }

    override fun onStop() {
      resumeOnAudioFocusGain = false
      emitMediaSessionAction("stop")
    }

    override fun onSeekTo(pos: Long) {
      val safeSeconds = (pos.coerceAtLeast(0L)).toDouble() / 1000.0
      emitMediaSessionAction("seekTo") {
        putDouble("positionSeconds", safeSeconds)
      }
    }

    override fun onFastForward() {
      emitMediaSessionAction("fastForward") {
        putInt("stepSeconds", DEFAULT_SEEK_STEP_SECONDS)
      }
    }

    override fun onRewind() {
      emitMediaSessionAction("rewind") {
        putInt("stepSeconds", DEFAULT_SEEK_STEP_SECONDS)
      }
    }

    override fun onSkipToNext() {
      if (currentCanSkipNext) {
        emitMediaSessionAction("skipToNext")
      }
    }

    override fun onSkipToPrevious() {
      if (currentCanSkipPrevious) {
        emitMediaSessionAction("skipToPrevious")
      }
    }

    override fun onMediaButtonEvent(mediaButtonEvent: Intent): Boolean {
      val keyEvent: KeyEvent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        mediaButtonEvent.getParcelableExtra(Intent.EXTRA_KEY_EVENT, KeyEvent::class.java)
      } else {
        @Suppress("DEPRECATION")
        mediaButtonEvent.getParcelableExtra(Intent.EXTRA_KEY_EVENT)
      }
      if (keyEvent != null && handleMediaButtonKeyEvent(keyEvent)) {
        return true
      }
      return super.onMediaButtonEvent(mediaButtonEvent)
    }
  }

  fun startOrUpdateMetadata(payload: KuroMediaMetadataPayload) {
    runOnMainThread {
      val session = ensureSessionCreated() ?: return@runOnMainThread
      currentMetadata = payload
      currentCanSkipNext = payload.canSkipNext
      currentCanSkipPrevious = payload.canSkipPrevious

      val normalizedArtwork = payload.artworkUrl.trim()
      val matchingBitmap = if (normalizedArtwork.isNotEmpty() && normalizedArtwork == cachedArtworkUrl) {
        cachedArtworkBitmap
      } else {
        null
      }

      session.setMetadata(buildMediaMetadata(payload, matchingBitmap))

      if (normalizedArtwork.isNotEmpty() && normalizedArtwork != cachedArtworkUrl) {
        fetchBoundedArtworkAsync(normalizedArtwork)
      } else if (normalizedArtwork.isEmpty()) {
        artworkRequestGeneration += 1L
        cachedArtworkUrl = null
        cachedArtworkBitmap = null
      }
    }
  }

  fun updatePlaybackState(payload: KuroMediaPlaybackStatePayload) {
    runOnMainThread {
      val session = ensureSessionCreated() ?: return@runOnMainThread
      currentCanSkipNext = payload.canSkipNext
      currentCanSkipPrevious = payload.canSkipPrevious

      val mappedState = when (payload.state.lowercase()) {
        "playing" -> PlaybackStateCompat.STATE_PLAYING
        "paused" -> PlaybackStateCompat.STATE_PAUSED
        "buffering" -> PlaybackStateCompat.STATE_BUFFERING
        "stopped" -> PlaybackStateCompat.STATE_STOPPED
        "error" -> PlaybackStateCompat.STATE_ERROR
        else -> PlaybackStateCompat.STATE_PAUSED
      }
      currentPlaybackStateInt = mappedState
      currentPositionMs = payload.positionMs.coerceAtLeast(0L)
      currentBufferedPositionMs = payload.bufferedPositionMs.coerceAtLeast(0L)
      currentPlaybackSpeed = if (payload.playbackSpeed > 0f) payload.playbackSpeed else 1.0f

      if (mappedState == PlaybackStateCompat.STATE_PLAYING) {
        requestAudioFocusInternal()
      }

      var actions = PlaybackStateCompat.ACTION_PLAY or
        PlaybackStateCompat.ACTION_PAUSE or
        PlaybackStateCompat.ACTION_PLAY_PAUSE or
        PlaybackStateCompat.ACTION_STOP or
        PlaybackStateCompat.ACTION_SEEK_TO or
        PlaybackStateCompat.ACTION_FAST_FORWARD or
        PlaybackStateCompat.ACTION_REWIND

      if (currentCanSkipNext) {
        actions = actions or PlaybackStateCompat.ACTION_SKIP_TO_NEXT
      }
      if (currentCanSkipPrevious) {
        actions = actions or PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
      }

      val effectiveSpeed = if (mappedState == PlaybackStateCompat.STATE_PLAYING) {
        currentPlaybackSpeed
      } else {
        0f
      }

      val builder = PlaybackStateCompat.Builder()
        .setActions(actions)
        .setState(mappedState, currentPositionMs, effectiveSpeed, SystemClock.elapsedRealtime())
        .setBufferedPosition(currentBufferedPositionMs)

      if (mappedState == PlaybackStateCompat.STATE_ERROR) {
        builder.setErrorMessage(
          PlaybackStateCompat.ERROR_CODE_UNKNOWN_ERROR,
          "Errore riproduzione video"
        )
      }

      session.setPlaybackState(builder.build())
      if (!session.isActive) {
        session.isActive = true
      }
    }
  }

  fun release() {
    runOnMainThread {
      releaseInternal()
    }
  }

  fun shutdown() {
    runOnMainThread {
      releaseInternal()
      try {
        artworkExecutor.shutdownNow()
      } catch (_: Exception) {
        // Ignore executor shutdown errors
      }
    }
  }

  private fun releaseInternal() {
    sessionActive = false
    if (activeSessionInstance === this) {
      activeSessionInstance = null
    }
    artworkRequestGeneration += 1L
    cachedArtworkUrl = null
    cachedArtworkBitmap = null
    currentMetadata = null
    resumeOnAudioFocusGain = false
    if (isAudioDucked) {
      isAudioDucked = false
      emitAudioDuckEvent(false)
    }
    activeDownMediaKeyCodes.clear()
    lastHandledKeyCode = KeyEvent.KEYCODE_UNKNOWN
    lastHandledDownTime = -1L

    unregisterBecomingNoisyReceiver()
    abandonAudioFocusInternal()

    val session = mediaSession
    mediaSession = null
    if (session != null) {
      try {
        session.isActive = false
        session.setCallback(null)
        session.release()
      } catch (_: Exception) {
        // Ignore MediaSessionCompat release errors
      }
    }
    currentPlaybackStateInt = PlaybackStateCompat.STATE_NONE
    currentPositionMs = 0L
    currentBufferedPositionMs = 0L
    currentCanSkipNext = false
    currentCanSkipPrevious = false
  }

  private fun runOnMainThread(block: () -> Unit) {
    if (Looper.myLooper() == Looper.getMainLooper()) {
      block()
    } else {
      mainHandler.post(block)
    }
  }

  private fun ensureSessionCreated(): MediaSessionCompat? {
    val existing = mediaSession
    if (existing != null) {
      if (!existing.isActive) {
        existing.isActive = true
      }
      sessionActive = true
      activeSessionInstance = this
      registerBecomingNoisyReceiver()
      return existing
    }

    return try {
      val session = MediaSessionCompat(appContext, MEDIA_SESSION_TAG)
      @Suppress("DEPRECATION")
      session.setFlags(
        MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS or
          MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS
      )

      val launchIntent = (
        appContext.packageManager.getLaunchIntentForPackage(appContext.packageName)
          ?: Intent(appContext, MainActivity::class.java)
        ).apply {
          flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }

      val pendingFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
      } else {
        PendingIntent.FLAG_UPDATE_CURRENT
      }

      val sessionActivity = PendingIntent.getActivity(appContext, 0, launchIntent, pendingFlags)
      session.setSessionActivity(sessionActivity)
      session.setCallback(sessionCallback, mainHandler)
      session.isActive = true

      mediaSession = session
      sessionActive = true
      activeSessionInstance = this
      registerBecomingNoisyReceiver()
      session
    } catch (_: Exception) {
      null
    }
  }

  private fun registerBecomingNoisyReceiver() {
    if (noisyReceiverRegistered) return
    try {
      val filter = IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
      ContextCompat.registerReceiver(
        appContext,
        becomingNoisyReceiver,
        filter,
        ContextCompat.RECEIVER_NOT_EXPORTED
      )
      noisyReceiverRegistered = true
    } catch (_: Exception) {
      noisyReceiverRegistered = false
    }
  }

  private fun unregisterBecomingNoisyReceiver() {
    if (!noisyReceiverRegistered) return
    try {
      appContext.unregisterReceiver(becomingNoisyReceiver)
    } catch (_: Exception) {
      // Ignore if receiver already unregistered
    } finally {
      noisyReceiverRegistered = false
    }
  }

  private fun getOrCreateAudioFocusRequest(): AudioFocusRequestCompat {
    val existing = audioFocusRequest
    if (existing != null) return existing
    val attributes = AudioAttributesCompat.Builder()
      .setUsage(AudioAttributesCompat.USAGE_MEDIA)
      .setContentType(AudioAttributesCompat.CONTENT_TYPE_MOVIE)
      .build()
    val request = AudioFocusRequestCompat.Builder(AudioManagerCompat.AUDIOFOCUS_GAIN)
      .setAudioAttributes(attributes)
      .setWillPauseWhenDucked(false)
      .setOnAudioFocusChangeListener(audioFocusChangeListener, mainHandler)
      .build()
    audioFocusRequest = request
    return request
  }

  private fun requestAudioFocusInternal() {
    if (hasAudioFocus) return
    val am = audioManager ?: return
    try {
      val result = AudioManagerCompat.requestAudioFocus(am, getOrCreateAudioFocusRequest())
      when (result) {
        AudioManager.AUDIOFOCUS_REQUEST_GRANTED -> {
          hasAudioFocus = true
        }
        AudioManager.AUDIOFOCUS_REQUEST_DELAYED -> {
          hasAudioFocus = false
          resumeOnAudioFocusGain = true
          emitMediaSessionAction("pause")
        }
        else -> {
          hasAudioFocus = false
          resumeOnAudioFocusGain = false
          emitMediaSessionAction("pause")
        }
      }
    } catch (_: Exception) {
      // Ignore audio focus request failures safely
    }
  }

  private fun abandonAudioFocusInternal() {
    val am = audioManager ?: return
    val req = audioFocusRequest ?: return
    try {
      AudioManagerCompat.abandonAudioFocusRequest(am, req)
    } catch (_: Exception) {
      // Ignore abandon failures safely
    } finally {
      hasAudioFocus = false
    }
  }

  private fun buildMediaMetadata(
    payload: KuroMediaMetadataPayload,
    artworkBitmap: Bitmap?
  ): MediaMetadataCompat {
    val safeAnimeTitle = payload.animeTitle.ifBlank { "KuroTV" }
    val safeTitle = payload.title.ifBlank {
      payload.episodeTitle.ifBlank { safeAnimeTitle }
    }
    val safeSubtitle = payload.episodeTitle.ifBlank {
      if (payload.episodeNumber >= 0) "Episodio \${payload.episodeNumber}" else safeAnimeTitle
    }

    val builder = MediaMetadataCompat.Builder()
      .putString(MediaMetadataCompat.METADATA_KEY_TITLE, safeTitle)
      .putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_TITLE, safeTitle)
      .putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_SUBTITLE, safeSubtitle)
      .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, safeAnimeTitle)
      .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, safeAnimeTitle)

    if (payload.durationMs > 0L) {
      builder.putLong(MediaMetadataCompat.METADATA_KEY_DURATION, payload.durationMs)
    }
    if (payload.episodeNumber >= 0) {
      builder.putLong(MediaMetadataCompat.METADATA_KEY_TRACK_NUMBER, payload.episodeNumber.toLong())
    }
    if (payload.totalEpisodes > 0) {
      builder.putLong(MediaMetadataCompat.METADATA_KEY_NUM_TRACKS, payload.totalEpisodes.toLong())
    }
    if (payload.artworkUrl.isNotBlank()) {
      builder.putString(MediaMetadataCompat.METADATA_KEY_ART_URI, payload.artworkUrl)
      builder.putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON_URI, payload.artworkUrl)
    }
    if (artworkBitmap != null && !artworkBitmap.isRecycled) {
      builder.putBitmap(MediaMetadataCompat.METADATA_KEY_ART, artworkBitmap)
      builder.putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, artworkBitmap)
    }

    return builder.build()
  }

  private fun fetchBoundedArtworkAsync(artworkUrl: String) {
    if (!artworkUrl.startsWith("http://", ignoreCase = true) &&
      !artworkUrl.startsWith("https://", ignoreCase = true)
    ) {
      return
    }
    val generation = ++artworkRequestGeneration
    cachedArtworkUrl = artworkUrl
    cachedArtworkBitmap = null

    try {
      artworkExecutor.execute {
        val decoded = decodeBoundedBitmapFromUrl(artworkUrl)
        if (decoded != null) {
          mainHandler.post {
            if (!sessionActive ||
              generation != artworkRequestGeneration ||
              cachedArtworkUrl != artworkUrl
            ) {
              return@post
            }
            cachedArtworkBitmap = decoded
            val session = mediaSession ?: return@post
            val metadata = currentMetadata ?: return@post
            session.setMetadata(buildMediaMetadata(metadata, decoded))
          }
        }
      }
    } catch (_: Exception) {
      // Ignore executor scheduling issues safely
    }
  }

  private fun decodeBoundedBitmapFromUrl(artworkUrl: String): Bitmap? {
    var connection: HttpURLConnection? = null
    return try {
      val url = URL(artworkUrl)
      connection = (url.openConnection() as? HttpURLConnection)?.apply {
        connectTimeout = 4000
        readTimeout = 4000
        instanceFollowRedirects = true
        setRequestProperty("User-Agent", "KuroTV-AndroidTV")
      } ?: return null

      val responseCode = connection.responseCode
      if (responseCode < 200 || responseCode >= 300) {
        return null
      }

      val bytes = connection.inputStream.use { input ->
        val out = ByteArrayOutputStream()
        val buffer = ByteArray(16384)
        var total = 0
        while (true) {
          val read = input.read(buffer)
          if (read == -1) break
          total += read
          if (total > MAX_ARTWORK_BYTES) {
            return null
          }
          out.write(buffer, 0, read)
        }
        out.toByteArray()
      }
      if (bytes.isEmpty()) return null

      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

      var sampleSize = 1
      var halfWidth = bounds.outWidth / 2
      var halfHeight = bounds.outHeight / 2
      while ((halfWidth / sampleSize) >= MAX_ARTWORK_DIMENSION_PX ||
        (halfHeight / sampleSize) >= MAX_ARTWORK_DIMENSION_PX
      ) {
        sampleSize *= 2
      }

      val decodeOpts = BitmapFactory.Options().apply {
        inSampleSize = sampleSize
        inPreferredConfig = Bitmap.Config.RGB_565
      }
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size, decodeOpts)
    } catch (_: Exception) {
      null
    } finally {
      connection?.disconnect()
    }
  }

  private fun dispatchMediaKeyFromActivity(event: KeyEvent): Boolean {
    return handleMediaButtonKeyEvent(event)
  }

  private fun isRepeatableSeekMediaKey(keyCode: Int): Boolean {
    return keyCode == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD ||
      keyCode == KeyEvent.KEYCODE_MEDIA_REWIND
  }

  private fun isSupportedMediaTransportKey(keyCode: Int): Boolean {
    return keyCode == KeyEvent.KEYCODE_MEDIA_PLAY ||
      keyCode == KeyEvent.KEYCODE_MEDIA_PAUSE ||
      keyCode == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE ||
      keyCode == KeyEvent.KEYCODE_MEDIA_STOP ||
      keyCode == KeyEvent.KEYCODE_MEDIA_NEXT ||
      keyCode == KeyEvent.KEYCODE_MEDIA_PREVIOUS ||
      keyCode == KeyEvent.KEYCODE_MEDIA_REWIND ||
      keyCode == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD
  }

  private fun handleMediaButtonKeyEvent(event: KeyEvent): Boolean {
    val keyCode = event.keyCode
    if (!isSupportedMediaTransportKey(keyCode)) {
      return false
    }

    if (event.action == KeyEvent.ACTION_DOWN) {
      activeDownMediaKeyCodes.add(keyCode)
      if (event.repeatCount > 0 && !isRepeatableSeekMediaKey(keyCode)) {
        return true
      }
      if (!isRepeatableSeekMediaKey(keyCode) &&
        lastHandledKeyCode == keyCode &&
        lastHandledDownTime == event.downTime
      ) {
        return true
      }
      lastHandledKeyCode = keyCode
      lastHandledDownTime = event.downTime
      dispatchMediaKeyAction(keyCode)
      return true
    }

    if (event.action == KeyEvent.ACTION_UP) {
      val hadDown = activeDownMediaKeyCodes.remove(keyCode)
      if (!hadDown) {
        if (!isRepeatableSeekMediaKey(keyCode) &&
          lastHandledKeyCode == keyCode &&
          lastHandledDownTime == event.downTime
        ) {
          return true
        }
        lastHandledKeyCode = keyCode
        lastHandledDownTime = event.downTime
        dispatchMediaKeyAction(keyCode)
      }
      return true
    }

    return true
  }

  private fun dispatchMediaKeyAction(keyCode: Int) {
    when (keyCode) {
      KeyEvent.KEYCODE_MEDIA_PLAY -> sessionCallback.onPlay()
      KeyEvent.KEYCODE_MEDIA_PAUSE -> sessionCallback.onPause()
      KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE -> {
        resumeOnAudioFocusGain = false
        emitMediaSessionAction("togglePlayPause")
      }
      KeyEvent.KEYCODE_MEDIA_STOP -> sessionCallback.onStop()
      KeyEvent.KEYCODE_MEDIA_NEXT -> sessionCallback.onSkipToNext()
      KeyEvent.KEYCODE_MEDIA_PREVIOUS -> sessionCallback.onSkipToPrevious()
      KeyEvent.KEYCODE_MEDIA_FAST_FORWARD -> sessionCallback.onFastForward()
      KeyEvent.KEYCODE_MEDIA_REWIND -> sessionCallback.onRewind()
    }
  }

  private fun emitMediaSessionAction(action: String, configure: (WritableMap.() -> Unit)? = null) {
    try {
      if (!reactContext.hasActiveReactInstance()) return
      val payload = Arguments.createMap().apply {
        putString("action", action)
        configure?.invoke(this)
      }
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(EVENT_MEDIA_SESSION_ACTION, payload)
    } catch (_: Exception) {
      // Ignore bridge emit errors safely
    }
  }

  private fun emitAudioDuckEvent(ducked: Boolean) {
    try {
      if (!reactContext.hasActiveReactInstance()) return
      val payload = Arguments.createMap().apply {
        putBoolean("ducked", ducked)
      }
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(EVENT_MEDIA_SESSION_DUCK, payload)
    } catch (_: Exception) {
      // Ignore bridge emit errors safely
    }
  }
}
`;

      if (!fs.existsSync(mediaSessionFile) || fs.readFileSync(mediaSessionFile, 'utf8') !== mediaSessionCode) {
        fs.writeFileSync(mediaSessionFile, mediaSessionCode, 'utf8');
      }

      const moduleCode = `package com.kurotv.app

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.io.FileInputStream
import java.io.FileNotFoundException
import java.io.InputStream
import java.security.MessageDigest
import java.util.Locale

class KuroDeviceModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext),
  LifecycleEventListener,
  ActivityEventListener {

  companion object {
    private const val VOICE_INTENT_REQUEST_CODE = 42012
    @Volatile
    var pendingSearchQuery: String? = null
  }

  private var speechRecognizer: SpeechRecognizer? = null
  private var lastRmsEmitTimeMs: Long = 0L
  private var lastPartialTranscripts: List<String> = emptyList()
  private var pendingVoiceIntentPromise: Promise? = null
  private var voiceIntentStartTimeMs: Long = 0L
  private val mediaSessionManager = KuroMediaSessionManager(reactContext)

  init {
    reactContext.addLifecycleEventListener(this)
    reactContext.addActivityEventListener(this)
  }

  override fun getName(): String = "KuroDeviceModule"

  override fun onHostResume() {}

  override fun onHostPause() {
    destroySpeechRecognizerOnUiThread(emitCancelledIfActive = true)
    // Do NOT release MediaSessionCompat here: Google Assistant overlay triggers onHostPause()/onWindowFocusChanged(false)
  }

  override fun onHostDestroy() {
    destroySpeechRecognizerOnUiThread(emitCancelledIfActive = true)
    mediaSessionManager.release()
  }

  override fun invalidate() {
    reactApplicationContext.removeLifecycleEventListener(this)
    reactApplicationContext.removeActivityEventListener(this)
    destroySpeechRecognizerOnUiThread(emitCancelledIfActive = false)
    mediaSessionManager.shutdown()
    pendingVoiceIntentPromise?.let { promise ->
      val elapsed = SystemClock.uptimeMillis() - voiceIntentStartTimeMs
      val result = Arguments.createMap().apply {
        putInt("resultCode", Activity.RESULT_CANCELED)
        putArray("results", Arguments.createArray())
        putDouble("elapsedMs", elapsed.toDouble())
      }
      promise.resolve(result)
      pendingVoiceIntentPromise = null
    }
    super.invalidate()
  }

  override fun onNewIntent(intent: Intent) {}

  override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode != VOICE_INTENT_REQUEST_CODE) return
    val promise = pendingVoiceIntentPromise ?: return
    pendingVoiceIntentPromise = null
    val elapsed = (SystemClock.uptimeMillis() - voiceIntentStartTimeMs).coerceAtLeast(0L)

    val matches = data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
    val resultsArray = Arguments.createArray()
    matches?.forEach { item ->
      if (!item.isNullOrBlank()) resultsArray.pushString(item)
    }

    val payload = Arguments.createMap().apply {
      putInt("resultCode", resultCode)
      putArray("results", resultsArray)
      putDouble("elapsedMs", elapsed.toDouble())
    }
    promise.resolve(payload)
  }

  private fun hasSystemFeatureSafe(featureName: String): Boolean {
    return try {
      reactApplicationContext.packageManager?.hasSystemFeature(featureName) == true
    } catch (_: Exception) {
      false
    }
  }

  private fun isVoiceIntentSupported(): Boolean {
    return try {
      val pm = reactApplicationContext.packageManager ?: return false
      val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
      val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.resolveActivity(
          intent,
          PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_DEFAULT_ONLY.toLong())
        )
      } else {
        @Suppress("DEPRECATION")
        pm.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY)
      }
      resolved != null
    } catch (_: Exception) {
      false
    }
  }

  private fun isNativeRecognizerSupported(): Boolean {
    return try {
      SpeechRecognizer.isRecognitionAvailable(reactApplicationContext)
    } catch (_: Exception) {
      false
    }
  }

  private fun emitVoiceSearchEvent(type: String, configure: (WritableMap.() -> Unit)? = null) {
    try {
      if (!reactApplicationContext.hasActiveReactInstance()) return
      val payload = Arguments.createMap().apply {
        putString("type", type)
        configure?.invoke(this)
      }
      reactApplicationContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("onVoiceSearchEvent", payload)
    } catch (_: Exception) {
      // Ignore bridge emit errors safely
    }
  }

  private fun destroySpeechRecognizerOnUiThread(emitCancelledIfActive: Boolean = false) {
    UiThreadUtil.runOnUiThread {
      val hadActive = speechRecognizer != null
      try {
        speechRecognizer?.cancel()
        speechRecognizer?.destroy()
      } catch (_: Exception) {
        // Ignore cleanup failures
      } finally {
        speechRecognizer = null
        lastPartialTranscripts = emptyList()
      }
      if (emitCancelledIfActive && hadActive) {
        emitVoiceSearchEvent("cancelled")
      }
    }
  }

  private fun mapSpeechErrorMessage(errorCode: Int): String {
    return when (errorCode) {
      SpeechRecognizer.ERROR_AUDIO -> "Microfono non disponibile o audio non rilevato"
      SpeechRecognizer.ERROR_CLIENT -> "Errore client riconoscimento vocale"
      SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Permesso microfono richiesto per la dettatura"
      SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT ->
        "Errore di rete durante il riconoscimento vocale"
      SpeechRecognizer.ERROR_NO_MATCH -> "Nessun risultato riconosciuto, riprova"
      SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "Servizio vocale occupato, riprova tra poco"
      SpeechRecognizer.ERROR_SERVER -> "Servizio vocale momentaneamente non disponibile"
      SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "Tempo scaduto, non ho sentito alcuna voce"
      else -> "Errore riconoscimento vocale (codice $errorCode)"
    }
  }

  private fun resolvePlatformInfoValues(): Map<String, Any> {
    val manufacturer = (Build.MANUFACTURER ?: "").trim()
    val brand = (Build.BRAND ?: "").trim()
    val model = (Build.MODEL ?: "").trim()
    val isFireTvFeature = hasSystemFeatureSafe("amazon.hardware.fire_tv")
    val isLeanback = hasSystemFeatureSafe(PackageManager.FEATURE_LEANBACK)
    val isAmazonFireModel =
      manufacturer.equals("Amazon", ignoreCase = true) &&
        (model.startsWith("AFT", ignoreCase = true) || model.contains("Fire", ignoreCase = true))
    val isFireTv = isFireTvFeature || isAmazonFireModel
    val platform = if (isFireTv) "fire-tv" else "android-tv"

    return mapOf(
      "manufacturer" to manufacturer,
      "brand" to brand,
      "model" to model,
      "isFireTv" to isFireTv,
      "isLeanback" to isLeanback,
      "deviceType" to "tv",
      "platform" to platform
    )
  }

  private fun openInputStreamForUri(fileUri: String): InputStream {
    val trimmed = fileUri.trim()
    if (trimmed.isEmpty()) {
      throw IllegalArgumentException("Empty file URI")
    }
    if (trimmed.startsWith("content://", ignoreCase = true)) {
      val uri = Uri.parse(trimmed)
      return reactApplicationContext.contentResolver.openInputStream(uri)
        ?: throw FileNotFoundException("Unable to open content URI: $trimmed")
    }
    val filePath = if (trimmed.startsWith("file://", ignoreCase = true)) {
      Uri.parse(trimmed).path ?: trimmed.substring(7)
    } else {
      trimmed
    }
    val file = File(filePath)
    if (!file.exists() || !file.isFile) {
      throw FileNotFoundException("File not found: $filePath")
    }
    return FileInputStream(file)
  }

  override fun getConstants(): MutableMap<String, Any> {
    val constants = mutableMapOf<String, Any>()
    val abis = Build.SUPPORTED_ABIS ?: arrayOf<String>()
    val intentSupported = isVoiceIntentSupported()
    val recognizerSupported = isNativeRecognizerSupported()
    constants["supportedAbis"] = abis.toList()
    constants["devicePlatformInfo"] = resolvePlatformInfoValues()
    constants["voiceSearchSupport"] = mapOf(
      "available" to (intentSupported || recognizerSupported),
      "intentSupported" to intentSupported,
      "recognizerSupported" to recognizerSupported,
      "defaultLocale" to Locale.getDefault().toLanguageTag()
    )
    constants["mediaSessionSupported"] = true
    return constants
  }

  private fun ReadableMap?.readString(key: String): String {
    if (this == null || !hasKey(key) || isNull(key)) return ""
    return try {
      if (getType(key) == ReadableType.String) getString(key)?.trim() ?: "" else ""
    } catch (_: Exception) {
      ""
    }
  }

  private fun ReadableMap?.readInt(key: String, defaultValue: Int = 0): Int {
    if (this == null || !hasKey(key) || isNull(key)) return defaultValue
    return try {
      if (getType(key) == ReadableType.Number) getDouble(key).toInt() else defaultValue
    } catch (_: Exception) {
      defaultValue
    }
  }

  private fun ReadableMap?.readLong(key: String, defaultValue: Long = 0L): Long {
    if (this == null || !hasKey(key) || isNull(key)) return defaultValue
    return try {
      if (getType(key) == ReadableType.Number) getDouble(key).toLong() else defaultValue
    } catch (_: Exception) {
      defaultValue
    }
  }

  private fun ReadableMap?.readFloat(key: String, defaultValue: Float = 1.0f): Float {
    if (this == null || !hasKey(key) || isNull(key)) return defaultValue
    return try {
      if (getType(key) == ReadableType.Number) getDouble(key).toFloat() else defaultValue
    } catch (_: Exception) {
      defaultValue
    }
  }

  private fun ReadableMap?.readBoolean(key: String, defaultValue: Boolean = false): Boolean {
    if (this == null || !hasKey(key) || isNull(key)) return defaultValue
    return try {
      if (getType(key) == ReadableType.Boolean) getBoolean(key) else defaultValue
    } catch (_: Exception) {
      defaultValue
    }
  }

  @ReactMethod
  fun startOrUpdateMediaSessionMetadata(metadata: ReadableMap?, promise: Promise) {
    try {
      val payload = KuroMediaMetadataPayload(
        title = metadata.readString("title"),
        episodeTitle = metadata.readString("episodeTitle"),
        animeTitle = metadata.readString("animeTitle"),
        episodeNumber = metadata.readInt("episodeNumber", 0),
        totalEpisodes = metadata.readInt("totalEpisodes", 0),
        durationMs = metadata.readLong("durationMs", 0L).coerceAtLeast(0L),
        artworkUrl = metadata.readString("artworkUrl"),
        canSkipNext = metadata.readBoolean("canSkipNext", false),
        canSkipPrevious = metadata.readBoolean("canSkipPrevious", false)
      )
      mediaSessionManager.startOrUpdateMetadata(payload)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("MEDIA_SESSION_METADATA_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun updateMediaSessionPlaybackState(state: ReadableMap?, promise: Promise) {
    try {
      val payload = KuroMediaPlaybackStatePayload(
        state = state.readString("state").ifBlank { "paused" },
        positionMs = state.readLong("positionMs", 0L).coerceAtLeast(0L),
        bufferedPositionMs = state.readLong("bufferedPositionMs", 0L).coerceAtLeast(0L),
        playbackSpeed = state.readFloat("playbackSpeed", 1.0f),
        canSkipNext = state.readBoolean("canSkipNext", false),
        canSkipPrevious = state.readBoolean("canSkipPrevious", false)
      )
      mediaSessionManager.updatePlaybackState(payload)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("MEDIA_SESSION_STATE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun releaseMediaSession(promise: Promise) {
    try {
      mediaSessionManager.release()
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("MEDIA_SESSION_RELEASE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun addListener(eventName: String?) {
    // Required stub for React Native EventEmitter compatibility
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required stub for React Native EventEmitter compatibility
  }

  @ReactMethod
  fun consumePendingSearchQuery(promise: Promise) {
    val query = pendingSearchQuery
    pendingSearchQuery = null
    promise.resolve(query)
  }

  @ReactMethod
  fun isVoiceSearchAvailable(promise: Promise) {
    try {
      val intentSupported = isVoiceIntentSupported()
      val recognizerSupported = isNativeRecognizerSupported()
      val map = Arguments.createMap().apply {
        putBoolean("available", intentSupported || recognizerSupported)
        putBoolean("intentSupported", intentSupported)
        putBoolean("recognizerSupported", recognizerSupported)
        putString("defaultLocale", Locale.getDefault().toLanguageTag())
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("VOICE_CHECK_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun launchVoiceSearchIntent(locale: String?, prompt: String?, maxResults: Int, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("VOICE_NO_ACTIVITY", "Activity corrente non disponibile")
      return
    }

    val targetLocale = locale?.trim().takeIf { !it.isNullOrEmpty() } ?: "it-IT"
    val safeMax = if (maxResults > 0) maxResults else 5

    // Unblock any stale pending promise instead of locking future voice calls
    pendingVoiceIntentPromise?.let { stale ->
      val staleResult = Arguments.createMap().apply {
        putInt("resultCode", Activity.RESULT_CANCELED)
        putArray("results", Arguments.createArray())
        putDouble("elapsedMs", 0.0)
      }
      stale.resolve(staleResult)
      pendingVoiceIntentPromise = null
    }

    val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
      putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
      putExtra(RecognizerIntent.EXTRA_LANGUAGE, targetLocale)
      putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, targetLocale)
      putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, reactApplicationContext.packageName)
      putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
      putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, safeMax)
      if (!prompt.isNullOrBlank()) {
        putExtra(RecognizerIntent.EXTRA_PROMPT, prompt)
      }
    }

    destroySpeechRecognizerOnUiThread(emitCancelledIfActive = false)

    try {
      pendingVoiceIntentPromise = promise
      voiceIntentStartTimeMs = SystemClock.uptimeMillis()
      activity.startActivityForResult(intent, VOICE_INTENT_REQUEST_CODE)
    } catch (e: Exception) {
      pendingVoiceIntentPromise = null
      promise.reject("VOICE_INTENT_ERROR", e.message ?: "Impossibile avviare la dettatura vocale", e)
    }
  }

  @ReactMethod
  fun startVoiceListening(locale: String?, promise: Promise) {
    val permissionState = ContextCompat.checkSelfPermission(
      reactApplicationContext,
      Manifest.permission.RECORD_AUDIO
    )
    if (permissionState != PackageManager.PERMISSION_GRANTED) {
      promise.reject("VOICE_PERMISSION_DENIED", "Permesso RECORD_AUDIO non concesso")
      return
    }

    val targetLocale = locale?.trim().takeIf { !it.isNullOrEmpty() } ?: "it-IT"
    UiThreadUtil.runOnUiThread {
      try {
        if (!isNativeRecognizerSupported()) {
          promise.reject("VOICE_UNAVAILABLE", "SpeechRecognizer non disponibile su questo dispositivo")
          return@runOnUiThread
        }

        try {
          speechRecognizer?.cancel()
          speechRecognizer?.destroy()
        } catch (_: Exception) {
          // Ignore previous instance cleanup failure
        }

        val recognizer = SpeechRecognizer.createSpeechRecognizer(reactApplicationContext)
        speechRecognizer = recognizer
        lastRmsEmitTimeMs = 0L
        lastPartialTranscripts = emptyList()

        recognizer.setRecognitionListener(object : RecognitionListener {
          override fun onReadyForSpeech(params: Bundle?) {
            if (speechRecognizer !== recognizer) return
            emitVoiceSearchEvent("ready")
          }

          override fun onBeginningOfSpeech() {
            if (speechRecognizer !== recognizer) return
            emitVoiceSearchEvent("speechStart")
          }

          override fun onRmsChanged(rmsdB: Float) {
            if (speechRecognizer !== recognizer) return
            val now = SystemClock.uptimeMillis()
            if (now - lastRmsEmitTimeMs < 60L) return
            lastRmsEmitTimeMs = now
            emitVoiceSearchEvent("rms") {
              putDouble("rms", rmsdB.toDouble())
            }
          }

          override fun onBufferReceived(buffer: ByteArray?) {}

          override fun onEndOfSpeech() {
            if (speechRecognizer !== recognizer) return
            emitVoiceSearchEvent("speechEnd")
          }

          override fun onError(error: Int) {
            if (speechRecognizer !== recognizer) return
            if ((error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) &&
              lastPartialTranscripts.isNotEmpty()
            ) {
              val arr = Arguments.createArray()
              lastPartialTranscripts.forEach { arr.pushString(it) }
              emitVoiceSearchEvent("result") {
                putArray("results", arr)
              }
              destroySpeechRecognizerOnUiThread(emitCancelledIfActive = false)
              return
            }
            val message = mapSpeechErrorMessage(error)
            emitVoiceSearchEvent("error") {
              putInt("code", error)
              putString("message", message)
            }
            destroySpeechRecognizerOnUiThread(emitCancelledIfActive = false)
          }

          override fun onResults(results: Bundle?) {
            if (speechRecognizer !== recognizer) return
            val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
              ?.filter { !it.isNullOrBlank() }
              .orEmpty()
            val finalMatches = if (matches.isNotEmpty()) matches else lastPartialTranscripts
            val arr = Arguments.createArray()
            finalMatches.forEach { item -> arr.pushString(item) }
            emitVoiceSearchEvent("result") {
              putArray("results", arr)
            }
            destroySpeechRecognizerOnUiThread(emitCancelledIfActive = false)
          }

          override fun onPartialResults(partialResults: Bundle?) {
            if (speechRecognizer !== recognizer) return
            val matches = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
              ?.filter { !it.isNullOrBlank() }
              .orEmpty()
            if (matches.isNotEmpty()) {
              lastPartialTranscripts = matches
            }
            val arr = Arguments.createArray()
            matches.forEach { item -> arr.pushString(item) }
            emitVoiceSearchEvent("partial") {
              putArray("results", arr)
            }
          }

          override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
          putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
          putExtra(RecognizerIntent.EXTRA_LANGUAGE, targetLocale)
          putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, targetLocale)
          putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
          putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
          putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, reactApplicationContext.packageName)
        }

        recognizer.startListening(intent)
        promise.resolve(true)
      } catch (e: Exception) {
        destroySpeechRecognizerOnUiThread(emitCancelledIfActive = false)
        promise.reject("VOICE_START_ERROR", e.message ?: "Impossibile avviare il riconoscimento vocale", e)
      }
    }
  }

  @ReactMethod
  fun stopVoiceListening(promise: Promise) {
    UiThreadUtil.runOnUiThread {
      try {
        speechRecognizer?.stopListening()
        promise.resolve(true)
      } catch (e: Exception) {
        promise.reject("VOICE_STOP_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun cancelVoiceListening(promise: Promise) {
    UiThreadUtil.runOnUiThread {
      try {
        speechRecognizer?.cancel()
        speechRecognizer?.destroy()
      } catch (_: Exception) {
        // Ignore cancel failure
      } finally {
        speechRecognizer = null
        lastPartialTranscripts = emptyList()
      }
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun getSupportedAbis(promise: Promise) {
    try {
      val abis = Build.SUPPORTED_ABIS ?: arrayOf<String>()
      val array = Arguments.createArray()
      for (abi in abis) {
        array.pushString(abi)
      }
      promise.resolve(array)
    } catch (e: Exception) {
      promise.reject("ABI_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun getDevicePlatformInfo(promise: Promise) {
    try {
      val info = resolvePlatformInfoValues()
      val map = Arguments.createMap()
      map.putString("manufacturer", info["manufacturer"] as String)
      map.putString("brand", info["brand"] as String)
      map.putString("model", info["model"] as String)
      map.putBoolean("isFireTv", info["isFireTv"] as Boolean)
      map.putBoolean("isLeanback", info["isLeanback"] as Boolean)
      map.putString("deviceType", info["deviceType"] as String)
      map.putString("platform", info["platform"] as String)
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("DEVICE_INFO_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun computeFileSha256(fileUri: String?, promise: Promise) {
    if (fileUri.isNullOrBlank()) {
      promise.reject("SHA256_INVALID_URI", "File URI is empty")
      return
    }
    Thread {
      try {
        val digest = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(65536) // 64 KB streaming buffer to avoid OOM on Fire TV
        openInputStreamForUri(fileUri).use { input ->
          var bytesRead = input.read(buffer)
          while (bytesRead != -1) {
            if (bytesRead > 0) {
              digest.update(buffer, 0, bytesRead)
            }
            bytesRead = input.read(buffer)
          }
        }
        val hashBytes = digest.digest()
        val hex = StringBuilder(hashBytes.size * 2)
        for (b in hashBytes) {
          val v = b.toInt() and 0xff
          if (v < 16) hex.append('0')
          hex.append(Integer.toHexString(v))
        }
        promise.resolve(hex.toString())
      } catch (e: Exception) {
        promise.reject("SHA256_ERROR", e.message ?: "Failed to compute SHA-256", e)
      }
    }.start()
  }
}
`;
      if (!fs.existsSync(moduleFile) || fs.readFileSync(moduleFile, 'utf8') !== moduleCode) {
        fs.writeFileSync(moduleFile, moduleCode, 'utf8');
      }

      if (!fs.existsSync(packageFile)) {
        const packageCode = `package com.kurotv.app

import android.view.View
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class KuroDevicePackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
    return listOf(KuroDeviceModule(reactContext))
  }

  @Deprecated("Deprecated in Java")
  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<View, *>> {
    return emptyList()
  }
}
`;
        fs.writeFileSync(packageFile, packageCode, 'utf8');
      }
    } catch (e) {
      // Non-fatal if filesystem write cannot complete during plugin run
    }

    return modConfig;
  });

  return config;
}

module.exports = withTVOrientation;

