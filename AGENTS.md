# 🤖 AGENTS.md — Regole & Standard di Progetto per Agenti AI

Questo documento stabilisce le regole architetturali, i vincoli e le convenzioni inderogabili per qualsiasi agente AI o sviluppatore che lavora sul codebase **KuroTV**.

---

## 🎯 1. Filosofia di Progetto: TV-First & Leanback

KuroTV è un'applicazione concepita **esclusivamente per Android TV e schermi da salotto**. Non è un'app mobile adattata.

### Regole Tassative di UX & Navigazione TV
1. **TV-First, Leanback & Supporto Additivo Tastiera Fisica & Mouse**:
   - L'interfaccia rimane concepita prioritariamente per telecomando Android TV / Google TV (Frecce Direzionali D-Pad, OK/Select, Back, Play/Pause) senza richiedere gesti touch o swipe obbligatori.
   - Supporta in modo nativo e **additivo** sia tastiere fisiche USB/Bluetooth sia mouse collegati a Google TV senza alterare il grafo LRUD né la navigazione da divano:
     - `ReactFeatureFlags.dispatchPointerEvents = true` in `MainApplication.onCreate()` abilita i W3C Pointer Events (`onPointerEnter`, `onPointerLeave`, `onPointerDown`, `onClick`) sia nel tree principale sia nei `<Modal>`.
     - Il passaggio del cursore mouse commuta `DeviceContext` su `'remotePointer'` in `<TVScreen>` / `<TVFocusable>` / `<TVSidebar>`, attivando l'evidenziazione visiva e i callback `onFocus` senza provocare auto-scroll indesiderati di `SpatialNavigationScrollView`; la pressione di un tasto D-Pad ripristina automaticamente `'remoteKeys'`.
     - Click protetti su `<TVFocusable>` e card cliccabili: distinzione `button === 0` (click sinistro → `onSelect`) vs `button === 2` (click destro → `onLongSelect` se presente, altrimenti fallback Back centralizzato in `<TVScreen>`), con soglia anti-drag (`12px`).
     - Rotella del mouse (`MotionEvent.ACTION_SCROLL`) e tasto laterale `BUTTON_BACK` gestiti in `MainActivity.dispatchGenericMotionEvent` verso `src/services/pointer/` (`MouseScrollRegistry` compatibile con `SpatialNavigationScrollView`/`CustomScrollView` senza patch in `node_modules/`).
2. **Navigazione Spaziale Bidimensionale & Divieto Virtualizzazione su Caroselli**:
   - Ogni componente interattivo deve essere incapsulato in `<TVFocusable>` o registrato con `react-tv-space-navigation`.
   - Raggruppare sempre gli elementi in righe (`SpatialNavigationView direction="horizontal"`) o colonne (`direction="vertical"`).
   - **Mai virtualizzare caroselli o righe orizzontali TV con `FlashList` o `FlatList`**: i nodi virtualizzati fuori schermo non esistono nello spatial graph, impedendo a `react-tv-space-navigation` di calcolare i movimenti e bloccando la navigazione orizzontale. Usare sempre `SpatialNavigationScrollView horizontal` + `SpatialNavigationView direction="horizontal"` con rendering diretto (es. `.slice(0, 25)`).
   - Ogni schermata deve essere racchiusa nel wrapper radice `<TVScreen>` per gestire l'attivazione automatica del focus root.
3. **Registrazione Nodi LRUD & Gestione Contenitori Dinamici**:
   - In `@bam.tech/lrud` / `react-tv-space-navigation`, i nodi registrati dinamicamente senza un contenitore esplicito vengono accodati in fondo all'albero di navigazione.
   - Quando una riga o sezione orizzontale è condizionale (es. "Continua a guardare" o cronologia), racchiudere **tutte le righe della schermata** all'interno di un contenitore verticale esplicito `<SpatialNavigationView direction="vertical">` dotato di una `key` dinamica che ne rifletta lo stato (es. `key={`home-rows-container-${continueWatching.length > 0 ? "cw" : "nocw"}`}`).
   - Questo forza la rimozione e re-inizializzazione del sotto-albero LRUD nell'esatto ordine visivo dall'alto verso il basso, impedendo al cursore D-Pad di saltare sezioni dinamiche durante lo scorrimento verticale.
4. **Headroom, Focus Scaling (1.05x / `focusScale`) & Clearance di Taglio Bordi**:
   - **Headroom per Caroselli Orizzontali**: I componenti con animazione di focus scaling (`scale: 1.05` di default, o `focusScale` personalizzato es. `1.03` su bottoni/banner larghi) aumentano le dimensioni fisiche al focus. Nei caroselli orizzontali (`SpatialNavigationScrollView horizontal`), l'altezza o `minHeight` del contenitore (`carouselScrollView`, `carouselRow`) deve soddisfare rigorosamente la formula:
     $$\text{minHeight} \ge \text{itemHeight} \times \text{focusScale} + 6\text{px}$$
     *(Es. card da 220px $\rightarrow$ 231px al focus `1.05x` $\rightarrow$ contenitore `minHeight: 238px`)*. Un contenitore troppo basso forza ricalcoli di layout ad ogni pressione orizzontale D-Pad, provocando salti verticali incontrollati della visuale della schermata.
   - **Clearance ai Bordi dello Schermo**: Mantenere sempre `overflow: 'visible'` nei contenitori di scorrimento orizzontale e un padding laterale di sicurezza (almeno `12-16px`), evitando che la prima card a sinistra o l'ultima a destra subiscano il taglio del focus ring o dell'ombra.
5. **Gestione Centralizzata Tasto Back & Esc (`<TVScreen onBack={...}>`)**:
   - La gestione dell'uscita/ritorno deve essere unificata e a sorgente singola.
   - **Mai registrare listener `BackHandler.addEventListener` o listener autonomi di chiusura per `Escape`** nei singoli componenti o schermate quando sono avvolti in `<TVScreen>` (ad eccezione dell'uscita da un campo `TextInput`/`EditText` a fuoco in `MainActivity.kt` e dei `<Modal>` nativi via `ReactModalHostView`).
   - Utilizzare sempre la prop `onBack={handleBack}` di `<TVScreen>`. `<TVScreen>` unifica `hardwareBackPress` (Android), evento `Escape` da tastiera fisica Android (`onHardwareKeyboardEvent`) e tasto `Escape` (Web/Desktop), deduplica gli eventi ed evita chiamate multiple contemporanee (come chiudere il video player e uscire involontariamente da due schermate contemporaneamente).
6. **Gestione Eventi Hardware Telecomando & Tastiera Fisica (`MainActivity.kt`, `src/services/keyboard/` & `_layout.tsx`)**:
   - **Deduplicazione Keyevent (`onHWKeyEvent`)**: I telecomandi Android TV emettono eventi hardware `ACTION_DOWN` e `ACTION_UP`. In `_layout.tsx` gli eventi devono essere deduplicati in un unico listener globale `DeviceEventEmitter.addListener('onHWKeyEvent')` che inoltra all'abbonato attivo in cima allo stack (`subscribers[subscribers.length - 1]`). Mai registrare contemporaneamente `TVEventHandler` e `DeviceEventEmitter` per evitare salti multipli (es. da 1 a 4 posizioni).
   - **Canale Tastiera Fisica (`onHardwareKeyboardEvent`) & Isolamento `EditText`/`TextInput`**:
     - `MainActivity.kt` (sincronizzato con `plugins/withTVOrientation.js`) emette `onHardwareKeyboardEvent` (`{ keyCode, eventKeyAction, key, char, code, isRepeat, shiftKey, ctrlKey, altKey, metaKey, isEditingText }`) per i tasti non-D-Pad (`A–Z`, `0–9`, punteggiatura e accenti risolti tramite `KeyEvent.getUnicodeChar(metaState)`, `Space`, `Backspace`/`Delete`, `Tab`, `PageUp`/`PageDown`, `Escape`) senza passarli a `ReactAndroidHWInputDeviceHelper`, evitando il conflitto `KEYCODE_SPACE → select` e doppie emissioni `0–9`/`delete`.
     - Quando un `EditText` (`<TextInput>`) ha il focus nativo in `MainActivity`, i tasti di scrittura/cursore/invio vengono instradati direttamente all'`EditText` (`focusedEditText.dispatchKeyEvent(event)`) senza emettere `onHWKeyEvent`; `KEYCODE_ESCAPE` e `KEYCODE_TAB` sfocano il campo ripristinando il focus root, mentre `DPAD_UP`/`DPAD_DOWN` sfocano il campo e lasciano muovere `SpatialNavigation`. Analoga guardia JS (`isTextInputFocused()` in `_layout.tsx`) protegge i `<TextInput>` montati dentro `<Modal>` (`ReactModalHostView`).
     - `_layout.tsx` instrada da `onHardwareKeyboardEvent` `Tab`/`Shift+Tab`, `PageUp`/`PageDown`, `Space` (solo fuori da `/search`, `/player` e `TextInput`) verso `SpatialNavigation`, e `Ctrl+F`/`Ctrl+K` verso `/search` (escluso `/player`).
   - **Integrità Tasti di Sistema & Shortcut Ricerca/Voce**: In `MainActivity.kt`, i tasti D-pad e multimediali consumano l'evento sulla root view (`return true`), mentre `KEYCODE_BACK`, `KEYCODE_VOLUME_UP`, `KEYCODE_VOLUME_DOWN` e `KEYCODE_VOLUME_MUTE` devono sempre essere delegati a `super.dispatchKeyEvent(event)`. Quando `KuroMediaSessionManager.isSessionActive()` è attivo nel player, i tasti `KEYCODE_MEDIA_*` (`isMediaTransportKey`) vengono instradati esclusivamente a `KuroMediaSessionManager.handleActivityMediaKeyEvent` (con deduplicazione `(keyCode, downTime)`) evitando la doppia esecuzione `onHWKeyEvent` + `MediaSessionCompat.Callback`. I tasti `KEYCODE_VOICE_ASSIST`, `KEYCODE_ASSIST`, `KEYCODE_SEARCH` (su `ACTION_DOWN` con `repeatCount == 0`, consumando `ACTION_UP`) e `onSearchRequested()` emettono `voiceSearch`, mentre `ACTION_SEARCH` / `SEARCH_ACTION` (`@xml/searchable`) viene gestito via `handleSearchIntent()` + `KuroDeviceModule.pendingSearchQuery` / `onSearchQueryIntent` *(nota: su Google TV certificati `PhoneWindowManager` intercetta globalmente il tasto Assistente verso `katniss` prima dell'Activity)*.
   - **Scorciatoie Tastiera in Player & Ricerca**: In `SearchScreen`, la digitazione fisica Unicode (inclusi `Space`, `Backspace`, `Delete` e caratteri accentati) ancora automaticamente il focus sulla barra `CERCA` così `Invio` avvia subito la ricerca. In `PlayerScreen`, `onHardwareKeyboardEvent` (e `keydown` Web) gestisce `Space`/`K` (Play/Pausa o conferma scrub), `J`/`L` (`±10s` o `±5s` in scrub), `M` (Muto `<Video muted>`), `S` (Salta/Prossimo AniSkip) lasciando `Esc` a `<TVScreen onBack>`.
   - **Back & Mouse Back / Right-Click**: In `<TVScreen>`, anche `onMouseButtonEvent` (`BUTTON_BACK`) e click destro non consumati da azioni `onLongSelect` confluiscono nello stesso `handleBack()` centralizzato.
   - **Back Handler su Tab Secondarie**: Poiché `TVSidebar` naviga via `router.replace(route)`, `<TVScreen withSidebar>` intercetta il tasto Back quando `pathname !== '/'` reindirizzando alla Home (`/`) per impedire l'uscita accidentale dall'app.
   - **Controlli Mouse nel Player**: `PlayerOSDControls` espone timeline cliccabile/trascinabile (`onSeekToTime`, preservando `showBackButton = false`), il movimento/click sul video gestisce OSD e Play/Pausa, `PlayerEpisodeCard` supporta hover+click e `PlayerEpisodesDrawer` / `PlayerQuickControls` sono richiudibili con il mouse senza aggiungere `<TVFocusable>` extra al grafo LRUD.
