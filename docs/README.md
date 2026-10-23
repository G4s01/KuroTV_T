# 📚 KuroTV — Documentazione Ufficiale

Benvenuto nella documentazione tecnica e architetturale di **KuroTV**, un'applicazione nativa per **Android TV** sviluppata con **React Native (Expo SDK 58)**, concepita da zero per offrire un'esperienza "10-foot UI" fluida a 60fps con navigazione D-Pad impeccabile, supporto per schermi OLED ad altissimo contrasto e client/scraper resiliente per AnimeWorld arricchito dai metadati di AniList.

---

## 🗺️ Mappa della Documentazione

| Documento | Descrizione |
|---|---|
| [**1. Architettura di Sistema**](./architecture.md) | Filosofia TV-First, albero dei componenti, navigazione spaziale bidimensionale e gestione del ciclo di vita. |
| [**2. Scraper & Data Layer**](./scraper-api.md) | Motore di scraping AnimeWorld, bypass del controllo cookie JS, risoluzione video multi-server e client GraphQL AniList. |
| [**3. Design System & Temi**](./design-system.md) | Configurazione Unistyles C++ JSI, purezza OLED (`#000000`) / Pure White (`#FFFFFF`), transizioni icone Phosphor e tipografia TV. |
| [**4. Video Player & Controlli OSD**](./player-and-controls.md) | Integrazione ExoPlayer, OSD controllabile da telecomando, soluzione in 4 livelli per le ending degli anime e auto-resume MMKV. |
| [**5. OTA Updater & Cloudflare R2**](./ota-updater-r2.md) | Sistema di aggiornamento in-app, specifica del manifest JSON, intent nativo Android Leanback e script di release automatizzato. |
| [**6. Sviluppo, Test & Pipeline**](./development-and-testing.md) | Esecuzione test unitari nativi Node.js, mock nativi, typechecking TypeScript, linter e build locale. |

---

## ⚡ Panoramica dello Stack Tecnologico

- **Core & Runtime**: Expo SDK 58 (Latest Stable) con `react-native-tvos` (v0.88.0) e New Architecture abilitata.
- **Navigazione Spaziale**: `react-tv-space-navigation` integrato con `TVEventHandler` per il supporto nativo agli eventi D-Pad del telecomando TV.
- **Styling**: `react-native-unistyles` per un design system a zero runtime overhead in JavaScript, basato su C++ JSI.
- **Data Layer & Caching**: `@tanstack/react-query` per il caching asincrono e prefetching al focus, `axios` e `cheerio` (browser build) per il parsing HTML.
- **Storage Locale**: `react-native-mmkv` per letture e scritture sincrone a zero latenza di cronologia, preferiti e progressi video.
- **Video Playback**: `react-native-video` (ExoPlayer) con OSD custom, time scrubbing e gestione automatica dei cambi episodio.
- **Delivery & OTA**: Cloudflare R2 (S3-compatible) con storage a costo zero per l'ultima build (`latest.apk` + `manifest.json`) e GitHub Releases.

