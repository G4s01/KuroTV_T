# 🎨 Design System & Temi Assoluti

Questo documento descrive il sistema di design di **KuroTV**, basato su `react-native-unistyles`, l'architettura dei temi a contrasto assoluto per schermi TV e le regole di feedback visivo del telecomando.

---

## 🖤 1. Filosofia dei Temi: Purezza OLED & Pure White

KuroTV non adotta tonalità grigie o slavate per lo sfondo. Il design system è calibrato specificamente per le tecnologie di visualizzazione da salotto:

### Tema `oled` (Default da Salotto)
- **Sfondo Nero Assoluto (`#000000`)**:
  - Sui pannelli **OLED / QD-OLED**, un pixel nero è un pixel spento. Ciò garantisce consumo energetico ridotto, zero backlight bleed e contrasto infinito.
- **Card e Superfici (`#0D0D0D` / `#171717` / `surfaceGlass`)**:
  - Leggermente distaccate dal fondo nero puro per percepire la profondità spaziale della griglia senza appesantire il viewport `960×540 dp`.
- **Bordi e Ring ad Alto Contrasto (`#FFFFFF` / `focusCard: '#1C1C1C'`)**:
  - Focus ring nitido da 2px ad alto contrasto che salta all'occhio immediatamente anche in una stanza completamente buia.

### Tema `light` (Ambienti Fortemente Illuminati)
- **Sfondo Bianco Assoluto (`#FFFFFF`)**:
  - Massima luminosità per salotti con luce solare diretta.
- **Superfici Card (`#F5F5F5` / `#EEEEEE` / `surfaceGlass`)**:
  - Contrasto chiaro con bordi sottili (`borderSubtle`) e ombreggiature morbide.
- **Testi e Focus ad Alto Contrasto (`#000000` / `focusRing: '#000000'` / `focusCard: '#E2E2E2'`)**.

### Temi Preset Tematici (`pikachu`, `orchid`, `rainbow`)
Oltre a `oled` e `light`, il design system espone 3 famiglie cromatiche complete in variante Dark OLED e Light:
- **`pikachu`** (`PIKACHU_DARK_COLORS` / `PIKACHU_LIGHT_COLORS`): calibrato sulla palette ufficiale Pokémon a 5 colori (`#FAD61D` Lemon, `#E19720` Dixie, `#F62D14` Attention Red, `#811E09` Oiled Cedar, `#000000` / `#FFFFFF`).
- **`orchid`** (`ORCHID_DARK_COLORS` / `ORCHID_LIGHT_COLORS`): accenti viola/magenta (`#E941FB` / `#9334C2`) su nero puro OLED o sfondo freddo `#E9EDF0` in Light.
- **`rainbow`** (`RAINBOW_DARK_COLORS` / `RAINBOW_LIGHT_COLORS`): accenti menta/neon (`#73FEC8` / `#FB6EFF`) su nero puro OLED o `#FAFEDD` in Light.
- Tutti i preset integrano i token semantici di vetro, scrim e capitoli coerenti con la rispettiva modalità (Dark o Light).

### Selettore Temi Quadrato 1:1 & Doppio Stato Scuro/Chiaro
- **Pulsanti Temi Quadrati 1:1**: Proporzione fissa `aspectRatio: 1`, raggruppati in contenitori conformi alla formula di headroom ($\ge \text{itemHeight} \times 1.05 + 6\text{px}$).
- **4 Temi Preset a Doppio Stato (`oled`, `pikachu`, `orchid`, `rainbow`)**: Selezionare un tema diverso lo attiva nella sua variante salvata; ri-selezionare il tema già attivo inverte la modalità `CHIARO` / `SCURO`, evidenziando il badge Sole/Luna (`themeCardModeBadge`) e il bordo `primary`.
- **Tema Custom & Chiave Inglese Uniti**: Il pulsante per attivare il tema Personalizzato è unito fisicamente in un unico elemento visivo (`customThemeCellWrapper`) al pulsante con icona a chiave inglese per aprire l'editor HEX dei 6 ruoli colore.
- **Immutabilità dei Temi Preset**: I temi di sistema (`oled`, `light`, `pikachu`, `orchid`, `rainbow`) sono rigorosamente protetti da modifiche; la personalizzazione opera esclusivamente sul profilo `custom`.
- **Icone Vettoriali SVG Native** ([src/components/theme-icons.tsx](../src/components/theme-icons.tsx)):
  - Icone native `OledIcon`, `PikachuIcon`, `OrchidIcon`, `RainbowIcon`, `CustomIcon` e `SunMoon` implementate direttamente tramite `react-native-svg` con percorsi geometrici ottimizzati e reattività immediata a `rt.themeName`, garantendo rendering perfetto e immunità da errori di packaging APK.

