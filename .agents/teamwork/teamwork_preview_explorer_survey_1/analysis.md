# Deep Architectural Analysis: R1 (Home Screen Carousels) & R5 (Native Branding)

**Date**: 2026-10-23  
**Investigator**: Survey Explorer 1  
**Project**: KuroTV Android TV  
**Scope**: Read-only codebase survey of R1 (Home Screen Horizontal Carousels & Layout) and R5 (Native Branding & Visual Identity)

---

## Executive Summary

1. **R1 (Carousels Collapsing into Vertical Columns)**:
   - Category rows (`Novità della Settimana`, `Sub ITA`, `Doppiati in Italiano`, `Anime in Corso`, `Classifica Top Anime`, and `Continua a Guardare`) in `src/screens/home/index.tsx` collapse into single vertical columns due to a combination of:
     1. **Missing `flexDirection: 'row'`** in `styles.carouselContent` and `styles.continueStrip`. Because `SpatialNavigationScrollView` delegates rendering to `CustomScrollView` (where `{children}` are placed inside an `Animated.View`), the default React Native flex direction (`'column'`) takes effect and forces all cards to stack vertically.
     2. **Inverted Hierarchy of Spatial Navigation**: `<SpatialNavigationView direction="horizontal">` was erroneously wrapped *around* `<SpatialNavigationScrollView horizontal>`, instead of *inside* it. This detaches the focusable cards from the spatial row container and prevents the built-in `styles.viewHorizontal` (`flexDirection: 'row'`) of `SpatialNavigationView` from applying to the cards.
     3. **Scroll Measurement Collapse**: Because items stack vertically, the layout measurement of `Animated.View` (`layout.width`) measures only the width of 1 single card (~190px or 250px) instead of the full row width. Since 190px < 1920px (parent size), `CustomScrollView` disables horizontal scrolling entirely.
   - **Focus Feedback & Styling Issues**: `AnimeCard` applies an internal focus border that duplicates `TVFocusable`'s outer border, and `carouselTitle` hardcodes `#FFFFFF` instead of using `theme.colors.text`, violating the Unistyles design system rules in `AGENTS.md`.

2. **R5 (Native Branding & Visual Identity)**:
   - **Android Splash Screen Drawables**: The five density folders `android/app/src/main/res/drawable-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/splashscreen_logo.png` currently contain the default placeholder Expo chevron logo (`^`). On cold boot, Android TV's `windowSplashScreenAnimatedIcon` renders this placeholder icon instead of the KuroTV brand.
   - **Official Asset Availability**: The high-resolution official logo is present at `assets/images/icon.png` (1080x1080, SHA256: `3500854a9369...`), matching `splash-icon.png` and `android-icon-foreground.png`.
   - **Sidebar Header Branding**: In `src/components/tv-sidebar.tsx`, the brand header uses an anonymous 14px red circle (`brandDot`) with an offset margin (26px) that does not align with the navigation icons (22px). It should be replaced with a 28x28 `Image` displaying `assets/images/icon.png` inside a 32px container aligned with navigation items.

---

## 1. R1: Home Screen Horizontal Carousels & Layout Analysis

### 1.1 Code Structure in `src/screens/home/index.tsx`

The Home screen renders several category rows:
- `sliders` (Hero widescreen thumbnail strip)
- `continueWatching` (via `ContinueWatchingRow`)
- `homeData.all` ("Novità della Settimana")
- `homeData.subITA` ("Sub ITA")
- `homeData.dubbed` ("Doppiati in Italiano")
- `homeData.ongoing` ("Anime in Corso")
- `topAnimeList` ("Classifica Top Anime")

#### Observation of `CarouselRow` (Lines 428–458):
```tsx
const CarouselRow: React.FC<{
  title: string;
  items: AnimeItem[];
  onSelect: (item: AnimeItem) => void;
  onFocus: (item: AnimeItem) => void;
}> = ({ title, items, onSelect, onFocus }) => {
  return (
    <View style={styles.carouselSection}>
      <Text style={styles.carouselTitle}>{title}</Text>
      <SpatialNavigationView direction="horizontal">
        <SpatialNavigationScrollView
          horizontal
          offsetFromStart={20}
          contentContainerStyle={styles.carouselContent}
        >
          {items.slice(0, 25).map((item) => (
            <View key={item.id} style={{ marginRight: 16 }}>
              <AnimeCard
                item={item}
                onSelect={onSelect}
                onFocus={onFocus}
                width={190}
                height={280}
              />
            </View>
          ))}
        </SpatialNavigationScrollView>
      </SpatialNavigationView>
    </View>
  );
};
```

