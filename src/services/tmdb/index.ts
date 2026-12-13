import axios from "axios";
import { AppStorage } from "../storage";
import { sanitizeTitleForSearch } from "../scraper/utils";

export const TMDB_API_BASE = "https://api.themoviedb.org/3";
export const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w1280";

const ANIMATION_GENRE_ID = 16;

export interface TmdbSearchResultItem {
  id: number;
  media_type?: "tv" | "movie" | "person" | string;
  name?: string;
  title?: string;
  original_name?: string;
  original_title?: string;
  original_language?: string;
  origin_country?: string[];
  genre_ids?: number[];
  backdrop_path?: string | null;
  first_air_date?: string;
  release_date?: string;
  popularity?: number;
  vote_count?: number;
}

export interface TmdbImageItem {
  file_path: string;
  aspect_ratio?: number;
  width?: number;
  height?: number;
  iso_639_1?: string | null;
  vote_average?: number;
  vote_count?: number;
}

export interface TmdbBackdropLookupParams {
  title?: string | null;
  englishTitle?: string | null;
  romajiTitle?: string | null;
  anilistId?: number | null;
  year?: number | null;
  format?: string | null;
}

interface TmdbAuthConfig {
  headers: Record<string, string>;
  params: Record<string, string>;
}

function getTmdbAuthConfig(): TmdbAuthConfig | null {
  const readToken =
    typeof process !== "undefined"
      ? process.env?.EXPO_PUBLIC_TMDB_READ_ACCESS_TOKEN?.trim()
      : undefined;
  if (readToken) {
    return {
      headers: {
        Authorization: `Bearer ${readToken}`,
        Accept: "application/json",
      },
      params: {},
    };
  }

  const apiKey =
    typeof process !== "undefined"
      ? process.env?.EXPO_PUBLIC_TMDB_API_KEY?.trim()
      : undefined;
  if (apiKey) {
    return {
      headers: {
        Accept: "application/json",
      },
      params: {
        api_key: apiKey,
      },
    };
  }

  return null;
}

export function buildTmdbImageUrl(filePath: string, size = "w1280"): string {
  const clean = filePath.trim();
  if (!clean) return "";
  if (clean.startsWith("http://") || clean.startsWith("https://")) {
    return clean;
  }
  const normalizedPath = clean.startsWith("/") ? clean : `/${clean}`;
  return `https://image.tmdb.org/t/p/${size}${normalizedPath}`;
}

