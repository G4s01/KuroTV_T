# Analisi Comparativa Architetturale: `KuroTV_T` vs `_KuroTV_M_ref` vs `_KuroTV_S_ref`

- **Data analisi**: `2026-11-30`
- **Scope**: Analisi di allineamento del client Android TV (`KuroTV_T`) rispetto al client Mobile aggiornato (`_KuroTV_M_ref`) e al backend KuroSync (`_KuroTV_S_ref`), nel rispetto dei vincoli TV-centrici (D-Pad, 10-foot UI, Hermes/RN-TVOS).
- **Stato documentale**: Report di analisi iniziale. Le decisioni implementative raccolte nell'intervista di progettazione confluiranno nel piano esecutivo dedicato nella stessa cartella.

---

## Baseline Verificata in `KuroTV_T`

- `npm run typecheck` (`tsc --noEmit`): **exit `0`** (nessun errore).
- `npm test`: **`625/625` test passati su `163` suite** (`0` falliti, `0` skipped — `tests/*.test.ts` + `tests/e2e-requirements/*.test.ts`).
- `npm run lint` (`expo lint`): **exit `1`** per **2 errori pre-esistenti** `react/display-name` in:
  - `src/screens/home/components/HomeSkeleton.tsx:17:58`
  - `src/screens/search/components/SearchResultsSkeleton.tsx:15:76`
- Scan statico `Alert.alert` e import `node:*` nel bundle client (`src/`, `_KuroTV_M_ref/src/`, `_KuroTV_M_ref/app/`): **0 occorrenze**.
- Unico utilizzo di `BackHandler` in `KuroTV_T/src/`: `src/components/tv-screen.tsx` (righe 6, 80, 109), conforme a `AGENTS.md`.

---

## 1. Mappa Comparativa (`KuroTV_T` vs `_KuroTV_M_ref` vs `_KuroTV_S_ref`)

