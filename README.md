# 📺 KuroTV — Client Android TV per Anime Streaming

[![Expo SDK](https://img.shields.io/badge/Expo_SDK-58.0-000000.svg?logo=expo)](https://expo.dev)
[![React Native TVOS](https://img.shields.io/badge/react--native--tvos-0.88.0-blue.svg)](https://github.com/react-native-tvos/react-native-tvos)
[![Unistyles](https://img.shields.io/badge/Unistyles-3.6.0-purple.svg)](https://unistyl.es)
[![Tests](https://img.shields.io/badge/Tests-133%2F133_Passing-brightgreen.svg)]()
[![Platform](https://img.shields.io/badge/Platform-Android_TV_Leanback-green.svg)]()

**KuroTV** è un'applicazione open source progettata fin dalle fondamenta per **Android TV** e display da salotto. Offre un'esperienza di streaming anime fluida, elegante e concepita specificamente per il telecomando TV (D-Pad), senza emulazioni touch o cursori mouse.

---

## 🌟 Caratteristiche Principali

- 🕹️ **Esperienza Leanback TV Nativa**: Navigazione D-Pad bidimensionale reattiva con focus engine (`react-tv-space-navigation`) e feedback visivo ad alto contrasto.
- ⚡ **Scraper AnimeWorld ad Alta Resilienza**:
  - Estrazione catalogo, trend, novità, generi e ricerca avanzata multi-filtro.
  - Risoluzione streaming multi-server (Server 9 con HLS master playlist e qualità multi-bitrate, Streamtape robotlink).
  - TLD selector dinamico con fallback automatico e tastiera virtuale TV a schermo intero.
- 🎬 **Video Player TV Professionale**:
  - Basato su `react-native-video` (ExoPlayer nativo su Android TV).
  - OSD (On-Screen Display) con scomparsa automatica dopo 4 secondi di inattività.
  - Seeking asimmetrico: step brevi (10s), step lunghi (30s) e salto sigla dedicato (85s).
  - **Smart Ending Intelligence**: rilevamento sigle di chiusura (90s / 60s / 30s) con banner non invasivo salva-post-credits per passare alla puntata successiva.
  - **Auto-Resume Trasparente**: memorizzazione precisa della posizione in MMKV per riprendere la visione all'istante.
- 🎨 **Design System Unistyles TV-First**:
  - **OLED Black** (`#000000`): contrasto infinito e zero backlight bleed su pannelli OLED/Mini-LED.
  - **Pure White** (`#FFFFFF`): tema chiaro ad alta leggibilità per stanze illuminate di giorno.
  - Focus Ring reattivi con animazioni spring in `react-native-reanimated`.
- 🚀 **In-App OTA Updater con Cloudflare R2**:
  - Verifica automatica degli aggiornamenti all'avvio dell'app e manuale dalle Impostazioni.
  - Modal TV nativo con visualizzazione note di rilascio, download in background con barra percentuale e byte.
  - Invocazione automatica del Leanback Package Installer nativo di Android TV via `ACTION_VIEW`.
- 🛠️ **Automazione Release**:
  - Script interattivo `scripts/build-release.sh` per compilazione release APK, bump semver, aggiornamento changelog, upload su Cloudflare R2 (sempre e solo l'ultima build) e pubblicazione su GitHub.

---

## 🛠️ Stack Tecnologico

| Componente | Tecnologia | Ruolo |
| :--- | :--- | :--- |
| **Framework** | [Expo SDK 58](https://expo.dev) + Expo Router | Architettura file-based routing e configurazione TV |
| **TV Runtime** | [react-native-tvos 0.88](https://github.com/react-native-tvos/react-native-tvos) | Modifiche native per Android TV e focus management |
| **Navigazione TV** | [react-tv-space-navigation](https://github.com/bamlab/react-tv-space-navigation) | Spatial navigation D-Pad e gestione focus bidimensionale |
| **Styling** | [react-native-unistyles 3.6](https://unistyl.es) | Design tokens, dynamic theme switching a zero-overhead |
| **Animazioni** | [react-native-reanimated 4.7](https://docs.swmansion.com/react-native-reanimated/) | Feedback focus ad alta fluidità (60/120 FPS) |
| **Liste Virtualizzate** | [@shopify/flash-list 2.3](https://shopify.github.io/flash-list/) | Rendering performante di griglie e righe di anime |
| **Player Video** | [react-native-video 6.19](https://react-native-video.github.io/react-native-video/) | ExoPlayer nativo con supporto HLS adaptive streaming |
| **Cache & Dati** | [react-native-mmkv 4.3](https://github.com/mrousavy/react-native-mmkv) | Storage chiave-valore nativo C++ ultra-veloce |
| **Data Fetching** | [@tanstack/react-query 5.67](https://tanstack.com/query) | Cache asincrona, prefetch degli episodi e staleTime TV |
| **OTA Storage** | [Cloudflare R2](https://www.cloudflare.com/developer-platform/r2/) | Storage a zero costi di egress per APK e manifest.json |

---

## 🎮 Mappa Tasti Telecomando TV (Keymap)

KuroTV è completamente controllabile tramite il telecomando standard Android TV / Fire TV:

### Navigazione Interfaccia Generale
| Tasto Telecomando | Azione |
| :--- | :--- |
| **Frecce Direzionali (D-Pad)** | Sposta il focus tra schede, righe, opzioni e sidebar laterale |
| **OK / Centro D-Pad** | Seleziona elemento, apre scheda anime, avvia riproduzione |
| **Indietro (Back)** | Chiude modali, esce dalla ricerca o torna alla schermata precedente |

### Controlli Riproduzione Video (Player OSD)
| Tasto Telecomando | Pressione | Azione Player |
| :--- | :--- | :--- |
| **OK / Centro D-Pad** | Singola | Mostra/Nasconde l'OSD dei controlli |
| **Play / Pause** | Singola | Mette in pausa o riprende la riproduzione |
| **Freccia Destra** | Singola | Avanti veloce di **+10 secondi** |
| **Freccia Sinistra** | Singola | Riavvolgimento rapido di **-10 secondi** |
| **Freccia Destra** | Prolungata | Salto lungo di **+30 secondi** |
| **Freccia Sinistra** | Prolungata | Salto lungo di **-30 secondi** |
| **Freccia Giù** | Singola | Apre la selezione episodi e switch qualità video |
| **OK su "Salta Sigla"** | Singola | Salto istantaneo di **+85 secondi** (Opening/Ending) |
| **OK su Banner Ending** | Singola | Passa immediatamente all'episodio successivo |
| **Indietro (Back)** | Singola | Se l'OSD è visibile: chiude l'OSD. Altrimenti: esce dal player |

---

## ☁️ Configurazione Cloudflare R2 & OTA Updater

Il sistema di aggiornamento In-App scarica il file `manifest.json` e l'APK `latest.apk` direttamente dal tuo bucket Cloudflare R2 (a zero costi di egress transfer).

### 1. Parametri di Configurazione
Crea il file `.env.local` partendo dal template documentato `.env.example`:

```bash
cp .env.example .env.local
```

Configura i parametri del bucket R2:
```ini
EXPO_PUBLIC_UPDATE_MANIFEST_URL=https://r2.kurotv.app/manifest.json

R2_ACCOUNT_ID=tuo_account_id_cloudflare
R2_BUCKET_NAME=kurotv-releases
R2_ACCESS_KEY_ID=tua_access_key_r2
R2_SECRET_ACCESS_KEY=tua_secret_key_r2
R2_ENDPOINT_URL=https://tuo_account_id.r2.cloudflarestorage.com
R2_PUBLIC_URL=https://r2.kurotv.app
```

### 2. Struttura del `manifest.json`
Il file generato automaticamente dallo script di release ha la seguente struttura:
```json
{
  "version": "1.1.0",
  "versionCode": 2,
  "apkUrl": "https://r2.kurotv.app/latest.apk",
  "releaseNotes": "## Novità in v1.1.0\n- Ottimizzazioni player\n- Risoluzione streaming",
  "sha256": "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945",
  "mandatory": false,
  "publishedAt": "2026-10-23T12:00:00Z"
}
```

---

## 🚀 Istruzioni per lo Sviluppo & Test

### Prerequisiti
- **Node.js** v20+ o v22+
- **npm** v10+
- **JDK 17** (necessario per build native Android)
- **Android SDK** con Android TV System Image (API 34 o 35)

### Installazione
```bash
git clone https://github.com/g4s/KuroTV.git
cd KuroTV
npm install
```

### Esecuzione Test Unitari
KuroTV include una suite completa di test unitari eseguiti tramite il runner nativo di Node.js:
```bash
npm test
```
*Tutti i 133 test coprono scraper HTML, parser video, query React Query, storage MMKV e logica semver OTA.*

### Controllo Qualità & Tipi
```bash
# Verifica tipi TypeScript
npm run typecheck

# Linter ESLint Expo
npm run lint
```

### Avvio in Sviluppo
```bash
# Avvio Metro Bundler
npm start

# Avvio diretto su emulatore o dispositivo Android TV
npm run android
```

---

## 📦 Compilazione & Pubblicazione Release

Per creare una nuova versione release e caricarla automaticamente su Cloudflare R2 e GitHub:

```bash
./scripts/build-release.sh
```

Lo script automatizza l'intero flusso:
1. **Verifica Prerequisiti**: controlla `git`, `node`, `java`, `gh` e client R2 (`wrangler` o `aws-cli`).
2. **Selezione SemVer**: prompt interattivo per incremento Patch, Minor, Major o personalizzato.
3. **Changelog**: raccoglie i commit recenti e apre `$EDITOR` per rifinire le note di rilascio.
4. **Build APK**: compila in locale l'APK Android TV (`./gradlew assembleRelease`).
5. **Generazione Manifest**: calcola il checksum SHA256 e crea `manifest.json`.
6. **Upload R2**: carica **sempre e solo l'ultima build** (`latest.apk` e `manifest.json`), sovrascrivendo i precedenti per non occupare spazio inutile su R2.
7. **Git & GitHub**: crea il commit di versione, il tag `vX.Y.Z` e pubblica la GitHub Release.

---

## 📄 Licenza

Rilasciato sotto licenza MIT. Consulta il file [LICENSE](file:///home/g4s/VSCode/KuroTV/LICENSE) per i dettagli.
