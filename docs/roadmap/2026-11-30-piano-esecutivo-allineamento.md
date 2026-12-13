# Piano Esecutivo di Sviluppo & Allineamento `KuroTV_T`

- **Data creazione**: `2026-11-30`
- **Documento collegato**: [Analisi Comparativa Architetturale](./2026-11-30-analisi-comparativa.md)
- **Target**: `KuroTV_T` (Android TV / Google TV / Fire TV — Expo SDK 58 / `react-native-tvos@0.88.0-0`)
- **Riferimenti**: `_KuroTV_M_ref` (Mobile) e `_KuroTV_S_ref` (KuroSync Cloudflare Workers + D1)

---

## 1. Decisioni Architetturali Consolidate

Tutte le scelte progettuali sono state definite con il committente prima di iniziare l'implementazione:

| # | Area | Decisione Finale | Vincoli & Dettagli Chiave |
| :--- | :--- | :--- | :--- |
| **D1** | **Strategia Esecutiva** | **Fasi incrementali `P0 -> P1 -> P2`** | Ogni sotto-fase deve mantenere `tsc --noEmit` a exit `0`, `npm run lint` a `0` errori e `npm test` al 100% pass (`625+` test). |
| **D2** | **Video Player Engine** | **Mantenere `react-native-video@^6.19.3`** | Integrazione della state machine `playback-state.ts` (buffering vs pausa esterna, stall watchdog, `soft_kick`, reload stream). Nessuna migrazione a `expo-video` né patch Kotlin in `node_modules`. |
| **D3** | **Sicurezza Android & LAN** | **`allowBackup="false"` + cleartext in release** | Impedire il ripristino automatico di token sync revocati (`allowBackup="false"`) e consentire traffico `http://` verso istanze LAN Docker self-hosted (`base-config cleartextTrafficPermitted="true"` via `network_security_config.xml` / plugin). |
| **D4** | **Onboarding KuroSync & Settings** | **Opzionale in Impostazioni + Modali D-Pad** | Nessun login forzato al primo avvio; `KuroSyncSection` integrata in `src/screens/settings/` con modali dedicate (`TvPairingModal` QR+PIN, `SyncMasterLoginModal`, `SyncProfileSwitcherModal`) senza spezzare `settings` in sub-route. |
| **D5** | **Palinsesto & Filtri Ricerca** | **Voce `"Palinsesto"` in `TVSidebar` + Modale Filtri** | Nuova route `/schedule` in `TVSidebar` (tab `Lun..Dom` + griglia 2D `alignInGrid`); pulsante `"FILTRI"` D-Pad in `SearchScreen` con modale verticale + strip cronologia ricerche cancellabile (`SEARCH_HISTORY`). |
| **D6** | **MyAnimeList su TV** | **Ereditarietà `malAuth` + Auto-Sync `'episodes'`** | Nessun login browser OAuth sulla TV (`expo-web-browser` escluso). Appena KuroSync consegna `malAuth`, `autoSyncMode` parte attivo (`'episodes'`), configurabile da card compatta `MyAnimeList` in Impostazioni. Nessuna schermata liste MAL dedicata; uso stretto di `pureMalIdRef` (`detail.malId`). |
| **D7** | **Quick Controls & Timeline AniSkip** | **`PlayerQuickControls` a 1 riga + Capitoli OSD** | Rispetto rigoroso di `AGENTS.md` Regola 15 (solo selettore velocità `0.75x..2.0x` in `PlayerQuickControls`). Segmenti capitolo colorati (`op`, `ed`, `recap`, `post-credits`) e badge capitolo integrati in `PlayerOSDControls` + HUD `seekBadge`. |
| **D8** | **Rimozione Liste & Download** | **Long-press `OK` + `TVConfirmModal`; no Download** | Correzione mapping `longSelect: Directions.LONG_ENTER` in `_layout.tsx`, prop `onLongSelect` su `TVFocusable`, conferma `TVConfirmModal` per eliminazione da `Continua a guardare`/`Cronologia`/`Preferiti` (+ bottone in `Detail`). Esclusione totale dei download locali su TV. |
| **D9** | **Worker OTA Unificato & Integrità APK** | **Worker unificato `/tv/*`, `/mobile/*` + alias root** | Mantenere la base sicura di `workers/kuro-tv/src/index.ts` (`timingSafeEqual`, dynamic `?token=` injection, `Content-Range` RFC 7233, `SAFE_APK_REGEX`) estendendo `/tv/*`, `/mobile/*` e mantenendo `/manifest.json` + `/*.apk` come alias retrocompatibili verso `tv/`. Aggiornare `scripts/build-release.sh` + `DEFAULT_MANIFEST_URL` a `/tv/manifest.json`. SHA-256 streaming nativo in `KuroDeviceModule.kt`. |

