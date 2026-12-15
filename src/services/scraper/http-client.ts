import { create } from "axios";
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";
import { CookieJar } from "./cookie-jar";
import { HEDGED_FALLBACK_DELAY_MS, scraperConfig } from "./config";
import { resolveUrl } from "./utils";

export interface HttpClientOptions {
  cookieJar?: CookieJar;
  timeout?: number;
  maxRedirects?: number;
}

export interface HttpRequestOptions {
  timeoutMs?: number;
  hedgedFailover?: boolean;
  hedgedDelayMs?: number;
  singleFlightMirror?: boolean;
  validateTextResponse?: (data: string) => boolean;
}

const ANIMEWORLD_TLD_REGEX =
  /https?:\/\/(?:www\.)?animeworld\.([a-z]+)(\/.*)?$/i;

function linkAbortSignal(
  externalSignal: AbortSignal | undefined,
  controller: AbortController,
): () => void {
  if (!externalSignal) return () => {};
  if (externalSignal.aborted) {
    try {
      controller.abort();
    } catch {
      // Ignore abort error
    }
    return () => {};
  }
  const onAbort = () => {
    try {
      controller.abort();
    } catch {
      // Ignore abort error
    }
  };
  externalSignal.addEventListener("abort", onAbort, { once: true });
  return () => {
    externalSignal.removeEventListener("abort", onAbort);
  };
}

function isCanceledAxiosError(
  err: unknown,
  externalSignal?: AbortSignal,
): boolean {
  const axiosErr = err as { code?: string; name?: string } | undefined;
  return (
    Boolean(externalSignal?.aborted) ||
    axiosErr?.code === "ERR_CANCELED" ||
    axiosErr?.name === "CanceledError" ||
    axiosErr?.name === "AbortError"
  );
}

function isFailoverEligibleError(err: unknown): boolean {
  const axiosErr = err as {
    response?: { status?: number };
    code?: string;
    message?: string;
    isInvalidContent?: boolean;
  };
  if (axiosErr?.isInvalidContent) return true;
  const status = axiosErr?.response?.status;
  if (status === 502 || status === 503 || status === 504) return true;
  const msg =
    typeof axiosErr?.message === "string" ? axiosErr.message.toLowerCase() : "";
  return (
    axiosErr?.code === "ECONNABORTED" ||
    axiosErr?.code === "ETIMEDOUT" ||
    axiosErr?.code === "ERR_NETWORK" ||
    axiosErr?.code === "ENOTFOUND" ||
    axiosErr?.code === "EAI_AGAIN" ||
    axiosErr?.code === "ECONNREFUSED" ||
    axiosErr?.code === "ECONNRESET" ||
    axiosErr?.code === "EHOSTUNREACH" ||
    axiosErr?.code === "EPIPE" ||
    msg.includes("timeout") ||
    msg.includes("network error")
  );
}

export class HttpClient {
  private client: AxiosInstance;
  public readonly cookieJar: CookieJar;
  private maxRedirects: number;
  private activeMirrorDiscoveryPromise: Promise<void> | null = null;
  private activeMirrorDiscoveryTld: string | null = null;

  constructor(options: HttpClientOptions = {}) {
    this.cookieJar = options.cookieJar || new CookieJar();
    this.maxRedirects = options.maxRedirects ?? 5;

    this.client = create({
      timeout: options.timeout ?? scraperConfig.getTimeout(),
      // Custom redirect handling to ensure cookies are captured at every redirect step
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 400,
    });
  }

  public async getPage(
    url: string,
    customHeaders?: Record<string, string>,
    signal?: AbortSignal,
    options?: HttpRequestOptions,
  ): Promise<string> {
    const response = await this.request<string>(
      url,
      {
        method: "GET",
        headers: customHeaders,
        responseType: "text",
        signal,
        ...(options?.timeoutMs ? { timeout: options.timeoutMs } : {}),
      },
      0,
      options,
    );
    return response.data;
  }

  public async get<T = unknown>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> {
    return this.request<T>(url, { ...config, method: "GET" });
  }

  public async post<T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> {
    return this.request<T>(url, { ...config, method: "POST", data });
  }

