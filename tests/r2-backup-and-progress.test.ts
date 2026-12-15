import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

describe('Cloudflare R2 OTA Progress Bar & Secure Secrets Backup Pipeline', () => {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const rootDir = path.resolve(__dirname, '..');

  const uploadR2ScriptPath = path.join(rootDir, 'scripts/upload-r2.mjs');
  const backupScriptPath = path.join(rootDir, 'scripts/backup-secrets-r2.sh');
  const buildReleaseScriptPath = path.join(rootDir, 'scripts/build-release.sh');
  const workerIndexPath = path.join(rootDir, 'workers/kuro-tv/src/index.ts');
  const keystorePath = path.join(rootDir, 'credentials/kurotv-release.keystore');
  const envExamplePath = path.join(rootDir, '.env.example');

  describe('1. scripts/upload-r2.mjs Progress Bar & Dual-Authentication Contract', () => {
    it('should verify upload-r2.mjs exists and contains interactive progress bar logic', () => {
      assert.ok(fs.existsSync(uploadR2ScriptPath), 'scripts/upload-r2.mjs must exist');
      const content = fs.readFileSync(uploadR2ScriptPath, 'utf8');

      // Must have renderProgressBar with block characters, speed, and ETA
      assert.ok(content.includes('function renderProgressBar'), 'upload-r2.mjs must define renderProgressBar');
      assert.ok(content.includes("'█'.repeat(filledLength)"), 'Must use unicode filled bar characters');
      assert.ok(content.includes("'░'.repeat(emptyLength)"), 'Must use unicode empty bar characters');
      assert.ok(content.includes('formatBytes(speed)'), 'Must calculate and format transfer speed');
      assert.ok(content.includes('ETA:'), 'Must calculate remaining time ETA');
      assert.ok(content.includes('\\r'), 'Must update terminal progress in-place using carriage return');
    });

    it('should verify upload-r2.mjs supports both Cloudflare API v4 and S3 SDK', () => {
      const content = fs.readFileSync(uploadR2ScriptPath, 'utf8');

      // Cloudflare API v4 PUT endpoint
      assert.ok(
        content.includes('api.cloudflare.com/client/v4/accounts/'),
        'Must support direct Cloudflare REST API v4 PUT'
      );
      assert.ok(
        content.includes('CLOUDFLARE_API_TOKEN'),
        'Must support authentication via CLOUDFLARE_API_TOKEN'
      );

      // S3 API client support
      assert.ok(
        content.includes('@aws-sdk/client-s3'),
        'Must support AWS S3 Client fallback'
      );
      assert.ok(
        content.includes('R2_ACCESS_KEY_ID') && content.includes('R2_SECRET_ACCESS_KEY'),
        'Must support R2 S3 access keys'
      );
    });

    it('should correctly detect content types for APK, manifest, and encrypted backup files', () => {
      const content = fs.readFileSync(uploadR2ScriptPath, 'utf8');

      assert.ok(content.includes('application/vnd.android.package-archive'), 'Must map .apk to Android package archive');
      assert.ok(content.includes('application/json'), 'Must map .json to application/json');
      assert.ok(content.includes('application/octet-stream'), 'Must map .enc to binary stream');
      assert.ok(content.includes('application/gzip'), 'Must map .tar.gz to application/gzip');
    });
  });

  describe('2. scripts/backup-secrets-r2.sh Security & Backup Automation', () => {
    it('should verify backup-secrets-r2.sh exists and is executable', () => {
      assert.ok(fs.existsSync(backupScriptPath), 'scripts/backup-secrets-r2.sh must exist');
      const stats = fs.statSync(backupScriptPath);
      const isExecutable = Boolean(stats.mode & 0o111);
      assert.ok(isExecutable, 'scripts/backup-secrets-r2.sh must have executable bit set');
    });

    it('should verify backup-secrets-r2.sh provides complete help message', () => {
      const output = execSync(`bash "${backupScriptPath}" --help`, { encoding: 'utf8' });
      assert.ok(output.includes('KuroTV - Cloudflare R2 Secure Secrets Backup Tool'), 'Help must show banner');
      assert.ok(output.includes('--bucket'), 'Help must explain --bucket option');
      assert.ok(output.includes('--passphrase'), 'Help must explain --passphrase option');
      assert.ok(output.includes('AES-256'), 'Help must document AES-256 encryption');
    });

    it('should verify release keystore exists in repository', () => {
      assert.ok(fs.existsSync(keystorePath), 'Permanent release keystore must exist in credentials/');
      const stats = fs.statSync(keystorePath);
      assert.ok(stats.size > 2000, 'Keystore must be a valid binary file');
    });

    it('should verify OpenSSL AES-256-CBC PBKDF2 roundtrip encryption works as expected by backup script', () => {
      const testSecret = 'KEYSTORE_PASSWORD=kurotv_release_2026_secret\nTOKEN=secure_token_123\n';
      const tmpPlain = path.join(rootDir, 'dist/test-plain.txt');
      const tmpEnc = path.join(rootDir, 'dist/test-enc.bin');
      const tmpDec = path.join(rootDir, 'dist/test-dec.txt');

      fs.mkdirSync(path.join(rootDir, 'dist'), { recursive: true });
      fs.writeFileSync(tmpPlain, testSecret);

      try {
        // Encrypt with same parameters as backup-secrets-r2.sh
        execSync(`openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt -in "${tmpPlain}" -out "${tmpEnc}" -pass pass:unit-test-passphrase-999`);
        assert.ok(fs.existsSync(tmpEnc), 'Encrypted ciphertext must be generated');

        // Decrypt
        execSync(`openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -in "${tmpEnc}" -out "${tmpDec}" -pass pass:unit-test-passphrase-999`);
        const decrypted = fs.readFileSync(tmpDec, 'utf8');
        assert.strictEqual(decrypted, testSecret, 'Decrypted plaintext must exactly match original secret payload');
      } finally {
        fs.rmSync(tmpPlain, { force: true });
        fs.rmSync(tmpEnc, { force: true });
        fs.rmSync(tmpDec, { force: true });
      }
    });

    it('should verify backup-secrets-r2.sh executes in --dry-run mode with encryption and reports all components under tv/secure-backups/', () => {
      const output = execSync(
        `bash "${backupScriptPath}" --dry-run --passphrase "test-unit-passphrase-99" --yes`,
        { encoding: 'utf8' }
      );
      assert.ok(output.includes('tv/secure-backups/kurotv-release.keystore.enc'), 'Must prepare encrypted keystore under tv/secure-backups/');
      assert.ok(output.includes('tv/secure-backups/signing-credentials.txt.enc'), 'Must prepare encrypted signing credentials under tv/secure-backups/');
      assert.ok(output.includes('tv/secure-backups/.env.enc'), 'Must prepare encrypted env under tv/secure-backups/');
      assert.ok(output.includes('tv/secure-backups/kurotv-secrets-backup-latest.tar.gz.enc'), 'Must prepare encrypted bundle under tv/secure-backups/');
      assert.ok(output.includes('tv/secure-backups/HOW-TO-RESTORE.txt'), 'Must prepare plain restore guide under tv/secure-backups/');
      assert.ok(output.includes('[DRY-RUN] Verifica e cifratura locale completate con successo!'), 'Must succeed in dry run');
    });

    it('should verify backup-secrets-r2.sh executes in --dry-run mode with --no-encrypt under tv/secure-backups/', () => {
      const output = execSync(
        `bash "${backupScriptPath}" --dry-run --no-encrypt --yes`,
        { encoding: 'utf8' }
      );
      assert.ok(output.includes('tv/secure-backups/kurotv-release.keystore'), 'Must prepare plain keystore under tv/secure-backups/');
      assert.ok(output.includes('tv/secure-backups/signing-credentials.txt'), 'Must prepare plain credentials under tv/secure-backups/');
      assert.ok(output.includes('tv/secure-backups/kurotv-secrets-backup-latest.tar.gz'), 'Must prepare plain bundle under tv/secure-backups/');
      assert.ok(output.includes('[DRY-RUN] Verifica e cifratura locale completate con successo!'), 'Must succeed in dry run');
    });
  });

  describe('3. scripts/build-release.sh Integration', () => {
    it('should verify build-release.sh uses upload-r2.mjs with live progress bar for split-only Cloudflare R2 uploads', () => {
      const scriptContent = fs.readFileSync(buildReleaseScriptPath, 'utf8');

      // Private bucket upload helper must invoke upload-r2.mjs
      assert.ok(
        scriptContent.includes('node "${ROOT_DIR}/scripts/upload-r2.mjs" "${R2_PRIVATE_BUCKET_NAME}" "${key}"'),
        'build-release.sh upload_r2 helper must invoke upload-r2.mjs against R2_PRIVATE_BUCKET_NAME'
      );
      assert.ok(
        scriptContent.includes('SUPPORTED_ABIS=("arm64-v8a" "armeabi-v7a" "x86_64")') &&
          scriptContent.includes('upload_r2 "tv/latest-${abi}.apk"'),
        'build-release.sh must upload split APKs via upload_r2 for tv/latest-${abi}.apk'
      );
      assert.ok(
        scriptContent.includes('upload_r2 "tv/manifest.json"'),
        'build-release.sh must invoke upload_r2 for private bucket tv/manifest.json'
      );
      assert.ok(
        !scriptContent.includes('"tv/latest.apk"') && !scriptContent.includes('R2_BUCKET_NAME'),
        'build-release.sh must not upload obsolete universal or legacy bucket artifacts'
      );

      // Must include backup prompt step scoped to tv/secure-backups
      assert.ok(
        scriptContent.includes('backup-secrets-r2.sh') &&
          scriptContent.includes('tv/secure-backups'),
        'build-release.sh must offer the secure cloud secrets backup step under tv/secure-backups'
      );
    });
  });

  describe('4. Worker Isolation & Access Protection', () => {
    it('should verify workers/kuro-tv/src/index.ts strictly whitelists APK assets with regex and blocks non-APK assets', () => {
      const workerContent = fs.readFileSync(workerIndexPath, 'utf8');

      assert.ok(
        workerContent.includes("SAFE_APK_REGEX") && workerContent.includes(".apk"),
        'Worker must strictly check that downloaded keys match SAFE_APK_REGEX ending with .apk'
      );
      assert.ok(
        workerContent.includes("status: 403"),
        'Worker must return 403 Forbidden when unauthorized files are requested'
      );
    });

    it('should verify .env.example documents the backup variables', () => {
      const exampleContent = fs.readFileSync(envExamplePath, 'utf8');

      assert.ok(
        exampleContent.includes('R2_BACKUP_BUCKET_NAME'),
        '.env.example must document R2_BACKUP_BUCKET_NAME'
      );
      assert.ok(
        exampleContent.includes('BACKUP_ENCRYPTION_PASSPHRASE'),
        '.env.example must document BACKUP_ENCRYPTION_PASSPHRASE'
      );
    });
  });
});
