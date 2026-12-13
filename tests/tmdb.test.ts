import { describe, it, mock, beforeEach, afterEach } from "node:test";
import assert from "node:assert";
import axios from "axios";
import { AppStorage } from "../src/services/storage";
import {
  TmdbService,
  buildTmdbImageUrl,
  buildTmdbSearchCandidates,
  scoreTmdbSearchResult,
  selectBestTmdbBackdrop,
  stripTmdbSeasonSuffix,
  type TmdbImageItem,
  type TmdbSearchResultItem,
} from "../src/services/tmdb";

describe("TMDB 16:9 Anime Backdrop Service", () => {
  const prevReadToken = process.env.EXPO_PUBLIC_TMDB_READ_ACCESS_TOKEN;
  const prevApiKey = process.env.EXPO_PUBLIC_TMDB_API_KEY;

  beforeEach(() => {
    AppStorage.clearAll();
    process.env.EXPO_PUBLIC_TMDB_READ_ACCESS_TOKEN = "test-tmdb-bearer-token";
    delete process.env.EXPO_PUBLIC_TMDB_API_KEY;
  });

  afterEach(() => {
    mock.restoreAll();
    AppStorage.clearAll();
    if (prevReadToken !== undefined) {
      process.env.EXPO_PUBLIC_TMDB_READ_ACCESS_TOKEN = prevReadToken;
    } else {
      delete process.env.EXPO_PUBLIC_TMDB_READ_ACCESS_TOKEN;
    }
    if (prevApiKey !== undefined) {
      process.env.EXPO_PUBLIC_TMDB_API_KEY = prevApiKey;
    } else {
      delete process.env.EXPO_PUBLIC_TMDB_API_KEY;
    }
  });

  it("should strip season suffixes while preserving numbered titles like Mob Psycho 100", () => {
    assert.strictEqual(
      stripTmdbSeasonSuffix("Solo Leveling 2 (ITA)"),
      "Solo Leveling",
    );
    assert.strictEqual(
      stripTmdbSeasonSuffix("Jujutsu Kaisen 2nd Season"),
      "Jujutsu Kaisen",
    );
    assert.strictEqual(
      stripTmdbSeasonSuffix("Mob Psycho 100"),
      "Mob Psycho 100",
    );
  });

  it("should build prioritized deduplicated search candidates from English, Romaji, and raw titles", () => {
    const candidates = buildTmdbSearchCandidates({
      title: "Frieren - Oltre la fine del viaggio (ITA)",
      englishTitle: "Frieren: Beyond Journey's End",
      romajiTitle: "Sousou no Frieren",
    });

    assert.strictEqual(candidates[0], "Frieren: Beyond Journey's End");
    assert.ok(candidates.includes("Frieren"));
    assert.ok(candidates.includes("Sousou no Frieren"));
    assert.ok(candidates.includes("Frieren - Oltre la fine del viaggio"));
  });

  it("should score anime results accurately and reject non-anime live-action items", () => {
    const liveAction: TmdbSearchResultItem = {
      id: 999,
      media_type: "movie",
      title: "Solo Leveling",
      original_language: "en",
      origin_country: ["US"],
      genre_ids: [28, 18], // Action, Drama (not animation, not Japanese)
      backdrop_path: "/live.jpg",
    };
    assert.strictEqual(
      scoreTmdbSearchResult(liveAction, "Solo Leveling", { year: 2024 }),
      -1,
    );

    const animeSeries: TmdbSearchResultItem = {
      id: 127532,
      media_type: "tv",
      name: "Solo Leveling",
      original_name: "俺だけレベルアップな件",
      original_language: "ja",
      origin_country: ["JP"],
      genre_ids: [16, 10759, 10765],
      backdrop_path: "/solo.jpg",
      first_air_date: "2024-01-07",
      vote_count: 500,
    };
    const score = scoreTmdbSearchResult(animeSeries, "Solo Leveling", {
      year: 2025,
      format: "TV",
    });
    assert.ok(score >= 250, `Expected high anime match score, got ${score}`);
  });

  it("should select textless (iso_639_1: null) 16:9 backdrop over titled backdrops and reject portrait images", () => {
    const images: TmdbImageItem[] = [
      {
        file_path: "/portrait.jpg",
        aspect_ratio: 0.67,
        width: 1000,
        height: 1500,
        iso_639_1: null,
        vote_average: 9.0,
        vote_count: 100,
      },
      {
        file_path: "/titled-en.jpg",
        aspect_ratio: 1.778,
        width: 1920,
        height: 1080,
        iso_639_1: "en",
        vote_average: 8.5,
        vote_count: 50,
      },
      {
        file_path: "/clean-textless.jpg",
        aspect_ratio: 1.778,
        width: 1920,
        height: 1080,
        iso_639_1: null,
        vote_average: 7.5,
        vote_count: 10,
      },
    ];

    assert.strictEqual(
      selectBestTmdbBackdrop(images, "/fallback.jpg"),
      "https://image.tmdb.org/t/p/w1280/clean-textless.jpg",
    );
    assert.strictEqual(
      selectBestTmdbBackdrop([], "/fallback.jpg"),
      "https://image.tmdb.org/t/p/w1280/fallback.jpg",
    );
    assert.strictEqual(buildTmdbImageUrl("/abc.jpg"), "https://image.tmdb.org/t/p/w1280/abc.jpg");
  });

  it("should fetch TMDB images, cache result in AppStorage, and clear via clearCache()", async () => {
    let callCount = 0;
    mock.method(axios, "get", async (url: string, config?: any) => {
      callCount++;
      assert.strictEqual(
        config?.headers?.Authorization,
        "Bearer test-tmdb-bearer-token",
      );

      if (url.includes("/search/tv")) {
        return {
          data: {
            results: [
              {
                id: 209867,
                name: "Frieren: Beyond Journey's End",
                original_language: "ja",
                origin_country: ["JP"],
                genre_ids: [16, 10759, 10765],
                backdrop_path: "/search-fallback.jpg",
                first_air_date: "2023-09-29",
                vote_count: 800,
              },
            ],
          },
        };
      }

      if (url.includes("/tv/209867/images")) {
        return {
          data: {
            backdrops: [
              {
                file_path: "/frieren-clean-16x9.jpg",
                aspect_ratio: 1.778,
                width: 1920,
                height: 1080,
                iso_639_1: null,
                vote_average: 8.8,
                vote_count: 42,
              },
            ],
          },
        };
      }

      throw new Error(`Unexpected URL: ${url}`);
    });

    const first = await TmdbService.fetchAnimeBackdrop({
      title: "Frieren",
      englishTitle: "Frieren: Beyond Journey's End",
      anilistId: 154587,
      year: 2023,
      format: "TV",
    });

    assert.strictEqual(
      first,
      "https://image.tmdb.org/t/p/w1280/frieren-clean-16x9.jpg",
    );
    assert.strictEqual(callCount, 2);

    // Second call must hit MMKV cache without extra HTTP calls
    const second = await TmdbService.fetchAnimeBackdrop({
      title: "Frieren",
      anilistId: 154587,
    });
    assert.strictEqual(second, first);
    assert.strictEqual(callCount, 2);

    // Clearing cache must remove tmdb.backdrop.* entries
    AppStorage.clearCache();
    assert.strictEqual(
      TmdbService.getCachedBackdrop({ title: "Frieren", anilistId: 154587 }),
      null,
    );
  });

  it("should return null gracefully when TMDB credentials are absent", async () => {
    delete process.env.EXPO_PUBLIC_TMDB_READ_ACCESS_TOKEN;
    delete process.env.EXPO_PUBLIC_TMDB_API_KEY;

    const result = await TmdbService.fetchAnimeBackdrop({
      title: "One Piece",
    });
    assert.strictEqual(result, null);
  });
});