7. **Offsets di Scorrimento e Titoli di Sezione**:
   - Configurare sempre `offsetFromStart` sufficientemente ampio (minimo `110-120px` in schermate con scroll verticale come Home e Impostazioni) per garantire che i titoli di sezione non vengano tagliati o scorrano fuori dallo schermo quando una card prende il focus.
   - Sull'Hero in testata, usare `additionalOffset={1000}` su `<TVFocusable>` per ancorare la vista a `y = 0` ed evitare scroll indesiderati verso il basso.
8. **Focus Feedback Evidente, Bordo Focus 2px & Prevenzione Doppi Anelli**:
   - Lo stato `:focused` deve essere chiaramente distinguibile a 3 metri di distanza dallo schermo:
     - Scala aumentata (es. `scale: 1.05` con Reanimated spring).
     - Bordo focus ring ad alto contrasto da 2px (`theme.colors.focusRing`).
     - Elevazione/ombra netta `#000000` (shadowOpacity 0.35, shadowRadius 4) e background differenziato (`theme.colors.focusCard`). Mai usare bagliori sfocati o `focusGlow`/`focusRing` come `shadowColor`.
   - **Prevenzione Salti di Layout (Sub-pixel Jitter)**: Gli elementi interattivi devono avere `borderWidth: 2` anche nello stato non a fuoco (con `borderColor: 'transparent'` o colore bordo base) per mantenere costante il box-model ed evitare micro-spostamenti (0.5px - 1px) all'acquisizione del focus.
   - **Divieto Anelli Concentrici Sdoppiati (`noOuterBorderFocused`)**: Se un pulsante o elemento figlio renderizza già il proprio bordo o background evidenziato al focus (es. `roleCardInner`, `wrenchButtonInner`, tasti virtuali della tastiera a schermo o schede con padding interno), passare `focusedStyle={styles.noOuterBorderFocused}` (`borderWidth: 0, backgroundColor: 'transparent'`) a `<TVFocusable>` e impostare `borderWidth: 0, borderColor: 'transparent'` sul contenitore esterno per evitare l'antiestetico sdoppiamento del bordo focus.
   - **Larghezza Minima Pulsanti in TVFocusable**: L'inner container di `<TVFocusable>` imposta `width: '100%'`. Nei layout orizzontali flex, i bottoni di azione (es. "RIPRODUCI", "PREFERITI") devono specificare un `minWidth` proporzionato alla scala compatta monospace (es. `>= 148px` su azioni Hero, `136px` / `160px` su `TVButton` `md` / `lg`) e padding orizzontale adeguato per impedire il troncamento dei testi o il clipping dell'anello di focus al momento della selezione.
