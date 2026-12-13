import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  AniSkipService,
  ANISKIP_API_BASE,
  aniSkipModeSteps,
  aniSkipDurationSteps,
  ENDING_COINCIDE_END_THRESHOLD_SECONDS,
  isEndingSkipType,
  doesEndingCoincideWithEnd,
  computeAniSkipOverlayState,
} from '../src/services/aniskip';
import {
  AppStorage,
  DEFAULT_ANISKIP_SETTINGS,
  type AniSkipSettings,
  type AniSkipMode,
} from '../src/services/storage';
import {
  getSkipLabel,
  getAutoSkipToast,
  computeTimelineChapters,
  findChapterAtTime,
  getAniSkipChapterBadge,
} from '../src/screens/player/helpers';
import { lightTheme, oledTheme } from '../src/theme/unistyles';
import type { AniSkipResult } from '../src/types';
import fs from 'node:fs';
import path from 'node:path';


describe('AniSkip Integration & Skip Logic', () => {
  beforeEach(() => {
    AppStorage.clearAll();
  });

  describe('1. AniSkip Storage & Settings', () => {
    it('should return default AniSkip settings (manual mode, all types enabled)', () => {
      const settings = AppStorage.getAniSkipSettings();
      assert.strictEqual(settings.mode, 'manual');
      assert.strictEqual(settings.enableOpening, true);
      assert.strictEqual(settings.enableEnding, true);
      assert.strictEqual(settings.enableRecap, true);
      assert.deepStrictEqual(settings, DEFAULT_ANISKIP_SETTINGS);
    });

    it('should update partial AniSkip settings and persist in MMKV', () => {
      AppStorage.saveAniSkipSettings({
        mode: 'auto',
        enableRecap: false,
      });

      const updated = AppStorage.getAniSkipSettings();
      assert.strictEqual(updated.mode, 'auto');
      assert.strictEqual(updated.enableOpening, true);
      assert.strictEqual(updated.enableEnding, true);
      assert.strictEqual(updated.enableRecap, false);
    });

    it('should synchronize with AppStorage.getSettings() and saveSettings()', () => {
      const fullSettings = AppStorage.getSettings();
      assert.ok(fullSettings.aniSkipSettings);
      assert.strictEqual(fullSettings.aniSkipSettings.mode, 'manual');

      AppStorage.saveSettings({
        aniSkipSettings: {
          mode: 'disabled',
          enableOpening: false,
          enableEnding: false,
          enableRecap: false,
        },
      });

      const reloaded = AppStorage.getAniSkipSettings();
      assert.strictEqual(reloaded.mode, 'disabled');
      assert.strictEqual(reloaded.enableOpening, false);
      assert.strictEqual(reloaded.enableEnding, false);
      assert.strictEqual(reloaded.enableRecap, false);
    });

    it('should allow toggling individual interval types independently', () => {
      AppStorage.setAniSkipSettings({ enableOpening: false });
      assert.strictEqual(AppStorage.getAniSkipSettings().enableOpening, false);
      assert.strictEqual(AppStorage.getAniSkipSettings().enableEnding, true);

      AppStorage.setAniSkipSettings({ enableEnding: false });
      assert.strictEqual(AppStorage.getAniSkipSettings().enableEnding, false);

      AppStorage.setAniSkipSettings({ enableOpening: true });
      assert.strictEqual(AppStorage.getAniSkipSettings().enableOpening, true);
      assert.strictEqual(AppStorage.getAniSkipSettings().enableEnding, false);
    });
  });

  describe('2. AniSkipService & API Endpoint', () => {
    it('should return empty results for invalid or non-positive IDs', async () => {
      const zeroMal = await AniSkipService.getSkipTimes({
        malId: 0,
        episodeNumber: 1,
      });
      assert.deepStrictEqual(zeroMal, []);

      const negativeEp = await AniSkipService.getSkipTimes({
        malId: 16498,
        episodeNumber: -1,
      });
      assert.deepStrictEqual(negativeEp, []);
    });

    it('should construct correct query URL with types and duration', async () => {
      const originalFetch = globalThis.fetch;
      let requestedUrl = '';

      try {
        globalThis.fetch = (async (input: any) => {
          requestedUrl = String(input);
          return {
            ok: true,
            status: 200,
            json: async () => ({
              found: true,
              results: [
                {
                  interval: { startTime: 90.0, endTime: 180.0 },
                  skipType: 'op',
                  skipId: 'test-uuid-op',
                  episodeLength: 1420.0,
                },
              ],
            }),
          } as unknown as Response;
        }) as unknown as typeof globalThis.fetch;

        const results = await AniSkipService.getSkipTimes({
          malId: 16498,
          episodeNumber: 1,
          episodeLength: 1420,
        });

        assert.strictEqual(results.length, 1);
        assert.strictEqual(results[0].skipType, 'op');
        assert.strictEqual(results[0].interval.startTime, 90.0);
        assert.strictEqual(results[0].interval.endTime, 180.0);

        assert.ok(requestedUrl.startsWith(`${ANISKIP_API_BASE}/skip-times/16498/1`));
        assert.ok(requestedUrl.includes('types=op'));
        assert.ok(requestedUrl.includes('types=ed'));
        assert.ok(requestedUrl.includes('types=mixed-op'));
        assert.ok(requestedUrl.includes('types=mixed-ed'));
        assert.ok(requestedUrl.includes('types=recap'));
        assert.ok(requestedUrl.includes('episodeLength=1420'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should handle 404 Not Found cleanly without throwing', async () => {
      const originalFetch = globalThis.fetch;

      try {
        globalThis.fetch = (async () => {
          return {
            ok: false,
            status: 404,
            json: async () => ({ found: false, results: [] }),
          } as unknown as Response;
        }) as unknown as typeof globalThis.fetch;

        const results = await AniSkipService.getSkipTimes({
          malId: 999999,
          episodeNumber: 1,
        });

        assert.deepStrictEqual(results, []);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should sanitize and filter out invalid intervals', async () => {
      const originalFetch = globalThis.fetch;

      try {
        globalThis.fetch = (async () => {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              found: true,
              results: [
                {
                  interval: { startTime: 100, endTime: 50 }, // Inverted: invalid
                  skipType: 'op',
                  skipId: 'invalid-inverted',
                  episodeLength: 1420,
                },
                {
                  interval: { startTime: -5, endTime: 90 }, // Negative: invalid
                  skipType: 'recap',
                  skipId: 'invalid-negative',
                  episodeLength: 1420,
                },
                {
                  interval: { startTime: 90, endTime: 180 }, // Valid
                  skipType: 'op',
                  skipId: 'valid-op',
                  episodeLength: 1420,
                },
              ],
            }),
          } as unknown as Response;
        }) as unknown as typeof globalThis.fetch;

        const results = await AniSkipService.getSkipTimes({
          malId: 100,
          episodeNumber: 1,
        });

        assert.strictEqual(results.length, 1);
        assert.strictEqual(results[0].skipId, 'valid-op');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should rethrow AbortError on cancellation', async () => {
      const originalFetch = globalThis.fetch;

      try {
        globalThis.fetch = (async () => {
          const err = new Error('The operation was aborted');
          err.name = 'AbortError';
          throw err;
        }) as unknown as typeof globalThis.fetch;

        await assert.rejects(
          async () => {
            await AniSkipService.getSkipTimes({
              malId: 100,
              episodeNumber: 1,
            });
          },
          { name: 'AbortError' },
        );
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should support episode 0 and string numbers safely', async () => {
      const originalFetch = globalThis.fetch;
      let requestedUrl = '';

      try {
        globalThis.fetch = (async (input: any) => {
          requestedUrl = String(input);
          return {
            ok: true,
            status: 200,
            json: async () => ({
              found: true,
              results: [
                {
                  interval: { startTime: 0, endTime: 90 },
                  skipType: 'op',
                  skipId: 'ep0-op',
                  episodeLength: 1420,
                },
              ],
            }),
          } as unknown as Response;
        }) as unknown as typeof globalThis.fetch;

        const results = await AniSkipService.getSkipTimes({
          malId: 16498,
          episodeNumber: 0,
        });

        assert.strictEqual(results.length, 1);
        assert.strictEqual(results[0].interval.startTime, 0);
        assert.ok(requestedUrl.includes('/skip-times/16498/0'));

        const stringEpResults = await AniSkipService.getSkipTimes({
          malId: 16498,
          episodeNumber: '0' as unknown as number,
        });
        assert.strictEqual(stringEpResults.length, 1);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should sanitize non-finite episodeLength (NaN, Infinity) cleanly without corrupting query URL', async () => {
      const originalFetch = globalThis.fetch;
      let requestedUrl = '';

      try {
        globalThis.fetch = (async (input: any) => {
          requestedUrl = String(input);
          return {
            ok: true,
            status: 200,
            json: async () => ({ found: true, results: [] }),
          } as unknown as Response;
        }) as unknown as typeof globalThis.fetch;

        await AniSkipService.getSkipTimes({
          malId: 100,
          episodeNumber: 1,
          episodeLength: NaN,
        });
        assert.ok(requestedUrl.includes('episodeLength=0'));
        assert.ok(!requestedUrl.includes('NaN'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('3. Skip Prompt Labels & Auto-Skip Messages', () => {
    it('should format skip button labels simply as SALTA for all categories', () => {
      assert.strictEqual(getSkipLabel('op'), 'SALTA');
      assert.strictEqual(getSkipLabel('mixed-op'), 'SALTA');
      assert.strictEqual(getSkipLabel('ed'), 'SALTA');
      assert.strictEqual(getSkipLabel('mixed-ed'), 'SALTA');
      assert.strictEqual(getSkipLabel('recap'), 'SALTA');
      assert.strictEqual(getSkipLabel(null), 'SALTA');
    });

    it('should format discrete auto-skip toast messages', () => {
      assert.strictEqual(getAutoSkipToast('op'), 'Opening saltata');
      assert.strictEqual(getAutoSkipToast('mixed-op'), 'Opening saltata');
      assert.strictEqual(getAutoSkipToast('ed'), 'Ending saltata');
      assert.strictEqual(getAutoSkipToast('mixed-ed'), 'Ending saltata');
      assert.strictEqual(getAutoSkipToast('recap'), 'Recap saltato');
      assert.strictEqual(getAutoSkipToast(null), 'Sigla saltata');
    });
  });

  describe('4. Skip Window Calculation & Post-Credits Preservation', () => {
    const mockIntervals: AniSkipResult[] = [
      {
        skipType: 'recap',
        skipId: 'recap-1',
        interval: { startTime: 0, endTime: 30 },
        episodeLength: 1440,
      },
      {
        skipType: 'op',
        skipId: 'op-1',
        interval: { startTime: 30, endTime: 120 },
        episodeLength: 1440,
      },
      {
        skipType: 'ed',
        skipId: 'ed-1',
        interval: { startTime: 1300, endTime: 1390 }, // 1390 to 1440 is post-credits!
        episodeLength: 1440,
      },
    ];

    it('should show prompt during 10-second window from interval start', () => {
      const op = mockIntervals[1]; // 30 to 120
      const windowStart = op.interval.startTime;
      const windowEnd = Math.min(op.interval.endTime, op.interval.startTime + 10); // 40

      assert.strictEqual(windowEnd, 40);

      const isPromptActiveAt = (t: number) =>
        t >= op.interval.startTime &&
        t < op.interval.endTime &&
        t < op.interval.startTime + 10;

      assert.strictEqual(isPromptActiveAt(29.9), false);
      assert.strictEqual(isPromptActiveAt(30.0), true);
      assert.strictEqual(isPromptActiveAt(35.0), true);
      assert.strictEqual(isPromptActiveAt(39.9), true);
      assert.strictEqual(isPromptActiveAt(40.0), false); // Expired after 10 seconds
      assert.strictEqual(isPromptActiveAt(60.0), false);
    });

    it('should bound window to interval.endTime if interval is shorter than 10 seconds', () => {
      const shortInterval = { startTime: 10, endTime: 16 }; // 6 seconds
      const maxVisibility = Math.min(shortInterval.endTime, shortInterval.startTime + 10);
      assert.strictEqual(maxVisibility, 16);
    });

    it('should seek to interval.endTime on skip preserving post-credits scenes', () => {
      const ed = mockIntervals[2]; // 1300 to 1390
      const targetSeekTime = ed.interval.endTime;

      assert.strictEqual(targetSeekTime, 1390);
      // Episode length is 1440, so 50 seconds of post-credits scene remain intact!
      assert.strictEqual(ed.episodeLength - targetSeekTime, 50);
    });

    it('should filter eligible intervals based on user toggle preferences', () => {
      const filterEligible = (
        items: AniSkipResult[],
        settings: AniSkipSettings,
      ) => {
        if (settings.mode === 'disabled') return [];
        return items.filter((item) => {
          const t = item.skipType;
          if ((t === 'op' || t === 'mixed-op') && !settings.enableOpening) return false;
          if ((t === 'ed' || t === 'mixed-ed') && !settings.enableEnding) return false;
          if (t === 'recap' && !settings.enableRecap) return false;
          return true;
        });
      };

      const allEnabled: AniSkipSettings = {
        mode: 'manual',
        enableOpening: true,
        enableEnding: true,
        enableRecap: true,
      };
      assert.strictEqual(filterEligible(mockIntervals, allEnabled).length, 3);

      const noOpening: AniSkipSettings = {
        ...allEnabled,
        enableOpening: false,
      };
      const filteredNoOp = filterEligible(mockIntervals, noOpening);
      assert.strictEqual(filteredNoOp.length, 2);
      assert.ok(!filteredNoOp.some((x) => x.skipType === 'op'));

      const noEnding: AniSkipSettings = {
        ...allEnabled,
        enableEnding: false,
      };
      const filteredNoEd = filterEligible(mockIntervals, noEnding);
      assert.strictEqual(filteredNoEd.length, 2);
      assert.ok(!filteredNoEd.some((x) => x.skipType === 'ed'));

      const disabledMode: AniSkipSettings = {
        ...allEnabled,
        mode: 'disabled',
      };
      assert.strictEqual(filterEligible(mockIntervals, disabledMode).length, 0);
    });
  });

  describe('5. Settings UI Specifications', () => {
    it('should specify 3 discrete modes: Manuale (Default), Automatico, and Disattivato aligned with Cronologia slider', () => {
      assert.strictEqual(aniSkipModeSteps.length, 3);
      assert.strictEqual(aniSkipModeSteps[0].mode, 'manual');
      assert.strictEqual(aniSkipModeSteps[0].title, 'MANUALE');
      assert.strictEqual(aniSkipModeSteps[0].subLabel, 'TASTO OK');
      assert.strictEqual(aniSkipModeSteps[1].mode, 'auto');
      assert.strictEqual(aniSkipModeSteps[1].title, 'AUTOMATICO');
      assert.strictEqual(aniSkipModeSteps[1].subLabel, 'AUTO');
      assert.strictEqual(aniSkipModeSteps[2].mode, 'disabled');
      assert.strictEqual(aniSkipModeSteps[2].title, 'DISATTIVATO');
      assert.strictEqual(aniSkipModeSteps[2].subLabel, 'OFF');
    });

    it('should verify AniSkipSection stepper uses shared left-aligned SettingsStepper geometry (no overhang)', () => {
      const sectionPath = path.resolve(
        process.cwd(),
        'src/screens/settings/components/AniSkipSection.tsx',
      );
      const stepperPath = path.resolve(
        process.cwd(),
        'src/screens/settings/components/SettingsStepper.tsx',
      );
      const sectionContent = fs.readFileSync(sectionPath, 'utf8');
      const stepperContent = fs.readFileSync(stepperPath, 'utf8');
      assert.ok(
        sectionContent.includes('<SettingsStepper'),
        'AniSkipSection must render shared SettingsStepper component',
      );
      assert.ok(
        stepperContent.includes('styles.stepperTrackSlot') &&
          stepperContent.includes('styles.stepperTrackBackground'),
        'SettingsStepper must render per-slot track segments to prevent track overhang',
      );
      assert.ok(
        stepperContent.includes('styles.stepperSubLabel'),
        'SettingsStepper must render stepperSubLabel to match visual balance across settings',
      );
    });
  });

  describe('6. AGENTS.md Architectural Compliance & Edge Cases', () => {
    it('should verify AniSkipSection uses static key and prevents double focus rings (Regola 8 & 16)', () => {
      const playbackPagePath = path.resolve(
        process.cwd(),
        'src/screens/settings/pages/PlaybackPage.tsx',
      );
      const settingsContent = fs.readFileSync(playbackPagePath, 'utf8');
      assert.ok(
        settingsContent.includes('key="aniskip"'),
        'PlaybackPage must use static key="aniskip" for AniSkipSection (Regola 16)',
      );
      assert.ok(
        !settingsContent.includes('key={`aniskip-${'),
        'PlaybackPage must never use dynamic keys with theme revisions (Regola 16)',
      );

      const sectionPath = path.resolve(
        process.cwd(),
        'src/screens/settings/components/AniSkipSection.tsx',
      );
      const sectionContent = fs.readFileSync(sectionPath, 'utf8');
      const stepperPath = path.resolve(
        process.cwd(),
        'src/screens/settings/components/SettingsStepper.tsx',
      );
      const stepperContent = fs.readFileSync(stepperPath, 'utf8');
      assert.ok(
        stepperContent.includes('focusedStyle={styles.noOuterBorderFocused}'),
        'SettingsStepper used by AniSkipSection must pass noOuterBorderFocused to prevent double focus rings (Regola 8)',
      );
      assert.ok(
        sectionContent.includes('SpatialNavigationView direction="vertical"'),
        'AniSkipSection must be encapsulated in vertical spatial navigation',
      );
    });

    it('should verify PlayerSkipPrompt adheres to leanback specifications (bottom-right positioning, Reanimated)', () => {
      const stylesPath = path.resolve(
        process.cwd(),
        'src/screens/player/player.styles.ts',
      );
      const stylesContent = fs.readFileSync(stylesPath, 'utf8');
      assert.ok(
        stylesContent.includes('right: 48'),
        'player.styles.ts must position skipPromptContainer at right: 48 to stay clear of center subtitles',
      );
      assert.ok(
        stylesContent.includes('borderColor: theme.colors.focusRing'),
        'skipPromptPill must use theme.colors.focusRing for 2px high contrast border (Regola 8)',
      );

      const promptComponentPath = path.resolve(
        process.cwd(),
        'src/screens/player/components/PlayerSkipPrompt.tsx',
      );
      const promptContent = fs.readFileSync(promptComponentPath, 'utf8');
      assert.ok(
        promptContent.includes('useSharedValue'),
        'PlayerSkipPrompt must use Reanimated useSharedValue for 60fps animations',
      );
      assert.ok(
        promptContent.includes('withTiming'),
        'PlayerSkipPrompt must use withTiming for smooth opacity and translation',
      );
      assert.ok(
        promptContent.includes('osdVisible ? 140 : 44'),
        'PlayerSkipPrompt must dynamically elevate above OSD timeline when osdVisible is true',
      );
    });

    it('should verify player handles TV remote events and prioritizes OSD controls', () => {
      const playerPath = path.resolve(
        process.cwd(),
        'src/screens/player/index.tsx',
      );
      const playerContent = fs.readFileSync(playerPath, 'utf8');
      assert.ok(
        playerContent.includes('if (activeSkipInterval && isSkipPromptVisible)'),
        'PlayerScreen must intercept Select/Enter/dpadCenter to execute skip when prompt is visible and OSD is hidden',
      );
      assert.ok(
        playerContent.includes('skippedIntervalIdsRef.current.clear()'),
        'PlayerScreen must reset skipped intervals on episode switch and restart',
      );
      assert.ok(
        playerContent.includes('effectiveMalId'),
        'PlayerScreen must compute effectiveMalId from animeDetail.malId or aniListMedia.idMal',
      );
    });

    it('should verify player supports episode 0 in useAniSkipTimes without truthiness coercion bug', () => {
      const playerPath = path.resolve(
        process.cwd(),
        'src/screens/player/index.tsx',
      );
      const playerContent = fs.readFileSync(playerPath, 'utf8');
      assert.ok(
        playerContent.includes('isEpisodeNumberValid'),
        'PlayerScreen must validate episode number using isEpisodeNumberValid to support episode 0',
      );
      assert.ok(
        !playerContent.includes('Boolean(effectiveMalId && currentEpisodeNumber),'),
        'PlayerScreen must not use truthiness check that disables episode 0',
      );
    });

    it('should verify player rewinds reset flags correctly even for intervals starting at 0s (time <= 0.5s)', () => {
      const playerPath = path.resolve(
        process.cwd(),
        'src/screens/player/index.tsx',
      );
      const playerContent = fs.readFileSync(playerPath, 'utf8');
      assert.ok(
        playerContent.includes('time <= 0.5 || time < item.interval.startTime - 2'),
        'PlayerScreen must check time <= 0.5 to safely clear skipped flags for intervals starting at 0s',
      );
    });

    it('should verify handleExecuteSkip has idempotency guard against rapid remote double-clicks', () => {
      const playerPath = path.resolve(
        process.cwd(),
        'src/screens/player/index.tsx',
      );
      const playerContent = fs.readFileSync(playerPath, 'utf8');
      assert.ok(
        playerContent.includes('if (skippedIntervalIdsRef.current.has(skipItem.skipId)) return;'),
        'handleExecuteSkip must be idempotent to prevent duplicate seeking on rapid clicks',
      );
    });

    it('should verify PlayerSkipPrompt retains previous skip label during exit transition and sets focusable={false}', () => {
      const promptComponentPath = path.resolve(
        process.cwd(),
        'src/screens/player/components/PlayerSkipPrompt.tsx',
      );
      const promptContent = fs.readFileSync(promptComponentPath, 'utf8');
      assert.ok(
        promptContent.includes('lastSkipTypeRef'),
        'PlayerSkipPrompt must retain previous skip label using lastSkipTypeRef to prevent text snap during fade-out',
      );
      assert.ok(
        !promptContent.includes('const displaySkipType = skipType || lastSkipTypeRef.current;'),
        'PlayerSkipPrompt must not read lastSkipTypeRef.current during render',
      );
      assert.ok(
        promptContent.includes('focusable={false}'),
        'PlayerSkipPrompt must set focusable={false} on Pressable to prevent native TV focus hijacking',
      );

      // Verify label transitions
      let prevSkipType: string | null | undefined = undefined;
      let lastNonEmpty: string | null | undefined = undefined;
      const simulateTransition = (newType: string | null | undefined) => {
        if (newType !== prevSkipType) {
          prevSkipType = newType;
          if (newType) {
            lastNonEmpty = newType;
          }
        }
        return newType || lastNonEmpty;
      };

      assert.strictEqual(getSkipLabel(simulateTransition('op') as any), 'SALTA');
      assert.strictEqual(getSkipLabel(simulateTransition(null) as any), 'SALTA');
      assert.strictEqual(getSkipLabel(simulateTransition('ed') as any), 'SALTA');
      assert.strictEqual(getSkipLabel(simulateTransition(null) as any), 'SALTA');
      assert.strictEqual(getSkipLabel(simulateTransition('recap') as any), 'SALTA');
    });

    it('should verify player activeSkipInterval does not access refs during useMemo render', () => {
      const playerPath = path.resolve(
        process.cwd(),
        'src/screens/player/index.tsx',
      );
      const playerContent = fs.readFileSync(playerPath, 'utf8');
      assert.ok(
        playerContent.includes('const [skippedIntervalIds, setSkippedIntervalIds] = useState'),
        'PlayerScreen must maintain skippedIntervalIds as reactive state',
      );
      assert.ok(
        !playerContent.includes('skippedIntervalIdsRef.current.has(match.skipId)'),
        'PlayerScreen must not read skippedIntervalIdsRef.current inside activeSkipInterval useMemo',
      );
      assert.ok(
        playerContent.includes('if (skippedIntervalIds.has(match.skipId)) return null;'),
        'PlayerScreen activeSkipInterval must check skippedIntervalIds state',
      );
    });

    it('should verify SettingsScreen provides HUD feedback for all sub-toggles (Opening, Ending, Recap)', () => {
      const settingsPath = path.resolve(
        process.cwd(),
        'src/screens/settings/pages/PlaybackPage.tsx',
      );
      const settingsContent = fs.readFileSync(settingsPath, 'utf8');
      assert.ok(
        settingsContent.includes('Opening:'),
        'SettingsScreen must show feedback when Opening is toggled',
      );
      assert.ok(
        settingsContent.includes('Ending:'),
        'SettingsScreen must show feedback when Ending is toggled',
      );
      assert.ok(
        settingsContent.includes('Recap:'),
        'SettingsScreen must show feedback when Recap is toggled',
      );
    });
  });

  describe('7. P1.1 AniSkip Avanzato (buttonDuration, Mutual Exclusion, Post-Credits & Seekbar Capitoli)', () => {
    it('should persist valid buttonDuration values (5, 10, 15, 0) and sanitize invalid values to 10', () => {
      assert.strictEqual(DEFAULT_ANISKIP_SETTINGS.buttonDuration, 10);
      assert.strictEqual(AppStorage.getAniSkipSettings().buttonDuration, 10);

      for (const dur of [5, 10, 15, 0]) {
        AppStorage.saveAniSkipSettings({ buttonDuration: dur });
        assert.strictEqual(AppStorage.getAniSkipSettings().buttonDuration, dur);
      }

      AppStorage.saveAniSkipSettings({ buttonDuration: -3 });
      assert.strictEqual(AppStorage.getAniSkipSettings().buttonDuration, 10);

      AppStorage.saveAniSkipSettings({ buttonDuration: Number.NaN });
      assert.strictEqual(AppStorage.getAniSkipSettings().buttonDuration, 10);

      assert.deepStrictEqual(
        aniSkipDurationSteps.map((s) => s.duration),
        [5, 10, 15, 0],
      );
    });

    it('should detect ending skip types and ending coinciding with episode end within threshold', () => {
      assert.strictEqual(ENDING_COINCIDE_END_THRESHOLD_SECONDS, 5);
      assert.strictEqual(isEndingSkipType('ed'), true);
      assert.strictEqual(isEndingSkipType('mixed-ed'), true);
      assert.strictEqual(isEndingSkipType('op'), false);
      assert.strictEqual(isEndingSkipType('mixed-op'), false);
      assert.strictEqual(isEndingSkipType('recap'), false);
      assert.strictEqual(isEndingSkipType(null), false);

      const edCoinciding: AniSkipResult = {
        skipId: 'ed-end',
        skipType: 'ed',
        interval: { startTime: 1320, endTime: 1417 },
        episodeLength: 1420,
      };
      const edWithPostCredits: AniSkipResult = {
        skipId: 'ed-post',
        skipType: 'ed',
        interval: { startTime: 1260, endTime: 1350 },
        episodeLength: 1420,
      };

      assert.strictEqual(doesEndingCoincideWithEnd(edCoinciding, 1420), true);
      assert.strictEqual(doesEndingCoincideWithEnd(edWithPostCredits, 1420), false);
      assert.strictEqual(
        doesEndingCoincideWithEnd({ ...edCoinciding, skipType: 'op' }, 1420),
        false,
      );
      assert.strictEqual(
        doesEndingCoincideWithEnd({ ...edCoinciding, episodeLength: 0 }, 0),
        false,
      );
    });

    it('should guarantee mutual exclusion between SALTA and PROSSIMO and support post-credits flow', () => {
      const edCoinciding: AniSkipResult = {
        skipId: 'ed-coinciding',
        skipType: 'ed',
        interval: { startTime: 1320, endTime: 1418 },
        episodeLength: 1420,
      };
      const edPostCredits: AniSkipResult = {
        skipId: 'ed-postcredits',
        skipType: 'ed',
        interval: { startTime: 1260, endTime: 1350 },
        episodeLength: 1420,
      };
      const manualSettings: AniSkipSettings = {
        mode: 'manual',
        enableOpening: true,
        enableEnding: true,
        enableRecap: true,
        buttonDuration: 10,
      };
      const autoSettings: AniSkipSettings = {
        ...manualSettings,
        mode: 'auto',
      };

      // Coinciding ending in manual mode with next episode -> primarySkip has action 'next' (PROSSIMO only, no separateNext overlap)
      const coincidingManual = computeAniSkipOverlayState({
        skips: [edCoinciding],
        currentTime: 1325,
        episodeDuration: 1420,
        settings: manualSettings,
        hasNextEpisode: true,
      });
      assert.strictEqual(coincidingManual.primarySkip?.action, 'next');
      assert.strictEqual(coincidingManual.separateNext, null);

      // Coinciding ending without next episode -> fallback SALTA ('skip')
      const lastEpManual = computeAniSkipOverlayState({
        skips: [edCoinciding],
        currentTime: 1325,
        episodeDuration: 1420,
        settings: manualSettings,
        hasNextEpisode: false,
      });
      assert.strictEqual(lastEpManual.primarySkip?.action, 'skip');
      assert.strictEqual(lastEpManual.separateNext, null);

      // Post-credits ending: during ED -> SALTA ('skip') to jump to post-credits; after ED -> separateNext (PROSSIMO)
      const duringPostEd = computeAniSkipOverlayState({
        skips: [edPostCredits],
        currentTime: 1264,
        episodeDuration: 1420,
        settings: manualSettings,
        hasNextEpisode: true,
      });
      assert.strictEqual(duringPostEd.primarySkip?.action, 'skip');
      assert.strictEqual(duringPostEd.primarySkip?.skip.skipId, 'ed-postcredits');
      assert.strictEqual(duringPostEd.separateNext, null);

      const inPostCredits = computeAniSkipOverlayState({
        skips: [edPostCredits],
        currentTime: 1355,
        episodeDuration: 1420,
        settings: manualSettings,
        hasNextEpisode: true,
      });
      assert.strictEqual(inPostCredits.primarySkip, null);
      assert.ok(inPostCredits.separateNext);
      assert.strictEqual(inPostCredits.separateNext.promptId, 'ed-postcredits-post-next');

      // buttonDuration = 10 hides after 10s; buttonDuration = 0 stays visible through full interval
      const expiredWindow = computeAniSkipOverlayState({
        skips: [edPostCredits],
        currentTime: 1272,
        episodeDuration: 1420,
        settings: { ...manualSettings, buttonDuration: 10 },
        hasNextEpisode: true,
      });
      assert.strictEqual(expiredWindow.primarySkip, null);

      const infiniteWindow = computeAniSkipOverlayState({
        skips: [edPostCredits],
        currentTime: 1310,
        episodeDuration: 1420,
        settings: { ...manualSettings, buttonDuration: 0 },
        hasNextEpisode: true,
      });
      assert.strictEqual(infiniteWindow.primarySkip?.action, 'skip');

      // Auto mode: coinciding ending triggers auto 'next'; post-credits ED triggers auto 'skip', then manual PROSSIMO in post-credits
      const autoNext = computeAniSkipOverlayState({
        skips: [edCoinciding],
        currentTime: 1321,
        episodeDuration: 1420,
        settings: autoSettings,
        hasNextEpisode: true,
        autoSkippedIds: new Set(),
      });
      assert.deepStrictEqual(autoNext.autoAction, {
        skip: edCoinciding,
        action: 'next',
        targetTime: 1420,
      });

      const autoSkipToPost = computeAniSkipOverlayState({
        skips: [edPostCredits],
        currentTime: 1261,
        episodeDuration: 1420,
        settings: autoSettings,
        hasNextEpisode: true,
        autoSkippedIds: new Set(),
      });
      assert.strictEqual(autoSkipToPost.autoAction?.action, 'skip');
      assert.strictEqual(autoSkipToPost.autoAction?.targetTime, 1350.5);

      const autoPostCreditsManualNext = computeAniSkipOverlayState({
        skips: [edPostCredits],
        currentTime: 1355,
        episodeDuration: 1420,
        settings: autoSettings,
        hasNextEpisode: true,
        autoSkippedIds: new Set(['ed-postcredits']),
      });
      assert.strictEqual(autoPostCreditsManualNext.autoAction, null);
      assert.ok(autoPostCreditsManualNext.separateNext);
      assert.strictEqual(autoPostCreditsManualNext.separateNext.promptId, 'ed-postcredits-post-next');
    });

    it('should compute timeline chapters, find active chapter, and return semantic seek badges', () => {
      const results: AniSkipResult[] = [
        {
          skipId: 'op-1',
          skipType: 'op',
          interval: { startTime: 60, endTime: 150 },
          episodeLength: 1420,
        },
        {
          skipId: 'ed-1',
          skipType: 'ed',
          interval: { startTime: 1260, endTime: 1350 },
          episodeLength: 1420,
        },
      ];

      assert.deepStrictEqual(computeTimelineChapters(1420, []), []);
      const chapters = computeTimelineChapters(1420, results, '#3B82F6', 'rgba(255,255,255,0.2)');
      assert.deepStrictEqual(
        chapters.map((c) => c.type),
        ['episode', 'op', 'episode', 'ed', 'post-credits'],
      );
      assert.strictEqual(findChapterAtTime(85, chapters)?.type, 'op');
      assert.strictEqual(findChapterAtTime(1380, chapters)?.type, 'post-credits');

      assert.strictEqual(getAniSkipChapterBadge(85, 1420, results).type, 'op');
      assert.strictEqual(getAniSkipChapterBadge(85, 1420, results).label, '[SIGLA INIZIALE]');
      assert.strictEqual(getAniSkipChapterBadge(85, 1420, results).color, oledTheme.colors.chapterOpening);
      assert.strictEqual(getAniSkipChapterBadge(1300, 1420, results).type, 'ed');
      assert.strictEqual(getAniSkipChapterBadge(1300, 1420, results).color, oledTheme.colors.chapterEnding);
      assert.strictEqual(getAniSkipChapterBadge(1390, 1420, results).type, 'post-credits');
      assert.strictEqual(getAniSkipChapterBadge(1390, 1420, results).color, oledTheme.colors.chapterPostCredits);
      assert.strictEqual(getAniSkipChapterBadge(500, 1420, results).type, 'episode');
      assert.strictEqual(getAniSkipChapterBadge(500, 1420, results).color, oledTheme.colors.textSecondary);

      // Light theme semantic chapter palette verification
      const lightChapters = computeTimelineChapters(
        1420,
        results,
        lightTheme.colors.primary,
        lightTheme.colors.surfaceSubtle,
        lightTheme.colors,
      );
      assert.strictEqual(lightChapters[1].playedColor, lightTheme.colors.chapterOpening);
      assert.strictEqual(lightChapters[3].playedColor, lightTheme.colors.chapterEnding);
      assert.strictEqual(lightChapters[4].playedColor, lightTheme.colors.chapterPostCredits);
      assert.strictEqual(
        getAniSkipChapterBadge(85, 1420, results, lightTheme.colors).color,
        lightTheme.colors.chapterOpening,
      );
      assert.strictEqual(
        getAniSkipChapterBadge(500, 1420, results, lightTheme.colors).bgColor,
        lightTheme.colors.surfaceGlass,
      );

      const helpersSource = fs.readFileSync(
        path.resolve(process.cwd(), 'src/screens/player/helpers.ts'),
        'utf8',
      );
      assert.ok(!helpersSource.includes('rgba('), 'player/helpers.ts must not contain hardcoded rgba literals');
      assert.ok(!/#[0-9A-Fa-f]{3,8}/.test(helpersSource), 'player/helpers.ts must not contain hardcoded hex colors');

      assert.strictEqual(getSkipLabel('ed', 'next'), 'PROSSIMO');
      assert.strictEqual(getSkipLabel('ed', 'skip'), 'SALTA');
    });

    it('should wire duration stepper, reactive AniSkip settings, PlayerSkipPrompt next variant, and PlayerOSDControls chapters', () => {
      const root = process.cwd();
      const aniSkipSection = fs.readFileSync(
        path.resolve(root, 'src/screens/settings/components/AniSkipSection.tsx'),
        'utf8',
      );
      const settingsScreen = fs.readFileSync(
        path.resolve(root, 'src/screens/settings/pages/PlaybackPage.tsx'),
        'utf8',
      );
      const skipPrompt = fs.readFileSync(
        path.resolve(root, 'src/screens/player/components/PlayerSkipPrompt.tsx'),
        'utf8',
      );
      const osdControls = fs.readFileSync(
        path.resolve(root, 'src/screens/player/components/PlayerOSDControls.tsx'),
        'utf8',
      );
      const playerScreen = fs.readFileSync(
        path.resolve(root, 'src/screens/player/index.tsx'),
        'utf8',
      );

      assert.ok(aniSkipSection.includes('aniSkipDurationSteps'));
      assert.ok(aniSkipSection.includes('keyPrefix="aniskip-duration"'));
      assert.ok(settingsScreen.includes('buttonDuration !== undefined'));
      assert.ok(skipPrompt.includes("variant?: 'skip' | 'next'"));
      assert.ok(skipPrompt.includes('SkipForward'));
      assert.ok(osdControls.includes('trackChaptersRow'));
      assert.ok(osdControls.includes('seekChapterBadge'));
      assert.ok(osdControls.includes('computeTimelineChapters'));
      assert.ok(playerScreen.includes('computeAniSkipOverlayState'));
      assert.ok(playerScreen.includes('useFocusEffect'));
      assert.ok(playerScreen.includes('AppStorage.addStorageListener'));
      assert.ok(!playerScreen.includes('const aniSkipSettings = useMemo(() => AppStorage.getAniSkipSettings(), []);'));
    });
  });
});