| Modulo / Area | Stato in `KuroTV_T` | Riferimento Mobile (`_KuroTV_M_ref`) | Riferimento Server (`_KuroTV_S_ref`) | Note Tecniche TV |
| :--- | :--- | :--- | :--- | :--- |
| **Stack SDK / RN / Metro / TS** | **Parziale/Obsoleto** (`expo ~58.0.17`, `react-native-tvos@0.88.0-0`, `android/` prebuilt) | `expo ~58.0.25`, `react-native 0.88.1` | N/A | TV usa MMKV v4 (`createMMKV`/`remove`), Unistyles v3 + Nitro reali e `reactCompiler: true`; Mobile usa MMKV v3 + mock Unistyles/Nitro in `metro.config.js` |
| **Plugin & Moduli Nativi** | **Parziale/Obsoleto** (`plugins/withTVOrientation.js`, `KuroDeviceModule.kt`) | `withAndroidBackPress.js`, `withMalCustomTabs.js`, `modules/kuro-device-controls` | N/A | `KuroDeviceModule.kt` esiste già su TV (`getSupportedAbis`); in `AndroidManifest.xml` `android:allowBackup="true"` espone i token MMKV al backup |
| **Theme Engine (`Unistyles`)** | **Allineato (TV-only)** (6 preset + `custom` a 6 ruoli) | Mock JS (`src/theme/nitro-modules-mock.ts`) | **Non sincronizzato** | Nessun sync temi su `_KuroTV_S_ref`; `themeFamily`/`pikachuMode`/ecc. restano device-local |
| **Storage MMKV & Retention** | **Parziale/Obsoleto** (`src/services/storage/index.ts`) | `app-storage.ts` + `continue-watching-sync.ts` | Modello profili + delta + tombstones | Mancano chiavi Sync/MAL/Schedule/SearchHistory, `pruneOldProgress`, retention `-1`, `endingThresholdSeconds`, `isCaughtUp`, listener reattivi |
| **Scraper: Home, HTTP & Video** | **Parziale/Obsoleto** (`home.parser.ts` ha già `.film-listnext`) | `CANDIDATE_TLDS`, failover HTTP, `getUpcoming`, `image`/`rank` slider | N/A | `http-client.ts` non fa TLD failover su `502`/`503`/`504`/timeout; `video.parser.ts` è quasi identico |
| **Scraper: Ricerca & Filtri** | **Parziale/Obsoleto** (`search.parser.ts`) | `genres[]`, `genre_mode=and`, mappe `sort`/`type`/`dub`/`status`, esclusione sidebar | N/A | Bug TV: `.simple-film-list .item` cattura classifiche/correlati; in Mobile `useAnimeSearch` (`anime-queries.ts:310-320`) `hasFilter` ignora i nuovi filtri |
| **Scraper: Detail (`malId`/`anilistId`/`?`)** | **Parziale/Obsoleto** (`detail.parser.ts`) | Preserva `'?'`, `trailerUrl`, fallback `dtElements.length === 0` | N/A | TV estrae già `malId`/`anilistId` separati, ma usa `parseInt` perdendo `'?'` su serie ongoing e fallback `!category` |
| **Scraper: Palinsesto (`Schedule`)** | **Assente** | `schedule.parser.ts` + `getSchedule()` + `scheduleQueryOptions` | N/A | Da esporre con griglia 2D D-Pad e tab giorni `Lun..Dom` |
| **AniList & Kitsu Services** | **Allineato (TV-only)** | Rimossi su Mobile | N/A | **Da preservare su TV** per backdrop Hero 16:9 e miniature/sinossi episodi |
| **Logica "IN PARI" (`Continue Watching`)** | **Assente** | `continue-watching-sync.ts` (`4h`, passivo + manuale) | `continue_watching.is_caught_up` | TV ha un fallback cieco su `watch_history` che causa resurrezione locale |
| **KuroSync: Delta Engine & Client** | **Assente** | `src/services/sync/` (`client`, `merge`, `sync-manager`, `types`) | `0001..0004`, `routes/{auth,sync,pair,profiles}.ts`, `packages/sync-client` | Core TS quasi 1:1; 3 bug latenti in Mobile `sync-manager.ts` da correggere durante il porting |
| **KuroSync: TV Pairing (QR/PIN) & Profili** | **Assente** | `AuthorizeTvModal`, `SyncConnectModal`, `SyncProfileModal` | `routes/pair.ts`, `TvPairView.tsx` | TV implementa lato richiedente (`POST /api/pair/start` + `GET /api/pair/status` con `X-Pair-Secret`) |
| **Integrazione MyAnimeList (MAL)** | **Assente** | `src/services/mal/` (`auth`, `client`, `sync`, `id-map-store`, `mapper`) | `0003_mal_auth.sql`, `routes/mal.ts`, `deltas.malAuth` | Auto-eredità via KuroSync + `pureMalIdRef`; escludere OAuth browser locale (`expo-web-browser`) su TV |
| **Video Player & Watchdog Stalli** | **Parziale/Obsoleto** (`react-native-video@^6.19.3`) | `expo-video@~58.0.14` + `playback-state.ts` + 6 patch Kotlin | N/A | TV manca stall watchdog, fix unmount `useEffect`, `totalEpisodes` in `saveWatchProgress`, e ha doppio listener tasti |
| **Patch Native `expo-video`** | **Non applicabile / Da valutare** | `scripts/patches/expo-video/*.kt` (`ConnectionPool` OkHttp, PiP, MediaSession) | N/A | PiP/MediaSession non applicabili su TV; TV usa `react-native-video`, non `expo-video` |
| **Player Touch Gestures & Quick Controls** | **Non applicabile su TV** / **TV-specific** | `tap-gestures.ts`, controlli brightness/volume | `DEVICE_LOCAL_SETTING_KEYS` (`player.brightness`, `navBarMode`) | Su TV `PlayerQuickControls` mostra solo velocità (`AGENTS.md` Regola 15); niente gesture touch |
| **AniSkip & Timeline Capitoli** | **Parziale/Obsoleto** (`src/services/aniskip/index.ts`) | `computeAniSkipOverlayState`, `PlayerTimeline.tsx`, `AniSkipButton.tsx` | Sync `aniSkipSettings` (`buttonDuration`) | TV ha durata 10s hardcoded, `useMemo(..., [])` stale, niente mutua esclusione `'SALTA'`/`'PROSSIMO'` né capitoli su seekbar |
| **Updater OTA & Worker R2** | **Parziale/Obsoleto** (client senza SHA-256; **Worker TV superiore**) | Client con `?_t=` + `verifyApkChecksum` base64; worker `/mobile/*` | `workers/kuro-tv/src/index.ts` | **Non sovrascrivere** il worker TV (ha `timingSafeEqual`, dynamic token injection, `Content-Range`) |
| **Download Offline / SAF** | **Assente** | `download-service.ts`, `downloads/` | N/A | **Esclusione consigliata** su TV per limiti flash Fire TV / Google TV e blocchi SAF FireOS |
| **Modali Conferma, Test & Impostazioni** | **Parziale/Obsoleto** (`settings/index.tsx` monolitico, **625 test**) | `ConfirmModal`, sub-route `/settings/*` | N/A | Reset App / Svuota Cronologia / Cache agiscono **senza conferma**; `HistoryScreen` usa `key` dinamica vietata |

