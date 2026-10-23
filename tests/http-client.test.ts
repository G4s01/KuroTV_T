import { describe, it } from "node:test";
import assert from "node:assert";
import { HttpClient } from "../src/services/scraper/http-client";
import { CookieJar } from "../src/services/scraper/cookie-jar";
import type { AxiosRequestConfig } from "axios";

describe("HttpClient & JS Challenge Bypass", () => {
  it("should automatically bypass AnimeWorld JS challenge and inject cookie on follow-up request", async () => {
    const jar = new CookieJar();
    const client = new HttpClient({ cookieJar: jar });

    let requestCount = 0;
    const recordedCookies: string[] = [];

    // Mock internal client.request method
    (client as any).client.request = async (config: AxiosRequestConfig) => {
      requestCount++;
      const headers = (config.headers || {}) as Record<string, string>;
      if (headers["Cookie"]) {
        recordedCookies.push(headers["Cookie"]);
      }

      if (requestCount === 1) {
        // First response: JS challenge HTML payload < 200 bytes
        const challengeHtml =
          '<script>document.cookie="SecurityToken=tokenSecret999; path=/; domain=.animeworld.so"; location.href="/";</script>';
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: challengeHtml,
        };
      }

      // Second response after challenge bypass: full HTML
      return {
        status: 200,
        statusText: "OK",
        headers: {},
        config,
        data: "<html><body><h1>AnimeWorld Home</h1></body></html>",
      };
    };

    const result = await client.getPage("https://www.animeworld.so/");

    assert.strictEqual(requestCount, 2);
    assert.strictEqual(
      result,
      "<html><body><h1>AnimeWorld Home</h1></body></html>",
    );

    // Cookie was recorded in cookieJar
    assert.strictEqual(jar.getCookie("SecurityToken"), "tokenSecret999");

    // Second request sent the Cookie header
    assert.ok(recordedCookies.length > 0);
    assert.ok(recordedCookies[0].includes("SecurityToken=tokenSecret999"));
  });

  it("should capture Set-Cookie and follow 302 HTTP redirects", async () => {
    const jar = new CookieJar();
    const client = new HttpClient({ cookieJar: jar });

    let requestCount = 0;
    const requestedUrls: string[] = [];

    (client as any).client.request = async (config: AxiosRequestConfig) => {
      requestCount++;
      requestedUrls.push(config.url || "");

      if (requestCount === 1) {
        return {
          status: 302,
          statusText: "Found",
          headers: {
            location: "/play/solo-leveling",
            "set-cookie": [
              "session_id=sess12345; Path=/; Domain=.animeworld.so",
            ],
          },
          config,
          data: "",
        };
      }

      return {
        status: 200,
        statusText: "OK",
        headers: {},
        config,
        data: "<html><body>Target Anime Page</body></html>",
      };
    };

    const result = await client.getPage("https://www.animeworld.so/random");

    assert.strictEqual(requestCount, 2);
    assert.strictEqual(requestedUrls[0], "https://www.animeworld.so/random");
    assert.strictEqual(
      requestedUrls[1],
      "https://www.animeworld.so/play/solo-leveling",
    );
    assert.strictEqual(jar.getCookie("session_id"), "sess12345");
    assert.ok(result.includes("Target Anime Page"));
  });
});
