# Handoff Report: R1 (Home Screen Carousels) & R5 (Native Branding)

**From**: Survey Explorer 1  
**To**: Orchestrator & Implementation Agents  
**Date**: 2026-10-23  
**Working Directory**: `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_survey_1`  
**Handoff Type**: Hard (Investigation complete, actionable findings)

---

## 1. Observation

### R1: Home Screen Horizontal Carousels & Layout
- **Observation 1.1**: In `src/screens/home/index.tsx`, lines 428–458, `CarouselRow` wraps `SpatialNavigationScrollView` with `SpatialNavigationView`:
  ```tsx
  const CarouselRow: React.FC<{ ... }> = ({ title, items, onSelect, onFocus }) => {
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
                <AnimeCard item={item} onSelect={onSelect} onFocus={onFocus} width={190} height={280} />
              </View>
            ))}
          </SpatialNavigationScrollView>
        </SpatialNavigationView>
      </View>
    );
  };
  ```
- **Observation 1.2**: In `src/screens/home/index.tsx`, lines 738–740, `styles.carouselContent` is defined as:
  ```ts
  carouselContent: {
    paddingRight: theme.spacing.screenHorizontal,
  },
  ```
  And in lines 741–744, `styles.continueStrip` is defined as:
  ```ts
  continueStrip: {
    paddingRight: theme.spacing.screenHorizontal,
    gap: theme.spacing.md,
  },
  ```
  Neither style contains `flexDirection: 'row'`. In contrast, `styles.sliderStrip` (lines 690–693) explicitly defines:
  ```ts
  sliderStrip: {
    flexDirection: 'row',
    gap: 12,
  },
  ```
- **Observation 1.3**: In `node_modules/react-tv-space-navigation/src/spatial-navigation/components/ScrollView/CustomScrollView/CustomScrollView.tsx`, lines 76–94:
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
  `Animated.View` wraps `{children}`. In React Native, the default `flexDirection` for any `View` or `Animated.View` is `'column'`.
- **Observation 1.4**: In `node_modules/react-tv-space-navigation/README.md`, lines 55–64:
  ```tsx
  const RabbitRow = () => (
    <SpatialNavigationScrollView horizontal>
      <SpatialNavigationView direction="horizontal">
        {rabbits.map((_, index) => (
          <Rabbit onSelect={() => console.log('selected rabbit ', index)} />
        ))}
      </SpatialNavigationView>
    </SpatialNavigationScrollView>
  );
  ```
  The canonical nesting structure places `<SpatialNavigationScrollView horizontal>` *outside* and `<SpatialNavigationView direction="horizontal">` *inside*.
- **Observation 1.5**: In `src/screens/home/index.tsx`, line 734:
  ```ts
  carouselTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: theme.spacing.md,
    letterSpacing: 0.5,
  },
  ```
  The color is hardcoded to `#FFFFFF`, violating `AGENTS.md` (which mandates `theme.colors.text` so that light theme is supported).

### R5: Native Branding & Visual Identity
- **Observation 5.1**: Inspection of `android/app/src/main/res/drawable-*/splashscreen_logo.png` via `file` command:
  - `drawable-mdpi/splashscreen_logo.png`: 288 x 288 PNG (3,241 bytes)
  - `drawable-hdpi/splashscreen_logo.png`: 432 x 432 PNG (5,777 bytes)
  - `drawable-xhdpi/splashscreen_logo.png`: 576 x 576 PNG (12,406 bytes)
  - `drawable-xxhdpi/splashscreen_logo.png`: 864 x 864 PNG (24,591 bytes)
  - `drawable-xxxhdpi/splashscreen_logo.png`: 1152 x 1152 PNG (38,232 bytes)
  Direct visual viewing with `view_file` confirmed that all 5 files contain the default Expo placeholder hollow white chevron icon (`^`).
- **Observation 5.2**: In `android/app/src/main/res/values/styles.xml`, line 10:
  ```xml
  <item name="windowSplashScreenAnimatedIcon">@drawable/splashscreen_logo</item>
  ```
  Cold boot Android 12+ splash screens use `@drawable/splashscreen_logo` directly.
- **Observation 5.3**: In `assets/images/icon.png`:
  - 1080 x 1080 PNG (94,160 bytes), SHA256 `3500854a93698dc05bf103a7b38f2f2d410978dd49ab0458a66e4cebbce96ec5`.
  - Visual inspection confirms it contains the official KuroTV brand logo ("Kuro" with curved horizon arc and "TV" badge on black background).
