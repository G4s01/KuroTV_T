import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  cleanSynopsis,
  extractAniListId,
  extractBackgroundUrl,
  extractMalId,
  extractSlugFromUrl,
  resolveUrl,
  sanitizeText,
  sanitizeTitleForSearch,
  unescapeHtml,
} from '../src/services/scraper/utils';

describe('Scraper Utilities', () => {
  describe('unescapeHtml & sanitizeText', () => {
    it('should decode named HTML entities', () => {
      const raw = 'Attack on Titan &amp; Demon Slayer &quot;Kimetsu no Yaiba&quot; &#039;Arc&#039;';
      const result = unescapeHtml(raw);
      assert.strictEqual(result, 'Attack on Titan & Demon Slayer "Kimetsu no Yaiba" \'Arc\'');
    });

    it('should decode decimal and hexadecimal entities', () => {
      const raw = '&#65;&#66;&#67; &#x44;&#x45;&#x46;';
      const result = unescapeHtml(raw);
      assert.strictEqual(result, 'ABC DEF');
    });

    it('should strip unprintable control characters and collapse whitespace', () => {
      const raw = '  Solo \u0000\u0007  Leveling   \t\t Season   2  ';
      const result = sanitizeText(raw);
      assert.strictEqual(result, 'Solo Leveling Season 2');
    });
  });

  describe('cleanSynopsis', () => {
    it('should convert br and p tags to newlines and strip HTML', () => {
      const raw = '<p>Prima riga.<br>Seconda riga.</p><p>Terzo paragrafo.</p>';
      const cleaned = cleanSynopsis(raw);
      assert.ok(cleaned.includes('Prima riga.\nSeconda riga.'));
      assert.ok(cleaned.includes('Terzo paragrafo.'));
      assert.ok(!cleaned.includes('<'));
    });

    it('should strip typical AnimeWorld disclaimer suffixes', () => {
      const raw = 'Una grande avventura fantasy.\n\nTrama tratta da AnimeClick';
      const cleaned = cleanSynopsis(raw);
      assert.strictEqual(cleaned, 'Una grande avventura fantasy.');
    });

    it('should return default text if synopsis is empty', () => {
      assert.strictEqual(cleanSynopsis(''), 'Nessuna sinossi disponibile.');
      assert.strictEqual(cleanSynopsis(null), 'Nessuna sinossi disponibile.');
    });
  });

  describe('extractBackgroundUrl', () => {
    it('should extract URL from standard style background-image url', () => {
      const style = 'background-image: url("https://img.animeworld.so/backdrop/solo.jpg");';
      assert.strictEqual(
        extractBackgroundUrl(style),
        'https://img.animeworld.so/backdrop/solo.jpg'
      );
    });

    it('should extract single-quoted and unquoted URLs', () => {
      const style1 = "background: url('https://img.animeworld.so/backdrop/frieren.png');";
      const style2 = 'background: url(https://img.animeworld.so/backdrop/jujutsu.webp);';
      assert.strictEqual(
        extractBackgroundUrl(style1),
        'https://img.animeworld.so/backdrop/frieren.png'
      );
      assert.strictEqual(
        extractBackgroundUrl(style2),
        'https://img.animeworld.so/backdrop/jujutsu.webp'
      );
    });

    it('should normalize protocol-relative URLs', () => {
      const style = 'background: url(//cdn.animeworld.so/image.jpg);';
      assert.strictEqual(
        extractBackgroundUrl(style),
        'https://cdn.animeworld.so/image.jpg'
      );
    });
  });

  describe('sanitizeTitleForSearch', () => {
    it('should strip Italian audio tags for AniList search', () => {
      assert.strictEqual(
        sanitizeTitleForSearch('Solo Leveling (ITA)'),
        'Solo Leveling'
      );
      assert.strictEqual(
        sanitizeTitleForSearch('Frieren: Oltre la Fine del Viaggio (SUB ITA)'),
        'Frieren: Oltre la Fine del Viaggio'
      );
      assert.strictEqual(
        sanitizeTitleForSearch('Chainsaw Man [ITA]'),
        'Chainsaw Man'
      );
      assert.strictEqual(
        sanitizeTitleForSearch('Bleach: Thousand-Year Blood War (Doppiato)'),
        'Bleach: Thousand-Year Blood War'
      );
      assert.strictEqual(
        sanitizeTitleForSearch('Attack on Titan [SUB-ITA]'),
        'Attack on Titan'
      );
      assert.strictEqual(
        sanitizeTitleForSearch('KonoSuba (Serie Doppiata)'),
        'KonoSuba'
      );
    });

    it('should strip format tags', () => {
      assert.strictEqual(
        sanitizeTitleForSearch('Jujutsu Kaisen 0 (Movie)'),
        'Jujutsu Kaisen 0'
      );
      assert.strictEqual(
        sanitizeTitleForSearch('Fate/stay night (Special)'),
        'Fate/stay night'
      );
    });
  });

  describe('URL and ID extractors', () => {
    it('should extract AniList ID from link', () => {
      const url = 'https://anilist.co/anime/151807/Solo-Leveling/';
      assert.strictEqual(extractAniListId(url), 151807);
      assert.strictEqual(extractAniListId(undefined), undefined);
    });

    it('should extract MAL ID from link', () => {
      const url = 'https://myanimelist.net/anime/52299/Ore_dake_Level_Up_na_Ken';
      assert.strictEqual(extractMalId(url), 52299);
      assert.strictEqual(extractMalId('invalid'), undefined);
    });

    it('should extract slug from URL and handle trailing episode numbers', () => {
      assert.strictEqual(
        extractSlugFromUrl('https://www.animeworld.so/play/solo-leveling.123'),
        'solo-leveling.123'
      );
      assert.strictEqual(
        extractSlugFromUrl('/play/frieren.456?server=9'),
        'frieren.456'
      );
      // Trailing episode number e.g. /play/anime-title.abc/1
      assert.strictEqual(
        extractSlugFromUrl('https://www.animeworld.so/play/solo-leveling.123/1'),
        'solo-leveling.123'
      );
      assert.strictEqual(
        extractSlugFromUrl('/play/frieren.456/ep-12'),
        'frieren.456'
      );
      // Alphanumeric episode hash e.g. /play/tokyo-revengers.../5gG6TI7Lgq
      assert.strictEqual(
        extractSlugFromUrl(
          'https://www.animeworld.so/play/tokyo-revengers-war-of-the-three-titan-arc-ita.QrTnb/5gG6TI7Lgq',
        ),
        'tokyo-revengers-war-of-the-three-titan-arc-ita.QrTnb',
      );
      assert.strictEqual(
        extractSlugFromUrl('/anime/chainsaw-man.cm12'),
        'chainsaw-man.cm12',
      );
    });

    it('should resolve relative URLs against base URL', () => {
      assert.strictEqual(
        resolveUrl('/play/solo-leveling', 'https://www.animeworld.so'),
        'https://www.animeworld.so/play/solo-leveling'
      );
      assert.strictEqual(
        resolveUrl('https://other.com/video.mp4', 'https://www.animeworld.so'),
        'https://other.com/video.mp4'
      );
      assert.strictEqual(
        resolveUrl('//cdn.example.com/asset.png', 'https://www.animeworld.so'),
        'https://cdn.example.com/asset.png'
      );
    });
  });
});
