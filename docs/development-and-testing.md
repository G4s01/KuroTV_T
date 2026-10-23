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

KuroTV adotta il **test runner nativo di Node.js (`node --test`)**, eliminando Jest o framework pesanti e garantendo un'esecuzione fulminea di oltre 130 test in circa 2 secondi.

```bash
npm test
```

### Mock per Moduli Nativi ([scripts/test-loader.mjs](file:///home/g4s/VSCode/KuroTV/scripts/test-loader.mjs))
Poiché molti moduli dipendono da runtime C++ o intent nativi Android non disponibili nell'ambiente Node.js da riga di comando, sono configurati mock dedicati in `scripts/mocks/`:
- `react-native-mmkv.mjs`: In-memory key-value store sincrono
- `expo-constants.mjs`: Configurazione app e versione
- `expo-file-system.mjs`: Operazioni I/O simulate con callback di download
- `expo-intent-launcher.mjs`: Simulazione di lancio intent nativi Android
- `react-native.mjs`: Platform OS, Dimensions, PixelRatio e BackHandler

### Struttura della Test Suite (133 test passati)
```
tests/
├── anilist.test.ts          # Query AniList GraphQL (ID, titolo, studio main)
├── animeworld-scraper.test.ts # Scraper integrato, TLD dinamico, fallback server
├── cookie-jar.test.ts       # Isolamento domini, RFC split Set-Cookie, scadenza
├── detail-helpers.test.ts   # Lotti episodi (chunking), priorità Server 9
├── detail-parser.test.ts    # Mappatura multi-server e metadati anime
├── home-parser.test.ts      # Sliders 16:9, hot new, ranking, ongoing
├── http-client.test.ts      # Bypass sfida JS cookie e redirect 302
├── player.test.ts           # Logiche seek, soglie smart ending, auto-resume
├── queries.test.ts          # Cache keys, staleTime e prefetching TanStack
├── search-parser.test.ts    # Paginazione ricerca e filtri
├── storage.test.ts          # Persistenza MMKV, progressi, deduplicazione
├── updater.test.ts          # SemVer 2.0.0, validazione manifest, download progress
├── utils.test.ts            # Sanitizzazione HTML, estrazione ID, sfondi 16:9
└── video-parser.test.ts     # Firme HMAC, HLS m3u8 descending qualities, grabber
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

