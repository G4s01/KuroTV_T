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
        HomeScreen["HomeScreen (Caroselli Diretti SpatialNav)"]
        DetailScreen["DetailScreen (Split-Screen 10-foot)"]
        ScheduleScreen["ScheduleScreen (Palinsesto Settimanale)"]
        UpcomingScreen["UpcomingScreen (Catalogo In Arrivo)"]
        PlayerScreen["PlayerScreen (OSD Leanback & Smart Ending)"]
        SettingsScreen["SettingsHub & Spoke Pages (Unistyles)"]
    end

    Remote --> OS
    OS --> TVHandler
    TVHandler --> SpatialNav
    SpatialNav --> Sidebar
    SpatialNav --> HomeScreen
    SpatialNav --> DetailScreen
    SpatialNav --> ScheduleScreen
    SpatialNav --> UpcomingScreen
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
├── assets/                     # Asset grafici nativi (icone SVG compilate, banner 16:9, splash)
├── docs/                       # Documentazione tecnica modulare
├── plugins/                    # Expo Config Plugins (withTVOrientation)
├── scripts/                    # Script di automazione release e loader di test
│   ├── build-release.sh        # Pipeline interattiva compilazione, R2 & GitHub Release
│   └── mocks/                  # Mock moduli nativi per test runner Node.js
├── src/
│   ├── app/                    # Rotte Expo Router (Solo endpoint e layout)
│   │   ├── _layout.tsx         # Layout radice con TVEventHandler deduplicato e DeviceTypeProvider
│   │   ├── index.tsx           # Route Home
│   │   ├── detail.tsx          # Route Dettaglio Anime
│   │   ├── player.tsx          # Route Video Player
│   │   ├── schedule.tsx        # Route Palinsesto Settimanale
│   │   ├── upcoming.tsx        # Route Catalogo In Arrivo (/upcoming)
│   │   ├── search.tsx          # Route Ricerca e Filtri
│   │   ├── history.tsx         # Route Cronologia
│   │   ├── favorites.tsx       # Route Preferiti
│   │   └── settings/           # Stack Impostazioni Hub & Spoke (_layout, index, appearance, playback, sync, mal, source, search, history, about)
│   ├── components/             # Componenti riutilizzabili TV-First
│   │   ├── anime-card.tsx      # Locandina con focus glow e gradient overlay
│   │   ├── exit-modal.tsx      # Dialog TV Leanback di conferma uscita da divano
│   │   ├── header.tsx          # Header con orologio digitale e navigazione
│   │   ├── theme-icons.tsx     # Icone SVG native (OLED, Light, Pikachu, Orchid, Rainbow, Custom)
│   │   ├── tv-badge.tsx        # Badge metadati semantico Unistyles
│   │   ├── tv-button.tsx       # Bottone interattivo TV a 4 varianti
│   │   ├── tv-confirm-modal.tsx # Modale TV (`TVConfirmModal`) di conferma azioni critiche/rimozione
│   │   ├── tv-empty-state.tsx  # Stato vuoto con CTA autofocus
│   │   ├── tv-focusable.tsx    # Wrapper focus Reanimated con spring animation
│   │   ├── tv-screen.tsx       # Wrapper isolamento grafo navigazione spaziale
│   │   ├── tv-sidebar.tsx      # Sidebar retrattile con brand OLED puro (Home/Cerca/Palinsesto/Preferiti/Cronologia/Impostazioni/Esci)
│   │   └── update-modal.tsx    # Modal TV OTA updater con progress bar
│   ├── constants/              # Costanti applicative (`changelog.ts`: CURRENT_CHANGELOG e formatChangelog)
│   ├── hooks/                  # Hook riutilizzabili (useDpadPrefetch per prefetching D-Pad)
│   ├── screens/                # Schermate complete dell'applicazione (architettura modulare a 3 livelli)
│   │   ├── detail/             # Split-screen dettaglio, showcase 16:9 al focus, selettori batch scorrevoli, griglia 2D, trailer esterno e DetailCoverModal
│   │   ├── favorites/          # Griglia 2D responsive anime preferiti con alignInGrid
│   │   ├── history/            # Cronologia con card widescreen, rimozione selettiva e ripresa avanzamento
│   │   ├── home/               # Hero banner animato, caroselli orizzontali ("Prossime Uscite" -> /upcoming) e continua a guardare
│   │   ├── player/             # Video player ExoPlayer, OSD, scrubber timeline 60fps (scrub-state), quick speed bar, drawer continuo, skip prompt AniSkip e smart ending
│   │   ├── schedule/           # Palinsesto settimanale (/schedule) con strip giorni e griglia 2D alignInGrid
│   │   ├── search/             # Ricerca centrata con tastiera a schermo D-Pad, Gboard TV inline, ricerca vocale (`use-voice-dictation`, `SearchVoiceOverlay`), ricerca manuale integrata e cronologia ricerche
│   │   ├── settings/           # Architettura Hub & Spoke: Hub (index.tsx con Hero KuroSync & preview dinamiche) + 8 Spoke (`pages/`) + `components/` (SettingsHeader, SettingsCategoryRow, SettingsSubPageShell, MalSyncSummaryCard, section cards)
│   │   └── upcoming/           # Schermata dedicata In Arrivo (/upcoming) con griglia 2D paginata alignInGrid
│   ├── services/               # Logica di business e Data Layer
│   │   ├── anilist/            # Client GraphQL pubblico AniList
│   │   ├── aniskip/            # Client AniSkip API v2 per skip opening/ending/recap + mutua esclusione overlay
│   │   ├── kitsu/              # Client Kitsu Edge API, metadati episodi e cache MMKV
│   │   ├── mal/                # Integrazione passiva MyAnimeList (OAuth PKCE, scrobbling episodio e id-map store)
│   │   ├── media-session/      # Bridge tipizzato Android MediaSessionCompat, AudioFocus, throttling & diffing stato
│   │   ├── queries/            # Hook TanStack React Query
│   │   ├── scraper/            # Motore di scraping AnimeWorld, failover TLD automatico e parsers (home, detail, search, schedule, video)
│   │   ├── storage/            # Adapter MMKV sincrono e riconciliazione cronologia/continua a guardare (`continue-watching-sync.ts`)
│   │   ├── sync/               # Client KuroSync cloud cross-device con QR pairing TV
│   │   ├── updater/            # Servizio controllo versione OTA, `UpdateStore` reattivo (`usePendingUpdate`), verifica SHA-256 streaming nativa e intent Android Leanback
│   │   └── voice/              # Ricerca vocale Android TV (`launchVoiceSearchIntent`, fallback `SpeechRecognizer`, `ACTION_SEARCH`)
│   ├── theme/                  # Design system Unistyles (OLED Black, Pure White, Pikachu, Orchid, Rainbow, 6 ruoli HEX)
│   └── types/                  # Definizioni TypeScript tipizzate
├── android/app/src/main/       # Manifest Android TV (`allowBackup="false"`, `ACTION_SEARCH`, `@xml/searchable`), `network_security_config.xml`, `MainActivity.kt`, `KuroDeviceModule.kt` e `KuroMediaSessionManager.kt`
├── workers/
│   └── kuro-tv/                # Cloudflare Worker per reverse proxy protetto R2 (Range streaming, token timing-safe)
├── tests/                      # Suite test unitari, modulari ed E2E (838 test passati su 226 suite)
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
3. **Rendering Diretto senza Virtualizzazione nei Caroselli TV**:
   - I caroselli orizzontali adottano `SpatialNavigationScrollView horizontal` + `SpatialNavigationView direction="horizontal"` con rendering diretto limitato (fino a 25 elementi). La virtualizzazione (FlatList / FlashList) è severamente evitata nei caroselli TV poiché rimuoverebbe i nodi fuori schermo dallo spatial graph cartesiano, bloccando la navigazione orizzontale D-Pad.
