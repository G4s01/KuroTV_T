/**
 * KuroTV Android TV — Changelog & Release Notes Constants
 */

export interface ChangelogEntry {
  version: string;
  versionCode: number;
  releaseDate: string;
  title: string;
  highlights: string[];
  releaseNotes?: string;
}

export const CURRENT_CHANGELOG: ChangelogEntry = {
  version: '1.1.4',
  versionCode: 19,
  releaseDate: '2026-12-01',
  title: 'KUROTV ANDROID TV',
  highlights: [
    'ARCHITETTURA IMPOSTAZIONI HUB & SPOKE CON PREVIEW DINAMICHE E SOTTO-PAGINE DEDICATE.',
    'INTEGRAZIONE KUROSYNC PAIRING QR/PIN, CAMBIO PROFILO E MYANIMELIST PASSIVO.',
    'ANISKIP AVANZATO SU TIMELINE, PALINSESTO SETTIMANALE E NAVIGAZIONE D-PAD OTTIMIZZATA.',
  ],
};

export function formatChangelog(entry: ChangelogEntry): string {
  if (entry.releaseNotes && entry.releaseNotes.trim().length > 0) {
    const raw = entry.releaseNotes.trim();
    const nonHeaderLines = raw
      .split('\n')
      .filter((l) => l.trim().length > 0 && !l.trim().startsWith('## ['));
    if (nonHeaderLines.length > 0) {
      return raw.toUpperCase();
    }
  }
  const lines: string[] = [
    `=== ${entry.title} (V${entry.version} BUILD ${entry.versionCode}) ===`,
    `DATA DI RILASCIO: ${entry.releaseDate}`,
    '',
    ...entry.highlights.map((h, i) => `${i + 1}. ${h}`),
  ];
  return lines.join('\n');
}
