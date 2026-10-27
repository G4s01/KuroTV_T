import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parseDetailPage } from '../src/services/scraper/parsers/detail.parser';

const MOCK_DETAIL_HTML = `
<!DOCTYPE html>
<html>
<head>
  <meta id="csrf-token" content="mock-csrf-token-123" />
</head>
<body>
  <div id="main">
    <div class="widget info">
      <div class="row">
        <div id="thumbnail-watch" class="col-md-3">
          <img src="https://img.animeworld.so/poster/solo-leveling.jpg" alt="Solo Leveling" />
        </div>
        <div class="info col-md-9">
          <h2 class="title">Solo Leveling</h2>
          <div class="desc">
            Dieci anni fa, dopo che i "Gate" hanno collegato il mondo reale con quello dei mostri,
            alcune persone ordinarie hanno ricevuto poteri magici.
            <br>
            Trama tratta da AnimeClick
          </div>
          <div class="row">
            <dl>
              <dt>Categoria:</dt>
              <dd>TV</dd>
              <dt>Audio:</dt>
              <dd><a href="/filter?audio=jap">Giapponese</a></dd>
              <dt>Data di rilascio:</dt>
              <dd>07 Gennaio 2024</dd>
              <dt>Stagione:</dt>
              <dd><a href="/filter?season=winter">Inverno 2024</a></dd>
              <dt>Studio:</dt>
              <dd><a href="/studio/a1-pictures">A-1 Pictures</a></dd>
              <dt>Genere:</dt>
              <dd>
                <a href="/genre/1">Azione</a>,
                <a href="/genre/9">Fantasy</a>,
                <a href="/genre/38">Superpoteri</a>
              </dd>
              <dt>Voto:</dt>
              <dd>8.50</dd>
              <dt>Durata:</dt>
              <dd>24 min</dd>
              <dt>Episodi:</dt>
              <dd>12</dd>
              <dt>Stato:</dt>
              <dd><a href="/filter?status=2">Finito</a></dd>
              <dt>Visualizzazioni:</dt>
              <dd>254.300</dd>
            </dl>
          </div>
          <div class="actions">
            <a id="anilist-button" href="https://anilist.co/anime/151807/Solo-Leveling/" target="_blank">AniList</a>
            <a id="mal-button" href="https://myanimelist.net/anime/52299/Ore_dake_Level_Up_na_Ken" target="_blank">MAL</a>
            <span id="next-episode" data-calendar-date="2025-01-04" data-calendar-time="18:00"></span>
            <span id="loveButton" data-id="aw-anime-999"></span>
          </div>
        </div>
      </div>
    </div>

    <!-- Servers & Episodes -->
    <div class="servers-tabs">
      <!-- Server 9: AnimeWorld Server -->
      <div class="server" data-name="9">
        <span class="server-title">AnimeWorld</span>
        <div class="episodes">
          <a data-id="ep-aw-1" data-episode-id="comm-1" href="/play/solo-leveling.abc/ep-1">1</a>
          <a data-id="ep-aw-2" data-episode-id="comm-2" href="/play/solo-leveling.abc/ep-2">2</a>
          <a data-id="ep-aw-12" data-episode-id="comm-12" href="/play/solo-leveling.abc/ep-12">12</a>
        </div>
      </div>

      <!-- Server 8: Streamtape -->
      <div class="server" data-name="8">
        <span class="server-title">Streamtape</span>
        <div class="episodes">
          <a data-id="ep-st-1" data-episode-id="comm-st-1" href="/play/solo-leveling.abc/st-1">1</a>
          <a data-id="ep-st-2" data-episode-id="comm-st-2" href="/play/solo-leveling.abc/st-2">2</a>
        </div>
      </div>
    </div>

    <!-- Related & Similar -->
    <div class="related">
      <div class="item">
        <a class="name" href="/play/solo-leveling-s2.xyz">Solo Leveling Season 2</a>
        <img src="https://img.animeworld.so/poster/sl-s2.jpg" />
      </div>
    </div>
    <div class="film-list">
      <div class="item">
        <a class="name" href="/play/the-beginning-after-the-end.tbate">The Beginning After The End</a>
        <img src="https://img.animeworld.so/poster/tbate.jpg" />
      </div>
    </div>
  </div>
</body>
</html>
`;