  private buildMergedHeaders(
    targetUrl: string,
    config: AxiosRequestConfig,
  ): Record<string, string> {
    const rawConfigHeaders = config.headers as Record<string, string> | undefined;
    const explicitCookie =
      rawConfigHeaders?.Cookie || rawConfigHeaders?.cookie;
    const cookieString = explicitCookie
      ? undefined
      : this.cookieJar.getCookieString(targetUrl);

    const merged: Record<string, string> = {
      "User-Agent": scraperConfig.getUserAgent(),
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7",
      DNT: "1",
      Connection: "keep-alive",
      ...rawConfigHeaders,
    };

    if (cookieString) {
      merged["Cookie"] = cookieString;
    } else if (!explicitCookie) {
      delete merged["Cookie"];
    }
    return merged;
  }

  private async executeSingleAttempt<T>(
    targetUrl: string,
    config: AxiosRequestConfig,
    redirectCount: number,
    extra?: HttpRequestOptions,
  ): Promise<AxiosResponse<T>> {
    if (redirectCount > this.maxRedirects) {
      throw new Error(
        `[HttpClient] Too many redirects (max: ${this.maxRedirects})`,
      );
    }

    const mergedHeaders = this.buildMergedHeaders(targetUrl, config);
    let response: AxiosResponse<T>;

    try {
      response = await this.client.request<T>({
        ...config,
        url: targetUrl,
        headers: mergedHeaders,
        ...(extra?.timeoutMs ? { timeout: extra.timeoutMs } : {}),
      });
    } catch (err: unknown) {
      const axiosErr = err as { response?: AxiosResponse<T> };
      if (
        axiosErr.response &&
        axiosErr.response.status >= 300 &&
        axiosErr.response.status < 400
      ) {
        response = axiosErr.response;
      } else {
        throw err;
      }
    }

    this.extractAndSaveCookies(response, targetUrl);

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers["location"] as string | undefined;
      if (location) {
        let nextUrl = resolveUrl(location, targetUrl);
        if (
          nextUrl.startsWith("http://www.animeworld.") ||
          nextUrl.startsWith("http://animeworld.")
        ) {
          nextUrl = nextUrl.replace(/^http:/i, "https:");
        }
        const nextConfig: AxiosRequestConfig = { ...config };
        if (
          response.status === 301 ||
          response.status === 302 ||
          response.status === 303
        ) {
          nextConfig.method = "GET";
          nextConfig.data = undefined;
        }
        return this.executeSingleAttempt<T>(
          nextUrl,
          nextConfig,
          redirectCount + 1,
          extra,
        );
      }
    }

    if (
      typeof response.data === "string" &&
      response.data.length < 800 &&
      response.data.includes("document.cookie")
    ) {
      const bypassed = await this.handleJsChallenge<T>(
        response.data,
        targetUrl,
        config,
        redirectCount,
        extra,
      );
      if (bypassed) {
        return bypassed;
      }
    }

    if (
      typeof response.data === "string" &&
      extra?.validateTextResponse &&
      !extra.validateTextResponse(response.data)
    ) {
      const invalidErr = new Error(
        `[HttpClient] Invalid or empty page response from ${targetUrl}`,
      ) as Error & { isInvalidContent?: boolean };
      invalidErr.isInvalidContent = true;
      throw invalidErr;
    }