---

## 2. Roadmap Dettagliata per Fasi

### FASE P0 — Fondamenta, Bug Fix Critici & KuroSync Core

#### P0.1 — Hardening Build, Lint, Storage MMKV v4, Scraper & Player Base
1. **Quality Gate & Configurazione Android Native**:
   - Correggere i 2 errori `react/display-name` in `src/screens/home/components/HomeSkeleton.tsx:17` e `src/screens/search/components/SearchResultsSkeleton.tsx:15` (`npm run lint` -> exit `0`).
   - Aggiornare `app.json` + `plugins/withTVOrientation.js` + `android/app/src/main/AndroidManifest.xml` (e `res/xml/network_security_config.xml`):
     - Impostare `android:allowBackup="false"`.
     - Configurare `network_security_config` (`cleartextTrafficPermitted="true"` su `base-config`) per compatibilità HTTPS Workers + HTTP Docker LAN.
   - In `src/app/_layout.tsx:54`, correggere `longSelect: Directions.LONG_ENTER` (anziché `Directions.ENTER`) e verificare la pulizia dei listener.
2. **Estensione & Hardening `src/services/storage/index.ts` (MMKV v4)**:
   - Preservare rigorosamente `createMMKV()` / `storage.remove()` (MMKV v4).
   - Aggiungere chiavi `StorageKeys`: `SEARCH_HISTORY`, `SCHEDULE_DATA`, `SYNC_*` (`SERVER_URL`, `DEVICE_TOKEN`, `DEVICE_ID`, `PROFILE_ID`, `PROFILE_NAME`, `LAST_TIMESTAMP`, `LAST_TIME`, `PENDING_MUTATIONS`, `PENDING_DELETIONS`, `IS_ENABLED`, `KNOWN_TOMBSTONES`, `SERVER_SUPPORTS_MAL_AUTH`), `MAL_*` (`CLIENT_ID`, `AUTH_SESSION`, `SETTINGS`, `ID_MAP`, `WATCHED_HIGHWATER`, `PENDING_UPDATES`, `LIST_CACHE`, `LAST_SYNC_TIME`, `IGNORED_ANIME_IDS`).
   - Supportare `HistoryRetentionDays = -1` (cronologia disattivata), `searchHistoryRetentionDays`, `endingThresholdSeconds` in `saveWatchProgress()`, `pruneOldProgress(maxItems = 200, retentionDays = 60)`, `totalEpisodes?: number | string`, `isCaughtUp`, `lastCheckedAt`.
   - **Fix Anti-Resurrezione & Bug**:
     - Rimuovere il fallback `getContinueWatching() -> getWatchHistory()` (`L659-L681`).
     - In `setTld()`, rimuovere `customDomain` obsoleto per allinearlo al ripristino in `_layout.tsx:172`.
     - Introdurre listener reattivi (`addStorageListener` / `addMutationListener` / `notifyStorageChanged()`) ed esportare i metodi sync bridge (`recordSyncMutation`, `recordSyncDeletions`, `removePendingSync*`, `getKnownTombstones`, `recordKnownTombstones`, `prunePendingMutationsAgainstTombstones`, cursori `profileId`-scoped).
   - **Fix UI Focus & Conferme**:
     - Creare `src/components/tv-confirm-modal.tsx` (`TVConfirmModal` basato su `<SpatialNavigationRoot>`, focus trap e `Back` -> annulla).
     - Collegare `TVConfirmModal` in `src/screens/settings/index.tsx` per `Svuota Cronologia`, `Svuota Cache`, `Reset Dati App` (rimuovendo lo stato morto `themeRevision` a `L75`).
     - In `src/screens/history/index.tsx:95`, sostituire la `key` dinamica con `key="history-list"` statica (`AGENTS.md` Regola 16) e iscrivere `HomeScreen`, `FavoritesScreen`, `HistoryScreen` ai listener di storage per refresh reattivi post-sync.
