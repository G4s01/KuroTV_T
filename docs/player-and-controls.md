# 🎬 Video Player & Controlli OSD

Questo documento descrive il funzionamento del video player nativo di **KuroTV**, la mappatura dei tasti del telecomando, il sistema OSD (On-Screen Display), la soluzione in 4 livelli per le ending degli anime e la sincronizzazione con la cronologia locale.

---

## 🎮 1. Mappatura Tasti Telecomando D-Pad

Durante la riproduzione video a tutto schermo ([src/screens/player/index.tsx](file:///home/g4s/VSCode/KuroTV/src/screens/player/index.tsx)), il telecomando risponde ai seguenti comandi:

```
                  ┌─────────────────┐
                  │    D-PAD UP     │  ➔ Mostra Controlli Rapidi (Server, Qualità, Salta Sigla)
                  └────────┬────────┘
                           │
┌─────────────────┐        │        ┌─────────────────┐
│   D-PAD LEFT    ├────────┼────────┤   D-PAD RIGHT   │
│  Seek -10s      │        │        │  Seek +10s      │
└─────────────────┘        │        └─────────────────┘
                           │
                  ┌────────┴────────┐
                  │   D-PAD DOWN    │  ➔ Mostra Drawer Orizzontale Episodi in-player
                  └─────────────────┘

     [ CENTER / OK / SELECT ] ➔ Toggle Play / Pause istantaneo
     [ BACK / RETURN ]       ➔ Chiude drawer/modal aperti; se OSD pulito, esce dal player
```

### Time Scrubbing con Feedback in Tempo Reale
- Premendo ripetutamente **D-Pad Sinistra** o **Destra**, i secondi di seek si accumulano visivamente a schermo (`+10s`, `+20s`, `+30s`...) e la barra temporale si aggiorna istantaneamente.
- Quando l'utente smette di premere, il seek viene applicato al player ExoPlayer dopo un debounce di 350ms, evitando continui blocchi del buffer video.
- **Auto-Hide OSD**: I controlli a schermo si nascondono automaticamente dopo 4 secondi di inattività.

---

## 🎵 2. Il Dilemma dell'Ending degli Anime: La Soluzione KuroTV

Negli anime le sigle di chiusura durano canonicamente circa **85–90 secondi**, ma molti episodi contengono scene post-credits (anticipazioni o sequenze narrative). Un popup aggressivo a 30s rischia di tagliare queste scene.

KuroTV adotta un **sistema intelligente a 4 livelli**:

```mermaid
flowchart TD
    Start["Riproduzione Episodio"] --> Monitor["Monitoraggio Tempo Rimanente"]
    
    Monitor --> CheckDuration{"Durata < 5 minuti?"}
    CheckDuration -- Sì (Corto/OVA) --> Cap["Soglia = 35% Durata Totale"]
    CheckDuration -- No (Standard) --> Threshold["Soglia = Ending Impostata (es. 90s)"]
    
    Cap --> Trigger{"Tempo Rimanente <= Soglia?"}
    Threshold --> Trigger
    
    Trigger -- No --> Monitor
    Trigger -- Sì --> ShowBanner["Mostra Banner Discreto 'Smart Ending'"]
    
    ShowBanner --> UserChoice{"Scelta Utente da Telecomando"}
    UserChoice -- "Riproduci Ora" --> NextEp["Carica Episodio Successivo"]
    UserChoice -- "Rimani qui" --> Dismiss["Chiudi Banner e Guarda Post-Credits"]
    UserChoice -- Nessuna Interazione --> WaitEnd["Attendi Fine Effettiva del Video"]
    
    WaitEnd --> Countdown["Conto alla Rovescia Finale (10s)"]
    Countdown --> NextEp
```

1. **Soglia Adattiva Proporzionale**:
   - Per anime brevi o ONA di pochi minuti, la soglia viene limitata a un massimo del 35% della durata dell'episodio.
2. **Banner "Smart Ending" Non Invasivo**:
   - Negli ultimi 90 secondi compare un banner discreto in basso a destra con:
     - **"Riproduci Ora"**: passa subito all'episodio successivo.
     - **"Rimani qui"**: chiude il banner e lascia godere la scena post-credits senza ulteriori interruzioni.
3. **Pulsante OSD "Salta Sigla (+85s)"**:
   - Premendo **D-Pad Su**, è sempre accessibile il pulsante rapido per saltare 85 secondi in un colpo solo.
4. **Conto alla Rovescia Finale (10s) Solo a Fine Video**:
   - Se l'utente non tocca il telecomando, il countdown a schermo intero parte solo negli ultimi 5 secondi reali del flusso video.
5. **Configurabilità nelle Impostazioni**:
   - L'utente può scegliere tra 90s (Standard Ending), 60s, 30s, o "Solo a fine video".

---

## 💾 3. Auto-Resume e Cronologia MMKV ([src/services/storage/index.ts](file:///home/g4s/VSCode/KuroTV/src/services/storage/index.ts))

- **Auto-Resume Trasparente**:
  - Quando si apre un episodio, il player legge da MMKV l'ultimo `currentTime` salvato per quell'anime/episodio e posiziona automaticamente il video, visualizzando un toast informativo *"Ripreso da mm:ss"*.
- **Salvataggio Periodico**:
  - Ogni 5 secondi e alla chiusura dello schermo, l'avanzamento viene sincronizzato in memoria.
- **Conservazione Stato Completato**:
  - Se un episodio supera il 90% di visione, viene marcato come `isCompleted: true`. Se l'utente decide di rigiocare l'episodio dal minuto 00:00, lo stato `isCompleted` viene mantenuto in cronologia.
- **Carosello "Continua a Guardare"**:
  - Gli anime visti di recente compaiono in ordine cronologico sulla Home, con barra di progresso e ripresa con singolo clic sul D-Pad.

