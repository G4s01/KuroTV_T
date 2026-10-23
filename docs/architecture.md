# 🏛️ Architettura di Sistema

Questo documento descrive l'architettura tecnica di **KuroTV**, i principi di progettazione TV-First e le soluzioni adottate per garantire fluidità a 60fps, reattività del telecomando e stabilità della memoria.

---

## 🎯 Filosofia TV-First ("10-Foot Experience")

KuroTV non è un'applicazione mobile o tablet adattata agli schermi grandi, bensì un'applicazione progettata nativamente per l'uso da divano a 3 metri di distanza dallo schermo:

1. **Assenza di Touch e Puntatori**:
   - L'applicazione non registra listener di tocco o gesture su schermo.
   - Tutti gli stati interattivi sono guidati dagli eventi D-Pad (`up`, `down`, `left`, `right`, `select`, `menu`/`back`).
2. **Navigazione Spaziale Determinica**:
   - A differenza dei browser o delle app ibride che usano la navigazione a indice numerico (tabIndex), KuroTV adotta un grafo di navigazione bidimensionale cartesiano gestito da `react-tv-space-navigation`.
   - Il motore calcola in tempo reale la prossimità geometrica euclidea tra i nodi registrati a schermo.
3. **Isolamento delle Schermate con `<TVScreen>`**:
   - In React Navigation (Expo Router), le schermate precedenti nello stack rimangono montate in memoria.
   - Per evitare che il telecomando salti su nodi invisibili di schermate sottostanti, ogni pagina è incapsulata in `<TVScreen>`, che collega il componente a un proprio `<SpatialNavigationRoot isActive={useIsFocused()}>`. Quando la schermata perde il focus di navigazione, il suo grafo spaziale viene disattivato all'istante.

---

## 📐 Diagramma Architetturale dei Layer

```mermaid
graph TD
    subgraph Hardware & OS
        Remote["Telecomando TV (D-Pad, Select, Back)"]
        OS["Android TV OS (Leanback)"]
    end

    subgraph Native Bridge & Engine
        TVHandler["TVEventHandler (react-native-tvos)"]
        ExoPlayer["ExoPlayer (react-native-video)"]
        MMKVNative["MMKV C++ JSI Engine"]
        UnistylesEngine["Unistyles C++ JSI Engine"]
    end

    subgraph Core Framework Layer
        ExpoRouter["Expo Router (File-based Routes: src/app/)"]
        SpatialNav["SpatialNavigationRoot (Per-Screen Root)"]
        ThemeStore["AppStorage (MMKV Synchronous Store)"]
        TanStackQuery["TanStack React Query Cache Layer"]
    end

    subgraph Presentation Layer 10-foot UI
        Sidebar["Sidebar Retrattile (src/components/tv-sidebar.tsx)"]
        Hero["Hero Backdrop Dinamico (Reanimated 60fps)"]
        HomeScreen["HomeScreen (FlashList Caroselli)"]
        DetailScreen["DetailScreen (Split-Screen 10-foot)"]
        PlayerScreen["PlayerScreen (OSD Leanback & Smart Ending)"]
        SettingsScreen["SettingsScreen (Unistyles OLED/Light Toggle)"]
    end

    Remote --> OS
    OS --> TVHandler
    TVHandler --> SpatialNav
    SpatialNav --> Sidebar
    SpatialNav --> HomeScreen
    SpatialNav --> DetailScreen
    SpatialNav --> PlayerScreen
    SpatialNav --> SettingsScreen
    
    HomeScreen --> TanStackQuery
    DetailScreen --> TanStackQuery
    PlayerScreen --> ExoPlayer
    
    ThemeStore --> MMKVNative
    UnistylesEngine --> Presentation Layer 10-foot UI
```

---

## 🗂️ Struttura delle Directory

Seguendo rigorosamente lo standard raccomandato da `expo-project-structure`:

