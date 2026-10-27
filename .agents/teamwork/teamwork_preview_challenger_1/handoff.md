# Adversarial Challenge & Verification Report (R1, R2, R5)

**Agent**: `teamwork_preview_challenger_1` (EMPIRICAL CHALLENGER — critic & specialist)  
**Date**: 2026-10-23  
**Verdict**: **REQUEST_CHANGES**

---

## 1. Observation

### 1.1 Quality Gates Baseline Run
Executed the project verification pipeline on clean working directory:
- `npm run typecheck`:
  ```
  npm notice run kurotv@1.0.4 typecheck
  npm notice run tsc --noEmit
  // Exit code 0, 0 errors
  ```
- `npm run lint`:
  ```
  npm notice run kurotv@1.0.4 lint
  npm notice run expo lint
  // Exit code 0, 0 errors, 0 warnings
  ```
- `npm test`:
  ```
  ℹ tests 208
  ℹ suites 55
  ℹ pass 208
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 10106.206505
  // Exit code 0
  ```

---

### 1.2 Remote Control Event Handling & Key Rollover Defect
In `src/app/_layout.tsx` (lines 58-82):
```typescript
if (Platform.OS !== 'web') {
  DeviceEventEmitter.addListener('onHWKeyEvent', (event: any) => {
    if (!event || !event.eventType) return;
    const action = event.eventKeyAction !== undefined ? Number(event.eventKeyAction) : undefined;
    const eventType = event.eventType;

    if (action === 0) {
      // ACTION_DOWN: immediate reaction on key press & continuous scrolling on repeat
      activeDownKeys.add(eventType);
    } else if (action === 1) {
      // ACTION_UP: release event. Deduplicate to avoid double triggering if ACTION_DOWN was already processed.
      if (activeDownKeys.has(eventType) || activeDownKeys.size > 0) {
        activeDownKeys.delete(eventType);
        activeDownKeys.clear();
        return;
      }
    }

    const dir = nativeKeyMapping[eventType];
    if (dir) {
      const activeSubscriber = subscribers[subscribers.length - 1];
      if (activeSubscriber) {
        activeSubscriber(dir);
      }
    }
  });
}
```
**Empirical Stress Test Execution**:
We tested multi-key rollover (e.g. user rapidly rolls from Right to Down during fast navigation, where `ACTION_DOWN` of Key 2 arrives before `ACTION_UP` of Key 1):
```bash
node -e "
const Directions = { UP: 'UP', DOWN: 'DOWN', LEFT: 'LEFT', RIGHT: 'RIGHT', ENTER: 'ENTER' };
const nativeKeyMapping = { right: Directions.RIGHT, down: Directions.DOWN };
const subscribers = [(dir) => emitted.push(dir)];
const emitted = [];
const activeDownKeys = new Set();

function handleEvent(event) {
  if (!event || !event.eventType) return;
  const action = event.eventKeyAction !== undefined ? Number(event.eventKeyAction) : undefined;
  const eventType = event.eventType;
  if (action === 0) {
    activeDownKeys.add(eventType);
  } else if (action === 1) {
    if (activeDownKeys.has(eventType) || activeDownKeys.size > 0) {
      activeDownKeys.delete(eventType);
      activeDownKeys.clear();
      return;
    }
  }
  const dir = nativeKeyMapping[eventType];
  if (dir && subscribers[0]) subscribers[0](dir);
}

handleEvent({ eventType: 'right', eventKeyAction: 0 }); // Press Right (down)
handleEvent({ eventType: 'down', eventKeyAction: 0 });  // Press Down (down) before Right is released
handleEvent({ eventType: 'right', eventKeyAction: 1 }); // Release Right (up)
handleEvent({ eventType: 'down', eventKeyAction: 1 });  // Release Down (up)

console.log('Emitted directions:', emitted);
"
```
**Output**:
```
Emitted directions: [ 'RIGHT', 'DOWN', 'DOWN' ]
```
**Result**: A release event for `down` triggers an unexpected phantom second `DOWN` directional step.

---

