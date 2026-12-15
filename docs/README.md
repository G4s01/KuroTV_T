# 📚 KuroTV — Documentazione Ufficiale

Benvenuto nella documentazione tecnica e architetturale di **KuroTV**, un'applicazione nativa per **Android TV** sviluppata con **React Native (Expo SDK 58)**, concepita da zero per offrire un'esperienza "10-foot UI" fluida a 60fps con navigazione D-Pad impeccabile, supporto per schermi OLED ad altissimo contrasto e client/scraper resiliente per AnimeWorld arricchito dai metadati di AniList e Kitsu Edge API.

---

## 🗺️ Mappa della Documentazione

| Documento | Descrizione |
|---|---|
| [**1. Architettura di Sistema**](./architecture.md) | Filosofia TV-First, architettura modulare a 3 livelli, navigazione spaziale bidimensionale (`Home`, `Palinsesto`, `In Arrivo`, `Ricerca`), conferma uscita Leanback (`ExitModal`), KuroSync/MAL e hardening Android TV. |
| [**2. Scraper & Data Layer**](./scraper-api.md) | Motore di scraping AnimeWorld con failover TLD automatico, `/schedule`, `/upcoming`, estrazione trailer (`detail.parser.ts`), bypass cookie JS, AniList / Kitsu Edge API e AniSkip v2. |
| [**3. Design System & Temi**](./design-system.md) | Configurazione Unistyles C++ JSI, purezza OLED (`#000000`) / Pure White (`#FFFFFF`), Pikachu high-contrast, personalizzazione a 6 ruoli HEX e componenti TV condivisi (`TVButton`, `TVBadge`, `TVEmptyState`, `ScreenHeader`, `ExitModal`, `DetailCoverModal`). |
| [**4. Video Player & Controlli OSD**](./player-and-controls.md) | Integrazione ExoPlayer, AniSkip v2 con tasto rapido 'SALTA', OSD da telecomando, drawer episodi continuo con lazy persistent mount e isolamento SpatialNavigationRoot, animazioni Reanimated ultra-rapide (160ms/140ms), selettore velocità rapido con D-Pad SU/GIÙ, smart ending e auto-resume MMKV. |
| [**5. OTA Updater & Cloudflare R2**](./ota-updater-r2.md) | Sistema di aggiornamento in-app con suddivisione per architettura CPU nativa (ABI Splits: `arm64-v8a`, `armeabi-v7a`, `x86_64`), Cloudflare Worker protetto (`kuro-tv`), bucket R2 privato con politica zero-spreco (sovrascrittura dei soli split `latest`), supporto HTTP Range streaming RFC 7233, token timing-safe, intent nativo Android Leanback e script di release automatizzato. |
| [**6. Sviluppo, Test & Pipeline**](./development-and-testing.md) | Esecuzione test unitari ed E2E contrattuali (838 test passati su 226 suite), mock nativi, typechecking TypeScript, linter e build locale. |

---

## ⚡ Panoramica dello Stack Tecnologico

- **Core & Runtime**: Expo SDK 58 (Latest Stable) con `react-native-tvos` (v0.88.0) e New Architecture abilitata.
- **Navigazione Spaziale**: `react-tv-space-navigation` integrato con `DeviceEventEmitter` e listener unificato per supporto nativo D-Pad telecomando TV.
- **Styling**: `react-native-unistyles` per un design system a zero runtime overhead in JavaScript, basato su C++ JSI.
- **Data Layer & Caching**: `@tanstack/react-query` per caching asincrono e prefetching al focus (`useDpadPrefetch`), `axios` e `cheerio` (browser build) per parsing HTML.
- **Sigle & Skip**: `AniSkip API v2` con calcolo intervalli opening/ending/recap e skip istantaneo.
- **Storage Locale**: `react-native-mmkv` per letture e scritture sincrone a zero latenza di cronologia, preferiti e progressi video.
- **Video Playback**: `react-native-video` (ExoPlayer) con OSD custom, time scrubbing e gestione automatica dei cambi episodio.
- **Delivery & OTA**: Cloudflare Worker protetto (`kuro-tv`) con bucket R2 privato (HTTP Range requests, token timing-safe a zero costi di egress) e GitHub Releases.

