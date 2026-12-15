# 🎬 Video Player & Controlli OSD

Questo documento descrive il funzionamento del video player nativo di **KuroTV**, la mappatura dei tasti del telecomando, il sistema OSD (On-Screen Display), la soluzione in 4 livelli per le ending degli anime e la sincronizzazione con la cronologia locale.

---

## 🎮 1. Mappatura Tasti Telecomando D-Pad

Durante la riproduzione video a tutto schermo ([src/screens/player/index.tsx](../src/screens/player/index.tsx)), il telecomando risponde ai seguenti comandi:

```
                  ┌─────────────────┐
                  │    D-PAD UP     │  ➔ Mostra Selettore Velocità Rapido (0.75x - 2.0x)
                  └────────┬────────┘
                           │
┌─────────────────┐        │        ┌─────────────────┐
│   D-PAD LEFT    ├────────┼────────┤   D-PAD RIGHT   │
│  Tap: -10s      │        │        │  Tap: +10s      │
│  Hold: Timeline │        │        │  Hold: Timeline │
└─────────────────┘        │        └─────────────────┘
                           │
                  ┌────────┴────────┐
                  │   D-PAD DOWN    │  ➔ Chiude Velocità / Mostra OSD / Drawer Orizzontale Episodi
                  └─────────────────┘

     [ CENTER / OK / SELECT ] ➔ Toggle Play / Pause • Conferma posizione in Modalità Scorrimento Timeline
     [ BACK / RETURN ]       ➔ Annulla Modalità Scorrimento Timeline • Chiude OSD/drawer • Esce dal player
```

### Selettore Velocità Rapido Monoriga (D-Pad UP)
- Premendo **D-Pad Su** durante la riproduzione, compare un overlay compatto (`PlayerQuickControls`) con una singola riga orizzontale per la velocità di riproduzione (`[0.75x, 1.0x, 1.25x, 1.5x, 2.0x]`).
- Subito sotto i tasti di selezione, una freccia verso il basso (`CaretDown`) indica chiaramente *"PREMI GIÙ PER CHIUDERE"*.
- Premendo **D-Pad Giù**, il selettore si chiude all'istante, restituendo il pieno controllo del video.

### Time Scrubbing & Anteprima Live a Schermo Intero (`PlayerTimelineScrubber`)
- **Tap Breve (`< 240ms`)**: premendo rapidamente **D-Pad Sinistra** o **Destra**, i secondi di seek si accumulano visivamente al centro (`+10s`, `+20s`, `+30s`...) con badge capitolo AniSkip e il seek viene applicato dopo un debounce di `400ms`.
- **Pressione Prolungata (`≥ 240ms` o raffica ripetuta X11/IR/CEC)**: attiva la **Modalità Scorrimento Timeline Persistente** (`PlayerTimelineScrubber` + [scrub-state.ts](../src/screens/player/scrub-state.ts)):
  - **Anteprima Live a Schermo Intero sul Player Principale (Single Decoder)**: mettendo in pausa la riproduzione continua, il player principale già aperto aggiorna direttamente il fotogramma reale a schermo intero tramite seek throttled (`260ms` durante lo scorrimento continuo, immediato allo stop o ai passi `±5s`), compatibile al 100% con MP4 e HLS `.m3u8` senza aprire un secondo decoder video.
  - **HUD Flottante 60fps UI-Thread & Accelerazione Progressiva**: sopra la timeline scorre sul thread UI tramite Reanimated `useFrameCallback` (`12 s/s` → `36 s/s` → `78 s/s` → fino a `240 s/s` su film lunghi, con badge `1X..8X`) una pillola compatta ad alto contrasto con timestamp target, delta relativo (`+02:15`), eventuale badge capitolo AniSkip e indicatore discreto di buffering fotogramma.
  - **Arresto Immediato al Rilascio**: appena si smette di premere Sinistra/Destra (`0ms` su hold nativo, `≤ 65ms` su raffiche X11), il cursore si ferma esattamente sul punto raggiunto **rimanendo in Modalità Scorrimento Timeline** e caricando subito il frame esatto di destinazione.
  - **Regolazione Fine, Conferma & Annullamento**: dentro la modalità timeline, tocchi brevi Sinistra/Destra applicano micro-step `±5s`, una nuova pressione prolungata riprende lo scorrimento continuo, **OK / Play-Pause** conferma e riprende istantaneamente la visione dal punto raggiunto (senza seek duplicati), mentre **Back / Esc / Menu** annulla lo scrub ripristinando la riproduzione alla posizione iniziale.
- **Auto-Hide OSD**: I controlli a schermo standard (aperti con D-Pad Giù) si nascondono automaticamente dopo 4 secondi di inattività.