- **Observation 5.4**: In `src/components/tv-sidebar.tsx`, lines 112–119 and 213–230:
  ```tsx
  <View style={styles.brandRow}>
    <View style={styles.brandDot} />
    <Animated.View style={[styles.brandTextContainer, labelAnimatedStyle]}>
      <Text numberOfLines={1} style={styles.brandTitle}>
        KURO<Text style={styles.brandAccent}>TV</Text>
      </Text>
    </Animated.View>
  </View>
  ```
  `brandDot` is styled as:
  ```ts
  brandDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: theme.colors.primary,
  }
  ```
  `brandRow` has `paddingLeft: 26`. Navigation items have `paddingLeft: 22` and `iconContainer: { width: 32 }` (center at 38px). The 14px dot with 26px padding is centered at 33px (5px off-axis).

---

## 2. Logic Chain

1. **R1 Layout Collapse**:
   - `SpatialNavigationScrollView` uses `CustomScrollView` (Observation 1.3).
   - In `CustomScrollView`, the items are children of `<Animated.View style={[contentContainerStyle, animationStyle]}>`.
   - In React Native flexbox, `Animated.View` has a default `flexDirection` of `'column'`.
   - Neither `styles.carouselContent` nor `styles.continueStrip` specifies `flexDirection: 'row'` (Observation 1.2).
   - Therefore, the children of `Animated.View` are stacked along the vertical axis, collapsing the carousel into a single vertical column.
   - Additionally, `SpatialNavigationView direction="horizontal"` was inverted to be *outside* `SpatialNavigationScrollView` rather than *inside* (Observation 1.1 vs Observation 1.4). Consequently, `SpatialNavigationView`'s built-in `styles.viewHorizontal` (`display: 'flex', flexDirection: 'row'`) was applied to the scrollview wrapper rather than to the cards, and the LRUD spatial tree failed to register the row container directly around the cards.
   - When items stack vertically, `layout.width` of `Animated.View` is only 190px (one card width). Since 190px is less than the screen parent width (1920px), `CustomScrollView`'s check `parentSize.current < contentSize.current` evaluates to false, completely preventing horizontal scrolling.

2. **R1 Focus Ring & Theming**:
   - `AnimeCard` applies an internal focus border that duplicates `TVFocusable`'s outer border.
   - `carouselTitle` hardcodes `#FFFFFF` (Observation 1.5). On `lightTheme` (where background is `#FFFFFF`), the carousel titles become invisible, violating `AGENTS.md`.

3. **R5 Splash Screen**:
   - Android TV cold boot uses `@drawable/splashscreen_logo` declared in `styles.xml` (Observation 5.2).
   - All five `drawable-*/splashscreen_logo.png` files currently contain the placeholder Expo chevron (Observation 5.1).
   - Generating density-sized PNGs (288x288, 432x432, 576x576, 864x864, 1152x1152) from the official `assets/images/icon.png` (Observation 5.3) and placing them into the respective drawable folders replaces the placeholder with the official KuroTV branding.

4. **R5 Sidebar Branding**:
   - `tv-sidebar.tsx` renders a 14px red dot (`brandDot`) at 26px left padding (Observation 5.4).
   - In both collapsed (76px) and expanded (260px) states, this renders a generic red circle rather than KuroTV branding.
   - Replacing `brandDot` with a 28x28 `Image` (sourcing `assets/images/icon.png`) in a 32px container with `paddingLeft: 22` aligns the official brand logo on the exact vertical axis (38px center) of all navigation icons below it.

---

## 3. Caveats

- **No Caveats on Root Causes**: The causes for both R1 and R5 were verified with direct file inspection, layout math, and library source code review.
- **Image Resizing Tooling**: The host environment has ImageMagick (`/usr/bin/convert`, `/usr/bin/magick`), `ffmpeg`, and Python 3 Pillow (`PIL`). The implementer can use any of these to generate the five splash drawables without external network calls.
- **Non-Home Screens**: Screens like `Favorites` already use row-chunking with `flexDirection: 'row'`. The vertical collapse was localized specifically to `src/screens/home/index.tsx` due to `carouselContent` missing `flexDirection: 'row'` and the inverted `SpatialNavigationView` nesting.

---

## 4. Conclusion & Actionable Fix Strategy

