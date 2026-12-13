# 🌐 Scraper & Data Layer

Questo documento descrive il funzionamento del motore di data extraction di KuroTV, le strategie di bypass del controllo cookie, la risoluzione multi-server dei flussi video e l'integrazione con l'API GraphQL di AniList.

---

## 🍪 1. Bypass del Controllo Cookie JS (`httpClient`)

AnimeWorld implementa occasionalmente una sfida anti-bot basata su una pagina HTML minima contenente un frammento JavaScript per impostare un cookie di sessione.

```mermaid
sequenceDiagram
    autonumber
    participant App as KuroTV Client
    participant Jar as CookieJar (In-Memory)
    participant AW as AnimeWorld Server

    App->>AW: GET / (User-Agent: Firefox Desktop, followRedirects: false)
    AW-->>App: 200 OK (< 200 bytes) con snippet JS
    Note over App: Regex: document.cookie="...=..."; location.href="...";
    App->>Jar: Salva Cookie (es. SecurityCheck=valore, domain: animeworld.so)
    App->>AW: GET / (con header Cookie e HTTPS forzato)
    AW-->>App: 200 OK (HTML completo della pagina Home)
    Note over App,Jar: Tutte le richieste successive riutilizzano il cookie dal Jar
```

### Dettaglio Implementativo ([src/services/scraper/http-client.ts](../src/services/scraper/http-client.ts))
- Se la risposta è inferiore a 200 byte (payload `< 800` byte contenente `document.cookie` e `location.href`), viene eseguito il matching dell'espressione regolare:
  `document\.cookie="([^=]+)=([^;\s]+)\s*;.*?";.*?location\.href="([^"]+)";`
- Nome e valore del cookie vengono archiviati nel [src/services/scraper/cookie-jar.ts](../src/services/scraper/cookie-jar.ts).
- Il reindirizzamento viene eseguito commutando automaticamente a metodo `GET` e aggiornando lo schema da `http://` a `https://`.
- **Failover Automatico dei Mirror TLD ([src/services/scraper/config.ts](../src/services/scraper/config.ts))**: In caso di errori `502`/`503`/`504`, timeout o errori di rete su una richiesta iniziale (`redirectCount === 0`), `HttpClient` tenta automaticamente i TLD alternativi definiti in `CANDIDATE_TLDS = ['so', 'ac', 'tv']` e aggiorna `scraperConfig.setTld(altTld)` sul primo mirror raggiungibile.
- **Isolamento di Dominio**: Il `CookieJar` impedisce che i cookie di bypass di AnimeWorld vengano erroneamente inoltrati a server di terze parti (come AniList GraphQL).

---

## 🎬 2. Sezioni Home, Ricerca, Palinsesto, Prossime Uscite & Dettaglio

1. **Home Page ([src/services/scraper/parsers/home.parser.ts](../src/services/scraper/parsers/home.parser.ts))**:
   - **Hero Sliders 16:9**: Selettore `#swiper-container > div.items.swiper-wrapper > div.item.swiper-slide`; l'immagine di sfondo widescreen viene estratta dall'attributo `style` normalizzando `//...` ➔ `https://...`.
   - **Novità e Categorie (`.hotnew > div.widget-body > div.content`)**: Indice `0` Tutte le Novità (`all`), Indice `1` Sub ITA (`subITA`), Indice `2` Doppiati in Italiano (`dubbed`), Indice `3` Trending (`trending`).
   - **In Corso, Top Ranking & Prossime Uscite**: `ongoing`, `topAnime` per classifiche e carosello `upcoming` (con accesso completo alla schermata dedicata `/upcoming`).
2. **Ricerca e Prossime Uscite ([src/services/scraper/parsers/search.parser.ts](../src/services/scraper/parsers/search.parser.ts))**:
   - Supporto filtri `/filter` multi-genere (`genreMode: 'and' | 'or'`), ordinamento, tipologia, stato, stagione, anno e lingua (`audio`/`dub`), con esclusione dei widget laterali della sidebar.
   - `getUpcoming(page)` e `getUpcomingPage(page)` (`GET /upcoming[?page=N]`) riutilizzano `parseSearchPage` restituendo `items`, `currentPage` e `totalPages`.
