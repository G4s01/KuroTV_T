# Changelog

Tutte le modifiche degne di nota a questo progetto saranno documentate in questo file.

Il formato è basato su [Keep a Changelog](https://keepachangelog.com/it/1.0.0/)
e questo progetto aderisce al [Semantic Versioning](https://semver.org/lang/it/).

## [1.1.4] - 2026-10-30

## [1.1.3] - 2026-10-30

## [1.1.2] - 2026-10-30

## [1.1.1] - 2026-10-30

## [1.1.0] - 2026-10-29

## [1.0.13] - 2026-10-28

## [1.0.12] - 2026-10-25

## [1.0.11] - 2026-10-25

- Aggiornamento e miglioramenti prestazionali per KuroTV Android TV.

### Dettagli Tecnici
- Ottimizzato per Android TV / Leanback launcher
- Supporto flussi multi-bitrate HLS ed ExoPlayer

## [1.0.10] - 2026-10-25

- **feat(theme)**: Nuovo motore di personalizzazione tema TV-First con 6 ruoli cromatici completi e modifica HEX via tastiera TV.
- **feat(theme)**: Palette modale non invasiva con campioni colore ad alto contrasto e ripristino valori predefiniti per singolo tema.
- **feat(theme)**: Nuovi temi 'Pikachu' ad alto contrasto per modalità OLED Dark e Pure White Light.
- **feat(ui)**: Nuova icona vettoriale SVG SunMoon con geometria parziale sole radiante e mezzaluna crescente.
- **refactor(focus)**: Standardizzazione bordo focus a 2px (`focusRing`) su tutti i componenti con prevenzione sdoppiamenti (`noOuterBorderFocused`) e azzeramento jitter di layout.
- **docs**: Riorganizzazione sintetica e moderna del README, aggiornamento linee guida AGENTS.md e contratti di navigazione spaziale.

## [1.0.9] - 2026-10-24

## [1.0.8] - 2026-10-24

## [1.0.7] - 2026-10-24

## [1.0.6] - 2026-10-24

Miglioramenti UI

## [1.0.5] - 2026-10-24

- Mismatch hardware keyevents from MainActivity and configure spatial navigation at module load

### Dettagli Tecnici
- Ottimizzato per Android TV / Leanback launcher
- Supporto flussi multi-bitrate HLS ed ExoPlayer

## [1.0.4] - 2026-10-23

- feat(emulator): default emulator window scale to 0.7 for desktop testing
- fix(build): add x86_64 architecture and configure swiftshader for emulator stability

### Dettagli Tecnici
- Ottimizzato per Android TV / Leanback launcher
- Supporto flussi multi-bitrate HLS ed ExoPlayer

## [1.0.3] - 2026-10-23

- fix(emulator): configure QT_QPA_PLATFORM=xcb and host GPU mode for Linux Wayland
- chore: add tv:emulator and tv:install npm scripts and refine upload-r2

### Dettagli Tecnici
- Ottimizzato per Android TV / Leanback launcher
- Supporto flussi multi-bitrate HLS ed ExoPlayer

## [1.0.2] - 2026-10-23 |
-------------------------

### Dettagli Tecnici
- Ottimizzato per Android TV / Leanback launcher
- Supporto flussi multi-bitrate HLS ed ExoPlayer

## [1.0.0] 2026-10-23

- docs: add comprehensive architecture, api, design system, player, and release documentation
- perf(android): target armeabi-v7a and arm64-v8a architectures for optimal TV APK size
- feat(release): implement in-app OTA updater, build-release.sh script, AGENTS.md, and docs
- feat(player-storage): implement 10-foot ExoPlayer, smart anime ending handler, OSD, and MMKV settings
- feat(ui): implement collapsible TV sidebar, dynamic hero backdrop, split-screen detail, and search screen
- feat(scraper): implement AnimeWorld scraper, AniList GraphQL client, and TanStack queries
- chore: clean up trailing whitespaces and finalize Phase 0
- fix(tv): configure native D-Pad remote navigation, lock landscape orientation, and resolve Cheerio Metro bundling
- feat(scaffold): initialize KuroTV Expo SDK 58 project for Android TV

### Dettagli Tecnici
- Ottimizzato per Android TV / Leanback launcher
- Supporto flussi multi-bitrate HLS ed ExoPlayer

## [1.0.0] - 2026-10-23

### Aggiunto
- **Core Leanback Android TV**: Architettura nativa con `react-native-tvos` (0.88) e `react-tv-space-navigation` per navigazione D-Pad bidimensionale senza mouse o touch.
- **Scraper AnimeWorld ad Alta Resilienza**:
  - Parser avanzato HTML con Cheerio per catalogo, tendenze, novità e ricerca filtri.
  - Risoluzione streaming multi-server (Server 9 con HLS master playlist e qualità multi-bitrate, Streamtape con robotlink grabber).
  - Gestione resiliente dei cookie cloudflare e anti-bot tramite session storage in-memory.
  - TLD selector dinamico con fallback automatico e inserimento manuale da tastiera virtuale TV.
- **Video Player Professionale TV**:
  - Basato su `react-native-video` (ExoPlayer su Android TV).
  - OSD (On-Screen Display) con autohide dopo 4 secondi di inattività.
  - Seeking asimmetrico: tasti Destra/Sinistra (10s), Lunga pressione (30s), Salto Sigla dedicato (85s).
  - Smart Ending Intelligence: banner non invasivo a 90s/60s/30s dalla fine dell'episodio per passare alla puntata successiva preservando i post-credits.
  - Auto-Resume intelligente trasparente: salvataggio posizione esatta in MMKV e ripresa fluida oltre i 5 secondi.
- **Design System Unistyles TV-First**:
  - Tema **OLED Black** (#000000) per contrasto infinito e assenza di blooming su display OLED.
  - Tema **Pure White** (#FFFFFF) ad alta visibilità per ambienti diurni.
  - Focus Ring ad alto contrasto con scale spring Reanimated 1.05x.
- **In-App OTA Updater con Cloudflare R2**:
  - Controllo automatico silenzioso all'avvio e manuale nelle Impostazioni.
  - Modal TV interattivo con note di rilascio, badge obbligatorio e barra di progresso in tempo reale.
  - Invocazione diretta del Leanback Package Installer nativo via `ACTION_VIEW` con `FLAG_ACTIVITY_NEW_TASK` e `FLAG_GRANT_READ_URI_PERMISSION`.
- **Pipeline Release Automatizzata**:
  - Script `scripts/build-release.sh` con verifica prerequisiti, bump semver, aggiornamento changelog, build APK release, upload R2 con sovrascrittura dell'ultima build e release GitHub con tag.