    return response;
  }

  private async runSequentialFallback<T>(
    currentUrl: string,
    currentTld: string,
    alternativeTlds: string[],
    config: AxiosRequestConfig,
    extra: HttpRequestOptions | undefined,
    primaryError: unknown,
  ): Promise<AxiosResponse<T>> {
    for (const altTld of alternativeTlds) {
      if (config.signal?.aborted) break;
      scraperConfig.setMirrorStatus({
        phase: "failover",
        activeTld: altTld,
        activeHost: `www.animeworld.${altTld}`,
        triedTlds: [currentTld, altTld],
        message: `MIRROR LENTO • VERIFICA ANIMEWORLD.${altTld.toUpperCase()}...`,
      });
      const fallbackUrl = currentUrl.replace(
        new RegExp(`(animeworld\\.)${currentTld}`, "i"),
        `$1${altTld}`,
      );
      try {
        const fallbackResponse = await this.executeSingleAttempt<T>(
          fallbackUrl,
          config,
          0,
          extra,
        );
        scraperConfig.setTld(altTld);
        scraperConfig.notifyWorkingTldDetected(altTld);
        scraperConfig.setMirrorStatus({
          phase: "ready",
          activeTld: altTld,
          activeHost: `www.animeworld.${altTld}`,
          message: `CONNESSO A ANIMEWORLD.${altTld.toUpperCase()}`,
        });
        return fallbackResponse;
      } catch (fallbackErr: unknown) {
        if (isCanceledAxiosError(fallbackErr, config.signal as AbortSignal | undefined)) {
          throw fallbackErr;
        }
      }
    }

    scraperConfig.setMirrorStatus({
      phase: "error",
      activeTld: currentTld,
      activeHost: `www.animeworld.${currentTld}`,
      triedTlds: [currentTld, ...alternativeTlds],
      message: "NESSUN MIRROR ANIMEWORLD RAGGIUNGIBILE",
      lastError:
        primaryError instanceof Error ? primaryError.message : String(primaryError),
    });
    throw primaryError;
  }

  private async runHedgedMirrorRequest<T>(
    currentUrl: string,
    currentTld: string,
    alternativeTlds: string[],
    config: AxiosRequestConfig,
    extra: HttpRequestOptions,
  ): Promise<AxiosResponse<T>> {
    const externalSignal = config.signal as AbortSignal | undefined;
    const hedgeDelayMs = extra.hedgedDelayMs ?? HEDGED_FALLBACK_DELAY_MS;
    const controllers: AbortController[] = [];
    const cleanups: (() => void)[] = [];

    const createLinkedController = (): AbortController => {
      const ctrl = new AbortController();
      controllers.push(ctrl);
      cleanups.push(linkAbortSignal(externalSignal, ctrl));
      return ctrl;
    };

    const cleanupAll = (winnerIdx?: number) => {
      controllers.forEach((ctrl, idx) => {
        if (idx !== winnerIdx) {
          try {
            ctrl.abort();
          } catch {
            // Ignore abort error
          }
        }
      });
      for (const fn of cleanups) {
        fn();
      }
    };

    scraperConfig.setMirrorStatus({
      phase: "connecting",
      activeTld: currentTld,
      activeHost: `www.animeworld.${currentTld}`,
      triedTlds: [currentTld],
      message: `CONNESSIONE A ANIMEWORLD.${currentTld.toUpperCase()}...`,
    });

    const primaryCtrl = createLinkedController();
    const primaryAttempt = this.executeSingleAttempt<T>(
      currentUrl,
      { ...config, signal: primaryCtrl.signal },
      0,
      extra,
    ).then((res) => ({ tld: currentTld, response: res }));

    let hedgeTimer: ReturnType<typeof setTimeout> | null = null;
    let primarySettled = false;

    const primaryBeforeHedge = await new Promise<
      | { status: "fulfilled"; tld: string; response: AxiosResponse<T> }
      | { status: "rejected"; error: unknown }
      | { status: "hedging" }
    >((resolve) => {
      hedgeTimer = setTimeout(() => {
        hedgeTimer = null;
        if (!primarySettled) {
          resolve({ status: "hedging" });
        }
      }, hedgeDelayMs);

      primaryAttempt.then(
        (res) => {
          primarySettled = true;
          if (hedgeTimer) {
            clearTimeout(hedgeTimer);
            hedgeTimer = null;
          }
          resolve({ status: "fulfilled", tld: res.tld, response: res.response });
        },
        (err) => {
          primarySettled = true;
          if (hedgeTimer) {
            clearTimeout(hedgeTimer);
            hedgeTimer = null;
          }
          resolve({ status: "rejected", error: err });
        },
      );
    });

    if (primaryBeforeHedge.status === "fulfilled") {
      cleanupAll(0);
      scraperConfig.notifyWorkingTldDetected(currentTld);
      scraperConfig.setMirrorStatus({
        phase: "ready",
        activeTld: currentTld,
        activeHost: `www.animeworld.${currentTld}`,
        message: `CONNESSO A ANIMEWORLD.${currentTld.toUpperCase()}`,
      });
      return primaryBeforeHedge.response;
    }

    if (primaryBeforeHedge.status === "rejected") {
      cleanupAll();
      const err = primaryBeforeHedge.error;
      if (
        isCanceledAxiosError(err, externalSignal) ||
        !isFailoverEligibleError(err)
      ) {
        throw err;
      }
      return this.runSequentialFallback<T>(
        currentUrl,
        currentTld,
        alternativeTlds,
        config,
        extra,
        err,
      );
    }

    // Hedge delay elapsed: probe alternative mirrors in parallel alongside pending primary
    const altBadges = alternativeTlds.map((t) => `.${t.toUpperCase()}`).join(" / ");
    scraperConfig.setMirrorStatus({
      phase: "hedging",
      activeTld: currentTld,
      activeHost: `www.animeworld.${currentTld}`,
      triedTlds: [currentTld, ...alternativeTlds],
      message: `MIRROR LENTO • VERIFICA ${altBadges}...`,
    });

    const racers: Promise<{ tld: string; response: AxiosResponse<T>; idx: number }>[] = [
      primaryAttempt.then((r) => ({ ...r, idx: 0 })),
    ];

    alternativeTlds.forEach((altTld, i) => {
      const ctrl = createLinkedController();
      const idx = i + 1;
      const altUrl = currentUrl.replace(
        new RegExp(`(animeworld\\.)${currentTld}`, "i"),
        `$1${altTld}`,
      );
      racers.push(
        this.executeSingleAttempt<T>(
          altUrl,
          { ...config, signal: ctrl.signal },
          0,
          extra,
        ).then((response) => ({ tld: altTld, response, idx })),
      );
    });

    return new Promise<AxiosResponse<T>>((resolve, reject) => {
      let settled = false;
      let failureCount = 0;
      let firstError: unknown = null;

      for (const racer of racers) {
        racer.then(
          (winner) => {
            if (settled) return;
            settled = true;
            cleanupAll(winner.idx);
            if (winner.tld !== currentTld) {
              scraperConfig.setTld(winner.tld);
            }
            scraperConfig.notifyWorkingTldDetected(winner.tld);
            scraperConfig.setMirrorStatus({
              phase: "ready",
              activeTld: winner.tld,
              activeHost: `www.animeworld.${winner.tld}`,
              message: `CONNESSO A ANIMEWORLD.${winner.tld.toUpperCase()}`,
            });
            resolve(winner.response);
          },
          (err) => {
            if (settled) return;
            if (firstError === null) firstError = err;
            failureCount += 1;
            if (failureCount >= racers.length) {
              settled = true;
              cleanupAll();
              scraperConfig.setMirrorStatus({
                phase: "error",
                activeTld: currentTld,
                activeHost: `www.animeworld.${currentTld}`,
                triedTlds: [currentTld, ...alternativeTlds],
                message: "NESSUN MIRROR ANIMEWORLD RAGGIUNGIBILE",
                lastError:
                  firstError instanceof Error
                    ? firstError.message
                    : String(firstError),
              });
              reject(firstError);
            }
          },
        );
      }
    });
  }

  public async request<T = unknown>(
    initialUrl: string,
    config: AxiosRequestConfig = {},
    redirectCount = 0,
    extra?: HttpRequestOptions,
  ): Promise<AxiosResponse<T>> {
    let currentUrl = initialUrl;
    if (
      !currentUrl.startsWith("http://") &&
      !currentUrl.startsWith("https://")
    ) {
      currentUrl = resolveUrl(currentUrl, scraperConfig.getBaseUrl());
    }

    const externalSignal = config.signal as AbortSignal | undefined;
    const match = currentUrl.match(ANIMEWORLD_TLD_REGEX);
    const initialTld = match?.[1]?.toLowerCase();

    // Single-flight gate: secondary AnimeWorld calls wait for in-flight mirror discovery
    if (
      redirectCount === 0 &&
      !extra?.singleFlightMirror &&
      this.activeMirrorDiscoveryPromise &&
      initialTld &&
      initialTld === this.activeMirrorDiscoveryTld &&
      !externalSignal?.aborted
    ) {
      try {
        await this.activeMirrorDiscoveryPromise;
      } catch {
        // Discovery failure handled cleanly when secondary attempt executes or rejects
      }
      if (externalSignal?.aborted) {
        const cancelErr = new Error("canceled") as Error & { code?: string };
        cancelErr.name = "CanceledError";
        cancelErr.code = "ERR_CANCELED";
        throw cancelErr;
      }
      const activeTldAfterDiscovery = scraperConfig.getTld();
      if (
        activeTldAfterDiscovery &&
        activeTldAfterDiscovery !== initialTld &&
        !scraperConfig.hasCustomBaseUrl()
      ) {
        currentUrl = currentUrl.replace(
          new RegExp(`(animeworld\\.)${initialTld}`, "i"),
          `$1${activeTldAfterDiscovery}`,
        );
      }
    }

    const currentMatch = currentUrl.match(ANIMEWORLD_TLD_REGEX);
    const currentTld = currentMatch?.[1]?.toLowerCase();
    const alternativeTlds =
      currentTld && !scraperConfig.hasCustomBaseUrl()
        ? scraperConfig.getAlternativeTlds(currentTld)
        : [];

    const executeRequest = async (): Promise<AxiosResponse<T>> => {
      if (
        redirectCount === 0 &&
        extra?.hedgedFailover &&
        currentTld &&
        alternativeTlds.length > 0 &&
        !externalSignal?.aborted
      ) {
        return this.runHedgedMirrorRequest<T>(
          currentUrl,
          currentTld,
          alternativeTlds,
          config,
          extra,
        );
      }

      try {
        const res = await this.executeSingleAttempt<T>(
          currentUrl,
          config,
          redirectCount,
          extra,
        );
        if (redirectCount === 0 && currentTld) {
          scraperConfig.notifyWorkingTldDetected(currentTld);
        }
        return res;
      } catch (err: unknown) {
        const isCanceled = isCanceledAxiosError(err, externalSignal);
        if (
          !isCanceled &&
          isFailoverEligibleError(err) &&
          currentTld &&
          alternativeTlds.length > 0 &&
          redirectCount === 0
        ) {
          return this.runSequentialFallback<T>(
            currentUrl,
            currentTld,
            alternativeTlds,
            config,
            extra,
            err,
          );
        }
        throw err;
      }
    };

    if (
      redirectCount === 0 &&
      extra?.singleFlightMirror &&
      currentTld &&
      !this.activeMirrorDiscoveryPromise &&
      !scraperConfig.hasCustomBaseUrl()
    ) {
      this.activeMirrorDiscoveryTld = currentTld;
      const promise = executeRequest();
      this.activeMirrorDiscoveryPromise = promise.then(
        () => undefined,
        () => undefined,
      );
      try {
        return await promise;
      } finally {
        this.activeMirrorDiscoveryPromise = null;
        this.activeMirrorDiscoveryTld = null;
      }
    }

    return executeRequest();
  }

  private extractAndSaveCookies(
    response: AxiosResponse,
    currentUrl: string,
  ): void {
    const rawSetCookie =
      response.headers["set-cookie"] ||
      (response.headers["Set-Cookie"] as string[] | string | undefined);
    if (rawSetCookie) {
      this.cookieJar.setCookie(rawSetCookie, currentUrl);
    }
  }

  private async handleJsChallenge<T>(
    html: string,
    currentUrl: string,
    config: AxiosRequestConfig,
    redirectCount: number,
    extra?: HttpRequestOptions,
  ): Promise<AxiosResponse<T> | null> {
    // Matches patterns like:
    // document.cookie="cookieName=cookieValue; path=/; domain=.animeworld.so"; location.href="/";
    // document.cookie = "cookieName=cookieValue; ..."; window.location.href = "https://...";
    const cookieRegex = /document\.cookie\s*=\s*["']([^"']+)["'];?/i;
    const locationRegex =
      /(?:window\.)?location(?:\.href|\.replace)?\s*(?:=|\()\s*["']([^"'\)]+)["']/i;

    const cookieMatch = html.match(cookieRegex);
    const locationMatch = html.match(locationRegex);

    if (cookieMatch && cookieMatch[1]) {
      const rawCookie = cookieMatch[1].trim();
      this.cookieJar.setCookie(rawCookie, currentUrl);

      const targetPathOrUrl =
        locationMatch && locationMatch[1]
          ? locationMatch[1].trim()
          : currentUrl;
      const redirectUrl = resolveUrl(targetPathOrUrl, currentUrl);

      const nextConfig: AxiosRequestConfig = {
        ...config,
        method: "GET",
        data: undefined,
      };

      return this.executeSingleAttempt<T>(
        redirectUrl,
        nextConfig,
        redirectCount + 1,
        extra,
      );
    }

    return null;
  }
}

export const defaultHttpClient = new HttpClient();
