# 🧪 Sviluppo, Test & Pipeline di Verifica

Questo documento illustra l'ambiente di sviluppo di **KuroTV**, l'architettura dei test unitari senza dipendenze native e i comandi di verifica obbligatori per garantire la massima stabilità del codice.

---

## 🚀 1. Setup dell'Ambiente Locale

### Prerequisiti
- **Node.js**: v20+ o v22+ (testato con successo anche su v26)
- **Package Manager**: `npm` (incluso con Node)
- **Git** e **GitHub CLI (`gh`)** autenticato
- **Android SDK & Java (JDK 17+)** per la compilazione nativa

### Installazione Dipendenze
```bash
npm install
```

---

## 🧪 2. Test Runner Nativo Node.js

KuroTV adotta il **test runner nativo di Node.js (`node --test`)**, eliminando Jest o framework pesanti e garantendo un'esecuzione rapida dell'intera suite (838 test su 226 suite).

```bash
npm test
```

### Mock per Moduli Nativi ([scripts/test-loader.mjs](../scripts/test-loader.mjs))
Poiché molti moduli dipendono da runtime C++ o intent nativi Android non disponibili nell'ambiente Node.js da riga di comando, sono configurati mock dedicati in `scripts/mocks/`:
- `react-native-mmkv.mjs`: In-memory key-value store sincrono
- `expo-constants.mjs`: Configurazione app e versione
- `expo-file-system.mjs`: Operazioni I/O simulate con callback di download
- `expo-intent-launcher.mjs`: Simulazione di lancio intent nativi Android
- `react-native.mjs`: Platform OS, Dimensions, PixelRatio, Linking, DeviceEventEmitter e BackHandler
- `react-tv-space-navigation.mjs`: Mock del motore cartesiano LRUD
- `react-native-svg.mjs`: Mock icone SVG

### Struttura della Test Suite (838 test passati, 226 suite)
```
tests/
├── anilist.test.ts              # Query AniList GraphQL (ID, titolo, studio main)
├── animeworld-scraper.test.ts   # Scraper integrato, TLD dinamico, fallback server
├── aniskip.test.ts              # Skip Opening/Ending/Recap, MMKV settings, timeout 10s
├── cookie-jar.test.ts           # Isolamento domini, RFC split Set-Cookie, scadenza
├── detail-helpers.test.ts       # Lotti episodi (chunking), priorità Server 9
├── detail-modular.test.ts       # Contratti architetturali modulari dettaglio anime
├── detail-parser.test.ts        # Mappatura multi-server e metadati anime
├── history.test.ts              # Cronologia, formattazione date e progressi
├── home-modular.test.ts         # Contratti architetturali modulari schermata Home
├── home-parser.test.ts          # Sliders 16:9, hot new, ranking, ongoing
├── http-client.test.ts          # Bypass sfida JS cookie e redirect 302
├── kitsu.test.ts                # Client Kitsu Edge API, batching 20 ep, cache MMKV
├── kuro-tv-worker.test.ts       # Cloudflare Worker OTA, token timingSafeEqual, HTTP Range
├── media-session.test.ts        # Android MediaSessionCompat, AudioFocus, throttling/diffing JS & contratti PlayerScreen
├── p1-4-schedule-search-removal.test.ts # Palinsesto /schedule, filtri ricerca e rimozione selettiva
├── p1-5-ota-worker-sha256.test.ts # Rotte unificate Worker /tv/*, /mobile/* e SHA-256 streaming
├── p2-1-upcoming-trailer.test.ts # Estrazione trailer, IntentLauncher esterno e schermata /upcoming
├── p2-3-audit-cleanup.test.ts   # Audit performance, pulizia scripts/ e allineamento docs/
├── performance-enhancements.test.ts # Ottimizzazioni layout, useDpadPrefetch e memoizzazione
├── player.test.ts               # Logiche seek, soglie smart ending, auto-resume
├── player-detail-enhancements.test.ts # Showcase dinamico, fallback copertina, batch navigation
├── player-drawer-optimization.test.ts # Carosello continuo, lazy persistent mount, Reanimated slide, instant positioning, cache bounded
├── player-exit-enhancements.test.ts   # ExitModal TV Leanback, BackHandler e isolamento focus
├── player-modular.test.ts       # Contratti controlli OSD, drawer, speed quick bar, skip prompt
├── queries.test.ts              # Cache keys, staleTime e prefetching TanStack
├── release-pipeline.test.ts     # Validazione pipeline rilascio, SemVer e R2
├── search-modular.test.ts       # Contratti tastiera TV centrata, grid e suggerimenti
├── search-parser.test.ts        # Paginazione ricerca e filtri
├── settings-modular.test.ts     # Contratti Hub & Spoke (/settings/*), hero, category rows, preview live, steppers, mirror, aniskip
├── spatial-navigation.test.ts   # Traversal bidimensionale LRUD e focus management
├── startup-sidebar-search-fixes.test.ts # Contratti tasto cerca unito, loading scale e debounce sidebar
├── storage.test.ts              # Persistenza MMKV, progressi, deduplicazione
├── theme.test.ts                # Design system Unistyles, purezza OLED, palette HEX
├── ui-components.test.ts        # Contratti TVButton, TVBadge, TVEmptyState, ScreenHeader
├── updater.test.ts              # SemVer 2.0.0, validazione manifest, download progress
├── user-features-new.test.ts    # Carosello continuo drawer, palette Pokémon, icone SVG 1:1, custom unito
├── user-fixes-four-points.test.ts # Drawer refocus, cover autoFocus, home margins, favorites 2D grid
├── utils.test.ts                # Sanitizzazione HTML, estrazione ID, sfondi 16:9
├── video-parser.test.ts         # Firme HMAC, HLS m3u8 descending qualities, grabber
├── voice-search.test.ts         # Dettatura vocale (Intent + SpeechRecognizer fallback), ACTION_SEARCH e tasti telecomando
└── e2e-requirements/            # Suite E2E contrattuali (Tiers 1-4)
```

---

## 📋 3. Pipeline di Verifica Pre-Commit

Prima di considerare completata qualsiasi modifica, è tassativo verificare che i seguenti tre comandi terminino con **zero errori**:

```bash
# 1. Controllo tipi TypeScript
npm run typecheck

# 2. Linter ESLint Expo
npm run lint

# 3. Test unitari completi
npm test
```

---

## 📱 4. Avvio in Sviluppo & Test su Android TV

### Avvio Bundler Metro
```bash
npm start
```

### Prebuild Android
Per ispezionare il codice nativo generato prima della compilazione:
```bash
npx expo prebuild --platform android --no-install
```

### Compilazione ed Esecuzione Diretta su Dispositivo/Emulatore TV
```bash
# Avvio su emulatore Android TV o dispositivo connesso via adb
npx expo run:android
```