### Drawer Episodi in-Player con Carosello Continuo & Inspector Superiore
- **Carosello Orizzontale a Flusso Continuo & Grafo LRUD Ininterrotto**: Premendo **D-Pad Giù** con OSD attivo, si apre il drawer episodi (`PlayerEpisodesDrawer`). Tutti gli episodi della serie scorrono fluidamente in un carosello continuo senza interruzioni né tasti di salto pagina. La mappatura diretta di tutti gli episodi nel grafo cartesiano LRUD garantisce continuità assoluta e previene i blocchi di scorrimento ai confini anche per anime da 1000+ episodi.
- **Sliding Window Dinamica a 9 Episodi**: L'episodio selezionato funge da ancora centrale (`metadataAnchor`); vengono precaricati dinamicamente 4 episodi precedenti e 4 successivi (`[ancora - 4, ancora + 4]`).
- **Prefetch Intelligente a Scaglioni di 2**: Quando lo scorrimento dell'utente si sposta di almeno 2 posizioni rispetto all'ancora (`Math.abs(focused - anchor) >= 2`), la finestra si ri-centra automaticamente a multipli di 2, caricando in background miniature e sinossi nel verso di scorrimento.
- **Card Memoizzata (`PlayerEpisodeCard`), Finestra Copertine $\pm 4$ & Fallback Banner**: Ogni card del carosello è isolata nel componente `PlayerEpisodeCard` con `React.memo` (solo 2 card riconciliate a ogni tocco D-pad). La decodifica delle immagini è limitata rigorosamente a $\pm 4$ puntate dall'episodio a fuoco (max 9 immagini contemporanee in memoria). Se Kitsu non dispone della miniatura specifica dell'episodio (frequente per puntate elevate), viene applicato il fallback sulla copertina/banner della serie (`seriesFallbackThumbnail`).
- **Sinossi Inspector con Fallback su Trama Serie**: Nell'inspector superiore, se Kitsu non fornisce la sinossi dell'episodio specifico, viene applicato il fallback sulla trama generale dell'anime (`animeDetail?.synopsis`), garantendo la presenza costante di una descrizione narrativa completa.
- **Cache in Memoria Bounded a 50 Elementi**: I metadati accumulati durante lo scorrimento vengono mantenuti in una mappa in memoria isolata per `animeSlug` (con tetto a 50 elementi massimi più vicini all'ancora) per scongiurare memory leak su sessioni prolungate, azzerata al cambio anime e con pieno supporto per l'episodio 0 (OVA/Prequel).
- **Animazioni UI-Thread Ultra-Rapide (160ms/140ms), Lazy Persistent Mount & Posizionamento Istantaneo**: Apertura e chiusura animate su UI-thread via Reanimated (`translateY` + `opacity`: entrata 160ms cubic out, uscita 140ms cubic in) con disattivazione di `pointerEvents` in uscita. Il cassetto adotta un montaggio pigro persistente (Lazy Persistent Mount: renderizza `null` prima della prima apertura, rimane montato una volta aperto isolando i nodi tramite `<SpatialNavigationRoot isActive={visible}>`), eliminando il loop $O(N^2)$ di smontaggio LRUD (`removeChildNode`). La lista di card è memoizzata con `useMemo` per azzerare il ricalcolo dei JSX durante la navigazione. All'apertura lo `scrollDuration` parte a 0ms per centrare istantaneamente l'episodio attivo, per poi passare a 200ms per la successiva navigazione D-Pad.
- **Card Episodi con Piena Fedeltà Visiva & Zero Worklet Spring**: `PlayerEpisodeCard` incapsula direttamente `SpatialNavigationFocusableView` con `<DefaultFocus enable>` sulla sola puntata corrente, eliminando worklet pesanti di spring scale e timer di focus imperativi. Mantiene anello di focus 2px ad alto contrasto sull'inner container, prop `focusedStyle={styles.noOuterBorderFocused}` sull'outer container per prevenire sdoppiamento bordi (Regola 8), icona Phosphor `TelevisionSimple` nel fallback e overlay uniforme `LinearGradient` per massima leggibilità.
- **Inspector Superiore 16:9**: Sopra il carosello è presente un pannello di preview (`drawerPreviewSection`) con fermo-immagine 16:9, badge numerico, titolo non clippato e sinossi completa dell'episodio a fuoco.
- **Zero Overhead di Rete in Playback**: Le query di arricchimento Kitsu sono attive solo quando il cassetto è visibile a schermo (`enabled: activeOverlay === 'episodesDrawer'`).

---

## 🎵 2. Il Dilemma dell'Ending degli Anime: La Soluzione KuroTV

Negli anime le sigle di chiusura durano canonicamente circa **85–90 secondi**, ma molti episodi contengono scene post-credits (anticipazioni o sequenze narrative). Un popup aggressivo a 30s rischia di tagliare queste scene.

KuroTV adotta un **sistema intelligente a 4 livelli**:

```mermaid
flowchart TD
    Start["Riproduzione Episodio"] --> Monitor["Monitoraggio Tempo Rimanente"]
    
    Monitor --> CheckDuration{"Durata < 5 minuti?"}
    CheckDuration -- Sì (Corto/OVA) --> Cap["Soglia = 35% Durata Totale"]
    CheckDuration -- No (Standard) --> Threshold["Soglia = Ending Impostata (es. 90s)"]
    
    Cap --> Trigger{"Tempo Rimanente <= Soglia?"}
    Threshold --> Trigger
    
    Trigger -- No --> Monitor
    Trigger -- Sì --> ShowBanner["Mostra Banner Discreto 'Smart Ending'"]
    
    ShowBanner --> UserChoice{"Scelta Utente da Telecomando"}
    UserChoice -- "Riproduci Ora" --> NextEp["Carica Episodio Successivo"]
    UserChoice -- "Rimani qui" --> Dismiss["Chiudi Banner e Guarda Post-Credits"]
    UserChoice -- Nessuna Interazione --> WaitEnd["Attendi Fine Effettiva del Video"]
    
    WaitEnd --> Countdown["Conto alla Rovescia Finale (10s)"]
    Countdown --> NextEp
```

1. **Soglia Adattiva Proporzionale**:
   - Per anime brevi o ONA di pochi minuti, la soglia viene limitata a un massimo del 35% della durata dell'episodio.
2. **Banner "Smart Ending" Non Invasivo**:
   - Negli ultimi 90 secondi compare un banner discreto in basso a destra con:
     - **"Riproduci Ora"**: passa subito all'episodio successivo.
     - **"Rimani qui"**: chiude il banner e lascia godere la scena post-credits senza ulteriori interruzioni.
3. **Pulsante OSD "Salta Sigla (+85s)"**:
   - Premendo **D-Pad Su**, è sempre accessibile il pulsante rapido per saltare 85 secondi in un colpo solo.
4. **Conto alla Rovescia Finale (10s) Solo a Fine Video**:
   - Se l'utente non tocca il telecomando, il countdown a schermo intero parte solo negli ultimi 5 secondi reali del flusso video.
5. **Configurabilità nelle Impostazioni**:
   - L'utente può scegliere tra 90s (Standard Ending), 60s, 30s, o "Solo a fine video".

---

## ⏭️ 3. AniSkip: Salto Sigle (Opening, Ending) & Recap

KuroTV integra le API ufficiali v2 di **AniSkip** (`https://api.aniskip.com/v2/skip-times/`) per individuare con precisione decimale i timestamp di inizio e fine di:
- **Opening** (`op`)
- **Ending** (`ed`)
- **Recap** (`recap`)

### Funzionamento Leanback & Telecomando TV
- **Pillola Fluida 'SALTA'**: Quando la riproduzione entra in una sigla o recap, compare in basso a destra un badge animato con icona `FastForward` e testo pulito **`SALTA`**.
- **Pressione Tasto OK**: Premendo il tasto `Select / Enter / OK` del telecomando, il video salta immediatamente a `interval.endTime`.
- **Finestra di 10 Secondi**: Il prompt rimane visibile per un massimo di 10 secondi e svanisce automaticamente se l'utente desidera ascoltare la sigla.
- **Scene Post-Credits Preservate**: Il salto dell'ending porta esattamente al termine della sigla, consentendo di guardare le scene narrative successive e le anticipazioni.
- **Riavvolgimento Video**: Riavvolgendo all'inizio della puntata ($\le 0.5\text{s}$), i flag di salto si resettano per consentire di rivedere la sigla.
- **Configurabilità in Impostazioni (`/settings/playback`, sezione `ANISKIP`)**:
  - Modalità: `OFF`, `MANUALE` (prompt con tasto OK e durata configurabile su 8 step `5S..∞`) o `AUTO` (seek istantaneo con toast discreto).
  - Chip toggle indipendenti per intervallo: `INTRO`, `RECAP`, `OUTRO` (disattivandoli tutti, la modalità torna automaticamente su `OFF`).

---

## 💾 4. Auto-Resume e Cronologia MMKV ([src/services/storage/index.ts](../src/services/storage/index.ts))

- **Auto-Resume Trasparente**:
  - Quando si apre un episodio, il player legge da MMKV l'ultimo `currentTime` salvato per quell'anime/episodio e posiziona automaticamente il video, visualizzando un toast informativo *"Ripreso da mm:ss"*.
- **Salvataggio Periodico**:
  - Ogni 5 secondi e alla chiusura dello schermo, l'avanzamento viene sincronizzato in memoria.
- **Conservazione Stato Completato**:
  - Se un episodio supera il 90% di visione, viene marcato come `isCompleted: true`. Se l'utente decide di rigiocare l'episodio dal minuto 00:00, lo stato `isCompleted` viene mantenuto in cronologia.
- **Carosello "Continua a Guardare"**:
  - Gli anime visti di recente compaiono in ordine cronologico sulla Home, con barra di progresso e ripresa con singolo clic sul D-Pad.

---

## 🎙️ 5. Integrazione Nativa Android `MediaSessionCompat` (Google Assistant, Google Home, CEC & Audio Focus)

Per supportare i comandi vocali di **Google Assistant** durante la riproduzione (*"Pausa"*, *"Riprendi"*, *"Avanti"*, *"Indietro"*, *"Prossimo episodio"*), i controlli remoti da **Google Home / app Google TV**, i pulsanti **Bluetooth / HDMI-CEC** e una gestione affidabile dell'**Audio Focus** su Android TV, Google TV e Fire TV, KuroTV implementa un layer nativo dedicato su `androidx.media:media:1.7.0` ([plugins/withTVOrientation.js](../plugins/withTVOrientation.js) → `KuroMediaSessionManager.kt` + `KuroDeviceModule.kt`) collegato a [src/services/media-session/media-session.ts](../src/services/media-session/media-session.ts):

- **Motore Video Unico Senza `VideoPlaybackService`**:
  - `<Video>` mantiene rigorosamente `showNotificationControls={false}` e passa `disableFocus={isNativeMediaSessionSupported}` così `KuroMediaSessionManager` è il proprietario esclusivo dell'Audio Focus senza conflitti con il listener interno di ExoPlayer.
- **Metadati & Azioni `PlaybackStateCompat`**:
  - `startOrUpdateMediaSessionMetadata` pubblica titolo, sottotitolo episodio, serie, durata, numero episodio/totale, `artworkUrl` (URI + eventuale bitmap bounded `<= 512px` in `RGB_565` per evitare OOM su Fire TV) e disponibilità di salto episodio.
  - `updateMediaSessionPlaybackState` espone `ACTION_PLAY`, `ACTION_PAUSE`, `ACTION_PLAY_PAUSE`, `ACTION_STOP`, `ACTION_SEEK_TO`, `ACTION_FAST_FORWARD`, `ACTION_REWIND` più `ACTION_SKIP_TO_NEXT` / `ACTION_SKIP_TO_PREVIOUS` condizionali.
  - In `PlayerScreen`, gli aggiornamenti di stato sono sincronizzati tramite `createMediaSessionController()` con diffing dei metadati e throttling `>= 1000ms` durante il playback normale (immediati su transizioni di stato, velocità, seek ed end; **mai** dentro `useFrameCallback` dello scrubbing).
- **Ciclo di Vita Durante Google Assistant (`onHostPause`)**:
  - Quando l'overlay di Google Assistant porta `MainActivity` in `onPause()` / `onWindowFocusChanged(false)`, `KuroDeviceModule.onHostPause()` **non** rilascia né disattiva `MediaSessionCompat`. La sessione viene chiusa esclusivamente da `releaseMediaSession()` (unmount/stop del player), `onHostDestroy()` o `invalidate()`.
- **Audio Focus & Becoming Noisy**:
  - `AudioManagerCompat` + `AudioFocusRequestCompat` (`AUDIOFOCUS_GAIN`, `USAGE_MEDIA`, `CONTENT_TYPE_MOVIE`) gestiscono `AUDIOFOCUS_LOSS` (pausa + abbandono focus), `AUDIOFOCUS_LOSS_TRANSIENT` (pausa temporanea con ripresa automatica su `AUDIOFOCUS_GAIN` se non pausato dall'utente), `AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK` (abbassamento volume player via evento `onMediaSessionAudioDuck` senza perdere stato) e `AudioManager.ACTION_AUDIO_BECOMING_NOISY`.
- **Prevenzione Doppie Esecuzioni Tasti Media (`MainActivity.kt` ↔ `MediaSessionCompat`)**:
  - Quando `KuroMediaSessionManager.isSessionActive()` è `true`, `MainActivity.dispatchKeyEvent` instrada i tasti fisici `KEYCODE_MEDIA_*` esclusivamente a `KuroMediaSessionManager.handleActivityMediaKeyEvent` (con deduplicazione `(keyCode, downTime)`) anziché a `ReactRootView`/`onHWKeyEvent`, azzerando i doppi comandi su telecomandi IR/BT/CEC.
  - In JS `PlayerScreen`, le azioni ricevute su `DeviceEventEmitter('onMediaSessionAction')` passano per un riferimento stabile (`mediaSessionActionHandlerRef`) senza churn di listener.


