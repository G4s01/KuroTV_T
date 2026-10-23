# 🚀 In-App OTA Updater & Cloudflare R2

Questo documento descrive il sistema di aggiornamento automatico over-the-air (OTA) integrato in **KuroTV**, il formato del manifesto, l'installazione nativa tramite Android Leanback Package Installer e la pipeline automatizzata dello script `build-release.sh`.

---

## 🏗️ 1. Architettura dell'Updater

L'applicazione include un sistema di aggiornamento autonomo che non dipende dal Google Play Store:

```mermaid
sequenceDiagram
    autonumber
    participant TV as KuroTV (Android TV)
    participant R2 as Cloudflare R2 Bucket
    participant OS as Android Package Installer

    TV->>R2: GET /manifest.json
    R2-->>TV: 200 OK (UpdateManifest JSON)
    Note over TV: Confronto SemVer: remote.version > local.version ?
    alt Aggiornamento Disponibile
        TV->>TV: Mostra UpdateModal (Changelog + Barra Download)
        TV->>R2: GET /latest.apk (con progresso byte/percentuale)
        R2-->>TV: Stream binario APK salvato in cache/
        TV->>OS: Intent ACTION_VIEW (application/vnd.android.package-archive)
        OS-->>TV: Dialog di Sistema Leanback ("Vuoi installare l'aggiornamento?")
    end
```

---

## 📋 2. Struttura del Manifesto (`manifest.json`)

Il file `manifest.json` risiede sulla root pubblica del bucket R2:

```json
{
  "version": "1.0.0",
  "versionCode": 1,
  "apkUrl": "https://pub-be5b8f3b501241e880294cf48698bd99.r2.dev/latest.apk",
  "releaseNotes": "### Novità v1.0.0\n- Rilascio iniziale KuroTV per Android TV.\n- Supporto streaming AnimeWorld Server 9.\n- Integrazione metadati AniList.",
  "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "mandatory": false,
  "publishedAt": "2026-10-23T08:00:00.000Z"
}
```

### Regole di Precedenza URL Manifest ([src/services/updater/updater-service.ts](file:///home/g4s/VSCode/KuroTV/src/services/updater/updater-service.ts))
1. URL configurato dall'utente in `AppStorage` (`settings.updateManifestUrl`).
2. Variabile d'ambiente in fase di build (`EXPO_PUBLIC_UPDATE_MANIFEST_URL`).
3. Fallback predefinito `https://r2.kurotv.app/manifest.json`.

---

## 📦 3. Regola di Storage R2: Zero Spreco

Per azzerare i costi di archiviazione sullo storage Cloudflare R2:
- Sul bucket viene mantenuto **sempre e solo l'ultimo APK rilasciato**, memorizzato con il nome fisso `latest.apk`.
- Il file `manifest.json` viene sovrascritto a ogni release.
- I file storici delle versioni precedenti non occupano spazio su R2, ma sono conservati gratuitamente tra gli allegati delle **GitHub Releases**.

---

## ⚙️ 4. Lo Script `build-release.sh` ([scripts/build-release.sh](file:///home/g4s/VSCode/KuroTV/scripts/build-release.sh))

Lo script automatizza l'intero ciclo di vita del rilascio con un unico comando:

```bash
./scripts/build-release.sh
```

### Le Fasi Eseguite dallo Script:
1. **Verifica Prerequisiti**: Controlla la presenza di `git`, `node`, `gh`, Java/Android SDK e tool R2 (`wrangler` o `aws-cli`).
2. **Caricamento Credenziali**: Legge `.env.local` (Account ID, Access Key, Secret Key, Bucket Name).
3. **Calcolo SemVer 2.0.0 con Node.js**:
   - Propone l'incremento di versione (Patch, Minor, Major o Personalizzata) gestito via Node.js per evitare errori di sintassi aritmetica bash su versioni pre-release.
4. **Changelog Interattivo**:
   - Apre `nano` (o `$EDITOR`) con un template già compilato.
   - Inietta le modifiche in testa a `CHANGELOG.md` rispettando lo standard Keep a Changelog.
5. **Version Bump**: Aggiorna sincronizzatamente `package.json`, `package-lock.json` e `app.json` (compreso il `versionCode` numerico).
6. **Compilazione Android Release APK**:
   - Esegue `npx expo prebuild --platform android --no-install` se la cartella nativa non è presente.
   - Avvia `./gradlew assembleRelease --no-daemon`.
   - Calcola il checksum SHA256 dell'APK generato.
7. **Generazione e Upload su Cloudflare R2**:
   - Crea `dist/manifest.json`.
   - Esegue l'upload sovrascrivendo `latest.apk` e `manifest.json` sul bucket R2.
8. **Git Commit, Tag & GitHub Release**:
   - Esegue il commit delle modifiche di versione e changelog.
   - Genera il tag git annotato `vX.Y.Z` e ne effettua il push.
   - Invia la GitHub Release con `gh release create`, allegando l'APK e il changelog estratto.