#### Observation of `styles.carouselContent` (Lines 738–740):
```ts
carouselContent: {
  paddingRight: theme.spacing.screenHorizontal,
},
```

#### Observation of `ContinueWatchingRow` (Lines 461–475):
```tsx
const ContinueWatchingRow: React.FC<{
  items: ContinueWatchingItem[];
  onResume: (item: ContinueWatchingItem) => void;
}> = ({ items, onResume }) => {
  return (
    <View style={styles.carouselSection}>
      <Text style={styles.carouselTitle}>Continua a Guardare</Text>
      <SpatialNavigationView direction="horizontal">
        <SpatialNavigationScrollView
          horizontal
          offsetFromStart={20}
          contentContainerStyle={styles.continueStrip}
        >
...
```

#### Observation of `styles.continueStrip` (Lines 741–744):
```ts
continueStrip: {
  paddingRight: theme.spacing.screenHorizontal,
  gap: theme.spacing.md,
},
```

### 1.2 The Underlying Mechanism in `react-tv-space-navigation`

Let's inspect how `SpatialNavigationScrollView` renders components when `useNativeScroll` is not enabled (default behavior):
In `node_modules/react-tv-space-navigation/src/spatial-navigation/components/ScrollView/AnyScrollView.tsx`:
```tsx
export const AnyScrollView = React.forwardRef<CustomScrollViewRef, Props>(
  ({ useNativeScroll, ...props }: Props, ref) => {
    if (useNativeScroll) {
      return (
        <ScrollView
          ref={ref as React.RefObject<ScrollView>}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          scrollEnabled={false}
          scrollEventThrottle={16}
          {...props}
        />
      );
    }

    return <CustomScrollView ref={ref} {...props} />;
  },
);
```

In `node_modules/react-tv-space-navigation/src/spatial-navigation/components/ScrollView/CustomScrollView/CustomScrollView.tsx` (Lines 76–94):
```tsx
return (
  <View
    style={[
      { flex: 1, overflow: 'hidden', flexDirection: horizontal ? 'row' : 'column' },
      style,
    ]}
    onLayout={onParentLayout}
    testID={testID}
  >
    <Animated.View
      onLayout={onContentContainerLayout}
      style={[contentContainerStyle, animationStyle]}
      ref={updateRef}
      testID={testID ? `${testID}-content` : undefined}
    >
      {children}
    </Animated.View>
  </View>
);
```

### 1.3 Why the Carousel Collapses into a Vertical Column: Root Cause Breakdown

1. **`Animated.View` Default Flex Direction**:
   - In React Native, every `<View>` and `<Animated.View>` defaults to `flexDirection: 'column'` unless styled otherwise.
   - In `CustomScrollView`, the outer `<View>` has `{ flexDirection: horizontal ? 'row' : 'column' }`, but the direct parent of `{children}` is `<Animated.View style={[contentContainerStyle, animationStyle]}>`.
   - `animationStyle` only returns `{ transform: [{ translateX: animation }] }`.
   - Neither `styles.carouselContent` nor `styles.continueStrip` sets `flexDirection: 'row'`.
   - Consequently, the children of `<Animated.View>` (all 25 anime card wrappers) are laid out along the column axis: card 1 at y=0, card 2 at y=280, card 3 at y=560, stacking into a single vertical column.

2. **Inverted Hierarchy of `SpatialNavigationView` & `SpatialNavigationScrollView`**:
   - Official library documentation (`node_modules/react-tv-space-navigation/README.md`, lines 55–64) specifies:
     ```tsx
     const RabbitRow = () => (
       <SpatialNavigationScrollView horizontal>
         <SpatialNavigationView direction="horizontal">
           {rabbits.map((_, index) => (
             <Rabbit ... />
           ))}
         </SpatialNavigationView>
       </SpatialNavigationScrollView>
     );
     ```
   - In `SpatialNavigationView` (`node_modules/react-tv-space-navigation/src/spatial-navigation/components/View.tsx`):
     ```tsx
     <SpatialNavigationNode orientation={direction} alignInGrid={alignInGrid} ref={ref}>
       <View style={[style, direction === 'horizontal' ? styles.viewHorizontal : styles.viewVertical]}>
         {children}
       </View>
     </SpatialNavigationNode>
     ```
     where `styles.viewHorizontal` is `{ display: 'flex', flexDirection: 'row' }`.
   - When `SpatialNavigationView direction="horizontal"` is properly placed *inside* `SpatialNavigationScrollView`, its internal `<View>` applies `flexDirection: 'row'` directly to its children (the cards), and registers the LRUD horizontal orientation container for the row.
   - In KuroTV, because `SpatialNavigationView` was placed *outside* `SpatialNavigationScrollView`, it wrapped only the single `SpatialNavigationScrollView` container. Its `flexDirection: 'row'` was applied to the outer wrapper rather than the cards, leaving the cards exposed to `Animated.View`'s default `column` layout.

