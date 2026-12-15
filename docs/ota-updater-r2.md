# 🚀 In-App OTA Updater, Cloudflare Worker `kuro-tv` & Private R2

Questo documento descrive il sistema di aggiornamento automatico over-the-air (OTA) integrato in **KuroTV**, il passaggio da bucket pubblico a **bucket privato protetto da Cloudflare Worker (`kuro-tv`)**, il formato del manifesto, l'autenticazione tramite token segreto e la pipeline automatizzata dello script `build-release.sh`.

---

## 🏗️ 1. Architettura dell'Updater

L'applicazione include un sistema di aggiornamento autonomo e sicuro:

```mermaid
sequenceDiagram
    autonumber
    participant TV as KuroTV (Android TV Client)
    participant W as Cloudflare Worker (kuro-tv)
    participant R2 as Private R2 Bucket (kuro-tv)
    participant OS as Android Package Installer

    TV->>W: GET /tv/manifest.json?_t=... (Header: X-OTA-Token / Bearer o ?token=...)
    Note over W: Validazione timing-safe del token (KURO-TV_SECRET_TOKEN / OTA_SECRET_TOKEN)
    alt Token non valido o assente
        W-->>TV: 401 Unauthorized
    else Token valido
        W->>R2: get('tv/manifest.json')
        R2-->>W: stream manifest
        W-->>TV: 200 OK (UpdateManifest JSON con apkUrl protetta)
    end
    Note over TV: Confronto SemVer: remote.version > local.version ?
    alt Aggiornamento Disponibile
        TV->>TV: Mostra UpdateModal (Changelog + Barra Download)
        TV->>W: GET /tv/latest-<abi>.apk?token=... (con supporto HTTP Range)
        W->>R2: get('tv/latest-<abi>.apk', { range })
        R2-->>W: stream binario APK
        W-->>TV: Stream binario APK (200 OK / 206 Partial Content) salvato in cache/
        TV->>TV: Verifica SHA-256 streaming 64KB (KuroDeviceModule.computeFileSha256)
        TV->>OS: Intent ACTION_VIEW (application/vnd.android.package-archive)
        OS-->>TV: Dialog di Sistema Leanback ("Vuoi installare l'aggiornamento?")
    end
```

---

## 🛡️ 2. Cloudflare Worker Unificato `kuro-tv` ([workers/kuro-tv/](../workers/kuro-tv))

Il Worker funge da reverse proxy protetto per il bucket R2 privato (`RELEASES_BUCKET` in `wrangler.jsonc`, con fallback su `R2_BUCKET`):
- **Nessun accesso pubblico diretto**: il bucket R2 non ha `r2.dev` né domini pubblici abilitati; i prefissi sensibili (come `tv/secure-backups/`, `mobile/secure-backups/`, `secure-backups/` o estensioni `.env`, `.keystore`, `.enc`) vengono bloccati con `403 Forbidden`.
- **Rotte Unificate TV/Mobile & Alias Legacy**:
  - `GET /tv/manifest.json` & `/tv/<file>.apk`: chiavi R2 isolate sotto `tv/` per **KuroTV**
  - `GET /mobile/manifest.json` & `/mobile/<file>.apk`: chiavi R2 isolate sotto `mobile/` per client mobile
  - `GET /manifest.json`, `/<file>.apk` e `/download/<file>.apk`: alias retrocompatibili dalla root che risolvono `tv/...` con fallback sui path root legacy
- **Autenticazione Multi-Canale**:
  - Header HTTP: `X-OTA-Token: <token>` oppure `Authorization: Bearer <token>`
  - Query parameter: `?token=<token>` (indispensabile per download diretti da Android Download Manager/Package Installer)
  - Risoluzione segreto lato Worker: `KURO-TV_SECRET_TOKEN` -> `KURO_TV_SECRET_TOKEN` -> `OTA_SECRET_TOKEN`
- **Comparazione Timing-Safe**: la validazione del token utilizza comparazione constant-time bit-a-bit (`timingSafeEqual` in `workers/kuro-tv/src/index.ts`) senza short-circuit su lunghezza diversa.
- **Streaming Diretto, HTTP Range Requests & Verifica SHA-256 Nativa**: i file APK vengono trasmessi in streaming chunked (`r2Object.body`) con supporto `Range: bytes=X-Y` (`206 Partial Content`). Al termine del download, il client TV esegue la verifica crittografica del digest `sha256` tramite `KuroDeviceModule.computeFileSha256` a streaming con buffer da 64 KB prima di aprire l'intent di installazione.
- **Health Check pubblico**: `GET /` e `GET /health` restituiscono stato JSON del worker.

---

## 📋 3. Struttura del Manifesto (`tv/manifest.json`) & ABI Splits

Il file `tv/manifest.json` risiede sul prefisso `tv/` del bucket privato `kuro-tv` e gestisce gli ABI splits nativi:

```json
{
  "version": "1.1.4",
  "versionCode": 19,
  "apkUrl": "https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk",
  "apks": {
    "arm64-v8a": {
      "url": "https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk",
      "sha256": "3a7b8c...",
      "size": 22100000
    },
    "armeabi-v7a": {
      "url": "https://kuro-tv.g4s01.workers.dev/tv/latest-armeabi-v7a.apk",
      "sha256": "9f2e1d...",
      "size": 20400000
    },
    "x86_64": {
      "url": "https://kuro-tv.g4s01.workers.dev/tv/latest-x86_64.apk",
      "sha256": "5c4b1a...",
      "size": 24200000
    }
  },
  "releaseNotes": "### Novità v1.1.4\n- Rotte OTA isolate /tv/* e verifica SHA-256 streaming nativa a 64KB.",
  "sha256": "3a7b8c...",
  "mandatory": false,
  "publishedAt": "2026-11-30T10:00:00.000Z"
}
```

Quando il client interroga il worker passando un token, il worker inietta automaticamente il token sia in `apkUrl` sia in tutti gli URL all'interno della mappa `apks`:
- `manifest.apkUrl`: `https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk?token=<token>`
- `manifest.apks['arm64-v8a'].url`: `https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk?token=<token>`

### Selezione Intelligente dell'Architettura nel Client ([src/services/updater/updater-service.ts](../src/services/updater/updater-service.ts))
1. Rileva le architetture hardware supportate dal dispositivo Android via `KuroDeviceModule` (`Build.SUPPORTED_ABIS`).
2. Verifica in ordine di preferenza la presenza dell'architettura specifica nella mappa `manifest.apks` (`arm64-v8a` $\rightarrow$ `armeabi-v7a` $\rightarrow$ `x86_64`).
3. Applica fallback su `manifest.apkUrl` (`tv/latest-arm64-v8a.apk`) se non è presente un match esplicito per l'ABI.

### Politica di Archiviazione R2 Zero-Spreco & Script di Manutenzione
Per mantenere i costi di archiviazione Cloudflare R2 azzerati ed evitare l'accumulo di vecchi binari:
- **Bucket Privato (`kuro-tv`)**: ospita sotto il prefisso isolato `tv/` esclusivamente i file split più recenti sovrascritti ad ogni release (nessun APK `universal`):
  - `tv/manifest.json`
  - `tv/latest-arm64-v8a.apk` (Split 64-bit ARM)
  - `tv/latest-armeabi-v7a.apk` (Split 32-bit ARM)
  - `tv/latest-x86_64.apk` (Split Intel/AMD 64-bit)
- **Storico Versionato Gratuito su GitHub Releases**: i file versionati storici (`kurotv-vX.Y.Z-build-<abi>.apk`) vengono pubblicati solo sulle GitHub Releases.
- **Strumento di Pulizia Dedicato (`scripts/clean-r2-old-versions.mjs`)**:
  ```bash
  # Simulazione (dry-run): visualizza file obsoleti e spazio recuperabile
  node scripts/clean-r2-old-versions.mjs --dry-run

  # Esecuzione effettiva: elimina definitivamente vecchi APK versionati
  node scripts/clean-r2-old-versions.mjs --yes
  ```
  Lo script viene invocato automaticamente anche alla fine di `scripts/build-release.sh` per garantire che lo storage su R2 rimanga sempre perfettamente snello.

### Regole di Precedenza URL Manifest & Token nel Client ([src/services/updater/updater-service.ts](../src/services/updater/updater-service.ts))
1. URL configurato dall'utente in `AppStorage` (`settings.updateManifestUrl`).
2. Variabile d'ambiente in fase di build (`EXPO_PUBLIC_UPDATE_MANIFEST_URL`).
3. Fallback predefinito `https://kuro-tv.g4s01.workers.dev/tv/manifest.json` (`DEFAULT_MANIFEST_URL`), con parametro anti-cache `_t=<timestamp>` aggiunto in automatico da `checkForUpdates()` e risoluzione token build-time tramite `getOtaToken()` (`EXPO_PUBLIC_OTA_TOKEN` / `EXPO_PUBLIC_KURO-TV_SECRET_TOKEN` / `EXPO_PUBLIC_KURO_TV_SECRET_TOKEN`).

---

## 🛠️ 4. Guida Passo-Passo per la Configurazione su Dashboard Cloudflare & CLI

Segui questi passaggi per configurare l'infrastruttura Cloudflare per il nuovo worker e bucket privato:

### Passo 1: Creazione del Bucket R2 Privato su Dashboard Cloudflare
1. Accedi alla dashboard: [dash.cloudflare.com](https://dash.cloudflare.com/).
2. Seleziona **R2 Object Storage** dal menu laterale sinistro.
3. Clicca su **Create bucket**.
4. Inserisci il nome del bucket: `kuro-tv`.
5. Seleziona la **Location** (Automatic o EU/Western Europe).
6. Clicca su **Create bucket**.
7. ⚠️ **IMPORTANTE**: Nella scheda **Settings** del bucket, assicurati che la sezione **Public access** (sia `R2.dev subdomain` sia `Custom Domains`) sia **DISABILITATA (Off)**. Il bucket deve rimanere privato al 100%.

### Passo 2: Creazione Credenziali API R2 (se non già presenti)
1. Nella pagina principale di R2, clicca su **Manage R2 API Tokens** (in alto a destra).
2. Clicca su **Create API token**.
3. Seleziona i permessi: **Object Read & Write**.
4. Specifica l'accesso per il bucket: seleziona `kuro-tv`.
5. Clicca su **Create API Token**.
6. Copia i valori nel tuo file `.env.local`:
   ```bash
   R2_ACCOUNT_ID="tuo_account_id"
   R2_ACCESS_KEY_ID="tua_access_key_id"
   R2_SECRET_ACCESS_KEY="tua_secret_access_key"
   R2_ENDPOINT_URL="https://tuo_account_id.r2.cloudflarestorage.com"
   R2_PRIVATE_BUCKET_NAME="kuro-tv"
   ```

### Passo 3: Configurazione e Deploy del Worker `kuro-tv`
Dalla root del progetto:
```bash
cd workers/kuro-tv

# 1. Imposta il token segreto sul worker
npx wrangler secret put OTA_SECRET_TOKEN
# (Inserisci una stringa alfanumerica sicura di almeno 32 caratteri generata con: openssl rand -hex 24)

# 2. Esegui il deploy del worker
npx wrangler deploy
```

Il worker verrà pubblicato su un URL tipo:
`https://kuro-tv.<tuo-subdomain>.workers.dev`

*(Opzionale: puoi associare un Custom Domain dedicato al worker, ad esempio `ota.kurotv.app`, dalla dashboard Cloudflare -> Workers & Pages -> kuro-tv -> Settings -> Triggers -> Custom Domains).*

### Passo 4: Configurazione dell'App Client KuroTV
Nel tuo file `.env.local`:
```bash
EXPO_PUBLIC_UPDATE_MANIFEST_URL="https://kuro-tv.<tuo-subdomain>.workers.dev/tv/manifest.json"
EXPO_PUBLIC_OTA_TOKEN="la_stringa_segreta_generata_al_passo_3"
OTA_WORKER_URL="https://kuro-tv.<tuo-subdomain>.workers.dev"
OTA_SECRET_TOKEN="la_stringa_segreta_generata_al_passo_3"
```

---

## ⚙️ 5. Lo Script `build-release.sh` ([scripts/build-release.sh](../scripts/build-release.sh))

Lo script automatizza l'intero ciclo di rilascio con un unico comando:

```bash
./scripts/build-release.sh
```

### Le Fasi Eseguite:
1. **Verifica Prerequisiti**: `git`, `node`, `npm`, `gh`, Java/Android SDK.
2. **Caricamento Credenziali**: `.env.local` / `.env` per bucket privato `kuro-tv` e Worker `kuro-tv`.
3. **Calcolo SemVer 2.0.0 & Changelog Interattivo**: incremento controllato e Keep a Changelog.
4. **Compilazione Android Release APK (Split-Only)**: `assembleRelease` con verifica SHA256 e badging aapt per `arm64-v8a`, `armeabi-v7a` e `x86_64` (nessun APK `universal`).
5. **Generazione Manifest Worker (`dist/manifest-worker.json`)**: puntamento alle rotte `/tv/latest-<abi>.apk` del Worker `kuro-tv`.
6. **Upload R2 (`upload-r2.mjs` con fallback Wrangler)**:
   - Upload automatico su bucket privato `kuro-tv` di `tv/latest-arm64-v8a.apk`, `tv/latest-armeabi-v7a.apk`, `tv/latest-x86_64.apk` e `tv/manifest.json`.
   - > [!NOTE] **Convenzione Nomi Bucket & Politica Zero-Spreco Spazio**: Il bucket privato protetto per il Worker è **`kuro-tv`** (`RELEASES_BUCKET` in `wrangler.jsonc`). Per azzerare i costi di storage su Cloudflare R2, vengono mantenuti e sovrascritti sotto il prefisso `tv/` **esclusivamente gli split `latest`** (`tv/latest-arm64-v8a.apk`, `tv/latest-armeabi-v7a.apk`, `tv/latest-x86_64.apk` e `tv/manifest.json`), senza APK `universal` né vecchie copie storiche. Lo storico delle versioni e i relativi binari versionati rimangono archiviati gratuitamente su GitHub Releases. È inoltre disponibile lo script `scripts/clean-r2-old-versions.mjs` per la pulizia immediata di eventuali versioni legacy residue.
7. **GitHub Release**: Push commit, tag git `vX.Y.Z` e creazione GitHub Release con gli APK per architettura.