4. **Lookup $O(1)$ nei Render di Griglia**:
   - Nella schermata di dettaglio e nella griglia episodi, l'avanzamento di visione (`watchProgress`) viene indicizzato in una mappa memoizzata in memoria, evitando chiamate ripetute a `JSON.parse` durante la navigazione D-Pad.
5. **Allineamento Colonna 2D con `alignInGrid`**:
   - Nei layout bidimensionali a griglia (tastiera a schermo TV, palette colori, griglie dense preferiti/cronologia), l'impostazione di `alignInGrid` sul contenitore verticale (`<SpatialNavigationView direction="vertical" alignInGrid>`) attiva `isIndexAlign = true` in LRUD, preservando l'esatto allineamento di colonna sui movimenti UP/DOWN.
6. **Reattività Temi In-Place & Stabilità Grafo Spaziale**:
   - Eliminazione di chiavi dinamiche con revisioni tema (`${currentTheme}`, `${themeRevision}`) sui contenitori principali. Unistyles aggiorna i token cromatici in-place via C++ JSI, evitando smontaggi del sotto-albero che provocherebbero la caduta del focus sulla sidebar o salti a inizio schermo.
7. **Isolamento Sidebar con Debounce 70ms e Normalizzazione Rotta**:
   - Per eliminare flash e aperture involontarie durante la transizione di caricamento, `TVSidebar` adotta un debounce di 70ms prima dell'espansione e calcola la rotta attiva tramite matching deterministico a sorgente singola (`cleanPath` e `index === activeIndex`).
8. **Lazy Persistent Mount con Isolamento Spaziale e Bounded Cache nel Player**:
   - Per cataloghi estesi (anche da 1000+ episodi come *One Piece*), il carosello adotta il *Lazy Persistent Mount*: il cassetto renderizza `null` prima della prima apertura salvaguardando le risorse per ExoPlayer; una volta aperto rimane montato isolando i nodi tramite `<SpatialNavigationRoot isActive={visible}>` e `pointerEvents="none"`, eliminando il loop quadratico $O(N^2)$ di smontaggio LRUD (`removeChildNode`). La finestra copertine è limitata a $\pm 4$ episodi, le card usano registrazione diretta con `SpatialNavigationFocusableView` (zero worklet di molla superflui), animazioni UI-thread Reanimated ultra-rapide (160ms/140ms), posizionamento istantaneo a 0ms e cache metadati bounded a 50 elementi.
