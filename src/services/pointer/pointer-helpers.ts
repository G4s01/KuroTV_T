export const MOUSE_SCROLL_EVENT = 'onMouseScrollEvent';
export const MOUSE_BUTTON_EVENT = 'onMouseButtonEvent';
export const POINTER_DRAG_THRESHOLD_PX = 12;
export const MOUSE_WHEEL_STEP_PX = 110;

export interface MouseScrollEventPayload {
  vScroll?: number;
  hScroll?: number;
  shiftKey?: boolean;
  ctrlKey?: boolean;
}

export interface MouseButtonEventPayload {
  button?: 'back' | 'forward' | 'secondary' | string;
  action?: 'down' | 'up' | string;
}

export interface PointerEventLike {
  nativeEvent?: {
    button?: number;
    buttons?: number;
    pointerType?: string;
    pageX?: number;
    pageY?: number;
    locationX?: number;
    locationY?: number;
  };
  stopPropagation?: () => void;
}

export interface ScrollableContainerCandidate {
  id: string;
  horizontal: boolean;
  enabled?: boolean;
}

/**
 * Extracts the W3C pointer button index (0 = primary/left/touch, 1 = middle, 2 = secondary/right, 3 = back).
 */
export function extractPointerButton(event?: PointerEventLike | null): number {
  const btn = event?.nativeEvent?.button;
  return typeof btn === 'number' && Number.isFinite(btn) ? btn : 0;
}

export function isPrimaryMouseClick(event?: PointerEventLike | null): boolean {
  return extractPointerButton(event) === 0;
}

export function isSecondaryMouseClick(event?: PointerEventLike | null): boolean {
  return extractPointerButton(event) === 2;
}

export function isMousePointerEvent(event?: PointerEventLike | null): boolean {
  return event?.nativeEvent?.pointerType === 'mouse';
}

/**
 * Prevents accidental click activation when the pointer moved beyond the drag threshold.
 */
export function hasExceededDragThreshold(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  thresholdPx = POINTER_DRAG_THRESHOLD_PX,
): boolean {
  if (![startX, startY, endX, endY].every(Number.isFinite)) return false;
  return Math.hypot(endX - startX, endY - startY) > thresholdPx;
}

/**
 * Converts native Android MotionEvent AXIS_VSCROLL / AXIS_HSCROLL values into scroll axis + pixel delta.
 */
export function computeWheelDeltaPx(
  payload: MouseScrollEventPayload,
  stepPx = MOUSE_WHEEL_STEP_PX,
): { axis: 'vertical' | 'horizontal'; deltaPx: number } | null {
  const vScroll = Number(payload?.vScroll ?? 0);
  const hScroll = Number(payload?.hScroll ?? 0);

  if (Number.isFinite(hScroll) && hScroll !== 0 && Math.abs(hScroll) > Math.abs(vScroll)) {
    return {
      axis: 'horizontal',
      deltaPx: hScroll * stepPx,
    };
  }

  if (Number.isFinite(vScroll) && vScroll !== 0) {
    return {
      axis: payload?.shiftKey ? 'horizontal' : 'vertical',
      deltaPx: -vScroll * stepPx,
    };
  }

  return null;
}

/**
 * Picks the deepest hovered scroll container matching the desired axis.
 * When scrolling vertically over a purely horizontal region (e.g. PlayerEpisodesDrawer),
 * gracefully falls back to the deepest hovered horizontal container.
 */
export function selectTargetScrollContainer<T extends ScrollableContainerCandidate>(
  hoveredEntries: readonly T[],
  axis: 'vertical' | 'horizontal',
): T | null {
  const wantHorizontal = axis === 'horizontal';
  for (let i = hoveredEntries.length - 1; i >= 0; i -= 1) {
    const entry = hoveredEntries[i];
    if (entry.enabled !== false && entry.horizontal === wantHorizontal) {
      return entry;
    }
  }

  if (axis === 'vertical') {
    const hasAnyVertical = hoveredEntries.some((entry) => entry.enabled !== false && !entry.horizontal);
    if (!hasAnyVertical) {
      for (let i = hoveredEntries.length - 1; i >= 0; i -= 1) {
        const entry = hoveredEntries[i];
        if (entry.enabled !== false && entry.horizontal) {
          return entry;
        }
      }
    }
  }

  return null;
}

export function clampScrollTarget(target: number, maxScroll?: number | null): number {
  const safeTarget = Number.isFinite(target) ? Math.max(0, target) : 0;
  if (typeof maxScroll === 'number' && Number.isFinite(maxScroll) && maxScroll >= 0) {
    return Math.min(safeTarget, maxScroll);
  }
  return safeTarget;
}