describe('Detail Page Parser', () => {
  it('should parse metadata, title, poster, and cleaned synopsis', () => {
    const detail = parseDetailPage(
      MOCK_DETAIL_HTML,
      'https://www.animeworld.so/play/solo-leveling.abc',
      'https://www.animeworld.so'
    );

    assert.strictEqual(detail.title, 'Solo Leveling');
    assert.strictEqual(detail.id, 'solo-leveling.abc');
    assert.strictEqual(detail.thumbnail, 'https://img.animeworld.so/poster/solo-leveling.jpg');
    assert.ok(detail.synopsis?.includes('Dieci anni fa, dopo che i "Gate" hanno collegato'));
    assert.ok(!detail.synopsis?.includes('Trama tratta da'));

    // Metadata
    assert.strictEqual(detail.category, 'TV');
    assert.strictEqual(detail.audio, 'Giapponese');
    assert.strictEqual(detail.releaseDate, '07 Gennaio 2024');
    assert.strictEqual(detail.releaseYear, 2024);
    assert.strictEqual(detail.season, 'Inverno 2024');
    assert.strictEqual(detail.studio, 'A-1 Pictures');
    assert.deepStrictEqual(detail.genres, ['Azione', 'Fantasy', 'Superpoteri']);
    assert.strictEqual(detail.rating, '8.50');
    assert.strictEqual(detail.duration, '24 min');
    assert.strictEqual(detail.totalEpisodes, 12);
    assert.strictEqual(detail.status, 'Finito');
    assert.strictEqual(detail.views, '254.300');
  });

  it('should extract AniList and MyAnimeList links and IDs', () => {
    const detail = parseDetailPage(
      MOCK_DETAIL_HTML,
      'https://www.animeworld.so/play/solo-leveling.abc',
      'https://www.animeworld.so'
    );

    assert.strictEqual(detail.anilistId, 151807);
    assert.strictEqual(detail.anilistLink, 'https://anilist.co/anime/151807/Solo-Leveling/');
    assert.strictEqual(detail.malId, 52299);
    assert.strictEqual(
      detail.myanimelistLink,
      'https://myanimelist.net/anime/52299/Ore_dake_Level_Up_na_Ken'
    );
  });

  it('should parse next episode and comment tokens', () => {
    const detail = parseDetailPage(
      MOCK_DETAIL_HTML,
      'https://www.animeworld.so/play/solo-leveling.abc',
      'https://www.animeworld.so'
    );

    assert.strictEqual(detail.nextEpisode, '2025-01-04 18:00');
    assert.strictEqual(detail.commentInfo?.token, 'mock-csrf-token-123');
    assert.strictEqual(detail.commentInfo?.commentId, 'aw-anime-999');
  });

  it('should prioritize Server 9 (AnimeWorld) and parse episodes correctly', () => {
    const detail = parseDetailPage(
      MOCK_DETAIL_HTML,
      'https://www.animeworld.so/play/solo-leveling.abc',
      'https://www.animeworld.so'
    );

    assert.strictEqual(detail.servers?.length, 2);
    assert.strictEqual(detail.servers?.[0].id, '9');
    assert.strictEqual(detail.servers?.[0].name, 'AnimeWorld Server');
    assert.strictEqual(detail.servers?.[0].episodes?.length, 3);

    // Server 8 (Streamtape) episodes should also be preserved
    assert.strictEqual(detail.servers?.[1].id, '8');
    assert.strictEqual(detail.servers?.[1].name, 'Streamtape');
    assert.strictEqual(detail.servers?.[1].episodes?.length, 2);
    assert.strictEqual(detail.servers?.[1].episodes?.[0].dataId, 'ep-st-1');

    // ServerList should match servers
    assert.strictEqual(detail.serverList?.length, 2);

    // Primary episodes should come from server 9
    assert.strictEqual(detail.episodes.length, 3);
    assert.strictEqual(detail.episodes[0].number, 1);
    assert.strictEqual(detail.episodes[0].dataId, 'ep-aw-1');
    assert.strictEqual(detail.episodes[0].commentId, 'comm-1');
    assert.strictEqual(
      detail.episodes[0].referer,
      'https://www.animeworld.so/play/solo-leveling.abc/ep-1'
    );
    assert.strictEqual(detail.episodes[0].isFinal, false);

    // Each episode should link all servers where it is available
    assert.strictEqual(detail.episodes[0].servers?.length, 2);
    assert.strictEqual(detail.episodes[0].servers?.[0].id, '9');
    assert.strictEqual(detail.episodes[0].servers?.[0].dataId, 'ep-aw-1');
    assert.strictEqual(detail.episodes[0].servers?.[1].id, '8');
    assert.strictEqual(detail.episodes[0].servers?.[1].dataId, 'ep-st-1');

    // Episode 12 is final because totalEpisodes is 12
    assert.strictEqual(detail.episodes[2].number, 12);
    assert.strictEqual(detail.episodes[2].isFinal, true);
  });

  it('should parse asymmetric DT/DD lists and data-id on external buttons', () => {
    const html = `
      <div class="widget info">
        <h1 class="title">Frieren</h1>
        <dl>
          <dt>Categoria:</dt><dd>TV</dd>
          <dt>Studio:</dt><dd><a href="/studio/madhouse">Madhouse</a></dd>
          <dt>Voto:</dt><dd>9.10</dd>
          <!-- Missing duration dt, extra dd -->
          <dd>Extra text</dd>
        </dl>
        <button id="anilist-button" data-id="154587">AniList Button</button>
        <button id="mal-button" data-id="52991">MAL Button</button>
      </div>
    `;

    const detail = parseDetailPage(html, '/play/frieren', 'https://www.animeworld.so');
    assert.strictEqual(detail.title, 'Frieren');
    assert.strictEqual(detail.category, 'TV');
    assert.strictEqual(detail.studio, 'Madhouse');
    assert.strictEqual(detail.rating, '9.10');
    assert.strictEqual(detail.anilistId, 154587);
    assert.strictEqual(detail.malId, 52991);
  });

  it('should parse related and similar anime', () => {
    const detail = parseDetailPage(
      MOCK_DETAIL_HTML,
      'https://www.animeworld.so/play/solo-leveling.abc',
      'https://www.animeworld.so'
    );

    assert.strictEqual(detail.related?.length, 1);
    assert.strictEqual(detail.related?.[0].title, 'Solo Leveling Season 2');

    assert.strictEqual(detail.similar?.length, 1);
    assert.strictEqual(detail.similar?.[0].title, 'The Beginning After The End');
  });

  it('should preserve URL slug as primary anime identifier even when #animeId data-id exists', () => {
    const htmlWithNumericId = `
      <div id="main">
        <span id="animeId" data-id="98765"></span>
        <h1 class="title">Sousou no Frieren</h1>
      </div>
    `;

    const detail = parseDetailPage(
      htmlWithNumericId,
      'https://www.animeworld.so/play/sousou-no-frieren.xyz123',
      'https://www.animeworld.so',
    );

    // slugFromUrl must take precedence over #animeId data-id
    assert.strictEqual(detail.id, 'sousou-no-frieren.xyz123');
    assert.strictEqual(detail.title, 'Sousou no Frieren');
  });

  it('should fallback to #animeId data-id if URL has no slug', () => {
    const htmlWithNumericId = `
      <div id="main">
        <span id="animeId" data-id="98765"></span>
        <h1 class="title">Sousou no Frieren</h1>
      </div>
    `;

    const detail = parseDetailPage(
      htmlWithNumericId,
      '',
      'https://www.animeworld.so',
    );

    assert.strictEqual(detail.id, '98765');
  });
});
