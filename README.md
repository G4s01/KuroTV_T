<div align="center">

<img src="assets/images/tv-banner.png" width="560" alt="KuroTV Banner" />

<br />

# KuroTV

**Client open-source per Android TV e Google TV per lo streaming di anime dal divano.**  
Progettato da zero per l'esperienza *10-foot UI*: nessun cursore, nessuna simulazione touch, solo telecomando e nero assoluto OLED.

<br />

[![Platform](https://img.shields.io/badge/Platform-Android%20TV%20%26%20Google%20TV-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://www.android.com/tv/)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000000?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![React Native TVOS](https://img.shields.io/badge/React%20Native%20TVOS-0.88-2563EB?style=for-the-badge&logo=react&logoColor=white)](https://github.com/react-native-tvos/react-native-tvos)
[![License MIT](https://img.shields.io/badge/License-MIT-E50914?style=for-the-badge)](LICENSE)

<br />

[Caratteristiche](#caratteristiche-principali) · [Ecosistema](#lecosistema-kuro) · [Telecomando](#comandi-del-telecomando) · [Installazione](#installazione) · [Sviluppo & Docs](#sviluppo-e-documentazione)

</div>

---

## Caratteristiche Principali

- **Interfaccia TV-First da salotto**: navigazione fluida con le sole frecce del telecomando, barra laterale compatta con accesso rapido al profilo e vetrina in evidenza nella Home con *Continua a guardare*.
- **Player immersivo con AniSkip e Live Preview**: riproduzione hardware fluida (HLS e MP4) con cambio server rapido, salto automatico o manuale di sigle, recap ed ending, scorrimento della timeline con anteprima video a schermo intero e passaggio intelligente al prossimo episodio che preserva le scene post-credits.
- **Catalogo, Palinsesto, Trailer e Ricerca Vocale**: schede dettagliate con trailer e carosello episodi completo di miniature e trame, calendario settimanale delle uscite (*Palinsesto*), sezione *In Arrivo*, ricerca con tastiera a schermo o **dettatura vocale** (IT/EN) direttamente dal tasto microfono del telecomando.
- **Temi OLED e personalizzazione**: nero assoluto **OLED** (`#000000`), **Chiaro**, **Pikachu**, **Orchid**, **Rainbow** e tema **Custom** con colori regolabili a piacere.
- **KuroSync, Profili & MyAnimeList**: collega la TV in un attimo inquadrando il QR code dallo smartphone o inserendo un PIN a 6 cifre; sincronizza progressi, preferiti e cronologia su più profili in stile Netflix e gestisci le tue liste **MyAnimeList** direttamente dal televisore.
- **Aggiornamenti In-App**: rileva automaticamente le nuove versioni e scarica il pacchetto più leggero compatibile con la tua TV.

---

## L'Ecosistema Kuro

Kuro è una suite coordinata per seguire i tuoi anime su ogni schermo, sincronizzando librerie, progressi e profili senza dipendere da servizi centralizzati di terze parti.

<p align="center">
  <img src="docs/assets/ecosystem.jpeg" width="100%" alt="Architettura dell'ecosistema KuroTV" />
</p>

| Progetto | Piattaforma | Descrizione | Repository |
| :--- | :--- | :--- | :--- |
| **KuroTV_T** | Android TV & Google TV | Client TV Leanback 100% D-Pad, OLED, AniSkip e KuroSync | [**G4s01/KuroTV**](https://github.com/G4s01/KuroTV) |
| **KuroTV_M** | Android Phone & Tablet | Client mobile touch-native con Live Scrubbing e download offline | [**G4s01/KuroTV_M**](https://github.com/G4s01/KuroTV_M) |
| **KuroTV_S** | Cloudflare Workers / Docker | Backend self-hosted per Delta Sync, profili multipli e pairing TV | [**G4s01/KuroTV_S**](https://github.com/G4s01/KuroTV_S) |
| **KuroTV_D** | Linux & Windows | Client desktop tastiera e mouse | _In programma_ |

---

## Comandi del Telecomando

| Tasto | Nell'interfaccia | Nel Player Video |
| :--- | :--- | :--- |
| **Frecce Su / Giù** | Muove il focus tra sezioni e liste | **Su**: selettore velocità (`0.75x – 2.0x`) · **Giù**: chiude velocità / apre controlli e carosello episodi |
| **Frecce Sinistra / Destra** | Scorre caroselli, schede e barra laterale | **Tocco breve**: salto rapido `±10s` · **Pressione prolungata**: scorrimento timeline con anteprima live (`±5s` per regolazione fine) |
| **OK / Centro** | Apre anime o attiva il pulsante selezionato | Play / Pausa · Salta la sigla con **SALTA** · Conferma il punto nella timeline |
| **Play / Pausa** | — | Mette in pausa o riprende la riproduzione |
| **Microfono / Ricerca** | Avvia la ricerca vocale da qualsiasi schermata | — |
| **Indietro (Back)** | Torna indietro, chiude i pannelli o apre conferma uscita dalla Home | Annulla lo scorrimento timeline · Chiude i pannelli · Esce dal player |

---

## Installazione

### Su Android TV, Google TV o Fire TV

1. Scarica l'APK più recente dalla pagina [**GitHub Releases**](https://github.com/G4s01/KuroTV/releases).
   - `arm64-v8a`: consigliato per la maggior parte delle Smart TV e TV Box recenti.
   - `armeabi-v7a`: per Fire TV Stick o dispositivi 32-bit meno recenti.
   - `x86_64`: per emulatori o dispositivi Android TV x86_64.
2. Installa l'APK tramite chiavetta USB (con un file manager TV) oppure via ADB:
   ```bash
   adb install -r kurotv-v*.apk
   ```

> [!TIP]
> Dopo la prima installazione, KuroTV ti avvisa automaticamente alla disponibilità di nuovi aggiornamenti e gestisce download e installazione direttamente dall'app.

---

## Sviluppo e Documentazione

<details>
<summary>Compilazione locale, test e pipeline di rilascio</summary>

```bash
git clone https://github.com/G4s01/KuroTV.git
cd KuroTV
npm install
cp .env.example .env.local

npm run android    # Compila e avvia su emulatore o Android TV via ADB
npm test           # Suite test unitari ed E2E
npm run typecheck  # Verifica TypeScript
npm run lint       # Controllo ESLint
```

Per compilare le release APK per architettura e pubblicare su GitHub Releases e Cloudflare R2:

```bash
./scripts/build-release.sh
```

> [!NOTE]
> `build-release.sh` allinea automaticamente versione e `versionCode` da `app.json`, esegue il prebuild Android, verifica i metadati binari dell'APK e genera il manifest OTA.

</details>

Per approfondire il funzionamento interno del progetto:

- [**Architettura di Sistema**](docs/architecture.md) — Principi TV-First, struttura dei moduli e navigazione spaziale 2D
- [**Video Player & Controlli OSD**](docs/player-and-controls.md) — ExoPlayer, timeline scrubber live, drawer episodi e AniSkip
- [**Scraper & Data Layer**](docs/scraper-api.md) — Failover TLD, parser AnimeWorld, AniList, Kitsu e palinsesto
- [**Design System & Temi**](docs/design-system.md) — Token Unistyles, palette OLED/Pikachu/Custom e componenti TV
- [**In-App OTA Updater**](docs/ota-updater-r2.md) — Cloudflare Worker `kuro-tv`, bucket R2 privato e verifica SHA-256
- [**Sviluppo & Testing**](docs/development-and-testing.md) — Test runner nativo Node.js, mock e verifiche pre-commit
- [**Regole Architetturali**](AGENTS.md) — Linee guida e standard di progetto

---

> [!CAUTION]
> **Disclaimer**: questo software è distribuito esclusivamente a scopo didattico, di ricerca e per uso personale. KuroTV non ospita, non memorizza e non distribuisce alcun file multimediale sui propri server e funge unicamente da client verso sorgenti web pubblicamente accessibili. Gli utenti sono gli unici responsabili del rispetto dei termini di servizio delle sorgenti e delle normative locali sul copyright.