3. **Bug Fix Scraper (`http-client.ts`, `search.parser.ts`, `detail.parser.ts`)**:
   - Portare `CANDIDATE_TLDS = ['so', 'ac', 'tv']` in `src/services/scraper/config.ts` e il failover automatico in `http-client.ts` su HTTP `502`/`503`/`504` e timeout/errori rete.
   - In `search.parser.ts`: escludere rigorosamente widget laterali (`.simple-film-list .item, .ranking .item, aside .item`) e supportare `.film-listnext > .item`.
   - In `detail.parser.ts`: preservare `totalEpisodes: number | '?'` (`'?'` per serie ongoing) e correggere il fallback `ddElements` usando `dtElements.length === 0`.
4. **Bug Fix Player Lifecycle & Watchdog (`src/screens/player/`)**:
   - Portare `playback-state.ts` (puro TS: `resolvePlayingChangeState`, `resolveStatusChangeState`, `syncPlayerSnapshot`, `evaluatePlaybackStall`) mappato sugli eventi `react-native-video` (`onBuffer`, `onProgress`, `onLoad`, `onPlaybackStateChanged`) con soglie `1200ms` (buffering UI), `5000ms` (`soft_kick`), `6000ms` (pulsante D-Pad `"RICARICA STREAM"`), `11000ms` (auto-reload alla posizione raggiunta).
   - Correggere `useEffect` unmount (`player/index.tsx:1053-1075`) usando ref al posto delle dipendenze che causavano esecuzione mid-playback.
   - Passare `totalEpisodes` e `isOngoing` in `handleSwitchEpisode`, `handleEnd` e unmount cleanup.
   - Eliminare `useTVEventHandler` (`L1025`) unificando tutti i tasti hardware su `DeviceEventEmitter('onHWKeyEvent')` (`AGENTS.md` Regola 6), e collegare `PlayerErrorOverlay.onBack` a `handleBackAction`.

#### P0.2 — KuroSync Core, TV Pairing QR/PIN, Master Login & Profili
1. **Service Layer (`src/services/sync/`)**:
   - Portare `types.ts`, `client.ts` e `merge.ts` da `_KuroTV_M_ref/src/services/sync/` (verifica 100% Hermes-safe, zero `node:*`).
   - Implementare `device-info.ts` specifico TV (`deviceType: 'tv'`, `platform: 'android-tv' | 'fire-tv'`), estendendo `KuroDeviceModule.kt` con `getDevicePlatformInfo()` (`Build.MANUFACTURER`, `Build.MODEL`, rilevamento `PackageManager` per `amazon.hardware.fire_tv` / Leanback).
   - Portare `sync-manager.ts` con:
     - Metodi `startTvPairing()` (`POST /api/pair/start`) e `pollTvPairing(code, pairSecret)` (`GET /api/pair/status?code=...` con `X-Pair-Secret`), gestendo gli stati `pending | approved | expired | consumed`.
     - Fix `switchProfile`: passare `isRemoteSync = true` a `AppStorage.saveSettings(...)` (zero push spuri).
     - Fix `switchProfileWithRetries`: chiamare `disconnect()` **solo** su `isSyncAuthError` (`401`/`403`), mai su errori rete/`5xx`.
     - Fix `connectWithToken` / `loginDeviceWithProfile`: includere controllo `403` oltre a `401`.
     - Debounce playback `45–60s` (`recordPlaybackProgress`) + flush immediati su pausa, completamento, cambio episodio, unmount e `AppState` != `'active'`.
     - Hook globale in `src/app/_layout.tsx`: startup sync `performFullSyncWithRetries(2)`, listener `AppState` (`active` -> pull, `background`/`inactive` -> push flush), polling periodico foreground.
2. **UI D-Pad KuroSync (`src/screens/settings/components/`)**:
   - `KuroSyncSection.tsx`: stato connessione (URL server, profilo attivo, pending count, ultimo sync), azioni `"COLLEGA TV (QR / PIN)"`, `"ACCEDI CON PASSWORD"`, `"CAMBIA PROFILO"`, `"SINCRONIZZA ORA"`, `"DISCONNETTI"` (protetto da `TVConfirmModal`).
   - `TvPairingModal.tsx`: input URL server (preset/tastiera TV) $\rightarrow$ vista 10-foot a 2 colonne con **PIN 6 caratteri gigante** + countdown `05:00` a sinistra e **QR SVG nativo** (`verifyUrl` generato via encoder QR pure-JS su `react-native-svg`) a destra, polling ogni `2.5s` con chiusura automatica su `approved` e bootstrap immediato `pullDelta(0)`.
   - `SyncMasterLoginModal.tsx`: URL + Master Password $\rightarrow$ griglia orizzontale card profili stile Netflix (`POST /api/auth/profiles` -> `POST /api/auth/device-login`).
   - `SyncProfileSwitcherModal.tsx`: lista card profili (`GET /api/profiles` -> `switchProfileWithRetries`).

