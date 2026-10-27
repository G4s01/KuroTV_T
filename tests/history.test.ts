import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { formatWatchDateTime } from '../src/screens/history/helpers';

describe('History Screen & Watch DateTime Formatter', () => {
  it('should handle falsy or invalid timestamps gracefully', () => {
    assert.strictEqual(formatWatchDateTime(undefined), '');
    assert.strictEqual(formatWatchDateTime(0), '');
    assert.strictEqual(formatWatchDateTime(-1), '');
    assert.strictEqual(formatWatchDateTime(NaN), '');
  });

  it('should format today timestamps with "Oggi alle"', () => {
    const now = new Date();
    const formatted = formatWatchDateTime(now.getTime());
    assert.ok(formatted.startsWith('Oggi alle '));
    assert.match(formatted, /Oggi alle \d{2}:\d{2}/);
  });

  it('should format yesterday timestamps with "Ieri alle"', () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const formatted = formatWatchDateTime(yesterday.getTime());
    assert.ok(formatted.startsWith('Ieri alle '));
    assert.match(formatted, /Ieri alle \d{2}:\d{2}/);
  });

  it('should format older dates with DD/MM/YYYY alle HH:MM and properly zero-pad', () => {
    // 5 January 2026, 07:05
    const fixedDate = new Date(2026, 0, 5, 7, 5, 0);
    const formatted = formatWatchDateTime(fixedDate.getTime());
    assert.strictEqual(formatted, '05/01/2026 alle 07:05');
  });

  it('should verify HistoryScreen integrates date/time badge, single line title, and focus refresh', () => {
    const historyPath = path.resolve(process.cwd(), 'src/screens/history/index.tsx');
    assert.ok(fs.existsSync(historyPath), 'history/index.tsx must exist');
    const content = fs.readFileSync(historyPath, 'utf8');

    assert.ok(
      content.includes('formatWatchDateTime'),
      'HistoryScreen must use formatWatchDateTime helper to display watch timestamp',
    );
    assert.ok(
      content.includes('adjustsFontSizeToFit'),
      'HistoryScreen title must specify adjustsFontSizeToFit to prevent clipping',
    );
    assert.ok(
      content.includes('getHistoryRetentionDays'),
      'HistoryScreen must bind retention subtitle to AppStorage.getHistoryRetentionDays()',
    );
    assert.ok(
      content.includes('useIsFocused'),
      'HistoryScreen must use useIsFocused to refresh data when screen gains focus',
    );
  });
});