### Motore di Personalizzazione Dinamica a 6 Ruoli
Il sistema consente di personalizzare o sovrascrivere 6 ruoli colore specifici (`primary`, `background`, `card`, `text`, `focusRing`, `focusCard`) tramite tastiera a schermo ed editor HEX, con persistenza istantanea in MMKV e reset ai valori predefiniti immutabili. `applyThemeColors()`, `applyCustomColors()` e `resetThemeToDefaults()` mantengono sincronizzati automaticamente `primaryTint` (`hexToRgba(primary, 0.15)`) e `textOnPrimary` (`getContrastTextColor(primary)`), eseguendo aggiornamenti cromatici in-place senza distruzione di contenitori spaziali.

---

## 🎭 2. Token di Tema ([src/theme/unistyles.ts](../src/theme/unistyles.ts))

Tutti i componenti dell'applicazione attingono **esclusivamente** ai token tipizzati di Unistyles. È severamente vietato l'uso di codici esadecimali o stringhe `rgba(...)` hardcoded nei componenti e negli helper.

### Font Monospace & Scala Tipografica (`960×540 dp`, 100% CAPS LOCK)

```typescript
export const FONT_MONO = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});
```

| Variante | `fontFamily` | `fontSize` | `lineHeight` | `fontWeight` | `letterSpacing` | `textTransform` |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `hero` | `FONT_MONO` | `30` | `36` | `'bold'` | `-0.4` | `'uppercase'` |
| `title` | `FONT_MONO` | `22` | `28` | `'bold'` | `-0.2` | `'uppercase'` |
| `subtitle` | `FONT_MONO` | `16` | `22` | `'600'` | `0.2` | `'uppercase'` |
| `body` | `FONT_MONO` | `13` | `18` | `'normal'` | `0.2` | `'uppercase'` |
| `caption` | `FONT_MONO` | `11` | `15` | `'500'` | `0.4` | `'uppercase'` |

### Struttura Completa Tema `oledTheme` & Token Semantici

```typescript
export const oledTheme = {
  name: 'oled' as const,
  colors: {
    background: '#000000',      // Pure Black OLED
    card: '#0D0D0D',
    surface: '#171717',
    surfaceSubtle: '#262626',
    border: '#333333',
    borderActive: '#FFFFFF',
    text: '#FFFFFF',
    textSecondary: '#A3A3A3',
    textMuted: '#737373',
    primary: '#E50914',
    primaryHover: '#F40612',
    accent: '#E50914',
    focusGlow: 'rgba(255, 255, 255, 0.25)',
    focusRing: '#FFFFFF',       // Focus Ring ad alto contrasto
    focusCard: '#1C1C1C',
    error: '#EF4444',
    success: '#10B981',
    warning: '#F59E0B',
    overlay: 'rgba(0, 0, 0, 0.85)',
    // Token semantici vetro, scrim & capitoli (adattati su Light)
    surfaceGlass: 'rgba(255, 255, 255, 0.05)',
    surfaceGlassElevated: 'rgba(255, 255, 255, 0.09)',
    borderSubtle: 'rgba(255, 255, 255, 0.12)',
    primaryTint: 'rgba(229, 9, 20, 0.15)',       // Dinamico via hexToRgba(primary, 0.15)
    textOnPrimary: '#FFFFFF',                    // Dinamico via getContrastTextColor(primary)
    scrimStart: 'rgba(0, 0, 0, 0.45)',
    scrimMid: 'rgba(0, 0, 0, 0.78)',
    scrimEnd: 'rgba(0, 0, 0, 0.96)',
    scrimStrong: 'rgba(0, 0, 0, 0.92)',
    chapterOpening: '#FBBF24',
    chapterRecap: '#38BDF8',
    chapterEnding: '#A78BFA',
    chapterPostCredits: '#34D399',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
    screenHorizontal: 32,
    screenVertical: 24,
  },
  radius: {
    xs: 4,
    sm: 6,
    md: 10,
    lg: 14,
    xl: 20,
    full: 9999,
  },
  typography: {
    fontFamily: FONT_MONO,
    hero: { fontFamily: FONT_MONO, fontSize: 30, lineHeight: 36, fontWeight: 'bold', letterSpacing: -0.4, textTransform: 'uppercase' },
    title: { fontFamily: FONT_MONO, fontSize: 22, lineHeight: 28, fontWeight: 'bold', letterSpacing: -0.2, textTransform: 'uppercase' },
    subtitle: { fontFamily: FONT_MONO, fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: 0.2, textTransform: 'uppercase' },
    body: { fontFamily: FONT_MONO, fontSize: 13, lineHeight: 18, fontWeight: 'normal', letterSpacing: 0.2, textTransform: 'uppercase' },
    caption: { fontFamily: FONT_MONO, fontSize: 11, lineHeight: 15, fontWeight: '500', letterSpacing: 0.4, textTransform: 'uppercase' },
  },
};
```

