/* eslint-disable import/no-named-as-default-member */
import axios from 'axios';
import * as cheerio from 'cheerio';
import { AnimeDetail, AnimeItem, Episode, SearchFilter } from '@/types';

const BASE_URL = 'https://www.animeworld.so';

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 12; Android TV Build/STT1.210901.001) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Safari/537.36',
    'Accept-Language': 'it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7',
  },
  timeout: 10000,
});

export const AnimeWorldScraper = {
  async getLatestEpisodes(page = 1): Promise<AnimeItem[]> {
    try {
      const response = await client.get(`/updated?page=${page}`);
      const $ = cheerio.load(response.data);
      const items: AnimeItem[] = [];

      $('.film-list .film-item, .items .item').each((_, el) => {
        const title = $(el).find('.name, .title').text().trim();
        const link = $(el).find('a').attr('href') || '';
        const thumbnail = $(el).find('img').attr('src') || $(el).find('img').attr('data-src') || '';
        const id = link.split('/').filter(Boolean).pop() || '';

        if (title && link) {
          items.push({
            id,
            title,
            thumbnail,
            link,
            genres: [],
          });
        }
      });

      return items;
    } catch (error) {
      console.warn('[AnimeWorldScraper] getLatestEpisodes error:', error);
      return [];
    }
  },

  async searchAnime(filter: SearchFilter): Promise<AnimeItem[]> {
    try {
      const params = new URLSearchParams();
      if (filter.query) params.append('keyword', filter.query);
      if (filter.page) params.append('page', String(filter.page));

      const response = await client.get(`/filter?${params.toString()}`);
      const $ = cheerio.load(response.data);
      const results: AnimeItem[] = [];

      $('.film-list .film-item, .items .item').each((_, el) => {
        const title = $(el).find('.name, .title').text().trim();
        const link = $(el).find('a').attr('href') || '';
        const thumbnail = $(el).find('img').attr('src') || '';
        const id = link.split('/').filter(Boolean).pop() || '';

        if (title && link) {
          results.push({
            id,
            title,
            thumbnail,
            link,
            genres: [],
          });
        }
      });

      return results;
    } catch (error) {
      console.warn('[AnimeWorldScraper] searchAnime error:', error);
      return [];
    }
  },

  async getAnimeDetail(animeId: string): Promise<AnimeDetail | null> {
    try {
      const response = await client.get(`/play/${animeId}`);
      const $ = cheerio.load(response.data);

      const title = $('.anime-title, .title').first().text().trim();
      const synopsis = $('.desc, .synopsis').text().trim();
      const thumbnail = $('.poster img').attr('src') || '';

      const episodes: Episode[] = [];
      $('.episodes-list .episode, .servers .ep').each((i, el) => {
        const epNumber = Number($(el).attr('data-episode') || i + 1);
        const epId = $(el).attr('data-id') || `${animeId}-ep-${epNumber}`;
        episodes.push({
          id: epId,
          number: epNumber,
          title: `Episodio ${epNumber}`,
        });
      });

      return {
        id: animeId,
        title,
        thumbnail,
        synopsis,
        link: `/play/${animeId}`,
        genres: [],
        episodes,
      };
    } catch (error) {
      console.warn('[AnimeWorldScraper] getAnimeDetail error:', error);
      return null;
    }
  },
};

