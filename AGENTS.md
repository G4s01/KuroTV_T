# 🤖 AGENTS.md — Regole & Standard di Progetto per Agenti AI

Questo documento stabilisce le regole architetturali, i vincoli e le convenzioni inderogabili per qualsiasi agente AI o sviluppatore che lavora sul codebase **KuroTV**.

---

## 🎯 1. Filosofia di Progetto: TV-First & Leanback

KuroTV è un'applicazione concepita **esclusivamente per Android TV e schermi da salotto**. Non è un'app mobile adattata.

### Regole Tassative di UX TV
1. **Nessun Touch o Cursore**:
   - L'interfaccia risponde **solo** agli eventi del telecomando TV (Frecce Direzionali D-Pad, OK/Select, Back, Play/Pause).
   - Non introdurre gesti touch, swipe o assunzioni su puntatori mouse.
2. **Navigazione Spaziale Bidimensionale**:
   - Ogni componente interattivo deve essere incapsulato in `<TVFocusable>` o registrato con `react-tv-space-navigation`.
   - Raggruppare gli elementi in righe (`SpatialNavigationView direction="horizontal"`) o colonne (`direction="vertical"`).
   - Ogni schermata deve essere racchiusa nel wrapper radice `<TVScreen>` per gestire l'attivazione automatica del focus root.
3. **Focus Feedback Evidente**:
   - Lo stato `:focused` deve essere chiaramente distinguibile a 3 metri di distanza dallo schermo:
     - Scala aumentata (es. `scale: 1.05` con Reanimated spring).
     - Bordo focus ring ad alto contrasto (`theme.colors.focusRing`).
     - Elevazione/ombra e background differenziato (`theme.colors.focusCard`).
4. **Auto-Hide & OSD TV**:
   - I controlli a schermo (OSD nel video player) devono nascondersi automaticamente dopo un breve timeout di inattività (es. 4 secondi) e riapparire alla prima interazione D-Pad.

---

## 🎨 2. Design System con Unistyles

Il progetto utilizza **esclusivamente** `react-native-unistyles` per la gestione di stili e temi.

### Regole per lo Styling
1. **Nessun Colore Hardcoded**:
   - È vietato l'uso di codici esadecimali diretti nei componenti (`#000`, `#FFF`, `#3B82F6`). Utilizzare sempre i token:
     ```ts
     const styles = StyleSheet.create((theme) => ({
       container: {
         backgroundColor: theme.colors.background,
         padding: theme.spacing.lg,
         borderRadius: theme.radius.md,
       },
     }));
     ```
2. **Purezza del Tema OLED**:
   - Il tema `oled` deve rimanere **Nero Puro (#000000)** per garantire spegnimento dei pixel, zero backlight bleed e contrasto infinito su display TV OLED.
   - Il tema `light` adotta **Pure White (#FFFFFF)** per l'uso in ambienti fortemente illuminati.
3. **Tipografia TV**:
   - Usare i token `theme.typography` (`hero`, `title`, `subtitle`, `body`, `caption`) dimensionati per la visione da divano (1080p/4K TV scale).

---

## 💾 3. Gestione Dati, Cache & Servizi

1. **Storage Nativo MMKV (`AppStorage`)**:
   - Utilizzare `src/services/storage/index.ts` per tutte le operazioni di persistenza locale (impostazioni utente, preferiti, cronologia e progressi video).
   - Non istanziare AsyncStorage o storages lenti. MMKV garantisce letture/scritture sincrone in C++ a zero latenza.
2. **Data Fetching con React Query**:
   - Tutte le chiamate di rete asincrone (catalogo AnimeWorld, dettaglio, video streaming) passano per `@tanstack/react-query`.
   - Configurare `staleTime` elevati (minimo 5 minuti) per prevenire ricaricamenti continui durante la navigazione D-Pad.
   - Sfruttare le funzioni di prefetching (`prefetchAnimeDetail`, `prefetchEpisodeVideo`) al focus degli elementi.
3. **Resilienza dello Scraper**:
   - Gestire sempre graceful degradation, fallback sui mirror TLD (`.so`, `.ac`, `.li`) e sanitizzazione robusta dell'HTML tramite Cheerio.

---

## 🚀 4. OTA In-App Updater & Cloudflare R2

1. **Architettura Updater**:
   - Servizio centralizzato in `src/services/updater/`.
   - Manifest `UpdateManifest` con `version`, `versionCode`, `apkUrl`, `releaseNotes`, `sha256`, `mandatory`, `publishedAt`.
   - Precedenza URL manifest:
     1. Personalizzato in `AppStorage` (`settings.updateManifestUrl`).
     2. Variabile d'ambiente `EXPO_PUBLIC_UPDATE_MANIFEST_URL`.
     3. Fallback predefinito `https://r2.kurotv.app/manifest.json`.
2. **Installazione Nativa Android Leanback**:
   - Download in cache tramite `expo-file-system/legacy`.
   - Invocazione dell'intent nativo Android:
     - Action: `android.intent.action.VIEW`
     - Type: `application/vnd.android.package-archive`
     - Flags: `FLAG_ACTIVITY_NEW_TASK` (0x10000000) e `FLAG_GRANT_READ_URI_PERMISSION` (0x00000001).
3. **Regola di Storage R2 (Semplicità & Zero Spreco)**:
   - Su Cloudflare R2 viene mantenuta **sempre e solo l'ultima build** (`latest.apk` e `manifest.json`).
   - Gli upload dello script di release sovrascrivono sempre questi file per azzerare i costi di archiviazione R2.

---

## 🧪 5. Testing & Linee Guida per il Test Runner

1. **Node.js Native Test Runner**:
   - I test unitari risiedono in `tests/*.test.ts` e vengono eseguiti con:
     ```bash
     npm test
     ```
   - L'ambiente sfrutta `scripts/register-loader.mjs` e `scripts/test-loader.mjs`.
2. **Mocks per Moduli Nativi**:
   - I moduli nativi Expo / React Native (`react-native-mmkv`, `expo-constants`, `expo-file-system`, `expo-intent-launcher`, `react-native`) sono mockati in `scripts/mocks/*.mjs`.
   - Quando si introduce una nuova dipendenza nativa utilizzata dai servizi core, aggiungere il mock corrispondente in `scripts/mocks/` e registrarlo nel loader.
3. **Nessuna Riduzione della Qualità dei Test**:
   - Non modificare, saltare (`skip`) o indebolire i test esistenti per far passare modifiche imprecise.
   - Risolvere il problema alla radice garantendo che tutti i test passino al 100%.

---

## 📋 6. Pipeline di Verifica Pre-Conclusione

Prima di considerare completata qualsiasi modifica, l'agente deve verificare che i seguenti comandi terminino con **zero errori**:

```bash
# 1. Controllo tipi TypeScript
npm run typecheck

# 2. Linter ESLint Expo
npm run lint

# 3. Test unitari
npm test
```