```
KuroTV/
├── assets/                     # Asset grafici nativi (icone, banner 16:9, splash)
├── docs/                       # Documentazione tecnica modulare
├── plugins/                    # Expo Config Plugins (withTVOrientation)
├── scripts/                    # Script di automazione release e loader di test
│   ├── build-release.sh        # Pipeline interattiva compilazione, R2 & GitHub Release
│   └── mocks/                  # Mock moduli nativi per test runner Node.js
├── src/
│   ├── app/                    # Rotte Expo Router (Solo endpoint e layout)
│   │   ├── _layout.tsx         # Layout radice con TVEventHandler e DeviceTypeProvider
│   │   ├── index.tsx           # Route Home
│   │   ├── detail.tsx          # Route Dettaglio Anime
│   │   ├── player.tsx          # Route Video Player
│   │   ├── search.tsx          # Route Ricerca
│   │   ├── history.tsx         # Route Cronologia
│   │   └── favorites.tsx       # Route Preferiti
│   ├── components/             # Componenti riutilizzabili TV-First
│   │   ├── anime-card.tsx      # Locandina con focus glow e gradient overlay
│   │   ├── header.tsx          # Header con orologio digitale e navigazione
│   │   ├── tv-focusable.tsx    # Wrapper focus Reanimated con spring animation
│   │   ├── tv-screen.tsx       # Wrapper isolamento grafo navigazione spaziale
│   │   ├── tv-sidebar.tsx      # Sidebar retrattile 64px -> 220px
│   │   └── update-modal.tsx    # Modal TV OTA updater con progress bar
│   ├── screens/                # Schermate complete dell'applicazione
│   │   ├── detail/             # Split-screen dettaglio, server e tab episodi
│   │   ├── favorites/          # Griglia anime preferiti
│   │   ├── history/            # Griglia anime visti di recente
│   │   ├── home/               # Hero slider, backdrop crossfade, caroselli
│   │   ├── player/             # Video player ExoPlayer e controlli OSD
│   │   ├── search/             # Ricerca con tastiera a schermo D-Pad
│   │   └── settings/           # Impostazioni tema, ending, TLD e cache
│   ├── services/               # Logica di business e Data Layer
│   │   ├── anilist/            # Client GraphQL pubblico AniList
│   │   ├── queries/            # Hook TanStack React Query
│   │   ├── scraper/            # Motore di scraping AnimeWorld, cookie jar e parsers
│   │   ├── storage/            # Adapter MMKV per progressi e preferenze
│   │   └── updater/            # Servizio controllo versione e intent installazione
│   ├── theme/                  # Design system Unistyles (OLED Black / Pure White)
│   └── types/                  # Definizioni TypeScript tipizzate
├── tests/                      # Suite test unitari (133 test passati)
├── AGENTS.md                   # Regole tassative di progetto per agenti AI
├── app.json                    # Configurazione Expo e Android TV
├── metro.config.js             # Risoluzione Metro browser build per Cheerio
└── package.json
```

---

## ⚡ Ottimizzazioni per 60fps Costanti su Android TV

Le Smart TV e i dongle HDMI (es. Fire TV Stick Lite) dispongono spesso di CPU quad-core a basso consumo e RAM limitata (1.0 - 1.5 GB). KuroTV applica le seguenti strategie:

1. **Nessun Calcolo di Stili in JavaScript**:
   - `react-native-unistyles` esegue la risoluzione dei temi e delle varianti reattive al focus tramite C++ JSI, senza richiedere passaggi di ponte serializzati o costosi re-render React.
2. **Animazioni sul Thread UI Nativo**:
   - Gli effetti di scala al focus (`scale: 1.05`) e le dissolvenze incrociate del background Hero usano `react-native-reanimated` worklets che girano direttamente sul Render Thread a 60fps indipendentemente dal carico della CPU JavaScript.
3. **Virtualizzazione Avanzata con `@shopify/flash-list`**:
   - I caroselli della Home riutilizzano i componenti cella (`recycling`) anziché istanziarne di nuovi durante lo scorrimento, azzerando le pause del Garbage Collector.
4. **Lookup $O(1)$ nei Render di Griglia**:
   - Nella schermata di dettaglio con lotti fino a 25 episodi, l'avanzamento di visione (`watchProgress`) viene indicizzato in una mappa memoizzata in memoria, evitando chiamate ripetute a `JSON.parse` durante la navigazione D-Pad.