---

### FASE P1 — Parità Funzionale TV, MAL, Palinsesto & Worker Unificato

#### P1.1 — AniSkip Avanzato & Seekbar a Capitoli TV
- Portare in `src/types/aniskip.ts` e `src/services/aniskip/index.ts`: `buttonDuration` (default `10`, configurabile `5|10|15|0`), `ENDING_COINCIDE_END_THRESHOLD_SECONDS = 5`, `doesEndingCoincideWithEnd()`, `computeAniSkipOverlayState()` (mutua esclusione `'SALTA'` vs `'PROSSIMO'`, supporto post-credits).
- Aggiungere selettore `buttonDuration` in `src/screens/settings/components/AniSkipSection.tsx`.
- In `src/screens/player/index.tsx`: sostituire `useMemo(() => AppStorage.getAniSkipSettings(), [])` con lettura reattiva/useFocusEffect; integrare `computeAniSkipOverlayState` in `PlayerSkipPrompt` (con variante `'skip' | 'next'`).
- Estrarre gli helper puri `computeTimelineChapters` e `getAniSkipChapterBadge` e renderizzare i segmenti colorati (`op` amber, `ed` viola, `recap` cyan, `post-credits` emerald) sulla track di `PlayerOSDControls`, mostrando il badge capitolo anche sul `seekBadge` durante il seek D-Pad `Left`/`Right`.

#### P1.2 — Logica "IN PARI" (`Continue Watching` Ongoing)
- Portare `src/services/storage/continue-watching-sync.ts` (`syncCaughtUpWithHomeList`, `syncCaughtUpWithRemote`, `FOUR_HOURS_MS = 4h`).
- Collegare il check passivo in `HomeScreen` al caricamento `homeData.all`, il check periodico ogni 4h, e un'azione di refresh manuale.
- Aggiungere badge `"IN PARI"` in `HomeContinueWatchingRow.tsx` (senza riattivare alcun fallback verso `watch_history`).