---

## 2. Analisi Dettagliata dei Gap & Bug Potenziali

### Area A — Stack, Dipendenze, Configurazione Native & Storage
1. **Stack & Build (`package.json`, `app.json`, `tsconfig.json`, `plugins/`, `modules/`)**:
   - `KuroTV_T` utilizza `expo ~58.0.17`, `react-native-tvos@0.88.0-0`, `react-native-mmkv@^4.3.2` (`createMMKV()`, `storage.remove()`), `react-native-unistyles@^3.6.0` + `react-native-nitro-modules@^0.37.1` reali e `reactCompiler: true` in `app.json`. `_KuroTV_M_ref` usa invece `react-native-mmkv@^3.3.3` (`new MMKV()`, `.delete()`), non abilita `reactCompiler` e mocka `Unistyles`/`Nitro` in `metro.config.js`.
   - `KuroTV_T` è **Android prebuilt** con `android/`, `plugins/withTVOrientation.js` e `KuroDeviceModule.kt`; `_KuroTV_M_ref` aggiunge `modules/kuro-device-controls` (luminosità/volume di sistema) e i plugin `withAndroidBackPress.js` / `withMalCustomTabs.js` (non idonei a Leanback TV).
   - `KuroTV_T/tsconfig.json` include solo `src/**/*.ts(x)` e `tests/**/*.ts(x)` (route Expo Router in `src/app/`).
   - **Sicurezza Android Manifest**: `android/app/src/main/AndroidManifest.xml:18` ha `android:allowBackup="true"` (rischio ripristino di `SYNC_DEVICE_TOKEN` revocati) e manca una configurazione `network_security_config` per eventuale traffico LAN `http://` nei build `release` (`usesCleartextTraffic="true"` è solo in `debug`).