### 1.3 Spatial Navigation Tree: Search Suggestion Chips Orientation Mismatch
In `src/screens/search/index.tsx` (lines 233, 262-281):
```tsx
<SpatialNavigationView direction="vertical" style={styles.resultsColumn}>
  ...
  <View style={styles.suggestionChips}>
    {SUGGESTIONS.map((sug) => (
      <TVFocusable
        key={sug}
        onSelect={() => setQuery(sug)}
        style={styles.suggestionChip}
      >
        {({ isFocused }) => (
          <Text style={[styles.suggestionText, isFocused && styles.suggestionTextFocused]}>
            {sug}
          </Text>
        )}
      </TVFocusable>
    ))}
  </View>
```
In `styles`:
```ts
suggestionChips: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 10,
}
```
**Empirical Stress Test Execution**:
We tested spatial navigation between suggestion chips using `@bam.tech/lrud` matching the registered tree:
```bash
node -e "
const { Lrud } = require('@bam.tech/lrud');
const nav = new Lrud();
nav.registerNode('root', { orientation: 'horizontal' });
nav.registerNode('results-col', { parent: 'root', orientation: 'vertical' });
nav.registerNode('chip-0', { parent: 'results-col', isFocusable: true });
nav.registerNode('chip-1', { parent: 'results-col', isFocusable: true });

nav.assignFocus('chip-0');
console.log('Initial chip focus:', nav.getCurrentFocusNode().id);
nav.handleKeyEvent({ direction: 'right' });
console.log('After RIGHT from chip-0:', nav.getCurrentFocusNode().id);
nav.handleKeyEvent({ direction: 'down' });
console.log('After DOWN from chip-0:', nav.getCurrentFocusNode().id);
"
```
**Output**:
```
Initial chip focus: chip-0
After RIGHT from chip-0: chip-0
After DOWN from chip-0: chip-1
```
**Result**: Visually, "Frieren" is immediately to the right of "Solo Leveling", but pressing the D-Pad RIGHT arrow cannot move focus to it because the container orientation in the spatial tree is vertical. The user is trapped unless they press DOWN.

---

### 1.4 Native Splash Screen Drawables & Assets Verification
Checked all 5 density buckets and master brand icon:
- `android/app/src/main/res/drawable-mdpi/splashscreen_logo.png`: 288x288, 8-bit RGBA, 12,534 bytes, magic bytes `0x89504E470D0A1A0A`
- `android/app/src/main/res/drawable-hdpi/splashscreen_logo.png`: 432x432, 8-bit RGBA, 22,183 bytes, magic bytes `0x89504E470D0A1A0A`
- `android/app/src/main/res/drawable-xhdpi/splashscreen_logo.png`: 576x576, 8-bit RGBA, 34,317 bytes, magic bytes `0x89504E470D0A1A0A`
- `android/app/src/main/res/drawable-xxhdpi/splashscreen_logo.png`: 864x864, 8-bit RGBA, 65,638 bytes, magic bytes `0x89504E470D0A1A0A`
- `android/app/src/main/res/drawable-xxxhdpi/splashscreen_logo.png`: 1152x1152, 8-bit RGBA, 100,526 bytes, magic bytes `0x89504E470D0A1A0A`
- `assets/images/icon.png`: 1080x1080, 8-bit RGB, 94,160 bytes, magic bytes `0x89504E470D0A1A0A`
- `android/app/src/main/res/values/styles.xml` references `@drawable/splashscreen_logo` with `@color/splashscreen_background` (`#000000`).
- `src/components/tv-sidebar.tsx` lines 115-119 render `require('../../assets/images/icon.png')`.

---

## 2. Logic Chain

1. **Premise 1**: Requirement R2 mandates deterministic 2D spatial navigation and elimination of skipped buttons or erratic focus jumps on Android TV.
2. **Premise 2**: In `src/app/_layout.tsx`, line 70 unconditionally invokes `activeDownKeys.clear()` when ANY key release (`action === 1`) occurs.
3. **Inference 1**: When two directional keys are pressed in rapid succession (e.g. key rollover or diagonal D-Pad roll), Key 1 release clears the state of Key 2. When Key 2 is subsequently released, it is no longer recognized as already processed under `ACTION_DOWN`. It bypasses the return guard and executes `activeSubscriber(dir)`, resulting in an unwanted duplicate move (`[RIGHT, DOWN, DOWN]`).
4. **Premise 3**: In `src/screens/search/index.tsx`, suggestion chips are rendered using CSS flex row layout (`flexDirection: 'row', flexWrap: 'wrap'`), visually arranging chips horizontally side-by-side.
5. **Premise 4**: In the spatial navigation tree, `suggestionChips` are wrapped in a generic `<View>` directly childed to `SpatialNavigationView direction="vertical"`.
6. **Inference 2**: When a user focuses on the first suggestion chip and presses D-Pad RIGHT, LRUD rejects horizontal movement because the parent spatial node only allows vertical traversal. This violates the 10-foot TV principle that spatial navigation must match visual geometry.
7. **Premise 5**: Requirements R1 and R5 were verified through empirical inspection:
   - Carousels are strictly horizontal (`SpatialNavigationScrollView horizontal` + `carouselContent flexDirection: 'row'`).
   - Cards enforce fixed dimensions (190x280) and truncate text via `numberOfLines={2}`.
   - All 5 Android splash drawables match exact TV density pixel requirements (288, 432, 576, 864, 1152) with valid PNG byte headers and strict 1:1 aspect ratio.

