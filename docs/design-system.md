# 🎨 Design System & Temi Assoluti

Questo documento descrive il sistema di design di **KuroTV**, basato su `react-native-unistyles`, l'architettura dei temi a contrasto assoluto per schermi TV e le regole di feedback visivo del telecomando.

---

## 🖤 1. Filosofia dei Temi: Purezza OLED & Pure White

KuroTV non adotta tonalità grigie o slavate per lo sfondo. Il design system è calibrato specificamente per le tecnologie di visualizzazione da salotto:

### Tema `oled` (Default da Salotto)
- **Sfondo Nero Assoluto (`#000000`)**:
  - Sui pannelli **OLED / QD-OLED**, un pixel nero è un pixel spento. Ciò garantisce consumo energetico ridotto, zero backlight bleed e contrasto infinito.
- **Card e Superfici (`#0A0A0A` / `#121212`)**:
  - Leggermente distaccate dal fondo nero puro per percepire la profondità spaziale della griglia.
- **Bordi e Ring ad Alto Contrasto (`#3B82F6` / `#60A5FA`)**:
  - Focus ring luminoso che salta all'occhio immediatamente anche in una stanza completamente buia.

### Tema `light` (Ambienti Fortemente Illuminati)
- **Sfondo Bianco Assoluto (`#FFFFFF`)**:
  - Massima luminosità per salotti con luce solare diretta.
- **Superfici Card (`#F4F4F5` / `#E4E4E7`)**:
  - Contrasto chiaro con bordi netti e ombreggiature morbide.
- **Testi ad Alto Contrasto (`#000000` / `#18181B`)**.

---

## 🎭 2. Token di Tema ([src/theme/unistyles.ts](file:///home/g4s/VSCode/KuroTV/src/theme/unistyles.ts))

Tutti i componenti dell'applicazione attingono **esclusivamente** ai token tipizzati di Unistyles. È severamente vietato l'uso di codici esadecimali hardcoded nei componenti:

```typescript
export const darkTheme = {
  colors: {
    background: '#000000',      // Pure Black OLED
    surface: '#0A0A0A',
    surfaceCard: '#121212',
    surfaceSubtle: '#18181B',
    surfaceSelected: '#27272A',
    text: '#FFFFFF',
    textMuted: '#A1A1AA',
    focusRing: '#3B82F6',       // Blue Accent ad alta visibilità
    focusCard: '#1E293B',
    accent: '#3B82F6',
    error: '#EF4444',
    success: '#10B981',
    overlay: 'rgba(0, 0, 0, 0.85)',
  },
  spacing: {
    xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32,
  },
  radius: {
    xs: 4, sm: 8, md: 12, lg: 16, full: 9999,
  },
  typography: {
    hero: { fontSize: 36, lineHeight: 44, fontWeight: '700' },
    title: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
    subtitle: { fontSize: 18, lineHeight: 26, fontWeight: '600' },
    body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
    caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  },
};
```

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
        Border: 3px Solid theme.colors.focusRing
        IconWeight: Fill / Bold
        Shadow: Glow Diffuso ed Elevazione Aumentata
    }
```

### 1. Transizione Scala con Reanimated (`TVFocusable`)
Il componente [src/components/tv-focusable.tsx](file:///home/g4s/VSCode/KuroTV/src/components/tv-focusable.tsx) applica una molla elastica fluida sul thread UI:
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