3. **Palinsesto Settimanale ([src/services/scraper/parsers/schedule.parser.ts](../src/services/scraper/parsers/schedule.parser.ts))**:
   - `getSchedule()` (`GET /schedule`) estrae banner hero del giorno, giorni della settimana (`days` con indicatore `isToday`) e uscite non programmate (`unscheduled`), con cache offline in `AppStorage.saveScheduleData()`.
4. **Dettaglio Anime & Estrazione Trailer ([src/services/scraper/parsers/detail.parser.ts](../src/services/scraper/parsers/detail.parser.ts))**:
   - Preserva `'?'` per il numero totale di episodi nelle serie in corso (`dtElements.length === 0` gestito senza perdere metadati) ed estrae gli identificativi `#anilist-button` / `#mal-button`.
   - **`extractTrailerUrl` & `normalizeTrailerUrl`**: estrae il link trailer esterno da iframe YouTube/trailer, anchor/attributi (`href`, `data-video`, `data-trailer`, `data-youtube`, scartando `#` e `javascript:`) o fallback su Server 4 (`YouTube`), normalizzando gli embed `/embed/<ID>` in URL canonici `https://www.youtube.com/watch?v=<ID>` su `detail.trailerUrl` / `detail.trailer`.

---

## 📺 3. Risoluzione Flusso Video & Priorità Server 9

AnimeWorld organizza i video su più server di streaming, contrassegnati da `div.server[data-name]`.

| ID Server | Nome Server | Protocollo / Formato | Priorità |
|---|---|---|---|
| **9** | **AnimeWorld (Nativo)** | MP4 Diretto o HLS Master Playlist (`.m3u8`) | **1 (Assoluta)** |
| **8** | Streamtape | MP4 tramite robotlink | 2 (Fallback) |
| **2** | Doodstream | MP4 tramite token MD5 | 3 (Fallback) |
| **18** | VUP | MP4 / WebM | 4 (Fallback) |
| **25** | Streamlare | MP4 | 5 (Fallback) |

### Algoritmo di Risoluzione Video ([src/services/scraper/animeworld-scraper.ts](../src/services/scraper/animeworld-scraper.ts))
1. Invocazione dell'API interna:
   `GET /api/episode/info?id=${dataID}` con header:
   - `X-Requested-With: XMLHttpRequest`
   - `Referer: ${episode.referer}`
2. Il server restituisce un JSON `{ "grabber": "..." }`.
3. Se l'URL contiene il prefisso `link=`, questo viene rimosso ripulendo eventuali doppi slash.
4. **Protezione Firme CDN**: I token firmati contenenti `%2F` non vengono decodificati indiscriminatamente, proteggendo la validità delle firme crittografiche HMAC ed evitando risposte `403 Forbidden`.
5. **HLS Master Playlist (`.m3u8`)**: Se il grabber punta a una playlist, il parser estrae e ordina le varianti di risoluzione in ordine decrescente (1080p ➔ 720p ➔ 480p ➔ 360p), risolvendo correttamente percorsi assoluti, relativi e root-relative.
6. **Fallback Automatico**: Se il Server 9 non risponde o il file è offline, il sistema itera automaticamente sui server secondari disponibili per quell'episodio.

---

## 🌸 4. Arricchimento Metadati con AniList GraphQL

Per garantire una resa grafica mozzafiato a 1080p/4K su Android TV, KuroTV arricchisce i dati estratti dallo scraper interrogando l'API pubblica di AniList (`https://graphql.anilist.co`).

### Strategia di Lookup ([src/services/anilist/index.ts](../src/services/anilist/index.ts))
1. **Lookup Primario (ID Diretto)**:
   - Lo scraper estrae l'URL dal pulsante `#anilist-button` presente nella pagina dell'anime su AnimeWorld (es. `https://anilist.co/anime/153518/`).
   - L'ID numerico viene isolato ed utilizzato per la query diretta:
     ```graphql
     query ($id: Int) {
       Media(id: $id, type: ANIME) {
         bannerImage
         coverImage { extraLarge }
         description(asHtml: false)
         genres
         averageScore
         studios { edges { isMain node { name } } }
       }
     }
     ```
2. **Fallback Automatico per Titolo**:
   - Se `#anilist-button` non è presente o la query per ID fallisce, il titolo viene sanitizzato rimuovendo i suffissi italiani (`[SUB-ITA]`, `(Serie Doppiata)`, `(Movie)`).
   - Viene eseguita la query di ricerca `Media(search: $title, type: ANIME)`.