#### P1.3 — MyAnimeList Ereditato da KuroSync & Auto-Sync Player
- Portare `src/services/mal/` (`types.ts`, `config.ts`, `client.ts`, `sync.ts`, `id-map-store.ts`, `mapper.ts`, e `auth.ts` **epurato da `expo-web-browser` / `startLogin` browser**).
- Quando `SyncManager` riceve un `malAuth` valido via `deltas.malAuth` (se `MAL_SETTINGS` per lo scope non è ancora stato configurato manualmente dall'utente sulla TV), inizializzare `autoSyncMode: 'episodes'` di default.
- In `src/screens/player/index.tsx`: separare `pureMalIdRef` (solo `animeDetail.malId`) da `effectiveMalId` (usato solo per AniSkip), invocando `MalSyncService.enqueueOrAutoSyncEpisode` al raggiungimento della soglia di completamento episodio; svuotare `MAL_PENDING_UPDATES` al ritorno in foreground.
- Aggiungere `MalSection.tsx` compatta in `src/screens/settings/` (stato username ereditato via KuroSync, switch `autoSyncMode: 'off' | 'episodes' | 'completed_only'`, soglia watching, contatore aggiornamenti in coda + `"SINCRONIZZA CODA"`).

#### P1.4 — Palinsesto (`/schedule`), Filtri Avanzati Ricerca & Rimozione Selettiva
- **Palinsesto**: portare `schedule.parser.ts`, `getSchedule()`, `getUpcoming()` in `animeworld-scraper.ts` e `scheduleQueryOptions` in `anime-queries.ts`. Aggiungere voce `"Palinsesto"` in `TVSidebar.tsx` e creare `src/screens/schedule/` (modulare a 3 livelli: `index.tsx`, `schedule.styles.ts`, `components/` con banner prossima uscita, strip orizzontale giorni `Lun..Dom` con `autoFocus` su oggi, griglia 2D `alignInGrid` e sezione senza data fissa).
- **Filtri Ricerca & Cronologia Ricerche**: portare `buildFilterQuery` completo (`genres[]`, `genre_mode=and`, mappe `sort`/`type`/`dub`/`status`) correggendo il bug `hasFilter` in `useAnimeSearch`; aggiungere in `SearchScreen` il pulsante `"FILTRI"` (accanto alla barra centrata) che apre `SearchFiltersModal` D-Pad verticale, più strip orizzontale chip per `SEARCH_HISTORY` (con long-press/azione di rimozione con tombstone).
- **Rimozione Selettiva Tombstone-Safe**: abilitare `onLongSelect` in `TVFocusable` e collegarlo a `TVConfirmModal` su `HomeContinueWatchingRow`, `FavoritesScreen`, `HistoryScreen` (+ opzione rimozione in `DetailScreen`).

#### P1.5 — Worker OTA Unificato (`/tv/*`, `/mobile/*`, Alias Root) & SHA-256 Nativo
- **Worker `workers/kuro-tv/src/index.ts`**:
  - Unificare nella base sicura di `KuroTV_T` (`timingSafeEqual`, dynamic `?token=` injection in `manifest.apkUrl` & `manifest.apks`, `SAFE_APK_REGEX`, `Content-Range` RFC 7233, `Accept-Ranges`).
  - Verificare e supportare entrambi i nomi binding R2 (`const bucket = env.RELEASES_BUCKET || (env as any).R2_BUCKET`, mantenendo `RELEASES_BUCKET` in `KuroTV_T/workers/kuro-tv/wrangler.jsonc` e allineando eventuali `env.d.ts` prima del deploy).
  - Esporre le rotte:
    - `/tv/manifest.json` e `/tv/<file>.apk` $\rightarrow$ chiave R2 `tv/...`
    - `/mobile/manifest.json` e `/mobile/<file>.apk` $\rightarrow$ chiave R2 `mobile/...`
    - `/manifest.json` e `/<file>.apk` (root legacy) $\rightarrow$ alias verso `tv/...` con fallback su chiave root durante la migrazione iniziale, così le TV v1.1.x già installate ricevono gli aggiornamenti senza rompersi.
  - Aggiornare `tests/kuro-tv-worker.test.ts` per coprire tutte le rotte `/tv/*`, `/mobile/*` e gli alias root.
- **Release Pipeline & Client Updater**:
  - Aggiornare `scripts/build-release.sh` di `KuroTV_T` per caricare su `tv/manifest.json`, `tv/latest.apk`, `tv/latest-<abi>.apk` (e generare URL `.../tv/...` nel manifest; eventualmente continuare a mantenere copia legacy solo se necessario sul bucket pubblico).
  - Aggiornare `DEFAULT_MANIFEST_URL` in `src/services/updater/updater-service.ts` a `https://kuro-tv.g4s01.workers.dev/tv/manifest.json`, aggiungere cache-buster `?_t=${Date.now()}` sul fetch manifest.
  - Estendere `KuroDeviceModule.kt` (e `plugins/withTVOrientation.js`) con `computeFileSha256(fileUri)` streaming tramite `java.security.MessageDigest` a buffer 64 KB (zero OOM su Fire TV) e collegarlo a `verifyApkChecksum()` in `updater-service.ts`.

---

### FASE P2 — Rifinitura & Estensioni Opzionali
1. **Sezione `/upcoming` dedicata & `trailerUrl`** estratto da `detail.parser.ts` (apertura YouTube/intent esterno su Android TV dove supportato).
2. **Eventuale visualizzatore read-only liste MAL su TV** se desiderato in seguito.
3. **Audit prestazioni & cleanup script/docs** (`docs/ota-updater-r2.md`, `docs/architecture.md`, `docs/scraper-api.md`).

---

## 3. Checklist Quality Gates (Per Ogni Sotto-Fase)

1. `npm run typecheck` (`tsc --noEmit`): **0 errori**.
2. `npm run lint` (`expo lint`): **0 errori**.
3. `npm test`: **100% suite verdi** (inclusi nuovi test unitari per `sync`, `mal`, `playback-state`, `aniskip`, `continue-watching-sync`, `schedule.parser`, `search.parser`, `kuro-tv-worker` e aggiornamento `scripts/mocks/`).
4. **Static Audit TV**:
   - 0 `Alert.alert`, 0 `node:*` in `src/`.
   - Unico `BackHandler` in `src/components/tv-screen.tsx`.
   - Nessuna `key` dinamica con `themeRevision` / `rt.themeName` / `length` su container LRUD (eccetto casi espliciti previsti da `AGENTS.md` Regole 3 e 9).
   - Verifica `npx expo prebuild --clean` / `./gradlew assembleRelease` al termine di P0 e P1.
