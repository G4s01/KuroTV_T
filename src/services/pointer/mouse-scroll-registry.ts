import { useCallback, useEffect, useId, useRef, type RefObject } from 'react';
import {
  clampScrollTarget,
  computeWheelDeltaPx,
  selectTargetScrollContainer,
  type MouseScrollEventPayload,
} from './pointer-helpers';

export interface MeasurableViewportHandle {
  measureInWindow?: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
}

export interface ScrollableNodeHandle {
  scrollTo?: (options: { x?: number; y?: number; animated?: boolean }) => void;
  getInnerViewNode?: () => any;
  measureInWindow?: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
}

interface RegisteredMouseScrollEntry {
  id: string;
  horizontal: boolean;
  enabled: boolean;
  scrollByDelta: (deltaPx: number) => void;
}

const registryMap = new Map<string, RegisteredMouseScrollEntry>();
const registeredNodes = new Map<string, ScrollableNodeHandle>();
const hoveredStack: string[] = [];

function addHovered(id: string): void {
  const idx = hoveredStack.indexOf(id);
  if (idx !== -1) {
    hoveredStack.splice(idx, 1);
  }
  hoveredStack.push(id);
}

function removeHovered(id: string): void {
  const idx = hoveredStack.indexOf(id);
  if (idx !== -1) {
    hoveredStack.splice(idx, 1);
  }
}

/**
 * Dispatches native mouse wheel deltas (`onMouseScrollEvent`) to the deepest hovered
 * SpatialNavigationScrollView matching the scroll axis.
 */
export function dispatchMouseScroll(payload: MouseScrollEventPayload): boolean {
  const computed = computeWheelDeltaPx(payload);
  if (!computed) return false;

  const activeEntries: RegisteredMouseScrollEntry[] = [];
  for (const id of hoveredStack) {
    const entry = registryMap.get(id);
    if (entry && entry.enabled) {
      activeEntries.push(entry);
    }
  }

  const target = selectTargetScrollContainer(activeEntries, computed.axis);
  if (!target) return false;
  target.scrollByDelta(computed.deltaPx);
  return true;
}

export interface UseMouseWheelScrollOptions {
  horizontal?: boolean;
  scrollViewRef?: RefObject<ScrollableNodeHandle | null>;
  viewportRef: RefObject<MeasurableViewportHandle | null>;
  enabled?: boolean;
}

export function useMouseWheelScroll({
  horizontal = false,
  scrollViewRef,
  viewportRef,
  enabled = true,
}: UseMouseWheelScrollOptions) {
  const id = useId();
  const horizontalRef = useRef(horizontal);
  const enabledRef = useRef(enabled);
  const pendingStateRef = useRef<{
    target: number;
    updatedAt: number;
    maxScroll?: number;
  }>({ target: 0, updatedAt: 0 });

  useEffect(() => {
    horizontalRef.current = horizontal;
    enabledRef.current = enabled;
    const existing = registryMap.get(id);
    if (existing) {
      existing.horizontal = horizontal;
      existing.enabled = enabled;
    }
  }, [id, horizontal, enabled]);

  const applyScrollTarget = useCallback((nextTarget: number, maxScroll?: number) => {
    const clamped = clampScrollTarget(nextTarget, maxScroll);
    pendingStateRef.current = {
      target: clamped,
      updatedAt: Date.now(),
      maxScroll,
    };
    const scrollNode = scrollViewRef?.current ?? registeredNodes.get(id) ?? null;
    if (!scrollNode?.scrollTo) return;
    if (horizontalRef.current) {
      scrollNode.scrollTo({ x: clamped, animated: true });
    } else {
      scrollNode.scrollTo({ y: clamped, animated: true });
    }
  }, [id, scrollViewRef]);

  const scrollByDelta = useCallback(
    (deltaPx: number) => {
      if (!enabledRef.current || deltaPx === 0) return;
      const now = Date.now();
      const pending = pendingStateRef.current;
      // Within active CustomScrollView animation window (~260ms), accumulate relative to pending target
      if (now - pending.updatedAt < 260) {
        applyScrollTarget(pending.target + deltaPx, pending.maxScroll);
        return;
      }

      const viewportNode = viewportRef.current as unknown as {
        measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
      } | null;
      const scrollNode = scrollViewRef?.current ?? registeredNodes.get(id) ?? null;
      const contentNode = (scrollNode?.getInnerViewNode?.() ?? scrollNode) as {
        measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
      } | null;

      if (
        typeof viewportNode?.measureInWindow === 'function' &&
        typeof contentNode?.measureInWindow === 'function'
      ) {
        try {
          viewportNode.measureInWindow((vx, vy, vw, vh) => {
            try {
              contentNode.measureInWindow?.((cx, cy, cw, ch) => {
                const isH = horizontalRef.current;
                const currentOffset = isH ? Math.max(0, vx - cx) : Math.max(0, vy - cy);
                const maxScroll = isH ? Math.max(0, cw - vw) : Math.max(0, ch - vh);
                applyScrollTarget(currentOffset + deltaPx, maxScroll);
              });
            } catch {
              applyScrollTarget(pending.target + deltaPx, pending.maxScroll);
            }
          });
          return;
        } catch {
          // Fall back to accumulated target if measureInWindow fails during unmount
        }
      }

      applyScrollTarget(pending.target + deltaPx, pending.maxScroll);
    },
    [applyScrollTarget, id, scrollViewRef, viewportRef],
  );

  useEffect(() => {
    registryMap.set(id, {
      id,
      horizontal,
      enabled,
      scrollByDelta,
    });
    return () => {
      registryMap.delete(id);
      registeredNodes.delete(id);
      removeHovered(id);
    };
  }, [id, horizontal, enabled, scrollByDelta]);

  const registerScrollNode = useCallback(
    (node: ScrollableNodeHandle | null) => {
      if (node) {
        registeredNodes.set(id, node);
      } else {
        registeredNodes.delete(id);
      }
    },
    [id],
  );

  const onPointerEnter = useCallback(() => {
    if (!enabledRef.current) return;
    addHovered(id);
  }, [id]);

  const onPointerLeave = useCallback(() => {
    removeHovered(id);
  }, [id]);

  const scrollPage = useCallback(
    (direction: -1 | 1) => {
      const viewportNode = viewportRef.current as unknown as {
        measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
      } | null;
      if (typeof viewportNode?.measureInWindow === 'function') {
        try {
          viewportNode.measureInWindow((_x, _y, vw, vh) => {
            const pageSize = horizontalRef.current ? vw : vh;
            const step = Math.max(240, Math.round((pageSize || 640) * 0.72));
            scrollByDelta(direction * step);
          });
          return;
        } catch {
          // Fall back below
        }
      }
      scrollByDelta(direction * 360);
    },
    [scrollByDelta, viewportRef],
  );

  return {
    onPointerEnter,
    onPointerLeave,
    registerScrollNode,
    scrollByDelta,
    scrollPage,
  };
}