9. **Selettore Batch Scorrevole in Testata & Zero Pulsanti Sopra/Sotto**:
   - Nella schermata di dettaglio, la navigazione tra scaglioni di episodi (blocchi da 20) risiede unicamente in una riga orizzontale scorrevole in alto (`SpatialNavigationScrollView horizontal` con `flex: 0`, `minHeight: 44px` e `overflow: 'visible'`). Sono tassativamente esclusi pulsanti di cambio batch sopra o sotto la griglia di episodi per preservare l'integrità del grafo cartesiano LRUD e garantire navigazione D-Pad continua.
10. **Conferma Uscita Leanback con `<ExitModal>`**:
    - Per evitare che pressioni involontarie del tasto Back da salotto provochino l'uscita immediata dall'applicazione, la schermata Home intercetta il tasto Back mostrando un dialog dedicato a 2 azioni (Annulla con autofocus / Esci con `BackHandler.exitApp()`) isolato nel proprio spatial root.
11. **Prefetching Reattivo D-Pad (`useDpadPrefetch`)**:
    - Un timer con debounce da 200ms al focus di una card avvia in background le query TanStack e il prefetch delle immagini verso la disk-cache di Expo Image, garantendo transizioni istantanee e zero attese quando l'utente preme OK.
12. **Sottosistema OTA ABI-Aware & Cloudflare R2 a Zero-Spreco**:
    - Per minimizzare l'impatto su memorie flash e connessioni Wi-Fi TV, il compilatore Gradle suddivide l'output nativo in ABI Splits (`arm64-v8a`, `armeabi-v7a`, `x86_64`, senza `universal`). Il client rileva le architetture hardware della TV via `Build.SUPPORTED_ABIS`, scarica selettivamente l'APK ottimale dal Worker `/tv/*` e verifica crittograficamente il checksum tramite `KuroDeviceModule.computeFileSha256` a streaming (buffer 64 KB). Sul bucket privato Cloudflare R2 (`RELEASES_BUCKET = "kuro-tv"`) vengono sovrascritti sotto `tv/` esclusivamente gli split `latest-<abi>.apk` e `tv/manifest.json`, azzerando i costi di storage.
13. **Home Hero: Focus Iniziale su Carosello in Evidenza, Ancoraggio y=0 e Backdrop Dinamico**:
    - All'avvio il cursore D-Pad si posiziona sulla prima card dei titoli in evidenza. L'impostazione di `additionalOffset={400}` combinato con `offsetFromStart={-380}` sul carosello orizzontale evita che lo scorrimento spinga la schermata verso il basso nascondendo l'anteprima Hero. Lo sfondo a tutto schermo viene mostrato solo quando un elemento in evidenza è a fuoco e dissolve a 0 al passaggio sulle righe inferiori, liberando la memoria GPU delle texture (`aspectRatiosCache` limitata a 100 voci con evizione FIFO).
14. **Listener Hardware Stabili & Caching Gradient Card (`AnimeCard` / `PlayerScreen`)**:
    - Nel Player Video, `DeviceEventEmitter('onHWKeyEvent')` e `window.addEventListener('keydown')` utilizzano un riferimento stabile (`remoteKeyHandlerRef`) per evitare teardown e ri-sottoscrizioni continue sui tick di riproduzione o transizioni AniSkip. I gradient overlay di `AnimeCard` e `DetailScreen` riusano tuple di colori statiche o memoizzate, azzerando allocazioni ripetitive durante lo scorrimento D-Pad.
15. **Hardening Sicurezza Android (`allowBackup="false"` & `network_security_config.xml`)**:
    - Il manifest Android disabilita il backup automatico (`android:allowBackup="false"`), applica `android:networkSecurityConfig="@xml/network_security_config"` per impedire traffico HTTP in chiaro indesiderato (con eccezioni mirate al dev loopback locale) e dichiara `<queries>` HTTPS per consentire l'apertura sicura di trailer YouTube tramite intent esterni.
16. **MediaSessionCompat Nativa, AudioFocus Unificato & Bridge Throttling (`KuroMediaSessionManager.kt`)**:
    - Integrazione nativa `androidx.media:media:1.7.0` gestita via `plugins/withTVOrientation.js` con `showNotificationControls={false}` e `disableFocus` su `<Video>` per evitare conflitti di Audio Focus. Diffing metadati, throttling `>= 1000ms` sul bridge, artwork bitmap bounded (`<= 512px`, `RGB_565`), persistenza attraverso `onHostPause()` per Google Assistant e deduplicazione tasti `KEYCODE_MEDIA_*` in `MainActivity.kt`.


