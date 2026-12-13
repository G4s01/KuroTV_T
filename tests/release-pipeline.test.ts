import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

describe('Release Pipeline & Compilation Data Contract', () => {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const rootDir = path.resolve(__dirname, '..');
  const appJsonPath = path.join(rootDir, 'app.json');
  const packageJsonPath = path.join(rootDir, 'package.json');
  const buildReleaseScriptPath = path.join(rootDir, 'scripts/build-release.sh');
  const metadataJsonPath = path.join(rootDir, 'android/app/build/outputs/apk/release/output-metadata.json');

  it('should have app.json and package.json synchronized with valid SemVer and versionCode', () => {
    assert.ok(fs.existsSync(appJsonPath), 'app.json must exist');
    assert.ok(fs.existsSync(packageJsonPath), 'package.json must exist');

    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

    assert.ok(appJson.expo.version, 'app.json must have expo.version');
    assert.ok(appJson.expo.android?.versionCode, 'app.json must have expo.android.versionCode');
    assert.strictEqual(appJson.expo.version, packageJson.version, 'app.json and package.json versions must match');
    assert.ok(typeof appJson.expo.android.versionCode === 'number', 'versionCode must be a number');
    assert.ok(appJson.expo.android.versionCode >= 1, 'versionCode must be >= 1');
  });

  it('should enforce prebuild synchronization, metadata verification and safe git/changelog operations in build-release.sh', () => {
    assert.ok(fs.existsSync(buildReleaseScriptPath), 'scripts/build-release.sh must exist');
    const scriptContent = fs.readFileSync(buildReleaseScriptPath, 'utf8');

    // 1. Must read from app.json
    assert.ok(
      scriptContent.includes("require('./app.json').expo.version") &&
      scriptContent.includes("require('./app.json').expo.android.versionCode"),
      'build-release.sh must read version and versionCode from app.json'
    );

    // 2. Must run expo prebuild --no-clean --no-install when android directory exists
    assert.ok(
      scriptContent.includes('npx expo prebuild --platform android --no-clean --no-install'),
      'build-release.sh must sync native files using npx expo prebuild --platform android --no-clean --no-install'
    );

    // 3. Must verify APK metadata after build
    assert.ok(
      scriptContent.includes('output-metadata.json') &&
      scriptContent.includes('aapt'),
      'build-release.sh must verify compiled APK metadata with output-metadata.json and aapt'
    );

    // 4. Must clean previous APK outputs before compilation
    assert.ok(
      scriptContent.includes('rm -f "${APK_OUTPUT_DIR}"/*.apk'),
      'build-release.sh must clean previous APKs to prevent stale artifact publishing'
    );

    // 5. Must stage all local source changes, handle clean working tree and duplicate git tags safely (Option 0 support)
    assert.ok(
      scriptContent.includes('git add -A'),
      'build-release.sh must stage all local source changes (git add -A) before committing'
    );
    assert.ok(
      scriptContent.includes('git diff --staged --quiet'),
      'build-release.sh must check for staged changes before committing'
    );
    assert.ok(
      scriptContent.includes('git rev-parse "${TAG_NAME}"'),
      'build-release.sh must check if tag already exists before tagging'
    );
    assert.ok(
      scriptContent.includes('git push origin "${CURRENT_BRANCH}" --progress') &&
        !scriptContent.includes('git push origin HEAD --progress || true'),
      'build-release.sh must push the active branch to origin without swallowing failures'
    );
    assert.ok(
      scriptContent.includes('--skip-build') && scriptContent.includes('SKIP_BUILD=1'),
      'build-release.sh must support --skip-build to reuse existing APKs'
    );
    assert.ok(
      scriptContent.includes('COMMIT_CONFIRM') && scriptContent.includes('COMMIT_CONFIRM="${COMMIT_CONFIRM:-y}"'),
      'build-release.sh must prompt explicitly for local commit with default y'
    );
    assert.ok(
      scriptContent.includes('gh release delete "${TAG_NAME}" --yes') &&
        scriptContent.includes('gh release edit "${TAG_NAME}"') &&
        scriptContent.includes('gh release delete-asset "${TAG_NAME}"'),
      'build-release.sh must refresh existing GitHub release date/notes and prune obsolete build assets'
    );

    // 6. Must pass parameters safely to node for changelog updates without bash parameter expansion conflicts
    assert.ok(
      scriptContent.includes('process.argv[1]') &&
      scriptContent.includes('process.argv[2]') &&
      scriptContent.includes('process.argv[3]'),
      'build-release.sh must pass changelog arguments via process.argv in single quotes'
    );
  });

  it('should verify that compiled APK output-metadata.json has valid structure and matches when built for current app.json', () => {
    if (!fs.existsSync(metadataJsonPath)) {
      // If no APK has been built yet in CI, skip this check
      return;
    }

    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    const metadata = JSON.parse(fs.readFileSync(metadataJsonPath, 'utf8'));

    const element = metadata.elements?.[0];
    assert.ok(element, 'output-metadata.json must contain elements');
    assert.ok(typeof element.versionCode === 'number', 'output-metadata.json versionCode must be a number');
    assert.ok(typeof element.versionName === 'string', 'output-metadata.json versionName must be a string');

    if (element.versionName === appJson.expo.version) {
      assert.strictEqual(
        element.versionCode,
        appJson.expo.android.versionCode,
        'Compiled APK versionCode must match app.json expo.android.versionCode'
      );
    }
  });

  it('should verify binary APK badging if aapt is available and APK is built for current version', () => {
    const apkPath = path.join(rootDir, 'android/app/build/outputs/apk/release/app-release.apk');
    if (!fs.existsSync(apkPath)) {
      return;
    }

    let aaptAvailable = false;
    try {
      execSync('which aapt', { stdio: 'ignore' });
      aaptAvailable = true;
    } catch {
      aaptAvailable = false;
    }

    if (!aaptAvailable) {
      return;
    }

    const badgingOutput = execSync(`aapt dump badging "${apkPath}"`, { encoding: 'utf8' });
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));

    const vNameMatch = badgingOutput.match(/versionName='([^']+)'/);
    const vCodeMatch = badgingOutput.match(/versionCode='([^']+)'/);

    assert.ok(vNameMatch, 'aapt badging must have versionName');
    assert.ok(vCodeMatch, 'aapt badging must have versionCode');

    if (vNameMatch[1] === appJson.expo.version) {
      assert.strictEqual(vCodeMatch[1], String(appJson.expo.android.versionCode), 'aapt versionCode must match app.json');
    }
  });
});
