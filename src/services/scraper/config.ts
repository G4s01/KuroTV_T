import type { ScraperConfig } from '@/types';

export const DEFAULT_TLD = 'so';
export const CANDIDATE_TLDS = ['so', 'ac', 'tv'] as const;
export const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/119.0';
export const DEFAULT_TIMEOUT_MS = 15000;
export const HOME_TIMEOUT_MS = 5500;
export const HEDGED_FALLBACK_DELAY_MS = 2000;

export type MirrorResolutionPhase =
  | 'idle'
  | 'connecting'
  | 'hedging'
  | 'failover'
  | 'ready'
  | 'error';

export interface MirrorResolutionStatus {
  phase: MirrorResolutionPhase;
  activeTld: string;
  activeHost: string;
  triedTlds: string[];
  message: string;
  lastError?: string;
  updatedAt: number;
}

export type MirrorStatusListener = (status: MirrorResolutionStatus) => void;

class ConfigManager {
  private tld = DEFAULT_TLD;
  private customBaseUrl: string | null = null;
  private userAgent = DEFAULT_USER_AGENT;
  private timeout = DEFAULT_TIMEOUT_MS;
  private statusListeners = new Set<MirrorStatusListener>();
  private workingTldCallback: ((tld: string) => void) | null = null;
  private mirrorStatus: MirrorResolutionStatus = {
    phase: 'idle',
    activeTld: DEFAULT_TLD,
    activeHost: `www.animeworld.${DEFAULT_TLD}`,
    triedTlds: [],
    message: `CONNESSIONE A ANIMEWORLD.${DEFAULT_TLD.toUpperCase()}...`,
    updatedAt: Date.now(),
  };

  public setOnWorkingTldDetected(callback: ((tld: string) => void) | null): void {
    this.workingTldCallback = callback;
  }

  public notifyWorkingTldDetected(tld: string): void {
    const clean = tld.replace(/^\.+/, '').trim().toLowerCase();
    if (!clean || this.hasCustomBaseUrl()) return;
    try {
      this.workingTldCallback?.(clean);
    } catch {
      // Non-fatal persistence callback
    }
  }

  public hasCustomBaseUrl(): boolean {
    return Boolean(this.customBaseUrl);
  }

  public getMirrorStatus(): MirrorResolutionStatus {
    return this.mirrorStatus;
  }

  public setMirrorStatus(partial: Partial<MirrorResolutionStatus>): void {
    this.mirrorStatus = {
      ...this.mirrorStatus,
      ...partial,
      updatedAt: Date.now(),
    };
    for (const listener of this.statusListeners) {
      try {
        listener(this.mirrorStatus);
      } catch {
        // Ignore listener errors safely
      }
    }
  }

  public subscribeMirrorStatus(listener: MirrorStatusListener): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public getTld(): string {
    return this.tld;
  }

  public getCandidateTlds(): readonly string[] {
    return CANDIDATE_TLDS;
  }

  public getAlternativeTlds(currentTld = this.tld): string[] {
    const normalized = currentTld.replace(/^\.+/, '').trim().toLowerCase();
    return CANDIDATE_TLDS.filter((candidate) => candidate !== normalized);
  }

  public setTld(newTld: string): void {
    const cleanTld = newTld.replace(/^\.+/, '').trim().toLowerCase();
    if (cleanTld) {
      this.tld = cleanTld;
      this.customBaseUrl = null;
    }
  }

  public getBaseUrl(): string {
    if (this.customBaseUrl) {
      return this.customBaseUrl.replace(/\/+$/, '');
    }
    return `https://www.animeworld.${this.tld}`;
  }

  public setBaseUrl(newBaseUrl: string): void {
    const trimmed = newBaseUrl.trim().replace(/\/+$/, '');
    if (trimmed) {
      this.customBaseUrl = trimmed;
      try {
        const parsed = new URL(trimmed);
        const hostParts = parsed.hostname.split('.');
        if (hostParts.length > 1) {
          this.tld = hostParts[hostParts.length - 1];
        }
      } catch {
        // Keep current tld if URL parse fails
      }
    }
  }

  public getUserAgent(): string {
    return this.userAgent;
  }

  public setUserAgent(ua: string): void {
    if (ua && ua.trim()) {
      this.userAgent = ua.trim();
    }
  }

  public getTimeout(): number {
    return this.timeout;
  }

  public setTimeout(ms: number): void {
    if (ms > 0) {
      this.timeout = ms;
    }
  }

  public getHostname(): string {
    try {
      const parsed = new URL(this.getBaseUrl());
      return parsed.hostname;
    } catch {
      return `www.animeworld.${this.tld}`;
    }
  }

  public getEndpoints() {
    const base = this.getBaseUrl();
    const withSlash = `${base}/`;
    return {
      sitePrefixS: withSlash,
      sitePrefixNoS: base,
      searchPageUrl: `${withSlash}search?keyword=`,
      apiComment: `${withSlash}api/comments/anime/get/`,
      apiEpisode: `${withSlash}api/episode/info?id=`,
      newest: `${withSlash}newest?page=`,
      last: `${withSlash}updated?page=`,
      ongoing: `${withSlash}ongoing?page=`,
      random: `${withSlash}random`,
      anime: `${withSlash}animes?page=`,
      movies: `${withSlash}movies?page=`,
      ova: `${withSlash}ova?page=`,
      ona: `${withSlash}ona?page=`,
      special: `${withSlash}specials?page=`,
      music: `${withSlash}music?page=`,
      filter: `${withSlash}filter?`,
      upcoming: `${withSlash}upcoming/`,
      schedule: `${withSlash}schedule`,
      hostname: this.getHostname(),
    };
  }

  public getConfig(): ScraperConfig {
    return {
      tld: this.tld,
      baseUrl: this.getBaseUrl(),
      userAgent: this.userAgent,
      timeout: this.timeout,
    };
  }
}

export const scraperConfig = new ConfigManager();
