import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  cleanGrabberUrl,
  parseHlsMasterPlaylist,
  resolveVideoSource,
} from '../src/services/scraper/parsers/video.parser';
import { HttpClient } from '../src/services/scraper/http-client';
import type { Episode } from '../src/types/anime';

const MOCK_MASTER_PLAYLIST = `
#EXTM3U
#EXT-X-VERSION:3
#EXT-X-STREAM-INF:BANDWIDTH=4500000,RESOLUTION=1920x1080,NAME="1080p"
./1080p/index_1080p.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2500000,RESOLUTION=1280x720,NAME="720p"
./720p/index_720p.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=1200000,RESOLUTION=854x480,NAME="480p"
./480p/index_480p.m3u8
`;

describe('Video Parser', () => {
  describe('cleanGrabberUrl', () => {
    it('should strip link= prefix and normalize slashes', () => {
      const raw = '/raw/link=https://content.animeworld.so//streams///video.mp4';
      assert.strictEqual(
        cleanGrabberUrl(raw),
        'https://content.animeworld.so/streams/video.mp4'
      );
    });

    it('should decode encoded URLs without corrupting tokens in query parameters', () => {
      const encoded = 'link=https%3A%2F%2Fstorage.animeworld.so%2Fvideo%2Fep1.mp4';
      assert.strictEqual(
        cleanGrabberUrl(encoded),
        'https://storage.animeworld.so/video/ep1.mp4'
      );

      // Query tokens with %2F or // must NOT be corrupted
      const signedUrl = 'link=https://content.animeworld.so/video.mp4?token=sig%2Fhash123&path=a//b';
      assert.strictEqual(
        cleanGrabberUrl(signedUrl),
        'https://content.animeworld.so/video.mp4?token=sig%2Fhash123&path=a//b'
      );
    });

    it('should normalize protocol-relative URLs', () => {
      const protoRelative = '//cdn.animeworld.so/stream/video.mp4';
      assert.strictEqual(
        cleanGrabberUrl(protoRelative),
        'https://cdn.animeworld.so/stream/video.mp4'
      );
    });
  });

  describe('parseHlsMasterPlaylist', () => {
    it('should parse resolutions and resolve absolute stream paths', () => {
      const masterUrl = 'https://stream.animeworld.so/hls/anime123/playlist.m3u8';
      const qualities = parseHlsMasterPlaylist(MOCK_MASTER_PLAYLIST, masterUrl);

      assert.strictEqual(qualities.length, 3);
      assert.strictEqual(qualities[0].quality, '1080p');
      assert.strictEqual(
        qualities[0].url,
        'https://stream.animeworld.so/hls/anime123/1080p/index_1080p.m3u8'
      );

      assert.strictEqual(qualities[1].quality, '720p');
      assert.strictEqual(
        qualities[1].url,
        'https://stream.animeworld.so/hls/anime123/720p/index_720p.m3u8'
      );

      assert.strictEqual(qualities[2].quality, '480p');
      assert.strictEqual(
        qualities[2].url,
        'https://stream.animeworld.so/hls/anime123/480p/index_480p.m3u8'
      );
    });

    it('should resolve root-relative and relative URIs without leading dot-slash', () => {
      const customPlaylist = `
        #EXTM3U
        #EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080
        /root/streams/1080p.m3u8
        #EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=1280x720
        relative/720p.m3u8
      `;
      const masterUrl = 'https://stream.animeworld.so/hls/anime123/playlist.m3u8';
      const qualities = parseHlsMasterPlaylist(customPlaylist, masterUrl);

      assert.strictEqual(qualities.length, 2);
      assert.strictEqual(qualities[0].quality, '1080p');
      assert.strictEqual(qualities[0].url, 'https://stream.animeworld.so/root/streams/1080p.m3u8');
      assert.strictEqual(qualities[1].quality, '720p');
      assert.strictEqual(
        qualities[1].url,
        'https://stream.animeworld.so/hls/anime123/relative/720p.m3u8'
      );
    });
  });

  describe('resolveVideoSource', () => {
    const mockEpisode: Episode = {
      id: 'ep-1',
      number: 1,
      title: 'Episodio 1',
      dataId: '1001',
      referer: 'https://www.animeworld.so/play/solo-leveling/ep-1',
    };

    it('should resolve Server 9 direct MP4 video', async () => {
      const httpClient = new HttpClient();
      const result = await resolveVideoSource(
        'link=https://content.animeworld.so/stream/ep1.mp4',
        '9',
        mockEpisode,
        httpClient
      );

      assert.ok(result);
      assert.strictEqual(result.format, 'mp4');
      assert.strictEqual(result.url, 'https://content.animeworld.so/stream/ep1.mp4');
      assert.strictEqual(result.serverName, 'AnimeWorld Server');
      assert.strictEqual(result.serverId, '9');
      assert.strictEqual(result.headers['Referer'], mockEpisode.referer);
    });

    it('should resolve Server 9 HLS master playlist and qualities', async () => {
      const httpClient = new HttpClient();
      // Stub getPage to return mock master playlist
      httpClient.getPage = async () => MOCK_MASTER_PLAYLIST;

      const result = await resolveVideoSource(
        'link=https://content.animeworld.so/stream/playlist.m3u8',
        '9',
        mockEpisode,
        httpClient
      );

      assert.ok(result);
      assert.strictEqual(result.format, 'hls');
      assert.strictEqual(result.url, 'https://content.animeworld.so/stream/playlist.m3u8');
      assert.strictEqual(result.masterUrl, 'https://content.animeworld.so/stream/playlist.m3u8');
      assert.strictEqual(result.qualities?.length, 3);
      assert.strictEqual(result.qualities?.[0].quality, '1080p');
    });

    it('should resolve Streamtape (Server 8) robotlink', async () => {
      const httpClient = new HttpClient();
      httpClient.getPage = async () => `
        <div id="videocontainer">
          <script>
            document.getElementById('robotlink').innerHTML = '//streamtape.com/get_video?id=xyz123' + ('&stream=1&token=abc').substring(4);
          </script>
        </div>
      `;

      const result = await resolveVideoSource(
        'https://streamtape.com/e/xyz123',
        '8',
        mockEpisode,
        httpClient
      );

      assert.ok(result);
      assert.strictEqual(result.format, 'mp4');
      assert.strictEqual(result.serverName, 'Streamtape');
      assert.strictEqual(
        result.url,
        'https://streamtape.com/get_video?id=xyz123&stream=1&token=abc'
      );
    });
  });
});
