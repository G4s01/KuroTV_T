# Changelog

Tutte le modifiche degne di nota a questo progetto saranno documentate in questo file.

Il formato è basato su [Keep a Changelog](https://keepachangelog.com/it/1.0.0/)
e questo progetto aderisce al [Semantic Versioning](https://semver.org/lang/it/).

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
