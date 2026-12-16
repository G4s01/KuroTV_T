import { TextInput } from 'react-native';

export const HARDWARE_KEYBOARD_EVENT = 'onHardwareKeyboardEvent';

export interface HardwareKeyboardEventPayload {
  keyCode?: number;
  eventKeyAction?: number;
  key?: string;
  char?: string | null;
  code?: string;
  isRepeat?: boolean;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  isEditingText?: boolean;
}

export interface ResolvedKeyboardTypingAction {
  action: 'backspace' | 'space' | 'char';
  char?: string;
}

export type GlobalKeyboardNavDirection = 'left' | 'right' | 'up' | 'down' | 'enter';

/**
 * Normalizes a keyboard payload's key identifier for shortcut matching.
 */
export function normalizeHardwareKeyName(payload: HardwareKeyboardEventPayload): string {
  const raw = typeof payload.key === 'string' && payload.key.length > 0
    ? payload.key
    : typeof payload.char === 'string'
      ? payload.char
      : '';
  return raw.length === 1 ? raw.toLowerCase() : raw;
}

/**
 * Resolves backspace, space, or printable Unicode input from a hardware keyboard payload.
 * Blocks Ctrl/Meta shortcuts while allowing AltGr symbols when Android provides a valid `char`.
 */
export function resolveHardwareKeyboardTyping(
  payload: HardwareKeyboardEventPayload,
): ResolvedKeyboardTypingAction | null {
  if (payload.ctrlKey || payload.metaKey) {
    return null;
  }

  const key = payload.key ?? '';
  if (key === 'Backspace' || key === 'Delete') {
    return { action: 'backspace' };
  }

  if (key === ' ' || payload.code === 'Space' || payload.char === ' ') {
    return { action: 'space' };
  }

  if (payload.altKey && !payload.char) {
    return null;
  }

  const printable = typeof payload.char === 'string' && payload.char.length > 0
    ? payload.char
    : typeof payload.key === 'string' && payload.key.length === 1 && !payload.altKey
      ? payload.key
      : null;

  if (printable && printable !== ' ') {
    return { action: 'char', char: printable };
  }

  return null;
}

/**
 * Resolves global spatial-navigation or activation directions from non-D-Pad hardware keys.
 */
export function resolveGlobalKeyboardDirection(
  payload: HardwareKeyboardEventPayload,
  cleanPath: string,
): GlobalKeyboardNavDirection | null {
  if (payload.eventKeyAction !== 0) return null;
  if (payload.ctrlKey || payload.altKey || payload.metaKey) return null;

  const isPlayerRoute = cleanPath === '/player' || cleanPath.startsWith('/player/');
  const isSearchRoute = cleanPath === '/search' || cleanPath.startsWith('/search/');
  const key = payload.key ?? '';

  if (key === 'Tab') {
    if (payload.isRepeat || isPlayerRoute) return null;
    return payload.shiftKey ? 'left' : 'right';
  }
  if (key === 'PageUp') {
    return isPlayerRoute ? null : 'up';
  }
  if (key === 'PageDown') {
    return isPlayerRoute ? null : 'down';
  }
  if (key === ' ' || payload.code === 'Space') {
    if (payload.isRepeat || isPlayerRoute || isSearchRoute) return null;
    return 'enter';
  }

  return null;
}

/**
 * Detects Ctrl+F / Ctrl+K shortcut to jump directly to Search outside Player.
 */
export function isGlobalSearchShortcut(
  payload: HardwareKeyboardEventPayload,
  cleanPath: string,
): boolean {
  if (payload.eventKeyAction !== 0 || payload.isRepeat) return false;
  if (!payload.ctrlKey || payload.altKey || payload.metaKey) return false;

  const isPlayerRoute = cleanPath === '/player' || cleanPath.startsWith('/player/');
  const isSearchRoute = cleanPath === '/search' || cleanPath.startsWith('/search/');
  if (isPlayerRoute || isSearchRoute) return false;

  const normalized = normalizeHardwareKeyName(payload);
  return normalized === 'f' || normalized === 'k';
}

/**
 * Returns true if any React Native TextInput (including inside RN Modals) currently holds focus.
 */
export function isTextInputFocused(): boolean {
  try {
    const state = (TextInput as unknown as { State?: { currentlyFocusedInput?: () => unknown } })?.State;
    if (typeof state?.currentlyFocusedInput === 'function') {
      return Boolean(state.currentlyFocusedInput());
    }
  } catch {
    // Ignore in mocked/headless environments
  }
  return false;
}

/**
 * Blurs the currently focused React Native TextInput if one is active.
 */
export function blurCurrentlyFocusedTextInput(): boolean {
  try {
    const state = (TextInput as unknown as { State?: { currentlyFocusedInput?: () => { blur?: () => void } | null } })?.State;
    const current = typeof state?.currentlyFocusedInput === 'function' ? state.currentlyFocusedInput() : null;
    if (current && typeof current.blur === 'function') {
      current.blur();
      return true;
    }
  } catch {
    // Ignore blur failures safely
  }
  return false;
}