3. **Horizontal Scroll Measurement Failure**:
   - `CustomScrollView.tsx` calculates scroll limits with:
     ```tsx
     const onContentContainerLayout = useCallback(
       (event: LayoutChangeEvent) => {
         contentSize.current = event.nativeEvent.layout[horizontal ? 'width' : 'height'];
       },
       [horizontal],
     );
     ```
     and checks:
     ```tsx
     if (parentSize.current < contentSize.current) {
       // scroll allowed
     }
     ```
   - Because the cards stack vertically, `layout.width` of `Animated.View` is only 190px (the width of 1 card).
   - Because 190px < 1920px (screen width), `contentSize.current < parentSize.current`.
   - Therefore, `scrollTo` ignores horizontal scroll requests, locking the collapsed column in place.

### 1.4 TV Focus Feedback & Unistyles Compliance

#### Focus Feedback on `AnimeCard` (`src/components/anime-card.tsx`):
- `TVFocusable` in `src/components/tv-focusable.tsx` applies:
  - Spring scale: `scale: withSpring(isFocused ? 1.05 : 1, { damping: 14, stiffness: 160, mass: 0.8 })`
  - Focus ring & elevation:
    ```ts
    focused: {
      borderColor: theme.colors.focusRing,
      backgroundColor: theme.colors.focusCard,
      shadowColor: theme.colors.focusRing,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 10,
      elevation: 8,
    }
    ```
- However, inside `src/components/anime-card.tsx`:
  - `innerContainer` defines `borderWidth: 2, borderColor: 'transparent'`.
  - `innerContainerFocused` defines `borderColor: theme.colors.focusRing`.
  - Since `TVFocusable` already renders an outer container with `borderWidth: 2, borderColor: theme.colors.focusRing`, this creates a nested double border. The inner container border should be removed or made transparent when `TVFocusable` handles the ring, or `TVFocusable` can delegate the visual border to the card inner container.

#### Unistyles Token Violations:
- In `src/screens/home/index.tsx`:
  - Line 734: `carouselTitle` uses `color: '#FFFFFF'`. In light mode (`lightTheme`), the background is `#FFFFFF`, causing the carousel titles to become invisible. It must be updated to `color: theme.colors.text`.
  - Line 552: `retryText: { color: '#FFFFFF' }` (acceptable if button background is `theme.colors.primary`).
  - Line 707: `sliderMiniInner: { backgroundColor: '#111111' }` should use `theme.colors.card`.

---

## 2. R5: Native Branding & Visual Identity Analysis

### 2.1 Android Native Splash Screen Drawables

#### Current State:
In `android/app/src/main/res/`:
- `drawable-mdpi/splashscreen_logo.png`: 288x288, 3,241 bytes
- `drawable-hdpi/splashscreen_logo.png`: 432x432, 5,777 bytes
- `drawable-xhdpi/splashscreen_logo.png`: 576x576, 12,406 bytes
- `drawable-xxhdpi/splashscreen_logo.png`: 864x864, 24,591 bytes
- `drawable-xxxhdpi/splashscreen_logo.png`: 1152x1152, 38,232 bytes

#### Direct Inspection Finding:
Using `view_file` on `android/app/src/main/res/drawable-xhdpi/splashscreen_logo.png` confirmed that the image is a generic hollow Expo chevron (`^`).
Android TV cold boot styling in `android/app/src/main/res/values/styles.xml` declares:
```xml
<item name="windowSplashScreenBackground">@color/splashscreen_background</item>
<item name="windowSplashScreenAnimatedIcon">@drawable/splashscreen_logo</item>
```
and `android/app/src/main/res/drawable/ic_launcher_background.xml` declares:
```xml
<bitmap android:gravity="center" android:src="@drawable/splashscreen_logo"/>
```
Because `@drawable/splashscreen_logo` contains the Expo chevron, Android TV OS displays the placeholder chevron during cold boot before the JS bundle loads.

#### Official KuroTV Brand Asset:
- `assets/images/icon.png`: 1080x1080 PNG, 94,160 bytes.
- Direct image viewing confirmed this is the official KuroTV brand logo ("Kuro" with the curved horizon arc and "TV" badge on black background).
- The same byte-identical asset is present at `assets/images/splash-icon.png` and `assets/images/android-icon-foreground.png`.
- Because the splash background in `android/app/src/main/res/values/colors.xml` is `#000000` (`splashscreen_background`), the black background of `icon.png` seamlessly matches the window background on OLED TVs.

