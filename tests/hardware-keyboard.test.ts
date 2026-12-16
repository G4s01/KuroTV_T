import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  HARDWARE_KEYBOARD_EVENT,
  normalizeHardwareKeyName,
  resolveHardwareKeyboardTyping,
  resolveGlobalKeyboardDirection,
  isGlobalSearchShortcut,
  isTextInputFocused,
  blurCurrentlyFocusedTextInput,
} from '../src/services';
import { resolveSearchKeyboardPayload } from '../src/screens/search/helpers';

const ROOT_DIR = process.cwd();
const readRel = (relPath: string): string =>
  fs.readFileSync(path.resolve(ROOT_DIR, relPath), 'utf8');

describe('Physical Hardware Keyboard Support (Phase 1)', () => {
  describe('1. Pure Keyboard Service Helpers (src/services/keyboard)', () => {
    it('exports the canonical HARDWARE_KEYBOARD_EVENT channel name', () => {
      assert.strictEqual(HARDWARE_KEYBOARD_EVENT, 'onHardwareKeyboardEvent');
    });

    it('normalizes single-character keys to lowercase while preserving named keys', () => {
      assert.strictEqual(normalizeHardwareKeyName({ key: 'K' }), 'k');
      assert.strictEqual(normalizeHardwareKeyName({ key: 'M', char: 'm' }), 'm');
      assert.strictEqual(normalizeHardwareKeyName({ key: 'Escape' }), 'Escape');
      assert.strictEqual(normalizeHardwareKeyName({ key: 'Tab' }), 'Tab');
      assert.strictEqual(normalizeHardwareKeyName({ char: 'À' }), 'à');
    });

    it('resolves printable Unicode chars, accents, AltGr symbols, Space, and Backspace/Delete', () => {
      assert.deepStrictEqual(
        resolveHardwareKeyboardTyping({ key: 'a', char: 'a' }),
        { action: 'char', char: 'a' },
      );
      assert.deepStrictEqual(
        resolveHardwareKeyboardTyping({ key: 'è', char: 'è' }),
        { action: 'char', char: 'è' },
      );
      // AltGr symbol where Android resolves a valid printable character
      assert.deepStrictEqual(
        resolveHardwareKeyboardTyping({ key: '@', char: '@', altKey: true }),
        { action: 'char', char: '@' },
      );
      assert.deepStrictEqual(
        resolveHardwareKeyboardTyping({ key: ' ', code: 'Space', char: ' ' }),
        { action: 'space' },
      );
      assert.deepStrictEqual(
        resolveHardwareKeyboardTyping({ key: 'Backspace' }),
        { action: 'backspace' },
      );
      assert.deepStrictEqual(
        resolveHardwareKeyboardTyping({ key: 'Delete' }),
        { action: 'backspace' },
      );
      // Ctrl/Meta combos and non-char Alt combos must not leak into text input
      assert.strictEqual(
        resolveHardwareKeyboardTyping({ key: 'f', char: null, ctrlKey: true }),
        null,
      );
      assert.strictEqual(
        resolveHardwareKeyboardTyping({ key: 'a', char: 'a', metaKey: true }),
        null,
      );
      assert.strictEqual(
        resolveHardwareKeyboardTyping({ key: 'f', char: null, altKey: true }),
        null,
      );
    });

    it('resolves SearchScreen typing payloads uppercase while preserving accents and spaces', () => {
      assert.deepStrictEqual(
        resolveSearchKeyboardPayload({ key: 'n', char: 'n' }),
        { action: 'char', char: 'N' },
      );
      assert.deepStrictEqual(
        resolveSearchKeyboardPayload({ key: 'à', char: 'à' }),
        { action: 'char', char: 'À' },
      );
      assert.deepStrictEqual(
        resolveSearchKeyboardPayload({ key: ' ', code: 'Space' }),
        { action: 'space' },
      );
      assert.deepStrictEqual(
        resolveSearchKeyboardPayload({ key: 'Backspace' }),
        { action: 'backspace' },
      );
    });

    it('resolves global spatial directions (Tab, Shift+Tab, PageUp/Down, Space) with route isolation', () => {
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: 'Tab', eventKeyAction: 0 }, '/'),
        'right',
      );
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: 'Tab', shiftKey: true, eventKeyAction: 0 }, '/'),
        'left',
      );
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: 'Tab', isRepeat: true, eventKeyAction: 0 }, '/'),
        null,
      );
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: 'PageUp', eventKeyAction: 0 }, '/settings'),
        'up',
      );
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: 'PageDown', eventKeyAction: 0 }, '/detail'),
        'down',
      );
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: ' ', code: 'Space', eventKeyAction: 0 }, '/'),
        'enter',
      );
      // Isolated on /search and /player
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: ' ', code: 'Space', eventKeyAction: 0 }, '/search'),
        null,
      );
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: ' ', code: 'Space', eventKeyAction: 0 }, '/player'),
        null,
      );
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: 'Tab', eventKeyAction: 0 }, '/player'),
        null,
      );
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: 'PageDown', eventKeyAction: 0 }, '/player'),
        null,
      );
      // ACTION_UP ignored
      assert.strictEqual(
        resolveGlobalKeyboardDirection({ key: 'Tab', eventKeyAction: 1 }, '/'),
        null,
      );
    });

    it('detects Ctrl+F / Ctrl+K global search shortcuts except on /player and /search', () => {
      assert.strictEqual(
        isGlobalSearchShortcut({ key: 'f', ctrlKey: true, eventKeyAction: 0 }, '/'),
        true,
      );
      assert.strictEqual(
        isGlobalSearchShortcut({ key: 'K', ctrlKey: true, eventKeyAction: 0 }, '/detail'),
        true,
      );
      assert.strictEqual(
        isGlobalSearchShortcut({ key: 'f', ctrlKey: true, eventKeyAction: 0 }, '/search'),
        false,
      );
      assert.strictEqual(
        isGlobalSearchShortcut({ key: 'f', ctrlKey: true, eventKeyAction: 0 }, '/player'),
        false,
      );
      assert.strictEqual(
        isGlobalSearchShortcut({ key: 'f', ctrlKey: true, isRepeat: true, eventKeyAction: 0 }, '/'),
        false,
      );
    });

    it('safely returns false for TextInput focus helpers in headless/mocked environments', () => {
      assert.strictEqual(isTextInputFocused(), false);
      assert.strictEqual(blurCurrentlyFocusedTextInput(), false);
    });
  });

  describe('2. Native Android Contracts (MainActivity.kt & plugins/withTVOrientation.js)', () => {
    it('keeps MainActivity.kt and withTVOrientation.js synced with EditText isolation and onHardwareKeyboardEvent', () => {
      const mainActivity = readRel('android/app/src/main/java/com/kurotv/app/MainActivity.kt');
      const pluginSrc = readRel('plugins/withTVOrientation.js');

      for (const src of [mainActivity, pluginSrc]) {
        assert.ok(src.includes('emitHardwareKeyboardEvent('), 'Must define emitHardwareKeyboardEvent');
        assert.ok(src.includes('"onHardwareKeyboardEvent"'), 'Must emit onHardwareKeyboardEvent');
        assert.ok(src.includes('resolvePrintableChar('), 'Must resolve Unicode printable chars');
        assert.ok(src.includes('dismissEditTextFocus('), 'Must support clean EditText focus dismissal');
        assert.ok(src.includes('currentFocus as? EditText'), 'Must isolate keys when EditText holds focus');
        assert.ok(src.includes('KeyEvent.KEYCODE_ESCAPE'), 'Must handle Escape key cleanly');
        assert.ok(src.includes('KeyEvent.KEYCODE_TAB'), 'Must handle Tab key cleanly');
        assert.ok(src.includes('KeyEvent.KEYCODE_SPACE'), 'Must handle Space key cleanly');
      }
    });
  });

  describe('3. App Integration Contracts (_layout, TVScreen, Search, Player & AGENTS.md)', () => {
    it('routes Escape centrally in TVScreen without introducing extra BackHandler listeners', () => {
      const tvScreen = readRel('src/components/tv-screen.tsx');
      assert.ok(tvScreen.includes('HARDWARE_KEYBOARD_EVENT'));
      assert.ok(tvScreen.includes('evt?.key === "Escape"'));
      assert.ok(tvScreen.includes('handleBack()'));
      assert.strictEqual(
        (tvScreen.match(/BackHandler\.addEventListener/g) || []).length,
        1,
      );
    });

    it('guards TextInput focus inside _layout.tsx for Modals and wires global keyboard shortcuts', () => {
      const layoutSrc = readRel('src/app/_layout.tsx');
      assert.ok(layoutSrc.includes('isTextInputFocused()'));
      assert.ok(layoutSrc.includes('blurCurrentlyFocusedTextInput()'));
      assert.ok(layoutSrc.includes('HARDWARE_KEYBOARD_EVENT'));
      assert.ok(layoutSrc.includes('resolveGlobalKeyboardDirection('));
      assert.ok(layoutSrc.includes('isGlobalSearchShortcut('));
    });

    it('wires physical keyboard Unicode typing and auto-focuses searchBar in SearchScreen', () => {
      const searchIdx = readRel('src/screens/search/index.tsx');
      const searchKeyboard = readRel('src/screens/search/components/SearchVirtualKeyboard.tsx');
      assert.ok(searchIdx.includes('HARDWARE_KEYBOARD_EVENT'));
      assert.ok(searchIdx.includes('resolveSearchKeyboardPayload('));
      assert.ok(searchIdx.includes('searchBarFocusRef'));
      assert.ok(searchKeyboard.includes('searchBarFocusRef'));
    });

    it('wires Space/K, J/L, M (mute), and S (AniSkip) shortcuts in PlayerScreen without handling back', () => {
      const playerSrc = readRel('src/screens/player/index.tsx');
      assert.ok(playerSrc.includes('HARDWARE_KEYBOARD_EVENT'));
      assert.ok(playerSrc.includes('muted={isMuted}'));
      assert.ok(playerSrc.includes("key === 'k'"));
      assert.ok(playerSrc.includes("key === 'j' || key === 'l'"));
      assert.ok(playerSrc.includes("key === 'm'"));
      assert.ok(playerSrc.includes("key === 's'"));
      assert.ok(!playerSrc.includes("eventType === 'back'"));
    });

    it('updates AGENTS.md with additive physical keyboard architecture rules', () => {
      const agentsMd = readRel('AGENTS.md');
      assert.ok(agentsMd.includes('Supporto Additivo Tastiera Fisica'));
      assert.ok(agentsMd.includes('onHardwareKeyboardEvent'));
      assert.ok(agentsMd.includes('hardware-keyboard'));
    });
  });
});