### For R1 (Home Screen Carousels):
1. In `src/screens/home/index.tsx`, restructure `CarouselRow`:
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
         <SpatialNavigationScrollView
           horizontal
           offsetFromStart={20}
           contentContainerStyle={styles.carouselContent}
         >
           <SpatialNavigationView direction="horizontal">
             {items.slice(0, 25).map((item) => (
               <View key={item.id} style={styles.cardWrapper}>
                 <AnimeCard
                   item={item}
                   onSelect={onSelect}
                   onFocus={onFocus}
                   width={190}
                   height={280}
                 />
               </View>
             ))}
           </SpatialNavigationView>
         </SpatialNavigationScrollView>
       </View>
     );
   };
   ```
2. Apply the identical nesting correction to `ContinueWatchingRow` in `src/screens/home/index.tsx`.
3. In `styles` of `src/screens/home/index.tsx`:
   - Update `carouselContent`:
     ```ts
     carouselContent: {
       flexDirection: 'row',
       alignItems: 'center',
       paddingRight: theme.spacing.screenHorizontal,
     },
     ```
   - Update `continueStrip`:
     ```ts
     continueStrip: {
       flexDirection: 'row',
       alignItems: 'center',
       paddingRight: theme.spacing.screenHorizontal,
       gap: theme.spacing.md,
     },
     ```
   - Add `cardWrapper`:
     ```ts
     cardWrapper: {
       marginRight: 16,
     },
     ```
   - Update `carouselTitle`:
     ```ts
     carouselTitle: {
       fontSize: 22,
       fontWeight: 'bold',
       color: theme.colors.text,
       marginBottom: theme.spacing.md,
       letterSpacing: 0.5,
     },
     ```
4. In `src/components/anime-card.tsx`, remove the duplicate `borderColor: theme.colors.focusRing` on `innerContainerFocused` to let `TVFocusable` cleanly present the high-contrast focus ring without clipping or border doubling.

### For R5 (Native Branding):
1. Generate the 5 splash drawables from `assets/images/icon.png`:
   - `android/app/src/main/res/drawable-mdpi/splashscreen_logo.png` (288x288)
   - `android/app/src/main/res/drawable-hdpi/splashscreen_logo.png` (432x432)
   - `android/app/src/main/res/drawable-xhdpi/splashscreen_logo.png` (576x576)
   - `android/app/src/main/res/drawable-xxhdpi/splashscreen_logo.png` (864x864)
   - `android/app/src/main/res/drawable-xxxhdpi/splashscreen_logo.png` (1152x1152)
   Example command:
   ```bash
   convert assets/images/icon.png -resize 288x288 android/app/src/main/res/drawable-mdpi/splashscreen_logo.png
   convert assets/images/icon.png -resize 432x432 android/app/src/main/res/drawable-hdpi/splashscreen_logo.png
   convert assets/images/icon.png -resize 576x576 android/app/src/main/res/drawable-xhdpi/splashscreen_logo.png
   convert assets/images/icon.png -resize 864x864 android/app/src/main/res/drawable-xxhdpi/splashscreen_logo.png
   convert assets/images/icon.png -resize 1152x1152 android/app/src/main/res/drawable-xxxhdpi/splashscreen_logo.png
   ```
2. In `src/components/tv-sidebar.tsx`:
   - Replace `<View style={styles.brandDot} />` with:
     ```tsx
     <View style={styles.brandIconContainer}>
       <Image
         source={require('../../assets/images/icon.png')}
         style={styles.brandIcon}
         contentFit="contain"
       />
     </View>
     ```
   - In styles:
     ```ts
     brandRow: {
       height: 48,
       flexDirection: 'row',
       alignItems: 'center',
       paddingLeft: 22,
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
3. Update `src/components/header.tsx` with the same `brandIcon` component in place of `brandDot`.

---

## 5. Verification Method

To independently verify the findings and the subsequent implementation:

1. **Static Analysis & Build Verification**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   ```
   All 133 existing unit tests must pass with 0 errors and 0 lint warnings.

2. **File Asset Inspection**:
   ```bash
   file android/app/src/main/res/drawable-*/splashscreen_logo.png
   ```
   Verify all 5 files match the expected resolutions (288, 432, 576, 864, 1152).
   Verify visually via `view_file` that the Expo chevron is gone and replaced by the KuroTV logo.

3. **Source Code Verification**:
   - Inspect `src/screens/home/index.tsx`: Verify `SpatialNavigationScrollView` contains `SpatialNavigationView direction="horizontal"`, `carouselContent` contains `flexDirection: 'row'`, and `carouselTitle` uses `theme.colors.text`.
   - Inspect `src/components/tv-sidebar.tsx`: Verify `brandDot` is replaced with `Image` sourcing `assets/images/icon.png`.
