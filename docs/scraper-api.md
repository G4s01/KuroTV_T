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

### Dettaglio Implementativo ([src/services/scraper/http-client.ts](file:///home/g4s/VSCode/KuroTV/src/services/scraper/http-client.ts))
- Se la risposta è inferiore a 200 byte, viene eseguito il matching dell'espressione regolare:
  `document\.cookie="([^=]+)=([^;\s]+)\s*;.*?";.*?location\.href="([^"]+)";`
- Nome e valore del cookie vengono archiviati nel [src/services/scraper/cookie-jar.ts](file:///home/g4s/VSCode/KuroTV/src/services/scraper/cookie-jar.ts).
- Il reindirizzamento viene eseguito commutando automaticamente a metodo `GET` e aggiornando lo schema da `http://` a `https://`.
- **Isolamento di Dominio**: Il `CookieJar` impedisce che i cookie di bypass di AnimeWorld vengano erroneamente inoltrati a server di terze parti (come AniList GraphQL).

---

## 🎬 2. Estrazione Sezioni Home & Slider Widescreen 16:9

Il parser [src/services/scraper/parsers/home.parser.ts](file:///home/g4s/VSCode/KuroTV/src/services/scraper/parsers/home.parser.ts) estrae le seguenti sezioni:

1. **Hero Sliders 16:9**:
   - Selettore: `#swiper-container > div.items.swiper-wrapper > div.item.swiper-slide`
   - L'immagine di sfondo widescreen a 1080p viene estratta dall'attributo `style` tramite regex su `url(...)`, normalizzando gli URL protocol-relative (`//...` ➔ `https://...`).
2. **Novità e Categorie (`.hotnew > div.widget-body > div.content`)**:
   - Indice 0: Tutte le Novità (`all`)
   - Indice 1: Sub ITA (`subITA`)
   - Indice 2: Doppiati in Italiano (`dubbed`)
   - Indice 3: Trending (`trending`)
3. **In Corso & Top Ranking**:
   - `ongoing`: Estratti da `#main .owl-carousel > div.item`
   - `topAnime`: Estratti da `.ranking .content` suddivisi per classifiche.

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

### Algoritmo di Risoluzione Video ([src/services/scraper/animeworld-scraper.ts](file:///home/g4s/VSCode/KuroTV/src/services/scraper/animeworld-scraper.ts))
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

### Strategia di Lookup ([src/services/anilist/index.ts](file:///home/g4s/VSCode/KuroTV/src/services/anilist/index.ts))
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