---

## 3. Caveats

- **No Caveats on Findings**: Both findings (Key Rollover Duplicate and Search Suggestion Traversal) were empirically reproduced with standalone test harnesses.
- **Hardware Variation**: Some physical TV remotes send only `ACTION_DOWN` (0) with OS-managed auto-repeat; other remotes send discrete `ACTION_UP` (1). The identified bug specifically impacts environments emitting both `ACTION_DOWN` and `ACTION_UP` during rapid multi-key input.

---

## 4. Conclusion & Required Changes

**Verdict**: **REQUEST_CHANGES**

To satisfy R2 and ensure bulletproof remote navigation, the following two changes must be applied by the implementation team:

### Change 1: Fix Key Rollover in `src/app/_layout.tsx`
**File**: `src/app/_layout.tsx` (lines 66-73)  
**Problem**: `activeDownKeys.clear()` wipes all tracked keys when one key is released.  
**Fix**: Remove `activeDownKeys.clear()`. Only delete the specific released `eventType`:
```typescript
    } else if (action === 1) {
      // ACTION_UP: release event. Deduplicate to avoid double triggering if ACTION_DOWN was already processed.
      if (activeDownKeys.has(eventType)) {
        activeDownKeys.delete(eventType);
        return;
      }
    }
```

### Change 2: Wrap Search Suggestion Chips in Horizontal Spatial Container
**File**: `src/screens/search/index.tsx` (lines 262-281)  
**Problem**: Visual row of suggestion chips is inside a vertical spatial container without a horizontal sub-container.  
**Fix**: Wrap the suggestion chips in `<SpatialNavigationView direction="horizontal">`:
```tsx
<SpatialNavigationView direction="horizontal" style={styles.suggestionChips}>
  {SUGGESTIONS.map((sug) => (
    <TVFocusable
      key={sug}
      onSelect={() => setQuery(sug)}
      style={styles.suggestionChip}
    >
      {({ isFocused }) => (
        <Text
          style={[
            styles.suggestionText,
            isFocused && styles.suggestionTextFocused,
          ]}
        >
          {sug}
        </Text>
      )}
    </TVFocusable>
  ))}
</SpatialNavigationView>
```

---

## 5. Verification Method

To independently verify these findings and confirm subsequent fixes:

1. **Verify Key Rollover Bug**:
   Run:
   ```bash
   node -e "
   const Directions = { UP: 'UP', DOWN: 'DOWN', LEFT: 'LEFT', RIGHT: 'RIGHT' };
   const nativeKeyMapping = { right: Directions.RIGHT, down: Directions.DOWN };
   const subscribers = [(dir) => emitted.push(dir)];
   const emitted = [];
   const activeDownKeys = new Set();
   function handle(e) {
     if (e.eventKeyAction === 0) activeDownKeys.add(e.eventType);
     else if (e.eventKeyAction === 1 && (activeDownKeys.has(e.eventType) || activeDownKeys.size > 0)) {
       activeDownKeys.delete(e.eventType); activeDownKeys.clear(); return;
     }
     const d = nativeKeyMapping[e.eventType];
     if (d) subscribers[0](d);
   }
   handle({ eventType: 'right', eventKeyAction: 0 });
   handle({ eventType: 'down', eventKeyAction: 0 });
   handle({ eventType: 'right', eventKeyAction: 1 });
   handle({ eventType: 'down', eventKeyAction: 1 });
   console.log('Result:', emitted);
   if (emitted.length === 3) console.log('BUG PRESENT: Duplicate DOWN emitted on key release');
   "
   ```

2. **Verify Suggestion Chips Traversal**:
   Run:
   ```bash
   node -e "
   const { Lrud } = require('@bam.tech/lrud');
   const nav = new Lrud();
   nav.registerNode('root', { orientation: 'horizontal' });
   nav.registerNode('results-col', { parent: 'root', orientation: 'vertical' });
   nav.registerNode('chip-0', { parent: 'results-col', isFocusable: true });
   nav.registerNode('chip-1', { parent: 'results-col', isFocusable: true });
   nav.assignFocus('chip-0');
   nav.handleKeyEvent({ direction: 'right' });
   assert = require('assert');
   assert.strictEqual(nav.getCurrentFocusNode().id, 'chip-0', 'Trapped on chip-0 when pressing RIGHT');
   console.log('BUG PRESENT: Cannot navigate right across suggestion chips');
   "
   ```

3. **Verify Standard Quality Gates**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   ```