> [!NOTE]
> Sui temi chiari (`light`, `PIKACHU_LIGHT`, `ORCHID_LIGHT`, `RAINBOW_LIGHT`): `surfaceGlass` usa `'rgba(0, 0, 0, 0.04)'`, `surfaceGlassElevated` usa `'rgba(0, 0, 0, 0.08)'`, `borderSubtle` usa `'rgba(0, 0, 0, 0.10)'`, gli `scrim*` sfumano sul bianco (`0.50` / `0.85` / `0.96` / `0.92`) e i token `chapter*` adottano tonalità scure ad alto contrasto (`#D97706`, `#0284C7`, `#7C3AED`, `#059669`).

---

## 🔲 3. Feedback di Focus a 3 Metri di Distanza

Su un'interfaccia TV a 10 piedi di distanza (circa 3 metri), l'utente deve sapere istantaneamente quale elemento possiede il focus attivo.

```mermaid
stateDiagram-v2
    [*] --> Idle: Stato a Riposo
    Idle --> Focused: D-Pad Naviga sull'Elemento
    Focused --> Idle: D-Pad Lascia l'Elemento
    
    state Idle {
        Scale: 1.00
        Border: Trasparente o Sottile
        IconWeight: Regular
        Shadow: Standard
    }
    
    state Focused {
        Scale: 1.05 (Reanimated Spring a 60fps)
        Border: 2px Solid theme.colors.focusRing
        IconWeight: Fill / Bold
        Shadow: Ombra netta #000000 ed Elevazione Aumentata
    }
```

### 1. Transizione Scala con Reanimated (`TVFocusable`)
Il componente [src/components/tv-focusable.tsx](../src/components/tv-focusable.tsx) applica una molla elastica fluida sul thread UI:
```typescript
const animatedStyle = useAnimatedStyle(() => ({
  transform: [
    {
      scale: withSpring(isFocused ? 1.05 : 1.0, {
        damping: 18,
        stiffness: 220,
        mass: 0.8,
      }),
    },
  ],
}));
```

### 2. Transizione Pesi Icone Phosphor
Tutte le icone dell'interfaccia (`phosphor-react-native`) adottano la convenzione:
```tsx
<House
  size={24}
  color={isFocused ? theme.colors.focusRing : theme.colors.textMuted}
  weight={isFocused ? 'fill' : 'regular'}
/>
```
Il passaggio da contorno (`regular`) a forma piena (`fill`) fornisce un indicatore visivo immediato della selezione.

---

## 🧱 4. Componenti UI TV Condivisi ([src/components/](../src/components/))

Per scongiurare duplicazioni e discrepanze visive o di focus tra le schermate:
1. **`<TVButton>`**: Pulsante TV interattivo con bordo 2px costante in idle, focus scaling e supporto a 4 varianti (`primary`, `secondary`, `danger`, `ghost`) e dimensioni (`sm`, `md`, `lg`, `icon`).
2. **`<TVBadge>`**: Chip per metadati, generi, stato serie e server con varianti semantiche rigorosamente legate ai token Unistyles (zero codici esadecimali o rgba hardcoded).
3. **`<TVEmptyState>`**: Layout standardizzato per liste vuote (ricerca vuota, preferiti vuoti) con icona, titolo, descrizione e pulsante CTA con autofocus D-Pad.
4. **`<ScreenHeader>`**: Intestazione uniforme con titolo, sottotitolo e scala tipografica TV.
5. **`<ExitModal>`**: Dialog modale TV di conferma uscita (`ExitModalProps`: `visible`, `onConfirm`, `onCancel`) incapsulato in `SpatialNavigationRoot`, con pulsanti orizzontali "Annulla" (autofocus secondario) ed "Esci" (primario distruttivo) per proteggere la sessione da tocchi accidentali del tasto Back sulla Home.
6. **`<TVConfirmModal>`**: Dialog modale TV generico (`TVConfirmModal`) per conferme distruttive e logout in-app (es. disconnessione KuroSync/MAL, cancellazione cronologia/ricerche, reset fabbrica), eliminando `Alert.alert`.
7. **`<DetailCoverModal>`**: Visualizzatore a schermo intero della locandina o banner in alta definizione, accessibile dalla scheda dettaglio con tasto dedicato "COPERTINA", pulsante di chiusura autofocus e dismiss istantaneo con tasto Back.
8. **Componenti Impostazioni Hub & Spoke ([src/screens/settings/components/](../src/screens/settings/components/))**: `SettingsHeader` (tasto Indietro D-Pad, titolo e sottotitolo sotto-pagina), `SettingsCategoryRow` (icona `40x40` traslucida, preview dinamica live e badge opzionale), `SettingsSubPageShell` e `MalSyncSummaryCard`.

