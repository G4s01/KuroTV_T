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
    if (!contents.includes('import android.view.KeyEvent')) {
      contents = contents.replace(
        'import android.os.Bundle',
        'import android.os.Bundle\nimport android.view.KeyEvent'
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

    const customMethodsBlock = `  private fun resolveCurrentReactContext(): ReactContext? {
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

    if (!contents.includes('dispatchKeyEvent')) {
      contents = contents.replace('class MainActivity : ReactActivity() {', `class MainActivity : ReactActivity() {\n${customMethodsBlock}`);
    } else if (!contents.includes('KEYCODE_ASSIST') || !contents.includes('handleSearchIntent')) {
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

  // 5. Register KuroDevicePackage in MainApplication for native ABI, SHA-256 & voice detection
  config = withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes('KuroDevicePackage()') && contents.includes('PackageList(this).packages.apply {')) {
      contents = contents.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n          add(KuroDevicePackage())'
      );
      modConfig.modResults.contents = contents;
    }

    try {
      const packageDir = path.dirname(modConfig.modResults.path);
      const moduleFile = path.join(packageDir, 'KuroDeviceModule.kt');
      const packageFile = path.join(packageDir, 'KuroDevicePackage.kt');

      if (
        !fs.existsSync(moduleFile) ||
        !fs.readFileSync(moduleFile, 'utf8').includes('launchVoiceSearchIntent')
      ) {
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

  init {
    reactContext.addLifecycleEventListener(this)
    reactContext.addActivityEventListener(this)
  }

  override fun getName(): String = "KuroDeviceModule"

  override fun onHostResume() {}

  override fun onHostPause() {
    destroySpeechRecognizerOnUiThread(emitCancelledIfActive = true)
  }

  override fun onHostDestroy() {
    destroySpeechRecognizerOnUiThread(emitCancelledIfActive = true)
  }

  override fun invalidate() {
    reactApplicationContext.removeLifecycleEventListener(this)
    reactApplicationContext.removeActivityEventListener(this)
    destroySpeechRecognizerOnUiThread(emitCancelledIfActive = false)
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
    return constants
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
            emitVoiceSearchEvent("ready")
          }

          override fun onBeginningOfSpeech() {
            emitVoiceSearchEvent("speechStart")
          }

          override fun onRmsChanged(rmsdB: Float) {
            val now = SystemClock.uptimeMillis()
            if (now - lastRmsEmitTimeMs < 60L) return
            lastRmsEmitTimeMs = now
            emitVoiceSearchEvent("rms") {
              putDouble("rms", rmsdB.toDouble())
            }
          }

          override fun onBufferReceived(buffer: ByteArray?) {}

          override fun onEndOfSpeech() {
            emitVoiceSearchEvent("speechEnd")
          }

          override fun onError(error: Int) {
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

