<div align="center">

# 📺 KuroTV
### Il client Android TV open-source per lo streaming di anime dal divano

[![Expo SDK](https://img.shields.io/badge/Expo_SDK-58.0-000000.svg?logo=expo)](https://expo.dev)
[![React Native TVOS](https://img.shields.io/badge/react--native--tvos-0.88.0-2563EB.svg)](https://github.com/react-native-tvos/react-native-tvos)
[![Unistyles](https://img.shields.io/badge/Unistyles-3.6.0-7C3AED.svg)](https://unistyl.es)
[![Tests](https://img.shields.io/badge/Tests-411%2F411_Passing-10B981.svg)]()
[![Platform](https://img.shields.io/badge/Platform-Android_TV_Leanback-059669.svg)]()
[![License](https://img.shields.io/badge/License-MIT-E50914.svg)](LICENSE)

*Concepito e sviluppato da zero **esclusivamente per schermi TV e telecomando D-Pad**.*  
*Nessun cursore mouse, nessuna simulazione touch: solo pura esperienza leanback a 60/120 FPS.*

---

</div>

## ✨ Funzionalità Chiave

| Categoria | Descrizione |
| :--- | :--- |
| 🕹️ **TV Leanback Nativo** | Navigazione spaziale 2D fluida (`react-tv-space-navigation`), focus scaling 1.05x, bordi focus da 2px ad altissimo contrasto e supporto completo al telecomando TV. |
| 🎬 **Player Video Pro** | Basato su ExoPlayer nativo (`react-native-video`), OSD auto-hide a 4s, seeking asimmetrico (10s / 30s), salto sigla (85s) e **Smart Ending Detection** per il passaggio istantaneo al prossimo episodio. |
| ⚡ **Streaming Multi-Server** | Risoluzione rapida flussi HLS adattivi multi-bitrate (Server 9) e MP4 diretti (Streamtape). Scraper Cheerio resiliente con gestione automatica e switch dinamico dei mirror TLD. |
| 🎨 **Design System & Temi** | **OLED Black** (`#000000`), **Pure White** (`#FFFFFF`), **Pikachu High-Contrast** (Dark & Light) e personalizzazione HEX avanzata su 6 ruoli cromatici con popup palette non invasivo. |
| 🖼️ **Metadati Episodi & Kitsu** | Integrazione Kitsu Edge API: miniature 16:9 con fallback copertina, showcase dinamico con sinossi complete e titoli non troncati, inspector drawer nel player e batch uniformi da 20. |
| 🚀 **In-App OTA Updater** | Aggiornamenti automatici e manuali via Cloudflare R2 a zero costi di egress. Download in background con progress bar byte-level e installazione nativa tramite Package Installer Leanback. |
| 💾 **Cache & Persistenza MMKV** | Storico visualizzazioni, ripresa automatica del minutaggio video e preferiti persistiti con MMKV in C++ a zero latenza. |

---

## 🎮 Telecomando TV (Keymap Rapida)

```
       ▲  [Su]       Naviga tra righe e menu
  ◄   [OK]   ►       [Sinistra/Destra] Seek ±10s (hold: ±30s) | [OK] Seleziona / Mostra OSD
       ▼  [Giù]      Apre selezione episodi e qualità
      [Back]         Chiude OSD / Torna alla schermata precedente
```

| Tasto | Contesto Interfaccia | Contesto Player Video |
| :--- | :--- | :--- |
| **Frecce D-Pad** | Spostamento focus bidimensionale | ◄ / ►: Seek rapido (±10s) • Prolungato: Salto lungo (±30s) |
| **OK / Centro** | Seleziona scheda / apre dettaglio | Mostra/nasconde OSD • Conferma azioni a schermo |
| **Back / Indietro** | Chiude modali / torna alla Home | Chiude l'OSD (se aperto) o esce dal video player |
| **Play / Pause** | - | Mette in pausa o riprende la riproduzione video |

---

## 🛠️ Stack Tecnologico

- **Core**: [Expo SDK 58](https://expo.dev) &bull; [react-native-tvos 0.88](https://github.com/react-native-tvos/react-native-tvos) &bull; Expo Router
- **Navigazione TV**: [react-tv-space-navigation](https://github.com/bamlab/react-tv-space-navigation) (Spatial Graph LRUD)
- **UI & Motion**: [react-native-unistyles 3.6](https://unistyl.es) &bull; [react-native-reanimated 4.7](https://docs.swmansion.com/react-native-reanimated/) &bull; [Phosphor React Native](https://phosphoricons.com)
- **Player Video**: [react-native-video 6.19](https://github.com/react-native-video/react-native-video) (ExoPlayer nativo HLS / MP4)
- **Data & Cache**: [react-native-mmkv 4.3](https://github.com/mrousavy/react-native-mmkv) &bull; [@tanstack/react-query 5.67](https://tanstack.com/query) &bull; [Cheerio](https://cheerio.js.org)
- **Cloud & OTA**: Cloudflare R2 (Object Storage a costo egress zero) &bull; GitHub Releases

---

## 🏛️ Architettura & Struttura del Progetto

Il codebase adotta un'architettura rigorosamente modulare e componibile, strutturata a 3 livelli per ogni schermata principale dell'applicazione:

```text
src/
├── app/                      # Entrypoint Expo Router (routing file-based per TV)
├── components/               # Componenti UI TV condivisi (TVButton, TVBadge, TVEmptyState, ScreenHeader)
├── screens/                  # Domini schermata modulari
│   ├── home/                 # Schermata Home (Hero, caroselli orizzontali, continue watching)
│   ├── detail/               # Scheda Anime, showcase 16:9 al focus & Griglia Episodi 2D
│   ├── player/               # Player Video Leanback (OSD, seeking, drawer episodi, quick controls, ending modal, error overlay)
│   ├── search/               # Ricerca, Tastiera Virtuale D-Pad, suggerimenti rapidi
│   ├── settings/             # Impostazioni, gestione mirror, updater e personalizzazione temi (7 sezioni modulari)
│   ├── favorites/            # Lista anime salvati nei preferiti
│   └── history/              # Cronologia di riproduzione con ripresa minutaggio
├── services/                 # Servizi isolati (animeworld, kitsu, player, storage, updater)
└── theme/                    # Design system Unistyles (token colori, tipografia TV, palette HEX)
```

### Struttura Standard di Ogni Schermata (`src/screens/<nome>/`)
1. **Orchestratore Snello (`index.tsx`)**: Gestisce esclusivamente lo stato di pagina, i parametri di navigazione, i data query hooks (React Query), il coordinamento dei callback e il wrapper di layout `<TVScreen>`.
2. **Sotto-Componenti Isolati (`components/*.tsx`)**: Riquadri UI dedicati con layout autonomo, interfacce tipizzate (`<Component>Props`) e registrazione D-Pad locale (es. `HomeHero`, `PlayerOSDControls`, `SearchVirtualKeyboard`, `AppearanceSection`).
3. **Foglio di Stile Centralizzato Unico (`<nome>.styles.ts`)**: File di stile unificato basato su `react-native-unistyles`, conforme ai token di tema semantici (`theme.colors.*`) e rigorosamente privo di colori hardcoded.

---

## 🚀 Guida Rapida allo Sviluppo

### 1. Requisiti & Installazione
Assicurati di avere **Node.js 20+**, **npm 10+** e **JDK 17**.

```bash
git clone https://github.com/g4s/KuroTV.git
cd KuroTV
npm install
```

### 2. Configurazione Ambiente
Crea il tuo file `.env.local` dal template:
```bash
cp .env.example .env.local
```

### 3. Test & Validazione Qualità
La suite copre la totalità dei contratti architetturali TV, scraper, parser e navigazione spaziale:
```bash
# Esecuzione completa test unitari ed E2E (411 test)
npm test

# Controllo tipi TypeScript
npm run typecheck

# Linter ESLint Expo
npm run lint
```

### 4. Avvio su Dispositivo / Emulatore Android TV
```bash
# Avvia Metro Bundler
npm start

# Compila e avvia su emulatore o Android TV collegata via ADB
npm run android
```

---

## 📦 Compilazione & Pubblicazione Release

L'intero flusso di rilascio è centralizzato in uno script bash guidato e idempotente:

```bash
./scripts/build-release.sh
```

Lo script si occupa in automatico di:
1. **Verifica prerequisiti** (`git`, `node`, `java`, `gh`, tool R2).
2. **Allineamento SemVer**: aggiorna `app.json` e sincronizza i metadati nativi Android pre-build.
3. **Compilazione APK**: `./gradlew assembleRelease` con verifica post-build dei metadati binari.
4. **Changelog & Tagging**: generazione automatica delle note di rilascio e tag Git.
5. **Upload Stream Byte-Level**: caricamento su **Cloudflare R2** (`latest.apk` e `manifest.json`) e pubblicazione della **Release GitHub** con barra di avanzamento interattiva in tempo reale.

---

## 📄 Licenza

Distribuito con licenza **MIT**. Consulta il file [LICENSE](LICENSE) per ulteriori dettagli.