9. **Griglie Intelligenti 2D per Dati Densi (Episodi, Tastiere Virtuali e Palette)**:
   - Mai renderizzare liste dense o estese (come decine o centinaia di episodi) su una singola riga orizzontale infinita.
   - Utilizzare un layout a griglia 2D reattivo: calcolare le colonne dinamicamente tramite `useWindowDimensions()` (es. da 2 a 6 colonne in base alla larghezza effettiva dello schermo), suddividere la lista in righe (chunking) e comporre righe orizzontali `<SpatialNavigationView direction="horizontal">` nidificate in una colonna verticale.
   - **Allineamento Colonna 2D con `alignInGrid`**: Per griglie bidimensionali (come tastiere a schermo TV o palette colori), applicare `alignInGrid` al contenitore verticale (`<SpatialNavigationView direction="vertical" alignInGrid>`). Questo attiva `isIndexAlign` in LRUD, garantendo che lo scorrimento D-Pad UP/DOWN mantenga l'allineamento perfetto della colonna anziché saltare all'inizio della riga.
   - **Uniformazione Batching a 20 Episodi**: Raggruppare sempre gli episodi in scaglioni uniformi da 20 (`chunkEpisodes(..., 20)`), garantendo corrispondenza 1:1 con i tetti di paginazione delle API dei metadati e ottimale divisione in righe e colonne.
   - **Selettori Batch Orizzontali Superiori & Contenimento Scaglioni**:
     - Nella schermata Dettagli (`DetailEpisodesGrid`), la selezione tra gli scaglioni di episodi (1-20, 21-40, 41-60...) avviene tramite una riga orizzontale scorrevole posizionata in alto (`SpatialNavigationScrollView horizontal` con `styles.batchTabsScrollView` + `SpatialNavigationView direction="horizontal"`).
     - **Contenimento Carosello Batch & Header Trasparente**: Il carosello degli scaglioni è racchiuso nel wrapper `batchTabsContainer` con `overflow: 'hidden'` per impedire che lo scorrimento orizzontale dei tab travalichi il contesto o si sovrapponga al pannello hero sinistro. L'intestazione `rightHeader` adotta sfondo trasparente (`backgroundColor: 'transparent'`) per integrarsi coerentemente con il backdrop sfumato.
     - **Divieto assoluto di pulsanti per cambiare batch sopra o sotto la griglia**: Mai renderizzare pulsanti orizzontali come "CARICA EPISODI PRECEDENTI" o "CARICA ALTRI EPISODI". Tali pulsanti appesantiscono la visuale, spezzano la navigazione continua dello spatial graph e introducono ridondanza rispetto ai selettori batch.
     - **Pulsanti Verticali Laterali per Avanzamento Sezione (Destra/Sinistra)**:
       - **Design Sottile, Delicato & Semitrasparente**: Ai lati della griglia episodi risiedono due pulsanti verticali a colonna continua (`styles.batchSideButton` con larghezza 44px, `alignSelf: 'stretch'`, `height: '100%'`, `paddingTop: 8`, `paddingBottom: 60`). L'inner container (`styles.batchSideButtonInner`) è una capsula sottile da 24px (`borderRadius: theme.radius.full`), con sfondo semitrasparente tramite token semantici Unistyles (`theme.colors.surfaceGlass` in idle, `theme.colors.surfaceGlassElevated` al focus — zero `rgba` hardcoded), bordo 2px in idle (`transparent`), anello focus `theme.colors.focusRing` ed elevazione netta. Contiene esclusivamente un singolo simbolo centrato (`CaretLeft` o `CaretRight` size 18) senza testi ridondanti o badge, garantendo massima eleganza visiva e leggerezza leanback.
       - Quando `episodeBatches.length > 1`, sui confini dove un pulsante laterale non è attivo viene renderizzato un segnaposto invisibile non interattivo (`batchSidePlaceholder`, larghezza 44px) e il calcolo della larghezza disponibile adotta un offset fisso costante (`sideButtonsOffset = 96`). Questo assicura che le dimensioni delle card e il numero di colonne rimangano rigorosamente identici e che la griglia non subisca salti orizzontali di 44px al cambio batch.
       - **Integrità Albero Spaziale LRUD & Handoff Automatico Focus (`gridOuterContainer`)**: Il wrapper orizzontale della griglia adotta la chiave dinamica `key={`episodes-grid-${activeBatchIndex}-outer`}`. Questo forza la re-inizializzazione dell'intero sotto-albero LRUD nell'esatto ordine cartesiano orizzontale (Sinistra $\rightarrow$ Griglia $\rightarrow$ Destra), impedendo che nodi condizionali vengano accodati in fondo al grafo creando trappole di navigazione. L'avanzamento scaglione (sia tramite i pulsanti laterali sia tramite i tab superiori) trasmette sempre `targetEp` a `handleSelectBatch`, consentendo alla prima puntata del nuovo scaglione di acquisire immediatamente il focus via `autoFocus` ed evitando blocchi del cursore D-Pad sulle bande laterali.
       - Consentono di avanzare o retrocedere rapidamente di sezione con un singolo click D-Pad laterale (es. premendo RIGHT dall'ultima colonna o LEFT dalla prima colonna) senza dover risalire ogni volta alla barra superiore.
     - **Prevenzione Collasso Yoga (`flex: 0` & `overflow: 'visible'`)**: La scrollview dei batch tabs (`batchTabsScrollView`) deve impostare rigorosamente `flex: 0`, `minHeight >= 38px` e `overflow: 'visible'`. Il contenitore `rightHeader` deve anch'esso mantenere `overflow: 'visible'` per impedire che `CustomScrollView` (avente default `flex: 1`) collassi ad altezza 0 in un header privo di vincolo di altezza, garantendo scorrimento D-Pad orizzontale fluido anche per serie estese con decine di scaglioni.
10. **Card Episodi 16:9, Showcase Dinamico & Fallback Copertina**:
    - **Griglia Episodi con Anteprima 16:9**: Ogni card episodio nella griglia deve renderizzare un'anteprima 16:9 (`thumbnail` da Kitsu o AnimeWorld). Se la miniatura specifica della puntata è assente, applicare sempre il fallback sulla copertina o banner della serie (`backdropUrl || posterUrl`), evitando riquadri grigi o box vuoti.
    - **Showcase Dinamico al Focus nel Pannello Sinistro**: Al focus D-Pad su una card episodio a destra, il pannello sinistro sostituisce dinamicamente la panoramica con l'ingrandimento della copertina dell'episodio, il titolo canonico **su singola riga completa senza troncamenti** (`numberOfLines={1}`, `adjustsFontSizeToFit`, `minimumFontScale={0.4}` e scaglioni font-size dinamici) e la descrizione/sinossi completa non interrotta (senza clamp di righe, scrollabile nel pannello).
    - **Persistenza Azioni Rapide per Navigazione LRUD**: La barra delle azioni rapide (`actionButtonsRow`) a sinistra deve rimanere costantemente montata e raggiungibile premendo D-Pad `LEFT` dalla griglia episodi; quando riceve il focus, ripristina la panoramica generale dell'anime (`setFocusedEpisode(null)`).
11. **Auto-Hide & OSD TV**:
    - I controlli a schermo (OSD nel video player) devono nascondersi automaticamente dopo un breve timeout di inattività (es. 4 secondi) e riapparire alla prima interazione D-Pad.
12. **Drawer Episodi nel Player con Carosello Continuo & Inspector Superiore**:
    - **Carosello Continuo Senza Paginazione & Grafo LRUD Ininterrotto**: Eliminati i pulsanti di salto batch fisso (precedente/successivo da 20). Tutti gli episodi della serie scorrono in un flusso continuo nel carosello orizzontale (`SpatialNavigationScrollView horizontal` + `SpatialNavigationView direction="horizontal"`). Tutti gli episodi sono registrati nel grafo cartesiano LRUD (`allEpisodes.map`), garantendo continuità assoluta e azzerando i blocchi di scorrimento ai confini anche su cataloghi da 1000+ episodi.
    - **Sliding Window Dinamica a 9 Episodi**: L'episodio a fuoco funge da ancora (`metadataAnchor`). Vengono richiesti dinamicamente i metadati per l'intervallo `[ancora - 4, ancora + 4]` (9 episodi max), con supporto completo per le serie che partono dall'episodio 0 (`detailEpisodes[0].number`). Le dipendenze `useMemo` sono disaccoppiate da `activeDrawerEpisode?.number` per evitare fetch ridondanti.
    - **Avanzamento a Scaglioni di 2**: Quando il focus si sposta di almeno 2 episodi rispetto all'ancora (`|diff| >= 2`), l'ancora si adegua a multipli di 2 (`Math.floor(diff / 2) * 2`), precaricando in anticipo miniature e sinossi nella direzione di scorrimento. `handleFocusEpisode` utilizza `metadataAnchorRef` per garantire stabilità referenziale (`[]`).
    - **Cache Cumulativa Limitata (50 elementi) & Isolamento per Anime**: I metadati caricati vengono conservati in `accumulatedMetadataMap` (con pruning a 50 elementi massimi più vicini all'ancora) per garantire rendering istantaneo durante lo scorrimento all'indietro; la mappa viene svuotata automaticamente al cambio di anime (`animeSlug`).
    - **Finestra Copertine Bounded ($\pm 4$) & Fallback Banner**: Nel carosello orizzontale la decodifica delle bitmap è riservata esclusivamente a $\pm 4$ episodi intorno a quello selezionato (max 9 immagini in memoria; all'esterno fallback ultra-leggero). Se Kitsu non possiede la miniatura specifica della puntata (frequente per episodi > 60/100), la card adotta come fallback la copertina/banner della serie (`seriesFallbackThumbnail`), evitando riquadri vuoti.
    - **Sinossi Inspector con Fallback su Trama Serie**: Nell'inspector superiore, se Kitsu non fornisce la sinossi dell'episodio specifico, viene applicato il fallback sulla trama generale dell'anime (`animeDetail?.synopsis`), scongiurando scritte di errore o box privi di testo.
    - **Animazioni UI-Thread Rapide (160ms/140ms), Lazy Persistent Mount & Static Key (Regola 16)**: Apertura e chiusura ultra-scattanti su UI-thread via Reanimated (`translateY` + `opacity`: entrata 160ms/150ms cubic out, uscita 140ms/130ms cubic in) con `pointerEvents="none"` in uscita per prevenire focus trap. Il drawer adotta un montaggio pigro e persistente (Lazy Persistent Mount: renderizza `null` prima della prima apertura, rimane montato una volta aperto isolando i nodi tramite `<SpatialNavigationRoot isActive={visible}>`), eliminando il loop $O(N^2)$ di smontaggio LRUD (`removeChildNode`). Il contenitore verticale adotta una chiave statica (`key="drawer-vertical-container"`). All'apertura, `scrollDuration` è inizialmente a 0ms per posizionamento istantaneo senza scatti, passando a 200ms per la navigazione D-Pad successiva. La lista di card è memoizzata con `useMemo` per evitare re-mapping su cambi di stato secondari.
    - **Card Episodi con Piena Fedeltà Visiva & Zero Worklet Spring**: `PlayerEpisodeCard` incapsula direttamente `SpatialNavigationFocusableView` con `<DefaultFocus enable>` sulla sola puntata corrente, eliminando worklet pesanti di spring scale e timer di focus imperativi. Mantiene anello di focus 2px ad alto contrasto sull'inner container, prop `focusedStyle={styles.noOuterBorderFocused}` sull'outer container per prevenire sdoppiamento bordi (Regola 8), icona Phosphor `TelevisionSimple` nel fallback e overlay uniforme `LinearGradient` per massima leggibilità.
    - **Inspector Superiore**: Sopra il carosello risiede la sezione inspector (`drawerPreviewSection`) con fermo-immagine 16:9, badge, titolo canonico e sinossi completa dell'episodio a fuoco o in riproduzione.
13. **Overlay di Errore nel Player & Ripristino Robusto ("Riprova")**:
    - L'overlay di errore deve essere racchiuso in un contenitore verticale esplicito `<SpatialNavigationView direction="vertical">` contenente la riga `<SpatialNavigationView direction="horizontal">` per garantire la corretta navigazione orizzontale D-Pad tra "Riprova", "Prova Server Alternativo" e "Torna Indietro".
    - L'azione di riprova (`handleRetry`) deve invalidare la cache di React Query (`queryClient.invalidateQueries`), smontare il componente `<Video>` durante la fase di retry (`!isRetrying`), ri-risolvere automaticamente lo stream migliore da zero (sempre la massima qualità offerta tramite `resolveBestStreamUrl()`, preservando il master manifest in presenza di audio demuxato `#EXT-X-MEDIA:TYPE=AUDIO`) e rimontare il player con `playerRetryKey` solo a risoluzione completata per prevenire crash a catena di ExoPlayer.
14. **Pulizia UI & Controlli Condizionali (Zero Elementi Fantasma)**:
    - Componenti di selezione o controlli secondari (es. il selettore del server video) devono essere renderizzati **solo ed esclusivamente se esistono alternative concrete** (`servers.length > 1`). Non lasciare elementi fantasma non operativi nell'albero di navigazione.
15. **Quick Controls Player Monoriga & Chiusura Immediata con D-Pad GIÙ**:
    - Premendo D-Pad `UP` durante la riproduzione video, si apre l'overlay rapido semplificato (`PlayerQuickControls`).
    - L'overlay presenta **esclusivamente una singola riga orizzontale** (`SpatialNavigationView direction="horizontal"`) con le opzioni di velocità di riproduzione (`[0.75x, 1.0x, 1.25x, 1.5x, 2.0x]`), senza aggiungere righe Server o Qualità (la scelta server resta in `Detail` e `PlayerErrorOverlay`; nessuna selezione manuale della qualità video è esposta su TV).
    - Subito sotto la riga dei pulsanti, è posizionato un indicatore visivo con icona `CaretDown` e testo conciso ("PREMI GIÙ PER CHIUDERE").
    - Premendo D-Pad `DOWN`, l'overlay dei controlli rapidi viene immediatamente chiuso (`setActiveOverlay(null)`), garantendo un flusso di interazione immediato senza ostacolare la visione.
16. **Reattività Dinamica Temi & Preservazione Focus TV (Divieto `key` dinamiche con `themeRevision`)**:
    - Il cambio tema (OLED, Light, Pikachu, Custom) o la modifica dei ruoli colore personalizzati aggiorna gli stili in-place tramite Unistyles senza distruggere o rimontare l'albero React.
    - **Divieto assoluto di `key` dinamiche su sezioni e contenitori TV** (es. `key={`...-${currentTheme}-${themeRevision}`}` o `key={`favorites-grid-${rt.themeName}`}`): la distruzione e rigenerazione del contenitore rimuove temporaneamente i nodi LRUD, provocando la perdita istantanea del focus verso `<TVSidebar>` (con fastidioso lampeggio/apertura della sidebar) e il successivo furto di focus verso il primo elemento (`autoFocus`).
    - Utilizzare sempre `key` statiche per le sezioni e griglie. I componenti e `<TVFocusable>` si iscrivono allo stato reattivo del tema tramite `useUnistyles()` e `rt.themeName`, aggiornando colori e bordo focus (`theme.colors.focusRing`) a runtime senza alcun salto o scatto visivo.
17. **Layout Ricerca Centrato, Modalità Manuale con Tasto Unito & Disaccoppiamento Impostazioni**:
    - Nella schermata di Ricerca (`src/screens/search/`), la tastiera virtuale TV e la barra di input devono essere centrate orizzontalmente sullo schermo (`alignItems: 'center'`, `alignSelf: 'center'`).
    - **Tasto Integrato per Ricerca Manuale**: Quando la ricerca è in modalità manuale (`searchMode === 'manual'`), la barra integra sul lato destro un pulsante d'azione unito (`searchBarTrigger`) con accento visivo differenziato (`theme.colors.primary` in idle, `theme.colors.focusRing` al focus con testo e icona `theme.colors.background`) recante la dicitura "CERCA".
    - **Bypass Debounce e MinChars in Manuale**: In modalità manuale, sia il timer di debounce sia il limite sui caratteri minimi (`minChars`) sono bypassati: la ricerca parte istantaneamente al click sulla barra o sul pulsante CERCA anche con query brevi da 1 o 2 lettere.
    - I suggerimenti di ricerca popolari devono essere contenuti con adeguati margini laterali per prevenire tagli o overflow fuori dai bordi dello schermo.
    - Le impostazioni sul comportamento di ricerca (modalità automatica/manuale, soglia caratteri, debounce) sono escluse dalla schermata Ricerca e risiedono **esclusivamente** nella sotto-pagina dedicata `RICERCA` delle Impostazioni (`/settings/search`, `SearchSettingsPage` + `SearchSection`).
18. **Selettore Profilo Rapido in TVSidebar (Parità Mobile `TabletNavigationRail`)**:
    - Nella testata superiore di `<TVSidebar>` (al posto del banner logo statico, come su `TabletNavigationRail` mobile), risiede il **Selettore Profilo** interattivo (`profileItem`, centrato a `36px` nella barra chiusa `72px` con avatar circolare `34×34`, iniziale del profilo + pallino stato sincronia o icona `SignIn` se non connesso).
    - Con sidebar espansa (`216px`), mostra nome profilo e stato (`Cambia profilo` / `Sincronia...` / `Accedi / Collega`) allineati verticalmente alle etichette del menu, con bordo focus `2px` (`theme.colors.focusRing`) navigabile via D-Pad `UP` dalla prima voce.
    - La selezione apre direttamente `SyncProfileSwitcherModal` (se connesso) o `TvPairingModal` / `SyncMasterLoginModal` tramite `<TVScreen withSidebar>`, isolando il `SpatialNavigationRoot` e gestendo il tasto Back centralizzato.
    - Il banner ufficiale `assets/images/tv-banner.png` rimane utilizzato per il launcher Android TV Leanback in `app.json`.
19. **Isolamento Voce Attiva in TVSidebar (`cleanPath` & Indice Univoco)**:
    - La voce attiva nella barra laterale deve essere calcolata tramite normalizzazione del percorso (`cleanPath = (pathname || '').replace(/\/$/, '') || '/'`) e vincolata a un indice unico autoritativo (`const isRouteActive = index === activeIndex`).
    - Mai verificare contemporaneamente `pathname === '' || pathname === '/'` dentro il loop delle singole voci: rende impossibile che 'HOME' rimanga evidenziata quando l'utente si trova in altre schermate (Cerca, Preferiti, Cronologia o Impostazioni).
20. **Startup Loading Screen Pulito & Debounce Espansione Sidebar (70ms)**:
    - **Neutralizzazione Scaling sul Loader**: La vista di caricamento all'avvio (`loadingContainerFocused` in Home) deve sopprimere rigorosamente l'effetto molla di focus scaling (`transform: [{ scale: 1 }]`), azzerare bordi, ombre ed elevazione (`borderWidth: 0, shadowOpacity: 0, elevation: 0`) per impedire il taglio e la deformazione dell'`ActivityIndicator`.
    - **Debounce Espansione Sidebar (70ms)**: In `TVSidebar`, `handleItemFocus` ritarda l'espansione di 70ms (`focusTimeoutRef`), annullabile immediatamente al blur: se durante il montaggio o passaggio da caricamento a contenuto il focus tocca transitoriamente la sidebar per un frame, la barra non si apre né lampeggia.
21. **Integrazione AniSkip Avanzata, Capitoli Timeline & Tasto Rapido SALTA / PROSSIMO TV**:
    - **Pillola Visiva Compatta & Mutua Esclusione (`computeAniSkipOverlayState`)**: Durante la riproduzione, `PlayerSkipPrompt` riceve stato reattivo da `computeAniSkipOverlayState()` (mai `useMemo(..., [])` stale su `aniSkipSettings`). Mostra in basso a destra (`right: 48, bottom: 44`, `focusable={false}`) una pillola fluttuante con icona `FastForward` e testo `'SALTA'` oppure `'PROSSIMO'` — **mai entrambi contemporaneamente**:
      - Se un ending (`ed` o `mixed-ed`) termina entro `ENDING_COINCIDE_END_THRESHOLD_SECONDS = 5` dalla fine episodio ed esiste un episodio successivo, `'PROSSIMO'` sostituisce `'SALTA'`.
      - Se esiste contenuto post-ending (`post-credits`) ed è disponibile l'episodio successivo, mostra `'SALTA'` durante l'ending e `'PROSSIMO'` solo dopo la conclusione/salto dell'ending.
    - **Finestra Temporale Configurabile (`buttonDuration`)**: Il prompt rimane visibile per la durata configurata in `AniSkipSettings.buttonDuration` (`5 | 10 | 15 | 0` dove `0` = intera durata dell'intervallo; default `10s`), svanendo poi delicatamente via Reanimated.
    - **Tasto Rapido Telecomando TV (Select / Enter / OK)**: In modalità manuale, la pressione del tasto OK esegue istantaneamente il seek a `interval.endTime` (o il passaggio all'episodio successivo su variante `'next'`). L'azione è protetta da guard di idempotenza (`skippedIntervalIds`) per scongiurare chiamate multiple al player in caso di click ripetuti. Se l'OSD è aperto con D-Pad GIÙ, i comandi di trasporto standard mantengono la priorità.
    - **Segmenti & Badge Capitoli su Timeline OSD / Seek**: La seekbar in `PlayerOSDControls` renderizza segmenti colorati per i capitoli (`op`, `ed`, `recap`, `post-credits`, `episode` tramite `computeTimelineChapters`) e mostra il badge capitolo (`getAniSkipChapterBadge`) anche su HUD `seekBadge` durante il seek D-Pad `Left`/`Right`.
    - **Riavvolgimento Video (Rewind Detection)**: Se il minutaggio torna a $\le 0.5\text{s}$ o prima dell'inizio della sigla, i flag di salto vengono azzerati consentendo di rivedere la sigla e ri-abilitando la comparsa del prompt o l'auto-skip.
    - **Pannello Impostazioni 'ANISKIP'**: Nella sotto-pagina `PLAYER` delle Impostazioni (`/settings/playback`, `PlaybackPage`), la sezione adotta il titolo essenziale `'ANISKIP'`, chiave statica `key="aniskip"`, selettore modalità a tre stati (`MANUALE`, `AUTOMATICO`, `DISATTIVATO`) con box descrizione dinamica, selettore durata pulsante (`buttonDuration`, visibile solo in `MANUALE`) e sotto-toggle (`OPENING`, `RECAP`, `ENDING` sotto `COSA SALTARE`, visibili solo se `mode !== 'disabled'`, con ritorno automatico a `'disabled'` se disattivati tutti).
22. **Gestione Uscita Leanback & Modal di Conferma (`ExitModal`)**:
    - **Intercettazione Back su Radice**: Quando l'utente preme il tasto Back sulla schermata radice (`pathname === '/'` in Home), per evitare chiusure accidentali durante la navigazione da divano con telecomando TV, l'app intercetta l'evento mostrando il componente `<ExitModal>` anziché terminare bruscamente il processo.
    - **Grafo LRUD Dedicato con SpatialNavigationRoot**: Il modal è incapsulato in `<SpatialNavigationRoot isActive={visible}>` per isolare il focus ed evitare che il cursore D-Pad si disperda nell'interfaccia retrostante.
    - **Layout Orizzontale a 2 Azioni**: Espone una riga orizzontale (`<SpatialNavigationView direction="horizontal">`) con due pulsanti: "ANNULLA" (con `autoFocus`, `variant="secondary"`) ed "ESCI" (`variant="primary"`).
    - **Chiusura Nativa Leanback**: La conferma invoca direttamente `BackHandler.exitApp()`, mentre l'annullamento (o una seconda pressione del tasto Back) chiude il dialog restituendo il focus all'elemento Home precedentemente attivo.
23. **Modal Visualizzatore Copertina HD (`DetailCoverModal`)**:
    - **Visualizzazione Poster a Tutto Schermo**: Nella schermata Dettaglio (`DetailScreen`), il pulsante "COPERTINA" apre `<DetailCoverModal>` per visualizzare l'artwork della serie o dell'episodio a piena risoluzione.
    - **AutoFocus e Uscita Istantanea**: Il pulsante di chiusura acquisisce automaticamente il focus (`autoFocus`), mentre lo sfondo e l'immagine rispondono al click D-Pad o al tasto Back per consentire un ritorno immediato alla scheda anime senza blocchi di navigazione.
24. **Griglie Responsive 2D per Preferiti e Cronologia**:
    - **Colonne Calcolate Dinamicamente**: Nelle schermate con cataloghi o card estese (Preferiti e Cronologia), il numero di colonne è calcolato a runtime in base alla larghezza effettiva dello schermo (`useWindowDimensions()`), garantendo una distribuzione armoniosa (da 2 a 6 colonne) sia su display 720p che su 1080p e 4K.
    - **Allineamento Colonna con `alignInGrid`**: Il contenitore verticale della griglia (`<SpatialNavigationView direction="vertical" alignInGrid>`) attiva `isIndexAlign = true` in LRUD, preservando l'allineamento cartesiano della colonna durante la navigazione verticale con D-Pad SU/GIÙ.
    - **Reattività Dinamica al Focus & Chiavi Statiche (Regola 16)**: Le schermate aggiornano la lista al focus e tramite listener reattivi di storage (`AppStorage`), utilizzando **sempre chiavi statiche** per i contenitori (es. `key="history-list"` in `HistoryScreen`, mai `key={`history-list-${history.length}`}`) per impedire la distruzione del grafo spaziale durante aggiornamenti sync in background.
25. **Cloudflare Worker Unificato & Private R2 Bucket Delivery (`workers/kuro-tv`)**:
    - **Bucket R2 Privato & Zero Egress Pubblico**: Le release binarie e i manifest risiedono in un bucket R2 strettamente privato (`RELEASES_BUCKET` o fallback `R2_BUCKET`), erogati esclusivamente tramite il Cloudflare Worker `kuro-tv` (`workers/kuro-tv/src/index.ts`).
    - **Routing Multi-Piattaforma & Retrocompatibilità**: Il Worker espone `/tv/manifest.json` + `/tv/*.apk` (chiavi R2 `tv/*`), `/mobile/manifest.json` + `/mobile/*.apk` (chiavi R2 `mobile/*`), e mantiene le rotte root `/manifest.json` e `/*.apk` come **alias retrocompatibili verso `tv/`** (con fallback root transitorio) per non rompere le TV già installate.
    - **Autenticazione Timing-Safe & Dynamic Token Injection**: Il worker valida il token con comparazione a tempo costante (`timingSafeEqual`), supportando `Authorization: Bearer <token>`, `X-OTA-Token: <token>` e `?token=<token>`, e inietta dinamicamente `?token=` in `manifest.apkUrl` e `manifest.apks`.
    - **Supporto HTTP Range Streaming (RFC 7233) & Whitelist APK**: Applica `SAFE_APK_REGEX` sui nomi file, risponde con `206 Partial Content` + header `Content-Range` e `Accept-Ranges: bytes`.
    - **Divieto Token Hardcoded**: È severamente vietato inserire token segreti hardcoded nel codice sorgente (`DEFAULT_OTA_TOKEN = ''`). I token sono gestiti unicamente tramite variabili d'ambiente (`EXPO_PUBLIC_OTA_TOKEN`) o secret store del worker (`wrangler secret put OTA_SECRET_TOKEN`).
26. **Hook Reattivo di Prefetch D-Pad (`useDpadPrefetch`)**:
    - Per azzerare i tempi di caricamento percepiti, al focus D-Pad su una card o elemento della Home (`useDpadPrefetch`), un timer con debounce di 200ms avvia il prefetching in background dei dati di dettaglio (`animeDetailQueryOptions`), dei flussi video di continuazione (`episodeVideoQueryOptions`) e delle bitmap di copertina/banner in memoria disco via `Image.prefetch`. Se l'utente scorre rapidamente con il telecomando, il timer viene azzerato evitando congestioni di rete.
27. **Home Hero: Focus Iniziale sui Titoli in Evidenza, Ancoraggio Verticale a y=0 e Backdrop Dinamico**:
    - **Focus Iniziale sul Carosello in Evidenza**: All'apertura dell'app sulla Home, il focus atterra sulla prima card del carosello titoli in evidenza (`autoFocus={index === 0}` sul primo elemento, `autoFocus={sliders.length === 0}` sull'azione "GUARDA ORA").
    - **Ancoraggio Scroll Verticale a y = 0**: Le card dell'Hero slider applicano `additionalOffset={400}` e la scrollview orizzontale imposta `offsetFromStart={-380}`. Per il contenitore verticale principale, questo produce $y \le 0$, impedendo allo scorrimento orizzontale D-Pad tra i titoli di spingere la visuale verso il basso e nascondere titolo, sinossi e anteprima dell'anime.
    - **Visibilità Condizionale dello Sfondo Hero**: Il backdrop a tutto schermo dell'anime selezionato rimane attivo **esclusivamente** finché il focus risiede su un contenuto in evidenza dell'Hero (`isFeaturedFocused`). Scendendo sulle righe inferiori (Continua a guardare, Novità, Tendenze), lo sfondo dissolve delicatamente a 0 in 350ms scaricando le texture GPU dalla memoria video.
    - **Adattamento Intelligente a Doppio Strato (Zero Bordi & Totality)**: Per evitare che le copertine verticali vengano sgranate o tagliate al 60% da uno zoom forzato, i poster verticali sono renderizzati con un layer d'ambiente a tutto schermo sfocato (`blurRadius={28}`, unico blur consentito su GPU Fire TV) a zero barre nere, combinato con la copertina nitida e non tagliata in risalto sulla destra (`adaptedCoverContainer` compatto per viewport `960×540dp`: target `height: 295`, `maxHeight: 310`, `contentFit="contain"`).
28. **Engine Player Confermato (`react-native-video`) & State Machine Watchdog (`playback-state.ts`)**:
    - **Engine Video Unico**: Il player TV utilizza esclusivamente `react-native-video` (nessuna migrazione a `expo-video`, nessuna patch Kotlin in `node_modules`).
    - **State Machine & Stall Watchdog**: Utilizza `playback-state.ts` per distinguere pause esterne vs buffering reale e monitorare gli stalli durante l'intento di riproduzione (`1200ms` buffering UI, `5000ms` `soft_kick`, `6000ms` pulsante D-Pad `"RICARICA STREAM"`, `11000ms` auto-reload stream alla posizione raggiunta).
    - **Integrità Lifecycle & Key Events**: Il salvataggio progressi su unmount usa ref dedicate (mai dipendenze che scattano durante il playback), trasmette sempre `totalEpisodes` e `isOngoing` a `AppStorage.saveWatchProgress`, rimuove `useTVEventHandler` in favore dell'unico listener globale `DeviceEventEmitter('onHWKeyEvent')` (Regola 6), e instrada `PlayerErrorOverlay.onBack` su `handleBackAction`.
   - **Integrazione Nativa Android `MediaSessionCompat` (`KuroMediaSessionManager.kt` & `src/services/media-session/`)**:
     - Gestita interamente tramite `plugins/withTVOrientation.js` (`androidx.media:media:1.7.0`, `KuroDeviceModule.kt`, `MainActivity.kt`) mantenendo `showNotificationControls={false}` e `disableFocus={isNativeMediaSessionSupported}` su `<Video>` (zero `VideoPlaybackService`, zero patch in `node_modules/`).
     - **Ciclo di vita Google Assistant**: `onHostPause()` in `KuroDeviceModule.kt` non deve **mai** rilasciare o disattivare `MediaSessionCompat` (perché l'overlay di Google Assistant mette l'Activity in `onPause()`); il rilascio avviene solo su `releaseMediaSession()`, `onHostDestroy()` o `invalidate()`.
     - **Zero Bridge Spam & Stabilità Listener**: Sincronizza i metadati con diffing (`artwork` bitmap bounded `<= 512px` in `RGB_565`) e `PlaybackStateCompat` su transizioni/velocità/seek con throttling `>= 1000ms` durante la riproduzione (mai dentro `useFrameCallback` dello scrubbing). Sottoscrive `"onMediaSessionAction"` tramite ref stabile (`mediaSessionActionHandlerRef`) senza churn di listener.
29. **Conferme D-Pad (`TVConfirmModal`), Long-Press `OK` (`Directions.LONG_ENTER`) & Esclusione Download**:
    - **Obbligo `TVConfirmModal` (Zero `Alert.alert`)**: È vietato usare `Alert.alert` nativo o eseguire azioni distruttive senza conferma. Svuota Cronologia, Svuota Cache, Reset Dati App, Disconnetti KuroSync e la rimozione selettiva di voci dalle liste richiedono `<TVConfirmModal>` con `<SpatialNavigationRoot isActive={visible}>` (sul modello di `<ExitModal>`).
    - **Long-Press `OK` Deterministico**: In `src/app/_layout.tsx`, `longSelect` deve essere mappato a `Directions.LONG_ENTER` (`"long_enter"`, mai `Directions.ENTER`). `<TVFocusable>` espone `onLongSelect` per consentire la rimozione tombstone-safe da `Continua a guardare`, `Cronologia` e `Preferiti` (affiancata da azione esplicita in `Detail`).
    - **Esclusione Download Offline su TV**: Su Android TV / Google TV / Fire TV non vengono implementati download video locali (`download-service.ts`, SAF) per limiti di storage flash (8–16 GB) e restrizioni SAF su FireOS.
30. **Schermata Palinsesto (`/schedule`) & Ricerca TV Essenziale (Senza Filtri UI)**:
    - **Voce Dedicata in `TVSidebar`**: Il Palinsesto settimanale risiede nella rotta `/schedule` (`src/screens/schedule/`) accessibile direttamente da `TVSidebar` (`Home`, `Cerca`, `Palinsesto`, `Preferiti`, `Cronologia`, `Impostazioni`, `Esci`). Adotta strip orizzontale giorni (`Lun..Dom`, `autoFocus` su oggi), banner prossima uscita e griglia 2D `alignInGrid`.
    - **Ricerca TV Pulita, Dettatura Vocale, Tastiera Fisica & Gboard TV**: Su Android TV `SearchScreen` **non espone pulsanti o modali di filtri avanzati** (`SearchFiltersModal` rimossa perché eccessiva per telecomando D-Pad): mantiene la barra di ricerca centrata (con `searchBarTrigger` in modalità manuale e apertura inline di `<TextInput>` per Gboard TV cliccando a query vuota o tramite il tasto tastiera dedicato), supporto diretto a tastiera fisica Unicode-aware via `onHardwareKeyboardEvent` (con auto-focus sulla barra `CERCA`), barra vocale ordinata in `keyboardRoot` keyed su `isVoiceAvailable` (`DETTATURA VOCALE`, `<Keyboard>` e lingua `IT`/`EN`, via `KuroDeviceModule.launchVoiceSearchIntent` + fallback automatico `SpeechRecognizer` in-app con `SearchVoiceOverlay` e `SearchVoiceAlternatives`), tastiera virtuale `alignInGrid`, `SearchHistoryChips` cancellabili per `SEARCH_HISTORY` e `SearchSuggestions` / `SearchResultsGrid`. Il supporto parser lato `search.parser.ts` resta disponibile nei servizi condivisi.
31. **Impostazioni Hub & Spoke, KuroSync TV-First & Adattamento Android TV**:
    - **Integrazione Opzionale in Impostazioni (Hub & Spoke)**: Nessun blocco di login al primo avvio. La sezione Impostazioni adotta uno stack Expo Router dedicato `src/app/settings/` (`_layout.tsx`, `index.tsx` Hub e 8 sotto-pagine Spoke: `appearance`, `playback`, `sync`, `mal`, `source`, `search`, `history`, `about`). L'Hub (`src/screens/settings/index.tsx`) mostra la Hero Card KuroSync (avatar circolare, stato `SINCRONIZZAZIONE...`/`SINCRONIZZATO`/`OFFLINE`, pulsante rapido `CAMBIA`/`ACCEDI`, banner alert aggiornamento condizionale da `UpdateStore`) e 8 righe categoria (`SettingsCategoryRow`) con preview live aggiornate al focus (`useFocusEffect`) e tramite listener di storage/sync/MAL/updater.
    - **Adattamento TV & Esclusioni Mobile**: Sono tassativamente omesse le impostazioni mobile touch/telefono non compatibili con Android TV (`NAVBAR DI SISTEMA`, `PlayerTapDelay`, `Download` / `Solo Wi-Fi` / `SAF`, `BatterySettingsCard`, `QrScannerModal`, `AuthorizeTvModal`). Le sotto-pagine usano `<SettingsSubPageShell>` + `<SettingsHeader>` con `<TVScreen onBack={...}>` senza sidebar.
    - **KuroSync (`SyncPage` + modali D-Pad)**: `KuroSyncSection` vive nella sotto-pagina `/settings/sync` (accompagnata da `MalSyncSummaryCard` verso `/settings/mal`) e apre modali D-Pad isolate (`TvPairingModal`, `SyncMasterLoginModal`, `SyncProfileSwitcherModal`) più `TVConfirmModal` per la disconnessione.
    - **TV Pairing (`POST /api/pair/start` + `GET /api/pair/status`)**: `TvPairingModal` mostra a sinistra PIN 6 caratteri gigante + countdown 300s e a destra QR SVG pure-JS su `react-native-svg` (`verifyUrl`), effettuando polling con header obbligatorio `X-Pair-Secret` e `deviceType: 'tv'`, `platform: 'android-tv' | 'fire-tv'`.
32. **Integrazione MyAnimeList (MAL) Passiva via KuroSync**:
    - **Divieto OAuth Browser Locale**: Sulla TV sono vietati `expo-web-browser` e `withMalCustomTabs.js`. La sessione `malAuth` viene ereditata automaticamente da KuroSync (`deltas.malAuth`) e rinnovata via `refresh_token`.
    - **Aggiornamento episodi dal player**: solo con `pureMalIdRef` (`detail.malId`), attivando `autoSyncMode: 'episodes'` di default alla ricezione di un `malAuth` valido (configurabile da `MalSection` in Impostazioni); nessuna schermata dedicata alle liste MAL su TV.
    - **Separazione `pureMalIdRef` vs AniSkip**: Gli aggiornamenti alle liste MAL usano esclusivamente `detail.malId` (`pureMalIdRef`), mai il fallback AniList riservato ad AniSkip.
33. **Modalità Scorrimento Timeline Persistente 60fps UI-Thread con Anteprima Live a Schermo Intero (`PlayerTimelineScrubber` & `scrub-state.ts`)**:
    - **Tap Breve vs Pressione Prolungata Ibrida**: Su `PlayerScreen` (`!osdVisible && !isModalActive && !hasError`), la pressione breve D-Pad `Left`/`Right` (`< SCRUB_HOLD_TRIGGER_MS = 240ms`) esegue lo skip rapido `±10s`, mentre la pressione prolungata (hold nativo `≥ 240ms`, raffiche sintetiche `ACTION_UP → ACTION_DOWN ≤ 85ms` tipiche di X11/emulatore, oppure `3` pressioni rapide ≤ `340ms`) attiva la **Modalità Scorrimento Timeline Persistente** (`isScrubbing = true`) pausando `<Video>` (`paused={paused || isScrubbing}`).
    - **Anteprima Live a Schermo Intero sul Player Principale (Single Decoder)**: Al posto di una copertina statica o di un secondo decoder video, il `<Video>` principale già attivo esegue seek throttled (`SCRUB_LIVE_SEEK_THROTTLE_MS = 260ms`, filtro duplicati `SCRUB_LIVE_SEEK_MIN_DELTA_SECONDS = 0.75s` via `shouldIssueLivePreviewSeek`) durante lo scorrimento continuo e seek immediato allo stop o ai micro-step `±5s`, mostrando direttamente il fotogramma reale a tutto schermo con indicatore di seek discreto (`onSeek={handleVideoSeek}` / `isPreviewSeeking`). Le query metadati Kitsu restano inattive durante il playback e usano `malId: effectiveMalId` nel cassetto episodi (`episodesDrawer`).
    - **Arresto Istantaneo al Rilascio & Conferma/Annullamento Espliciti**: Il movimento del cursore è pilotato separatamente dalla SharedValue `scrubAdvancing` dentro `useFrameCallback(..., false)`: al rilascio di `Left`/`Right`, `scrubAdvancing` si ferma immediatamente (`0ms` su hold nativo, `≤ SCRUB_ADVANCE_STOP_MS = 65ms` su raffiche X11/burst) congelando la posizione senza slittamenti, mentre la timeline resta aperta in attesa di **micro-regolazioni `±5s`** (`SCRUB_FINE_STEP_SECONDS`) con tap brevi, **nuova pressione prolungata** (`SCRUB_REHOLD_TRIGGER_MS = 190ms`), **conferma con `OK`/`PlayPause`** (`commitScrubbing()`, che evita doppi `seek` ridondanti tramite `shouldCommitSeekAfterPreview`), o **annullamento con `Back`/`Esc`/`Menu`** (`cancelScrubbing({ restorePosition: true })`, che ripristina il video su `scrubOriginTimeRef`). `Up`/`Down` restano inibiti durante lo scrub per prevenire aperture accidentali di OSD o cassetti.
    - **HUD Timeline UI-Thread Zero-Churn**: Pillola compatta flottante (`SCRUB_PREVIEW_PILL_WIDTH = 176`, timestamp, delta relativo, capitolo AniSkip, velocità condizionale `1X..8X`), stelo agganciato al cursore e barra capitoli AniSkip scorrono a 60fps su UI thread via `useAnimatedStyle`; le etichette testuali sono sincronizzate con throttling (bucket 85ms / cambio secondo intero) via `useAnimatedReaction` + `scheduleOnRN` (da `react-native-worklets`, usando `.get()`/`.set()` React Compiler safe) e montaggio anticipato a `duration > 0`.
    - **Sincronia JS ↔ UI Sicura in Reanimated 4 (`mutables.native.ts`)**: Poiché `SharedValue.set()` su thread JS accoda mutazioni asincrone via `scheduleOnUI` senza aggiornare la cache locale `latest` prima dell'esecuzione UI, la macchina a stati telecomando su JS deve leggere **esclusivamente** ref sincroni (`isScrubAdvancingRef`, `scrubDirectionRef`) e il mirror protetto per epoca (`writeScrubCurrentTimeFromJS`, `readCurrentScrubTimeOnJS`, `handleScrubUiSync`), evitando letture `.get()` stantie durante raffiche ravvicinate o riaperture successive dello scrub.

---

## 🎨 2. Design System con Unistyles

Il progetto utilizza **esclusivamente** `react-native-unistyles` per la gestione di stili e temi.

### Regole per lo Styling
1. **Nessun Colore Hardcoded (Hex o `rgba`) & Trasparenze Semantiche**:
   - È vietato l'uso di codici esadecimali diretti (`#000`, `#FFF`, `#3B82F6`) o stringhe `rgba(...)` sparse nei componenti, negli helper (`helpers.ts`) e negli stylesheet delle schermate (inclusi gradient scrim e badge capitoli). Utilizzare sempre esclusivamente i token in [`src/theme/unistyles.ts`](src/theme/unistyles.ts):
     - Superfici e bordi leggeri: `surfaceGlass`, `surfaceGlassElevated`, `borderSubtle`, `primaryTint` (calcolato dinamicamente via `hexToRgba` su tutti i 6 temi incluso `custom`), `scrimStart`/`scrimMid`/`scrimEnd`/`scrimStrong`, `textOnPrimary` e token capitoli `chapter*`.
     - **Zero `BlurView` extra**: non introdurre effetti blur aggiuntivi che saturano la GPU di Fire TV Stick (mantenere solo `blurRadius={28}` sull'ambient layer di `HomeHero`).
     ```ts
     const styles = StyleSheet.create((theme) => ({
       container: {
         backgroundColor: theme.colors.surfaceGlass,
         padding: theme.spacing.lg,
         borderRadius: theme.radius.md,
         borderWidth: 1,
         borderColor: theme.colors.borderSubtle,
       },
     }));
     ```
2. **Purezza del Tema OLED, Pure White & Palette Ufficiale Pikachu (5 Colori Pokémon)**:
   - Il tema `oled` deve rimanere **Nero Puro (#000000)** per garantire spegnimento dei pixel, zero backlight bleed e contrasto infinito su display TV OLED.
   - Il tema `light` adotta **Pure White (#FFFFFF)** per l'uso in ambienti fortemente illuminati.
   - Il tema `pikachu` segue rigorosamente la **palette ufficiale a 5 colori Pokémon**:
     - `Lemon (Xona)` (`#FAD61D`): Primario e accenti in Dark, bordo in Light.
     - `Dixie` (`#E19720`): Warning e primary hover.
     - `Attention Red` (`#F62D14`): Errore/distruttivo in Dark, primario e accenti in Light.
     - `Oiled Cedar` (`#811E09`): Focus ring, primary hover e bordo attivo in Light.
     - `African Turquoise` (`#000000`): Sfondo nero in Dark OLED, testo di contrasto in Light.
3. **Motore di Personalizzazione Dinamica, Immutabilità dei Preset & Tema Custom Dedicato**:
   - **Immutabilità dei Temi Preset**: I temi `oled`, `light` e `pikachu` sono rigorosamente non modificabili. Selezionandoli, la modalità di personalizzazione si chiude immediatamente.
   - **Tema Personalizzato Indipendente**: La personalizzazione colore opera **esclusivamente** sul tema `custom` salvato in `StorageKeys.CUSTOM_COLORS_CUSTOM` (`settings.customColors.custom`), senza mai intaccare i default di fabbrica di OLED o Light.
   - **Pulsanti Temi Quadrati 1:1 & Card Wrench Unita**:
     - I pulsanti dei temi in Impostazioni sono sole icone SVG quadrate a proporzione fissa compatta (`42x42px` in rework, `aspectRatio: 1`), con riga contenitore a `minHeight >= itemHeight * 1.05 + 6px` (`>= 54px`) per soddisfare l'headroom del focus scaling (`1.05x`).
     - Il pulsante del tema Default alterna Dark/Light dal singolo pulsante con icona `OledIcon`.
     - Il pulsante di selezione del tema Custom e la chiave inglese di modifica sono uniti visivamente in un unico elemento a 2 segmenti continui ([`customThemeCellWrapper`](src/screens/settings/settings.styles.ts)), dove il pulsante sinistro seleziona il tema e quello destro attiva la modifica.
   - **Integrazione Nativizzata Icone SVG ([`src/components/theme-icons.tsx`](src/components/theme-icons.tsx))**:
     - Le icone vettoriali (`OledIcon`, `LightIcon`, `PikachuIcon`, `CustomIcon`) risiedono direttamente come componenti React Native SVG compilati nel bundle bytecode Hermes release (`.hbc`), con reattività runtime tramite `useUnistyles()` e `rt.themeName`.
   - Il sistema espone 6 ruoli cromatici completi: `primary` (Accento), `background` (Sfondo), `card` (Schede/Superfici), `text` (Testo), `focusRing` (Bordo Focus) e `focusCard` (Scheda Focus), mantenendo `primaryTint` sincronizzato dinamicamente.
   - Nel selettore dei ruoli cromatici TV (`rolesRow`), distribuire i 6 riquadri in modo proporzionale (`width: '100%'`, `flex: 1`, `minWidth: 0`), mantenendo swatch e testi HEX compatti per prevenire troncamenti di testo o overflow laterale su schermi 960dp.
4. **Larghezza e Allineamento nei Contenitori Scrollabili**:
   - Nei contenitori verticali a scorrimento (es. `SettingsScreen`), applicare sempre `width: '100%'` o `alignSelf: 'stretch'` alle righe interne (`rowInner`, card wrapper) per impedire il restringimento o collasso visivo dei testi descrittivi.
5. **Tipografia TV 100% Monospace, CAPS LOCK Obbligatorio & Iconografia Vettoriale**:
   - **Font Monospace Allineato a Mobile**: Utilizzare esclusivamente `FONT_MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' })` tramite `theme.typography.fontFamily` (zero `.ttf` esterni o dipendenze `expo-font`), propagando esplicitamente `fontFamily` e `letterSpacing` in ogni stylesheet e componente (poiché `theme.typography` non si applica automaticamente senza referenziare `fontFamily`).
   - **Scala Compatta `960×540 dp`**: I token `theme.typography` (`hero: 30/36`, `title: 22/28`, `subtitle: 16/22`, `body: 13/18`, `caption: 11/15`) e `theme.spacing` (`4/8/12/16/24/32`, `screenHorizontal: 32`, `screenVertical: 24`) sono calibrati per compensare l'ampiezza dei glifi monospace in maiuscolo mantenendo leggibilità nitida a 3 metri.
   - **Totalmente CAPS LOCK**: Ogni stile `<Text>` di tutta l'applicazione (titoli, sottotitoli, bottoni, chip, impostazioni, modali, OSD e toast) deve applicare `textTransform: 'uppercase'`. Fanno eccezione **unicamente** i `<TextInput>` (URL mirror, credenziali KuroSync, codici HEX) per non alterare i dati digitati.
   - Le icone vettoriali SVG personalizzate (es. `<SunMoon />`) devono definire geometrie matematicamente valide: negli archi ellittici/circolari il raggio $r$ deve rispettare la disuguaglianza $r \ge \frac{D}{2}$ (dove $D$ è la distanza cordale tra i punti) per scongiurare archi degeneri a linea zero su motori SVG nativi.

### Componenti UI TV Condivisi & Riutilizzabili (`src/components/`)
Per garantire uniformità visiva, coerenza di interazione D-Pad ed eliminare duplicazioni verbose in tutta l'applicazione:
1. **Pulsanti Interattivi TV (`<TVButton>` in `src/components/tv-button.tsx`)**:
   - Usare sempre `<TVButton>` per pulsanti d'azione, conferme, navigazione secondaria o pulsanti solo icona.
   - Incapsula internamente `<TVFocusable>` con bordo da 2px costante in idle (`borderWidth: 2, borderColor: 'transparent'`), prevenendo jitter sub-pixel al focus.
   - Imposta `focusedStyle={styles.noOuterBorderFocused}` su `<TVFocusable>` e delega lo stile di focus all'inner container per evitare doppi anelli di focus concentrici.
   - Varianti supportate: `variant="primary" | "secondary" | "danger" | "ghost"`.
   - Dimensioni compatte (`960×540 dp`): `size="sm" | "md" | "lg" | "icon"` (`sm: minWidth 92, minHeight 32`; `md: minWidth 136, minHeight 38`; `lg: minWidth 160, minHeight 42`; `icon: 40x40px`), sempre con `fontFamily` monospace e `textTransform: 'uppercase'`.
2. **Badge & Chip Semantici (`<TVBadge>` in `src/components/tv-badge.tsx`)**:
   - Usare sempre `<TVBadge>` per metadati, punteggi di gradimento, chip dei generi, stato della serie (In corso / Finito), anno di uscita e disponibilità server.
   - Varianti semantiche rigorosamente legate ai token Unistyles: `variant="default" | "primary" | "secondary" | "success" | "warning" | "error" | "subtle"`.
   - È vietato l'uso di stringhe `rgba(...)` o codici colore esadecimali hardcoded: associare sempre i token del tema (`theme.colors.success`, `theme.colors.warning`, `theme.colors.error`, `theme.colors.surfaceGlass`, `theme.colors.primaryTint`, `theme.colors.borderSubtle`).
   - Applica automaticamente `fontFamily: theme.typography.fontFamily` + `textTransform: 'uppercase'` e supporta un'icona opzionale con spaziatura integrata (`icon`).
3. **Stati Vuoti Standardizzati (`<TVEmptyState>` in `src/components/tv-empty-state.tsx`)**:
   - Per schermate o liste prive di dati (ricerca senza risultati, preferiti o cronologia vuoti), utilizzare `<TVEmptyState>`.
   - Espone `icon`, `title`, `subtitle`, `actionLabel` e `onAction`, integrando internamente un `<TVButton>` configurato con `autoFocus` per non intrappolare il focus D-Pad.
4. **Header di Schermata (`<ScreenHeader>` / `<TVHeader>` in `src/components/header.tsx`)**:
   - Usare `<ScreenHeader title="..." subtitle="..." size="hero" | "title" | "subtitle" />` per le intestazioni delle pagine.
   - Non introdurre timer, orologi `setInterval` o logiche di navigazione hardcoded non conformi all'interno dei componenti header.

---

## 🏛️ 3. Architettura Modulare delle Schermate & Standard di Decomposizione

Tutte le schermate principali di KuroTV adottano una struttura modulare standardizzata e scalabile articolata in livelli gerarchici rigorosamente separati (per `settings/`, struttura Hub & Spoke con stack `src/app/settings/*` e sotto-pagine in `src/screens/settings/pages/`):

```
src/screens/<screen>/
├── index.tsx                # File orchestratore compatto (stato, data fetching, spatial root)
├── components/              # Sotto-componenti e sezioni isolate
│   ├── ComponentA.tsx
│   └── ComponentB.tsx
└── <screen>.styles.ts       # Foglio di stile unico Unistyles per l'intero dominio
```

### Regole Tassative di Decomposizione & Sviluppo Modulare
1. **Orchestratore Snello (`index.tsx`)**:
   - Ha l'**esclusiva responsabilità** di gestire l'orchestrazione: integrazione con React Query hooks, parametri di navigazione (`useLocalSearchParams`), stato locale principale, montaggio del wrapper radice `<TVScreen onBack={...}>` e coordinamento dei callback tra sotto-componenti.
   - **Divieto di Inflazione Monolitica**: Non inserire mai centinaia di righe di JSX in linea o logiche di rendering secondarie complesse direttamente in `index.tsx`. Se un blocco UI supera 40-50 righe di JSX o possiede un proprio sotto-albero D-Pad, estrarlo immediatamente in `components/`.
2. **Sotto-Componenti Isolati (`components/*.tsx`)**:
   - Ogni componente figlio deve risiedere in un file autonomo sotto `src/screens/<screen>/components/`.
   - Riceve i dati e le funzioni di callback tramite interfaccia TypeScript esplicita e tipizzata (`<ComponentName>Props`).
   - Gestisce internamente solo il proprio layout e la registrazione dei nodi D-Pad locali (tramite `<SpatialNavigationView>` o `<TVFocusable>`).
3. **Foglio di Stile Centralizzato Unico (`<screen>.styles.ts`)**:
   - Tutti gli stili della schermata e dei relativi sotto-componenti devono essere definiti **esclusivamente** nel file `<screen>.styles.ts` condiviso tramite `StyleSheet.create((theme) => ({ ... }))`.
   - È vietata la creazione di stili dispersi o inline `StyleSheet.create` multipli dentro i file dei sotto-componenti. Questa convenzione unificata evita la frammentazione stilistica, garantisce coerenza nei token del tema Unistyles e accelera la manutenzione del design system.
4. **Mappa dei Moduli Schermata Esistenti & Pianificati**:
   - `src/components/`: componenti condivisi TV tra cui `<TVScreen>`, `<TVSidebar>`, `<TVFocusable>` (con supporto `onLongSelect`), `<ExitModal>`, `<TVConfirmModal>`, `<UpdateModal>`.
   - `src/screens/home/`: `index.tsx`, `home.styles.ts`, `components/` (`HomeHero.tsx`, `HomeCarouselRow.tsx`, `HomeContinueWatchingRow.tsx` con badge `"IN PARI"` e long-press rimozione).
   - `src/screens/detail/`: `index.tsx`, `detail.styles.ts`, `helpers.ts`, `components/` (`DetailHeroPanel.tsx`, `DetailEpisodesGrid.tsx`, `DetailEpisodeCard.tsx`, `DetailCoverModal.tsx`).
   - `src/screens/player/`: `index.tsx`, `player.styles.ts`, `helpers.ts` (con `resolveBestStreamUrl()` per selezionare sempre la variante massima offerta, preservando il master manifest quando presente `#EXT-X-MEDIA:TYPE=AUDIO`), `playback-state.ts`, `scrub-state.ts` (macchina a stati pura & worklet velocità accelerata per scrub timeline), `components/` (`PlayerOSDControls.tsx` con segmenti/badge capitoli AniSkip, `PlayerTimelineScrubber.tsx` con pillola HUD flottante 60fps UI-thread su anteprima video live a schermo intero, `PlayerEpisodesDrawer.tsx`, `PlayerEpisodeCard.tsx` memoizzato, `PlayerQuickControls.tsx` con riga singola velocità di riproduzione e hint D-Pad GIÙ — senza prop morte di qualità/server/audio, `PlayerSkipPrompt.tsx` con mutua esclusione `'SALTA'`/`'PROSSIMO'`, `PlayerEndingModal.tsx`, `PlayerErrorOverlay.tsx`).
   - `src/screens/search/`: `index.tsx`, `search.styles.ts`, `helpers.ts`, `use-voice-dictation.ts`, `components/` (`SearchVirtualKeyboard.tsx` centrata a schermo con `keyboardRoot` LRUD-safe e `<TextInput>` Gboard TV inline, `SearchResultsGrid.tsx`, `SearchSuggestions.tsx` con clearance margini, `SearchHistoryChips.tsx` per `SEARCH_HISTORY`, `SearchResultsSkeleton.tsx`, `SearchVoiceOverlay.tsx`, `SearchVoiceAlternatives.tsx`). Disaccoppiata da opzioni di configurazione ricerca (spostate in Impostazioni) e priva di `SearchFiltersModal`.
   - `src/screens/schedule/`: `index.tsx`, `schedule.styles.ts`, `components/` (schermata Palinsesto `/schedule` con banner prossima uscita, strip giorni `Lun..Dom` e griglia 2D `alignInGrid`).
   - `src/app/settings/` & `src/screens/settings/`: **Architettura Hub & Spoke** (`_layout.tsx` Stack + `index.tsx` Hub + 8 Spoke `/settings/{appearance,playback,sync,mal,source,search,history,about}` in `src/screens/settings/pages/`, **nessuna `QualitySection`** — `preferredQuality: 'auto'` resta deprecato in `AppStorage`/`SyncManager` solo per compatibilità D1/Mobile — e **nessuna sezione `downloads`/`Navbar`/`PlayerTapDelay`/`BatterySettingsCard`** incompatibile con Android TV):
     - **Hub (`src/screens/settings/index.tsx`)**: Hero Card KuroSync (`hubHeroCard` con avatar profilo/login, stato live `SINCRONIZZAZIONE...`/`SINCRONIZZATO`/`OFFLINE`, azione rapida `CAMBIA`/`ACCEDI` e banner condizionale aggiornamento OTA verso `/settings/about`) + 8 `SettingsCategoryRow` con preview live dinamiche.
     - **`pages/AppearancePage.tsx` (`/settings/appearance`)**: `AppearanceSection.tsx` (griglia temi `oled`/`pikachu`/`orchid`/`rainbow` con doppio stato scuro/chiaro + badge Sole/Luna e `custom` + `color-customizer-modal.tsx`; omessa `NAVBAR DI SISTEMA`).
     - **`pages/PlaybackPage.tsx` (`/settings/playback`)**: `AniSkipSection.tsx` (`OFF`/`MANUALE`/`AUTO`, durata condizionale 8 step `5S..∞` solo in `MANUALE`, chip `INTRO`/`RECAP`/`OUTRO` condizionali con auto-`OFF` + opzione TV `AUTOPLAY PROSSIMO`; omesso `PlayerTapDelaySlider`).
     - **`pages/SyncPage.tsx` (`/settings/sync`)**: `KuroSyncSection.tsx` (stato `CONNESSO`/`NON ATTIVO`, link `KUROTV_S` e modali TV D-Pad `TvPairingModal.tsx`, `SyncMasterLoginModal.tsx`, `SyncProfileSwitcherModal.tsx`; omessi `QrScannerModal` e `AuthorizeTvModal`) + `MalSyncSummaryCard.tsx` verso `/settings/mal`.
     - **`pages/MalPage.tsx` (`/settings/mal`)**: `MalSection.tsx` (Client ID personalizzato, `AUTO-SYNC PLAYER`, soglia episodi, preferenza audio AnimeWorld `CHIEDI`/`SUB`/`ITA`, coda offline, reset ignorati e disconnessione con `<TVConfirmModal>`).
     - **`pages/SourcePage.tsx` (`/settings/source`)**: `MirrorSection.tsx` (chip TLD `.AC`/`.SO`/`.TV`, URL personalizzato con `APPLICA` e feedback).
     - **`pages/SearchSettingsPage.tsx` (`/settings/search`)**: `SearchSection.tsx` (ricerca `AUTOMATICA`/`MANUALE`, soglia 1-5 caratteri, debounce 250-1500ms).
     - **`pages/HistoryPage.tsx` (`/settings/history`)**: `RetentionSection.tsx` (doppia timeline `historyRetentionDays` e `searchHistoryRetentionDays` a 5 step `OFF`/`30GG`/`60GG`/`90GG`/`ON`, più cancellazioni protette da `<TVConfirmModal>`).
     - **`pages/AboutPage.tsx` (`/settings/about`)**: `StorageSection.tsx` (cache immagini + reset di fabbrica protetto da `<TVConfirmModal>`) + `UpdaterSection.tsx` (specifiche tecniche, changelog switcher `NUOVA V<x>`/`CORRENTE` da `src/constants/changelog.ts`, OTA inline con download/SHA-256/install senza `BatterySettingsCard`).
     - **Shell & Componenti Spoke (`src/screens/settings/components/`)**: `SettingsHeader.tsx`, `SettingsCategoryRow.tsx`, `SettingsSubPageShell.tsx`, `MalSyncSummaryCard.tsx`.
   - `src/screens/favorites/`: `index.tsx` (orchestratore compatto per lista preferiti con `ScreenHeader`, `AnimeCard` e rimozione long-press con `<TVConfirmModal>`).
   - `src/screens/history/`: `index.tsx` (orchestratore per cronologia con `ScreenHeader`, `key="history-list"` statica, card widescreen, progressi e rimozione long-press con `<TVConfirmModal>`), `helpers.ts`.
5. **Procedura per Nuove Feature & Modifiche**:
   - Se una modifica introduce un nuovo elemento UI o una nuova sezione funzionale:
     1. Creare o aggiornare il sotto-componente in `src/screens/<screen>/components/`.
     2. Aggiungere le regole di stile corrispondenti in `src/screens/<screen>/<screen>.styles.ts` usando esclusivamente i token semantici `theme.colors.*` (zero colori esadecimali o rgba non conformi).
     3. Integrare il componente in `src/screens/<screen>/index.tsx` fornendo le props necessarie.
     4. Rispettare i vincoli di navigazione spaziale (wrap in `<SpatialNavigationView>`, container verticali LRUD stabili con key dinamica).
     5. Aggiornare o estendere la suite di test contrattuale (`tests/<screen>-modular.test.ts` e `tests/theme.test.ts`) per validare exports, stili e assenza di valori hardcoded.

---

## 💾 4. Gestione Dati, Cache & Servizi

1. **Storage Nativo MMKV v4 (`AppStorage`), Retention & Logica "IN PARI"**:
   - Utilizzare `src/services/storage/` per tutte le operazioni di persistenza locale (impostazioni, preferiti, cronologia, progressi video, ricerche, cache palinsesto, code sync e scope MAL).
   - **API MMKV v4 & Unistyles Reali**: `KuroTV_T` utilizza `react-native-mmkv` v4 (`createMMKV()`, `storage.remove(key)`) e `react-native-unistyles` + `react-native-nitro-modules` reali: non copiare mai API MMKV v3 (`new MMKV()`, `.delete()`) né i mock Metro del client Mobile.
   - **Divieto di Resurrezione Locale**: `getContinueWatching()` non deve mai fare fallback su `getWatchHistory()` quando `CONTINUE_WATCHING` è vuoto. `setTld()` deve rimuovere eventuale `customDomain` obsoleto per mantenere coerenza al riavvio.
   - **Retention, Pruning & "IN PARI"**: Supportare `HistoryRetentionDays = -1` (disattivato), `endingThresholdSeconds` in `saveWatchProgress()`, `pruneOldProgress(200, 60)`, listener reattivi (`subscribe`) per aggiornare le schermate dopo pull in background, e `continue-watching-sync.ts` (`isCaughtUp`, check passivo Home + check periodico 4h + refresh manuale).
   - Non istanziare AsyncStorage o storages lenti. MMKV garantisce letture/scritture sincrone in C++ a zero latenza.
2. **Data Fetching con React Query**:
   - Tutte le chiamate di rete asincrone (catalogo AnimeWorld, dettaglio, palinsesto, video streaming) passano per `@tanstack/react-query`.
   - Configurare `staleTime` elevati (minimo 5 minuti per catalogo, 7 giorni per metadati statici Kitsu) per prevenire ricaricamenti continui durante la navigazione D-Pad.
   - Sfruttare le funzioni di prefetching (`prefetchAnimeDetail`, `prefetchEpisodeVideo`) al focus degli elementi.
3. **Resilienza dello Scraper, Filtri Ricerca & Integrità ID/Slug**:
   - Gestire sempre graceful degradation, failover automatico sui mirror TLD ufficiali (`CANDIDATE_TLDS = ['so', 'ac', 'tv']`) su HTTP `502`/`503`/`504`/timeout in `http-client.ts` e sanitizzazione robusta dell'HTML tramite Cheerio.
   - In `search.parser.ts`: isolare esclusivamente i risultati del catalogo escludendo widget laterali/classifiche (`.simple-film-list .item`, `.ranking .item`, `aside .item`), supportando `.film-listnext > .item` e `buildFilterQuery` completo (`genres[]`, `genre_mode=and`, mappe `sort`, `type`, `dub`, `status`); in `useAnimeSearch` calcolare `hasFilter` su tutti i campi filtro.
   - In `detail.parser.ts`: estrarre separatamente `malId` e `anilistId`, preservare `totalEpisodes: number | '?'` (`'?'` per serie ongoing) e usare `dtElements.length === 0` come condizione di fallback `ddElements`. Esporre `schedule.parser.ts`, `getSchedule()`, `getUpcoming()` e `scheduleQueryOptions`.
   - In `video.parser.ts`: `parseHlsMasterPlaylist` ordina per risoluzione decrescente con tie-breaker `BANDWIDTH`, e `resolveVideoSource` / `resolveBestStreamUrl` preservano sempre il master manifest se sono presenti tracce audio demuxate (`#EXT-X-MEDIA:TYPE=AUDIO`), scegliendo altrimenti la massima variante offerta.
   - Preservare sempre lo slug dell'URL come `id` primario per garantire deep-linking e navigazione corretta verso i dettagli.
   - Non ingoiare gli errori di rete nel scraper (`return null`), ma propagare l'errore per permettere i retry automatici di React Query e la visualizzazione dello stato di errore nell'UI.
4. **AniList & Kitsu Edge API (`src/services/anilist/` & `src/services/kitsu/`)**:
   - **Servizi TV-Only Obbligatori**: Preservare integralmente sia `AniListService` (backdrop 16:9 per Hero) sia `KitsuService` (miniature/sinossi 16:9 episodi), non presenti sul client Mobile.
   - **Risoluzione Deterministica a 3 Livelli**: Lookup del Kitsu Anime ID via `malId` (`/mappings?filter[externalSite]=myanimelist/anime`) $\rightarrow$ `anilistId` (`/mappings?filter[externalSite]=anilist/anime`) $\rightarrow$ fallback su ricerca per titolo sanitizzato.
   - **Tetto Invalicabile `page[limit]=20`**: Suddividere sempre le richieste episodi in blocchi massimi di 20 numeri (superare 20 genera HTTP 400).
   - **Negative Caching**: Memorizzare in MMKV gli episodi non catalogati come `{ episodeNumber: n }` per impedire cicli infiniti di ri-richiesta di rete.
   - Supporto completo per Episodio 0 (`n >= 0`) e sanitizzazione case-insensitive delle chiavi di cache.
5. **Gestione Dipendenze Expo SDK 58, Prebuild & Sicurezza Manifest (`expo-overview`)**:
   - Installare sempre nuovi pacchetti e librerie native con `npx expo install <package>`, mai con `npm install` diretto, garantendo versioni verificate e compatibili con Expo SDK 58 e React Native 0.88.
   - **Assenza Moduli `node:*` nel Bundle Client**: È vietato importare moduli Node (`node:*`) o librerie non compatibili con Hermes in `src/`. Per generazione QR e hashing file usare rispettivamente encoder QR pure-JS su `react-native-svg` e native module Android (`KuroDeviceModule.kt`).
   - **Sicurezza Android & Rete KuroSync**: Impostare `android:allowBackup="false"` per proteggere token `SYNC_DEVICE_TOKEN`/MMKV dal backup di sistema, e configurare `network_security_config` con `cleartextTrafficPermitted="true"` su `base-config` nei build release per supportare sia Cloudflare Workers (`https://`) sia istanze Docker LAN self-hosted (`http://192.168.x.x:8787`).
   - Il progetto Android Leanback è gestito tramite prebuild Expo: per qualsiasi modifica a manifest, permessi o orientamento, aggiornare `app.json` o i plugin in `plugins/` e risincronizzare tramite `npx expo prebuild --platform android --no-clean --no-install`. Non effettuare modifiche isolate a mano che verrebbero sovrascritte dai comandi di compilazione o rilascio.
6. **Protocollo KuroSync (`src/services/sync/` $\leftrightarrow$ `_KuroTV_S_ref`)**:
   - **Endpoint & Identità TV**: Usare `POST /api/pair/start` (non `/api/pair/request`) e `GET /api/pair/status?code=...` con header obbligatorio `X-Pair-Secret`, inviando `deviceType: 'tv'` e `platform: 'android-tv' | 'fire-tv'` (con modello reale da `Platform.constants` / `KuroDeviceModule.kt`).
   - **Cursore Monotono & Anti-Resurrezione**: Usare `serverTime` dal server scoped per `profileId` (mai `Date.now()` locale come cursore), mantenere `SYNC_KNOWN_TOMBSTONES`, garantire dominanza tombstones in `mergeLocalAndRemote()`, eseguire pruning atomico post-push confrontando i timestamp inviati, e disattivare push spuri impostando `isRemoteSync = true` in `switchProfile()` (`saveSettings(mergedState.sharedSettings, true)`).
   - **Debounce Playback & Resilienza Offline**: Debounce playback `45–60s` con flush immediato su pausa, completamento, cambio episodio, unmount e `AppState != 'active'`. **Divieto assoluto di auto-logout (`disconnect()`) su errori di rete, DNS o `5xx`** (incluso `switchProfileWithRetries`): revocare la sessione esclusivamente su HTTP `401`/`403` (`isSyncAuthError`).
7. **Integrazione MyAnimeList (`src/services/mal/`)**:
   - Ereditarietà della sessione `malAuth` via KuroSync (`'malAuth' in remotePull.deltas`), refresh silenzioso `grant_type=refresh_token`, coda offline `MAL_PENDING_UPDATES` e registro persistente `MAL_WATCHED_HIGHWATER`.
   - Aggiornamento episodi dal player solo con `pureMalIdRef` (`detail.malId`), attivando `autoSyncMode: 'episodes'` di default alla ricezione di un `malAuth` valido (configurabile da `MalSection` in Impostazioni).

---

## 🚀 5. OTA In-App Updater & Release Pipeline

1. **Architettura Updater, `UpdateStore`, ABI Splits & Verifica SHA-256 Nativa**:
   - Servizio centralizzato in `src/services/updater/` (con stato reattivo condiviso `UpdateStore` / `usePendingUpdate` in `update-store.ts` e costanti release locali in `src/constants/changelog.ts`).
   - **Suddivisione per architettura CPU nativa (`arm64-v8a`, `armeabi-v7a`, `x86_64`, senza APK `universal`)**: riduce il peso del download fino al 60% evitando build e upload ridondanti.
   - **Rilevamento Automatico Hardware**: `getDeviceSupportedAbis()` interroga in cascata `Build.SUPPORTED_ABIS`, `Platform.constants` e gli alias architetturali (es. `aarch64` $\rightarrow$ `arm64-v8a`, `armv7`/`armv7l` $\rightarrow$ `armeabi-v7a`, `x64` $\rightarrow$ `x86_64`).
   - **Verifica SHA-256 Streaming Nativa**: Su Android TV / Fire TV è vietato leggere l'intero APK in base64 via JS (`FileSystem.readAsStringAsync` + `crypto.subtle`, a rischio OOM). L'integrità APK viene verificata con `computeFileSha256(fileUri)` in streaming (buffer 64 KB) tramite `java.security.MessageDigest` esposto da `KuroDeviceModule.kt`.
   - **Manifest Split-Only (`tv/manifest.json`)**:
     - `manifest.apkUrl`: punta al binario primario `arm64-v8a` (`.../tv/latest-arm64-v8a.apk`).
     - `manifest.apks`: mappa per architettura (`arm64-v8a`, `armeabi-v7a`, `x86_64`) con URL dedicati, checksum SHA256 e dimensioni.
   - Precedenza URL manifest (con cache-buster `?_t=${Date.now()}`):
     1. Personalizzato in `AppStorage` (`settings.updateManifestUrl`).
     2. Variabile d'ambiente `EXPO_PUBLIC_UPDATE_MANIFEST_URL`.
     3. Fallback predefinito `https://kuro-tv.g4s01.workers.dev/tv/manifest.json` (`DEFAULT_MANIFEST_URL`).
2. **Installazione Nativa Android Leanback**:
   - Download in cache tramite `expo-file-system/legacy` con suffisso di architettura nominale (es. `kurotv-v1.1.4-19-arm64-v8a.apk`).
   - Invocazione dell'intent nativo Android:
     - Action: `android.intent.action.VIEW`
     - Type: `application/vnd.android.package-archive`
     - Flags: `FLAG_ACTIVITY_NEW_TASK` (0x10000000) e `FLAG_GRANT_READ_URI_PERMISSION` (0x00000001).
3. **Regola di Storage R2 Unificato (`tv/` & `mobile/`, senza `universal` né bucket legacy)**:
   - Su Cloudflare R2 (`kuro-tv`, binding `RELEASES_BUCKET` o `R2_BUCKET` verificato in `wrangler.jsonc` prima del deploy) vengono mantenuti e sovrascritti **esclusivamente i file `latest` per architettura**:
     - **Android TV**: `tv/manifest.json`, `tv/latest-arm64-v8a.apk`, `tv/latest-armeabi-v7a.apk`, `tv/latest-x86_64.apk`.
     - **Mobile**: `mobile/manifest.json`, `mobile/latest.apk` (e relativi split se presenti).
   - **Divieto Assoluto di Accumulare File Versionati o APK `universal` su R2**: i file storici (`kurotv-v*.apk`) risiedono solo su GitHub Releases (dove lo storage è gratuito e illimitato).
   - È disponibile lo script `scripts/clean-r2-old-versions.mjs` che rimuove automaticamente o su richiesta tutte le versioni legacy e gli APK `universal` residui dai bucket R2.
4. **Automazione Release & Integrità Dati di Compilazione (`scripts/build-release.sh`)**:
   - **Single Source of Truth (`app.json`)**:
     - `app.json` (`expo.version` e `expo.android.versionCode`) è la sorgente unica e autoritativa per versioning e metadati applicativi.
     - Tutte le compilazioni devono allineare `package.json`, `package-lock.json` e i sorgenti nativi Android direttamente da `app.json`.
   - **Caricamento Bucket Privato su Prefisso `tv/`**: `build-release.sh` genera `manifest-worker.json` con URL `/tv/latest-<abi>.apk` e carica gli artefatti TV sotto `tv/manifest.json` e `tv/latest-<abi>.apk` nel bucket privato R2.
   - **Sincronizzazione Nativa Obbligatoria Pre-Compilazione**:
     - Prima di invocare Gradle (`./gradlew assembleRelease`), lo script deve sincronizzare i metadati di `app.json` nel progetto nativo:
       - Se la cartella `android/` non esiste: esegue `npx expo prebuild --platform android --no-install`.
       - Se la cartella `android/` esiste già: esegue tassativamente `npx expo prebuild --platform android --no-clean --no-install` e garantisce che `versionCode` e `versionName` in `android/app/build.gradle` corrispondano fedelmente ad `app.json`.
       - Passare sempre `-PversionCode` e `-PversionName` a Gradle come salvaguardia aggiuntiva.
       - Pulire sempre gli output APK precedenti in `android/app/build/outputs/apk/release/` per evitare l'utilizzo accidentale di artefatti obsoleti.
   - **Verifica Binaria Post-Compilazione dell'APK**:
     - Dopo la generazione dell'APK e prima di qualsiasi commit, tag Git o caricamento (GitHub/R2), lo script verifica che i metadati binari (`output-metadata.json` e/o `aapt dump badging` rilevato da PATH o Android SDK `build-tools`) corrispondano rigorosamente alla versione e al `versionCode` dichiarati in `app.json`.
     - In caso di discrepanza, l'esecuzione fallisce immediatamente con errore fatale bloccando il rilascio.
   - **Scelta Versione SemVer Guidata**: Lo script offre la selezione tra:
     0. Mantenimento versione corrente da `app.json` (`vX.Y.Z`, Build N) per consentire ricompilazioni senza forzare bump incrementali.
     1. Incremento Patch (`+0.0.1`, predefinito premendo semplicemente Invio a vuoto).
     2. Incremento Minor (`+0.1.0`).
     3. Inserimento manuale di una versione valida (`x.y.z`).
   - **Idempotenza Git, Tagging & Changelog**:
     - Quando si ricompila la versione corrente (opzione 0) o si riesegue la procedura:
       - Lo script non fallisce su `git commit` se i file di metadati non presentano modifiche (working tree pulito).
       - Verifica l'esistenza del tag Git prima della creazione: se il tag esiste già e punta a HEAD viene preservato senza errori, oppure aggiornato/forzato se HEAD è avanzato.
       - `CHANGELOG.md` aggiorna la sezione della versione se già esistente senza duplicare intestazioni o accumulare righe vuote.
   - **Gestione Flessibile Release Notes**:
     - *Invio a vuoto*: aggiorna solo la testata con versione e data odierna.
     - *Tasto 'n'*: apre l'editor terminale `nano` per personalizzare o riscrivere l'intero testo delle note.
     - *Testo libero*: inserisce direttamente il testo digitato sotto la testata di versione e data.
   - **Pubblicazione Snella a Due Passaggi**:
     1. *Pubblicazione Release GitHub + commit/push* (default `Y`).
     2. *Caricamento OTA su Cloudflare R2* (default `Y`).
5. **Barre di Progresso Stream Byte-Level (`scripts/upload-r2.mjs` & `scripts/upload-github-release.mjs`)**:
   - Per upload di file voluminosi (APK), sia verso Cloudflare R2 che verso le GitHub Releases, utilizzare sempre barre di caricamento interattive in tempo reale (`[████░░░] % | MB/Totale | MB/s | ETA`) tramite `Transform` stream di Node.js e flag `--progress` su AWS CLI/Git, garantendo visibilità sull'avanzamento senza blocchi del terminale.

---

## 🧪 6. Testing & Linee Guida per il Test Runner

1. **Node.js Native Test Runner**:
   - I test unitari risiedono in `tests/*.test.ts` e `tests/e2e-requirements/*.test.ts` e vengono eseguiti con:
     ```bash
     npm test
     ```
   - L'ambiente sfrutta `scripts/register-loader.mjs` e `scripts/test-loader.mjs`.
2. **Mocks per Moduli Nativi & Navigazione Spaziale**:
   - I moduli nativi Expo, React Native e spatial navigation (`react-native-mmkv`, `expo-constants`, `expo-file-system`, `expo-intent-launcher`, `react-native`, `react-tv-space-navigation`) sono mockati in `scripts/mocks/*.mjs`.
   - Quando si introduce una nuova dipendenza nativa utilizzata dai servizi core o componenti UI, aggiungere il mock corrispondente in `scripts/mocks/` e registrarlo nel loader.
3. **Contratti Architetturali E2E & Validazione Grafo LRUD**:
   - I test in `tests/e2e-requirements/` validano l'integrità dei contratti TV (presenza del wrapper `<TVScreen>`, delega di `onBack`, configurazione focus ring e assenza di listener hardware concorrenti).
   - I contratti modulari e di design system per ciascuna schermata (`home-modular`, `detail-modular`, `player-modular`, `search-modular`, `settings-modular`, `history`, `kitsu`, `theme`, `spatial-navigation`, `ui-components`, `release-pipeline`, `aniskip`, `kuro-tv-worker`, `media-session`, `hardware-keyboard`, `pointer-mouse`, `performance-enhancements`, `player-detail-enhancements`, `player-exit-enhancements`, `startup-sidebar-search-fixes`, `user-fixes-four-points`, `voice-search`) validano la corretta esportazione dei sotto-componenti, l'integrità del grafo LRUD, l'uso esclusivo dei token semantici Unistyles e l'assenza totale di stringhe colore esadecimali o rgba nei componenti.
   - Quando si introducono nuovi nodi interattivi, pulsanti, modali o servizi (`TVConfirmModal`, `TvPairingModal`, `schedule`, `sync`, `mal`, `playback-state`, `continue-watching-sync`, worker `/tv/*` & `/mobile/*`), aggiornare e testare il rispettivo sottoalbero di navigazione LRUD e le relative suite unitarie, verificando le sequenze di attraversamento direzionale D-Pad (Up, Down, Left, Right).
   - L'intera suite di test (`838+` test, `226+` suite) deve essere costantemente mantenuta al 100% di superamento lungo tutte le fasi incrementali definite in [`docs/roadmap/2026-11-30-piano-esecutivo-allineamento.md`](docs/roadmap/2026-11-30-piano-esecutivo-allineamento.md) e nel piano di rework UI [`docs/roadmap/2026-12-01-piano-rework-ui.md`](docs/roadmap/2026-12-01-piano-rework-ui.md).
4. **Nessuna Riduzione della Qualità dei Test**:
   - Non modificare, saltare (`skip`) o indebolire i test esistenti per far passare modifiche imprecise.
   - Risolvere il problema alla radice garantendo che tutti i test passino al 100%.

---

## 📋 7. Pipeline di Verifica Pre-Conclusione

Prima di considerare completata qualsiasi fase (`P0`, `P1`, `P2`) o modifica, l'agente deve verificare che i seguenti comandi terminino con **zero errori** e rispettino i vincoli TV (0 `Alert.alert`, 0 import `node:*` in `src/`, unico `BackHandler` in `src/components/tv-screen.tsx`):

```bash
# 1. Controllo tipi TypeScript
npm run typecheck

# 2. Linter ESLint Expo
npm run lint

# 3. Test unitari
npm test
```