### 2.2 Sidebar Header Branding (`brandDot` Replacement)

#### Current State in `src/components/tv-sidebar.tsx`:
Lines 111–119:
```tsx
{/* Brand Header */}
<View style={styles.brandRow}>
  <View style={styles.brandDot} />
  <Animated.View style={[styles.brandTextContainer, labelAnimatedStyle]}>
    <Text numberOfLines={1} style={styles.brandTitle}>
      KURO<Text style={styles.brandAccent}>TV</Text>
    </Text>
  </Animated.View>
</View>
```

Lines 213–230:
```ts
brandRow: {
  height: 48,
  flexDirection: 'row',
  alignItems: 'center',
  paddingLeft: 26,
  marginBottom: theme.spacing.xxl,
},
brandDot: {
  width: 14,
  height: 14,
  borderRadius: 7,
  backgroundColor: theme.colors.primary,
  shadowColor: theme.colors.primary,
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.8,
  shadowRadius: 8,
  elevation: 6,
},
```

#### Alignment & Visual Issues:
1. `brandDot` is a generic 14px red circle. It lacks app identity.
2. The navigation items below it have:
   - `paddingLeft: 22`
   - `iconContainer: { width: 32 }`
   - Therefore, the center of the navigation icons is at `22 + 16 = 38px` from the left edge.
3. `brandRow` has `paddingLeft: 26` and `brandDot` has `width: 14` (center at `26 + 7 = 33px`).
   The dot is visually misaligned (shifted 5px to the left) relative to the icons below it.
4. When the sidebar is collapsed (`COLLAPSED_WIDTH = 76`), only the red dot is visible.

#### Proposed Solution:
Replace `brandDot` with an image container matching the navigation icon geometry:
```tsx
<View style={styles.brandIconContainer}>
  <Image
    source={require('../../assets/images/icon.png')}
    style={styles.brandIcon}
    contentFit="contain"
  />
</View>
```
With styles:
```ts
brandRow: {
  height: 48,
  flexDirection: 'row',
  alignItems: 'center',
  paddingLeft: 22, // aligned with navItem paddingLeft
  marginBottom: theme.spacing.xxl,
},
brandIconContainer: {
  width: 32,
  height: 32,
  alignItems: 'center',
  justifyContent: 'center',
},
brandIcon: {
  width: 28,
  height: 28,
  borderRadius: 6,
},
```
This ensures:
- KuroTV official logo is prominently displayed in both collapsed (rail) and expanded (drawer) states.
- The logo is centered at 38px, on the exact vertical axis of all navigation icons.
- When expanding, the animated text `KUROTV` reveals smoothly next to the logo.
- The same replacement should be applied to `src/components/header.tsx` for complete project consistency.

---

## 3. Summary of Files and Recommended Changes for Implementer

| File | Target Lines | Purpose of Change |
|---|---|---|
| `src/screens/home/index.tsx` | 428–458 (`CarouselRow`) | Move `<SpatialNavigationView direction="horizontal">` inside `<SpatialNavigationScrollView horizontal>`. Add `cardWrapper` styling. |
| `src/screens/home/index.tsx` | 461–480 (`ContinueWatchingRow`) | Move `<SpatialNavigationView direction="horizontal">` inside `<SpatialNavigationScrollView horizontal>`. Add `continueCardWrapper` styling. |
| `src/screens/home/index.tsx` | 738–744 (`carouselContent`, `continueStrip`) | Add `flexDirection: 'row'`, `alignItems: 'center'`, `gap: 16`. |
| `src/screens/home/index.tsx` | 734 (`carouselTitle`) | Replace hardcoded `#FFFFFF` with `theme.colors.text`. |
| `src/components/anime-card.tsx` | 51, 124–129 | Harmonize focus border with `TVFocusable` to prevent double border artifact. |
| `src/components/tv-sidebar.tsx` | 112–119, 213–230 | Replace `brandDot` with `brandIconContainer` + `Image` (`assets/images/icon.png`), align `paddingLeft: 22`. |
| `src/components/header.tsx` | 28–33, 113–120 | Replace `brandDot` with KuroTV brand `Image` for visual consistency. |
| `android/app/src/main/res/drawable-*/splashscreen_logo.png` | Binary PNGs | Replace placeholder Expo chevrons with density-resized versions of `assets/images/icon.png`. |