export function stripTmdbSeasonSuffix(rawTitle: string): string {
  let cleaned = sanitizeTitleForSearch(rawTitle);
  cleaned = cleaned
    .replace(/\b\d+(?:st|nd|rd|th)\s+season\b/gi, "")
    .replace(/\b(?:season|stagione|part|parte|cour)\s*(?:\d+|[ivx]+)\b/gi, "")
    .replace(/\s+(?:II|III|IV|V|VI)\s*$/i, "")
    .replace(/\s+[2-9]\s*$/, "")
    .replace(/[\s:\-–—]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned;
}

function normalizeForMatch(value?: string | null): string {
  if (!value) return "";
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildTmdbSearchCandidates(params: {
  title?: string | null;
  englishTitle?: string | null;
  romajiTitle?: string | null;
}): string[] {
  const candidates: string[] = [];
  const seen = new Set<string>();

  const pushCandidate = (raw?: string | null) => {
    if (!raw) return;
    const sanitized = sanitizeTitleForSearch(raw);
    if (!sanitized || sanitized.length < 2) return;
    const key = sanitized.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      candidates.push(sanitized);
    }

    const stripped = stripTmdbSeasonSuffix(sanitized);
    if (stripped && stripped.length >= 2) {
      const strippedKey = stripped.toLowerCase();
      if (!seen.has(strippedKey)) {
        seen.add(strippedKey);
        candidates.push(stripped);
      }
    }

    const baseBeforeDelimiter = sanitized.split(/[:\-–—]/)[0]?.trim();
    if (baseBeforeDelimiter && baseBeforeDelimiter.length >= 4) {
      const delimStripped = stripTmdbSeasonSuffix(baseBeforeDelimiter);
      const delimKey = delimStripped.toLowerCase();
      if (delimStripped.length >= 4 && !seen.has(delimKey)) {
        seen.add(delimKey);
        candidates.push(delimStripped);
      }
    }
  };

  pushCandidate(params.englishTitle);
  pushCandidate(params.romajiTitle);
  pushCandidate(params.title);

  return candidates;
}

export function scoreTmdbSearchResult(
  item: TmdbSearchResultItem,
  query: string,
  options?: { year?: number | null; format?: string | null },
): number {
  if (!item || !item.id || item.media_type === "person") {
    return -1;
  }

  const genres = Array.isArray(item.genre_ids) ? item.genre_ids : [];
  const isAnimation = genres.includes(ANIMATION_GENRE_ID);
  const isJapanese =
    item.original_language === "ja" ||
    (Array.isArray(item.origin_country) && item.origin_country.includes("JP"));

  // Reject non-anime live-action items so unrelated shows/films never hijack anime artwork
  if (!isAnimation && !isJapanese) {
    return -1;
  }

  let score = 0;
  if (isAnimation) score += 60;
  if (isJapanese) score += 50;
  if (item.backdrop_path) score += 25;

  const mediaType =
    item.media_type || (item.first_air_date ? "tv" : item.release_date ? "movie" : "tv");
  const isMovieFormat = options?.format?.toUpperCase() === "MOVIE";
  if (options?.format) {
    if (isMovieFormat && mediaType === "movie") score += 30;
    if (!isMovieFormat && mediaType === "tv") score += 30;
  }

  const normalizedQuery = normalizeForMatch(query);
  const candidateNames = [
    item.name,
    item.title,
    item.original_name,
    item.original_title,
  ]
    .map(normalizeForMatch)
    .filter(Boolean);

  let titleScore = 0;
  if (normalizedQuery) {
    const queryTokens = normalizedQuery.split(" ").filter((t) => t.length > 1);
    for (const candidate of candidateNames) {
      if (candidate === normalizedQuery) {
        titleScore = Math.max(titleScore, 140);
      } else if (
        candidate.startsWith(normalizedQuery) ||
        normalizedQuery.startsWith(candidate)
      ) {
        titleScore = Math.max(titleScore, 90);
      } else if (
        candidate.includes(normalizedQuery) ||
        normalizedQuery.includes(candidate)
      ) {
        titleScore = Math.max(titleScore, 65);
      } else if (queryTokens.length > 0) {
        const candidateTokens = new Set(candidate.split(" "));
        const matchedCount = queryTokens.filter((t) => candidateTokens.has(t)).length;
        const overlap = Math.round((matchedCount / queryTokens.length) * 55);
        titleScore = Math.max(titleScore, overlap);
      }
    }
  }
  score += titleScore;

  if (options?.year && options.year > 1950) {
    const dateStr = item.first_air_date || item.release_date || "";
    const parsedYear = parseInt(dateStr.slice(0, 4), 10);
    if (!Number.isNaN(parsedYear)) {
      if (parsedYear === options.year) {
        score += 25;
      } else if (mediaType === "tv" && parsedYear <= options.year) {
        // Multi-season anime share Season 1's first_air_date on TMDB
        score += 10;
      } else if (Math.abs(parsedYear - options.year) <= 1) {
        score += 12;
      }
    }
  }

  if (item.vote_count && item.vote_count > 0) {
    score += Math.min(15, Math.round(Math.log10(item.vote_count + 1) * 5));
  }

  return score;
}

export function selectBestTmdbBackdrop(
  images: TmdbImageItem[],
  fallbackBackdropPath?: string | null,
): string | null {
  const validImages = (Array.isArray(images) ? images : []).filter((img) => {
    if (!img?.file_path) return false;
    const ratio =
      img.aspect_ratio ||
      (img.width && img.height && img.height > 0 ? img.width / img.height : 1.78);
    return ratio >= 1.35;
  });

  if (validImages.length > 0) {
    let bestImg: TmdbImageItem | null = null;
    let bestScore = -Infinity;

    for (const img of validImages) {
      let score = 0;
      const ratio =
        img.aspect_ratio ||
        (img.width && img.height && img.height > 0 ? img.width / img.height : 1.78);

      // Prefer true 16:9 (1.70..1.85)
      if (ratio >= 1.7 && ratio <= 1.85) {
        score += 120;
      } else if (ratio >= 1.55 && ratio <= 1.95) {
        score += 60;
      }

      // Strongly prefer textless ("No Language") artwork from the TMDB Backdrops section
      if (!img.iso_639_1) {
        score += 160;
      } else if (img.iso_639_1 === "en") {
        score += 40;
      } else if (img.iso_639_1 === "it") {
        score += 35;
      } else if (img.iso_639_1 === "ja") {
        score += 25;
      }

      const width = img.width ?? 0;
      if (width >= 1920) {
        score += 45;
      } else if (width >= 1280) {
        score += 35;
      } else if (width > 0 && width < 1000) {
        score -= 40;
      }

      score += (img.vote_average ?? 0) * 3;
      score += Math.min(20, img.vote_count ?? 0);

      if (score > bestScore) {
        bestScore = score;
        bestImg = img;
      }
    }

    if (bestImg?.file_path) {
      return buildTmdbImageUrl(bestImg.file_path);
    }
  }

  if (fallbackBackdropPath && fallbackBackdropPath.trim()) {
    return buildTmdbImageUrl(fallbackBackdropPath);
  }

  return null;
}

function buildCacheKeys(params: TmdbBackdropLookupParams): string[] {
  const keys: string[] = [];
  if (params.anilistId && params.anilistId > 0) {
    keys.push(`anilist:${params.anilistId}`);
  }
  const primaryTitle = params.englishTitle || params.romajiTitle || params.title;
  const cleanPrimary = primaryTitle ? sanitizeTitleForSearch(primaryTitle).toLowerCase() : "";
  if (cleanPrimary) {
    keys.push(`title:${cleanPrimary}`);
  }
  const cleanRaw = params.title ? sanitizeTitleForSearch(params.title).toLowerCase() : "";
  if (cleanRaw && cleanRaw !== cleanPrimary) {
    keys.push(`title:${cleanRaw}`);
  }
  return keys;
}

export const TmdbService = {
  getCachedBackdrop(params: TmdbBackdropLookupParams): string | null {
    for (const key of buildCacheKeys(params)) {
      const cached = AppStorage.getTmdbBackdrop(key);
      if (cached) return cached;
    }
    return null;
  },

  async fetchAnimeBackdrop(
    params: TmdbBackdropLookupParams,
  ): Promise<string | null> {
    const cached = this.getCachedBackdrop(params);
    if (cached) return cached;

    const auth = getTmdbAuthConfig();
    if (!auth) return null;

    const candidates = buildTmdbSearchCandidates({
      title: params.title,
      englishTitle: params.englishTitle,
      romajiTitle: params.romajiTitle,
    });
    if (candidates.length === 0) return null;

    const isMovieFormat = params.format?.toUpperCase() === "MOVIE";
    const searchPath = params.format
      ? isMovieFormat
        ? "/search/movie"
        : "/search/tv"
      : "/search/multi";

    let bestMatch: TmdbSearchResultItem | null = null;
    let bestScore = -1;

    for (const candidate of candidates) {
      try {
        const res = await axios.get<{ results?: TmdbSearchResultItem[] }>(
          `${TMDB_API_BASE}${searchPath}`,
          {
            headers: auth.headers,
            params: {
              ...auth.params,
              query: candidate,
              language: "it-IT",
              include_adult: false,
            },
            timeout: 8000,
          },
        );

        const results = Array.isArray(res.data?.results) ? res.data.results : [];
        for (const item of results) {
          const itemScore = scoreTmdbSearchResult(item, candidate, {
            year: params.year,
            format: params.format,
          });
          if (itemScore > bestScore) {
            bestScore = itemScore;
            bestMatch = item;
          }
        }

        // High-confidence exact match found: stop issuing extra search queries
        if (bestMatch && bestScore >= 200) {
          break;
        }
      } catch (error) {
        console.warn(`[TmdbService] search error for "${candidate}":`, error);
      }
    }

    if (!bestMatch || bestScore < 60) {
      return null;
    }

    const resolvedMediaType: "tv" | "movie" =
      bestMatch.media_type === "movie" || (isMovieFormat && bestMatch.media_type !== "tv")
        ? "movie"
        : "tv";

    try {
      const imagesRes = await axios.get<{ backdrops?: TmdbImageItem[] }>(
        `${TMDB_API_BASE}/${resolvedMediaType}/${bestMatch.id}/images`,
        {
          headers: auth.headers,
          params: {
            ...auth.params,
            include_image_language: "null,en,it,ja",
          },
          timeout: 8000,
        },
      );

      const url = selectBestTmdbBackdrop(
        imagesRes.data?.backdrops ?? [],
        bestMatch.backdrop_path,
      );
      if (url) {
        for (const key of buildCacheKeys(params)) {
          AppStorage.setTmdbBackdrop(key, url);
        }
      }
      return url;
    } catch (error) {
      console.warn(`[TmdbService] images error for ${resolvedMediaType}/${bestMatch.id}:`, error);
      const fallbackUrl = bestMatch.backdrop_path
        ? buildTmdbImageUrl(bestMatch.backdrop_path)
        : null;
      if (fallbackUrl) {
        for (const key of buildCacheKeys(params)) {
          AppStorage.setTmdbBackdrop(key, fallbackUrl);
        }
      }
      return fallbackUrl;
    }
  },
};
