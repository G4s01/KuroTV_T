import { describe, it } from 'node:test';
import assert from 'node:assert';
import { AnimeWorldScraperService } from '../src/services/scraper/animeworld-scraper';
import { HttpClient } from '../src/services/scraper/http-client';
import type { AxiosResponse } from 'axios';

describe('AnimeWorldScraperService', () => {
  it('should support dynamic TLD configuration', () => {
    const scraper = new AnimeWorldScraperService();

    assert.strictEqual(scraper.getTld(), 'so');
    assert.strictEqual(scraper.getBaseUrl(), 'https://www.animeworld.so');

    scraper.setTld('ac');
    assert.strictEqual(scraper.getTld(), 'ac');
    assert.strictEqual(scraper.getBaseUrl(), 'https://www.animeworld.ac');

    scraper.setBaseUrl('https://www.animeworld.tv');
    assert.strictEqual(scraper.getBaseUrl(), 'https://www.animeworld.tv');
    assert.strictEqual(scraper.getTld(), 'tv');

    // Reset back to so
    scraper.setTld('so');
  });

  it('should fetch and parse home page through scraper', async () => {
    const client = new HttpClient();
    client.getPage = async () => `
      <div id="swiper-container">
        <div class="items swiper-wrapper">
          <div class="item swiper-slide" style="background-image: url('https://img.animeworld.so/backdrop/frieren.jpg');">
            <a class="name" href="/play/frieren.123">Frieren</a>
          </div>
        </div>
      </div>
    `;

    const scraper = new AnimeWorldScraperService(client);
    const home = await scraper.getHomePage();

    assert.strictEqual(home.sliders.length, 1);
    assert.strictEqual(home.sliders[0].title, 'Frieren');
    assert.strictEqual(home.sliders[0].thumbnail, 'https://img.animeworld.so/backdrop/frieren.jpg');
  });

  it('should fetch and parse search results through /filter? endpoint for full multi-page support', async () => {
    const client = new HttpClient();
    const requestedUrls: string[] = [];
    client.getPage = async (url) => {
      requestedUrls.push(url);
      return `
        <div class="film-list">
          <div class="item">
            <a class="name" href="/play/solo-leveling.abc">Solo Leveling</a>
            <img src="https://img.animeworld.so/poster/sl.jpg" />
          </div>
        </div>
        <div class="paging-wrapper">
          <input id="page-input" placeholder="1" value="" />
          <span class="total">3</span>
        </div>
      `;
    };

    const scraper = new AnimeWorldScraperService(client);
    const result = await scraper.searchAnime('Solo Leveling');

    assert.strictEqual(result.items.length, 1);
    assert.strictEqual(result.items[0].title, 'Solo Leveling');
    assert.strictEqual(result.items[0].id, 'solo-leveling.abc');
    assert.strictEqual(result.totalPages, 3);
    assert.strictEqual(result.currentPage, 1);
    assert.ok(
      requestedUrls[0].includes('/filter?keyword=Solo+Leveling'),
      `String search must route through /filter? instead of /search? cap (got ${requestedUrls[0]})`,
    );

    const page2 = await scraper.searchAnime({ query: 'Solo Leveling', page: 2 });
    assert.strictEqual(page2.currentPage, 2);
    assert.ok(requestedUrls[1].includes('/filter?keyword=Solo+Leveling&page=2'));
  });

  it('should forward AbortSignal to httpClient.getPage in searchAnime', async () => {
    const client = new HttpClient();
    let receivedSignal: AbortSignal | undefined;

    client.getPage = async (_url, _params, signal) => {
      receivedSignal = signal;
      if (signal?.aborted) {
        const error = new Error('canceled');
        error.name = 'CanceledError';
        throw error;
      }
      return '<div class="film-list"></div>';
    };

    const scraper = new AnimeWorldScraperService(client);
    const controller = new AbortController();
    await scraper.searchAnime('Naruto', controller.signal);

    assert.ok(receivedSignal);
    assert.strictEqual(receivedSignal, controller.signal);

    // Verify cancellation behavior
    controller.abort();
    await assert.rejects(
      async () => {
        await scraper.searchAnime('Naruto', controller.signal);
      },
      (err: any) => err.name === 'CanceledError'
    );
  });

  it('should fetch and parse detail through scraper', async () => {
    const client = new HttpClient();
    client.getPage = async () => `
      <div id="main">
        <div class="widget info">
          <div id="thumbnail-watch"><img src="https://img.animeworld.so/sl.jpg" /></div>
          <h2 class="title">Solo Leveling</h2>
          <div class="desc">Storia di Sung Jinwoo.</div>
          <dl>
            <dt>Categoria:</dt><dd>TV</dd>
            <dt>Audio:</dt><dd>Giapponese</dd>
          </dl>
          <a id="anilist-button" href="https://anilist.co/anime/151807">AniList</a>
          <div class="server" data-name="9">
            <a data-id="101" data-episode-id="501" href="/play/sl.abc/ep-1">1</a>
          </div>
        </div>
      </div>
    `;

    const scraper = new AnimeWorldScraperService(client);
    const detail = await scraper.getAnimeDetail('solo-leveling.abc');

    assert.ok(detail);
    assert.strictEqual(detail.title, 'Solo Leveling');
    assert.strictEqual(detail.category, 'TV');
    assert.strictEqual(detail.anilistId, 151807);
    assert.strictEqual(detail.episodes.length, 1);
    assert.strictEqual(detail.episodes[0].dataId, '101');
  });

  it('should throw an error in getAnimeDetail when network request fails instead of returning null', async () => {
    const client = new HttpClient();
    client.getPage = async () => {
      throw new Error('Network 404 Not Found');
    };

    const scraper = new AnimeWorldScraperService(client);
    await assert.rejects(
      async () => {
        await scraper.getAnimeDetail('missing-anime-slug');
      },
      {
        name: 'Error',
        message: /Network 404 Not Found/,
      },
    );
  });

  it('should throw an error in getAnimeDetail when animeIdOrUrl is empty', async () => {
    const client = new HttpClient();
    const scraper = new AnimeWorldScraperService(client);
    await assert.rejects(
      async () => {
        await scraper.getAnimeDetail('');
      },
      {
        name: 'Error',
        message: /animeIdOrUrl is required/,
      },
    );
  });

  it('should resolve episode video with priority Server 9', async () => {
    const client = new HttpClient();
    client.get = async <T = unknown>() => {
      return {
        data: {
          grabber: 'link=https://content.animeworld.so/stream/ep1.mp4',
        },
      } as AxiosResponse<T>;
    };

    const scraper = new AnimeWorldScraperService(client);
    const video = await scraper.resolveEpisodeVideo({
      id: 'ep-1',
      number: 1,
      dataId: '101',
      referer: 'https://www.animeworld.so/play/sl.abc/ep-1',
    });

    assert.ok(video);
    assert.strictEqual(video.format, 'mp4');
    assert.strictEqual(video.url, 'https://content.animeworld.so/stream/ep1.mp4');
    assert.strictEqual(video.serverName, 'AnimeWorld Server');
    assert.strictEqual(video.serverId, '9');
  });

  it('should resolve episode video with requested server (Server 8) using server-specific dataId', async () => {
    const client = new HttpClient();
    let requestedApiId = '';

    client.get = async <T = unknown>(url: string) => {
      requestedApiId = url.split('id=').pop() || '';
      return {
        data: {
          grabber: 'https://streamtape.com/e/token123',
        },
      } as AxiosResponse<T>;
    };

    client.getPage = async () => `
      <script>
        document.getElementById('robotlink').innerHTML = '//streamtape.com/get_video?id=token123' + ('&stream=1').substring(4);
      </script>
    `;

    const scraper = new AnimeWorldScraperService(client);
    const video = await scraper.resolveEpisodeVideo(
      {
        id: 'ep-1',
        number: 1,
        dataId: '101', // Server 9 ID
        servers: [
          { id: '9', name: 'AnimeWorld', dataId: '101' },
          { id: '8', name: 'Streamtape', dataId: '202' },
        ],
      },
      '8' // explicitly requesting server 8
    );

    // Must have used Server 8's dataId (202), not Server 9's (101)
    assert.strictEqual(requestedApiId, '202');
    assert.ok(video);
    assert.strictEqual(video.serverName, 'Streamtape');
    assert.strictEqual(video.serverId, '8');
    assert.strictEqual(video.url, 'https://streamtape.com/get_video?id=token123&stream=1');
  });

  it('should fall back to alternative server if preferred server resolution fails', async () => {
    const client = new HttpClient();
    let attemptCount = 0;

    client.get = async <T = unknown>(url: string) => {
      attemptCount++;
      if (url.includes('id=101')) {
        // Server 9 fails with empty grabber
        return { data: { grabber: '' } } as AxiosResponse<T>;
      }
      // Server 6 succeeds
      return { data: { grabber: 'https://server2.cdn.so/stream.mp4' } } as AxiosResponse<T>;
    };

    const scraper = new AnimeWorldScraperService(client);
    const video = await scraper.resolveEpisodeVideo({
      id: 'ep-1',
      number: 1,
      dataId: '101',
      servers: [
        { id: '9', name: 'AnimeWorld', dataId: '101' },
        { id: '6', name: 'Server 2', dataId: '601' },
      ],
    });

    assert.ok(video);
    assert.strictEqual(attemptCount, 2);
    assert.strictEqual(video.serverName, 'Server 2');
    assert.strictEqual(video.serverId, '6');
    assert.strictEqual(video.url, 'https://server2.cdn.so/stream.mp4');
  });
});