3. **Banner HD 16:9**: Il campo `bannerImage` ottenuto da AniList viene utilizzato come sfondo a tutto schermo per l'Hero Backdrop dinamico della Home e del Dettaglio.

---

## 🦊 5. Metadati Episodi con Kitsu Edge API ([src/services/kitsu/index.ts](../src/services/kitsu/index.ts))

Mentre AniList fornisce banner e copertine generali della serie, **Kitsu Edge API** fornisce metadati granulari per ogni singolo episodio:
1. **Risoluzione Deterministica a 3 Livelli**:
   - Mapping ID esterno da MyAnimeList (`/mappings?filter[externalSite]=myanimelist/anime`).
   - Mapping ID esterno da AniList (`/mappings?filter[externalSite]=anilist/anime`).
   - Fallback su ricerca testuale del titolo sanitizzato.
2. **Batching Uniforme a 20 Episodi**:
   - Rispetta il limite invalicabile dell'endpoint Kitsu (`page[limit]=20`), raggruppando le richieste in blocchi da 20 e allineandosi perfettamente alla paginazione della griglia episodi.
3. **Persistenza & Negative Caching in MMKV**:
   - I metadati degli episodi (miniature 16:9, titolo canonico, sinossi e data di messa in onda) vengono salvati con TTL di 7 giorni.
   - Gli episodi non trovati vengono memorizzati con negative caching (`{ episodeNumber: n }`) per scongiurare loop di chiamate di rete a vuoto.
4. **Fallback Intelligente**:
   - In caso di miniatura mancante per una specifica puntata, viene applicato il fallback automatico sul backdrop o poster dell'anime, evitando rettangoli vuoti.

---

## ⏭️ 6. Integrazione AniSkip API v2 ([src/services/aniskip/index.ts](../src/services/aniskip/index.ts))

Per offrire un'esperienza streaming premium senza interruzioni manuali o continue pressioni dei tasti di seek, KuroTV integra l'API pubblica di **AniSkip v2** (`https://api.aniskip.com/v2/skip-times/`):

1. **Risoluzione tramite MyAnimeList ID**:
   - L'identificativo numerico MAL estratto dallo scraper o dal mapping Kitsu/AniList viene inoltrato ad AniSkip insieme al numero di episodio:
     `GET /v2/skip-times/{malId}/{episodeNumber}?types=op&types=ed&types=mixed-op&types=mixed-ed&types=recap&episodeLength={duration}`
2. **Tipologie di Intervallo Riconosciute**:
   - `op`: Sigla iniziale (Opening)
   - `ed`: Sigla finale (Ending)
   - `mixed-op` / `mixed-ed`: Sigle miste con dialoghi o transizioni
   - `recap`: Riassunto puntate precedenti
3. **Sanitizzazione & Validazione Intervalli**:
   - I dati restituiti vengono validati assicurando che `startTime >= 0` e `startTime < endTime`.
   - In caso di status HTTP 404 (nessun timestamp catalogato dalla community), il servizio restituisce un array vuoto senza bloccare o ritardare la riproduzione video.
4. **Modalità Operative, Durata & Mutua Esclusione Overlay**:
   - `MANUALE` (Default): Mostra una pillola visiva 'SALTA' configurabile (`buttonDuration`: `5s`, `10s` default, `15s`, oppure `0 = Intera` per tutta la durata della sigla); la pressione di OK o Enter esegue il salto istantaneo a `endTime`.
   - `AUTOMATICO`: Esegue automaticamente il seek all'ingresso nell'intervallo con un discreto toast a schermo.
   - `DISATTIVATO`: Disabilita i controlli di salto sigle per una visione classica integrale.
   - Toggle granulari: l'utente può abilitare o disabilitare singolarmente `OPENING`, `ENDING` o `RECAP` nel pannello Impostazioni.
   - **Mutua Esclusione & Capitoli Seekbar**: `computeAniSkipOverlayState()` coordina la priorità tra `SALTA`, `PROSSIMO` (Smart Ending) e segmenti `post-credits`, mentre la seekbar del player visualizza i capitoli tipizzati (`op`, `ed`, `recap`, `post-credits`, `episode`).