2. **Storage MMKV (`src/services/storage/index.ts`) & Schermate**:
   - **Resurrezione locale**: `getContinueWatching()` (`L650-L682`) legge `getWatchHistory()` quando `CONTINUE_WATCHING` è vuoto, facendo riapparire serie eliminate o concluse.
   - **Domain / TLD**: `setTld()` (`L422-L432`) non rimuove `customDomain`, e `setCustomDomain()` (`L454`) sovrascrive `tld` con il dominio custom; `_layout.tsx:172` ripristina `customDomain` solo se `settings.tld === settings.customDomain`.
   - **Gap funzionali**: assenti `HistoryRetentionDays = -1`, `pruneOldProgress(maxItems = 200, retentionDays = 60)`, `endingThresholdSeconds` in `saveWatchProgress` (`L776` usa fisso `percentage >= 90`), `SEARCH_HISTORY`, `SCHEDULE_DATA`, `isCaughtUp`/`lastCheckedAt` e listener reattivi.
   - **Violazione `AGENTS.md` Regola 16 & Dead Prop**: `src/screens/history/index.tsx:95` usa `key={`history-list-${history.length}`}` (dinamica: al cambio `history.length` da sync smonta l'albero LRUD); `HomeContinueWatchingRow.tsx:24` scarta `onRemove` (`onRemove: _onRemove`) e `TVFocusable` (`src/components/tv-focusable.tsx`) non espone `onLongSelect`.

### Area B — Scraper, Ricerca, Catalogo, Palinsesto & Logica "IN PARI"
- **TLD Auto-Failover**: assente in `KuroTV_T/src/services/scraper/http-client.ts` (su Mobile `CANDIDATE_TLDS = ['so', 'ac', 'tv']` gestisce `502`/`503`/`504`/timeout).
- **Inquinamento Ricerca & Filtri**: `search.parser.ts:21-23` include `.simple-film-list .item` catturando widget ranking/correlati; mancano l'esclusione sidebar, `.film-listnext > .item` per `/upcoming`, `genres[]` + `genre_mode=and`, mappe `sort` (`recent -> '5'`), `type` e `dub`. *Bug Mobile da evitare*: `_KuroTV_M_ref/src/services/queries/anime-queries.ts:310-320` limita `hasFilter` a `query`/`keyword`/`genre`/`year`/`type` ignorando i nuovi campi.
- **Home, Detail & Schedule**: `home.parser.ts` ha già `.film-listnext .inner`, ma manca `href.includes("ongoing")`/`"upcoming"`, `.owl-carousel .item .inner` e `image`/`rank` sugli slider. `detail.parser.ts` estrae già `malId`/`anilistId` separati, ma converte `totalEpisodes` con `parseInt` perdendo `'?'` e usa `!category` anziché `dtElements.length === 0`. Mancano `schedule.parser.ts`, `getSchedule()`, `getUpcoming()`, `scheduleQueryOptions`.
- **AniList & Kitsu**: vanno preservati intatti in `KuroTV_T` per backdrop Hero e miniature episodi.
- **Logica "IN PARI"**: completamente assente in `KuroTV_T`.

### Area C — Sincronizzazione KuroSync (`_KuroTV_S_ref` + `_KuroTV_M_ref/src/services/sync/`)
- `_KuroTV_S_ref` (`migrations/0001..0004`, `routes/{auth,sync,pair,mal,profiles}.ts`) implementa cursore server (`serverTime`, `server_updated_at`, `server_deleted_at`), tombstones (incl. `mal_auth`), `DEVICE_LOCAL_SETTING_KEYS` (`player.brightness`, `navBarMode`) e pairing TV tramite `POST /api/pair/start` (non `/api/pair/request`) + `GET /api/pair/status?code=...` con header obbligatorio `X-Pair-Secret`.
- Nel porting da `_KuroTV_M_ref/src/services/sync/`, vanno corretti **3 bug di Mobile** e aggiornata l'identità TV:
  1. `sync-manager.ts:1221` (`switchProfile`) chiama `AppStorage.saveSettings(mergedState.sharedSettings)` senza `isRemoteSync = true` (genera push spurio).
  2. `sync-manager.ts:1281` (`switchProfileWithRetries`) chiama `await this.disconnect()` su qualsiasi errore dopo i retry senza verificare `isSyncAuthError`; inoltre `completeQrConnection` (`L619`), `connectWithToken` (`L779`) e `loginDeviceWithProfile` (`L881`) controllano solo `401`/`unauthorized`, dimenticando `403`.
  3. `device-info.ts:88-89` e `sync-manager.ts` inviano `deviceType: 'mobile'` / `platform: 'android'`; su TV servono `deviceType: 'tv'`, `platform: 'android-tv' | 'fire-tv'` e i metodi `startTvPairing()` / `pollTvPairing()`.

### Area D — Integrazione MyAnimeList (`_KuroTV_M_ref/src/services/mal/`, `mal_auth`)
- Ereditarietà via KuroSync (`'malAuth' in remotePull.deltas` da `0003_mal_auth.sql`) permette alla TV di ricevere `accessToken`, `refreshToken` e `clientId` senza browser OAuth locale.
- `_KuroTV_M_ref/src/services/mal/auth.ts:2` importa `expo-web-browser` (non installato su TV); `DEFAULT_MAL_SETTINGS.autoSyncMode` è `'off'` di default.
- In `src/screens/player/index.tsx:156-160`, `effectiveMalId` fonde `detail.malId` e fallback AniList (`aniListMedia?.idMal`): va introdotto `pureMalIdRef` (solo `detail.malId`) per le mutazioni sulla lista MAL.

### Area E — Video Player, AniSkip & Resilienza Playback
- **Lifecycle & Listener in `src/screens/player/index.tsx`**:
  - Unmount `useEffect` (`L1053-L1075`) ha dipendenze `[animeSlug, animeDetail, currentEpisode, activeServerId]`: scatta durante la visione e distrugge timer attivi.
  - `handleSwitchEpisode` (`L593`), `handleEnd` (`L792`) e unmount (`L1062`) non passano `totalEpisodes` a `saveWatchProgress`.
  - Doppio listener: `useTVEventHandler` (`L1025`) coesiste con `DeviceEventEmitter('onHWKeyEvent')` di `_layout.tsx`; `PlayerErrorOverlay` (`L1130`) usa `router.back()` invece di `handleBackAction`.
  - Manca la state machine `playback-state.ts` (`1200ms` buffering, `5000ms` `soft_kick`, `6000ms` reload manuale, `11000ms` auto-reload).
- **Patch Native `expo-video`**: `KuroTV_T` usa `react-native-video@^6.19.3`, non `expo-video`.
- **AniSkip & Timeline**: `useMemo(..., [])` stale su `aniSkipSettings` (`L163`), durata prompt 10s fissa (`L201`), assenza di `buttonDuration` configurabile, assenza di `computeAniSkipOverlayState` / mutua esclusione `'SALTA'`/`'PROSSIMO'`, assenza di segmenti/badge capitolo su `PlayerOSDControls`.

### Area F — Updater OTA, Download, Modali & Impostazioni
- **Worker R2 (`workers/kuro-tv/src/index.ts`)**: la versione TV è più sicura (`timingSafeEqual`, dynamic token injection, `Content-Range` RFC 7233, `SAFE_APK_REGEX`); la versione Mobile aggiunge `/mobile/*` ma usa confronto `===` semplice.
- **Client Updater (`src/services/updater/updater-service.ts`)**: manca cache-buster `?_t=` e verifica SHA-256; la lettura base64 di Mobile (`L672-L686`) è ad alto rischio OOM su Fire TV e va sostituita con hashing streaming nativo via `MessageDigest` in `KuroDeviceModule.kt`.
- **Modali & Impostazioni**: `src/screens/settings/index.tsx:528-547` esegue `clearWatchHistory()`, `clearCache()` e `clearAll()` senza conferma D-Pad (e conserva `themeRevision` morto a `L75`).

---

## 3. Piano di Conversione & Adattamento TV

### Riutilizzabile quasi 1:1 (Servizi TypeScript Puri)
- `src/services/sync/` (`client.ts`, `merge.ts`, `types.ts`, `sync-manager.ts`) con adapter MMKV v4, `deviceType: 'tv'`, `startTvPairing`/`pollTvPairing`, e fix dei 3 bug Mobile.
- `src/services/mal/` (`types.ts`, `config.ts`, `client.ts`, `sync.ts`, `id-map-store.ts`, `mapper.ts`) rimuovendo `expo-web-browser` da `auth.ts`.
- `src/services/storage/continue-watching-sync.ts` + estensioni storage (`pruneOldProgress`, retention `-1`, `endingThresholdSeconds`, `SEARCH_HISTORY`, `SCHEDULE_DATA`, listener reattivi).
- Scraper/Parsers (`CANDIDATE_TLDS`, `search.parser.ts` + fix `hasFilter`, `detail.parser.ts` con `'?'`, `schedule.parser.ts`, `getSchedule()`/`getUpcoming()`), preservando `anilist/` e `kitsu/`.
- `src/services/aniskip/index.ts` (`computeAniSkipOverlayState`, `doesEndingCoincideWithEnd`), logica pura capitoli timeline e `playback-state.ts`.

### Da adattare alla UI/UX TV (D-Pad & 10-foot UI)
- UI TV Pairing (PIN 6 caratteri + QR SVG pure-JS su `react-native-svg`), login Master Password + selettore profili orizzontale stile Netflix in Impostazioni.
- `PlayerOSDControls` con segmenti capitolo AniSkip + badge capitolo in seek D-Pad; `PlayerSkipPrompt` su `computeAniSkipOverlayState`; stall watchdog con `"RICARICA STREAM"` focusabile.
- Schermata/sezione Palinsesto D-Pad (`Lun..Dom` + griglia 2D `alignInGrid`), overlay Filtri D-Pad e chip `SEARCH_HISTORY` in `SearchScreen`.
- `TVConfirmModal` D-Pad + supporto `onLongSelect` in `TVFocusable`, badge `"IN PARI"` su `HomeContinueWatchingRow`, SHA-256 nativo in `KuroDeviceModule.kt`.

### Da escludere o rivalutare per TV (Google TV & Fire TV)
- `expo-camera`, `QrScannerModal`, `deep-link.ts` (la TV mostra il QR, non scansiona).
- `expo-web-browser`, `withMalCustomTabs.js` (Custom Tabs assenti/inaffidabili su TV/FireOS).
- `tap-gestures.ts`, controlli touch volume/luminosità, `kuro-device-controls`, `BatterySettingsCard`.
- `download-service.ts` / SAF (limiti flash 8–16 GB e restrizioni FireOS).
- Patch Kotlin PiP / MediaSession / `withAndroidBackPress.js`.

---

## 4. Flusso Architetturale End-to-End KuroSync + `malAuth`

1. **Pairing TV**: `POST /api/pair/start` (`deviceType: 'tv'`) $\rightarrow$ render PIN + QR SVG (`verifyUrl`) $\rightarrow$ polling `GET /api/pair/status?code=...` con `X-Pair-Secret` $\rightarrow$ ricezione one-shot `{ deviceToken, deviceId, profileId, profileName }`.
2. **Bootstrap Profilo**: reset cursori locali e `SYNC_KNOWN_TOMBSTONES` $\rightarrow$ `GET /api/sync/pull?since=0` $\rightarrow$ capability check `'malAuth' in deltas` $\rightarrow$ `mergeLocalAndRemote()` (tombstones dominanti) $\rightarrow$ `saveSettings(..., true)` $\rightarrow$ `pushPending(true)` sanitizzato + notifica UI.
3. **Runtime & Player**: pull su startup/`AppState: 'active'` + polling 60s; scrittura locale MMKV ogni 5s, sync remoto debounced 45–60s, flush immediato su pausa/completamento/cambio episodio/unmount/background; auto-sync MAL solo tramite `pureMalIdRef` con coda offline `MAL_PENDING_UPDATES`.
4. **Resilienza, Switch & Logout**: mai `disconnect()` su errori rete/`5xx` (solo `401`/`403`); eliminazioni con `SYNC_PENDING_DELETIONS` + `SYNC_KNOWN_TOMBSTONES` e pruning atomico post-push; `switch-profile` e `logout` guidati con pulizia scoped sicura.

---

## 5. Roadmap di Partenza (Da Raffinare via Intervista)

- **P0**: Fix lint + `allowBackup="false"` + storage MMKV v4 + fix `HistoryScreen` key + scraper/player bugfix + KuroSync core + TV Pairing + `TVConfirmModal`.
- **P1**: AniSkip avanzato & timeline capitoli TV + logica "IN PARI" + `malAuth` ereditato & auto-sync MAL + Palinsesto & Filtri Ricerca + long-press rimozione liste + SHA-256 nativo OTA + aggiornamento test.
- **P2**: Allineamento opzionale worker `kuro-tv` (`/mobile/*`), `/upcoming` & `trailerUrl`, eventuale consultazione liste MAL su TV.
